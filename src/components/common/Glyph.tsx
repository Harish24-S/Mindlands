import { memo } from 'react'

interface GlyphProps {
  variant: string
  color?: string
  size?: number | string
  className?: string
  /** rotation in degrees (used by Pattern Pulse) */
  rotate?: number
  /** 0..1 scale (used by Pattern Pulse size patterns) */
  scale?: number
  title?: string
}

const ARROW_ROT: Record<string, number> = {
  'arrow-up': 0,
  'arrow-ur': 45,
  'arrow-right': 90,
  'arrow-dr': 135,
  'arrow-down': 180,
  'arrow-dl': 225,
  'arrow-left': 270,
  'arrow-ul': 315,
}

function star(cx: number, cy: number, r: number, n = 5, inner = 0.45) {
  const pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner
    const a = (Math.PI / n) * i - Math.PI / 2
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

function polygon(cx: number, cy: number, r: number, n: number, offset = -Math.PI / 2) {
  const pts: string[] = []
  for (let i = 0; i < n; i++) {
    const a = offset + (2 * Math.PI * i) / n
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

/**
 * All in-game symbols are drawn procedurally in SVG — no image assets.
 * The viewBox is 0 0 100 100.
 */
export const Glyph = memo(function Glyph({ variant, color = 'currentColor', size = 40, className, rotate = 0, scale = 1, title }: GlyphProps) {
  let body: React.ReactNode = null
  let extraRotate = 0
  const stroke = color
  switch (variant) {
    case 'circle':
      body = <circle cx={50} cy={50} r={34} fill={color} />
      break
    case 'square':
      body = <rect x={18} y={18} width={64} height={64} rx={10} fill={color} />
      break
    case 'triangle':
      body = <polygon points={polygon(50, 56, 40, 3)} fill={color} strokeLinejoin="round" stroke={color} strokeWidth={6} />
      break
    case 'diamond':
      body = <rect x={24} y={24} width={52} height={52} rx={8} fill={color} transform="rotate(45 50 50)" />
      break
    case 'star':
      body = <polygon points={star(50, 52, 40)} fill={color} stroke={color} strokeWidth={4} strokeLinejoin="round" />
      break
    case 'hexagon':
      body = <polygon points={polygon(50, 50, 38, 6, 0)} fill={color} stroke={color} strokeWidth={5} strokeLinejoin="round" />
      break
    case 'heart':
      body = (
        <path d="M50 86 C22 66 12 52 12 36 C12 24 21 16 32 16 C40 16 46 20 50 27 C54 20 60 16 68 16 C79 16 88 24 88 36 C88 52 78 66 50 86 Z" fill={color} />
      )
      break
    case 'plus':
      body = (
        <g fill={color}>
          <rect x={40} y={14} width={20} height={72} rx={6} />
          <rect x={14} y={40} width={72} height={20} rx={6} />
        </g>
      )
      break
    case 'pentagon':
      body = <polygon points={polygon(50, 52, 40, 5)} fill={color} stroke={color} strokeWidth={5} strokeLinejoin="round" />
      break
    case 'ring':
      body = <circle cx={50} cy={50} r={30} fill="none" stroke={stroke} strokeWidth={14} />
      break
    case 'cross':
      body = (
        <g fill={color} transform="rotate(45 50 50)">
          <rect x={40} y={14} width={20} height={72} rx={6} />
          <rect x={14} y={40} width={72} height={20} rx={6} />
        </g>
      )
      break
    case 'arrow':
    case 'arrow-up':
    case 'arrow-ur':
    case 'arrow-right':
    case 'arrow-dr':
    case 'arrow-down':
    case 'arrow-dl':
    case 'arrow-left':
    case 'arrow-ul':
      extraRotate = ARROW_ROT[variant] ?? 0
      body = (
        <g fill="none" stroke={stroke} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 84 V20" />
          <path d="M24 44 L50 18 L76 44" />
        </g>
      )
      break
    case 'b':
    case 'd':
    case 'p':
    case 'q': {
      // Build from a stem + bowl so mirrored/flipped forms are exact look-alikes.
      const flipX = variant === 'd' || variant === 'q'
      const flipY = variant === 'p' || variant === 'q'
      const t = `translate(50 50) scale(${flipX ? -1 : 1} ${flipY ? -1 : 1}) translate(-50 -50)`
      body = (
        <g transform={t} fill="none" stroke={stroke} strokeWidth={13} strokeLinecap="round">
          <path d="M32 14 V84" />
          <circle cx={54} cy={62} r={21} />
        </g>
      )
      break
    }
    case 'tee-0':
    case 'tee-90':
    case 'tee-180':
    case 'tee-270':
      extraRotate = Number(variant.split('-')[1])
      body = (
        <g fill="none" stroke={stroke} strokeWidth={14} strokeLinecap="round">
          <path d="M20 22 H80" />
          <path d="M50 22 V82" />
        </g>
      )
      break
    case 'ell-0':
    case 'ell-90':
    case 'ell-180':
    case 'ell-270':
      extraRotate = Number(variant.split('-')[1])
      body = (
        <g fill="none" stroke={stroke} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round">
          <path d="M34 18 V80 H78" />
        </g>
      )
      break
    default:
      body = <circle cx={50} cy={50} r={30} fill={color} />
  }
  const rot = rotate + extraRotate
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <g transform={`rotate(${rot} 50 50) translate(50 50) scale(${scale}) translate(-50 -50)`}>{body}</g>
    </svg>
  )
})
