import { useId } from 'react'
import { cn } from '@/lib/cn'
import { activeFrame, type FrameDef } from '@/lib/frames'
import { useSave } from '@/lib/store'

/** The player's level as a hexagonal badge; the outline fills as XP approaches the next level. */
export function LevelEmblem({
  level,
  progress,
  size = 76,
  className,
  frame,
}: {
  level: number
  progress: number
  size?: number
  className?: string
  /** Show a particular frame instead of the player's own. */
  frame?: FrameDef
}) {
  const id = useId()
  const save = useSave()
  const f = frame ?? activeFrame(save)
  const hex = 'M50 5 L89 27.5 V72.5 L50 95 L11 72.5 V27.5Z'
  return (
    <span
      className={cn('relative inline-flex items-center justify-center shrink-0', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Player level ${level}`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={f.core[0]} />
            <stop offset="100%" stopColor={f.core[1]} />
          </linearGradient>
        </defs>
        <path d={hex} fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="7" strokeLinejoin="round" />
        <path
          d={hex}
          fill="none"
          stroke={f.ring}
          strokeWidth="7"
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - Math.max(0, Math.min(1, progress)) * 100}
          style={{ transition: 'stroke-dashoffset .9s var(--ease-out-expo)' }}
        />
        <path d="M50 17 L78.5 33.5 V66.5 L50 83 L21.5 66.5 V33.5Z" fill={`url(#${id})`} strokeLinejoin="round" />
        <path d="M50 17 L78.5 33.5 L50 50 L21.5 33.5Z" fill="#fff" opacity="0.14" />
      </svg>
      <span className="relative font-display font-black text-white tabular-nums" style={{ fontSize: size * 0.32 }}>
        {level}
      </span>
    </span>
  )
}
