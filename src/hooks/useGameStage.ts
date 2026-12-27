import { useCallback, useRef, type RefObject } from 'react'
import { SCROLL_TOLERANCE_PX, stageScrollTarget } from '@/lib/stage'

/** Height of the site header when it is pinned; on short screens it scrolls away during a game. */
function pinnedHeaderHeight(): number {
  const header = document.querySelector<HTMLElement>('[data-site-header]')
  if (!header) return 0
  const position = getComputedStyle(header).position
  return position === 'sticky' || position === 'fixed' ? header.offsetHeight : 0
}

/** Layout position in the page. Unlike getBoundingClientRect it ignores transforms, so entrance animations don't skew it. */
function documentTop(el: HTMLElement): number {
  let top = 0
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) top += e.offsetTop
  return top
}

/** Move focus without letting the browser scroll; the session decides where the page sits. */
export function focusQuietly(el: HTMLElement | null | undefined): boolean {
  if (!el?.isConnected) return false
  el.focus({ preventScroll: true })
  return document.activeElement === el
}

/**
 * Viewport and focus control for a game session.
 * `align` is instant by default: it runs in the same frame as a content swap, so there is no
 * visible scroll. Smooth scrolling is only for bringing back a player who scrolled away.
 */
export function useGameStage(stageRef: RefObject<HTMLElement | null>) {
  const lastInBoard = useRef<HTMLElement | null>(null)

  const align = useCallback(
    (behavior: ScrollBehavior = 'instant') => {
      const stage = stageRef.current
      const top = stage ? documentTop(stage) : 0
      const target = stage
        ? stageScrollTarget({ stageTop: top, stageBottom: top + stage.offsetHeight, viewport: window.innerHeight, pinned: pinnedHeaderHeight() })
        : 0 // intro and results start at the top of the page
      if (Math.abs(target - window.scrollY) > SCROLL_TOLERANCE_PX) window.scrollTo({ top: target, behavior })
    },
    [stageRef],
  )

  const board = useCallback(() => stageRef.current?.querySelector<HTMLElement>('[data-board]') ?? null, [stageRef])

  /** Remember the tile the player was on, so resuming puts them back there. */
  const rememberFocus = useCallback(
    (el: EventTarget | null) => {
      if (el instanceof HTMLElement && board()?.contains(el)) lastInBoard.current = el
    },
    [board],
  )
  const forgetFocus = useCallback(() => {
    lastInBoard.current = null
  }, [])

  const focusBoard = useCallback(() => focusQuietly(lastInBoard.current) || focusQuietly(board()) || focusQuietly(stageRef.current), [board, stageRef])

  return { align, focusBoard, rememberFocus, forgetFocus }
}
