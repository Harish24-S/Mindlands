import { tierForLevel } from '@/lib/scoring'
import type { LevelConfigBase } from '../types'

export interface MemoryMatrixConfig extends LevelConfigBase {
  gridSize: number
  rounds: number
  /** Sequence length in round 1; +1 each round. */
  startLength: number
  /** How long each tile stays lit. */
  showMs: number
  /** Gap between tiles. */
  gapMs: number
  lives: number
  /** Expert twist: reproduce the sequence backwards. */
  reverse: boolean
  /** Tiles may repeat within a sequence. */
  allowRepeat: boolean
  /** Distractor flicker: unrelated tiles flash dimly during playback. */
  noise: boolean
  /** Previously lit tiles stay faintly lit during playback (gentler on early levels). */
  trail: boolean
  /** Every second round is a *pattern* round: tiles light up all at once; tap them back in any order. */
  patternRounds: boolean
}

const BASE = [
  // level, grid, rounds, start, show, gap, lives, reverse, repeat, noise, name, summary
  [1, 3, 4, 3, 650, 250, 3, false, false, false, 'First flashes', 'A 3×3 grid and short sequences to learn the rhythm.'],
  [2, 3, 4, 4, 600, 230, 3, false, false, false, 'Four and up', 'Sequences start at four tiles.'],
  [3, 4, 4, 4, 560, 220, 3, false, false, false, 'Bigger board', 'A 4×4 grid — and every second round is a pattern flash: tap back the whole shape.'],
  [4, 4, 5, 5, 500, 200, 3, false, false, false, 'Quicker flashes', 'Tiles light up for less time.'],
  [5, 4, 5, 5, 460, 180, 3, false, true, false, 'Repeats allowed', 'A tile can appear twice in a sequence.'],
  [6, 5, 5, 5, 440, 170, 3, false, true, false, 'Five by five', 'Twenty-five tiles, faster playback, pattern rounds in between.'],
  [7, 5, 5, 6, 400, 160, 3, false, true, true, 'Visual noise', 'Other tiles flicker faintly while the sequence plays.'],
  [8, 5, 6, 5, 380, 150, 3, false, true, true, 'Long haul', 'Sequences start at six and grow every time you succeed.'],
  [9, 6, 5, 6, 360, 140, 3, false, true, true, 'Six by six', 'Thirty-six tiles and longer paths.'],
  [10, 5, 5, 5, 400, 160, 3, true, false, false, 'In reverse', 'Reproduce each sequence backwards.'],
  [11, 6, 5, 6, 350, 140, 3, true, true, true, 'Reverse + noise', 'Backwards recall with flicker on a 6×6 board.'],
  [12, 6, 5, 6, 340, 130, 2, true, true, true, 'Grandmaster', 'Rapid, noisy, reversed sequences — and only two lives.'],
] as const

function targetScoreFor(c: Omit<MemoryMatrixConfig, 'targetScore'>): number {
  // Per round: length × 50 × speed bonus (≈1.3 avg). A failed round doesn't grow the
  // sequence, so three stars means roughly one slip on a clean run — less on expert levels,
  // where even strong players drop a round or two.
  let total = 0
  for (let r = 0; r < c.rounds; r++) total += (c.startLength + r) * 50 * 1.3
  const expected = c.level >= 12 ? 0.5 : c.level >= 10 ? 0.58 : c.level >= 7 ? 0.62 : c.level >= 4 ? 0.75 : 0.85
  return Math.round(total * expected)
}

function build(row: (typeof BASE)[number]): MemoryMatrixConfig {
  const [level, gridSize, rounds, startLength, showMs, gapMs, lives, reverse, allowRepeat, noise, name, summary] = row
  const partial = {
    level,
    tier: tierForLevel(level),
    name,
    summary,
    gridSize,
    rounds,
    startLength,
    showMs,
    gapMs,
    lives,
    reverse,
    allowRepeat,
    noise,
    trail: level <= 2,
    patternRounds: level % 3 === 0,
  }
  return { ...partial, targetScore: targetScoreFor(partial) }
}

export const MEMORY_MATRIX_LEVELS: MemoryMatrixConfig[] = BASE.map(build)

export function getMemoryMatrixLevel(level: number): MemoryMatrixConfig {
  if (level <= 12) return MEMORY_MATRIX_LEVELS[Math.max(1, level) - 1]
  const extra = level - 12
  const last = MEMORY_MATRIX_LEVELS[11]
  const partial = {
    ...last,
    level,
    name: `Endless stage ${extra}`,
    summary: 'Sequences keep growing.',
    rounds: 3,
    startLength: Math.min(16, 7 + extra),
    showMs: Math.max(220, 300 - extra * 10),
    gapMs: Math.max(90, 120 - extra * 4),
    reverse: extra % 2 === 0,
  }
  return { ...partial, targetScore: targetScoreFor(partial) }
}

/* ------------------------------------------------------------------ */
/* Adaptive tuning ladder — one parameter per step                      */
/* ------------------------------------------------------------------ */
import type { Ladder } from '@/lib/difficulty'

const retargetMM = (c: MemoryMatrixConfig): MemoryMatrixConfig => {
  let total = 0
  for (let r = 0; r < c.rounds; r++) total += (c.startLength + r) * 50 * 1.3
  const expected = c.level >= 12 ? 0.5 : c.level >= 10 ? 0.58 : c.level >= 7 ? 0.62 : c.level >= 4 ? 0.75 : 0.85
  return { ...c, targetScore: Math.round(total * expected) }
}

export const MEMORY_MATRIX_LADDER: Ladder<MemoryMatrixConfig> = {
  harder: [
    { label: 'Longer sequences (+1)', apply: (c) => retargetMM({ ...c, startLength: c.startLength + 1 }) },
    { label: 'Shorter flashes', apply: (c) => ({ ...c, showMs: Math.max(220, Math.round(c.showMs * 0.85)) }) },
    { label: 'Bigger grid', apply: (c) => ({ ...c, gridSize: Math.min(6, c.gridSize + 1) }) },
    { label: 'Reverse recall', apply: (c) => ({ ...c, reverse: true }) },
  ],
  easier: [
    { label: 'Longer flashes', apply: (c) => ({ ...c, showMs: Math.round(c.showMs * 1.25), gapMs: Math.round(c.gapMs * 1.15) }) },
    { label: 'Shorter sequences (−1)', apply: (c) => retargetMM({ ...c, startLength: Math.max(2, c.startLength - 1) }) },
    { label: 'Forward recall, no noise', apply: (c) => ({ ...c, reverse: false, noise: false }) },
    { label: 'An extra life', apply: (c) => ({ ...c, lives: c.lives + 1 }) },
  ],
}
