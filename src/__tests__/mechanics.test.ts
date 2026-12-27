import { describe, expect, it } from 'vitest'
import { createRng } from '@/lib/random'
import { createEmptySave } from '@/lib/storage'
import { recordResult } from '@/lib/progression'
import { MODIFIERS, MODIFIER_IDS, isModifierUnlocked, modifierBonus, parseModifiers, supportsModifier } from '@/lib/modifiers'
import { FOCUS_FINDER_LEVELS } from '@/games/focus-finder/config'
import { generateRound as ffRound, generateRounds as ffRounds, MIRROR, symKey } from '@/games/focus-finder/logic'
import { MEMORY_MATRIX_LEVELS } from '@/games/memory-matrix/config'
import { generateRound as mmRound, generateRounds as mmRounds, mirrorIndex } from '@/games/memory-matrix/logic'
import { fitsAnyNumberRule, generatePuzzles, isAmbiguousDistractor, puzzleKey, validatePuzzle } from '@/games/pattern-pulse/logic'
import { PATTERN_PULSE_LEVELS } from '@/games/pattern-pulse/config'
import { generateTrials, correctIndex } from '@/games/switch-sprint/logic'
import { SWITCH_SPRINT_LEVELS } from '@/games/switch-sprint/config'
import type { GameResult } from '@/types'

describe('modifiers framework', () => {
  it('unlock thresholds are progressive and parsing filters locked/unsupported ids', () => {
    const save = createEmptySave()
    expect(MODIFIER_IDS.every((m) => !isModifierUnlocked(save, m))).toBe(true)
    let s = save
    const res = (g: 'focus-finder' | 'switch-sprint', level: number): GameResult => ({
      gameId: g,
      mode: { kind: 'level', level },
      seed: 1,
      score: 100,
      correct: 10,
      incorrect: 0,
      accuracy: 1,
      timeMs: 1000,
      completed: true,
      maxCombo: 1,
      targetScore: 100,
    })
    for (let l = 1; l <= 4; l++) s = recordResult(s, res('focus-finder', l)).save
    expect(isModifierUnlocked(s, 'fog')).toBe(true)
    expect(isModifierUnlocked(s, 'reverse')).toBe(false)
    expect(parseModifiers('fog,reverse,mirror,nonsense,fog', 'focus-finder', s)).toEqual(['fog'])
    expect(supportsModifier('pattern-pulse', 'mirror')).toBe(false)
    expect(parseModifiers('mirror', 'pattern-pulse', s)).toEqual([])
    expect(modifierBonus(MODIFIER_IDS)).toBeLessThanOrEqual(0.3)
    for (const m of MODIFIER_IDS) for (const g of Object.keys(MODIFIERS[m].rules)) expect(MODIFIERS[m].rules[g as 'focus-finder']!.length).toBeGreaterThan(20)
  })
})

describe('Focus Finder mechanics', () => {
  it('odd-one-out rounds: majority is the shown symbol, targets are the few that differ', () => {
    for (const cfg of FOCUS_FINDER_LEVELS) {
      const r = ffRound(cfg, createRng(cfg.level), { oddOneOut: true })
      expect(r.mode).toBe('odd-one-out')
      const base = symKey(r.displayTargets[0])
      const odd = r.cells.filter((c) => symKey(c.sym) !== base)
      expect(odd.length).toBe(r.targetCount)
      expect(odd.every((c) => c.isTarget)).toBe(true)
      expect(r.cells.filter((c) => c.isTarget).length).toBe(r.targetCount)
      expect(r.targetCount).toBeGreaterThanOrEqual(2)
    }
  })
  it('mirror rounds: banner shows the mirror image, real targets are the mirrored variant, decoys present', () => {
    for (const cfg of FOCUS_FINDER_LEVELS) {
      const r = ffRound(cfg, createRng(cfg.level + 100), { mirror: true })
      expect(r.mirrored).toBe(true)
      r.targets.forEach((t, i) => expect(MIRROR[t.variant]).toBe(r.displayTargets[i].variant))
      const decoys = r.cells.filter((c) => !c.isTarget && r.displayTargets.some((d) => symKey(d) === symKey(c.sym)))
      expect(decoys.length).toBeGreaterThan(0)
      expect(r.cells.filter((c) => c.isTarget).length).toBe(r.targetCount)
    }
  })
  it('rule-shift rounds split targets into two phases with distinct symbols', () => {
    const cfg = FOCUS_FINDER_LEVELS[3]
    const r = ffRound(cfg, createRng(9), { targetShift: true })
    expect(r.mode).toBe('shift')
    const a = r.cells.filter((c) => c.isTarget && c.phase === 0).length
    const b = r.cells.filter((c) => c.isTarget && c.phase === 1).length
    expect(a).toBe(r.shiftAfter)
    expect(a + b).toBe(r.targetCount)
    expect(r.targets.length).toBe(2)
    expect(r.targets[0].variant).not.toBe(r.targets[1].variant)
  })
  it('consecutive rounds never reuse the previous target symbol', () => {
    for (const cfg of FOCUS_FINDER_LEVELS) {
      for (let seed = 0; seed < 10; seed++) {
        const rounds = ffRounds(cfg, createRng(seed))
        for (let i = 1; i < rounds.length; i++) {
          const prev = new Set(rounds[i - 1].targets.map((t) => t.variant))
          expect(rounds[i].targets.some((t) => prev.has(t.variant))).toBe(false)
        }
      }
    }
  })
})

describe('Memory Matrix mechanics', () => {
  it('pattern rounds use distinct tiles, mirror flips columns, consecutive rounds differ', () => {
    const cfg = MEMORY_MATRIX_LEVELS[2]
    const p = mmRound(cfg, 5, createRng(1), { pattern: true })
    expect(p.kind).toBe('pattern')
    expect(new Set(p.sequence).size).toBe(p.sequence.length)
    expect(p.expected).toEqual(p.sequence)
    const m = mmRound(cfg, 4, createRng(2), { mirror: true })
    expect(m.expected).toEqual(m.sequence.map((i) => mirrorIndex(i, cfg.gridSize)))
    expect(mirrorIndex(0, 4)).toBe(3)
    expect(mirrorIndex(5, 4)).toBe(6)
    const rr = mmRound(cfg, 4, createRng(3), { reverse: true })
    expect(rr.expected).toEqual(rr.sequence.slice().reverse())
    const first = mmRound(cfg, 4, createRng(4))
    const second = mmRound(cfg, 4, createRng(4), { avoid: first.sequence })
    expect(second.sequence).not.toEqual(first.sequence)
    for (const c of MEMORY_MATRIX_LEVELS) for (const r of mmRounds(c, createRng(7))) expect(r.length).toBeGreaterThan(0)
  })
})

describe('Pattern Pulse validator', () => {
  it('recognises simple rules and flags ambiguous distractors', () => {
    expect(fitsAnyNumberRule([2, 4, 6, 8, 10])).toBe(true)
    expect(fitsAnyNumberRule([3, 6, 12, 24, 48])).toBe(true)
    expect(fitsAnyNumberRule([1, 2, 4, 7, 11])).toBe(true) // second order
    expect(fitsAnyNumberRule([2, 3, 5, 8, 13])).toBe(true) // fibonacci
    expect(fitsAnyNumberRule([1, 10, 2, 20, 3, 30, 4])).toBe(true) // interleaved
    expect(fitsAnyNumberRule([1, 4, 9, 16, 25])).toBe(true) // squares
    expect(fitsAnyNumberRule([2, 4, 6, 8, 11])).toBe(false)
    expect(fitsAnyNumberRule([5, 1, 9, 2, 7])).toBe(false)
    const N = (value: number) => ({ kind: 'number' as const, value })
    const seq = [N(2), N(4), N(6), N(8), null]
    expect(isAmbiguousDistractor(seq, N(10))).toBe(true) // the real answer also "fits" — which is why only distractors are tested
    expect(isAmbiguousDistractor(seq, N(11))).toBe(false)
    // 1,2,4,8,? : 16 is geometric; 15 would be ambiguous? differences 1,2,4,7 no; 11 → second-order (1,2,4,7,11)! so 11 must be rejected
    const seq2 = [N(1), N(2), N(4), N(8), null]
    expect(isAmbiguousDistractor(seq2, N(11))).toBe(false) // 1,2,4,8,11 diffs 1,2,4,3 → not a rule
    const seq3 = [N(1), N(2), N(4), N(7), null]
    expect(isAmbiguousDistractor(seq3, N(11))).toBe(true)
    expect(isAmbiguousDistractor(seq3, N(12))).toBe(false)
  })
  it('generated puzzles are unambiguous and no two consecutive puzzles are identical (all levels × 40 seeds)', () => {
    for (const cfg of PATTERN_PULSE_LEVELS) {
      for (let seed = 0; seed < 40; seed++) {
        const ps = generatePuzzles(cfg, createRng(seed))
        for (let i = 0; i < ps.length; i++) {
          expect(validatePuzzle(ps[i])).toBe(true)
          if (i > 0) expect(puzzleKey(ps[i])).not.toBe(puzzleKey(ps[i - 1]))
        }
      }
    }
  })
})

describe('Switch Sprint mechanics', () => {
  it('mirror flips the answer, double signal decoys differ in both features, reverse uses only opposite rules', () => {
    for (const cfg of SWITCH_SPRINT_LEVELS) {
      const plain = generateTrials(cfg, createRng(3))
      const mirrored = generateTrials(cfg, createRng(3), { mirror: true })
      plain.forEach((t, i) => expect(mirrored[i].answer).toBe(3 - t.answer))
      const dbl = generateTrials(cfg, createRng(4), { doubleSignal: true })
      for (const t of dbl) {
        expect(t.decoy).toBeDefined()
        expect(t.decoy!.color).not.toBe(t.stim.color)
        expect(t.decoy!.shape).not.toBe(t.stim.shape)
        expect(t.answer).toBe(correctIndex(t.rule, t.stim, t.buttons))
      }
      const rev = generateTrials({ ...cfg, rules: ['opposite-color', 'opposite-shape'] }, createRng(5))
      expect(rev.every((t) => t.rule.startsWith('opposite'))).toBe(true)
      const shift = generateTrials({ ...cfg, switchEvery: [1, 2], cue: 'brief' }, createRng(6))
      const switches = shift.filter((t) => t.switched).length
      expect(switches).toBeGreaterThanOrEqual(Math.floor(cfg.trials / 3))
    }
  })
})
