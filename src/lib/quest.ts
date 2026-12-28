import type { GameId, QuestRecord, QuestStep, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { estimateLevelMs } from '@/games/levels'
import { gameProfile, type GameProfileStats } from './adaptive'
import { addDays, dayOf, daysBetween } from './dailyChallenge'
import { createRng, hashString } from './random'

export const QUEST_STEP_XP = 40
export const QUEST_BONUS_XP = 100
/** Length a quest aims for, including the short count-in and results screen around each step. */
export const QUEST_TARGET_MS = 5 * 60_000
export const STEP_OVERHEAD_MS = 17_000
export const QUEST_MIN_STEPS = 3
export const QUEST_MAX_STEPS = 5
/** A line-up (same games, same order, same levels) isn't offered again within this many days. */
export const QUEST_REPEAT_DAYS = 7

interface Option {
  gameId: GameId
  level: number
  reason: string
  /** ease = comfortable opener, main = the level that suits you now, stars = a cleared level with stars left. */
  role: 'ease' | 'main' | 'stars'
}

function mainReason(p: GameProfileStats): string {
  if (p.plays === 0) return 'A game you haven’t tried yet'
  if (p.recommended.reason === 'step-up') return 'Three clean runs, so this is one level up'
  if (p.recommended.reason === 'step-back') return 'One level down, to find your rhythm again'
  if ((p.daysSincePlayed ?? 0) >= 3) return `Last played ${p.daysSincePlayed} days ago`
  return 'The level that suits you now'
}

function optionsFor(save: SaveData, p: GameProfileStats): Option[] {
  const main = p.recommended.level
  const out: Option[] = [{ gameId: p.gameId, level: main, role: 'main', reason: mainReason(p) }]
  const cleared = Array.from({ length: main - 1 }, (_, i) => i + 1).filter((l) => (save.levels[`${p.gameId}:${l}`]?.completions ?? 0) > 0)
  const ease = cleared.at(-1)
  if (ease) out.push({ gameId: p.gameId, level: ease, role: 'ease', reason: 'A level you know, to warm up' })
  const stars = cleared.filter((l) => l !== ease && (save.levels[`${p.gameId}:${l}`]?.stars ?? 0) < 3).at(-1)
  if (stars) out.push({ gameId: p.gameId, level: stars, role: 'stars', reason: 'You’ve cleared this one, but there are stars left' })
  return out
}

const stepMs = (s: { gameId: GameId; level: number }) => estimateLevelMs(s.gameId, s.level) + STEP_OVERHEAD_MS
export const estimateQuestMs = (steps: { gameId: GameId; level: number }[]) => steps.reduce((a, s) => a + stepMs(s), 0)
/** Whole minutes, for "about 5 minutes". */
export const questMinutes = (q: QuestRecord) => Math.max(1, Math.round(estimateQuestMs(q.steps) / 60_000))

const lineup = (steps: { gameId: GameId; level: number }[]) => steps.map((s) => `${s.gameId}:${s.level}`).join('>')
const order = (steps: { gameId: GameId }[]) => steps.map((s) => s.gameId).join('>')

/**
 * Daily Quest: three to five short games, about five minutes, chosen from the player's own data.
 * The same date, profile and history always give the same quest. No network, no hidden scoring.
 *
 * Every sensible line-up is listed, then scored:
 *  - includes the game that has gone longest without a play, and favours games played less this week
 *  - opens with something familiar, saves a step up for later
 *  - lands close to five minutes of play
 *  - differs from yesterday, and never repeats a line-up from the past week
 */
export function buildQuest(save: SaveData, date: string): QuestRecord {
  const rng = createRng(hashString(`quest-v2-${date}-${save.profile.seed}`))
  const profiles = GAME_IDS.map((g) => gameProfile(save, g, date))
  const isNew = save.stats.totalPlays === 0
  const options = profiles.flatMap((p) => optionsFor(save, p))
  const weekAgo = addDays(date, -7)
  const recentPlays = Object.fromEntries(GAME_IDS.map((g) => [g, save.history.filter((h) => h.gameId === g && dayOf(h.at) >= weekAgo).length])) as Record<
    GameId,
    number
  >
  const least = profiles.slice().sort((a, b) => {
    if ((a.plays === 0) !== (b.plays === 0)) return a.plays === 0 ? -1 : 1
    return (b.daysSincePlayed ?? 0) - (a.daysSincePlayed ?? 0) || a.plays - b.plays
  })[0].gameId
  const past = Object.values(save.quests).filter((q) => q.date < date && daysBetween(q.date, date) <= QUEST_REPEAT_DAYS)
  const used = new Set(past.map((q) => lineup(q.steps)))
  const yesterday = save.quests[addDays(date, -1)]
  const plays = Object.fromEntries(profiles.map((p) => [p.gameId, p.plays])) as Record<GameId, number>

  let best: Option[] = []
  let bestScore = -Infinity
  const consider = (steps: Option[]) => {
    const games = new Set(steps.map((s) => s.gameId))
    if (games.size < 3) return
    let score = rng.next() * 1.5
    score -= Math.abs(estimateQuestMs(steps) - QUEST_TARGET_MS) / 25_000
    if (games.has(least)) score += 4
    score += games.size * 0.8
    for (const g of games) score += 1 / (1 + recentPlays[g])
    const first = steps[0]
    if (first.role === 'ease') score += 1.5
    else if (plays[first.gameId] > 0) score += 0.5
    if (used.has(lineup(steps))) score -= 20
    if (yesterday) {
      if (order(yesterday.steps) === order(steps)) score -= 20
      if (yesterday.steps[0].gameId === first.gameId) score -= 1.5
    }
    if (score > bestScore) {
      bestScore = score
      best = steps.slice()
    }
  }
  const extend = (steps: Option[]) => {
    if (steps.length >= QUEST_MIN_STEPS) consider(steps)
    if (steps.length === QUEST_MAX_STEPS) return
    // Stars left behind make a good last step, so nothing follows them; a familiar level only ever comes first.
    if (steps.at(-1)?.role === 'stars') return
    for (const o of options) {
      if (o.role === 'ease' && steps.length > 0) continue
      if (o.role === 'stars' && steps.length < QUEST_MIN_STEPS - 1) continue
      if (steps.at(-1)?.gameId === o.gameId) continue
      if (steps.some((s) => s.gameId === o.gameId && s.level === o.level)) continue
      extend([...steps, o])
    }
  }
  extend([])

  const steps: QuestStep[] = best.map((c, i) => ({
    gameId: c.gameId,
    level: c.level,
    seed: hashString(`${date}-${save.profile.seed}-${c.gameId}-${i}`),
    reason: isNew ? 'A gentle first level' : c.reason,
    score: null,
    stars: 0,
    completedAt: null,
  }))
  return { date, steps, completedAt: null, bonusAwarded: false }
}

/** Today's quest from the save, or null if none has been generated yet. */
export function getQuest(save: SaveData, date: string): QuestRecord | null {
  return save.quests[date] ?? null
}

export function questProgress(q: QuestRecord | null) {
  const done = q ? q.steps.filter((s) => s.completedAt).length : 0
  const next = q ? q.steps.findIndex((s) => !s.completedAt) : 0
  return { done, total: q?.steps.length ?? QUEST_MIN_STEPS, nextStep: next === -1 ? null : next + 1, complete: Boolean(q?.completedAt) }
}

export const questsCompleted = (save: SaveData) => Object.values(save.quests).filter((q) => q.completedAt).length

export function questStreak(save: SaveData, today: string): number {
  let n = 0
  let d = save.quests[today]?.completedAt ? today : addDays(today, -1)
  while (save.quests[d]?.completedAt) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export interface QuestSummary {
  score: number
  stars: number
  maxStars: number
  /** XP actually recorded for this quest's steps, replays included. */
  xp: number
  timeMs: number
  accuracy: number | null
  bests: number
}

/** What the player really earned in a quest, added up from the recorded plays. */
export function questSummary(save: SaveData, q: QuestRecord): QuestSummary {
  const entries = save.history.filter((h) => h.mode.kind === 'quest' && h.mode.date === q.date)
  const correct = entries.reduce((a, h) => a + (h.correct ?? 0), 0)
  const answers = correct + entries.reduce((a, h) => a + (h.incorrect ?? 0), 0)
  return {
    score: q.steps.reduce((a, s) => a + (s.score ?? 0), 0),
    stars: q.steps.reduce((a, s) => a + s.stars, 0),
    maxStars: q.steps.length * 3,
    xp: entries.reduce((a, h) => a + h.xp, 0),
    timeMs: entries.reduce((a, h) => a + h.timeMs, 0),
    accuracy: answers ? correct / answers : null,
    bests: entries.filter((h) => h.beatBest).length,
  }
}
