import { Star } from 'lucide-react'
import { cn } from '@/lib/cn'

interface Props {
  value: 0 | 1 | 2 | 3 | number
  size?: number
  className?: string
  animated?: boolean
}

export function Stars({ value, size = 18, className, animated = false }: Props) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} role="img" aria-label={`${value} of 3 stars`}>
      {[1, 2, 3].map((i) => {
        const on = i <= value
        return (
          <Star
            key={i}
            width={size}
            height={size}
            className={cn(on ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.7)]' : 'text-white/15', animated && on && 'animate-pop')}
            style={animated && on ? { animationDelay: `${(i - 1) * 180 + 200}ms`, animationFillMode: 'both' } : undefined}
          />
        )
      })}
    </span>
  )
}
