import { cn } from '@/lib/cn'

interface Props {
  value: number // 0..1
  className?: string
  color?: 'violet' | 'cyan' | 'coral' | 'lime' | 'amber'
  size?: 'sm' | 'md' | 'lg'
  label?: string
  animated?: boolean
}

const COLORS = {
  violet: 'from-violet-500 via-blue-500 to-cyan-400',
  cyan: 'from-cyan-500 to-blue-400',
  coral: 'from-coral-500 to-amber-400',
  lime: 'from-lime-400 to-emerald-400',
  amber: 'from-amber-400 to-coral-400',
}

export function ProgressBar({ value, className, color = 'violet', size = 'md', label, animated = true }: Props) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div
      className={cn('w-full rounded-full bg-white/[0.06] overflow-hidden', size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-3.5' : 'h-2.5', className)}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn(
          'h-full rounded-full bg-gradient-to-r relative',
          COLORS[color],
          animated && 'transition-[width] duration-700 ease-[var(--ease-out-expo)]',
        )}
        style={{ width: `${pct}%` }}
      >
        {animated && pct > 0 && <div className="absolute inset-0 shimmer opacity-60" />}
      </div>
    </div>
  )
}
