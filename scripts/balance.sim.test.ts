import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { createRng } from '@/lib/random'
import { FOCUS_FINDER_LEVELS } from '@/games/focus-finder/config'
import { generateRounds as ffRounds, correctPoints, roundBonus } from '@/games/focus-finder/logic'
import { MEMORY_MATRIX_LEVELS } from '@/games/memory-matrix/config'
import { roundPoints, partialPoints } from '@/games/memory-matrix/logic'
import { PATTERN_PULSE_LEVELS } from '@/games/pattern-pulse/config'
import { answerPoints } from '@/games/pattern-pulse/logic'
import { SWITCH_SPRINT_LEVELS } from '@/games/switch-sprint/config'
import { generateTrials, responsePoints } from '@/games/switch-sprint/logic'

const stars = (s: number, t: number) => (s >= 0.9 * t ? 3 : s >= 0.6 * t ? 2 : 1)
const row = (g: string, l: number, s: number, t: number) => `${g} L${String(l).padStart(2)}  score ${String(Math.round(s)).padStart(5)}  target ${String(t).padStart(5)}  ratio ${(s / t).toFixed(2)}  ${'★'.repeat(stars(s, t))}`

it('prints balance table', () => {
  const out: string[] = []
  // Focus Finder: avg human. seconds per target = base + per-cell scan; errors 5%
  for (const cfg of FOCUS_FINDER_LEVELS) {
    let total = 0
    for (let seed = 0; seed < 20; seed++) {
      const rng = createRng(seed)
      let combo = 0, score = 0
      for (const r of ffRounds(cfg, createRng(seed))) {
        const cells = cfg.cols * cfg.rows
        let perTarget = 0.55 + cells * 0.022 * (cfg.conjunction ? 1.5 : 1) * (cfg.dualTarget ? 1.25 : 1) * (['letters', 'tees'].includes(cfg.family) ? 1.3 : cfg.family === 'arrows' ? 1.15 : 1)
        let t = 1.0, found = 0
        while (found < r.targetCount && t + perTarget <= cfg.roundTime) {
          t += perTarget
          if (rng.chance(0.05)) { score = Math.max(0, score - 50); combo = 0; t += 0.4 }
          score += correctPoints(combo); combo++; found++
        }
        if (found >= r.targetCount) score += roundBonus(1 - t / cfg.roundTime); else combo = 0
      }
      total += score
    }
    out.push(row('FF', cfg.level, total / 20, cfg.targetScore))
  }
  // Memory Matrix: p(success) by length & reverse; input 0.75s/tile
  for (const cfg of MEMORY_MATRIX_LEVELS) {
    let total = 0
    for (let seed = 0; seed < 200; seed++) {
      const rng = createRng(seed)
      let score = 0, lives = cfg.lives, len = cfg.startLength
      for (let r = 0; r < cfg.rounds && lives > 0; r++) {
        const p = Math.max(0.05, 1 - Math.max(0, len - 4) * 0.11 - (cfg.reverse ? 0.12 : 0) - (cfg.noise ? 0.05 : 0) - (cfg.showMs < 400 ? 0.05 : 0))
        if (rng.chance(p)) { score += roundPoints(len, len * 750); len++ } else { score += partialPoints(Math.floor(len * 0.6)); lives-- }
      }
      total += score
    }
    out.push(row('MM', cfg.level, total / 200, cfg.targetScore))
  }
  // Pattern Pulse: accuracy 85% (90% early), 5s per puzzle
  for (const cfg of PATTERN_PULSE_LEVELS) {
    let total = 0
    for (let seed = 0; seed < 200; seed++) {
      const rng = createRng(seed)
      let score = 0, combo = 0
      const acc = cfg.level <= 3 ? 0.92 : 0.85
      for (let q = 0; q < cfg.questions; q++) {
        if (rng.chance(acc)) { score += answerPoints(combo, cfg.timePerQuestion ? 1 - 5 / cfg.timePerQuestion : null); combo++ } else { score = Math.max(0, score - 25); combo = 0 }
      }
      total += score
    }
    out.push(row('PP', cfg.level, total / 200, cfg.targetScore))
  }
  // Switch Sprint: reaction 0.9s (+0.3 after switch), error 6% (+8% on switch)
  for (const cfg of SWITCH_SPRINT_LEVELS) {
    let total = 0
    for (let seed = 0; seed < 100; seed++) {
      const rng = createRng(seed)
      let score = 0, combo = 0
      for (const t of generateTrials(cfg, createRng(seed))) {
        const allow = cfg.responseTime + (t.switched ? 0.4 : 0)
        const rt = 0.85 + (t.switched ? 0.3 : 0) + (cfg.shuffle === 'every-trial' ? 0.2 : 0) + (cfg.cue === 'brief' ? 0.1 : 0)
        const err = 0.05 + (t.switched ? 0.08 : 0) + (cfg.cue === 'brief' ? 0.04 : 0)
        if (rt > allow) { score = Math.max(0, score - 25); combo = 0; continue }
        if (rng.chance(err)) { score = Math.max(0, score - 50); combo = 0; continue }
        score += responsePoints(combo, 1 - rt / allow); combo++
      }
      total += score
    }
    out.push(row('SS', cfg.level, total / 100, cfg.targetScore))
  }
  writeFileSync('/tmp/balance.txt', out.join('\n'))
})
