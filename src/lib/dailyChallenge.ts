import type { GameId } from '@/types'
import { GAME_IDS } from '@/types'
import { createRng, hashString } from './random'

/** Local calendar date as YYYY-MM-DD. */
export function todayKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** The local calendar day a stored timestamp falls on. (Timestamps are UTC; slicing them gives the wrong day near midnight.) */
export function dayOf(iso: string): string {
  return todayKey(new Date(iso))
}

export function isValidDateKey(s: string | undefined | null): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00`)
  return !Number.isNaN(d.getTime()) && todayKey(d) === s
}

export function addDays(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00`)
  d.setDate(d.getDate() + n)
  return todayKey(d)
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00`).getTime()
  const db = new Date(`${b}T00:00:00`).getTime()
  return Math.round((db - da) / 86_400_000)
}

export interface DailyChallenge {
  date: string
  gameId: GameId
  /** Level config index to use (4–9: a fair mid-difficulty band). */
  level: number
  seed: number
  id: string
}

/**
 * Deterministic daily challenge. Same date → same game, level and seed for everyone.
 * Games rotate so that four consecutive days always cover all four games.
 */
export function getDailyChallenge(date: string): DailyChallenge {
  const seed = hashString(`braindash-daily-v1-${date}`)
  const rng = createRng(seed)
  const epochDay = Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 86_400_000)
  // Strict 4-day rotation so any four consecutive days cover every game.
  const order = createRng(hashString('daily-order-v1')).shuffle(GAME_IDS)
  const gameId = order[((epochDay % 4) + 4) % 4]
  const level = rng.int(4, 9)
  return { date, gameId, level, seed, id: `${date}-${gameId}-${level}` }
}

export function formatDateLong(key: string): string {
  const d = new Date(`${key}T00:00:00`)
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
}

export function formatDateShort(key: string): string {
  const d = new Date(`${key}T00:00:00`)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
