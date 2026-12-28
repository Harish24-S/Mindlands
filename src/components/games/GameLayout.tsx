import type { KeyboardEvent, ReactNode } from 'react'

interface Props {
  hud: ReactNode
  /** Target, rule or status: always visible next to the board. */
  info?: ReactNode
  /** The interaction area. */
  children: ReactNode
  /** Explanation shown after an answer. */
  after?: ReactNode
}

/**
 * Shared arrangement for every game: HUD, instruction, board, explanation.
 * One column normally; on short wide screens (a phone on its side) the HUD and instruction
 * sit beside the board so all of it is visible without scrolling. See `.game-layout` in index.css.
 */
export function GameLayout({ hud, info, children, after }: Props) {
  return (
    <div className="game-layout">
      <div className="game-side">
        {hud}
        {info}
      </div>
      <div className="game-board">{children}</div>
      {after && <div className="game-after">{after}</div>}
    </div>
  )
}

/** Widest a square-tiled board can be and still fit the height left under the HUD. Tiles never drop below 26px. */
export function boardWidth(cols: number, rows: number, maxPx: number): string {
  return `min(100%, ${maxPx}px, max(${cols * 26}px, calc(var(--board-h) * ${(cols / rows).toFixed(4)})))`
}

/** Arrow keys walk along a row of answer buttons; the first press moves from the group onto the first answer. */
export function onArrow(e: KeyboardEvent<HTMLElement>) {
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  if (!step) return
  e.preventDefault()
  const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-idx]')]
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
  buttons[at < 0 ? 0 : (at + step + buttons.length) % buttons.length]?.focus({ preventScroll: true })
}
