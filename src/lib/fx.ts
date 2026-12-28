/**
 * Reward particles. One full-screen canvas shared by the whole app, created on first use.
 * It draws only while something is in flight, never touches React state and never takes pointer events.
 */

type Shape = 'spark' | 'star' | 'dot'
interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  ttl: number
  size: number
  rot: number
  vr: number
  color: string
  shape: Shape
}

export interface BurstOptions {
  colors?: string[]
  count?: number
  /** Launch speed in px per frame at 60fps. */
  power?: number
  shape?: Shape
  size?: number
}

const MAX_PARTICLES = 220
const GRAVITY = 0.16

let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let parts: Particle[] = []
let raf = 0
let last = 0

/** Same two switches the rest of the app honours: the system setting and the in-app toggle. */
export function motionReduced(): boolean {
  if (typeof window === 'undefined') return true
  return document.documentElement.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function ensureCanvas(): boolean {
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:65'
    ctx = canvas.getContext('2d')
    document.body.appendChild(canvas)
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.round(window.innerWidth * dpr)
  const h = Math.round(window.innerHeight * dpr)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  return ctx !== null
}

function drawStar(c: CanvasRenderingContext2D, r: number) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const d = i % 2 ? r * 0.45 : r
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d)
  }
  c.closePath()
  c.fill()
}

function frame(t: number) {
  if (!ctx) return
  const dt = Math.min(3, (t - last) / 16.67 || 1)
  last = t
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  parts = parts.filter((p) => (p.life += dt * 16.67) < p.ttl)
  for (const p of parts) {
    p.vy += GRAVITY * dt
    p.vx *= 0.97 ** dt
    p.vy *= 0.97 ** dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.rot += p.vr * dt
    const k = 1 - p.life / p.ttl
    ctx.save()
    ctx.globalAlpha = Math.min(1, k * 1.6)
    ctx.translate(p.x, p.y)
    ctx.fillStyle = p.color
    if (p.shape === 'spark') {
      ctx.rotate(Math.atan2(p.vy, p.vx))
      ctx.fillRect(-p.size * 1.6 * k, -p.size * 0.22, p.size * 3.2 * k, p.size * 0.44)
    } else if (p.shape === 'star') {
      ctx.rotate(p.rot)
      drawStar(ctx, p.size * (0.5 + k * 0.5))
    } else {
      ctx.beginPath()
      ctx.arc(0, 0, p.size * 0.5 * k, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  if (parts.length) raf = requestAnimationFrame(frame)
  else {
    raf = 0
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  }
}

/** Burst from an element's edge (so the element itself stays readable) or from a point. */
export function burst(at: Element | { x: number; y: number } | null | undefined, options: BurstOptions = {}) {
  if (!at || motionReduced() || document.hidden || !ensureCanvas()) return
  const { colors = ['#34d399', '#a7f3d0', '#ffffff'], count = 12, power = 5, shape = 'spark', size = 7 } = options
  let x: number
  let y: number
  let radius = 0
  if (at instanceof Element) {
    const r = at.getBoundingClientRect()
    x = r.left + r.width / 2
    y = r.top + r.height / 2
    radius = Math.min(r.width, r.height) * 0.42
  } else {
    x = at.x
    y = at.y
  }
  const n = Math.min(count, MAX_PARTICLES - parts.length)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5
    const v = power * (0.55 + Math.random() * 0.7)
    parts.push({
      x: x + Math.cos(a) * radius,
      y: y + Math.sin(a) * radius,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - power * 0.25,
      life: 0,
      ttl: 420 + Math.random() * 320,
      size: size * (0.7 + Math.random() * 0.6),
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: colors[i % colors.length],
      shape,
    })
  }
  if (!raf && parts.length) {
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
}

export type ComboTier = 0 | 1 | 2
export const comboTier = (combo: number): ComboTier => (combo >= 10 ? 2 : combo >= 5 ? 1 : 0)

/** A correct answer on the board. Escalates with the combo in two steps, then stops growing. */
const TILE_BURST: Record<ComboTier, BurstOptions> = {
  0: { count: 10, power: 4 },
  1: { count: 14, power: 5, colors: ['#fbbf24', '#fde68a', '#ffffff'] },
  2: { count: 18, power: 6, colors: ['#a78bfa', '#22d3ee', '#fbbf24', '#ffffff'] },
}
export function burstTile(index: number, combo: number) {
  burst(document.querySelector(`[data-board] [data-idx="${index}"]`), TILE_BURST[comboTier(combo)])
}

export const GOLD = ['#fbbf24', '#fde68a', '#ffffff']
