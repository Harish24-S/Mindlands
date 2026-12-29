import type { GameResult, Tier } from '@/types'

export const LEVELS_PER_GAME = 12

export const TIERS: Tier[] = ['Beginner', 'Intermediate', 'Advanced', 'Expert']

export function tierForLevel(level: number): Tier {
  if (level <= 3) return 'Beginner'
  if (level <= 6) return 'Intermediate'
  if (level <= 9) return 'Advanced'
  return 'Expert'
}

export const TIER_MULTIPLIER: Record<Tier, number> = {
  Beginner: 1,
  Intermediate: 1.5,
  Advanced: 2,
  Expert: 2.5,
}

export const TIER_COLORS: Record<Tier, string> = {
  Beginner: 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10',
  Intermediate: 'text-cyan-400 border-cyan-400/30 bg-cyan-400/10',
  Advanced: 'text-violet-400 border-violet-400/30 bg-violet-400/10',
  Expert: 'text-coral-400 border-coral-400/30 bg-coral-400/10',
}

/** Star thresholds as fraction of the level's target score. */
export const STAR_THRESHOLDS = { two: 0.6, three: 0.9 } as const

/**
 * Stars:
 *  0 – not completed
 *  1 – completed
 *  2 – completed with score >= 60% of target
 *  3 – completed with score >= 90% of target
 */
export function calcStars(result: Pick<GameResult, 'completed' | 'score' | 'targetScore'>): 0 | 1 | 2 | 3 {
  if (!result.completed) return 0
  const ratio = result.targetScore > 0 ? result.score / result.targetScore : 0
  if (ratio >= STAR_THRESHOLDS.three) return 3
  if (ratio >= STAR_THRESHOLDS.two) return 2
  return 1
}

export function starScoreCutoffs(targetScore: number) {
  return {
    two: Math.ceil(targetScore * STAR_THRESHOLDS.two),
    three: Math.ceil(targetScore * STAR_THRESHOLDS.three),
  }
}

/** Share of a level a player has to get right for it to count as cleared. Guessing one of four gets about a quarter. */
export const CLEAR_SHARE = 0.4

/**
 * Whether a level was cleared. Reaching the end isn't enough: a level left running, or tapped at
 * random, must not hand out stars, XP and the next level. `chances` is every decision the level asked for.
 */
export function clearedLevel(correct: number, chances: number): boolean {
  return correct > 0 && chances > 0 && correct / chances >= CLEAR_SHARE
}

/** The parts always add up to `total` (before quest and weekly bonuses, which the note and `weeklyBonus` carry). */
export interface XpBreakdown {
  base: number
  accuracyBonus: number
  starBonus: number
  firstClearBonus: number
  total: number
  note: string
  /** XP from weekly-challenge goals completed by this session. */
  weeklyBonus?: number
}

export const BASE_LEVEL_XP = 50
export const REPLAY_XP = 10
export const ENDLESS_STAGE_XP = 15
export const DAILY_XP = 120

/**
 * XP for a level attempt. Transparent rules:
 *  - base: 50 × tier multiplier, only when the level is completed
 *  - accuracy ≥ 95%: +30% of base
 *  - stars: 2★ +15, 3★ +50
 *  - first ever completion of this level: +25
 * Replays that don't improve stars earn a flat 10 XP (no farming).
 */
export function calcLevelXp(args: {
  level: number
  stars: 0 | 1 | 2 | 3
  accuracy: number
  previousStars: 0 | 1 | 2 | 3
  previousCompletions: number
  /** False when nothing was answered correctly, so an untouched game earns nothing. */
  tried?: boolean
}): XpBreakdown {
  const { level, stars, accuracy, previousStars, previousCompletions } = args
  if (stars === 0) {
    const consolation = previousCompletions === 0 && args.tried !== false ? 5 : 0
    return { base: consolation, accuracyBonus: 0, starBonus: 0, firstClearBonus: 0, total: consolation, note: 'Level not completed' }
  }
  const improved = stars > previousStars
  if (!improved && previousCompletions > 0) {
    return { base: REPLAY_XP, accuracyBonus: 0, starBonus: 0, firstClearBonus: 0, total: REPLAY_XP, note: 'Replay — improve your stars for full XP' }
  }
  if (previousCompletions > 0) {
    // Only award the star improvement delta on replays.
    const gain = (stars === 3 ? 50 : 15) - (previousStars === 2 ? 15 : 0)
    return { base: REPLAY_XP, accuracyBonus: 0, starBonus: gain, firstClearBonus: 0, total: REPLAY_XP + gain, note: 'Improved stars' }
  }
  const base = Math.round(BASE_LEVEL_XP * TIER_MULTIPLIER[tierForLevel(level)])
  const accuracyBonus = accuracy >= 0.95 ? Math.round(base * 0.3) : 0
  const starBonus = stars === 3 ? 50 : stars === 2 ? 15 : 0
  const firstClearBonus = 25
  return { base, accuracyBonus, starBonus, firstClearBonus, total: base + accuracyBonus + starBonus + firstClearBonus, note: 'First clear' }
}

/** Cumulative XP required to reach player level `n` (level 1 = 0). */
export function xpForLevel(n: number): number {
  if (n <= 1) return 0
  return Math.round(100 * Math.pow(n - 1, 1.55))
}

export function playerLevelFromXp(xp: number): { level: number; current: number; needed: number; progress: number; title: string } {
  let level = 1
  while (xpForLevel(level + 1) <= xp && level < 200) level++
  const start = xpForLevel(level)
  const end = xpForLevel(level + 1)
  const current = xp - start
  const needed = end - start
  return { level, current, needed, progress: Math.min(1, current / needed), title: titleForPlayerLevel(level) }
}

export function titleForPlayerLevel(level: number): string {
  if (level < 3) return 'Rookie'
  if (level < 6) return 'Apprentice'
  if (level < 10) return 'Challenger'
  if (level < 15) return 'Strategist'
  if (level < 22) return 'Virtuoso'
  if (level < 30) return 'Mastermind'
  return 'Legend'
}

/** The next title on the way up, or null at the top. */
export function nextTitle(level: number): { level: number; name: string } | null {
  const now = titleForPlayerLevel(level)
  for (let l = level + 1; l <= 30; l++) if (titleForPlayerLevel(l) !== now) return { level: l, name: titleForPlayerLevel(l) }
  return null
}

export function formatScore(n: number): string {
  return Math.round(n).toLocaleString('en-US')
}

export function formatTime(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(s / 60)
  const r = s % 60
  return m > 0 ? `${m}m ${r}s` : `${r}s`
}

export function formatPct(x: number): string {
  return `${Math.round(x * 100)}%`
}
