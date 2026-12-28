import type { ComponentType } from 'react'
import type { GameId } from '@/types'
import type { GameComponentProps } from './types'
import { FocusFinderGame } from './focus-finder/components/FocusFinderGame'
import { MemoryMatrixGame } from './memory-matrix/components/MemoryMatrixGame'
import { PatternPulseGame } from './pattern-pulse/components/PatternPulseGame'
import { SwitchSprintGame } from './switch-sprint/components/SwitchSprintGame'

/** The playable games. Imported by the game session only, so other pages don't download them. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_COMPONENTS: Record<GameId, ComponentType<GameComponentProps<any>>> = {
  'focus-finder': FocusFinderGame,
  'memory-matrix': MemoryMatrixGame,
  'pattern-pulse': PatternPulseGame,
  'switch-sprint': SwitchSprintGame,
}
