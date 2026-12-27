import { describe, expect, it } from 'vitest'
import { createRng } from '@/lib/random'
import { LEVELS_PER_GAME, calcLevelXp, calcStars, starScoreCutoffs } from '@/lib/scoring'
import { getFocusFinderLevel } from '@/games/focus-finder/config'
import { generateRounds as ffRounds, symKey } from '@/games/focus-finder/logic'
import { getMemoryMatrixLevel } from '@/games/memory-matrix/config'
import { generateRounds as mmRounds, generateRound as mmRound } from '@/games/memory-matrix/logic'
import { getSwitchSprintLevel } from '@/games/switch-sprint/config'
import { correctIndex, generateTrials } from '@/games/switch-sprint/logic'
import { getPatternPulseLevel } from '@/games/pattern-pulse/config'
import { generatePuzzles, validatePuzzle } from '@/games/pattern-pulse/logic'
import { getDailyChallenge } from '@/lib/dailyChallenge'
import { MODIFIER_IDS } from '@/lib/modifiers'
import { GAMES } from '@/games/registry'

/**
 * Pre-release sweep: every level of every game, many seeds, every modifier
 * combination the game supports. Checks structural validity — every round is
 * solvable, every answer index points at a real button, no two consecutive
 * puzzles repeat — so a config change can never ship an unplayable level.
 */

const SEEDS = Array.from({ length: 25 }, (_, i) => 1000 + i * 7919)
const LEVELS = Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1)

describe('all levels generate valid content', () => {
  it('Focus Finder: every round has the advertised targets and only those cells match', () => {
    for (const level of LEVELS) {
      const cfg = getFocusFinderLevel(level)
      expect(cfg.rounds).toBeGreaterThan(0)
      expect(cfg.roundTime).toBeGreaterThan(5)
      for (const seed of SEEDS) {
        for (const opts of [{}, { oddOneOut: true }, { mirror: true }, { targetShift: true }]) {
          const rounds = ffRounds(cfg, createRng(seed), opts)
          expect(rounds).toHaveLength(cfg.rounds)
          for (const r of rounds) {
            expect(r.cells).toHaveLength(cfg.cols * cfg.rows)
            const tapped = r.cells.filter((c) => c.isTarget).length
            expect(tapped).toBe(r.targetCount)
            expect(tapped).toBeGreaterThanOrEqual(1)
            if (r.mode === 'find') {
              const keys = new Set(r.targets.map(symKey))
              for (const c of r.cells) expect(c.isTarget).toBe(keys.has(symKey(c.sym)))
              expect(tapped).toBeGreaterThanOrEqual(cfg.targets[0])
            }
            if (r.mode === 'shift') {
              expect(r.shiftAfter).toBeGreaterThan(0)
              expect(r.shiftAfter).toBeLessThan(r.targetCount)
              expect(r.cells.filter((c) => c.isTarget && c.phase === 0)).toHaveLength(r.shiftAfter)
            }
            if (r.mirrored) expect(r.displayTargets[0].variant).not.toBe(r.targets[0].variant)
          }
        }
      }
    }
  })

  it('Memory Matrix: sequences fit the grid, respect repeat rules and never repeat back to back', () => {
    for (const level of LEVELS) {
      const cfg = getMemoryMatrixLevel(level)
      const cells = cfg.gridSize * cfg.gridSize
      expect(cfg.startLength + cfg.rounds - 1).toBeLessThanOrEqual(cells)
      for (const seed of SEEDS) {
        const rounds = mmRounds(cfg, createRng(seed))
        expect(rounds).toHaveLength(cfg.rounds)
        for (let i = 0; i < rounds.length; i++) {
          const r = rounds[i]
          expect(r.sequence).toHaveLength(r.length)
          expect(r.expected).toHaveLength(r.length)
          for (const idx of r.sequence) expect(idx >= 0 && idx < cells).toBe(true)
          if (!cfg.allowRepeat || r.kind === 'pattern') expect(new Set(r.sequence).size).toBe(r.length)
          if (r.reverse) expect(r.expected).toEqual([...r.sequence].reverse())
          if (i > 0) expect(r.sequence.join()).not.toBe(rounds[i - 1].sequence.join())
        }
        // modifier variants at the hardest length
        const len = cfg.startLength + cfg.rounds - 1
        for (const opts of [{ reverse: true }, { mirror: true }, { pattern: true }, { reverse: true, mirror: true }]) {
          const r = mmRound(cfg, len, createRng(seed + 1), opts)
          expect(r.expected).toHaveLength(len)
          for (const idx of r.expected) expect(idx >= 0 && idx < cells).toBe(true)
        }
      }
    }
  })

  it('Switch Sprint: every trial has one correct button, honours the rule set and the switch cadence', () => {
    for (const level of LEVELS) {
      const cfg = getSwitchSprintLevel(level)
      expect(cfg.rules.length).toBeGreaterThan(0)
      for (const seed of SEEDS) {
        for (const opts of [{}, { mirror: true }, { doubleSignal: true }]) {
          const trials = generateTrials(cfg, createRng(seed), opts)
          expect(trials).toHaveLength(cfg.trials)
          let run = 0
          for (const t of trials) {
            expect(cfg.rules).toContain(t.rule)
            expect(t.buttons).toHaveLength(4)
            expect(new Set(t.buttons.map((b) => b.color)).size).toBe(4)
            expect(new Set(t.buttons.map((b) => b.shape)).size).toBe(4)
            const base = correctIndex(t.rule, t.stim, t.buttons)
            expect(base).toBeGreaterThanOrEqual(0)
            expect(t.answer).toBe(opts.mirror ? 3 - base : base)
            if (opts.doubleSignal) {
              expect(t.decoy).toBeDefined()
              expect(t.decoy!.color).not.toBe(t.stim.color)
              expect(t.decoy!.shape).not.toBe(t.stim.shape)
            }
            run = t.switched ? 1 : run + 1
            if (cfg.rules.length > 1) expect(run).toBeLessThanOrEqual(cfg.switchEvery[1])
          }
        }
      }
    }
  })

  it('Pattern Pulse: every puzzle validates, has exactly one correct option and no consecutive repeats', () => {
    for (const level of LEVELS) {
      const cfg = getPatternPulseLevel(level)
      for (const seed of SEEDS) {
        const puzzles = generatePuzzles(cfg, createRng(seed))
        expect(puzzles).toHaveLength(cfg.questions)
        for (let i = 0; i < puzzles.length; i++) {
          expect(validatePuzzle(puzzles[i]), `${level}/${seed}/${i}`).toBe(true)
          if (i > 0) expect(JSON.stringify(puzzles[i].sequence)).not.toBe(JSON.stringify(puzzles[i - 1].sequence))
        }
      }
    }
  })
})

describe('scoring is consistent with configs', () => {
  it('every level has star cutoffs ordered and XP grows with stars', () => {
    for (const g of Object.values(GAMES)) {
      for (const level of LEVELS) {
        const cfg = g.getLevel(level)
        expect(cfg.targetScore).toBeGreaterThan(0)
        const c = starScoreCutoffs(cfg.targetScore)
        expect(c.two).toBeLessThan(c.three)
        expect(calcStars({ completed: false, score: cfg.targetScore * 2, targetScore: cfg.targetScore })).toBe(0)
        expect(calcStars({ completed: true, score: 1, targetScore: cfg.targetScore })).toBe(1)
        expect(calcStars({ completed: true, score: cfg.targetScore, targetScore: cfg.targetScore })).toBe(3)
        const x1 = calcLevelXp({ level, stars: 1, accuracy: 0.7, previousStars: 0, previousCompletions: 0 }).total
        const x3 = calcLevelXp({ level, stars: 3, accuracy: 1, previousStars: 0, previousCompletions: 0 }).total
        expect(x3).toBeGreaterThan(x1)
        // replay with no improvement is small and fixed
        const replay = calcLevelXp({ level, stars: 3, accuracy: 1, previousStars: 3, previousCompletions: 1 }).total
        expect(replay).toBeLessThan(x1)
      }
    }
  })
})

describe('daily challenge', () => {
  it('is deterministic for a date and differs between dates', () => {
    const a = getDailyChallenge('2026-12-27')
    const b = getDailyChallenge('2026-12-27')
    const c = getDailyChallenge('2026-12-28')
    expect(a).toEqual(b)
    expect(a.seed).not.toBe(c.seed)
    expect(a.level).toBeGreaterThanOrEqual(1)
    expect(a.level).toBeLessThanOrEqual(LEVELS_PER_GAME)
  })
})

describe('modifiers list', () => {
  it('has five unique ids', () => {
    expect(new Set(MODIFIER_IDS).size).toBe(5)
  })
})
