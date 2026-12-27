import type { Rng } from '@/lib/random'
import type { MemoryMatrixConfig } from './config'

export interface MemoryRound {
  sequence: number[]
  /** Order the player must enter (reversed when reverse recall). For pattern rounds, order is free. */
  expected: number[]
  length: number
  kind: 'sequence' | 'pattern'
  reverse: boolean
  mirrored: boolean
}

export interface RoundOptions {
  /** Force this round's recall direction (Rule Shift / Reverse modifier). */
  reverse?: boolean
  /** Mirror left-right: expected positions are flipped horizontally. */
  mirror?: boolean
  /** Make this a pattern (simultaneous) round. */
  pattern?: boolean
  /** Previous round's sequence, so consecutive rounds never repeat. */
  avoid?: number[]
}

export function mirrorIndex(i: number, gridSize: number): number {
  const r = Math.floor(i / gridSize)
  const c = i % gridSize
  return r * gridSize + (gridSize - 1 - c)
}

/** A pattern: `length` distinct tiles, biased toward clustering so it reads as a shape. */
export function generatePattern(config: MemoryMatrixConfig, length: number, rng: Rng): number[] {
  const n = config.gridSize
  const cells = n * n
  const count = Math.min(length, cells - 1)
  const chosen = new Set<number>()
  let cur = rng.int(0, cells - 1)
  chosen.add(cur)
  let guard = 0
  while (chosen.size < count && guard++ < 500) {
    // 70% grow from a neighbour (shape-like), 30% jump
    if (rng.chance(0.7)) {
      const r = Math.floor(cur / n)
      const c = cur % n
      const nb = [
        [r - 1, c],
        [r + 1, c],
        [r, c - 1],
        [r, c + 1],
      ].filter(([rr, cc]) => rr >= 0 && rr < n && cc >= 0 && cc < n)
      const [rr, cc] = rng.pick(nb)
      cur = rr * n + cc
    } else {
      cur = rng.int(0, cells - 1)
    }
    chosen.add(cur)
  }
  while (chosen.size < count) chosen.add(rng.int(0, cells - 1))
  return Array.from(chosen).sort((a, b) => a - b)
}

/** Generate a sequence of tile indices. Without repeats, consecutive tiles are always different anyway. */
export function generateSequence(config: MemoryMatrixConfig, length: number, rng: Rng): number[] {
  const cells = config.gridSize * config.gridSize
  const seq: number[] = []
  const maxLen = config.allowRepeat ? length : Math.min(length, cells)
  while (seq.length < maxLen) {
    const candidates: number[] = []
    for (let i = 0; i < cells; i++) {
      if (seq.length && seq[seq.length - 1] === i) continue // never the same tile twice in a row
      if (!config.allowRepeat && seq.includes(i)) continue
      candidates.push(i)
    }
    seq.push(rng.pick(candidates))
  }
  return seq
}

/** One round of the given length. Used by the game so a failed round repeats its length instead of growing. */
export function generateRound(config: MemoryMatrixConfig, length: number, rng: Rng, opts: RoundOptions = {}): MemoryRound {
  const reverse = opts.reverse ?? config.reverse
  const kind: MemoryRound['kind'] = opts.pattern ? 'pattern' : 'sequence'
  let sequence = kind === 'pattern' ? generatePattern(config, length, rng) : generateSequence(config, length, rng)
  // Never show the identical sequence twice in a row.
  if (opts.avoid && opts.avoid.length === sequence.length && opts.avoid.every((v, i) => v === sequence[i])) {
    const alt = rng.fork('alt')
    sequence = kind === 'pattern' ? generatePattern(config, length, alt) : generateSequence(config, length, alt)
  }
  let expected = kind === 'pattern' ? sequence.slice() : reverse ? sequence.slice().reverse() : sequence.slice()
  if (opts.mirror) expected = expected.map((i) => mirrorIndex(i, config.gridSize))
  return { sequence, expected, length: sequence.length, kind, reverse: kind === 'sequence' && reverse, mirrored: Boolean(opts.mirror) }
}

export function generateRounds(config: MemoryMatrixConfig, rng: Rng): MemoryRound[] {
  return Array.from({ length: config.rounds }, (_, i) => {
    const length = config.startLength + i
    return generateRound(config, length, rng.fork(`round-${i}`))
  })
}

/** Points for a completed sequence: 50 per tile × speed bonus (1.0–1.6) based on input time. */
export function roundPoints(length: number, inputMs: number): number {
  const perTileAllowance = 1200
  const expected = length * perTileAllowance
  const speed = Math.max(0, Math.min(1, 1 - inputMs / (expected * 1.5)))
  return Math.round(length * 50 * (1 + 0.6 * speed))
}

/** Partial credit when a round fails: 15 per correct tile before the mistake. */
export function partialPoints(correctBeforeMistake: number): number {
  return correctBeforeMistake * 15
}
