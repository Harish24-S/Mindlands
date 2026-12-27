import { describe, expect, it } from 'vitest'
import { DEFAULT_THRESHOLDS, applyLadder, emptyProfile, evaluate, median, recordSession, type SessionSample } from '@/lib/difficulty'
import { GAMES } from '@/games/registry'
import { createEmptySave, sanitizeSave, SCHEMA_VERSION } from '@/lib/storage'
import { recordResult } from '@/lib/progression'
import { generatePuzzles, validatePuzzle } from '@/games/pattern-pulse/logic'
import { PATTERN_PULSE_LEVELS } from '@/games/pattern-pulse/config'
import { generateTrials } from '@/games/switch-sprint/logic'
import { SWITCH_SPRINT_LEVELS } from '@/games/switch-sprint/config'
import { generateRounds } from '@/games/focus-finder/logic'
import { FOCUS_FINDER_LEVELS } from '@/games/focus-finder/config'
import { createRng } from '@/lib/random'
import type { GameResult } from '@/types'

const sample = (p: Partial<SessionSample> = {}): SessionSample => ({
  at: '2026-12-27T10:00:00.000Z',
  level: 1,
  accuracy: 1,
  correct: 10,
  incorrect: 0,
  completed: true,
  timeMs: 20000,
  medianResponseMs: 800,
  extras: {},
  ...p,
})

function run(samples: SessionSample[]) {
  let p = emptyProfile('focus-finder')
  const decisions = []
  for (const s of samples) {
    const r = recordSession(p, s)
    p = r.profile
    decisions.push(r.decision)
  }
  return { p, decisions }
}

describe('adaptive engine rules', () => {
  it('median handles odd/even/empty', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(median([])).toBeNull()
  })
  it('does nothing before enough sessions and answers', () => {
    const { p, decisions } = run([sample(), sample()])
    expect(p.tune).toBe(0)
    expect(decisions.every((d) => d.delta === 0)).toBe(true)
    const few = run([sample({ correct: 2 }), sample({ correct: 2 }), sample({ correct: 2 })])
    expect(few.p.tune).toBe(0) // only 6 answers < minAnswers
  })
  it('increases one notch after consistent ≥85% runs, then waits out the cooldown', () => {
    const { p, decisions } = run([
      sample({ accuracy: 0.9, correct: 9, incorrect: 1 }),
      sample({ accuracy: 0.9, correct: 9, incorrect: 1 }),
      sample({ accuracy: 0.9, correct: 9, incorrect: 1 }),
    ])
    expect(decisions[2].delta).toBe(1)
    expect(p.tune).toBe(1)
    expect(p.lastChange?.delta).toBe(1)
    // next session: cooldown → hold even if perfect
    const r = recordSession(p, sample())
    expect(r.decision.delta).toBe(0)
    expect(r.profile.tune).toBe(1)
  })
  it('holds between 65% and 85%', () => {
    const mid = sample({ accuracy: 0.75, correct: 15, incorrect: 5 })
    const { p } = run([mid, mid, mid, mid])
    expect(p.tune).toBe(0)
  })
  it('decreases after repeated sub-60% (or failed) runs, regardless of speed', () => {
    const bad = sample({ accuracy: 0.5, correct: 5, incorrect: 5, medianResponseMs: 100 })
    const { p, decisions } = run([sample(), bad, bad])
    expect(decisions[2].delta).toBe(-1)
    expect(p.tune).toBe(-1)
    const fails = run([
      sample(),
      sample({ completed: false, accuracy: 0.9, correct: 9, incorrect: 1 }),
      sample({ completed: false, accuracy: 0.9, correct: 9, incorrect: 1 }),
    ])
    expect(fails.p.tune).toBe(-1)
  })
  it('speed never raises difficulty on its own, but slowing down brakes an increase', () => {
    // fast but mediocre accuracy → no increase
    const fastMid = sample({ accuracy: 0.7, correct: 7, incorrect: 3, medianResponseMs: 150 })
    expect(run([fastMid, fastMid, fastMid]).p.tune).toBe(0)
    // accurate but much slower than own baseline → hold
    let p = emptyProfile('focus-finder')
    for (let i = 0; i < 4; i++) p = recordSession(p, sample({ accuracy: 0.8, correct: 8, incorrect: 2, medianResponseMs: 500 })).profile
    expect(p.tune).toBe(0)
    const slow = sample({ accuracy: 1, correct: 10, incorrect: 0, medianResponseMs: 2500 })
    const r = recordSession(recordSession(p, slow).profile, slow)
    expect(r.decision.delta).toBe(0)
    expect(r.decision.reason).toMatch(/slower/)
  })
  it('respects tune bounds and keeps the window bounded', () => {
    let p = emptyProfile('focus-finder')
    for (let i = 0; i < 40; i++) p = recordSession(p, sample()).profile
    expect(p.tune).toBe(DEFAULT_THRESHOLDS.maxTune)
    expect(p.window.length).toBeLessThanOrEqual(DEFAULT_THRESHOLDS.windowSize)
    for (let i = 0; i < 40; i++) p = recordSession(p, sample({ accuracy: 0.3, correct: 3, incorrect: 7 })).profile
    expect(p.tune).toBe(-DEFAULT_THRESHOLDS.maxTune)
  })
  it('never spikes: consecutive tune values differ by at most 1', () => {
    let p = emptyProfile('focus-finder')
    let prev = 0
    const rng = createRng(5)
    for (let i = 0; i < 60; i++) {
      const acc = rng.next()
      p = recordSession(p, sample({ accuracy: acc, correct: Math.round(acc * 10), incorrect: 10 - Math.round(acc * 10), completed: acc > 0.2 })).profile
      expect(Math.abs(p.tune - prev)).toBeLessThanOrEqual(1)
      prev = p.tune
    }
  })
  it('evaluate is pure', () => {
    const p = emptyProfile('memory-matrix')
    const before = JSON.stringify(p)
    evaluate(p)
    expect(JSON.stringify(p)).toBe(before)
  })
})

describe('tuning ladders', () => {
  it('each step changes the config, and tuned configs stay valid for every game', () => {
    for (const game of Object.values(GAMES)) {
      for (const lvl of game.levels) {
        for (let t = -DEFAULT_THRESHOLDS.maxTune; t <= DEFAULT_THRESHOLDS.maxTune; t++) {
          const { config, applied } = applyLadder(lvl, t, game.ladder)
          expect(applied.length).toBe(Math.min(Math.abs(t), 4))
          expect(config.level).toBe(lvl.level)
          expect(config.targetScore).toBeGreaterThan(0)
        }
      }
    }
  })
  it('Pattern Pulse tuned puzzles still have exactly one valid answer (3 and 5 options)', () => {
    for (const lvl of PATTERN_PULSE_LEVELS) {
      for (const t of [-4, -2, 2, 4]) {
        const cfg = applyLadder(lvl, t, GAMES['pattern-pulse'].ladder).config
        for (let seed = 0; seed < 15; seed++)
          for (const p of generatePuzzles(cfg, createRng(seed))) {
            expect(validatePuzzle(p)).toBe(true)
            expect(p.options.length).toBe(cfg.options)
          }
      }
    }
  })
  it('Switch Sprint and Focus Finder tuned configs generate valid trials/rounds', () => {
    for (const lvl of SWITCH_SPRINT_LEVELS)
      for (const t of [-4, 4]) {
        const cfg = applyLadder(lvl, t, GAMES['switch-sprint'].ladder).config
        const trials = generateTrials(cfg, createRng(1))
        expect(trials.length).toBe(cfg.trials)
        expect(trials.every((x) => x.answer >= 0)).toBe(true)
        expect(cfg.switchEvery[0]).toBeLessThanOrEqual(cfg.switchEvery[1])
      }
    for (const lvl of FOCUS_FINDER_LEVELS)
      for (const t of [-4, 4]) {
        const cfg = applyLadder(lvl, t, GAMES['focus-finder'].ladder).config
        for (const r of generateRounds(cfg, createRng(2))) {
          expect(r.cells.length).toBe(cfg.cols * cfg.rows)
          expect(r.cells.filter((c) => c.isTarget).length).toBe(r.targetCount)
        }
      }
  })
})

describe('integration with saves', () => {
  const res = (p: Partial<GameResult>): GameResult => ({
    gameId: 'switch-sprint',
    mode: { kind: 'level', level: 1 },
    seed: 1,
    score: 2000,
    correct: 16,
    incorrect: 0,
    accuracy: 1,
    timeMs: 30000,
    completed: true,
    maxCombo: 16,
    targetScore: 2000,
    extras: { medianResponseMs: 900, switchCorrect: 4, switchTotal: 4, repeatCorrect: 12, repeatTotal: 12 },
    ...p,
  })
  it('level play feeds the engine and the profile survives a sanitize round-trip (refresh)', () => {
    let save = createEmptySave()
    for (let i = 0; i < 3; i++) save = recordResult(save, res({}), new Date(`2026-12-27T1${i}:00:00`)).save
    expect(save.difficulty['switch-sprint'].tune).toBe(1)
    expect(save.difficulty['switch-sprint'].window[0].extras.switchTotal).toBe(4)
    const reloaded = sanitizeSave(JSON.parse(JSON.stringify(save)))
    expect(reloaded.difficulty['switch-sprint'].tune).toBe(1)
    expect(reloaded.difficulty['switch-sprint'].window.length).toBe(3)
    expect(reloaded.difficulty['switch-sprint'].baselineMedianMs).toBeCloseTo(save.difficulty['switch-sprint'].baselineMedianMs!)
  })
  it('shared daily challenge, endless and warm-up do not adapt', () => {
    let save = createEmptySave()
    save = recordResult(save, res({ mode: { kind: 'daily', date: '2026-12-27' } })).save
    save = recordResult(save, res({ mode: { kind: 'endless' }, extras: { stagesCleared: 3 } })).save
    save = recordResult(save, res({ mode: { kind: 'level', level: 1, warmup: true } })).save
    expect(save.difficulty['switch-sprint'].window.length).toBe(0)
  })
  it('old saves without difficulty get fresh profiles', () => {
    const old = { ...createEmptySave(), version: 2 } as Record<string, unknown>
    delete old.difficulty
    const s = sanitizeSave(old)
    expect(s.version).toBe(SCHEMA_VERSION)
    expect(s.difficulty['focus-finder'].tune).toBe(0)
  })
})
