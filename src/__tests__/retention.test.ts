import { describe, expect, it } from 'vitest'
import type { GameResult, SaveData } from '@/types'
import { createEmptySave, sanitizeSave } from '@/lib/storage'
import { recordResult } from '@/lib/progression'
import { allWorlds, isLocationOpen, locationsOpened, nextWorldUnlock, suggestedLevel, worldProgress } from '@/lib/worlds'
import { WEEKLY_BONUS_XP, WEEKLY_GOAL_DEFS, WEEKLY_GOAL_MAP, WEEKLY_GOAL_XP, buildWeeklyGoals, weekStart, weeklyProgress } from '@/lib/weekly'
import { accuracyTrend, improvement, personalBests, recentChallenges } from '@/lib/trends'
import { challengeCode, challengeUrl, parseChallengeCode, shareText } from '@/lib/shareCard'
import { ACHIEVEMENTS } from '@/lib/achievements'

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

/** Play levels 1..n of a game on a given day. */
function clear(save: SaveData, gameId: GameResult['gameId'], upTo: number, day = '2026-12-21', from = 1): SaveData {
  let s = save
  for (let l = from; l <= upTo; l++)
    s = recordResult(s, result({ gameId, mode: { kind: 'level', level: l } }), new Date(`${day}T10:${String(l).padStart(2, '0')}:00`)).save
  return s
}

describe('worlds', () => {
  it('opens locations only through play: gate levels 3, 6, 9', () => {
    let s = createEmptySave()
    expect(isLocationOpen(s, 'focus-finder', 0)).toBe(true)
    expect(isLocationOpen(s, 'focus-finder', 1)).toBe(false)
    s = clear(s, 'focus-finder', 2)
    expect(isLocationOpen(s, 'focus-finder', 1)).toBe(false)
    s = clear(s, 'focus-finder', 3, '2026-12-21', 3)
    expect(isLocationOpen(s, 'focus-finder', 1)).toBe(true)
    expect(isLocationOpen(s, 'focus-finder', 2)).toBe(false)
    const w = worldProgress(s, 'focus-finder')
    expect(w.locations.map((l) => l.state)).toEqual(['mastered', 'open', 'locked', 'locked'])
    expect(w.completed).toBe(3)
    expect(w.frontier).toBe(1)
    expect(locationsOpened(s)).toBe(5) // 4 first locations + 1
    expect(suggestedLevel(s, 'focus-finder')).toBe(4)
  })

  it('reports the nearest unlock (location vs modifier)', () => {
    let s = createEmptySave()
    const n0 = nextWorldUnlock(s, 'memory-matrix')
    expect(n0?.kind).toBe('location')
    expect(n0?.levelsToGo).toBe(3)
    s = clear(s, 'memory-matrix', 3)
    const n1 = nextWorldUnlock(s, 'memory-matrix')
    // 3 cleared in total → Fog (4) is one away, next location gate (6) is three away.
    expect(n1?.kind).toBe('modifier')
    expect(n1?.levelsToGo).toBe(1)
  })

  it('explorer achievements fire from genuine progress only', () => {
    let s = createEmptySave()
    s = clear(s, 'pattern-pulse', 9)
    expect(s.achievements['pattern-explorer']).toBeTruthy()
    expect(s.achievements['focus-explorer']).toBeUndefined()
    expect(s.achievements['world-explorer']).toBeUndefined()
    for (const g of ['focus-finder', 'memory-matrix', 'switch-sprint'] as const) s = clear(s, g, 3)
    expect(s.achievements['world-explorer']).toBeTruthy()
    expect(allWorlds(s).every((w) => w.locations[1].state !== 'locked')).toBe(true)
  })
})

describe('weekly challenges', () => {
  it('is deterministic per week, three goals from distinct families', () => {
    const a = buildWeeklyGoals('2026-12-21', createEmptySave())
    const b = buildWeeklyGoals('2026-12-21', createEmptySave())
    expect(a).toEqual(b)
    expect(a).toHaveLength(3)
    const fams = a.map((g) => WEEKLY_GOAL_MAP[g.id].family)
    expect(new Set(fams).size).toBe(3)
    // Different weeks vary over a quarter.
    const weeks = Array.from({ length: 12 }, (_, i) => `2026-${String(1 + Math.floor(i / 4)).padStart(2, '0')}-${String(5 + (i % 4) * 7).padStart(2, '0')}`)
    const sets = new Set(
      weeks.map((w) =>
        buildWeeklyGoals(weekStart(w), createEmptySave())
          .map((g) => g.id)
          .join('|'),
      ),
    )
    expect(sets.size).toBeGreaterThan(4)
  })

  it('weekStart is Monday', () => {
    expect(weekStart('2026-12-27')).toBe('2026-12-21') // Sunday → previous Monday
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
    expect(weekStart('2026-12-22')).toBe('2026-12-21')
  })

  it('every goal counter works on recorded history', () => {
    let s = createEmptySave()
    const day = '2026-12-22'
    // 5 memory rounds, 1 of each other game, 3 perfect, records, a modifier clear
    s = clear(s, 'memory-matrix', 5, day)
    s = clear(s, 'focus-finder', 1, day)
    s = clear(s, 'pattern-pulse', 1, day)
    s = clear(s, 'switch-sprint', 1, day)
    s = recordResult(
      s,
      result({ gameId: 'focus-finder', mode: { kind: 'level', level: 1 }, score: 900, extras: { modifierCount: 1 } }),
      new Date(`${day}T12:00:00`),
    ).save
    s = recordResult(
      s,
      result({ gameId: 'focus-finder', mode: { kind: 'level', level: 1 }, score: 950, extras: { modifierCount: 2 } }),
      new Date(`${day}T12:01:00`),
    ).save
    const week = weekStart(day)
    const entries = s.history
    const counts = Object.fromEntries(WEEKLY_GOAL_DEFS.map((g) => [g.id, g.count(entries, s, week)]))
    expect(counts['rounds-memory-matrix']).toBe(5)
    expect(counts['all-four']).toBe(4)
    expect(counts['three-worlds']).toBe(4) // capped at the target when shown
    expect(counts['perfect-three']).toBe(10)
    expect(counts['best-three']).toBe(2) // only the two improved scores, not the eight first ones
    expect(counts['stars-many']).toBe(30)
    expect(counts['modifier-two']).toBe(2)
    expect(counts['four-days']).toBe(1)
    expect(counts['daily-two']).toBe(0)
  })

  it('awards goal XP once and the bonus once; survives a save round-trip', () => {
    // Force a week whose goals we control by stubbing the record.
    let s = createEmptySave()
    const day = '2026-12-22'
    const week = weekStart(day)
    s.weekly[week] = {
      week,
      goals: [
        { id: 'rounds-focus-finder', target: 2 },
        { id: 'all-four', target: 4 },
        { id: 'perfect-three', target: 1 },
      ],
      awarded: [],
      completedAt: null,
      bonusAwarded: false,
    }
    const o1 = recordResult(s, result({ gameId: 'focus-finder', mode: { kind: 'level', level: 1 } }), new Date(`${day}T10:00:00`))
    expect(o1.weekly?.goalsDone).toEqual(['Finish 1 perfect round'])
    expect(o1.weekly?.xp).toBe(WEEKLY_GOAL_XP)
    s = o1.save
    const xpBefore = s.stats.totalXp
    const o2 = recordResult(s, result({ gameId: 'focus-finder', mode: { kind: 'level', level: 2 } }), new Date(`${day}T10:01:00`))
    expect(o2.weekly?.goalsDone).toEqual(['Complete 2 Focus Finder rounds'])
    s = o2.save
    expect(s.stats.totalXp - xpBefore).toBeGreaterThanOrEqual(WEEKLY_GOAL_XP)
    // Replaying a done goal awards nothing extra from weekly.
    const o3 = recordResult(s, result({ gameId: 'focus-finder', mode: { kind: 'level', level: 2 } }), new Date(`${day}T10:02:00`))
    expect(o3.weekly).toBeUndefined()
    s = o3.save
    // Round-trip through storage keeps awarded goals.
    s = sanitizeSave(JSON.parse(JSON.stringify(s)))
    expect(s.weekly[week].awarded.sort()).toEqual(['perfect-three', 'rounds-focus-finder'])
    // Finish the set.
    for (const g of ['memory-matrix', 'pattern-pulse', 'switch-sprint'] as const)
      s = recordResult(s, result({ gameId: g, mode: { kind: 'level', level: 1 } }), new Date(`${day}T11:00:00`)).save
    expect(s.weekly[week].completedAt).toBeTruthy()
    expect(s.weekly[week].bonusAwarded).toBe(true)
    expect(s.achievements['weekly-challenger']).toBeTruthy()
    const prog = weeklyProgress(s, week)
    expect(prog.every((g) => g.done)).toBe(true)
    // Bonus only once.
    const xp2 = s.stats.totalXp
    s = recordResult(s, result({ gameId: 'switch-sprint', mode: { kind: 'level', level: 1 } }), new Date(`${day}T11:30:00`)).save
    expect(s.stats.totalXp - xp2).toBeLessThan(WEEKLY_BONUS_XP)
  })
})

describe('trends', () => {
  it('needs 2×window sessions before reporting improvement, then compares honestly', () => {
    let s = createEmptySave()
    expect(improvement(s, 'focus-finder')).toBeNull()
    for (let i = 0; i < 5; i++) s = recordResult(s, result({ accuracy: 0.6, correct: 6, incorrect: 4, score: 300 }), new Date(`2026-12-20T10:0${i}:00`)).save
    expect(improvement(s, 'focus-finder')).toBeNull()
    for (let i = 0; i < 5; i++) s = recordResult(s, result({ accuracy: 0.9, correct: 9, incorrect: 1, score: 450 }), new Date(`2026-12-21T10:0${i}:00`)).save
    const imp = improvement(s, 'focus-finder')!
    expect(imp.accuracyDelta).toBe(30)
    expect(imp.scoreDelta).toBeGreaterThan(0)
    expect(accuracyTrend(s, 'focus-finder')).toHaveLength(10)
    expect(accuracyTrend(s, 'focus-finder').at(-1)).toBe(0.9)
    expect(accuracyTrend(s, 'memory-matrix')).toEqual([])
  })

  it('personal bests and recent challenges come from records only', () => {
    let s = createEmptySave()
    expect(personalBests(s)).toEqual([])
    expect(recentChallenges(s)).toEqual([])
    s = clear(s, 'switch-sprint', 2)
    s = recordResult(s, result({ gameId: 'switch-sprint', mode: { kind: 'level', level: 2 }, score: 1200 })).save
    const pb = personalBests(s)
    expect(pb).toHaveLength(1)
    expect(pb[0]).toMatchObject({ gameId: 'switch-sprint', level: 2, score: 1200 })
    s = recordResult(s, result({ gameId: 'focus-finder', mode: { kind: 'daily', date: '2026-12-27' } }), new Date('2026-12-27T09:00:00')).save
    const rc = recentChallenges(s)
    expect(rc).toHaveLength(1)
    expect(rc[0].kind).toBe('daily')
  })
})

describe('share cards & challenge codes', () => {
  it('round-trips a challenge code', () => {
    const code = challengeCode('pattern-pulse', 7, 123456789)
    expect(code).toMatch(/^PP7-[0-9A-Z]+$/)
    expect(parseChallengeCode(code)).toEqual({ gameId: 'pattern-pulse', level: 7, seed: 123456789 })
    expect(parseChallengeCode(code.toLowerCase())).toEqual({ gameId: 'pattern-pulse', level: 7, seed: 123456789 })
    expect(parseChallengeCode('XX7-ABC')).toBeNull()
    expect(parseChallengeCode('PP13-ABC')).toBeNull()
    expect(parseChallengeCode('hello')).toBeNull()
    expect(challengeUrl('https://x.test', 'pattern-pulse', 7, 123456789)).toBe('https://x.test/play/pattern-pulse/7?seed=21i3v9&challenge=1')
  })

  it('share text never claims a leaderboard and includes the code', () => {
    const t = shareText({
      kind: 'best',
      headline: 'New personal best',
      title: 'Focus Finder',
      score: 1500,
      stars: 3,
      accuracy: 1,
      code: 'FF3-ABC',
      url: 'https://x.test',
      accent: ['#000', '#fff'],
    })
    expect(t).toContain('FF3-ABC')
    expect(t).toContain('1,500')
    expect(t.toLowerCase()).not.toContain('leaderboard')
    expect(t.toLowerCase()).not.toContain('rank')
  })
})

describe('achievements', () => {
  it('has unique ids and every check runs on an empty save without throwing', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    const s = createEmptySave()
    for (const a of ACHIEVEMENTS) {
      expect(() =>
        a.check(s, {
          gameId: 'focus-finder',
          level: 1,
          stars: 0,
          accuracy: 0,
          correct: 0,
          incorrect: 0,
          timeMs: 0,
          completed: false,
          isDaily: false,
          isEndless: false,
        }),
      ).not.toThrow()
    }
  })

  it('five-day explorer counts distinct days, not consecutive ones', () => {
    let s = createEmptySave()
    for (const d of ['2026-12-01', '2026-12-03', '2026-12-09', '2026-12-15', '2026-12-22']) s = recordResult(s, result({}), new Date(`${d}T10:00:00`)).save
    expect(s.achievements['five-day-explorer']).toBeTruthy()
    expect(s.stats.bestStreak).toBe(1)
  })

  it('twist taster requires a modifier on a completed level', () => {
    let s = createEmptySave()
    s = recordResult(s, result({ extras: { modifierCount: 0 } })).save
    expect(s.achievements['modifier-maven']).toBeUndefined()
    s = recordResult(s, result({ extras: { modifierCount: 1 } })).save
    expect(s.achievements['modifier-maven']).toBeTruthy()
  })
})

describe('rename migration', () => {
  it('moves a save stored under the old BrainDash key to the Mindlands key', async () => {
    const { loadSave, STORAGE_KEY, LEGACY_STORAGE_KEY } = await import('@/lib/storage')
    const store = new Map<string, string>()
    const ls = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    }
    ;(globalThis as unknown as { window: unknown }).window = { localStorage: ls }
    const old = createEmptySave()
    old.stats.totalXp = 777
    store.set(LEGACY_STORAGE_KEY, JSON.stringify(old))
    const r = loadSave()
    expect(r.fresh).toBe(false)
    expect(r.data.stats.totalXp).toBe(777)
    expect(store.has(STORAGE_KEY)).toBe(true)
    expect(store.has(LEGACY_STORAGE_KEY)).toBe(false)
    delete (globalThis as unknown as { window?: unknown }).window
  })
})
