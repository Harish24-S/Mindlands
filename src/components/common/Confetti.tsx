import { useEffect, useRef } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'

interface Props {
  /** Change to re-fire. */
  fireKey: number | string
  count?: number
  duration?: number
}

const COLORS = ['#a78bfa', '#22d3ee', '#fb7185', '#a3e635', '#fbbf24', '#60a5fa', '#ffffff']

/** Lightweight canvas confetti. Full-screen, pointer-events none, auto-stops. */
export function Confetti({ fireKey, count = 140, duration = 2600 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (reduce) return
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = (canvas.width = window.innerWidth * dpr)
    const h = (canvas.height = window.innerHeight * dpr)
    canvas.style.width = `${window.innerWidth}px`
    canvas.style.height = `${window.innerHeight}px`

    const parts = Array.from({ length: count }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6
      const speed = (7 + Math.random() * 9) * dpr
      return {
        x: w / 2 + (Math.random() - 0.5) * w * 0.3,
        y: h * 0.55,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: (5 + Math.random() * 6) * dpr,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        shape: Math.random() < 0.3 ? 'circle' : 'rect',
      }
    })
    const start = performance.now()
    let raf = 0
    const frame = (t: number) => {
      const p = (t - start) / duration
      ctx.clearRect(0, 0, w, h)
      if (p >= 1) return
      for (const q of parts) {
        q.vy += 0.22 * dpr
        q.vx *= 0.992
        q.x += q.vx
        q.y += q.vy
        q.rot += q.vr
        ctx.save()
        ctx.globalAlpha = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1
        ctx.translate(q.x, q.y)
        ctx.rotate(q.rot)
        ctx.fillStyle = q.color
        if (q.shape === 'circle') {
          ctx.beginPath()
          ctx.arc(0, 0, q.size / 2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2)
        }
        ctx.restore()
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ctx.clearRect(0, 0, w, h)
    }
  }, [fireKey, count, duration, reduce])

  if (reduce) return null
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[60]" aria-hidden="true" />
}
