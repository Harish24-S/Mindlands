import type { GameId, SaveData } from '@/types'
import { formatPct, formatTime } from './scoring'

export interface GameStat {
  label: string
  value: string
}

const secs = (ms: number) => `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)}s`

/** Numbers that only make sense for one game, all from recorded plays. A dash means not recorded yet. */
export function gameStats(save: SaveData, gameId: GameId): GameStat[] {
  const entries = save.history.filter((h) => h.gameId === gameId)
  const recent = save.difficulty[gameId].window
  const speeds = recent.map((w) => w.medianResponseMs).filter((x): x is number => x !== null && x > 0)
  const fastest = speeds.length ? secs(Math.min(...speeds)) : '—'
  const perfect = entries.filter((h) => h.completed && h.incorrect === 0).length
  const bests = entries.filter((h) => h.beatBest).length
  const time = entries.reduce((a, h) => a + h.timeMs, 0)
  const sum = (k: string) => recent.reduce((a, w) => a + (w.extras[k] ?? 0), 0)
  const own: Record<GameId, GameStat> = {
    'focus-finder': { label: 'Quickest typical find', value: fastest },
    'memory-matrix': { label: 'Longest sequence', value: String(save.stats.perGame[gameId].extras.bestSequence || '—') },
    'pattern-pulse': { label: 'Quickest typical answer', value: fastest },
    'switch-sprint': { label: 'Right after a switch', value: sum('switchTotal') ? formatPct(sum('switchCorrect') / sum('switchTotal')) : '—' },
  }
  return [
    own[gameId],
    { label: 'No-mistake rounds', value: String(perfect) },
    { label: 'Bests beaten', value: String(bests) },
    { label: 'Time played', value: time ? formatTime(time) : '—' },
  ]
}
