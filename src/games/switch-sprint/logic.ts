import type { Rng } from '@/lib/random'
import { comboMultiplier } from '../types'
import type { Rule, SwitchSprintConfig } from './config'

export const COLORS = ['violet', 'amber', 'cyan', 'coral'] as const
export type Color = (typeof COLORS)[number]
export const SHAPES = ['circle', 'square', 'triangle', 'star'] as const
export type Shape = (typeof SHAPES)[number]

export const OPPOSITE_COLOR: Record<Color, Color> = { violet: 'amber', amber: 'violet', cyan: 'coral', coral: 'cyan' }
export const OPPOSITE_SHAPE: Record<Shape, Shape> = { circle: 'square', square: 'circle', triangle: 'star', star: 'triangle' }

export const COLOR_HEX: Record<Color, string> = { violet: '#a78bfa', amber: '#fbbf24', cyan: '#22d3ee', coral: '#fb7185' }

export const RULE_LABEL: Record<Rule, string> = {
  color: 'Match the COLOUR',
  shape: 'Match the SHAPE',
  'opposite-color': 'OPPOSITE colour',
  'opposite-shape': 'OPPOSITE shape',
}

export const RULE_HINT: Record<Rule, string> = {
  color: 'Tap the button with the same colour.',
  shape: 'Tap the button with the same shape.',
  'opposite-color': 'Violet ↔ Amber, Cyan ↔ Coral.',
  'opposite-shape': 'Circle ↔ Square, Triangle ↔ Star.',
}

export interface Stim {
  color: Color
  shape: Shape
}

export interface Trial {
  index: number
  rule: Rule
  /** True on the first trial after a rule change (or the very first trial). */
  switched: boolean
  stim: Stim
  /** The four response buttons, each a distinct colour and distinct shape. */
  buttons: Stim[]
  /** Index of the correct button (after Mirror, if active). */
  answer: number
  /** Double Signal: a second, decoy stimulus and which side holds the real one. */
  decoy?: Stim
  activeSide?: 'left' | 'right'
}

export interface TrialOptions {
  /** Mirror: the correct button is the one in the mirrored position (1↔4, 2↔3). */
  mirror?: boolean
  /** Double Signal: show a decoy stimulus next to the real one. */
  doubleSignal?: boolean
}

function makeButtons(rng: Rng): Stim[] {
  const colors = rng.shuffle(COLORS)
  const shapes = rng.shuffle(SHAPES)
  return colors.map((color, i) => ({ color, shape: shapes[i] }))
}

export function correctIndex(rule: Rule, stim: Stim, buttons: Stim[]): number {
  switch (rule) {
    case 'color':
      return buttons.findIndex((b) => b.color === stim.color)
    case 'shape':
      return buttons.findIndex((b) => b.shape === stim.shape)
    case 'opposite-color':
      return buttons.findIndex((b) => b.color === OPPOSITE_COLOR[stim.color])
    case 'opposite-shape':
      return buttons.findIndex((b) => b.shape === OPPOSITE_SHAPE[stim.shape])
  }
}

export function generateTrials(config: SwitchSprintConfig, rng: Rng, opts: TrialOptions = {}): Trial[] {
  const trials: Trial[] = []
  let buttons = makeButtons(rng.fork('buttons-0'))
  let rule: Rule = rng.pick(config.rules)
  let untilSwitch = rng.int(config.switchEvery[0], config.switchEvery[1])
  let switched = true
  for (let i = 0; i < config.trials; i++) {
    if (i > 0 && untilSwitch <= 0) {
      const others = config.rules.filter((r) => r !== rule)
      rule = rng.pick(others.length ? others : config.rules)
      untilSwitch = rng.int(config.switchEvery[0], config.switchEvery[1])
      switched = true
      if (config.shuffle === 'on-switch') buttons = makeButtons(rng.fork(`buttons-${i}`))
    } else if (i > 0) {
      switched = false
    }
    if (config.shuffle === 'every-trial' && i > 0) buttons = makeButtons(rng.fork(`buttons-${i}`))

    // Stimulus: colour from button i, shape from button j, i ≠ j — so every rule has exactly one answer
    // and the stimulus never exactly equals a button.
    const ci = rng.int(0, 3)
    let sj = rng.int(0, 3)
    if (sj === ci) sj = (sj + 1 + rng.int(0, 2)) % 4
    const stim: Stim = { color: buttons[ci].color, shape: buttons[sj].shape }
    let answer = correctIndex(rule, stim, buttons)
    if (opts.mirror) answer = 3 - answer
    const trial: Trial = { index: i, rule, switched, stim, buttons: buttons.slice(), answer }
    if (opts.doubleSignal) {
      // Decoy differs from the real stimulus in both features so it always points somewhere else.
      const dc = rng.int(0, 3)
      let ds = rng.int(0, 3)
      if (ds === dc) ds = (ds + 1 + rng.int(0, 2)) % 4
      let decoy: Stim = { color: buttons[dc].color, shape: buttons[ds].shape }
      let guard = 0
      while ((decoy.color === stim.color || decoy.shape === stim.shape) && guard++ < 10) {
        const c2 = rng.int(0, 3)
        let s2 = rng.int(0, 3)
        if (s2 === c2) s2 = (s2 + 1 + rng.int(0, 2)) % 4
        decoy = { color: buttons[c2].color, shape: buttons[s2].shape }
      }
      trial.decoy = decoy
      trial.activeSide = rng.chance(0.5) ? 'left' : 'right'
    }
    trials.push(trial)
    untilSwitch--
  }
  return trials
}

export const POINTS = { base: 100, speedBonusMax: 50, wrong: -50, timeout: -25 } as const

export function responsePoints(combo: number, timeFraction: number): number {
  const bonus = Math.round(POINTS.speedBonusMax * Math.max(0, Math.min(1, timeFraction)))
  return Math.round((POINTS.base + bonus) * comboMultiplier(combo))
}
