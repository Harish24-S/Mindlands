import type { GameId, HistoryEntry, SaveData, WeeklyGoal, WeeklyRecord } from '@/types'
import { addDays, todayKey } from './dailyChallenge'
import { createRng, hashString } from './random'

/**
 * Weekly challenges — three optional goals, the same for everyone in a given
 * week, generated deterministically from the week's Monday. Progress is
 * counted from the player's own recorded history; nothing is invented.
 *
 * Rewards are modest and additive (XP per goal + a completion bonus). There
 * is no penalty for skipping a week and no countdown beyond the week itself.
 */

export const WEEKLY_GOAL_XP = 40
export const WEEKLY_BONUS_XP = 120
export const WEEKLY_GOALS = 3

export interface WeeklyGoalDef {
  id: string
  /** Title with {n} replaced by the target. */
  title: string
  description: string
  target: number
  /** Family tag — at most one goal per family per week, for variety. */
  family: 'rounds' | 'variety' | 'quality' | 'challenge' | 'explore'
  gameId?: GameId
  count: (entries: HistoryEntry[], save: SaveData, week: string) => number
}

const isPlay = (h: HistoryEntry) => h.mode.kind === 'level' || h.mode.kind === 'quest'
const isPerfect = (h: HistoryEntry) => h.completed && (h.incorrect ?? 1) === 0 && (h.correct ?? 0) >= 10
const inWeek = (iso: string, week: string) => {
  const d = iso.slice(0, 10)
  return d >= week && d < addDays(week, 7)
}

const roundsGoal = (gameId: GameId, label: string, target: number): WeeklyGoalDef => ({
  id: `rounds-${gameId}`,
  title: `Complete {n} ${label} rounds`,
  description: `Finish ${target} ${label} levels (any level, Quest steps count).`,
  target,
  family: 'rounds',
  gameId,
  count: (e) => e.filter((h) => h.gameId === gameId && isPlay(h) && h.completed).length,
})

export const WEEKLY_GOAL_DEFS: WeeklyGoalDef[] = [
  roundsGoal('memory-matrix', 'Memory Matrix', 5),
  roundsGoal('focus-finder', 'Focus Finder', 5),
  roundsGoal('pattern-pulse', 'Pattern Pulse', 5),
  roundsGoal('switch-sprint', 'Switch Sprint', 5),
  {
    id: 'all-four',
    title: 'Play all four games',
    description: 'Complete at least one round in every world.',
    target: 4,
    family: 'variety',
    count: (e) => new Set(e.filter((h) => h.completed).map((h) => h.gameId)).size,
  },
  {
    id: 'three-worlds',
    title: 'Visit {n} different worlds',
    description: 'Complete a level in three of the four worlds.',
    target: 3,
    family: 'variety',
    count: (e) => Math.min(3, new Set(e.filter((h) => h.completed && isPlay(h)).map((h) => h.gameId)).size),
  },
  {
    id: 'perfect-three',
    title: 'Achieve {n} perfect rounds',
    description: '100% accuracy on a completed level with at least 10 answers.',
    target: 3,
    family: 'quality',
    count: (e) => e.filter(isPerfect).length,
  },
  {
    id: 'three-star-four',
    title: 'Earn three stars {n} times',
    description: 'Any level, any world — replays count.',
    target: 4,
    family: 'quality',
    count: (e) => e.filter((h) => isPlay(h) && h.stars === 3).length,
  },
  {
    id: 'best-three',
    title: 'Beat {n} personal bests',
    description: 'Set a new best score on three different plays.',
    target: 3,
    family: 'quality',
    count: (e) => e.filter((h) => h.isRecord && h.completed).length,
  },
  {
    id: 'daily-two',
    title: 'Complete {n} Daily Challenges',
    description: 'Two of this week’s shared daily challenges.',
    target: 2,
    family: 'challenge',
    count: (_e, s, week) => Object.values(s.daily).filter((d) => d.completedAt && inWeek(d.completedAt, week)).length,
  },
  {
    id: 'quest-three',
    title: 'Finish {n} Daily Quests',
    description: 'Complete all three steps of a quest on three days.',
    target: 3,
    family: 'challenge',
    count: (_e, s, week) => Object.values(s.quests).filter((q) => q.completedAt && inWeek(q.completedAt, week)).length,
  },
  {
    id: 'modifier-two',
    title: 'Clear {n} levels with a modifier on',
    description: 'Fog, Mirror, Reverse, Rule Shift or Double Signal.',
    target: 2,
    family: 'explore',
    count: (e) => e.filter((h) => h.completed && (h.modifiers ?? 0) > 0).length,
  },
  {
    id: 'four-days',
    title: 'Play on {n} different days',
    description: 'Consistency over volume — any completed round counts.',
    target: 4,
    family: 'explore',
    count: (e) => new Set(e.filter((h) => h.completed).map((h) => h.at.slice(0, 10))).size,
  },
]

export const WEEKLY_GOAL_MAP: Record<string, WeeklyGoalDef> = Object.fromEntries(WEEKLY_GOAL_DEFS.map((g) => [g.id, g]))

/** Monday (YYYY-MM-DD) of the week containing `date`. */
export function weekStart(date = todayKey()): string {
  const d = new Date(`${date}T00:00:00`)
  const dow = (d.getDay() + 6) % 7 // Monday = 0
  return addDays(date, -dow)
}

export function weekEnd(week: string): string {
  return addDays(week, 6)
}

/** Deterministic goal selection: three goals from distinct families. */
export function buildWeeklyGoals(week: string): WeeklyGoal[] {
  const rng = createRng(hashString(`braindash-weekly-v1-${week}`))
  const pool = rng.shuffle(WEEKLY_GOAL_DEFS)
  const picked: WeeklyGoalDef[] = []
  const families = new Set<string>()
  // Seeded shuffle, then greedy family filter so no two goals feel the same.
  for (const g of pool) {
    if (families.has(g.family)) continue
    picked.push(g)
    families.add(g.family)
    if (picked.length === WEEKLY_GOALS) break
  }
  return picked.map((g) => ({ id: g.id, target: g.target }))
}

export function ensureWeekly(save: SaveData, week: string): WeeklyRecord {
  return save.weekly[week] ?? { week, goals: buildWeeklyGoals(week), awarded: [], completedAt: null, bonusAwarded: false }
}

export interface WeeklyGoalProgress {
  goal: WeeklyGoal
  def: WeeklyGoalDef
  title: string
  count: number
  done: boolean
}

export function weeklyProgress(save: SaveData, week: string, rec = ensureWeekly(save, week)): WeeklyGoalProgress[] {
  const entries = save.history.filter((h) => inWeek(h.at, week))
  return rec.goals
    .map((goal) => {
      const def = WEEKLY_GOAL_MAP[goal.id]
      if (!def) return null
      const count = Math.min(goal.target, def.count(entries, save, week))
      return { goal, def, title: def.title.replace('{n}', String(goal.target)), count, done: count >= goal.target }
    })
    .filter((x): x is WeeklyGoalProgress => x !== null)
}

export function weeklyDoneCount(save: SaveData, week: string): number {
  return weeklyProgress(save, week).filter((g) => g.done).length
}

/** Weeks whose challenge was fully completed, newest first. */
export function completedWeeks(save: SaveData): WeeklyRecord[] {
  return Object.values(save.weekly)
    .filter((w) => w.completedAt)
    .sort((a, b) => (a.week < b.week ? 1 : -1))
}

/** Label like "Mon 22 – Sun 28 Dec". */
export function formatWeekRange(week: string): string {
  const a = new Date(`${week}T00:00:00`)
  const b = new Date(`${weekEnd(week)}T00:00:00`)
  const mon = (d: Date) => d.toLocaleDateString('en-US', { month: 'short' })
  if (a.getMonth() === b.getMonth()) return `${mon(a)} ${a.getDate()} – ${b.getDate()}`
  return `${mon(a)} ${a.getDate()} – ${mon(b)} ${b.getDate()}`
}
