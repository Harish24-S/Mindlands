import { cn } from '@/lib/cn'

interface Props {
  /** 0..1 remaining */
  fraction: number
  seconds: number
  size?: number
  className?: string
  label?: string
}

/** Circular countdown. Colour shifts to coral under 25% — and the number pulses, so colour isn't the only cue. */
export function TimerRing({ fraction, seconds, size = 56, className, label = 'Time remaining' }: Props) {
  const r = (size - 8) / 2
  const c = 2 * Math.PI * r
  const f = Math.max(0, Math.min(1, fraction))
  const urgent = f < 0.25
  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="timer"
      aria-label={`${label}: ${seconds} seconds`}
    >
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={5} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={urgent ? '#fb7185' : '#22d3ee'}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - f)}
          style={{
            transition: 'stroke-dashoffset 120ms linear, stroke 300ms',
            filter: urgent ? 'drop-shadow(0 0 6px #fb7185)' : 'drop-shadow(0 0 6px rgba(34,211,238,.6))',
          }}
        />
      </svg>
      <span className={cn('absolute font-display font-bold tabular-nums', size >= 56 ? 'text-base' : 'text-xs', urgent && 'text-coral-400 animate-pulse')}>
        {seconds}
      </span>
    </div>
  )
}
