import { describe, expect, it } from 'vitest'
import type { GameId, GameResult, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { ACHIEVEMENT_MAP } from '@/lib/achievements'
import { achievementProgress } from '@/lib/achievementProgress'
import { playerSummary, recommendedLevel } from '@/lib/adaptive'
import { addDays, todayKey } from '@/lib/dailyChallenge'
import { categoryPerformance, isLevelUnlocked, recordResult, weeklySummary } from '@/lib/progression'
import { buildQuest, estimateQuestMs } from '@/lib/quest'
import { createRng } from '@/lib/random'
import { recommend } from '@/lib/recommend'
import { calcLevelXp, CLEAR_SHARE, clearedLevel, playerLevelFromXp, xpForLevel } from '@/lib/scoring'
import { createEmptySave, sanitizeSave } from '@/lib/storage'
import { weekStart, weeklyProgress } from '@/lib/weekly'
import { currentSession } from '@/lib/returning'
import { FOCUS_FINDER_LEVELS } from '@/games/focus-finder/config'
import { generateRounds } from '@/games/focus-finder/logic'
import { PATTERN_PULSE_LEVELS } from '@/games/pattern-pulse/config'
import { SWITCH_SPRINT_LEVELS } from '@/games/switch-sprint/config'

const result = (p: Partial<GameResult> = {}): GameResult => ({
  gameId: 'focus-finder',
  mode: { kind: 'level', level: 1 },
  seed: 1,
  score: 500,
  correct: 10,
  incorrect: 0,
  accuracy: 1,
  timeMs: 40_000,
  completed: true,
  maxCombo: 10,
  targetScore: 500,
  ...p,
})

describe('clearing a level', () => {
  it('needs real play: idle and all-wrong runs never clear', () => {
    expect(clearedLevel(0, 0)).toBe(false)
    expect(clearedLevel(0, 40)).toBe(false)
    expect(clearedLevel(3, 10)).toBe(false)
    expect(clearedLevel(4, 10)).toBe(true)
  })

  it('is out of reach for random guessing on most runs, on every level', () => {
    const rng = createRng(7)
    for (const n of [...PATTERN_PULSE_LEVELS.map((l) => l.questions), ...SWITCH_SPRINT_LEVELS.map((l) => l.trials)]) {
      let cleared = 0
      for (let run = 0; run < 400; run++) {
        let hits = 0
        for (let i = 0; i < n; i++) if (rng.chance(0.25)) hits++
        if (clearedLevel(hits, n)) cleared++
      }
      expect(cleared / 400).toBeLessThan(0.3)
    }
  })

  it('is comfortable for someone playing at an ordinary pace, on every Focus Finder level', () => {
    for (const cfg of FOCUS_FINDER_LEVELS) {
      let found = 0
      let all = 0
      for (let seed = 0; seed < 20; seed++)
        for (const r of generateRounds(cfg, createRng(seed))) {
          const perTarget = 0.75 + cfg.cols * cfg.rows * 0.03 * (cfg.conjunction ? 1.5 : 1) * (cfg.dualTarget ? 1.25 : 1)
          found += Math.min(r.targetCount, Math.floor((cfg.roundTime - 1) / perTarget))
          all += r.targetCount
        }
      expect(found / all, `level ${cfg.level}`).toBeGreaterThan(CLEAR_SHARE + 0.1)
    }
  })

  it('an uncleared run earns no stars, streak, unlock or badge, and nothing at all when untouched', () => {
    const o = recordResult(createEmptySave(), result({ completed: false, correct: 0, incorrect: 24, accuracy: 0, score: 0 }))
    expect(o.stars).toBe(0)
    expect(o.xp.total).toBe(0)
    expect(o.streak).toBe(0)
    expect(o.unlockedAchievements).toEqual([])
    expect(isLevelUnlocked(o.save, 'focus-finder', 2)).toBe(false)
    expect(o.save.stats.totalPlays).toBe(1)
  })
})

describe('XP adds up', () => {
  it('the parts shown to the player always equal the total', () => {
    for (let level = 1; level <= 12; level++)
      for (const stars of [0, 1, 2, 3] as const)
        for (const previousStars of [0, 1, 2, 3] as const)
          for (const previousCompletions of [0, 1, 5])
            for (const accuracy of [0.5, 0.95, 1]) {
              const x = calcLevelXp({ level, stars, accuracy, previousStars, previousCompletions })
              expect(x.base + x.accuracyBonus + x.starBonus + x.firstClearBonus).toBe(x.total)
              expect(x.total).toBeGreaterThanOrEqual(0)
            }
  })
  it('improving 1★ → 2★ → 3★ pays the same as 1★ → 3★, plus one replay', () => {
    const go = (stars: 2 | 3, previousStars: 1 | 2) => calcLevelXp({ level: 5, stars, accuracy: 0.9, previousStars, previousCompletions: 1 }).total
    expect(go(2, 1) + go(3, 2)).toBe(go(3, 1) + 10)
  })
  it('history adds up to total XP, weekly bonuses included', () => {
    let s = createEmptySave()
    for (let i = 0; i < 12; i++)
      s = recordResult(
        s,
        result({ gameId: GAME_IDS[i % 4], mode: { kind: 'level', level: 1 + Math.floor(i / 4) } }),
        new Date(`2026-12-2${1 + (i % 6)}T12:00:00`),
      ).save
    expect(s.history.reduce((a, h) => a + h.xp, 0)).toBe(s.stats.totalXp)
  })
  it('the level 5 badge arrives exactly at level 5', () => {
    const badge = (xp: number) => {
      const s = createEmptySave()
      s.stats.totalXp = xp
      return ACHIEVEMENT_MAP['rising-star'].check(s, {} as never)
    }
    expect(playerLevelFromXp(xpForLevel(5) - 1).level).toBe(4)
    expect(badge(xpForLevel(5) - 1)).toBe(false)
    expect(badge(xpForLevel(5))).toBe(true)
    expect(achievementProgress(createEmptySave(), 'rising-star')?.target).toBe(xpForLevel(5))
  })
})

describe('challenge codes', () => {
  const challenge = (level: number, p: Partial<GameResult> = {}) => result({ mode: { kind: 'level', level, challenge: true }, ...p })
  it('a locked level can be played without opening the next one', () => {
    const o = recordResult(createEmptySave(), challenge(7))
    expect(o.save.levels).toEqual({})
    expect(isLevelUnlocked(o.save, 'focus-finder', 8)).toBe(false)
    expect(o.save.stats.gamesCompleted).toBe(1)
    expect(o.xp.total).toBeGreaterThan(0)
  })
  it('an unlocked level counts as usual', () => {
    expect(recordResult(createEmptySave(), challenge(1)).save.levels['focus-finder:1'].completions).toBe(1)
  })
  it('never steers difficulty or recommendations towards a level the player has not reached', () => {
    let s = recordResult(createEmptySave(), result()).save
    const before = s.difficulty
    for (let i = 0; i < 4; i++) s = recordResult(s, challenge(9, { completed: i > 1 })).save
    expect(s.difficulty['focus-finder']).toEqual(before['focus-finder'])
    expect(recommendedLevel(s, 'focus-finder').level).toBeLessThanOrEqual(2)
    for (const p of recommend(s)) if (p.level) expect(isLevelUnlocked(s, p.gameId, p.level)).toBe(true)
  })
})

describe('days', () => {
  it('a date that slips back one day (flying west) keeps the run going', () => {
    let s = createEmptySave()
    for (const d of ['21', '22', '23']) s = recordResult(s, result(), new Date(`2026-12-${d}T12:00:00`)).save
    s = recordResult(s, result(), new Date('2026-12-22T23:00:00')).save
    expect(s.stats.currentStreak).toBe(3)
    expect(recordResult(s, result(), new Date('2026-12-24T12:00:00')).streak).toBe(4)
  })
})

/** Everything the pages compute from a save. Any NaN, or a level that doesn't exist, ends up on screen or crashes one. */
function readEverything(save: SaveData) {
  const today = todayKey()
  const quest = save.quests[today] ?? buildQuest(save, today)
  return {
    quest: estimateQuestMs(quest.steps),
    picks: recommend(save).map((p) => p.score),
    summary: playerSummary(save),
    week: weeklySummary(save),
    goals: weeklyProgress(save, weekStart(today)).map((g) => g.count),
    games: categoryPerformance(save),
    player: playerLevelFromXp(save.stats.totalXp),
    session: currentSession(save, Date.now()),
  }
}
function findNaN(x: unknown, path = ''): string | null {
  if (typeof x === 'number') return Number.isFinite(x) ? null : path
  if (typeof x === 'string') return /NaN|undefined/.test(x) ? path : null
  if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) {
      const bad = findNaN(v, `${path}.${k}`)
      if (bad) return bad
    }
  return null
}

describe('damaged and hand-edited saves', () => {
  const JUNK = [null, undefined, NaN, Infinity, -5, 1e300, 77, 'x', '', '2026-13-45', [], {}, true, [null], { kind: 'level' }]

  function sample(): SaveData {
    let s = createEmptySave()
    const today = todayKey()
    s.quests[today] = buildQuest(s, today)
    GAME_IDS.forEach((gameId: GameId) => {
      for (const level of [1, 2]) s = recordResult(s, result({ gameId, mode: { kind: 'level', level } })).save
    })
    s = recordResult(s, result({ gameId: s.quests[today].steps[0].gameId, mode: { kind: 'quest', date: today, step: 1 } })).save
    return recordResult(s, result({ mode: { kind: 'daily', date: today } })).save
  }

  it('a healthy save passes through unchanged', () => {
    const s = JSON.parse(JSON.stringify(sample()))
    expect(JSON.parse(JSON.stringify(sanitizeSave(s)))).toEqual(s)
  })

  it('survives any single field being replaced by junk, on every page', () => {
    const base = JSON.stringify(sample())
    const paths: string[][] = []
    const walk = (x: unknown, p: string[]) => {
      if (p.length) paths.push(p)
      if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!(Array.isArray(x) && Number(k) > 1)) walk(v, [...p, k])
    }
    walk(JSON.parse(base), [])
    expect(paths.length).toBeGreaterThan(200)
    paths.forEach((p, i) => {
      // Three kinds of junk per field, rotating through the list, keeps this quick and still covers every pairing over the fields.
      for (let j = 0; j < 3; j++) {
        const junk = JUNK[(i * 3 + j) % JUNK.length]
        const s = JSON.parse(base)
        const parent = p.slice(0, -1).reduce((o, k) => o[k], s)
        parent[p.at(-1)!] = junk
        const clean = sanitizeSave(s)
        const bad = findNaN(readEverything(clean))
        expect(bad, `${p.join('.')} = ${String(junk)}`).toBeNull()
        expect(() => recordResult(clean, result({ mode: { kind: 'level', level: 1 } }))).not.toThrow()
      }
    })
  })

  it('drops levels that do not exist, so star totals stay within 144', () => {
    const s = sanitizeSave({
      levels: { 'focus-finder:99': { stars: 3, completions: 1 }, 'focus-finder:01': { stars: 3 }, 'focus-finder:3': { stars: 9, completions: -4 } },
    })
    expect(Object.keys(s.levels)).toEqual(['focus-finder:3'])
    expect(s.levels['focus-finder:3']).toMatchObject({ stars: 3, completions: 0 })
  })

  it('drops quest steps for levels that do not exist (these used to crash the Quest page)', () => {
    const d = addDays(todayKey(), 0)
    expect(sanitizeSave({ quests: { [d]: { steps: [{ gameId: 'focus-finder', level: 77, seed: 1 }] } } }).quests).toEqual({})
  })
})
