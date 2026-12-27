import { Grid3x3, ScanEye, Shapes, Shuffle } from 'lucide-react'
import type { GameId } from '@/types'
import { FocusFinderGame } from './focus-finder/components/FocusFinderGame'
import { FOCUS_FINDER_LADDER, FOCUS_FINDER_LEVELS, getFocusFinderLevel } from './focus-finder/config'
import { MemoryMatrixGame } from './memory-matrix/components/MemoryMatrixGame'
import { getMemoryMatrixLevel, MEMORY_MATRIX_LADDER, MEMORY_MATRIX_LEVELS } from './memory-matrix/config'
import { PatternPulseGame } from './pattern-pulse/components/PatternPulseGame'
import { getPatternPulseLevel, PATTERN_PULSE_LADDER, PATTERN_PULSE_LEVELS } from './pattern-pulse/config'
import { SwitchSprintGame } from './switch-sprint/components/SwitchSprintGame'
import { getSwitchSprintLevel, SWITCH_SPRINT_LADDER, SWITCH_SPRINT_LEVELS } from './switch-sprint/config'
import type { GameDefinition, LevelConfigBase } from './types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyGame = GameDefinition<any>

export const GAMES: Record<GameId, AnyGame> = {
  'focus-finder': {
    id: 'focus-finder',
    slug: 'focus-finder',
    name: 'Focus Finder',
    tagline: 'Spot every target before the clock runs out.',
    description:
      'A visual-search game. A target symbol is shown; find and tap every matching tile hidden among look-alike distractors. Grids grow, time shrinks and distractors get sneakier.',
    category: 'Attention & visual search',
    practises: ['Selective attention', 'Visual search', 'Processing speed'],
    accent: 'cyan',
    icon: ScanEye,
    objective: 'Tap every tile that matches the target shown above the grid.',
    howToPlay: [
      'The target symbol appears above the grid (two targets on later levels).',
      'Tap every tile that matches the target exactly — same shape and same colour.',
      'Each round ends when you find them all or the timer runs out.',
      'Avoid tapping distractors: they cost points and reset your combo.',
    ],
    scoring: [
      '+100 per correct tile, ×1.0 up to ×2.0 with a combo',
      '−50 per wrong tile (score never goes below 0)',
      'Up to +150 time bonus for clearing a round quickly',
      'Three stars at 90% of the level target',
    ],
    keyboard: ['Arrow keys move between tiles', 'Enter or Space selects a tile'],
    levels: FOCUS_FINDER_LEVELS,
    getLevel: getFocusFinderLevel,
    ladder: FOCUS_FINDER_LADDER,
    Component: FocusFinderGame,
  },
  'memory-matrix': {
    id: 'memory-matrix',
    slug: 'memory-matrix',
    name: 'Memory Matrix',
    tagline: 'Watch the lights. Replay the path.',
    description:
      'A spatial sequence memory game. Tiles light up one after another; reproduce the exact order. Sequences lengthen, playback speeds up, and expert levels ask you to replay everything backwards.',
    category: 'Working memory & spatial recall',
    practises: ['Working memory', 'Spatial sequence recall', 'Sustained attention'],
    accent: 'violet',
    icon: Grid3x3,
    objective: 'Watch the tiles light up, then tap them back when the board says so.',
    howToPlay: [
      'Watch the tiles light up in order. Pausing is disabled during playback.',
      'When the board says "Repeat", tap the tiles in the same order.',
      'On reverse levels, enter the sequence backwards.',
      'A wrong tile ends the round and costs a life — the next round repeats the same length. Lose all lives and the level is over.',
    ],
    scoring: [
      '50 points per tile in a completed sequence',
      'Up to +60% speed bonus for fast, confident recall',
      '15 points per correct tile when a round is failed',
      'Three stars at 90% of the level target',
    ],
    keyboard: ['Arrow keys move between tiles', 'Enter or Space taps a tile'],
    levels: MEMORY_MATRIX_LEVELS,
    getLevel: getMemoryMatrixLevel,
    ladder: MEMORY_MATRIX_LADDER,
    Component: MemoryMatrixGame,
  },
  'pattern-pulse': {
    id: 'pattern-pulse',
    slug: 'pattern-pulse',
    name: 'Pattern Pulse',
    tagline: 'Crack the rule. Pick what comes next.',
    description:
      'A pattern-recognition and reasoning game. Each puzzle shows a sequence of shapes, colours, rotations or numbers with one item missing. Every puzzle is generated from curated templates with exactly one valid answer.',
    category: 'Pattern recognition & reasoning',
    practises: ['Inductive reasoning', 'Pattern recognition', 'Numerical fluency'],
    accent: 'coral',
    icon: Shapes,
    objective: 'Work out the rule, then pick the item that fills the “?” slot.',
    howToPlay: [
      'Study the sequence and work out the rule.',
      'Choose the item that fills the "?" slot from four options.',
      'After each answer the rule is explained, so you learn as you play.',
      'From level 4, a per-question timer adds pressure.',
    ],
    scoring: [
      '+100 per correct answer, ×1.0 up to ×2.0 with a combo',
      'Up to +50 time bonus on timed levels',
      '−25 per wrong answer; timeouts simply break the combo',
      'Three stars at 90% of the level target',
    ],
    keyboard: ['Press 1–4 to choose an option'],
    levels: PATTERN_PULSE_LEVELS,
    getLevel: getPatternPulseLevel,
    ladder: PATTERN_PULSE_LADDER,
    Component: PatternPulseGame,
  },
  'switch-sprint': {
    id: 'switch-sprint',
    slug: 'switch-sprint',
    name: 'Switch Sprint',
    tagline: 'Follow the rule — until it changes.',
    description:
      'A task-switching and inhibition game. A coloured shape appears and a rule tells you how to respond: match the colour, match the shape, or pick the opposite. The rule keeps changing, the buttons start moving, and the clock gets tighter.',
    category: 'Cognitive flexibility & inhibitory control',
    practises: ['Task switching', 'Inhibitory control', 'Reaction speed'],
    accent: 'lime',
    icon: Shuffle,
    objective: 'Read the rule in the banner, then tap the button that follows it.',
    howToPlay: [
      'Read the active rule in the banner.',
      'A coloured shape appears. Tap the button that satisfies the rule.',
      'When the rule switches, the banner flips — on expert levels it then hides.',
      'Respond before the timer empties; wrong taps and timeouts cost points.',
    ],
    scoring: [
      '+100 per correct response, ×1.0 up to ×2.0 with a combo',
      'Up to +50 speed bonus for fast responses',
      '−50 per wrong response, −25 per timeout',
      'Three stars at 90% of the level target',
    ],
    keyboard: ['Press 1–4 to choose a button'],
    levels: SWITCH_SPRINT_LEVELS,
    getLevel: getSwitchSprintLevel,
    ladder: SWITCH_SPRINT_LADDER,
    Component: SwitchSprintGame,
  },
}

export const GAME_LIST: AnyGame[] = Object.values(GAMES)

export function getGame(id: string | undefined): AnyGame | null {
  if (!id || !(id in GAMES)) return null
  return GAMES[id as GameId]
}

export function getLevelConfig(id: GameId, level: number): LevelConfigBase {
  return GAMES[id].getLevel(level)
}

export const ACCENT_CLASSES = {
  violet: {
    text: 'text-violet-400',
    bg: 'bg-violet-500/15',
    border: 'border-violet-400/30',
    glow: 'shadow-glow-violet',
    gradient: 'from-violet-500 to-blue-500',
    ring: 'ring-violet-400/40',
  },
  cyan: {
    text: 'text-cyan-400',
    bg: 'bg-cyan-500/15',
    border: 'border-cyan-400/30',
    glow: 'shadow-glow-cyan',
    gradient: 'from-cyan-500 to-blue-500',
    ring: 'ring-cyan-400/40',
  },
  coral: {
    text: 'text-coral-400',
    bg: 'bg-coral-500/15',
    border: 'border-coral-400/30',
    glow: 'shadow-glow-coral',
    gradient: 'from-coral-500 to-amber-400',
    ring: 'ring-coral-400/40',
  },
  lime: {
    text: 'text-lime-400',
    bg: 'bg-lime-400/15',
    border: 'border-lime-400/30',
    glow: 'shadow-[0_0_0_1px_rgba(163,230,53,0.35),0_10px_40px_-10px_rgba(163,230,53,0.6)]',
    gradient: 'from-lime-400 to-emerald-400',
    ring: 'ring-lime-400/40',
  },
} as const
