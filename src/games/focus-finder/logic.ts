import type { Rng } from '@/lib/random'
import { comboMultiplier } from '../types'
import type { FocusFinderConfig, SymbolFamily } from './config'

export interface Sym {
  variant: string
  color: string
}

export interface Cell {
  id: number
  sym: Sym
  isTarget: boolean
  /** Rule Shift: 0 = target in the first phase, 1 = target after the switch. */
  phase?: 0 | 1
}

export type RoundMode = 'find' | 'odd-one-out' | 'shift'

export interface Round {
  /** Actual symbols the player must tap (one entry per phase for 'shift'). */
  targets: Sym[]
  /** Symbols shown in the banner (mirrored under Mirror; the majority symbol for odd-one-out). */
  displayTargets: Sym[]
  cells: Cell[]
  targetCount: number
  mode: RoundMode
  /** 'shift' only: number of phase-0 targets; the banner switches once these are found. */
  shiftAfter: number
  mirrored: boolean
}

export interface RoundOptions {
  oddOneOut?: boolean
  mirror?: boolean
  targetShift?: boolean
  /** Variants used by the previous round, to keep consecutive rounds distinct. */
  avoidVariants?: string[]
}

/** Mirror pairs (left↔right). Symmetric shapes have no mirror image and are skipped under Mirror. */
export const MIRROR: Record<string, string> = {
  b: 'd',
  d: 'b',
  p: 'q',
  q: 'p',
  'arrow-left': 'arrow-right',
  'arrow-right': 'arrow-left',
  'arrow-ul': 'arrow-ur',
  'arrow-ur': 'arrow-ul',
  'arrow-dl': 'arrow-dr',
  'arrow-dr': 'arrow-dl',
  'tee-90': 'tee-270',
  'tee-270': 'tee-90',
  'ell-0': 'ell-90',
  'ell-90': 'ell-0',
  'ell-180': 'ell-270',
  'ell-270': 'ell-180',
}

export const FAMILIES: Record<Exclude<SymbolFamily, 'mixed'>, string[]> = {
  shapes: ['circle', 'square', 'triangle', 'diamond', 'star', 'hexagon', 'heart', 'plus'],
  arrows: ['arrow-up', 'arrow-right', 'arrow-down', 'arrow-left', 'arrow-ur', 'arrow-dr', 'arrow-dl', 'arrow-ul'],
  letters: ['b', 'd', 'p', 'q'],
  tees: ['tee-0', 'tee-90', 'tee-180', 'tee-270', 'ell-0', 'ell-90', 'ell-180', 'ell-270'],
}

export const PALETTE = ['violet', 'cyan', 'coral', 'lime', 'amber', 'blue'] as const
export type PaletteColor = (typeof PALETTE)[number]

export const COLOR_HEX: Record<PaletteColor, string> = {
  violet: '#a78bfa',
  cyan: '#22d3ee',
  coral: '#fb7185',
  lime: '#a3e635',
  amber: '#fbbf24',
  blue: '#60a5fa',
}

export const COLOR_NAME: Record<PaletteColor, string> = {
  violet: 'violet',
  cyan: 'cyan',
  coral: 'coral',
  lime: 'lime',
  amber: 'amber',
  blue: 'blue',
}

export const VARIANT_NAME: Record<string, string> = {
  circle: 'circle',
  square: 'square',
  triangle: 'triangle',
  diamond: 'diamond',
  star: 'star',
  hexagon: 'hexagon',
  heart: 'heart',
  plus: 'plus',
  'arrow-up': 'arrow pointing up',
  'arrow-right': 'arrow pointing right',
  'arrow-down': 'arrow pointing down',
  'arrow-left': 'arrow pointing left',
  'arrow-ur': 'arrow pointing up-right',
  'arrow-dr': 'arrow pointing down-right',
  'arrow-dl': 'arrow pointing down-left',
  'arrow-ul': 'arrow pointing up-left',
  b: 'letter b',
  d: 'letter d',
  p: 'letter p',
  q: 'letter q',
  'tee-0': 'T shape upright',
  'tee-90': 'T shape rotated right',
  'tee-180': 'T shape upside down',
  'tee-270': 'T shape rotated left',
  'ell-0': 'L shape upright',
  'ell-90': 'L shape rotated right',
  'ell-180': 'L shape upside down',
  'ell-270': 'L shape rotated left',
}

export function symKey(s: Sym) {
  return `${s.variant}|${s.color}`
}

export function describeSym(s: Sym) {
  return `${COLOR_NAME[s.color as PaletteColor] ?? s.color} ${VARIANT_NAME[s.variant] ?? s.variant}`
}

function familyVariants(family: SymbolFamily, rng: Rng, mirror: boolean): string[] {
  let f: Exclude<SymbolFamily, 'mixed'> = family === 'mixed' ? rng.pick(['shapes', 'arrows', 'letters', 'tees'] as const) : family
  if (mirror && f === 'shapes') f = rng.pick(['arrows', 'letters', 'tees'] as const)
  const v = FAMILIES[f]
  return mirror ? v.filter((x) => MIRROR[x]) : v
}

/** Deterministically generate one round from the config, rng and modifier options. */
export function generateRound(config: FocusFinderConfig, rng: Rng, opts: RoundOptions = {}): Round {
  const mirror = Boolean(opts.mirror)
  const variants = familyVariants(config.family, rng, mirror)
  const colors = rng.sample(PALETTE, Math.min(config.colors, PALETTE.length))
  const total = config.cols * config.rows
  const avoid = new Set(opts.avoidVariants ?? [])
  const preferred = variants.filter((v) => !avoid.has(v))
  const pool = preferred.length >= 2 ? preferred : variants

  /* ---------- Odd one out: a sea of one symbol, a few that differ ---------- */
  if (opts.oddOneOut) {
    const baseVariant = rng.pick(pool)
    const baseColor = rng.pick(colors)
    const base: Sym = { variant: baseVariant, color: baseColor }
    const oddCount = Math.max(2, Math.min(5, Math.round(total * 0.08)))
    const oddVariants = variants.filter((v) => v !== baseVariant)
    const cells: Cell[] = []
    for (let i = 0; i < oddCount; i++) {
      // Odd tiles differ by shape (same colour) or by colour (same shape) — never both, so they hide well.
      const byColor = colors.length > 1 && rng.chance(0.4)
      cells.push({
        id: 0,
        isTarget: true,
        sym: byColor ? { variant: baseVariant, color: rng.pick(colors.filter((c) => c !== baseColor)) } : { variant: rng.pick(oddVariants), color: baseColor },
      })
    }
    while (cells.length < total) cells.push({ id: 0, sym: base, isTarget: false })
    const shuffled = rng.shuffle(cells).map((c, i) => ({ ...c, id: i }))
    return { targets: [], displayTargets: [base], cells: shuffled, targetCount: oddCount, mode: 'odd-one-out', shiftAfter: 0, mirrored: false }
  }

  /* ---------- Standard / dual / shift ---------- */
  const phases = opts.targetShift ? 2 : 1
  const perPhase = config.dualTarget ? 2 : 1
  const want = phases * perPhase
  let targetVariants = rng.sample(pool, Math.min(pool.length, want))
  if (mirror && want > 1) {
    // Under Mirror two co-targets must never be mirror images of each other, or the mirrored
    // decoy of one would be the other (a cell that looks tappable but isn't).
    const picked: string[] = []
    for (const v of rng.shuffle(pool)) {
      if (picked.some((q) => MIRROR[q] === v || MIRROR[v] === q)) continue
      picked.push(v)
      if (picked.length === want) break
    }
    if (picked.length === want) targetVariants = picked
  }
  const targets: Sym[] = targetVariants.map((variant) => ({ variant, color: rng.pick(colors) }))
  const targetKeys = new Set(targets.map(symKey))
  const displayTargets = mirror ? targets.map((t) => ({ ...t, variant: MIRROR[t.variant] ?? t.variant })) : targets

  const targetCount = Math.min(rng.int(config.targets[0], config.targets[1]) * (opts.targetShift ? 2 : 1), Math.floor(total * 0.45))
  const cells: Cell[] = []
  const phaseATargets = targets.slice(0, perPhase)
  const phaseBTargets = targets.slice(perPhase)
  const shiftAfter = opts.targetShift ? Math.ceil(targetCount / 2) : 0
  for (let i = 0; i < targetCount; i++) {
    const inB = opts.targetShift && i >= shiftAfter
    const set = inB ? phaseBTargets : phaseATargets
    cells.push({ id: 0, sym: set[i % set.length], isTarget: true, phase: inB ? 1 : 0 })
  }

  const distractorVariants = variants.filter((v) => !targetVariants.includes(v))
  let guard = 0
  while (cells.length < total && guard++ < total * 20) {
    let sym: Sym
    if (config.conjunction && colors.length > 1) {
      const t = rng.pick(targets)
      if (rng.chance(0.5)) {
        sym = { variant: t.variant, color: rng.pick(colors.filter((c) => c !== t.color)) }
      } else {
        sym = { variant: rng.pick(distractorVariants), color: t.color }
      }
    } else {
      sym = { variant: rng.pick(distractorVariants), color: rng.pick(colors) }
    }
    if (targetKeys.has(symKey(sym))) continue
    // Under Mirror the displayed (mirrored) symbol is the classic trap — make sure it appears as a distractor.
    cells.push({ id: 0, sym, isTarget: false })
  }
  if (mirror) {
    // Guarantee a few mirror-image decoys so the twist has teeth.
    const decoys = Math.min(3, Math.floor(total * 0.1))
    for (let i = 0; i < decoys && i < cells.length; i++) {
      const idx = cells.length - 1 - i
      const decoy = displayTargets[i % displayTargets.length]
      if (!cells[idx].isTarget && !targetKeys.has(symKey(decoy))) cells[idx] = { id: 0, sym: decoy, isTarget: false }
    }
  }
  while (cells.length < total) {
    cells.push({ id: 0, sym: { variant: distractorVariants[0] ?? variants[0], color: colors[0] }, isTarget: false })
  }

  const shuffled = rng.shuffle(cells).map((c, i) => ({ ...c, id: i }))
  return { targets, displayTargets, cells: shuffled, targetCount, mode: opts.targetShift ? 'shift' : 'find', shiftAfter, mirrored: mirror }
}

export function generateRounds(config: FocusFinderConfig, rng: Rng, opts: RoundOptions = {}): Round[] {
  const rounds: Round[] = []
  for (let i = 0; i < config.rounds; i++) {
    const prev = rounds[i - 1]
    const avoidVariants = prev ? [...prev.targets.map((t) => t.variant), ...prev.displayTargets.map((t) => t.variant)] : []
    rounds.push(generateRound(config, rng.fork(`round-${i}`), { ...opts, avoidVariants }))
  }
  return rounds
}

export const POINTS = { correct: 100, wrong: -50, roundBonusMax: 150 } as const

export function correctPoints(combo: number): number {
  return Math.round(POINTS.correct * comboMultiplier(combo))
}

export function roundBonus(timeLeftFraction: number): number {
  return Math.round(Math.max(0, Math.min(1, timeLeftFraction)) * POINTS.roundBonusMax)
}
