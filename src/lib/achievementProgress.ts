import type { GameId, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { ACHIEVEMENTS, type AchievementDef } from './achievements'
import { LEVELS_PER_GAME, xpForLevel } from './scoring'

/** Progress toward badges that count something. One-off feats (a perfect round) have none and return null. */
export interface AchievementProgress {
  value: number
  target: number
}

const levelsDone = (s: SaveData, g: GameId, upTo: number = LEVELS_PER_GAME) =>
  Array.from({ length: upTo }, (_, i) => i + 1).filter((l) => (s.levels[`${g}:${l}`]?.completions ?? 0) > 0).length
/** Locations open one after another, each behind levels 3, 6 and 9. */
const locationsOpen = (s: SaveData, g: GameId) => 1 + [3, 6, 9].filter((l) => (s.levels[`${g}:${l}`]?.completions ?? 0) > 0).length
const completed = (items: Record<string, { completedAt?: string | null }>) => Object.values(items).filter((x) => x.completedAt).length

const COUNTERS: Record<string, { target: number; value: (s: SaveData) => number }> = {
  'focus-starter': { target: 3, value: (s) => levelsDone(s, 'focus-finder', 3) },
  explorer: { target: 4, value: (s) => GAME_IDS.filter((g) => s.stats.perGame[g].completions > 0).length },
  'streak-3': { target: 3, value: (s) => s.stats.bestStreak },
  'streak-7': { target: 7, value: (s) => s.stats.bestStreak },
  'eagle-eye': { target: 12, value: (s) => levelsDone(s, 'focus-finder') },
  'memory-master': { target: 12, value: (s) => levelsDone(s, 'memory-matrix') },
  'pattern-hunter': { target: 12, value: (s) => levelsDone(s, 'pattern-pulse') },
  'rule-switcher': { target: 12, value: (s) => levelsDone(s, 'switch-sprint') },
  'hat-trick': { target: 3, value: (s) => Object.values(s.levels).filter((l) => l.stars === 3).length },
  constellation: { target: 36, value: (s) => Object.values(s.levels).reduce((a, l) => a + l.stars, 0) },
  'endless-runner': { target: 5, value: (s) => Math.max(...GAME_IDS.map((g) => s.stats.perGame[g].bestEndlessStage)) },
  questmaster: { target: 7, value: (s) => completed(s.quests) },
  'focus-explorer': { target: 4, value: (s) => locationsOpen(s, 'focus-finder') },
  'memory-explorer': { target: 4, value: (s) => locationsOpen(s, 'memory-matrix') },
  'pattern-explorer': { target: 4, value: (s) => locationsOpen(s, 'pattern-pulse') },
  'reflex-explorer': { target: 4, value: (s) => locationsOpen(s, 'switch-sprint') },
  'world-explorer': { target: 4, value: (s) => GAME_IDS.filter((g) => locationsOpen(s, g) >= 2).length },
  cartographer: { target: 48, value: (s) => GAME_IDS.reduce((a, g) => a + levelsDone(s, g), 0) },
  'five-day-explorer': { target: 5, value: (s) => s.stats.activeDates.length },
  'twenty-days': { target: 20, value: (s) => s.stats.activeDates.length },
  'weekly-regular': { target: 4, value: (s) => completed(s.weekly) },
  'daily-regular': { target: 10, value: (s) => completed(s.daily) },
  'rising-star': { target: xpForLevel(5), value: (s) => s.stats.totalXp },
}
export const COUNTED_ACHIEVEMENTS = Object.keys(COUNTERS)

export function achievementProgress(save: SaveData, id: string): AchievementProgress | null {
  const c = COUNTERS[id]
  return c ? { value: Math.min(c.target, Math.max(0, c.value(save))), target: c.target } : null
}

/** Locked badges the player is closest to, nearest first. Badges with no progress yet are left out. */
export function closestAchievements(save: SaveData, limit: number): { def: AchievementDef; progress: AchievementProgress }[] {
  return ACHIEVEMENTS.filter((a) => !save.achievements[a.id])
    .flatMap((def) => {
      const progress = achievementProgress(save, def.id)
      return progress && progress.value > 0 && progress.value < progress.target ? [{ def, progress }] : []
    })
    .sort((a, b) => b.progress.value / b.progress.target - a.progress.value / a.progress.target)
    .slice(0, limit)
}
