import type { GameId, HistoryEntry, SaveData, WeeklyGoal, WeeklyRecord } from '@/types'
import { addDays, dayOf, todayKey } from './dailyChallenge'
import { createRng, hashString } from './random'

/**
 * Weekly challenges: three optional goals, generated from the week's Monday.
 * Targets grow gently with the number of weeks a player has finished, last
 * week's goals sit this one out, and a goal is only offered when it can be done.
 * Progress is counted from the player's own recorded history.
 *
 * Rewards are XP, an emblem frame (lib/frames.ts) and the Weekly Remix
 * (lib/remix.ts). Skipping a week costs nothing.
 */

export const WEEKLY_GOAL_XP = 40
export const WEEKLY_BONUS_XP = 120
export const WEEKLY_GOALS = 3

export interface WeeklyGoalDef {
  id: string
  title: (n: number) => string
  description: string
  /** Targets for a first week, after one finished week, and after four. */
  targets: [number, number, number]
  /** Family tag: at most one goal per family per week, for variety. */
  family: 'rounds' | 'variety' | 'quality' | 'challenge' | 'explore'
  gameId?: GameId
  /** Leave the goal out when the player can't reach it yet. */
  available?: (save: SaveData) => boolean
  count: (entries: HistoryEntry[], save: SaveData, week: string) => number
}

const isPlay = (h: HistoryEntry) => h.mode.kind === 'level' || h.mode.kind === 'quest'
const isPerfect = (h: HistoryEntry) => h.completed && (h.incorrect ?? 1) === 0 && (h.correct ?? 0) >= 10
const inWeek = (iso: string, week: string) => {
  const d = dayOf(iso)
  return d >= week && d < addDays(week, 7)
}
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const roundsGoal = (gameId: GameId, label: string): WeeklyGoalDef => ({
  id: `rounds-${gameId}`,
  title: (n) => `Complete ${count(n, `${label} round`)}`,
  description: 'Any level. Quest steps count too.',
  targets: [3, 5, 7],
  family: 'rounds',
  gameId,
  count: (e) => e.filter((h) => h.gameId === gameId && isPlay(h) && h.completed).length,
})

export const WEEKLY_GOAL_DEFS: WeeklyGoalDef[] = [
  roundsGoal('memory-matrix', 'Memory Matrix'),
  roundsGoal('focus-finder', 'Focus Finder'),
  roundsGoal('pattern-pulse', 'Pattern Pulse'),
  roundsGoal('switch-sprint', 'Switch Sprint'),
  {
    id: 'all-four',
    title: () => 'Play all four games',
    description: 'Complete at least one round in every world.',
    targets: [4, 4, 4],
    family: 'variety',
    count: (e) => new Set(e.filter((h) => h.completed).map((h) => h.gameId)).size,
  },
  {
    id: 'three-worlds',
    title: (n) => `Visit ${count(n, 'different world')}`,
    description: 'Complete a level in each. Any level will do.',
    targets: [3, 3, 3],
    family: 'variety',
    count: (e) => new Set(e.filter((h) => h.completed && isPlay(h)).map((h) => h.gameId)).size,
  },
  {
    id: 'perfect-three',
    title: (n) => `Finish ${count(n, 'perfect round')}`,
    description: 'A completed level with no mistakes and at least 10 answers.',
    targets: [1, 2, 3],
    family: 'quality',
    count: (e) => e.filter(isPerfect).length,
  },
  {
    id: 'three-star-four',
    title: (n) => `Earn three stars ${n === 1 ? 'once' : `${n} times`}`,
    description: 'Any level, any world. Replays count.',
    targets: [2, 3, 5],
    family: 'quality',
    count: (e) => e.filter((h) => isPlay(h) && h.stars === 3).length,
  },
  {
    id: 'stars-many',
    title: (n) => `Earn ${count(n, 'star')}`,
    description: 'Add up the stars from every round you complete.',
    targets: [8, 12, 18],
    family: 'quality',
    count: (e) => e.filter(isPlay).reduce((a, h) => a + h.stars, 0),
  },
  {
    id: 'best-three',
    title: (n) => `Beat ${count(n, 'personal best')}`,
    description: 'Improve on a score you already set. First scores don’t count.',
    targets: [1, 2, 3],
    family: 'quality',
    available: (s) => s.stats.gamesCompleted > 0,
    count: (e) => e.filter((h) => (h.beatBest ?? h.isRecord) && h.completed).length,
  },
  {
    id: 'daily-two',
    title: (n) => `Complete ${count(n, 'Daily Challenge')}`,
    description: 'The shared puzzle on the Daily page.',
    targets: [1, 2, 3],
    family: 'challenge',
    count: (_e, s, week) => Object.values(s.daily).filter((d) => d.completedAt && inWeek(d.completedAt, week)).length,
  },
  {
    id: 'quest-three',
    title: (n) => `Finish ${count(n, 'Daily Quest')}`,
    description: 'Complete every step of a quest.',
    targets: [2, 3, 4],
    family: 'challenge',
    count: (_e, s, week) => Object.values(s.quests).filter((q) => q.completedAt && inWeek(q.completedAt, week)).length,
  },
  {
    id: 'modifier-two',
    title: (n) => `Clear ${count(n, 'level')} with a modifier on`,
    description: 'Switch one on from any level map.',
    targets: [1, 2, 3],
    family: 'explore',
    available: (s) => Object.values(s.levels).filter((l) => l.completions > 0).length >= 4,
    count: (e) => e.filter((h) => h.completed && (h.modifiers ?? 0) > 0).length,
  },
  {
    id: 'four-days',
    title: (n) => `Play on ${count(n, 'different day')}`,
    description: 'Any days you like. One completed round is enough.',
    targets: [2, 3, 4],
    family: 'explore',
    count: (e) => new Set(e.filter((h) => h.completed).map((h) => dayOf(h.at))).size,
  },
]

export const WEEKLY_GOAL_MAP: Record<string, WeeklyGoalDef> = Object.fromEntries(WEEKLY_GOAL_DEFS.map((g) => [g.id, g]))
export const weeklyGoalTitle = (g: WeeklyGoal) => WEEKLY_GOAL_MAP[g.id]?.title(g.target) ?? ''

/** Monday (YYYY-MM-DD) of the week containing `date`. */
export function weekStart(date = todayKey()): string {
  const d = new Date(`${date}T00:00:00`)
  const dow = (d.getDay() + 6) % 7 // Monday = 0
  return addDays(date, -dow)
}

export function weekEnd(week: string): string {
  return addDays(week, 6)
}

/** 0 for a first week, then 1 after a finished week and 2 after four. */
export function weeklyTier(save: SaveData, week: string): 0 | 1 | 2 {
  const finished = Object.values(save.weekly).filter((w) => w.completedAt && w.week < week).length
  return finished >= 4 ? 2 : finished >= 1 ? 1 : 0
}

/** Same week and same save, same goals: three from distinct families, none of them repeated from last week. */
export function buildWeeklyGoals(week: string, save: SaveData): WeeklyGoal[] {
  const rng = createRng(hashString(`mindlands-weekly-v2-${week}`))
  const last = new Set(save.weekly[addDays(week, -7)]?.goals.map((g) => g.id))
  const tier = weeklyTier(save, week)
  const picked: WeeklyGoalDef[] = []
  for (const g of rng.shuffle(WEEKLY_GOAL_DEFS)) {
    if (last.has(g.id) || (g.available && !g.available(save)) || picked.some((p) => p.family === g.family)) continue
    picked.push(g)
    if (picked.length === WEEKLY_GOALS) break
  }
  return picked.map((g) => ({ id: g.id, target: g.targets[tier] }))
}

export function ensureWeekly(save: SaveData, week: string): WeeklyRecord {
  return save.weekly[week] ?? { week, goals: buildWeeklyGoals(week, save), awarded: [], completedAt: null, bonusAwarded: false }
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
      return { goal, def, title: def.title(goal.target), count, done: count >= goal.target }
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
