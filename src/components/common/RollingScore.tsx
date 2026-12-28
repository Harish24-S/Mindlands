import { useLayoutEffect, useRef } from 'react'
import { motionReduced } from '@/lib/fx'
import { formatScore } from '@/lib/scoring'

/** Score that rolls to its new value. Writes the text directly, so a rolling score never re-renders the game. */
export function RollingScore({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const from = shown.current
    if (from === value || motionReduced()) {
      shown.current = value
      el.textContent = formatScore(value)
      return
    }
    let raf = 0
    const start = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / 280))
      shown.current = Math.round(from + (value - from) * (1 - (1 - p) ** 3))
      el.textContent = formatScore(shown.current)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <span ref={ref} className={className} />
}
