import { tierForLevel } from '@/lib/scoring'
import type { LevelConfigBase } from '../types'

export type SymbolFamily = 'shapes' | 'arrows' | 'letters' | 'tees' | 'mixed'

export interface FocusFinderConfig extends LevelConfigBase {
  cols: number
  rows: number
  rounds: number
  /** Inclusive range of targets per round. */
  targets: [number, number]
  /** Two different target symbols at once. */
  dualTarget: boolean
  family: SymbolFamily
  /** Distractors may share the target's shape OR colour but never both. */
  conjunction: boolean
  /** Number of colours used in the grid. */
  colors: number
  /** Seconds per round. */
  roundTime: number
}

const BASE = [
  // level, cols, rows, rounds, targets, dual, family, conjunction, colors, time, name, summary
  [1, 4, 4, 3, [2, 3], false, 'shapes', false, 1, 20, 'Warm-up grid', 'A small grid, one colour and clearly different shapes.'],
  [2, 4, 5, 3, [3, 4], false, 'shapes', false, 2, 18, 'Two tones', 'Colours start to vary — stay focused on the shape.'],
  [3, 5, 5, 4, [3, 5], false, 'shapes', false, 3, 16, 'Bigger field', 'More tiles, more colours, slightly less time.'],
  [4, 5, 5, 4, [3, 5], false, 'arrows', false, 2, 15, 'Which way?', 'Arrows look alike — direction is everything.'],
  [5, 5, 6, 4, [4, 6], false, 'arrows', false, 3, 14, 'Pointed crowd', 'Denser arrow grids with three colours.'],
  [6, 6, 6, 4, [4, 6], true, 'shapes', false, 3, 15, 'Double target', 'Two different targets to find at the same time.'],
  [7, 6, 6, 4, [4, 6], false, 'letters', false, 2, 14, 'Mirror letters', 'b, d, p and q — mirrored and flipped look-alikes.'],
  [8, 6, 6, 4, [4, 7], false, 'shapes', true, 3, 14, 'Conjunction', 'Distractors share the colour or the shape, never both.'],
  [9, 6, 7, 5, [5, 7], true, 'tees', false, 3, 14, 'Rotated tees', 'Rotated T shapes with two simultaneous targets.'],
  [10, 7, 7, 5, [5, 8], true, 'mixed', true, 4, 18, 'Full mix', 'Mixed families, conjunction search and dual targets.'],
  [11, 7, 8, 5, [6, 9], true, 'mixed', true, 4, 20, 'Dense field', 'A denser grid and even less time per round.'],
  [12, 8, 8, 5, [6, 9], true, 'mixed', true, 4, 22, 'Eagle eye', 'The ultimate visual search: 64 tiles, mixed families, dual targets.'],
] as const

function targetScoreFor(c: Omit<FocusFinderConfig, 'targetScore'>): number {
  const avgTargets = (c.targets[0] + c.targets[1]) / 2
  // Bigger, harder grids leave less time on the clock, so the expected time bonus shrinks.
  const cells = c.cols * c.rows
  const expectedBonus = 90 * Math.max(0.3, Math.min(1, 24 / cells)) * (c.conjunction ? 0.8 : 1)
  // ~100 per correct with a modest combo; the hardest tiers also allow for the odd timed-out round.
  const completion = c.level >= 11 ? 0.78 : c.level >= 10 ? 0.85 : c.level >= 7 ? 0.92 : 1
  return Math.round(c.rounds * (avgTargets * 100 * 1.2 * completion + expectedBonus))
}

function build(row: (typeof BASE)[number]): FocusFinderConfig {
  const [level, cols, rows, rounds, targets, dualTarget, family, conjunction, colors, roundTime, name, summary] = row
  const partial = {
    level,
    tier: tierForLevel(level),
    name,
    summary,
    cols,
    rows,
    rounds,
    targets: [targets[0], targets[1]] as [number, number],
    dualTarget,
    family,
    conjunction,
    colors,
    roundTime,
  }
  return { ...partial, targetScore: targetScoreFor(partial) }
}

export const FOCUS_FINDER_LEVELS: FocusFinderConfig[] = BASE.map(build)

/** Endless extrapolation: past level 12, keep 8×8, shrink time, add targets. */
export function getFocusFinderLevel(level: number): FocusFinderConfig {
  if (level <= 12) return FOCUS_FINDER_LEVELS[Math.max(1, level) - 1]
  const extra = level - 12
  const last = FOCUS_FINDER_LEVELS[11]
  const partial = {
    ...last,
    level,
    name: `Endless stage ${extra}`,
    summary: 'Difficulty keeps rising.',
    rounds: 3,
    targets: [Math.min(12, 6 + extra), Math.min(14, 9 + extra)] as [number, number],
    roundTime: Math.max(10, 18 - extra),
  }
  return { ...partial, targetScore: targetScoreFor(partial) }
}

/* ------------------------------------------------------------------ */
/* Adaptive tuning ladder — one parameter per step                      */
/* ------------------------------------------------------------------ */
import type { Ladder } from '@/lib/difficulty'

const retarget = (c: FocusFinderConfig): FocusFinderConfig => {
  // Keep the published target honest after a tweak: recompute from the same formula.
  const avgTargets = (c.targets[0] + c.targets[1]) / 2
  const cells = c.cols * c.rows
  const expectedBonus = 90 * Math.max(0.3, Math.min(1, 24 / cells)) * (c.conjunction ? 0.8 : 1)
  const completion = c.level >= 11 ? 0.78 : c.level >= 10 ? 0.85 : c.level >= 7 ? 0.92 : 1
  return { ...c, targetScore: Math.round(c.rounds * (avgTargets * 100 * 1.2 * completion + expectedBonus)) }
}

export const FOCUS_FINDER_LADDER: Ladder<FocusFinderConfig> = {
  harder: [
    { label: 'More colours in the grid', apply: (c) => retarget({ ...c, colors: Math.min(6, c.colors + 1) }) },
    { label: 'One more target per round', apply: (c) => retarget({ ...c, targets: [c.targets[0] + 1, c.targets[1] + 1] }) },
    { label: 'Wider grid', apply: (c) => retarget({ ...c, cols: Math.min(8, c.cols + 1) }) },
    { label: 'Look-alike distractors (conjunction)', apply: (c) => retarget({ ...c, conjunction: true }) },
  ],
  easier: [
    { label: 'More time per round', apply: (c) => ({ ...c, roundTime: Math.round(c.roundTime * 1.25) }) },
    { label: 'One fewer target per round', apply: (c) => retarget({ ...c, targets: [Math.max(1, c.targets[0] - 1), Math.max(2, c.targets[1] - 1)] }) },
    { label: 'Simpler distractors', apply: (c) => retarget({ ...c, conjunction: false, colors: Math.max(1, c.colors - 1) }) },
    { label: 'Smaller grid', apply: (c) => retarget({ ...c, cols: Math.max(3, c.cols - 1), rows: Math.max(3, c.rows - 1) }) },
  ],
}
