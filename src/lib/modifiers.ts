import type { GameId, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { LEVELS_PER_GAME } from './scoring'
import { levelKey } from './progression'

/**
 * Game modifiers — reusable twists applied on top of any level.
 * Each modifier has one plain-language rule per game it applies to.
 * They unlock gradually with total completed levels, and add a capped score bonus.
 */
export type ModifierId = 'fog' | 'mirror' | 'rule-shift' | 'double-signal' | 'reverse'

export const MODIFIER_IDS: ModifierId[] = ['fog', 'reverse', 'rule-shift', 'double-signal', 'mirror']

export interface ModifierDef {
  id: ModifierId
  name: string
  icon: 'cloud-fog' | 'flip-horizontal' | 'shuffle' | 'copy' | 'undo-2'
  /** Completed levels (across all games) needed to unlock. */
  unlockAt: number
  /** Score bonus per modifier (fraction), capped overall by MODIFIER_BONUS_CAP. */
  bonus: number
  /** Per-game one-line instruction. A game absent here doesn't support the modifier. */
  rules: Partial<Record<GameId, string>>
}

export const MODIFIER_BONUS_CAP = 0.3

export const MODIFIERS: Record<ModifierId, ModifierDef> = {
  fog: {
    id: 'fog',
    name: 'Fog',
    icon: 'cloud-fog',
    unlockAt: 4,
    bonus: 0.1,
    rules: {
      'focus-finder': 'A bank of fog drifts across the grid. Tiles underneath are hard to read — scan what you can see, and wait for the rest.',
      'memory-matrix': 'The grid lines vanish while you answer. Hold the positions in your head, not on the board.',
      'pattern-pulse': 'The sequence fades out a few seconds after it appears. Read it fast, then answer from memory.',
      'switch-sprint': 'Each shape flashes for a moment, then hides. Answer from what you saw.',
    },
  },
  reverse: {
    id: 'reverse',
    name: 'Reverse',
    icon: 'undo-2',
    unlockAt: 8,
    bonus: 0.1,
    rules: {
      'focus-finder': 'Odd one out: the grid is mostly the shown symbol. Tap the few tiles that are different.',
      'memory-matrix': 'Repeat every sequence backwards — last tile first.',
      'pattern-pulse': 'The sequence runs right-to-left and the gap is at the start: work out what came before.',
      'switch-sprint': 'Only "opposite" rules are used: always pick the opposite colour or the opposite shape.',
    },
  },
  'rule-shift': {
    id: 'rule-shift',
    name: 'Rule Shift',
    icon: 'shuffle',
    unlockAt: 12,
    bonus: 0.1,
    rules: {
      'focus-finder': 'Halfway through a round the target changes. Watch the banner — the new target lights up when it switches.',
      'memory-matrix': 'Each round is forward or backward recall at random. The board tells you which before you answer.',
      'switch-sprint': 'Rules change every one or two trials and the banner stays hidden between switches.',
    },
  },
  'double-signal': {
    id: 'double-signal',
    name: 'Double Signal',
    icon: 'copy',
    unlockAt: 16,
    bonus: 0.1,
    rules: {
      'focus-finder': 'Two targets at once. Find every tile matching either one.',
      'switch-sprint': 'Two shapes appear. Only the one in the glowing frame counts — ignore the other.',
    },
  },
  mirror: {
    id: 'mirror',
    name: 'Mirror',
    icon: 'flip-horizontal',
    unlockAt: 20,
    bonus: 0.1,
    rules: {
      'focus-finder': 'The banner shows the target in a mirror. Find the symbols that are its mirror image.',
      'memory-matrix': 'Reproduce the sequence mirrored left-to-right: a tile on the far left becomes the far right.',
      'switch-sprint': 'Work out the right button, then tap the one in the mirrored position (1↔4, 2↔3).',
    },
  },
}

export function supportsModifier(gameId: GameId, id: ModifierId): boolean {
  return Boolean(MODIFIERS[id].rules[gameId])
}

export function completedLevelsTotal(save: SaveData): number {
  let n = 0
  for (const g of GAME_IDS) for (let l = 1; l <= LEVELS_PER_GAME; l++) if ((save.levels[levelKey(g, l)]?.completions ?? 0) > 0) n++
  return n
}

export function isModifierUnlocked(save: SaveData, id: ModifierId): boolean {
  return completedLevelsTotal(save) >= MODIFIERS[id].unlockAt
}

/** Parse `?mods=fog,mirror` safely: only known, supported, unlocked ids. */
export function parseModifiers(raw: string | null, gameId: GameId, save: SaveData): ModifierId[] {
  if (!raw) return []
  const out: ModifierId[] = []
  for (const part of raw.split(',')) {
    const id = part.trim() as ModifierId
    if (MODIFIER_IDS.includes(id) && supportsModifier(gameId, id) && isModifierUnlocked(save, id) && !out.includes(id)) out.push(id)
  }
  return out
}

export function modifierBonus(mods: ModifierId[]): number {
  return Math.min(
    MODIFIER_BONUS_CAP,
    mods.reduce((a, m) => a + MODIFIERS[m].bonus, 0),
  )
}

/** Next modifier the player will unlock, for the level map nudge. */
export function nextModifierUnlock(save: SaveData): { def: ModifierDef; remaining: number } | null {
  const done = completedLevelsTotal(save)
  const next = MODIFIER_IDS.map((id) => MODIFIERS[id]).find((m) => m.unlockAt > done)
  return next ? { def: next, remaining: next.unlockAt - done } : null
}
