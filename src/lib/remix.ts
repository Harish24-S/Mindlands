import type { GameId, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { MODIFIER_IDS, supportsModifier, type ModifierId } from './modifiers'
import { highestUnlockedLevel } from './progression'
import { createRng, hashString, seedToCode } from './random'

export interface Remix {
  week: string
  gameId: GameId
  level: number
  modifier: ModifierId
  seed: number
  open: boolean
  to: string
}

/**
 * Weekly Remix: a one-off level that opens when the week's goals are done. It borrows a modifier,
 * even one the player hasn't unlocked yet. It stays open once earned, so there is nothing to miss.
 */
export function weeklyRemix(save: SaveData, week: string): Remix {
  const rng = createRng(hashString(`mindlands-remix-v1-${week}`))
  const gameId = rng.pick(GAME_IDS)
  const modifier = rng.pick(MODIFIER_IDS.filter((m) => supportsModifier(gameId, m)))
  const seed = hashString(`remix-${week}`)
  const level = Math.max(1, highestUnlockedLevel(save, gameId) - 1)
  return {
    week,
    gameId,
    level,
    modifier,
    seed,
    open: Boolean(save.weekly[week]?.completedAt),
    to: `/play/${gameId}/${level}?remix=${week}&seed=${seedToCode(seed)}`,
  }
}

/** Modifiers for a `?remix=` link: only for a week this player finished, on that week's game. */
export function remixModifiers(save: SaveData, week: string | null, gameId: GameId): ModifierId[] {
  if (!week || !save.weekly[week]?.completedAt) return []
  const r = weeklyRemix(save, week)
  return r.gameId === gameId ? [r.modifier] : []
}
