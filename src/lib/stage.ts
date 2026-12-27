/**
 * Pure helpers behind the game session: where the page should sit while a game is on
 * screen, and which inputs count. No DOM access here, so both are unit-tested.
 */

export interface StageMetrics {
  /** Document-space top and bottom of the stage (HUD, instruction, board). */
  stageTop: number
  stageBottom: number
  viewport: number
  /** Height of anything pinned to the top of the viewport (0 when the header scrolls away). */
  pinned: number
  gap?: number
}

/**
 * Scroll offset that shows the game properly. The session is the first thing on its page, so:
 * - when it fits, the answer is the top of the page, top bar included;
 * - when it doesn't, the HUD lines up directly under the header and the board gets the space.
 */
export function stageScrollTarget({ stageTop, stageBottom, viewport, pinned, gap = 8 }: StageMetrics): number {
  return stageBottom <= viewport ? 0 : Math.max(0, stageTop - pinned - gap)
}

/** Below this offset a scroll would only be a twitch, so leave the page alone. */
export const SCROLL_TOLERANCE_PX = 4

/** Nobody reads a new prompt and reacts this fast: a tap this early belongs to the previous one. */
export const MIN_REACTION_MS = 150

/** A second tap on the same tile inside this window is a double click, not a decision. */
export const DOUBLE_TAP_MS = 300

/**
 * Accepts each decision once. Render state lags behind very fast input (two events in one
 * frame both see the old state), so games ask the guard before scoring anything.
 */
export function createInputGuard() {
  let used = new Set<string>()
  let last: { id: string; at: number } | null = null
  return {
    /** True the first time `key` is seen; false for every repeat. */
    once(key: string): boolean {
      if (used.has(key)) return false
      used.add(key)
      return true
    },
    /** True when `id` was already tapped within the double-tap window. */
    isDoubleTap(id: string, at: number): boolean {
      const double = last !== null && last.id === id && at - last.at < DOUBLE_TAP_MS
      if (!double) last = { id, at }
      return double
    },
    reset() {
      used = new Set()
      last = null
    },
  }
}
export type InputGuard = ReturnType<typeof createInputGuard>

/** Number-key answers: ignores auto-repeat and browser shortcuts such as Ctrl+1. */
export function answerFromKey(e: Pick<KeyboardEvent, 'key' | 'repeat' | 'ctrlKey' | 'metaKey' | 'altKey'>, options: number): number | null {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null
  const n = Number(e.key)
  return Number.isInteger(n) && n >= 1 && n <= options ? n - 1 : null
}

/** Roving focus inside a grid. Returns null for keys the grid does not handle. */
export function gridMove(key: string, index: number, cols: number, total: number): number | null {
  if (key === 'ArrowRight') return (index + 1) % total
  if (key === 'ArrowLeft') return (index - 1 + total) % total
  if (key === 'ArrowDown') return (index + cols) % total
  if (key === 'ArrowUp') return (index - cols + total) % total
  if (key === 'Home') return 0
  if (key === 'End') return total - 1
  return null
}
