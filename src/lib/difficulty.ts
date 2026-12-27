import type { GameId } from '@/types'

/**
 * Central adaptive-difficulty engine.
 *
 * Model: every game keeps an independent profile with a small integer `tune`
 * (−MAX…+MAX). Each tune step applies exactly ONE parameter change on top of the
 * fixed level config (see each game's `tune*` ladder in its config.ts), so level
 * progression and unlocks are untouched and no two knobs move at once.
 *
 * Decisions use a rolling window of recent completed sessions and are gated by:
 *  - minimum sessions and minimum answers (no snap judgements),
 *  - a cooldown between adjustments (no spikes),
 *  - accuracy bands (85% / 65% / 60%) — correctness and consistency first,
 *  - response time only as a *brake* on increases, measured as a median and only
 *    relative to the player's own history on this device (never across devices).
 */

export interface AdaptiveThresholds {
  /** Sessions kept in the rolling window. */
  windowSize: number
  /** Sessions required before any adjustment. */
  minSessions: number
  /** Total answered trials required across the window. */
  minAnswers: number
  /** Sessions that must pass between two adjustments. */
  cooldownSessions: number
  /** ≥ this rolling accuracy is a candidate for an increase. */
  increaseAccuracy: number
  /** No single session in the window may fall below this for an increase (consistency). */
  increaseFloor: number
  /** Band in which difficulty is held. */
  holdLow: number
  holdHigh: number
  /** < this accuracy counts as a struggling session. */
  decreaseAccuracy: number
  /** Struggling sessions required (within the last `decreaseLookback`) to decrease. */
  decreaseCount: number
  decreaseLookback: number
  /** Median response time may not exceed the player's own baseline by this factor for an increase. */
  slowdownBrake: number
  /** Tune bounds. */
  maxTune: number
}

export const DEFAULT_THRESHOLDS: AdaptiveThresholds = {
  windowSize: 6,
  minSessions: 3,
  minAnswers: 12,
  cooldownSessions: 2,
  increaseAccuracy: 0.85,
  increaseFloor: 0.75,
  holdLow: 0.65,
  holdHigh: 0.85,
  decreaseAccuracy: 0.6,
  decreaseCount: 2,
  decreaseLookback: 3,
  slowdownBrake: 1.35,
  maxTune: 4,
}

/** One finished session, as the engine sees it. */
export interface SessionSample {
  at: string
  level: number
  accuracy: number
  correct: number
  incorrect: number
  completed: boolean
  timeMs: number
  /** Median per-response time in ms, where the game can measure one. */
  medianResponseMs: number | null
  /** Game-specific extras (missedTargets, switchAccuracy, …). */
  extras: Record<string, number>
}

export interface DifficultyProfile {
  gameId: GameId
  tune: number
  window: SessionSample[]
  /** Sessions recorded since the last adjustment (for cooldown). */
  sinceAdjust: number
  totalSessions: number
  /** Player's own typical median response time (ms), updated slowly. Device-local. */
  baselineMedianMs: number | null
  lastChange: { delta: number; reason: string; at: string } | null
}

export function emptyProfile(gameId: GameId): DifficultyProfile {
  return { gameId, tune: 0, window: [], sinceAdjust: 0, totalSessions: 0, baselineMedianMs: null, lastChange: null }
}

export function median(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

export interface Decision {
  delta: -1 | 0 | 1
  reason: string
  /** Rolling window accuracy (answer-weighted). */
  accuracy: number
  sessions: number
  answers: number
}

/** Pure rule evaluation. Does not mutate. */
export function evaluate(profile: DifficultyProfile, t: AdaptiveThresholds = DEFAULT_THRESHOLDS): Decision {
  const w = profile.window
  const answers = w.reduce((a, s) => a + s.correct + s.incorrect, 0)
  const correct = w.reduce((a, s) => a + s.correct, 0)
  const accuracy = answers ? correct / answers : 0
  const base = { accuracy, sessions: w.length, answers }

  if (w.length < t.minSessions || answers < t.minAnswers) return { delta: 0, reason: 'Not enough recent play to judge yet', ...base }
  if (profile.sinceAdjust < t.cooldownSessions) return { delta: 0, reason: 'Settling in after the last change', ...base }

  // Decrease: repeated struggling sessions (accuracy or failure), regardless of speed.
  const recent = w.slice(-t.decreaseLookback)
  const struggling = recent.filter((s) => !s.completed || s.accuracy < t.decreaseAccuracy).length
  if (struggling >= t.decreaseCount) {
    if (profile.tune <= -t.maxTune) return { delta: 0, reason: 'Already at the gentlest setting', ...base }
    return {
      delta: -1,
      reason: `${struggling} of your last ${recent.length} runs were under ${Math.round(t.decreaseAccuracy * 100)}% — easing one notch`,
      ...base,
    }
  }

  // Increase: high rolling accuracy, every session completed and consistent, not slowing down.
  const consistent = w.every((s) => s.completed && s.accuracy >= t.increaseFloor)
  if (accuracy >= t.increaseAccuracy && consistent) {
    if (profile.tune >= t.maxTune) return { delta: 0, reason: 'Already at the sharpest setting for this level', ...base }
    // Brake on the player's *recent* pace (last 3 sessions) vs their own slowly-moving baseline.
    const med = median(
      w
        .slice(-3)
        .map((s) => s.medianResponseMs)
        .filter((x): x is number => x !== null),
    )
    if (med !== null && profile.baselineMedianMs !== null && med > profile.baselineMedianMs * t.slowdownBrake) {
      return { delta: 0, reason: 'Accurate but slower than your usual pace — holding steady', ...base }
    }
    return { delta: 1, reason: `${Math.round(accuracy * 100)}% over ${w.length} consistent runs — turning it up one notch`, ...base }
  }

  if (accuracy >= t.holdLow && accuracy <= t.holdHigh) return { delta: 0, reason: 'In the sweet spot — holding difficulty', ...base }
  if (accuracy > t.holdHigh) return { delta: 0, reason: 'Strong overall, but not yet consistent across every run', ...base }
  return { delta: 0, reason: 'A little rough lately — one more run decides', ...base }
}

/** Record a session and apply any adjustment. Returns the new profile and the decision taken. */
export function recordSession(
  profile: DifficultyProfile,
  sample: SessionSample,
  t: AdaptiveThresholds = DEFAULT_THRESHOLDS,
): { profile: DifficultyProfile; decision: Decision } {
  const window = [...profile.window, sample].slice(-t.windowSize)
  // Baseline median RT: slow exponential update of the player's own pace, only from completed sessions.
  let baseline = profile.baselineMedianMs
  if (sample.completed && sample.medianResponseMs !== null) {
    baseline = baseline === null ? sample.medianResponseMs : baseline * 0.8 + sample.medianResponseMs * 0.2
  }
  const interim: DifficultyProfile = {
    ...profile,
    window,
    sinceAdjust: profile.sinceAdjust + 1,
    totalSessions: profile.totalSessions + 1,
    baselineMedianMs: baseline,
  }
  const decision = evaluate(interim, t)
  if (decision.delta === 0) return { profile: interim, decision }
  const tune = Math.max(-t.maxTune, Math.min(t.maxTune, interim.tune + decision.delta))
  return {
    profile: { ...interim, tune, sinceAdjust: 0, lastChange: { delta: decision.delta, reason: decision.reason, at: sample.at } },
    decision,
  }
}

/** A tuning ladder: ordered single-parameter modifiers for harder (+) and easier (−) steps. */
export interface LadderStep<C> {
  /** Short label for the UI, e.g. "Bigger grid". */
  label: string
  apply: (cfg: C) => C
}

export interface Ladder<C> {
  harder: LadderStep<C>[]
  easier: LadderStep<C>[]
}

/** Apply |tune| steps from the ladder, one parameter per step, in order. */
export function applyLadder<C>(cfg: C, tune: number, ladder: Ladder<C>): { config: C; applied: string[] } {
  const steps = tune > 0 ? ladder.harder : ladder.easier
  const n = Math.min(Math.abs(tune), steps.length)
  let out = cfg
  const applied: string[] = []
  for (let i = 0; i < n; i++) {
    out = steps[i].apply(out)
    applied.push(steps[i].label)
  }
  return { config: out, applied }
}

export function describeTune(tune: number): string {
  if (tune === 0) return 'Standard'
  return tune > 0 ? `Tuned up +${tune}` : `Eased ${tune}`
}
