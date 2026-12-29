import type { GameId } from '@/types'
import { GAME_IDS } from '@/types'
import { codeToSeed, seedToCode } from './random'
import { LEVELS_PER_GAME } from './scoring'

/**
 * Shareable score cards, drawn on a canvas so they work offline, with no
 * backend and no third-party service. Native sharing uses the Web Share API
 * (with the image when the browser allows files); otherwise the text + link
 * is copied to the clipboard and the image can be downloaded.
 */

export type ShareKind = 'daily' | 'best' | 'perfect' | 'achievement' | 'result' | 'weekly'

export interface ShareCardData {
  kind: ShareKind
  /** Big headline, e.g. "New personal best". */
  headline: string
  /** Game or achievement name. */
  title: string
  /** Secondary line, e.g. "Level 7 · Static Canyon". */
  subtitle?: string
  score?: number
  stars?: 0 | 1 | 2 | 3
  accuracy?: number
  /** Challenge identifier (shown on the card; also included in the share text). */
  code?: string
  url: string
  /** Accent colours. */
  accent: [string, string]
  /** Optional 1–3 small stat chips. */
  chips?: { label: string; value: string }[]
}

// ---- Challenge codes -------------------------------------------------------

const GAME_PREFIX: Record<GameId, string> = { 'focus-finder': 'FF', 'memory-matrix': 'MM', 'pattern-pulse': 'PP', 'switch-sprint': 'SS' }
const PREFIX_GAME = Object.fromEntries(Object.entries(GAME_PREFIX).map(([g, p]) => [p, g])) as Record<string, GameId>

/** `FF7-K3Q9Z` → anyone can replay level 7 of Focus Finder with the same seed. */
export function challengeCode(gameId: GameId, level: number, seed: number): string {
  return `${GAME_PREFIX[gameId]}${level}-${seedToCode(seed).toUpperCase()}`
}

export function parseChallengeCode(raw: string): { gameId: GameId; level: number; seed: number } | null {
  const m = raw
    .trim()
    .toUpperCase()
    .match(/^([A-Z]{2})(\d{1,2})-([0-9A-Z]{1,8})$/)
  if (!m) return null
  const gameId = PREFIX_GAME[m[1]]
  const level = Number(m[2])
  const seed = codeToSeed(m[3].toLowerCase())
  if (!gameId || !GAME_IDS.includes(gameId) || level < 1 || level > LEVELS_PER_GAME || seed === null) return null
  return { gameId, level, seed }
}

export function challengeUrl(origin: string, gameId: GameId, level: number, seed: number): string {
  return `${origin}/play/${gameId}/${level}?seed=${seedToCode(seed)}&challenge=1`
}

// ---- Canvas rendering -----------------------------------------------------

const W = 1200
const H = 630

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.45
    const x = cx + Math.cos(a) * rr
    const y = cy + Math.sin(a) * rr
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

/** Draw the card onto a canvas (1200×630). Fonts fall back gracefully if the app fonts aren't loaded. */
export function drawShareCard(canvas: HTMLCanvasElement, d: ShareCardData) {
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const display = '"Outfit Variable", Outfit, "Inter Variable", Inter, system-ui, sans-serif'
  const body = '"Inter Variable", Inter, system-ui, sans-serif'

  // Background: deep navy with two accent glows.
  ctx.fillStyle = '#070a16'
  ctx.fillRect(0, 0, W, H)
  const g1 = ctx.createRadialGradient(180, 120, 0, 180, 120, 620)
  g1.addColorStop(0, d.accent[0] + 'aa')
  g1.addColorStop(1, 'transparent')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, W, H)
  const g2 = ctx.createRadialGradient(1050, 560, 0, 1050, 560, 620)
  g2.addColorStop(0, d.accent[1] + '99')
  g2.addColorStop(1, 'transparent')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, W, H)
  // Dot grid
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  for (let x = 24; x < W; x += 28) for (let y = 24; y < H; y += 28) ctx.fillRect(x, y, 2, 2)

  // Card panel
  roundRect(ctx, 56, 56, W - 112, H - 112, 36)
  ctx.fillStyle = 'rgba(12,16,34,0.78)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.stroke()

  // Accent bar
  const bar = ctx.createLinearGradient(96, 0, 420, 0)
  bar.addColorStop(0, d.accent[0])
  bar.addColorStop(1, d.accent[1])
  ctx.fillStyle = bar
  roundRect(ctx, 96, 96, 140, 8, 4)
  ctx.fill()

  // Headline
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = `600 26px ${body}`
  ctx.textBaseline = 'top'
  ctx.fillText(d.headline.toUpperCase(), 96, 124)

  // Title
  ctx.fillStyle = '#ffffff'
  ctx.font = `800 64px ${display}`
  ctx.fillText(fit(ctx, d.title, 720), 96, 164)
  if (d.subtitle) {
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.font = `500 28px ${body}`
    ctx.fillText(fit(ctx, d.subtitle, 720), 96, 244)
  }

  // Score block (right)
  if (typeof d.score === 'number') {
    ctx.textAlign = 'right'
    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    ctx.font = `600 22px ${body}`
    ctx.fillText('SCORE', W - 96, 124)
    const sg = ctx.createLinearGradient(760, 0, W - 96, 0)
    sg.addColorStop(0, d.accent[0])
    sg.addColorStop(1, d.accent[1])
    ctx.fillStyle = sg
    ctx.font = `900 96px ${display}`
    ctx.fillText(d.score.toLocaleString(), W - 96, 150)
    ctx.textAlign = 'left'
  }

  // Stars
  if (typeof d.stars === 'number') {
    for (let i = 0; i < 3; i++) {
      drawStar(ctx, 118 + i * 56, 330, 22)
      ctx.fillStyle = i < d.stars ? '#fbbf24' : 'rgba(255,255,255,0.14)'
      ctx.fill()
      if (i < d.stars) {
        ctx.shadowColor = 'rgba(251,191,36,0.6)'
        ctx.shadowBlur = 18
        ctx.fill()
        ctx.shadowBlur = 0
      }
    }
  }

  // Chips
  const chips = d.chips ?? []
  let cx = typeof d.stars === 'number' ? 300 : 96
  for (const c of chips) {
    ctx.font = `600 22px ${body}`
    const label = `${c.label.toUpperCase()}  ${c.value}`
    const w = ctx.measureText(label).width + 44
    roundRect(ctx, cx, 306, w, 48, 24)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillText(label, cx + 22, 318)
    cx += w + 14
  }

  // Challenge code
  if (d.code) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.font = `600 20px ${body}`
    ctx.fillText('PLAY THE SAME CHALLENGE', 96, 392)
    roundRect(ctx, 96, 420, 420, 60, 16)
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    ctx.fill()
    ctx.strokeStyle = d.accent[0] + '88'
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.font = `800 36px ${display}`
    ctx.fillText(d.code, 118, 431)
  }

  // Footer brand
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = `800 30px ${display}`
  ctx.fillText('Mindlands', 96, H - 118)
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.font = `500 20px ${body}`
  ctx.fillText('Explore your mind, one level at a time · personal bests, not a leaderboard', 96, H - 84)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.font = `600 22px ${body}`
  ctx.fillText(d.url.replace(/^https?:\/\//, '').split('?')[0], W - 96, H - 110)
  ctx.textAlign = 'left'
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1)
  return t + '…'
}

export async function renderShareCardBlob(d: ShareCardData): Promise<Blob | null> {
  if (typeof document === 'undefined') return null
  try {
    if ('fonts' in document) await (document as Document & { fonts: FontFaceSet }).fonts.ready
  } catch {
    /* fonts are optional */
  }
  const canvas = document.createElement('canvas')
  drawShareCard(canvas, d)
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
}

export function shareText(d: ShareCardData): string {
  const parts = [`${d.headline} — ${d.title}`]
  if (d.subtitle) parts.push(d.subtitle)
  if (typeof d.score === 'number')
    parts.push(`Score ${d.score.toLocaleString()}${typeof d.stars === 'number' ? ` · ${'★'.repeat(d.stars)}${'☆'.repeat(3 - d.stars)}` : ''}`)
  if (typeof d.accuracy === 'number') parts.push(`Accuracy ${Math.round(d.accuracy * 100)}%`)
  if (d.code) parts.push(`Challenge code: ${d.code}`)
  return parts.join('\n')
}

export type ShareOutcome = 'shared' | 'copied' | 'downloaded' | 'failed'

/**
 * Share a card: native share with image when supported, then native share
 * text-only, then clipboard copy of text + link. Never throws.
 */
export async function shareCard(d: ShareCardData, opts: { download?: boolean } = {}): Promise<ShareOutcome> {
  const text = shareText(d)
  const nav = navigator as Navigator & { share?: (x: ShareData) => Promise<void>; canShare?: (x: ShareData) => boolean }
  const blob = await renderShareCardBlob(d)
  if (opts.download && blob) {
    downloadBlob(blob, `mindlands-${d.kind}.png`)
    return 'downloaded'
  }
  if (blob && nav.share && nav.canShare) {
    const file = new File([blob], `mindlands-${d.kind}.png`, { type: 'image/png' })
    const payload: ShareData = { title: 'Mindlands', text, url: d.url, files: [file] }
    if (nav.canShare(payload)) {
      try {
        await nav.share(payload)
        return 'shared'
      } catch {
        /* cancelled — fall through */
      }
    }
  }
  if (nav.share && (!nav.canShare || nav.canShare({ title: 'Mindlands', text, url: d.url }))) {
    try {
      await nav.share({ title: 'Mindlands', text, url: d.url })
      return 'shared'
    } catch {
      /* cancelled — fall through */
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${d.url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    URL.revokeObjectURL(a.href)
    a.remove()
  }, 1000)
}
