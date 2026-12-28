import { useCallback, useLayoutEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

/** A finger may land near the edge of a tile and roll slightly off it. */
const SLOP_PX = 8
/** The browser sends a click after every tap; within this time it is the same tap. */
const ECHO_MS = 800

/**
 * Touch handling for game tiles. Plain clicks have two problems on a phone: the browser drops them
 * when a second finger is down (two-thumb play), and fires them late.
 * - 'up'   acts when the finger lifts on the tile it started on; sliding off cancels. For choices that can cost points.
 * - 'down' acts on contact. For reaction games, where waiting for the lift would add time to every answer.
 * Mouse, keyboard and assistive technology still arrive as ordinary clicks.
 */
export function useTap<T extends string | number>(onTap: (id: T, at: number) => void, when: 'up' | 'down' = 'up') {
  const latest = useRef(onTap)
  useLayoutEffect(() => {
    latest.current = onTap
  })
  const downs = useRef(new Map<number, T>())
  const handled = useRef(new Map<T, number>())

  return useCallback(
    (id: T) => {
      const fire = (at: number) => {
        handled.current.set(id, at)
        latest.current(id, at)
      }
      return {
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
          if (e.pointerType === 'mouse') return
          if (when === 'down') fire(e.timeStamp)
          else downs.current.set(e.pointerId, id)
        },
        onPointerUp: (e: PointerEvent<HTMLElement>) => {
          if (e.pointerType === 'mouse' || downs.current.get(e.pointerId) !== id) return
          downs.current.delete(e.pointerId)
          const r = e.currentTarget.getBoundingClientRect()
          const inside = e.clientX >= r.left - SLOP_PX && e.clientX <= r.right + SLOP_PX && e.clientY >= r.top - SLOP_PX && e.clientY <= r.bottom + SLOP_PX
          if (inside) fire(e.timeStamp)
          // Slid off: remember the tap as dealt with, so a click that still arrives can't select it.
          else handled.current.set(id, e.timeStamp)
        },
        onPointerCancel: (e: PointerEvent<HTMLElement>) => {
          downs.current.delete(e.pointerId)
        },
        onClick: (e: MouseEvent<HTMLElement>) => {
          const at = handled.current.get(id)
          if (at !== undefined && e.timeStamp - at < ECHO_MS) return
          latest.current(id, e.timeStamp)
        },
      }
    },
    [when],
  )
}
