import type { GameId } from '@/types'
import { playSound } from './engine'

/** A correct answer: the game's own hit, climbing with the combo; 5 and 10 in a row get the combo sound instead. */
export function playHit(game: GameId, combo: number) {
  if (combo === 5 || combo === 10) playSound('combo', { step: combo })
  else playSound('correct', { game, step: combo - 1 })
}
