import type { DifficultyProfile } from '@/lib/difficulty'
import type { ModifierId } from '@/lib/modifiers'

export type GameId = 'focus-finder' | 'memory-matrix' | 'pattern-pulse' | 'switch-sprint'

export const GAME_IDS: GameId[] = ['focus-finder', 'memory-matrix', 'pattern-pulse', 'switch-sprint']

export type Tier = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert'

export type PlayMode =
  /** `challenge`: opened from a friend's code. Fixed settings, and playable before the level is unlocked. */
  | { kind: 'level'; level: number; warmup?: boolean; challenge?: boolean }
  | { kind: 'endless' }
  | { kind: 'daily'; date: string }
  /** Personalised Daily Quest step (1–3). The step's level/seed live in the quest record. */
  | { kind: 'quest'; date: string; step: number }

/** Result reported by a game component when a session ends. */
export interface GameResult {
  gameId: GameId
  mode: PlayMode
  seed: number
  score: number
  correct: number
  incorrect: number
  /** 0..1 */
  accuracy: number
  timeMs: number
  /** Whether the player reached the end of the level (vs. failing out). */
  completed: boolean
  maxCombo: number
  /** Game specific extras (e.g. bestSequence, stagesCleared). */
  extras?: Record<string, number>
  /** Score needed for 3 stars (from config). */
  targetScore: number
}

export interface LevelRecord {
  bestScore: number
  stars: 0 | 1 | 2 | 3
  plays: number
  completions: number
  bestAccuracy: number
  bestTimeMs: number | null
  lastPlayedAt: string
}

export interface HistoryEntry {
  id: string
  at: string
  gameId: GameId
  mode: PlayMode
  score: number
  accuracy: number
  stars: 0 | 1 | 2 | 3
  xp: number
  timeMs: number
  completed: boolean
  /** Highest score so far, including the first score ever set. */
  isRecord: boolean
  /** Beat a score that already existed (entries recorded since schema v5). */
  beatBest?: boolean
  /** Answer counts (entries recorded since schema v4). */
  correct?: number
  incorrect?: number
  /** Number of modifiers active (level play only). */
  modifiers?: number
}

/** One goal of the shared weekly challenge. */
export interface WeeklyGoal {
  id: string
  target: number
}

export interface WeeklyRecord {
  /** Monday of the week, YYYY-MM-DD. */
  week: string
  goals: WeeklyGoal[]
  /** Goal ids whose XP has been awarded. */
  awarded: string[]
  completedAt: string | null
  bonusAwarded: boolean
}

export interface DailyRecord {
  date: string
  gameId: GameId
  bestScore: number
  stars: 0 | 1 | 2 | 3
  plays: number
  completedAt: string | null
  xpAwarded: boolean
}

export interface Preferences {
  /** Global sound switch. The settings below only matter while this is on. */
  sound: boolean
  /** Volumes are slider positions, 0..1. */
  volume: number
  effects: boolean
  effectsVolume: number
  ambient: boolean
  ambientVolume: number
  reduceMotion: boolean
  theme: 'dark'
  showKeyboardHints: boolean
  /** Skip the instruction screen for games already played once. */
  skipSeenIntros: boolean
}

export interface QuestStep {
  gameId: GameId
  level: number
  seed: number
  /** Why this step was picked, shown to the player. */
  reason: string
  score: number | null
  stars: 0 | 1 | 2 | 3
  completedAt: string | null
}

export interface QuestRecord {
  date: string
  steps: QuestStep[]
  completedAt: string | null
  bonusAwarded: boolean
}

export interface PlayerProfile {
  /** Local display name; auto-generated, editable, never sent anywhere. */
  name: string
  /** Stable per-browser seed used to personalise quests. */
  seed: number
  seenIntros: GameId[]
  warmupDone: boolean
  /** Last chosen modifiers per game (level play only). */
  activeModifiers: Partial<Record<GameId, ModifierId[]>>
  /** Modifiers whose instructions the player has already seen. */
  seenModifiers: ModifierId[]
  /** Chosen emblem frame (see lib/frames.ts). */
  frame: string
  /** When the dashboard last showed what's new, and the frames owned by then. Null before the first visit. */
  seenAt: string | null
  seenFrames: string[]
}

export interface PlayerStats {
  totalXp: number
  gamesCompleted: number
  totalPlays: number
  totalCorrect: number
  totalIncorrect: number
  totalTimeMs: number
  currentStreak: number
  bestStreak: number
  lastPlayedDate: string | null
  /** Every day with at least one completion. Only ever goes up. */
  daysPlayed: number
  /** ISO dates (YYYY-MM-DD) with at least one completion, most recent 60. */
  activeDates: string[]
  perGame: Record<
    GameId,
    { plays: number; completions: number; bestScore: number; bestEndlessStage: number; bestEndlessScore: number; extras: Record<string, number> }
  >
}

export interface SaveData {
  version: number
  createdAt: string
  updatedAt: string
  stats: PlayerStats
  levels: Record<string, LevelRecord> // key `${gameId}:${level}`
  achievements: Record<string, string> // id -> unlockedAt ISO
  history: HistoryEntry[]
  daily: Record<string, DailyRecord> // date -> record
  quests: Record<string, QuestRecord> // date -> personalised quest
  weekly: Record<string, WeeklyRecord> // week start -> weekly challenge
  /** Adaptive difficulty profile per game (see lib/difficulty.ts). */
  difficulty: Record<GameId, DifficultyProfile>
  profile: PlayerProfile
  preferences: Preferences
}
