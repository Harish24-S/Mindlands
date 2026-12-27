import { Lock } from 'lucide-react'
import { ACHIEVEMENT_MAP } from '@/lib/achievements'
import { cn } from '@/lib/cn'
import { AchievementIcon } from './AchievementIcon'

const METAL = {
  bronze: { a: '#f6b26b', b: '#b4651f', c: '#7a3f0c', glow: 'rgba(246,178,107,0.55)' },
  silver: { a: '#f3f6ff', b: '#aab3cc', c: '#6b7490', glow: 'rgba(200,210,240,0.55)' },
  gold: { a: '#fff1a8', b: '#f5b301', c: '#a66b00', glow: 'rgba(251,191,36,0.65)' },
} as const

interface Props {
  id: string
  unlocked: boolean
  size?: number
  className?: string
  /** Play the unlock animation. */
  animate?: boolean
}

/** Shield-shaped badge drawn in SVG with a metal ring per tier. Locked badges are muted with a lock. */
export function AchievementBadge({ id, unlocked, size = 56, className, animate = false }: Props) {
  const def = ACHIEVEMENT_MAP[id]
  const tier = def?.tier ?? 'bronze'
  const m = METAL[tier]
  const gid = `badge-${id}`
  return (
    <span
      className={cn(
        'relative inline-flex items-center justify-center shrink-0 sheen rounded-2xl',
        animate && 'animate-[badgeIn_.8s_var(--ease-spring)_both]',
        className,
      )}
      style={{ width: size, height: size, filter: unlocked ? `drop-shadow(0 6px 18px ${m.glow})` : 'grayscale(1) opacity(.55)' }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0">
        <defs>
          <linearGradient id={`${gid}-ring`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={m.a} />
            <stop offset="55%" stopColor={m.b} />
            <stop offset="100%" stopColor={m.c} />
          </linearGradient>
          <linearGradient id={`${gid}-face`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1c2544" />
            <stop offset="100%" stopColor="#0d1326" />
          </linearGradient>
          <radialGradient id={`${gid}-shine`} cx="30%" cy="20%" r="70%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* shield */}
        <path d="M32 3 L55 11 V30 C55 44 45 55 32 61 C19 55 9 44 9 30 V11 Z" fill={`url(#${gid}-ring)`} />
        <path d="M32 8 L50 14.5 V30 C50 41 42 50 32 55 C22 50 14 41 14 30 V14.5 Z" fill={`url(#${gid}-face)`} />
        <path d="M32 8 L50 14.5 V30 C50 41 42 50 32 55 C22 50 14 41 14 30 V14.5 Z" fill={`url(#${gid}-shine)`} />
        {/* tier pips */}
        {Array.from({ length: tier === 'gold' ? 3 : tier === 'silver' ? 2 : 1 }, (_, i) => (
          <circle key={i} cx={32 + (i - (tier === 'gold' ? 1 : tier === 'silver' ? 0.5 : 0)) * 6} cy={50} r={1.6} fill={m.a} />
        ))}
      </svg>
      <span className="relative text-white" style={{ marginTop: -size * 0.08 }}>
        {unlocked ? <AchievementIcon id={id} size={Math.round(size * 0.36)} /> : <Lock size={Math.round(size * 0.3)} className="text-ink-300" />}
      </span>
    </span>
  )
}
