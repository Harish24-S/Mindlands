import { tierForLevel } from '@/lib/scoring'
import type { LevelConfigBase } from '../types'

export type TemplateId =
  | 'shape-cycle-2'
  | 'shape-cycle-3'
  | 'color-cycle-2'
  | 'color-cycle-3'
  | 'arith-small'
  | 'arith-large'
  | 'arith-negative'
  | 'rotation-90'
  | 'rotation-45'
  | 'dot-count'
  | 'two-attr'
  | 'geometric'
  | 'interleaved'
  | 'second-order'
  | 'fibonacci'
  | 'rotation-color'
  | 'shape-count'
  | 'missing-middle'

export interface PatternPulseConfig extends LevelConfigBase {
  questions: number
  templates: TemplateId[]
  /** Seconds per question; 0 = untimed. */
  timePerQuestion: number
  options: number
}

const T = {
  L1: ['shape-cycle-2', 'color-cycle-2'],
  L2: ['shape-cycle-2', 'color-cycle-2', 'arith-small'],
  L3: ['shape-cycle-3', 'color-cycle-3', 'arith-small', 'rotation-90'],
  L4: ['shape-cycle-3', 'arith-large', 'rotation-90', 'dot-count', 'missing-middle'],
  L5: ['two-attr', 'rotation-45', 'arith-large', 'dot-count', 'missing-middle'],
  L6: ['two-attr', 'geometric', 'interleaved', 'rotation-45', 'color-cycle-3'],
  L7: ['second-order', 'geometric', 'interleaved', 'two-attr', 'missing-middle'],
  L8: ['fibonacci', 'rotation-color', 'second-order', 'interleaved', 'two-attr'],
  L9: ['shape-count', 'arith-negative', 'fibonacci', 'rotation-color', 'second-order'],
  ALL: [
    'shape-cycle-3',
    'color-cycle-3',
    'arith-large',
    'arith-negative',
    'rotation-45',
    'dot-count',
    'two-attr',
    'geometric',
    'interleaved',
    'second-order',
    'fibonacci',
    'rotation-color',
    'shape-count',
    'missing-middle',
  ],
} satisfies Record<string, TemplateId[]>

const BASE: Array<[number, number, TemplateId[], number, string, string]> = [
  [1, 8, T.L1, 0, 'Simple repeats', 'Two-item repeating shapes and colours. No timer.'],
  [2, 8, T.L2, 0, 'Counting up', 'Adds simple number sequences.'],
  [3, 8, T.L3, 0, 'Three-beat', 'Three-item cycles and 90° rotations.'],
  [4, 9, T.L4, 20, 'Missing middle', 'Bigger steps, dot counts, and gaps in the middle. A gentle timer.'],
  [5, 9, T.L5, 18, 'Two rules', 'Shape and colour change under separate rules at once.'],
  [6, 10, T.L6, 16, 'Doubling', 'Geometric growth and two interleaved sequences.'],
  [7, 10, T.L7, 15, 'Accelerating', 'Differences that grow each step.'],
  [8, 10, T.L8, 14, 'Fibonacci', 'Sum-of-previous sequences and rotating colour arrows.'],
  [9, 11, T.L9, 13, 'Going negative', 'Descending sequences and shape-plus-count rules.'],
  [10, 12, T.ALL, 12, 'Everything mixed', 'All pattern types, twelve seconds each.'],
  [11, 12, T.ALL, 10, 'Ten seconds', 'Same mix, tighter clock.'],
  [12, 14, T.ALL, 8, 'Pattern master', 'Fourteen puzzles, eight seconds each.'],
]

function targetScoreFor(c: Omit<PatternPulseConfig, 'targetScore'>): number {
  const timeBonus = c.timePerQuestion > 0 ? 25 : 0
  return Math.round(c.questions * (100 + timeBonus) * 1.15 * 0.85)
}

export const PATTERN_PULSE_LEVELS: PatternPulseConfig[] = BASE.map(([level, questions, templates, timePerQuestion, name, summary]) => {
  const partial = { level, tier: tierForLevel(level), name, summary, questions, templates, timePerQuestion, options: 4 }
  return { ...partial, targetScore: targetScoreFor(partial) }
})

export function getPatternPulseLevel(level: number): PatternPulseConfig {
  if (level <= 12) return PATTERN_PULSE_LEVELS[Math.max(1, level) - 1]
  const extra = level - 12
  const partial = {
    ...PATTERN_PULSE_LEVELS[11],
    level,
    name: `Endless stage ${extra}`,
    summary: 'Less time, same mix.',
    questions: 6,
    timePerQuestion: Math.max(4, 8 - extra * 0.5),
  }
  return { ...partial, targetScore: targetScoreFor(partial) }
}

/* ------------------------------------------------------------------ */
/* Adaptive tuning ladder — one parameter per step                      */
/* ------------------------------------------------------------------ */
import type { Ladder } from '@/lib/difficulty'

/** Templates that combine two logical transformations at once. */
export const MULTI_RULE_TEMPLATES: TemplateId[] = ['two-attr', 'rotation-color', 'shape-count', 'interleaved']
/** Templates that need a second layer of reasoning (differences of differences, sums). */
export const DEEPER_TEMPLATES: TemplateId[] = ['second-order', 'fibonacci', 'geometric']

const uniq = (a: TemplateId[]) => Array.from(new Set(a))
const retargetPP = (c: PatternPulseConfig): PatternPulseConfig => {
  const timeBonus = c.timePerQuestion > 0 ? 25 : 0
  return { ...c, targetScore: Math.round(c.questions * (100 + timeBonus) * 1.15 * 0.85) }
}

export const PATTERN_PULSE_LADDER: Ladder<PatternPulseConfig> = {
  harder: [
    { label: 'Deeper number rules', apply: (c) => ({ ...c, templates: uniq([...c.templates, ...DEEPER_TEMPLATES]) }) },
    { label: 'Five answer options', apply: (c) => ({ ...c, options: 5 }) },
    { label: 'Two rules at once', apply: (c) => ({ ...c, templates: uniq([...c.templates, ...MULTI_RULE_TEMPLATES]) }) },
    { label: 'Two more puzzles', apply: (c) => retargetPP({ ...c, questions: c.questions + 2 }) },
  ],
  easier: [
    { label: 'More thinking time', apply: (c) => (c.timePerQuestion > 0 ? { ...c, timePerQuestion: Math.round(c.timePerQuestion * 1.3) } : c) },
    { label: 'Three answer options', apply: (c) => ({ ...c, options: 3 }) },
    {
      label: 'Single-rule patterns only',
      apply: (c) => {
        const t = c.templates.filter((x) => !MULTI_RULE_TEMPLATES.includes(x))
        return { ...c, templates: t.length ? t : c.templates }
      },
    },
    { label: 'No timer', apply: (c) => retargetPP({ ...c, timePerQuestion: 0 }) },
  ],
}
