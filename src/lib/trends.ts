import type { GameId, HistoryEntry, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { LEVELS_PER_GAME } from './scoring'
import { levelKey } from './progression'
import { completedWeeks, formatWeekRange } from './weekly'

/**
 * Personal progress views, all computed from the player's own recorded
 * history. Every number here traces back to a real session — when there is
 * not enough data a view returns null and the UI says so instead of guessing.
 */

const isPlay = (h: HistoryEntry) => h.mode.kind === 'level' || h.mode.kind === 'quest'

/** Oldest → newest accuracies of the last `n` level/quest sessions for a game. */
export function accuracyTrend(save: SaveData, gameId: GameId, n = 12): number[] {
  return save.history
    .filter((h) => h.gameId === gameId && isPlay(h))
    .slice(0, n)
    .reverse()
    .map((h) => h.accuracy)
}

export interface Improvement {
  /** Sessions compared: recent vs the ones before. */
  window: number
  accuracyDelta: number // percentage points
  scoreDelta: number // relative, -1..+inf
  recentAccuracy: number
  previousAccuracy: number
}

/**
 * Compare the last `window` sessions with the `window` before them.
 * Needs at least 2×window sessions; otherwise null.
 */
export function improvement(save: SaveData, gameId: GameId, window = 5): Improvement | null {
  const plays = save.history.filter((h) => h.gameId === gameId && isPlay(h))
  if (plays.length < window * 2) return null
  const recent = plays.slice(0, window)
  const previous = plays.slice(window, window * 2)
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  const recentAcc = mean(recent.map((h) => h.accuracy))
  const prevAcc = mean(previous.map((h) => h.accuracy))
  // Scores are only comparable within a level; compare normalised by each entry's level best when it is a level mode.
  const rel = (h: HistoryEntry) => {
    const lvl = h.mode.kind === 'level' ? h.mode.level : null
    const best = lvl ? (save.levels[levelKey(h.gameId, lvl)]?.bestScore ?? 0) : 0
    return best > 0 ? h.score / best : null
  }
  const rr = recent.map(rel).filter((x): x is number => x !== null)
  const pr = previous.map(rel).filter((x): x is number => x !== null)
  const scoreDelta = rr.length && pr.length ? mean(rr) - mean(pr) : 0
  return {
    window,
    accuracyDelta: Math.round((recentAcc - prevAcc) * 100),
    scoreDelta,
    recentAccuracy: recentAcc,
    previousAccuracy: prevAcc,
  }
}

export interface PersonalBest {
  gameId: GameId
  level: number
  score: number
  stars: 0 | 1 | 2 | 3
  at: string
}

/** Highest-scoring level per game (only levels actually played). */
export function personalBests(save: SaveData): PersonalBest[] {
  const out: PersonalBest[] = []
  for (const g of GAME_IDS) {
    let best: PersonalBest | null = null
    for (let l = 1; l <= LEVELS_PER_GAME; l++) {
      const rec = save.levels[levelKey(g, l)]
      if (!rec || rec.bestScore <= 0) continue
      if (!best || rec.bestScore > best.score) best = { gameId: g, level: l, score: rec.bestScore, stars: rec.stars, at: rec.lastPlayedAt }
    }
    if (best) out.push(best)
  }
  return out
}

export interface RecentChallenge {
  kind: 'daily' | 'quest' | 'weekly'
  title: string
  detail: string
  at: string
}

/** Recently completed dailies, quests and weekly challenges, newest first. */
export function recentChallenges(save: SaveData, n = 8): RecentChallenge[] {
  const items: RecentChallenge[] = []
  for (const d of Object.values(save.daily)) {
    if (!d.completedAt) continue
    items.push({ kind: 'daily', title: `Daily Challenge · ${d.date}`, detail: `${d.stars}★ · best ${d.bestScore.toLocaleString()}`, at: d.completedAt })
  }
  for (const q of Object.values(save.quests)) {
    if (!q.completedAt) continue
    const stars = q.steps.reduce((a, s) => a + s.stars, 0)
    items.push({ kind: 'quest', title: `Daily Quest · ${q.date}`, detail: `${q.steps.length} steps · ${stars}★`, at: q.completedAt })
  }
  for (const w of completedWeeks(save)) {
    items.push({ kind: 'weekly', title: 'Weekly Challenge', detail: formatWeekRange(w.week), at: w.completedAt! })
  }
  return items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, n)
}

export interface GamePerformance {
  gameId: GameId
  sessions: number
  avgAccuracy: number | null
  bestScore: number
  stars: number
  completed: number
  lastPlayed: string | null
}

export function gamePerformance(save: SaveData, gameId: GameId): GamePerformance {
  const plays = save.history.filter((h) => h.gameId === gameId && isPlay(h))
  let stars = 0
  let completed = 0
  for (let l = 1; l <= LEVELS_PER_GAME; l++) {
    const rec = save.levels[levelKey(gameId, l)]
    stars += rec?.stars ?? 0
    if ((rec?.completions ?? 0) > 0) completed++
  }
  return {
    gameId,
    sessions: plays.length,
    avgAccuracy: plays.length ? plays.reduce((a, h) => a + h.accuracy, 0) / plays.length : null,
    bestScore: save.stats.perGame[gameId].bestScore,
    stars,
    completed,
    lastPlayed: plays[0]?.at ?? null,
  }
}
