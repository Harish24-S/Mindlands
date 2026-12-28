import type { GameId } from '@/types'
import type { LevelConfigBase } from './types'
import { FOCUS_FINDER_LEVELS, type FocusFinderConfig } from './focus-finder/config'
import { MEMORY_MATRIX_LEVELS, type MemoryMatrixConfig } from './memory-matrix/config'
import { PATTERN_PULSE_LEVELS, type PatternPulseConfig } from './pattern-pulse/config'
import { SWITCH_SPRINT_LEVELS, type SwitchSprintConfig } from './switch-sprint/config'

/** Level data without the React components, so pure logic (quests, recommendations) can use it. */
export const GAME_TEXT: Record<GameId, { name: string; kind: string }> = {
  'focus-finder': { name: 'Focus Finder', kind: 'visual search' },
  'memory-matrix': { name: 'Memory Matrix', kind: 'sequence memory' },
  'pattern-pulse': { name: 'Pattern Pulse', kind: 'spotting patterns' },
  'switch-sprint': { name: 'Switch Sprint', kind: 'quick rule changes' },
}

export function levelInfo(gameId: GameId, level: number): LevelConfigBase {
  const i = Math.max(0, level - 1)
  if (gameId === 'focus-finder') return FOCUS_FINDER_LEVELS[i]
  if (gameId === 'memory-matrix') return MEMORY_MATRIX_LEVELS[i]
  if (gameId === 'pattern-pulse') return PATTERN_PULSE_LEVELS[i]
  return SWITCH_SPRINT_LEVELS[i]
}

const mid = ([a, b]: readonly [number, number]) => (a + b) / 2

const ESTIMATE: Record<GameId, (i: number) => number> = {
  'focus-finder': (i) => {
    const c: FocusFinderConfig = FOCUS_FINDER_LEVELS[i]
    return c.rounds * (1.7 + Math.min(c.roundTime * 0.85, mid(c.targets) * (1.5 + (c.cols * c.rows) / 60)))
  },
  'memory-matrix': (i) => {
    const c: MemoryMatrixConfig = MEMORY_MATRIX_LEVELS[i]
    const length = c.startLength + (c.rounds - 1) / 2
    return c.rounds * (2.8 + length * ((c.showMs + c.gapMs) / 1000 + 0.6))
  },
  'pattern-pulse': (i) => {
    const c: PatternPulseConfig = PATTERN_PULSE_LEVELS[i]
    const think = 3.5 + i * 0.6
    return c.questions * (1.1 + Math.min(think, c.timePerQuestion ? c.timePerQuestion * 0.7 : think))
  },
  'switch-sprint': (i) => {
    const c: SwitchSprintConfig = SWITCH_SPRINT_LEVELS[i]
    return c.trials * (0.45 + Math.min(1.2, c.responseTime * 0.7)) + (c.trials / mid(c.switchEvery)) * 1.3
  },
}

/** Typical play time of a level in milliseconds, worked out from its own rounds and timers. */
export function estimateLevelMs(gameId: GameId, level: number): number {
  return Math.round(ESTIMATE[gameId](Math.max(0, level - 1)) * 1000)
}
