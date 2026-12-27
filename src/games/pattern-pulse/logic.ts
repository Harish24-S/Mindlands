import type { Rng } from '@/lib/random'
import { comboMultiplier } from '../types'
import type { PatternPulseConfig, TemplateId } from './config'

/* ------------------------------------------------------------------ */
/* Item model                                                          */
/* ------------------------------------------------------------------ */

export type Item = { kind: 'shape'; shape: string; color: string; rotate?: number; count?: number } | { kind: 'number'; value: number }

export function itemKey(it: Item): string {
  if (it.kind === 'number') return `n:${it.value}`
  return `s:${it.shape}:${it.color}:${(((it.rotate ?? 0) % 360) + 360) % 360}:${it.count ?? 1}`
}

export function describeItem(it: Item): string {
  if (it.kind === 'number') return String(it.value)
  const parts = [it.color, it.shape]
  if (it.count && it.count > 1) parts.unshift(`${it.count}`)
  if (it.rotate) parts.push(`rotated ${((it.rotate % 360) + 360) % 360} degrees`)
  return parts.join(' ')
}

export interface Puzzle {
  template: TemplateId
  /** Visible items; `null` marks the slot to fill. */
  sequence: (Item | null)[]
  answer: Item
  options: Item[]
  /** Human explanation shown after answering. */
  rule: string
}

export const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'hexagon', 'heart', 'pentagon', 'cross'] as const
export const COLORS = ['violet', 'cyan', 'coral', 'lime', 'amber', 'blue'] as const
export const COLOR_HEX: Record<string, string> = {
  violet: '#a78bfa',
  cyan: '#22d3ee',
  coral: '#fb7185',
  lime: '#a3e635',
  amber: '#fbbf24',
  blue: '#60a5fa',
}

const N = (value: number): Item => ({ kind: 'number', value })
const S = (shape: string, color: string, extra: Partial<Extract<Item, { kind: 'shape' }>> = {}): Item => ({ kind: 'shape', shape, color, ...extra })

/* ------------------------------------------------------------------ */
/* Ambiguity validator for number sequences                            */
/* ------------------------------------------------------------------ */

const diffs = (a: number[]) => a.slice(1).map((v, i) => v - a[i])
const allEq = (a: number[]) => a.every((v) => v === a[0])

/**
 * Does this complete number sequence follow ANY of the simple rules a player might reasonably infer?
 * Used to reject distractors: if slotting a distractor into the gap yields a sequence that satisfies
 * some rule, the puzzle would have two defensible answers — so that distractor is thrown out.
 */
export function fitsAnyNumberRule(seq: number[]): boolean {
  if (seq.length < 4 || seq.some((n) => !Number.isFinite(n))) return false
  const d1 = diffs(seq)
  if (allEq(d1)) return true // arithmetic (incl. constant)
  const d2 = diffs(d1)
  if (allEq(d2) && d2[0] !== 0) return true // second-order
  if (seq.every((n) => n !== 0) && allEq(seq.slice(1).map((v, i) => v / seq[i]))) return true // geometric
  if (seq.slice(2).every((v, i) => v === seq[i] + seq[i + 1])) return true // fibonacci-like
  if (seq.length >= 6) {
    const even = seq.filter((_, i) => i % 2 === 0)
    const odd = seq.filter((_, i) => i % 2 === 1)
    if (allEq(diffs(even)) && allEq(diffs(odd))) return true // interleaved arithmetic
  }
  // squares / cubes / triangular
  const isSq = seq.every((n) => n >= 0 && Number.isInteger(Math.sqrt(n)))
  if (isSq && allEq(diffs(seq.map((n) => Math.sqrt(n))))) return true
  return false
}

/** Fill the blank of a displayed sequence with a candidate and return the numbers, or null if not numeric. */
function numericWith(sequence: (Item | null)[], candidate: Item): number[] | null {
  if (candidate.kind !== 'number') return null
  const out: number[] = []
  for (const it of sequence) {
    if (it === null) out.push(candidate.value)
    else if (it.kind === 'number') out.push(it.value)
    else return null
  }
  return out
}

/** True when a distractor would also produce a rule-consistent sequence (i.e. the puzzle would be ambiguous). */
export function isAmbiguousDistractor(sequence: (Item | null)[], distractor: Item): boolean {
  const nums = numericWith(sequence, distractor)
  return nums !== null && fitsAnyNumberRule(nums)
}

/* ------------------------------------------------------------------ */
/* Option building — guarantees the answer is present exactly once      */
/* ------------------------------------------------------------------ */

function finalizeOptions(answer: Item, candidates: Item[], count: number, rng: Rng, filler: () => Item, reject?: (c: Item) => boolean): Item[] {
  const seen = new Set<string>([itemKey(answer)])
  const opts: Item[] = [answer]
  for (const c of rng.shuffle(candidates)) {
    if (opts.length >= count) break
    const k = itemKey(c)
    if (seen.has(k) || reject?.(c)) continue
    seen.add(k)
    opts.push(c)
  }
  let guard = 0
  while (opts.length < count && guard++ < 400) {
    const c = filler()
    const k = itemKey(c)
    if (seen.has(k) || reject?.(c)) continue
    seen.add(k)
    opts.push(c)
  }
  return rng.shuffle(opts)
}

function numberFiller(answer: number, rng: Rng) {
  return () => N(answer + rng.pick([-3, -2, -1, 1, 2, 3, 4, 5, -4, -5, 6, 7, 10]))
}

/* ------------------------------------------------------------------ */
/* Templates                                                            */
/* ------------------------------------------------------------------ */

type Gen = (rng: Rng, options: number) => Puzzle

const gens: Record<TemplateId, Gen> = {
  'shape-cycle-2': (rng, n) => cycle(rng, n, 2, 'shape'),
  'shape-cycle-3': (rng, n) => cycle(rng, n, 3, 'shape'),
  'color-cycle-2': (rng, n) => cycle(rng, n, 2, 'color'),
  'color-cycle-3': (rng, n) => cycle(rng, n, 3, 'color'),
  'arith-small': (rng, n) => arith(rng, n, rng.int(1, 3), rng.int(1, 9)),
  'arith-large': (rng, n) => arith(rng, n, rng.int(4, 12), rng.int(1, 30)),
  'arith-negative': (rng, n) => arith(rng, n, -rng.int(2, 9), rng.int(40, 90)),
  'rotation-90': (rng, n) => rotation(rng, n, rng.pick([90, -90])),
  'rotation-45': (rng, n) => rotation(rng, n, rng.pick([45, -45])),
  'dot-count': (rng, n) => dotCount(rng, n),
  'two-attr': (rng, n) => twoAttr(rng, n),
  geometric: (rng, n) => geometric(rng, n),
  interleaved: (rng, n) => interleaved(rng, n),
  'second-order': (rng, n) => secondOrder(rng, n),
  fibonacci: (rng, n) => fibonacci(rng, n),
  'rotation-color': (rng, n) => rotationColor(rng, n),
  'shape-count': (rng, n) => shapeCount(rng, n),
  'missing-middle': (rng, n) => missingMiddle(rng, n),
}

function cycle(rng: Rng, n: number, period: number, attr: 'shape' | 'color'): Puzzle {
  const shapes = rng.sample(SHAPES, period)
  const colors = rng.sample(COLORS, period)
  const fixedShape = rng.pick(SHAPES)
  const fixedColor = rng.pick(COLORS)
  const len = period === 2 ? 5 : 6
  const at = (i: number) => (attr === 'shape' ? S(shapes[i % period], fixedColor) : S(fixedShape, colors[i % period]))
  const seq = Array.from({ length: len }, (_, i) => at(i))
  const answer = at(len)
  const pool = attr === 'shape' ? SHAPES.map((s) => S(s, fixedColor)) : COLORS.map((c) => S(fixedShape, c))
  const options = finalizeOptions(answer, pool, n, rng, () => S(rng.pick(SHAPES), rng.pick(COLORS)))
  const names = attr === 'shape' ? shapes : colors
  return {
    template: attr === 'shape' ? (period === 2 ? 'shape-cycle-2' : 'shape-cycle-3') : period === 2 ? 'color-cycle-2' : 'color-cycle-3',
    sequence: [...seq, null],
    answer,
    options,
    rule: `The ${attr} repeats every ${period}: ${names.join(' → ')}.`,
  }
}

function arith(rng: Rng, n: number, d: number, start: number): Puzzle {
  const len = 4
  const seq = Array.from({ length: len }, (_, i) => N(start + d * i))
  const ans = start + d * len
  const answer = N(ans)
  const cands = [N(ans + d), N(ans - d), N(ans + 1), N(ans - 1), N(ans + 2), N(ans - 2), N(ans + 2 * d)]
  const shown: (Item | null)[] = [...seq, null]
  const options = finalizeOptions(answer, cands, n, rng, numberFiller(ans, rng), (c) => isAmbiguousDistractor(shown, c))
  const t: TemplateId = d < 0 ? 'arith-negative' : Math.abs(d) <= 3 ? 'arith-small' : 'arith-large'
  return { template: t, sequence: [...seq, null], answer, options, rule: `Each number ${d > 0 ? 'increases' : 'decreases'} by ${Math.abs(d)}.` }
}

function rotation(rng: Rng, n: number, step: number): Puzzle {
  const color = rng.pick(COLORS)
  const start = rng.pick([0, 45, 90, 135])
  const len = 4
  const seq = Array.from({ length: len }, (_, i) => S('arrow', color, { rotate: start + step * i }))
  const answer = S('arrow', color, { rotate: start + step * len })
  const cands = [45, 90, 135, 180, 225, 270, 315].map((r) => S('arrow', color, { rotate: start + step * len + r }))
  const options = finalizeOptions(answer, cands, n, rng, () => S('arrow', color, { rotate: rng.int(0, 7) * 45 }))
  return {
    template: Math.abs(step) === 90 ? 'rotation-90' : 'rotation-45',
    sequence: [...seq, null],
    answer,
    options,
    rule: `The arrow turns ${Math.abs(step)}° ${step > 0 ? 'clockwise' : 'anticlockwise'} each step.`,
  }
}

function dotCount(rng: Rng, n: number): Puzzle {
  const color = rng.pick(COLORS)
  const d = rng.pick([1, 1, 2])
  const start = rng.int(1, 2)
  const len = 4
  const seq = Array.from({ length: len }, (_, i) => S('circle', color, { count: start + d * i }))
  const ans = start + d * len
  const answer = S('circle', color, { count: ans })
  const cands = [ans - 1, ans + 1, ans - d, ans + d, ans + 2, ans - 2].filter((c) => c >= 1 && c <= 12).map((c) => S('circle', color, { count: c }))
  const options = finalizeOptions(answer, cands, n, rng, () => S('circle', color, { count: rng.int(1, 12) }))
  return { template: 'dot-count', sequence: [...seq, null], answer, options, rule: `The number of dots grows by ${d} each step.` }
}

function twoAttr(rng: Rng, n: number): Puzzle {
  const shapes = rng.sample(SHAPES, 2)
  const colors = rng.sample(COLORS, 3)
  const at = (i: number) => S(shapes[i % 2], colors[i % 3])
  const len = 6
  const seq = Array.from({ length: len }, (_, i) => at(i))
  const answer = at(len)
  const a = answer as Extract<Item, { kind: 'shape' }>
  const otherShape = shapes.find((s) => s !== a.shape)!
  const otherColors = colors.filter((c) => c !== a.color)
  const cands = [S(otherShape, a.color), S(a.shape, otherColors[0]), S(a.shape, otherColors[1]), S(otherShape, otherColors[0])]
  const options = finalizeOptions(answer, cands, n, rng, () => S(rng.pick(SHAPES), rng.pick(COLORS)))
  return {
    template: 'two-attr',
    sequence: [...seq, null],
    answer,
    options,
    rule: `Shape alternates (${shapes.join(', ')}) while colour cycles every three (${colors.join(', ')}).`,
  }
}

function geometric(rng: Rng, n: number): Puzzle {
  const r = rng.pick([2, 2, 3])
  const start = rng.pick(r === 2 ? [1, 2, 3, 5] : [1, 2])
  const len = 4
  const seq = Array.from({ length: len }, (_, i) => N(start * Math.pow(r, i)))
  const ans = start * Math.pow(r, len)
  const answer = N(ans)
  const prev = start * Math.pow(r, len - 1)
  const cands = [N(ans + prev), N(ans - prev), N(ans + r), N(ans - r), N(prev * (r + 1)), N(ans * 2)]
  const shown: (Item | null)[] = [...seq, null]
  const options = finalizeOptions(answer, cands, n, rng, numberFiller(ans, rng), (c) => isAmbiguousDistractor(shown, c))
  return { template: 'geometric', sequence: [...seq, null], answer, options, rule: `Each number is multiplied by ${r}.` }
}

function interleaved(rng: Rng, n: number): Puzzle {
  const a0 = rng.int(1, 9)
  const da = rng.int(1, 4)
  const b0 = rng.int(10, 40)
  const db = rng.pick([5, 10, -3, -5])
  const len = 6
  const seq = Array.from({ length: len }, (_, i) => (i % 2 === 0 ? N(a0 + da * (i / 2)) : N(b0 + db * ((i - 1) / 2))))
  const ans = a0 + da * 3 // index 6 → sequence A term 3
  const answer = N(ans)
  const cands = [N(b0 + db * 3), N(ans + 1), N(ans - 1), N(ans + da), N(ans - da), N(ans + db)]
  const shown: (Item | null)[] = [...seq, null]
  const options = finalizeOptions(answer, cands, n, rng, numberFiller(ans, rng), (c) => isAmbiguousDistractor(shown, c))
  return { template: 'interleaved', sequence: [...seq, null], answer, options, rule: `Two sequences alternate: one adds ${da}, the other adds ${db}.` }
}

function secondOrder(rng: Rng, n: number): Puzzle {
  const start = rng.int(1, 10)
  const d0 = rng.int(1, 3)
  const k = rng.pick([1, 2])
  const len = 5
  const seq: number[] = [start]
  let d = d0
  for (let i = 1; i < len + 1; i++) {
    seq.push(seq[i - 1] + d)
    d += k
  }
  const shownItems = seq.slice(0, len).map(N)
  const ans = seq[len]
  const answer = N(ans)
  const lastDiff = seq[len] - seq[len - 1]
  const cands = [N(seq[len - 1] + lastDiff - k), N(ans + k), N(ans - 1), N(ans + 1), N(ans + lastDiff)]
  const shown: (Item | null)[] = [...shownItems, null]
  const options = finalizeOptions(answer, cands, n, rng, numberFiller(ans, rng), (c) => isAmbiguousDistractor(shown, c))
  return {
    template: 'second-order',
    sequence: [...shownItems, null],
    answer,
    options,
    rule: `The gap between numbers grows by ${k} each step (${d0}, ${d0 + k}, ${d0 + 2 * k}, …).`,
  }
}

function fibonacci(rng: Rng, n: number): Puzzle {
  const a = rng.int(1, 5)
  const b = rng.int(a, a + 5)
  const seq = [a, b]
  for (let i = 2; i < 6; i++) seq.push(seq[i - 1] + seq[i - 2])
  const shownItems = seq.slice(0, 5).map(N)
  const ans = seq[5]
  const answer = N(ans)
  const cands = [N(seq[4] + seq[3] + 1), N(ans - 1), N(seq[4] * 2), N(ans + 2), N(seq[4] + 1)]
  const shown: (Item | null)[] = [...shownItems, null]
  const options = finalizeOptions(answer, cands, n, rng, numberFiller(ans, rng), (c) => isAmbiguousDistractor(shown, c))
  return { template: 'fibonacci', sequence: [...shownItems, null], answer, options, rule: 'Each number is the sum of the two before it.' }
}

function rotationColor(rng: Rng, n: number): Puzzle {
  const colors = rng.sample(COLORS, 2)
  const step = rng.pick([90, -90, 45])
  const start = rng.pick([0, 90])
  const at = (i: number) => S('arrow', colors[i % 2], { rotate: start + step * i })
  const len = 5
  const seq = Array.from({ length: len }, (_, i) => at(i))
  const answer = at(len) as Extract<Item, { kind: 'shape' }>
  const otherColor = colors.find((c) => c !== answer.color)!
  const cands = [
    S('arrow', otherColor, { rotate: answer.rotate }),
    S('arrow', answer.color, { rotate: (answer.rotate ?? 0) + 90 }),
    S('arrow', otherColor, { rotate: (answer.rotate ?? 0) - 90 }),
    S('arrow', answer.color, { rotate: (answer.rotate ?? 0) + 180 }),
  ]
  const options = finalizeOptions(answer, cands, n, rng, () => S('arrow', rng.pick(COLORS), { rotate: rng.int(0, 7) * 45 }))
  return {
    template: 'rotation-color',
    sequence: [...seq, null],
    answer,
    options,
    rule: `The arrow turns ${Math.abs(step)}° each step and the colour alternates.`,
  }
}

function shapeCount(rng: Rng, n: number): Puzzle {
  const shapes = rng.sample(SHAPES, 2)
  const color = rng.pick(COLORS)
  const at = (i: number) => S(shapes[i % 2], color, { count: i + 1 })
  const len = 5
  const seq = Array.from({ length: len }, (_, i) => at(i))
  const answer = at(len) as Extract<Item, { kind: 'shape' }>
  const other = shapes.find((s) => s !== answer.shape)!
  const c = answer.count ?? 1
  const cands = [
    S(other, color, { count: c }),
    S(answer.shape, color, { count: c - 1 }),
    S(other, color, { count: c - 1 }),
    S(answer.shape, color, { count: c + 1 }),
  ]
  const options = finalizeOptions(answer, cands, n, rng, () => S(rng.pick(SHAPES), color, { count: rng.int(1, 8) }))
  return { template: 'shape-count', sequence: [...seq, null], answer, options, rule: `The shape alternates and the count goes up by one each step.` }
}

/** Takes a cycle or arithmetic puzzle and hides a middle slot instead of the end. */
function missingMiddle(rng: Rng, n: number): Puzzle {
  const base = rng.chance(0.5) ? cycle(rng.fork('mm'), n, 3, rng.chance(0.5) ? 'shape' : 'color') : arith(rng.fork('mm'), n, rng.int(2, 6), rng.int(1, 20))
  // Base puzzle: sequence[0..len-1] visible, last is null (answer). Rebuild with full sequence then blank a middle.
  const full: Item[] = [...(base.sequence.slice(0, -1) as Item[]), base.answer]
  const idx = rng.int(1, full.length - 2)
  const answer = full[idx]
  const sequence: (Item | null)[] = full.map((it, i) => (i === idx ? null : it))
  // Rebuild options around the new answer using the base's candidate set style.
  const cands: Item[] = full.filter((_, i) => i !== idx)
  const filler = answer.kind === 'number' ? numberFiller(answer.value, rng) : () => S(rng.pick(SHAPES), rng.pick(COLORS))
  const options = finalizeOptions(answer, cands, n, rng, filler, (c) => isAmbiguousDistractor(sequence, c))
  return { template: 'missing-middle', sequence, answer, options, rule: base.rule }
}

/* ------------------------------------------------------------------ */
/* Public API                                                           */
/* ------------------------------------------------------------------ */

export function generatePuzzle(template: TemplateId, rng: Rng, options = 4): Puzzle {
  return gens[template](rng, options)
}

export function puzzleKey(p: Puzzle): string {
  return p.sequence.map((it) => (it ? itemKey(it) : '_')).join('|') + '>' + itemKey(p.answer)
}

export function generatePuzzles(config: PatternPulseConfig, rng: Rng): Puzzle[] {
  const out: Puzzle[] = []
  // Spread templates evenly, shuffled per block; avoid the same template twice in a row when there's a choice.
  const order: TemplateId[] = []
  while (order.length < config.questions) {
    const block = rng.shuffle(config.templates)
    if (order.length && block.length > 1 && block[0] === order[order.length - 1]) block.push(block.shift()!)
    order.push(...block)
  }
  const picked = order.slice(0, config.questions)
  picked.forEach((t, i) => {
    let p = generatePuzzle(t, rng.fork(`q-${i}-${t}`), config.options)
    // Never show the identical puzzle twice in a row.
    let tries = 0
    while (out.length && puzzleKey(p) === puzzleKey(out[out.length - 1]) && tries++ < 5)
      p = generatePuzzle(t, rng.fork(`q-${i}-${t}-retry-${tries}`), config.options)
    out.push(p)
  })
  return out
}

/** Sanity check used by tests and (cheaply) at runtime. */
export function validatePuzzle(p: Puzzle): boolean {
  const keys = p.options.map(itemKey)
  const unique = new Set(keys).size === keys.length
  const matches = keys.filter((k) => k === itemKey(p.answer)).length
  const oneBlank = p.sequence.filter((x) => x === null).length === 1
  const unambiguous = p.options.every((o) => itemKey(o) === itemKey(p.answer) || !isAmbiguousDistractor(p.sequence, o))
  return unique && matches === 1 && oneBlank && unambiguous
}

export const POINTS = { base: 100, timeBonusMax: 50, wrong: -25 } as const

export function answerPoints(combo: number, timeFraction: number | null): number {
  const bonus = timeFraction === null ? 0 : Math.round(POINTS.timeBonusMax * Math.max(0, Math.min(1, timeFraction)))
  return Math.round((POINTS.base + bonus) * comboMultiplier(combo))
}
