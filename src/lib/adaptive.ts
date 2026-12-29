import type { GameId, HistoryEntry, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { dayOf, daysBetween, todayKey } from './dailyChallenge'
import { highestUnlockedLevel, levelKey } from './progression'
import { LEVELS_PER_GAME } from './scoring'

/**
 * Adaptive difficulty — transparent rules, no hidden scores:
 *  - Start at the highest unlocked level.
 *  - If the last 3 attempts at that level all earned 3★ and the next level is unlocked, step up.
 *  - If the last 3 attempts at that level averaged under 60% accuracy (or two were failures), step back one.
 */
export interface Recommendation {
  gameId: GameId
  level: number
  reason: 'start' | 'continue' | 'step-up' | 'step-back' | 'mastered'
  label: string
}

function recentAt(save: SaveData, gameId: GameId, level: number, n = 3): HistoryEntry[] {
  return save.history.filter((h) => h.gameId === gameId && (h.mode.kind === 'level' || h.mode.kind === 'quest') && levelOf(save, h) === level).slice(0, n)
}

function levelOf(save: SaveData, h: HistoryEntry): number | null {
  // A friend's challenge says nothing about which level suits this player.
  if (h.mode.kind === 'level') return h.mode.challenge ? null : h.mode.level
  if (h.mode.kind === 'quest') return save.quests[h.mode.date]?.steps[h.mode.step - 1]?.level ?? null
  return null
}

export function recommendedLevel(save: SaveData, gameId: GameId): Recommendation {
  const unlocked = highestUnlockedLevel(save, gameId)
  const plays = save.stats.perGame[gameId].plays
  if (plays === 0) return { gameId, level: 1, reason: 'start', label: 'New — start at level 1' }

  const allDone = (save.levels[levelKey(gameId, LEVELS_PER_GAME)]?.completions ?? 0) > 0
  // Work from the most recently played level rather than the frontier, so stepping back is possible.
  const lastPlayed = save.history.find((h) => h.gameId === gameId && levelOf(save, h) !== null)
  const base = Math.min(unlocked, (lastPlayed && levelOf(save, lastPlayed)) || unlocked)
  const recent = recentAt(save, gameId, base)

  if (recent.length >= 3) {
    const avgAcc = recent.reduce((a, h) => a + h.accuracy, 0) / recent.length
    const fails = recent.filter((h) => !h.completed).length
    if (recent.every((h) => h.stars === 3) && base < LEVELS_PER_GAME && base + 1 <= unlocked) {
      return { gameId, level: base + 1, reason: 'step-up', label: `Three clean runs at Lv ${base} — stepping up` }
    }
    if ((avgAcc < 0.6 || fails >= 2) && base > 1) {
      return { gameId, level: base - 1, reason: 'step-back', label: `Rough patch at Lv ${base} — consolidating one level down` }
    }
  }
  if (allDone && base === LEVELS_PER_GAME) return { gameId, level: LEVELS_PER_GAME, reason: 'mastered', label: 'All levels cleared — Endless awaits' }
  if (base < unlocked) return { gameId, level: unlocked, reason: 'continue', label: `Next up: Lv ${unlocked}` }
  return { gameId, level: base, reason: 'continue', label: `Continue at Lv ${base}` }
}

export interface GameProfileStats {
  gameId: GameId
  plays: number
  completions: number
  bestScore: number
  avgScore: number
  avgAccuracy: number
  bestAccuracy: number
  levelsDone: number
  stars: number
  lastPlayedAt: string | null
  daysSincePlayed: number | null
  recommended: Recommendation
}

export function gameProfile(save: SaveData, gameId: GameId, today = todayKey()): GameProfileStats {
  const entries = save.history.filter((h) => h.gameId === gameId)
  const pg = save.stats.perGame[gameId]
  const last = entries[0]?.at ?? null
  let levelsDone = 0
  let stars = 0
  let bestAccuracy = 0
  for (let l = 1; l <= LEVELS_PER_GAME; l++) {
    const r = save.levels[levelKey(gameId, l)]
    if (r?.completions) levelsDone++
    stars += r?.stars ?? 0
    bestAccuracy = Math.max(bestAccuracy, r?.bestAccuracy ?? 0)
  }
  return {
    gameId,
    plays: pg.plays,
    completions: pg.completions,
    bestScore: pg.bestScore,
    avgScore: entries.length ? entries.reduce((a, h) => a + h.score, 0) / entries.length : 0,
    avgAccuracy: entries.length ? entries.reduce((a, h) => a + h.accuracy, 0) / entries.length : 0,
    bestAccuracy,
    levelsDone,
    stars,
    lastPlayedAt: last,
    daysSincePlayed: last ? daysBetween(dayOf(last), today) : null,
    recommended: recommendedLevel(save, gameId),
  }
}

export interface PlayerSummary {
  games: GameProfileStats[]
  mostPlayed: GameProfileStats | null
  leastPractised: GameProfileStats | null
  bestPerformances: { gameId: GameId; level: number; score: number; stars: number; accuracy: number }[]
  overallAccuracy: number
  totalPlays: number
}

export function playerSummary(save: SaveData, today = todayKey()): PlayerSummary {
  const games = GAME_IDS.map((g) => gameProfile(save, g, today))
  const played = games.filter((g) => g.plays > 0)
  const mostPlayed = played.length ? played.slice().sort((a, b) => b.plays - a.plays)[0] : null
  // Least practised: never played first, then longest since played, then fewest plays.
  const leastPractised =
    games.slice().sort((a, b) => {
      if (a.plays === 0 && b.plays > 0) return -1
      if (b.plays === 0 && a.plays > 0) return 1
      const da = a.daysSincePlayed ?? 9999
      const db = b.daysSincePlayed ?? 9999
      if (da !== db) return db - da
      return a.plays - b.plays
    })[0] ?? null
  const bestPerformances = Object.entries(save.levels)
    .map(([k, r]) => {
      const [g, l] = k.split(':')
      return { gameId: g as GameId, level: Number(l), score: r.bestScore, stars: r.stars, accuracy: r.bestAccuracy }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.stars - a.stars || b.score - a.score)
    .slice(0, 5)
  const total = save.stats.totalCorrect + save.stats.totalIncorrect
  return {
    games,
    mostPlayed,
    leastPractised,
    bestPerformances,
    overallAccuracy: total ? save.stats.totalCorrect / total : 0,
    totalPlays: save.stats.totalPlays,
  }
}
