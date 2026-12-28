import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { COUNTED_ACHIEVEMENTS, achievementProgress, closestAchievements } from '@/lib/achievementProgress'
import { createEmptySave } from '@/lib/storage'
import { GAME_IDS, type SaveData } from '@/types'

const ctx = {
  gameId: 'focus-finder',
  level: 1,
  stars: 1,
  accuracy: 0.5,
  correct: 1,
  incorrect: 1,
  timeMs: 60_000,
  completed: true,
  isDaily: false,
  isEndless: false,
} as never

/** A save with the first `n` levels of every game cleared, plus matching counters. */
function saveWith(n: number): SaveData {
  const s = createEmptySave()
  for (const g of GAME_IDS) {
    for (let l = 1; l <= Math.min(12, n); l++)
      s.levels[`${g}:${l}`] = { bestScore: 1, stars: l % 2 ? 3 : 1, plays: 1, completions: 1, bestAccuracy: 1, bestTimeMs: 1, lastPlayedAt: s.createdAt }
    s.stats.perGame[g].completions = n
    s.stats.perGame[g].bestEndlessStage = Math.max(0, n - 5)
  }
  s.stats.bestStreak = n
  s.stats.activeDates = Array.from({ length: n * 2 }, (_, i) => `2026-01-${i + 1}`)
  s.stats.totalXp = n * 100
  for (let i = 0; i < n; i++) {
    s.daily[`d${i}`] = { completedAt: 'x' } as never
    s.quests[`q${i}`] = { completedAt: 'x' } as never
    s.weekly[`w${i}`] = { completedAt: 'x' } as never
  }
  return s
}

describe('achievement progress', () => {
  it('reaches its target exactly when the badge itself would unlock', () => {
    for (let n = 0; n <= 12; n++) {
      const s = saveWith(n)
      for (const id of COUNTED_ACHIEVEMENTS) {
        const def = ACHIEVEMENTS.find((a) => a.id === id)!
        expect(def, id).toBeDefined()
        const p = achievementProgress(s, id)!
        expect(p.value >= p.target, `${id} at ${n}`).toBe(def.check(s, ctx))
      }
    }
  })
  it('has no progress for one-off feats', () => {
    expect(achievementProgress(saveWith(3), 'perfect-round')).toBeNull()
  })
  it('lists only locked, started badges, nearest first', () => {
    const s = saveWith(4)
    s.achievements['hat-trick'] = 'x'
    const near = closestAchievements(s, 5)
    expect(near.length).toBeGreaterThan(0)
    expect(near.some((n) => n.def.id === 'hat-trick')).toBe(false)
    const r = near.map((n) => n.progress.value / n.progress.target)
    expect(r).toEqual([...r].sort((a, b) => b - a))
    expect(r.every((x) => x > 0 && x < 1)).toBe(true)
    expect(closestAchievements(createEmptySave(), 5).every((n) => n.progress.value > 0)).toBe(true)
  })
})
