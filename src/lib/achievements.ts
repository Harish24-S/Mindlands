import type { GameId, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { LEVELS_PER_GAME, playerLevelFromXp } from './scoring'

export interface AchievementDef {
  id: string
  name: string
  description: string
  icon: string // lucide icon name key handled in UI
  tier: 'bronze' | 'silver' | 'gold'
  /** Returns true when unlocked given the save + the just-recorded attempt context. */
  check: (save: SaveData, ctx: AchievementContext) => boolean
}

export interface AchievementContext {
  gameId: GameId
  level: number | null
  stars: 0 | 1 | 2 | 3
  accuracy: number
  correct: number
  incorrect: number
  timeMs: number
  completed: boolean
  isDaily: boolean
  isEndless: boolean
  endlessStage?: number
  /** Modifiers active during this session (level play only). */
  modifierCount?: number
  /** This session set a new personal best. */
  isRecord?: boolean
}

const allLevels = Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1)
/** A location opens when the level before it is completed; location i gate = level 3·i. */
const locationOpen = (save: SaveData, g: GameId, index: number) => index === 0 || levelDone(save, g, index * 3)
const worldLocationsOpen = (save: SaveData, g: GameId) => [0, 1, 2, 3].filter((i) => locationOpen(save, g, i)).length
/** Completed sessions (level/quest) in chronological order, newest first in history. */
const recentPlays = (save: SaveData, n: number) => save.history.filter((h) => h.mode.kind === 'level' || h.mode.kind === 'quest').slice(0, n)

const levelDone = (save: SaveData, g: GameId, lvl: number) => (save.levels[`${g}:${lvl}`]?.completions ?? 0) > 0

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-victory',
    name: 'First Victory',
    description: 'Complete any level.',
    icon: 'trophy',
    tier: 'bronze',
    check: (s) => s.stats.gamesCompleted >= 1,
  },
  {
    id: 'focus-starter',
    name: 'Focus Starter',
    description: 'Complete the first three Focus Finder levels.',
    icon: 'scan-eye',
    tier: 'bronze',
    check: (s) => [1, 2, 3].every((l) => levelDone(s, 'focus-finder', l)),
  },
  {
    id: 'explorer',
    name: 'Mindlands Explorer',
    description: 'Complete a level in all four games.',
    icon: 'compass',
    tier: 'bronze',
    check: (s) => GAME_IDS.every((g) => s.stats.perGame[g].completions > 0),
  },
  {
    id: 'perfect-round',
    name: 'Perfect Round',
    description: 'Finish a level with 100% accuracy (10+ answers).',
    icon: 'target',
    tier: 'silver',
    check: (_s, c) => c.completed && c.incorrect === 0 && c.correct >= 10,
  },
  {
    id: 'speed-demon',
    name: 'Speed Demon',
    description: 'Earn three stars on a level in under 30 seconds.',
    icon: 'zap',
    tier: 'silver',
    check: (_s, c) => c.level !== null && c.stars === 3 && c.timeMs < 30_000,
  },
  {
    id: 'daily-challenger',
    name: 'Daily Challenger',
    description: 'Complete a Daily Challenge.',
    icon: 'calendar-check',
    tier: 'bronze',
    check: (s) => Object.values(s.daily).some((d) => d.completedAt),
  },
  {
    id: 'streak-3',
    name: 'Warm Up',
    description: 'Play on three days in a row.',
    icon: 'flame',
    tier: 'bronze',
    check: (s) => s.stats.bestStreak >= 3,
  },
  {
    id: 'streak-7',
    name: 'Seven-Day Streak',
    description: 'Play on seven days in a row.',
    icon: 'flame',
    tier: 'gold',
    check: (s) => s.stats.bestStreak >= 7,
  },
  {
    id: 'memory-master',
    name: 'Memory Master',
    description: 'Complete all 12 Memory Matrix levels.',
    icon: 'grid-3x3',
    tier: 'gold',
    check: (s) => Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1).every((l) => levelDone(s, 'memory-matrix', l)),
  },
  {
    id: 'pattern-hunter',
    name: 'Pattern Hunter',
    description: 'Complete all 12 Pattern Pulse levels.',
    icon: 'shapes',
    tier: 'gold',
    check: (s) => Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1).every((l) => levelDone(s, 'pattern-pulse', l)),
  },
  {
    id: 'rule-switcher',
    name: 'Rule Switcher',
    description: 'Complete all 12 Switch Sprint levels.',
    icon: 'shuffle',
    tier: 'gold',
    check: (s) => Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1).every((l) => levelDone(s, 'switch-sprint', l)),
  },
  {
    id: 'eagle-eye',
    name: 'Eagle Eye',
    description: 'Complete all 12 Focus Finder levels.',
    icon: 'eye',
    tier: 'gold',
    check: (s) => Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1).every((l) => levelDone(s, 'focus-finder', l)),
  },
  {
    id: 'hat-trick',
    name: 'Hat-Trick',
    description: 'Earn three stars on three different levels.',
    icon: 'sparkles',
    tier: 'silver',
    check: (s) => Object.values(s.levels).filter((l) => l.stars === 3).length >= 3,
  },
  {
    id: 'constellation',
    name: 'Constellation',
    description: 'Collect 36 stars in total.',
    icon: 'star',
    tier: 'gold',
    check: (s) => Object.values(s.levels).reduce((a, l) => a + l.stars, 0) >= 36,
  },
  {
    id: 'endless-runner',
    name: 'Endless Runner',
    description: 'Clear five stages in any Endless mode.',
    icon: 'infinity',
    tier: 'silver',
    check: (s) => GAME_IDS.some((g) => s.stats.perGame[g].bestEndlessStage >= 5),
  },
  {
    id: 'quest-runner',
    name: 'Quest Runner',
    description: 'Complete your first Daily Quest.',
    icon: 'map',
    tier: 'bronze',
    check: (s) => Object.values(s.quests).some((q) => q.completedAt),
  },
  {
    id: 'questmaster',
    name: 'Questmaster',
    description: 'Complete seven Daily Quests.',
    icon: 'map',
    tier: 'gold',
    check: (s) => Object.values(s.quests).filter((q) => q.completedAt).length >= 7,
  },
  // --- Worlds -------------------------------------------------------------
  {
    id: 'focus-explorer',
    name: 'Focus Explorer',
    description: 'Open every location in Focus World.',
    icon: 'eye',
    tier: 'silver',
    check: (s) => worldLocationsOpen(s, 'focus-finder') === 4,
  },
  {
    id: 'memory-explorer',
    name: 'Memory Explorer',
    description: 'Open every location in Memory World.',
    icon: 'grid-3x3',
    tier: 'silver',
    check: (s) => worldLocationsOpen(s, 'memory-matrix') === 4,
  },
  {
    id: 'pattern-explorer',
    name: 'Pattern Explorer',
    description: 'Open every location in Pattern World.',
    icon: 'shapes',
    tier: 'silver',
    check: (s) => worldLocationsOpen(s, 'pattern-pulse') === 4,
  },
  {
    id: 'reflex-explorer',
    name: 'Reflex Explorer',
    description: 'Open every location in the Reflex & Switching World.',
    icon: 'shuffle',
    tier: 'silver',
    check: (s) => worldLocationsOpen(s, 'switch-sprint') === 4,
  },
  {
    id: 'world-explorer',
    name: 'World Explorer',
    description: 'Open a second location in all four worlds.',
    icon: 'compass',
    tier: 'silver',
    check: (s) => GAME_IDS.every((g) => worldLocationsOpen(s, g) >= 2),
  },
  {
    id: 'cartographer',
    name: 'Cartographer',
    description: 'Complete all 48 levels across every world.',
    icon: 'map',
    tier: 'gold',
    check: (s) => GAME_IDS.every((g) => allLevels.every((l) => levelDone(s, g, l))),
  },
  // --- Consistency & exploration ------------------------------------------
  {
    id: 'five-day-explorer',
    name: 'Five-Day Explorer',
    description: 'Play on five different days (they don’t need to be in a row).',
    icon: 'calendar-check',
    tier: 'bronze',
    check: (s) => s.stats.activeDates.length >= 5,
  },
  {
    id: 'twenty-days',
    name: 'Regular',
    description: 'Play on twenty different days.',
    icon: 'calendar-check',
    tier: 'silver',
    check: (s) => s.stats.activeDates.length >= 20,
  },
  {
    id: 'weekly-challenger',
    name: 'Weekly Challenger',
    description: 'Complete all three goals of a Weekly Challenge.',
    icon: 'trophy',
    tier: 'silver',
    check: (s) => Object.values(s.weekly).some((w) => w.completedAt),
  },
  {
    id: 'weekly-regular',
    name: 'Weekly Regular',
    description: 'Complete four Weekly Challenges.',
    icon: 'trophy',
    tier: 'gold',
    check: (s) => Object.values(s.weekly).filter((w) => w.completedAt).length >= 4,
  },
  {
    id: 'modifier-maven',
    name: 'Twist Taster',
    description: 'Complete a level with a modifier switched on.',
    icon: 'sparkles',
    tier: 'bronze',
    check: (_s, c) => c.completed && (c.modifierCount ?? 0) > 0,
  },
  {
    id: 'self-improver',
    name: 'Self-Improver',
    description: 'Beat a score you already set, ten times.',
    icon: 'trending-up',
    tier: 'silver',
    check: (s) => s.history.filter((h) => (h.beatBest ?? h.isRecord) && h.completed && (h.mode.kind === 'level' || h.mode.kind === 'quest')).length >= 10,
  },
  {
    id: 'steady-hand',
    name: 'Steady Hand',
    description: 'Finish five sessions in a row at 90%+ accuracy.',
    icon: 'target',
    tier: 'silver',
    check: (s) => {
      const r = recentPlays(s, 5)
      return r.length === 5 && r.every((h) => h.completed && h.accuracy >= 0.9)
    },
  },
  {
    id: 'daily-regular',
    name: 'Daily Regular',
    description: 'Complete ten Daily Challenges.',
    icon: 'calendar-check',
    tier: 'silver',
    check: (s) => Object.values(s.daily).filter((d) => d.completedAt).length >= 10,
  },
  {
    id: 'rising-star',
    name: 'Rising Star',
    description: 'Reach player level 5.',
    icon: 'trending-up',
    tier: 'silver',
    check: (s) => playerLevelFromXp(s.stats.totalXp).level >= 5,
  },
]

export const ACHIEVEMENT_MAP = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]))

export function evaluateAchievements(save: SaveData, ctx: AchievementContext): string[] {
  const unlocked: string[] = []
  for (const a of ACHIEVEMENTS) {
    if (save.achievements[a.id]) continue
    try {
      if (a.check(save, ctx)) unlocked.push(a.id)
    } catch {
      /* a broken check must never crash gameplay */
    }
  }
  return unlocked
}
