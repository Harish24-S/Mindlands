import { useCallback, useEffect, useRef, useState } from 'react'

/** Screen updates per clock: about 30 a second. Input is judged with `now()`, which is always exact. */
const EMIT_MS = 30

/**
 * A pausable, requestAnimationFrame-driven clock.
 * `elapsed` only advances while `running` is true. Games derive all timers
 * (round deadlines, per-trial timeouts) from this clock so pausing is exact
 * and no stray setTimeouts survive unmount.
 */
export function useGameClock(running: boolean) {
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef(0)
  const lastRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const emittedRef = useRef(0)

  useEffect(() => {
    if (!running) {
      lastRef.current = null
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      return
    }
    const tick = (t: number) => {
      if (lastRef.current !== null) {
        const dt = Math.min(250, t - lastRef.current) // clamp after tab switches
        elapsedRef.current += dt
        if (elapsedRef.current - emittedRef.current >= EMIT_MS) {
          emittedRef.current = elapsedRef.current
          setElapsed(elapsedRef.current)
        }
      }
      lastRef.current = t
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [running])

  const now = useCallback(() => elapsedRef.current, [])
  const reset = useCallback(() => {
    elapsedRef.current = 0
    emittedRef.current = 0
    setElapsed(0)
  }, [])

  return { elapsed, now, reset }
}
