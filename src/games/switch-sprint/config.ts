import { tierForLevel } from '@/lib/scoring'
import type { LevelConfigBase } from '../types'

export type Rule = 'color' | 'shape' | 'opposite-color' | 'opposite-shape'

export interface SwitchSprintConfig extends LevelConfigBase {
  trials: number
  rules: Rule[]
  /** Inclusive range of trials between rule switches. */
  switchEvery: [number, number]
  /** Seconds allowed per response. */
  responseTime: number
  /** named: rule always visible. brief: rule flashes at each switch, then hides. */
  cue: 'named' | 'brief'
  /** How often the answer buttons are rearranged. */
  shuffle: 'never' | 'on-switch' | 'every-trial'
}

const TWO: Rule[] = ['color', 'shape']
const THREE: Rule[] = ['color', 'shape', 'opposite-color']
const FOUR: Rule[] = ['color', 'shape', 'opposite-color', 'opposite-shape']

const BASE: Array<[number, number, Rule[], [number, number], number, 'named' | 'brief', 'never' | 'on-switch' | 'every-trial', string, string]> = [
  [1, 16, TWO, [6, 8], 4, 'named', 'never', 'Colour or shape', 'Match by colour, then by shape. Plenty of time.'],
  [2, 20, TWO, [4, 6], 3.5, 'named', 'never', 'Quicker switches', 'The rule changes more often.'],
  [3, 20, THREE, [4, 6], 3.2, 'named', 'never', 'Opposite colour', 'A new rule: pick the opposite colour.'],
  [4, 24, THREE, [3, 5], 3, 'named', 'never', 'Keep up', 'Faster responses, frequent switches.'],
  [5, 24, FOUR, [3, 5], 2.8, 'named', 'never', 'Opposite shape', 'All four rules are in play.'],
  [6, 28, FOUR, [3, 4], 2.6, 'named', 'on-switch', 'Buttons move', 'Answer buttons rearrange after every rule change.'],
  [7, 28, FOUR, [2, 4], 2.4, 'named', 'on-switch', 'Tight loop', 'Switches every two to four trials.'],
  [8, 30, FOUR, [2, 3], 2.2, 'brief', 'on-switch', 'Remember the rule', 'The rule flashes at each switch — then hides.'],
  [9, 30, FOUR, [2, 3], 2, 'named', 'every-trial', 'Shifting buttons', 'Buttons rearrange on every single trial.'],
  [10, 32, FOUR, [2, 3], 1.8, 'brief', 'every-trial', 'Full pressure', 'Hidden rule, moving buttons, under two seconds.'],
  [11, 34, FOUR, [1, 3], 1.6, 'brief', 'every-trial', 'Hair trigger', 'Switches can happen every trial.'],
  [12, 36, FOUR, [1, 2], 1.4, 'brief', 'every-trial', 'Sprint master', '1.4 seconds per answer. Go.'],
]

function targetScoreFor(c: Omit<SwitchSprintConfig, 'targetScore'>): number {
  // Expected speed bonus for a ~1.1 s response shrinks as the allowance shrinks;
  // ×1.3 for a healthy combo, ×0.85 for a few slips.
  const expectedBonus = 50 * Math.max(0, 1 - 1.1 / c.responseTime)
  return Math.round(c.trials * (100 + expectedBonus) * 1.3 * 0.85)
}

export const SWITCH_SPRINT_LEVELS: SwitchSprintConfig[] = BASE.map(([level, trials, rules, switchEvery, responseTime, cue, shuffle, name, summary]) => {
  const partial = { level, tier: tierForLevel(level), name, summary, trials, rules, switchEvery, responseTime, cue, shuffle }
  return { ...partial, targetScore: targetScoreFor(partial) }
})

export function getSwitchSprintLevel(level: number): SwitchSprintConfig {
  if (level <= 12) return SWITCH_SPRINT_LEVELS[Math.max(1, level) - 1]
  const extra = level - 12
  const partial = {
    ...SWITCH_SPRINT_LEVELS[11],
    level,
    name: `Endless stage ${extra}`,
    summary: 'Faster every stage.',
    trials: 15,
    responseTime: Math.max(0.9, 1.4 - extra * 0.05),
  }
  return { ...partial, targetScore: targetScoreFor(partial) }
}

/* ------------------------------------------------------------------ */
/* Adaptive tuning ladder — one parameter per step                      */
/* ------------------------------------------------------------------ */
import type { Ladder } from '@/lib/difficulty'

const SHUFFLE_ORDER: SwitchSprintConfig['shuffle'][] = ['never', 'on-switch', 'every-trial']
const retargetSS = (c: SwitchSprintConfig): SwitchSprintConfig => {
  const expectedBonus = 50 * Math.max(0, 1 - 1.1 / c.responseTime)
  return { ...c, targetScore: Math.round(c.trials * (100 + expectedBonus) * 1.3 * 0.85) }
}

export const SWITCH_SPRINT_LADDER: Ladder<SwitchSprintConfig> = {
  harder: [
    { label: 'Rules switch more often', apply: (c) => ({ ...c, switchEvery: [Math.max(1, c.switchEvery[0] - 1), Math.max(2, c.switchEvery[1] - 1)] }) },
    {
      label: 'Conflicting "opposite" rules',
      apply: (c) => (c.rules.length < 4 ? { ...c, rules: ['color', 'shape', 'opposite-color', 'opposite-shape'] } : { ...c, cue: 'brief' }),
    },
    { label: 'Buttons move around', apply: (c) => ({ ...c, shuffle: SHUFFLE_ORDER[Math.min(2, SHUFFLE_ORDER.indexOf(c.shuffle) + 1)] }) },
    { label: 'Shorter response window', apply: (c) => retargetSS({ ...c, responseTime: Math.max(0.9, +(c.responseTime * 0.85).toFixed(2)) }) },
  ],
  easier: [
    { label: 'Longer response window', apply: (c) => retargetSS({ ...c, responseTime: +(c.responseTime * 1.3).toFixed(2) }) },
    { label: 'Rules switch less often', apply: (c) => ({ ...c, switchEvery: [c.switchEvery[0] + 1, c.switchEvery[1] + 1] }) },
    { label: 'Buttons stay put', apply: (c) => ({ ...c, shuffle: SHUFFLE_ORDER[Math.max(0, SHUFFLE_ORDER.indexOf(c.shuffle) - 1)], cue: 'named' }) },
    { label: 'Match-only rules', apply: (c) => ({ ...c, rules: ['color', 'shape'] }) },
  ],
}
