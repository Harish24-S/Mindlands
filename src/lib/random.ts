/**
 * Deterministic pseudo-random utilities.
 * All game challenges are generated from a seed so that the same seed
 * always reproduces the same puzzle (daily challenges, shared links, replays).
 */

/** 32-bit string hash (cyrb53-lite, returns unsigned 32-bit). */
export function hashString(str: string): number {
  let h1 = 0xdeadbeef ^ 0x9e3779b9
  let h2 = 0x41c6ce57 ^ 0x9e3779b9
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h2 >>> 0) ^ ((h1 >>> 0) >>> 0)
}

export interface Rng {
  /** float in [0, 1) */
  next(): number
  /** integer in [min, max] inclusive */
  int(min: number, max: number): number
  /** pick one element */
  pick<T>(arr: readonly T[]): T
  /** new shuffled copy */
  shuffle<T>(arr: readonly T[]): T[]
  /** pick n distinct elements */
  sample<T>(arr: readonly T[], n: number): T[]
  chance(p: number): boolean
  /** derive a child rng, deterministic from label */
  fork(label: string): Rng
  readonly seed: number
}

/** mulberry32 */
export function createRng(seed: number): Rng {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng: Rng = {
    seed,
    next,
    int: (min, max) => Math.floor(next() * (max - min + 1)) + min,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const out = arr.slice()
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[out[i], out[j]] = [out[j], out[i]]
      }
      return out
    },
    sample: (arr, n) => rng.shuffle(arr).slice(0, n),
    chance: (p) => next() < p,
    fork: (label) => createRng(hashString(`${seed}:${label}`)),
  }
  return rng
}

export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    return buf[0]
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0
}

/** Short, URL-safe representation of a seed (base36). */
export function seedToCode(seed: number): string {
  return (seed >>> 0).toString(36)
}
export function codeToSeed(code: string | null | undefined): number | null {
  if (!code) return null
  const n = parseInt(code, 36)
  if (!Number.isFinite(n) || n < 0) return null
  return n >>> 0
}
