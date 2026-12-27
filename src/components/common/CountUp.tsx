import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'

interface Props {
  value: number
  duration?: number
  format?: (n: number) => string
  className?: string
  delay?: number
}

/** Animated number that eases toward `value`. */
export function CountUp({ value, duration = 900, format = (n) => Math.round(n).toLocaleString('en-US'), className, delay = 0 }: Props) {
  const reduce = useReducedMotion()
  const [display, setDisplay] = useState(reduce ? value : 0)
  const fromRef = useRef(0)
  const startRef = useRef<number | null>(null)

  useEffect(() => {
    if (reduce) {
      setDisplay(value)
      return
    }
    let raf = 0
    let timeout = 0
    const from = fromRef.current
    const run = (t: number) => {
      if (startRef.current === null) startRef.current = t
      const p = Math.min(1, (t - startRef.current) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      const current = from + (value - from) * eased
      setDisplay(current)
      if (p < 1) raf = requestAnimationFrame(run)
      else fromRef.current = value
    }
    startRef.current = null
    timeout = window.setTimeout(() => {
      raf = requestAnimationFrame(run)
    }, delay)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timeout)
      fromRef.current = value
    }
  }, [value, duration, delay, reduce])

  return (
    <span className={className} aria-live="off">
      {format(display)}
    </span>
  )
}
