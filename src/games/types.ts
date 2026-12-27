import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { GameId, GameResult, PlayMode, Tier } from '@/types'
import type { Ladder } from '@/lib/difficulty'
import type { ModifierId } from '@/lib/modifiers'

export interface LevelConfigBase {
  level: number
  tier: Tier
  /** Short name shown on level cards, e.g. "Warm-up grid". */
  name: string
  /** One-line description of what changes at this level. */
  summary: string
  /** Score that earns three stars (two stars at 60%). */
  targetScore: number
}

export interface GameComponentProps<C extends LevelConfigBase = LevelConfigBase> {
  config: C
  seed: number
  mode: PlayMode
  paused: boolean
  /** Endless: stage number (1-based). Undefined for level/daily play. */
  stage?: number
  /** Active game modifiers (see lib/modifiers.ts). */
  modifiers: ModifierId[]
  onFinish: (result: Omit<GameResult, 'gameId' | 'mode' | 'seed' | 'targetScore'>) => void
  onRequestPause: () => void
}

export type Accent = 'violet' | 'cyan' | 'coral' | 'lime'

export interface GameDefinition<C extends LevelConfigBase = LevelConfigBase> {
  id: GameId
  name: string
  tagline: string
  description: string
  category: string
  practises: string[]
  accent: Accent
  icon: LucideIcon
  /** One line shown during the countdown, so the task is on screen before the first tap. */
  objective: string
  /** Steps shown on the instruction screen. */
  howToPlay: string[]
  /** Transparent scoring rules. */
  scoring: string[]
  /** Keyboard controls, if any. */
  keyboard?: string[]
  levels: C[]
  /** Returns the config for any level number; levels > 12 extrapolate for Endless. */
  getLevel: (level: number) => C
  /** Adaptive tuning ladder: single-parameter steps applied on top of a level config. */
  ladder: Ladder<C>
  Component: ComponentType<GameComponentProps<C>>
  /** SEO slug for the public guide page. */
  slug: string
}

/** Combo multiplier shared by games: +10% per consecutive correct, capped at 2×. */
export function comboMultiplier(combo: number): number {
  return 1 + 0.1 * Math.min(combo, 10)
}
