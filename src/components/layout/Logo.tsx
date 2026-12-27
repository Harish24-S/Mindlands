import { cn } from '@/lib/cn'

/**
 * Mindlands brand mark: three layered islands on the brand gradient, a dotted
 * trail climbing to a glowing summit node. `detail` drops the trail and
 * highlights for small renders (favicon, compact header).
 */
export function LogoMark({ size = 36, className, detail = size >= 40 }: { size?: number; className?: string; detail?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ml-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="55%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
        <linearGradient id="ml-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0b1020" stopOpacity="0" />
          <stop offset="100%" stopColor="#0b1020" stopOpacity="0.28" />
        </linearGradient>
        <radialGradient id="ml-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ml-clip">
          <rect x="4" y="4" width="56" height="56" rx="16" />
        </clipPath>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#ml-tile)" />
      <g clipPath="url(#ml-clip)">
        {detail ? (
          <>
            <path d="M20 46 C 25 37, 32 29, 38 21 C 41 17, 45 15, 48 19 C 53 26, 57 36, 60 46 Z" fill="#ffffff" fillOpacity="0.34" />
            <path d="M38 21 C 41 17, 45 15, 48 19" fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M4 52 C 8 43, 12 34, 18 30 C 21 28, 24 30, 27 34 C 30 30, 34 32, 37 38 C 40 43, 44 48, 48 52 Z" fill="#ffffff" fillOpacity="0.64" />
            <path d="M4 52 C 8 43, 12 34, 18 30 C 21 28, 24 30, 27 34 C 30 30, 34 32, 37 38 C 40 43, 44 48, 48 52 Z" fill="url(#ml-shade)" />
            <path d="M4 60 L4 51 C 12 47, 20 44, 30 46 C 40 48, 50 44, 60 48 L60 60 Z" fill="#f0fbff" />
            <path d="M4 60 L4 55 C 14 53, 22 52, 32 53 C 42 54, 52 51, 60 53 L60 60 Z" fill="#0e7490" fillOpacity="0.18" />
            <path d="M4 51 C 12 47, 20 44, 30 46 C 40 48, 50 44, 60 48" fill="none" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
            <path
              d="M12 54 C 18 50, 22 46, 24 40 C 26 36, 30 36, 34 34 C 38 32, 40 28, 44 24"
              fill="none"
              stroke="#1e1b4b"
              strokeOpacity="0.55"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="0.4 3.6"
            />
            <circle cx="44.5" cy="20.5" r="9.5" fill="url(#ml-glow)" />
            <circle cx="44.5" cy="20.5" r="4.4" fill="#ffffff" stroke="#1e1b4b" strokeOpacity="0.35" strokeWidth="1.2" />
            <circle cx="44.5" cy="20.5" r="2" fill="#22d3ee" />
          </>
        ) : (
          <>
            <path d="M18 48 C 26 34, 34 26, 42 18 C 46 14, 50 16, 53 22 C 56 30, 58 38, 60 48 Z" fill="#ffffff" fillOpacity="0.38" />
            <path d="M4 54 C 10 40, 16 32, 22 30 C 26 29, 30 34, 34 40 C 38 46, 42 50, 46 54 Z" fill="#ffffff" fillOpacity="0.68" />
            <path d="M4 60 L4 52 C 14 46, 24 44, 34 48 C 44 52, 52 46, 60 50 L60 60 Z" fill="#ffffff" />
            <circle cx="46" cy="18" r="6" fill="#ffffff" />
            <circle cx="46" cy="18" r="2.6" fill="#22d3ee" />
          </>
        )}
      </g>
    </svg>
  )
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={34} detail className="drop-shadow-[0_6px_18px_rgba(139,92,246,0.55)]" />
      {!compact && (
        <span className="font-display font-extrabold text-xl tracking-tight text-white">
          Mind<span className="text-gradient">lands</span>
        </span>
      )}
    </span>
  )
}
