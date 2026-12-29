import { describe, expect, it } from 'vitest'
import { createRng, hashString, seedToCode, codeToSeed } from '@/lib/random'
import { calcLevelXp, calcStars, playerLevelFromXp, xpForLevel } from '@/lib/scoring'
import { getDailyChallenge, daysBetween, addDays } from '@/lib/dailyChallenge'
import { createEmptySave, sanitizeSave, parseImportJson, SCHEMA_VERSION } from '@/lib/storage'
import { recordResult, isLevelUnlocked, isEndlessUnlocked, effectiveStreak } from '@/lib/progression'
import { generatePuzzles, generatePuzzle, validatePuzzle, itemKey } from '@/games/pattern-pulse/logic'
import { PATTERN_PULSE_LEVELS, getPatternPulseLevel, type TemplateId } from '@/games/pattern-pulse/config'
import { generateRounds as ffRounds, symKey } from '@/games/focus-finder/logic'
import { FOCUS_FINDER_LEVELS, getFocusFinderLevel } from '@/games/focus-finder/config'
import { generateRounds as mmRounds } from '@/games/memory-matrix/logic'
import { MEMORY_MATRIX_LEVELS } from '@/games/memory-matrix/config'
import { generateTrials, correctIndex } from '@/games/switch-sprint/logic'
import { SWITCH_SPRINT_LEVELS } from '@/games/switch-sprint/config'
import type { GameResult } from '@/types'

describe('random', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(123),
      b = createRng(123)
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()))
  })
  it('hashString is stable and 32-bit', () => {
    expect(hashString('braindash')).toBe(hashString('braindash'))
    expect(hashString('a')).not.toBe(hashString('b'))
    expect(hashString('x')).toBeLessThan(2 ** 32)
  })
  it('seed codes round-trip', () => {
    for (const s of [0, 1, 123456789, 0xffffffff]) expect(codeToSeed(seedToCode(s))).toBe(s)
    expect(codeToSeed('!!')).toBeNull()
  })
  it('sample returns distinct items', () => {
    const r = createRng(9)
    const s = r.sample([1, 2, 3, 4, 5, 6], 4)
    expect(new Set(s).size).toBe(4)
  })
})

describe('scoring', () => {
  it('stars follow completion + thresholds', () => {
    expect(calcStars({ completed: false, score: 999, targetScore: 100 })).toBe(0)
    expect(calcStars({ completed: true, score: 10, targetScore: 100 })).toBe(1)
    expect(calcStars({ completed: true, score: 60, targetScore: 100 })).toBe(2)
    expect(calcStars({ completed: true, score: 90, targetScore: 100 })).toBe(3)
  })
  it('xp: first clear > replay; replay without improvement is flat', () => {
    const first = calcLevelXp({ level: 1, stars: 3, accuracy: 1, previousStars: 0, previousCompletions: 0 })
    expect(first.total).toBe(50 + 15 + 50 + 25)
    const replay = calcLevelXp({ level: 1, stars: 3, accuracy: 1, previousStars: 3, previousCompletions: 1 })
    expect(replay.total).toBe(10)
    const improved = calcLevelXp({ level: 1, stars: 3, accuracy: 1, previousStars: 2, previousCompletions: 1 })
    expect(improved.total).toBeGreaterThan(replay.total)
    expect(calcLevelXp({ level: 12, stars: 0, accuracy: 0.5, previousStars: 0, previousCompletions: 0 }).total).toBe(5)
  })
  it('player level curve is monotonic', () => {
    for (let n = 1; n < 40; n++) expect(xpForLevel(n + 1)).toBeGreaterThan(xpForLevel(n))
    expect(playerLevelFromXp(0).level).toBe(1)
    expect(playerLevelFromXp(xpForLevel(5)).level).toBe(5)
  })
})

describe('daily challenge', () => {
  it('is deterministic per date and covers all games over 4 days', () => {
    const a = getDailyChallenge('2026-12-27'),
      b = getDailyChallenge('2026-12-27')
    expect(a).toEqual(b)
    const games = new Set(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'].map((d) => getDailyChallenge(d).gameId))
    expect(games.size).toBe(4)
    expect(a.level).toBeGreaterThanOrEqual(4)
    expect(a.level).toBeLessThanOrEqual(9)
  })
  it('date helpers', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
  })
})

describe('storage', () => {
  it('sanitizes garbage without throwing', () => {
    expect(() => sanitizeSave(null)).not.toThrow()
    expect(() => sanitizeSave({ stats: 'nope', levels: 5, history: 'x' })).not.toThrow()
    const s = sanitizeSave({
      version: 1,
      stats: { totalXp: 'NaN' },
      levels: { 'focus-finder:1': { stars: 9, bestScore: 100 } },
      achievements: { x: 1, y: 'now', z: '2026-12-01T10:00:00.000Z' },
    })
    expect(s.stats.totalXp).toBe(0)
    expect(s.levels['focus-finder:1'].stars).toBe(3)
    expect(s.achievements).toEqual({ z: '2026-12-01T10:00:00.000Z' })
  })
  it('import rejects non-save json', () => {
    expect(() => parseImportJson('{"hello":1}')).toThrow()
    expect(parseImportJson(JSON.stringify({ app: 'Mindlands', save: createEmptySave() })).version).toBe(SCHEMA_VERSION)
  })
})

function result(partial: Partial<GameResult>): GameResult {
  return {
    gameId: 'focus-finder',
    mode: { kind: 'level', level: 1 },
    seed: 1,
    score: 500,
    correct: 10,
    incorrect: 0,
    accuracy: 1,
    timeMs: 20000,
    completed: true,
    maxCombo: 10,
    targetScore: 500,
    ...partial,
  }
}

describe('progression', () => {
  it('unlocks next level, awards xp once per improvement, prevents duplicate rewards', () => {
    let save = createEmptySave()
    expect(isLevelUnlocked(save, 'focus-finder', 2)).toBe(false)
    const o1 = recordResult(save, result({}), new Date('2026-12-27T10:00:00'))
    save = o1.save
    expect(o1.stars).toBe(3)
    expect(o1.unlockedNextLevel).toBe(true)
    expect(isLevelUnlocked(save, 'focus-finder', 2)).toBe(true)
    expect(o1.unlockedAchievements).toContain('first-victory')
    expect(o1.unlockedAchievements).toContain('perfect-round')
    expect(o1.unlockedAchievements).toContain('speed-demon')
    const xp1 = save.stats.totalXp
    const o2 = recordResult(save, result({}), new Date('2026-12-27T11:00:00'))
    expect(o2.save.stats.totalXp - xp1).toBe(10) // replay only
    expect(o2.unlockedAchievements).toHaveLength(0)
    expect(o2.isNewRecord).toBe(false)
  })
  it('failed level gives 0 stars and no unlock', () => {
    const o = recordResult(createEmptySave(), result({ completed: false, score: 50 }))
    expect(o.stars).toBe(0)
    expect(o.unlockedNextLevel).toBe(false)
    expect(isLevelUnlocked(o.save, 'focus-finder', 2)).toBe(false)
  })
  it('endless unlocks after level 12', () => {
    let save = createEmptySave()
    for (let l = 1; l <= 12; l++) save = recordResult(save, result({ mode: { kind: 'level', level: l } })).save
    expect(isEndlessUnlocked(save, 'focus-finder')).toBe(true)
  })
  it('streak counts consecutive days only', () => {
    let save = createEmptySave()
    save = recordResult(save, result({}), new Date('2026-12-25T10:00:00')).save
    save = recordResult(save, result({}), new Date('2026-12-26T10:00:00')).save
    expect(save.stats.currentStreak).toBe(2)
    expect(effectiveStreak(save, '2026-12-27')).toBe(2)
    expect(effectiveStreak(save, '2026-12-28')).toBe(0)
    save = recordResult(save, result({}), new Date('2026-12-28T10:00:00')).save
    expect(save.stats.currentStreak).toBe(1)
    expect(save.stats.bestStreak).toBe(2)
  })
  it('daily xp awarded once and only on the day', () => {
    const today = new Date('2026-12-27T12:00:00')
    let save = createEmptySave()
    const o1 = recordResult(save, result({ mode: { kind: 'daily', date: '2026-12-27' } }), today)
    expect(o1.xp.total).toBeGreaterThanOrEqual(120)
    save = o1.save
    const o2 = recordResult(save, result({ mode: { kind: 'daily', date: '2026-12-27' } }), today)
    expect(o2.xp.total).toBe(10)
    const o3 = recordResult(createEmptySave(), result({ mode: { kind: 'daily', date: '2026-12-20' } }), today)
    expect(o3.xp.total).toBe(10)
  })
})

describe('pattern pulse generator', () => {
  const templates: TemplateId[] = [
    'shape-cycle-2',
    'shape-cycle-3',
    'color-cycle-2',
    'color-cycle-3',
    'arith-small',
    'arith-large',
    'arith-negative',
    'rotation-90',
    'rotation-45',
    'dot-count',
    'two-attr',
    'geometric',
    'interleaved',
    'second-order',
    'fibonacci',
    'rotation-color',
    'shape-count',
    'missing-middle',
  ]
  it('every template yields exactly one valid answer among distinct options (3000 puzzles)', () => {
    let count = 0
    for (const t of templates) {
      for (let s = 0; s < 170; s++) {
        const p = generatePuzzle(t, createRng(hashString(`${t}-${s}`)), 4)
        expect(validatePuzzle(p), `${t} seed ${s}`).toBe(true)
        expect(p.options).toHaveLength(4)
        expect(p.options.filter((o) => itemKey(o) === itemKey(p.answer))).toHaveLength(1)
        count++
      }
    }
    expect(count).toBeGreaterThan(3000)
  })
  it('levels generate the configured number of puzzles deterministically', () => {
    for (const cfg of [...PATTERN_PULSE_LEVELS, getPatternPulseLevel(15)]) {
      const a = generatePuzzles(cfg, createRng(42)),
        b = generatePuzzles(cfg, createRng(42))
      expect(a).toHaveLength(cfg.questions)
      expect(JSON.stringify(a)).toBe(JSON.stringify(b))
      for (const p of a) expect(validatePuzzle(p)).toBe(true)
    }
  })
})

describe('focus finder generator', () => {
  it('fills the grid, marks targets exactly, no distractor equals a target', () => {
    for (const cfg of [...FOCUS_FINDER_LEVELS, getFocusFinderLevel(14)]) {
      for (const r of ffRounds(cfg, createRng(7))) {
        expect(r.cells).toHaveLength(cfg.cols * cfg.rows)
        const targetKeys = new Set(r.targets.map(symKey))
        const actualTargets = r.cells.filter((c) => targetKeys.has(symKey(c.sym)))
        expect(actualTargets.every((c) => c.isTarget)).toBe(true)
        expect(r.cells.filter((c) => c.isTarget)).toHaveLength(r.targetCount)
        expect(r.cells.filter((c) => !c.isTarget && targetKeys.has(symKey(c.sym)))).toHaveLength(0)
        expect(r.targetCount).toBeGreaterThan(0)
      }
    }
  })
})

describe('memory matrix generator', () => {
  it('sequences have the right length, never repeat consecutively, respect allowRepeat', () => {
    for (const cfg of MEMORY_MATRIX_LEVELS) {
      const rounds = mmRounds(cfg, createRng(3))
      rounds.forEach((r, i) => {
        expect(r.length).toBe(cfg.startLength + i)
        for (let k = 1; k < r.sequence.length; k++) expect(r.sequence[k]).not.toBe(r.sequence[k - 1])
        if (!cfg.allowRepeat) expect(new Set(r.sequence).size).toBe(r.sequence.length)
        expect(r.expected).toEqual(cfg.reverse ? r.sequence.slice().reverse() : r.sequence)
      })
    }
  })
})

describe('switch sprint generator', () => {
  it('every trial has exactly one correct button for its rule and stimulus never equals a button', () => {
    for (const cfg of SWITCH_SPRINT_LEVELS) {
      const trials = generateTrials(cfg, createRng(11))
      expect(trials).toHaveLength(cfg.trials)
      for (const t of trials) {
        expect(t.answer).toBe(correctIndex(t.rule, t.stim, t.buttons))
        expect(t.answer).toBeGreaterThanOrEqual(0)
        expect(new Set(t.buttons.map((b) => b.color)).size).toBe(4)
        expect(new Set(t.buttons.map((b) => b.shape)).size).toBe(4)
        expect(t.buttons.some((b) => b.color === t.stim.color && b.shape === t.stim.shape)).toBe(false)
        expect(cfg.rules).toContain(t.rule)
      }
      expect(trials[0].switched).toBe(true)
    }
  })
})

import { buildQuest, questProgress } from '@/lib/quest'
import { recommendedLevel, playerSummary } from '@/lib/adaptive'

describe('daily quest', () => {
  it('is deterministic for the same save+date, mixes games, and varies across days', () => {
    const save = createEmptySave()
    const a = buildQuest(save, '2026-12-27'),
      b = buildQuest(save, '2026-12-27')
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(new Set(a.steps.map((s) => s.gameId)).size).toBeGreaterThanOrEqual(3)
    expect(a.steps.every((s) => s.level === 1)).toBe(true) // new player → warm-up levels
    const sequences = new Set<string>()
    let s = save
    for (let i = 0; i < 10; i++) {
      const d = addDays('2026-12-27', i)
      const q = buildQuest(s, d)
      sequences.add(q.steps.map((x) => x.gameId).join('>'))
      s = { ...s, quests: { ...s.quests, [d]: q } }
      // consecutive days never share the exact same sequence
      const prev = s.quests[addDays(d, -1)]
      if (prev) expect(prev.steps.map((x) => x.gameId).join('>')).not.toBe(q.steps.map((x) => x.gameId).join('>'))
    }
    expect(sequences.size).toBeGreaterThan(3)
  })
  it('always includes the least-practised game, at or just below the recommended level', () => {
    let save = createEmptySave()
    for (let l = 1; l <= 4; l++)
      save = recordResult(save, result({ gameId: 'switch-sprint', mode: { kind: 'level', level: l } }), new Date('2026-12-20T10:00:00')).save
    save = recordResult(save, result({ gameId: 'focus-finder' }), new Date('2026-12-26T10:00:00')).save
    const q = buildQuest(save, '2026-12-27')
    const never = q.steps.filter((s) => s.gameId === 'memory-matrix' || s.gameId === 'pattern-pulse')
    expect(never.length).toBeGreaterThanOrEqual(1)
    const ss = q.steps.find((s) => s.gameId === 'switch-sprint')
    if (ss) expect(ss.level).toBeLessThanOrEqual(recommendedLevel(save, 'switch-sprint').level)
  })
  it('records steps, awards step XP once and bonus on completion', () => {
    let save = createEmptySave()
    const date = '2026-12-27'
    const q = buildQuest(save, date)
    save = { ...save, quests: { [date]: q } }
    const now = new Date('2026-12-27T09:00:00')
    const xp0 = save.stats.totalXp
    let o = recordResult(save, result({ gameId: q.steps[0].gameId, mode: { kind: 'quest', date, step: 1 }, targetScore: 100, score: 100 }), now)
    expect(o.quest?.nextStep).toBe(2)
    expect(o.save.quests[date].steps[0].completedAt).toBeTruthy()
    const firstGain = o.save.stats.totalXp - xp0
    expect(firstGain).toBeGreaterThanOrEqual(40)
    save = o.save
    const o2 = recordResult(save, result({ gameId: q.steps[0].gameId, mode: { kind: 'quest', date, step: 1 }, targetScore: 100, score: 100 }), now)
    expect(o2.save.stats.totalXp - save.stats.totalXp).toBe(10) // replay only
    save = o2.save
    const last = q.steps.length
    for (let n = 2; n < last; n++)
      save = recordResult(save, result({ gameId: q.steps[n - 1].gameId, mode: { kind: 'quest', date, step: n }, targetScore: 100, score: 100 }), now).save
    expect(save.quests[date].completedAt).toBeNull()
    const before = save.stats.totalXp
    const o3 = recordResult(save, result({ gameId: q.steps[last - 1].gameId, mode: { kind: 'quest', date, step: last }, targetScore: 100, score: 100 }), now)
    expect(o3.quest?.completedQuest).toBe(true)
    expect(o3.save.quests[date].completedAt).toBeTruthy()
    expect(o3.save.stats.totalXp - before).toBeGreaterThanOrEqual(140)
    expect(questProgress(o3.save.quests[date]).complete).toBe(true)
    expect(o3.unlockedAchievements).toContain('quest-runner')
    // level progression counted too
    expect(isLevelUnlocked(o3.save, q.steps[0].gameId, 2)).toBe(true)
  })
})

describe('adaptive recommendation', () => {
  it('steps up after three 3★ runs, steps back after poor runs', () => {
    let save = createEmptySave()
    const t = (i: number) => new Date(`2026-12-27T1${i}:00:00`)
    for (let i = 0; i < 3; i++) save = recordResult(save, result({ mode: { kind: 'level', level: 1 } }), t(i)).save
    expect(recommendedLevel(save, 'focus-finder')).toMatchObject({ level: 2, reason: 'step-up' })
    save = recordResult(save, result({ mode: { kind: 'level', level: 2 }, completed: true, accuracy: 0.4, score: 100 }), t(4)).save
    save = recordResult(save, result({ mode: { kind: 'level', level: 2 }, completed: false, accuracy: 0.5, score: 50 }), t(5)).save
    save = recordResult(save, result({ mode: { kind: 'level', level: 2 }, completed: false, accuracy: 0.5, score: 50 }), t(6)).save
    expect(recommendedLevel(save, 'focus-finder')).toMatchObject({ level: 1, reason: 'step-back' })
    const sum = playerSummary(save, '2026-12-27')
    expect(sum.mostPlayed?.gameId).toBe('focus-finder')
    expect(sum.leastPractised?.plays).toBe(0)
  })
  it('old v1 saves migrate with a generated profile', () => {
    const v1 = { ...createEmptySave(), version: 1 } as Record<string, unknown>
    delete v1.profile
    delete v1.quests
    const s = sanitizeSave(v1)
    expect(s.version).toBe(SCHEMA_VERSION)
    expect(s.profile.name).toMatch(/#\d{4}$/)
    expect(s.quests).toEqual({})
  })
})
