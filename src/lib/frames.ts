import type { SaveData } from '@/types'
import { questsCompleted } from './quest'
import { completedLevelsTotal } from './modifiers'
import { playerLevelFromXp } from './scoring'

/** Emblem frames: cosmetic rewards for the player's level badge. Earned by playing, never bought, never lost. */
export interface FrameDef {
  id: string
  name: string
  how: string
  target: number
  value: (s: SaveData) => number
  /** Ring colour, then the two core colours. */
  ring: string
  core: [string, string]
}

const weeks = (s: SaveData) => Object.values(s.weekly).filter((w) => w.completedAt).length

export const FRAMES: FrameDef[] = [
  { id: 'classic', name: 'Classic', how: 'Yours from the start', target: 0, value: () => 0, ring: '#fbbf24', core: ['#9b7bff', '#4a4fe0'] },
  { id: 'tide', name: 'Tide', how: 'Finish a weekly challenge', target: 1, value: weeks, ring: '#5eead4', core: ['#38bdf8', '#1d4ed8'] },
  { id: 'trail', name: 'Trail', how: 'Finish 5 Daily Quests', target: 5, value: questsCompleted, ring: '#fb923c', core: ['#f472b6', '#9d174d'] },
  {
    id: 'meadow',
    name: 'Meadow',
    how: 'Play on 10 different days',
    target: 10,
    value: (s) => s.stats.daysPlayed,
    ring: '#fde047',
    core: ['#4ade80', '#15803d'],
  },
  { id: 'summit', name: 'Summit', how: 'Clear 24 levels', target: 24, value: completedLevelsTotal, ring: '#e0f2fe', core: ['#94a3b8', '#334155'] },
  { id: 'aurora', name: 'Aurora', how: 'Finish 4 weekly challenges', target: 4, value: weeks, ring: '#a7f3d0', core: ['#c084fc', '#0e7490'] },
  {
    id: 'ember',
    name: 'Ember',
    how: 'Reach player level 12',
    target: 12,
    value: (s) => playerLevelFromXp(s.stats.totalXp).level,
    ring: '#fecaca',
    core: ['#fb7185', '#9f1239'],
  },
]

export const ownsFrame = (save: SaveData, f: FrameDef) => f.value(save) >= f.target
export const ownedFrames = (save: SaveData) => FRAMES.filter((f) => ownsFrame(save, f))

/** The frame in use. An unknown or unearned one (an edited save) falls back to Classic. */
export function activeFrame(save: SaveData): FrameDef {
  const f = FRAMES.find((x) => x.id === save.profile.frame)
  return f && ownsFrame(save, f) ? f : FRAMES[0]
}

/** Locked frame the player is closest to. */
export function nextFrame(save: SaveData): { def: FrameDef; value: number } | null {
  const locked = FRAMES.filter((f) => !ownsFrame(save, f)).sort((a, b) => b.value(save) / b.target - a.value(save) / a.target)
  return locked[0] ? { def: locked[0], value: locked[0].value(save) } : null
}
