import type { GameId, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { LEVELS_PER_GAME } from './scoring'
import { levelKey } from './progression'
import { MODIFIERS, MODIFIER_IDS, completedLevelsTotal, type ModifierDef } from './modifiers'

/**
 * Mindlands Worlds — a visual layer over the 4 × 12 level ladder.
 * Each world is one game; each world has four locations of three levels.
 * A location opens when the level before it is completed (the same gate
 * the level map always used), so nothing here depends on payments or
 * anything other than play.
 */

export const LEVELS_PER_LOCATION = 3
export const LOCATIONS_PER_WORLD = LEVELS_PER_GAME / LEVELS_PER_LOCATION // 4

export interface LocationDef {
  /** 0-based index within the world. */
  index: number
  name: string
  blurb: string
  /** First and last level (1-based, inclusive). */
  from: number
  to: number
}

export interface WorldDef {
  id: GameId
  name: string
  subtitle: string
  /** Short flavour line for the overview. */
  tagline: string
  /** Scenery hue pair (CSS colours) used by the map art. */
  hues: [string, string]
  locations: LocationDef[]
}

const loc = (i: number, name: string, blurb: string): LocationDef => ({
  index: i,
  name,
  blurb,
  from: i * LEVELS_PER_LOCATION + 1,
  to: (i + 1) * LEVELS_PER_LOCATION,
})

export const WORLDS: Record<GameId, WorldDef> = {
  'focus-finder': {
    id: 'focus-finder',
    name: 'Focus World',
    subtitle: 'Attention & visual search',
    tagline: 'Lantern-lit shallows that drift into a canyon of static.',
    hues: ['#22d3ee', '#3b82f6'],
    locations: [
      loc(0, 'Lantern Shallows', 'Calm waters. Learn to spot a target among a few decoys.'),
      loc(1, 'Signal Reef', 'Grids grow and distractors start to look alike.'),
      loc(2, 'Static Canyon', 'Noise everywhere. Multiple targets, tighter clocks.'),
      loc(3, 'Eye of the Storm', 'The full test of visual search under pressure.'),
    ],
  },
  'memory-matrix': {
    id: 'memory-matrix',
    name: 'Memory World',
    subtitle: 'Working memory & spatial recall',
    hues: ['#8b5cf6', '#6366f1'],
    tagline: 'Echoing halls where every pattern wants to be remembered.',
    locations: [
      loc(0, 'Echo Hall', 'Short sequences with a glowing trail to guide you.'),
      loc(1, 'Mirror Vault', 'Longer sequences and your first pattern flashes.'),
      loc(2, 'Cipher Library', 'Bigger grids, more rounds, less forgiveness.'),
      loc(3, 'Recall Spire', 'Expert spans. Only the sharpest memories climb here.'),
    ],
  },
  'pattern-pulse': {
    id: 'pattern-pulse',
    name: 'Pattern World',
    subtitle: 'Pattern recognition & reasoning',
    hues: ['#f43f5e', '#f59e0b'],
    tagline: 'Gardens of sequences, each hiding a single rule.',
    locations: [
      loc(0, 'Sequence Steps', 'Counting, colours and simple shapes.'),
      loc(1, 'Fractal Garden', 'Rotations, mirrors and two-step rules.'),
      loc(2, 'Logic Bridge', 'Interleaved sequences and rules that hide in plain sight.'),
      loc(3, 'The Infinite Loom', 'Deep patterns with tight timers.'),
    ],
  },
  'switch-sprint': {
    id: 'switch-sprint',
    name: 'Reflex & Switching World',
    subtitle: 'Cognitive flexibility & inhibitory control',
    hues: ['#a3e635', '#34d399'],
    tagline: 'A switchyard of rules that change the moment you settle in.',
    locations: [
      loc(0, 'Switchyard', 'Two rules, generous timers. Learn to flip.'),
      loc(1, 'Rule Bazaar', 'Faster swaps and your first conflicting cues.'),
      loc(2, 'Crossfire Junction', 'Rules change often; decoys appear.'),
      loc(3, 'Flux Summit', 'Everything at once, at sprint speed.'),
    ],
  },
}

export const WORLD_LIST: WorldDef[] = GAME_IDS.map((g) => WORLDS[g])

export type LocationState = 'locked' | 'open' | 'cleared' | 'mastered'

export interface LocationProgress {
  def: LocationDef
  state: LocationState
  completed: number
  stars: number
  /** Levels 1..3 of the location, with their records. */
  levels: { level: number; unlocked: boolean; completed: boolean; stars: 0 | 1 | 2 | 3; bestScore: number }[]
}

export interface WorldProgress {
  def: WorldDef
  completed: number
  stars: number
  /** Index of the furthest open location (0..3). */
  frontier: number
  locations: LocationProgress[]
  explored: boolean // all 12 levels completed
  mastered: boolean // all 36 stars
}

export function locationIndexForLevel(level: number): number {
  return Math.floor((level - 1) / LEVELS_PER_LOCATION)
}

export function isLocationOpen(save: SaveData, gameId: GameId, index: number): boolean {
  if (index <= 0) return true
  const gate = index * LEVELS_PER_LOCATION // level that must be completed
  return (save.levels[levelKey(gameId, gate)]?.completions ?? 0) > 0
}

export function worldProgress(save: SaveData, gameId: GameId): WorldProgress {
  const def = WORLDS[gameId]
  let completed = 0
  let stars = 0
  let frontier = 0
  const locations: LocationProgress[] = def.locations.map((l) => {
    const open = isLocationOpen(save, gameId, l.index)
    if (open) frontier = l.index
    const levels = []
    let locCompleted = 0
    let locStars = 0
    for (let level = l.from; level <= l.to; level++) {
      const rec = save.levels[levelKey(gameId, level)]
      const done = (rec?.completions ?? 0) > 0
      const unlocked = level === 1 || (save.levels[levelKey(gameId, level - 1)]?.completions ?? 0) > 0
      const st = rec?.stars ?? 0
      if (done) locCompleted++
      locStars += st
      levels.push({ level, unlocked, completed: done, stars: st, bestScore: rec?.bestScore ?? 0 })
    }
    completed += locCompleted
    stars += locStars
    const state: LocationState = !open
      ? 'locked'
      : locStars === LEVELS_PER_LOCATION * 3
        ? 'mastered'
        : locCompleted === LEVELS_PER_LOCATION
          ? 'cleared'
          : 'open'
    return { def: l, state, completed: locCompleted, stars: locStars, levels }
  })
  return {
    def,
    completed,
    stars,
    frontier,
    locations,
    explored: completed === LEVELS_PER_GAME,
    mastered: stars === LEVELS_PER_GAME * 3,
  }
}

export function allWorlds(save: SaveData): WorldProgress[] {
  return GAME_IDS.map((g) => worldProgress(save, g))
}

/** Number of locations opened across all worlds (the first of each is always open). */
export function locationsOpened(save: SaveData): number {
  return allWorlds(save).reduce((a, w) => a + w.locations.filter((l) => l.state !== 'locked').length, 0)
}

/** The next thing the player will unlock in this world, for the map's "up next" panel. */
export function nextWorldUnlock(
  save: SaveData,
  gameId: GameId,
): { kind: 'location'; def: LocationDef; levelsToGo: number } | { kind: 'modifier'; def: ModifierDef; levelsToGo: number } | null {
  const w = worldProgress(save, gameId)
  const nextLoc = w.locations.find((l) => l.state === 'locked')
  const total = completedLevelsTotal(save)
  const nextMod = MODIFIER_IDS.map((id) => MODIFIERS[id]).find((m) => m.unlockAt > total)
  // levels remaining before the gate level of the next location is cleared
  const gateToGo = nextLoc ? Math.max(0, nextLoc.def.from - 1 - highestCompleted(save, gameId)) : Infinity
  const modToGo = nextMod ? nextMod.unlockAt - total : Infinity
  if (nextLoc && gateToGo <= modToGo) return { kind: 'location', def: nextLoc.def, levelsToGo: gateToGo }
  if (nextMod) return { kind: 'modifier', def: nextMod, levelsToGo: modToGo }
  return null
}

function highestCompleted(save: SaveData, gameId: GameId): number {
  let h = 0
  for (let l = 1; l <= LEVELS_PER_GAME; l++) if ((save.levels[levelKey(gameId, l)]?.completions ?? 0) > 0) h = l
  return h
}

/** Where a player should go next inside a world: the first uncleared, unlocked level. */
export function suggestedLevel(save: SaveData, gameId: GameId): number {
  for (let l = 1; l <= LEVELS_PER_GAME; l++) {
    const rec = save.levels[levelKey(gameId, l)]
    if ((rec?.completions ?? 0) === 0) return l
  }
  return LEVELS_PER_GAME
}
