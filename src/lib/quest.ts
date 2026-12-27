import type { GameId, QuestRecord, QuestStep, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { gameProfile, recommendedLevel } from './adaptive'
import { addDays } from './dailyChallenge'
import { createRng, hashString } from './random'

export const QUEST_STEPS = 3
export const QUEST_STEP_XP = 40
export const QUEST_BONUS_XP = 100

/**
 * Personalised Daily Quest: three short challenges chosen from the player's own data.
 * Deterministic for (date, profile seed, play history at generation time) — no network, no AI.
 *
 * Selection, in order:
 *  1. The least-practised game (never played, or longest since played) — "keep it balanced".
 *  2. The game whose recommendation is a step-up, else the player's strongest game — "push".
 *  3. A game not already chosen, weighted toward categories played less in the last 7 days — "variety".
 * The order is shuffled by the date so the same trio never repeats in the same sequence two days running.
 */
export function buildQuest(save: SaveData, date: string): QuestRecord {
  const rng = createRng(hashString(`quest-v1-${date}-${save.profile.seed}`))
  const profiles = GAME_IDS.map((g) => gameProfile(save, g, date))
  const isNew = save.stats.totalPlays === 0
  const chosen: { gameId: GameId; reason: string }[] = []
  const taken = new Set<GameId>()

  // 1. least practised
  const least = profiles.slice().sort((a, b) => {
    if (a.plays === 0 && b.plays > 0) return -1
    if (b.plays === 0 && a.plays > 0) return 1
    return (b.daysSincePlayed ?? 9999) - (a.daysSincePlayed ?? 9999) || a.plays - b.plays
  })
  const l0 = least[0]
  chosen.push({
    gameId: l0.gameId,
    reason:
      l0.plays === 0
        ? 'A game you haven’t tried yet'
        : l0.daysSincePlayed && l0.daysSincePlayed >= 2
          ? `Not practised for ${l0.daysSincePlayed} days`
          : 'Your least-played game',
  })
  taken.add(l0.gameId)

  // 2. push
  const stepUp = profiles.find((p) => !taken.has(p.gameId) && p.recommended.reason === 'step-up')
  const strongest = profiles.filter((p) => !taken.has(p.gameId) && p.plays > 0).sort((a, b) => b.stars - a.stars || b.avgAccuracy - a.avgAccuracy)[0]
  const push = stepUp ?? strongest ?? profiles.find((p) => !taken.has(p.gameId))!
  chosen.push({
    gameId: push.gameId,
    reason: stepUp ? 'You’re ready to step up a level' : strongest ? 'Your strongest game — go for three stars' : 'Something new to try',
  })
  taken.add(push.gameId)

  // 3. variety, weighted by fewer plays in the last 7 days
  const weekAgo = addDays(date, -7)
  const remaining = profiles.filter((p) => !taken.has(p.gameId))
  const weights = remaining.map((p) => {
    const recent = save.history.filter((h) => h.gameId === p.gameId && h.at.slice(0, 10) >= weekAgo).length
    return 1 / (1 + recent)
  })
  const total = weights.reduce((a, b) => a + b, 0)
  let r = rng.next() * total
  let pick = remaining[remaining.length - 1]
  for (let i = 0; i < remaining.length; i++) {
    r -= weights[i]
    if (r <= 0) {
      pick = remaining[i]
      break
    }
  }
  chosen.push({ gameId: pick.gameId, reason: 'Variety — keeps every skill in rotation' })

  const order = rng.shuffle(chosen)
  // Make sure the sequence differs from yesterday's if the same trio was picked.
  const yesterday = save.quests[addDays(date, -1)]
  if (yesterday && yesterday.steps.every((s, i) => s.gameId === order[i]?.gameId)) {
    order.push(order.shift()!)
  }

  const steps: QuestStep[] = order.map((c, i) => {
    const rec = recommendedLevel(save, c.gameId)
    const level = isNew ? 1 : rec.level
    return {
      gameId: c.gameId,
      level,
      seed: hashString(`${date}-${save.profile.seed}-${c.gameId}-${i}`),
      reason: isNew ? 'Warm-up level to get you started' : c.reason,
      score: null,
      stars: 0,
      completedAt: null,
    }
  })
  return { date, steps, completedAt: null, bonusAwarded: false }
}

/** Today's quest from the save, or null if none has been generated yet. */
export function getQuest(save: SaveData, date: string): QuestRecord | null {
  return save.quests[date] ?? null
}

export function questProgress(q: QuestRecord | null) {
  const done = q ? q.steps.filter((s) => s.completedAt).length : 0
  const next = q ? q.steps.findIndex((s) => !s.completedAt) : 0
  return { done, total: QUEST_STEPS, nextStep: next === -1 ? null : next + 1, complete: Boolean(q?.completedAt) }
}

export function questStreak(save: SaveData, today: string): number {
  let n = 0
  let d = save.quests[today]?.completedAt ? today : addDays(today, -1)
  while (save.quests[d]?.completedAt) {
    n++
    d = addDays(d, -1)
  }
  return n
}
