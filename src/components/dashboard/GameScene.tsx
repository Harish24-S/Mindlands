import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { GameId } from '@/types'

/**
 * Each game's world as an illustrated banner: a landscape in the game's own colours with a
 * miniature of the game being played in it. At rest it is a still picture; it plays when an
 * ancestor `.scene-host` is hovered, focused or carries `data-play` (see "Game scenes" in index.css).
 */
export function GameScene({ gameId, className }: { gameId: GameId; className?: string }) {
  return (
    <svg
      className={cn('game-scene block w-full h-full', className)}
      viewBox="0 0 400 170"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      focusable="false"
    >
      {SCENES[gameId]}
    </svg>
  )
}

const Sky = ({ id, from, mid, to }: { id: string; from: string; mid: string; to: string }) => (
  <>
    <defs>
      <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0%" stopColor={from} />
        <stop offset="55%" stopColor={mid} />
        <stop offset="100%" stopColor={to} />
      </linearGradient>
    </defs>
    <rect width="400" height="170" fill={`url(#sky-${id})`} />
  </>
)

/** Three layered ridges: the same land shape as the logo, re-coloured per world. */
const Hills = ({ a, b, c }: { a: string; b: string; c: string }) => (
  <>
    <path d="M0 118 C50 92 92 96 140 112 S236 134 288 106 S366 88 400 100 V170 H0Z" fill={a} />
    <path d="M0 138 C64 118 108 126 168 136 S290 148 336 128 S384 120 400 124 V170 H0Z" fill={b} />
    <path d="M0 156 C80 142 140 150 208 156 S340 160 400 146 V170 H0Z" fill={c} />
  </>
)

const DIAMOND = 'M0 -13 L13 0 L0 13 L-13 0Z'
const STAR = 'M0 -14 L4 -5 L14 -4 L6.5 2.5 L9 13 L0 7.5 L-9 13 L-6.5 2.5 L-14 -4 L-4 -5Z'

const SCENES: Record<GameId, ReactNode> = {
  // A lantern beam sweeps drifting signals and stops on the one that matters.
  'focus-finder': (
    <>
      <Sky id="ff" from="#0891b2" mid="#0e5f9e" to="#1e3a8a" />
      <circle cx="330" cy="34" r="16" fill="#cffafe" opacity="0.9" />
      <circle cx="330" cy="34" r="26" fill="#cffafe" opacity="0.18" />
      <g fill="#e0f2fe" opacity="0.55">
        <circle cx="58" cy="46" r="10" />
        <circle cx="120" cy="82" r="9" />
        <circle cx="176" cy="36" r="10" />
        <circle cx="288" cy="86" r="10" />
        <circle cx="86" cy="106" r="7" />
        <rect x="140" y="50" width="17" height="17" rx="4" transform="rotate(12 148 58)" />
        <rect x="24" y="74" width="16" height="16" rx="4" transform="rotate(-10 32 82)" />
        <rect x="258" y="28" width="17" height="17" rx="4" transform="rotate(8 266 36)" />
      </g>
      <g transform="translate(222 70)">
        <path className="sc-target" d={STAR} fill="#fde047" transform="scale(1.15)" />
      </g>
      <g className="sc-beam">
        <circle cx="222" cy="70" r="30" fill="#ffffff" opacity="0.14" />
        <circle cx="222" cy="70" r="30" fill="none" stroke="#ffffff" strokeWidth="3" />
        <path d="M222 34 V44 M222 96 V106 M186 70 H196 M248 70 H258" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      </g>
      <Hills a="#155e9e" b="#12407f" c="#0b2a5c" />
    </>
  ),
  // Stones in an echoing hall light up one after another.
  'memory-matrix': (
    <>
      <Sky id="mm" from="#a855f7" mid="#6d3fd6" to="#3730a3" />
      <circle cx="62" cy="38" r="20" fill="#f5d0fe" opacity="0.85" />
      <circle cx="70" cy="33" r="18" fill="#8b48e8" />
      <g fill="#f5d0fe" opacity="0.7">
        <circle cx="120" cy="24" r="1.8" />
        <circle cx="352" cy="30" r="2.2" />
        <circle cx="372" cy="62" r="1.6" />
        <circle cx="28" cy="84" r="1.8" />
      </g>
      <Hills a="#5b34b8" b="#43269a" c="#2c1a72" />
      <g>
        {Array.from({ length: 10 }, (_, i) => {
          const x = 122 + (i % 5) * 42
          const y = 16 + Math.floor(i / 5) * 40
          const step = [5, 1, 7, 4].indexOf(i)
          return (
            <g key={i}>
              <rect x={x} y={y + 4} width="35" height="33" rx="9" fill="#24135f" opacity="0.55" />
              <rect x={x} y={y} width="35" height="33" rx="9" fill="#7c5ce6" stroke="#c4b5fd" strokeOpacity="0.45" />
              {step >= 0 && (
                <g className="sc-lit" style={{ ['--i' as string]: step }}>
                  <rect x={x} y={y} width="35" height="33" rx="9" fill="#fdf4ff" />
                  <text x={x + 17.5} y={y + 22.5} textAnchor="middle" fontSize="16" fontWeight="800" fill="#6d28d9" fontFamily="'Outfit Variable', sans-serif">
                    {step + 1}
                  </text>
                </g>
              )}
            </g>
          )
        })}
      </g>
    </>
  ),
  // Beads on a garden string pulse left to right until the missing one drops in.
  'pattern-pulse': (
    <>
      <Sky id="pp" from="#fb923c" mid="#f4516c" to="#9d1a5c" />
      <circle cx="200" cy="112" r="52" fill="#fde68a" opacity="0.9" />
      <circle cx="200" cy="112" r="70" fill="#fde68a" opacity="0.18" />
      <Hills a="#c22a5e" b="#8f1d56" c="#5e123f" />
      <path d="M30 52 C90 78 130 78 200 66 S320 48 372 66" fill="none" stroke="#fff7ed" strokeOpacity="0.75" strokeWidth="2.5" />
      {[
        [62, 64, 0],
        [130, 74, 1],
        [200, 66, 0],
        [268, 57, 1],
      ].map(([x, y, kind], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g className="sc-bead" style={{ ['--i' as string]: i }}>
            {kind ? <path d={DIAMOND} transform="scale(1.45)" fill="#4c0f3a" /> : <circle r="17" fill="#ffffff" />}
          </g>
        </g>
      ))}
      <g transform="translate(336 57)">
        <circle r="18" fill="#5e123f" fillOpacity="0.45" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="6 5" />
        <text className="sc-question" y="7" textAnchor="middle" fontSize="20" fontWeight="800" fill="#ffffff" fontFamily="'Outfit Variable', sans-serif">
          ?
        </text>
        <circle className="sc-answer" r="17" fill="#ffffff" />
      </g>
    </>
  ),
  // A runner switches tracks when the signal flips.
  'switch-sprint': (
    <>
      <Sky id="ss" from="#84cc16" mid="#16a34a" to="#0f5c4d" />
      <g fill="#ecfccb" opacity="0.8">
        <rect x="24" y="34" width="44" height="12" rx="6" />
        <rect x="44" y="25" width="26" height="12" rx="6" />
        <rect x="334" y="22" width="40" height="11" rx="5.5" />
      </g>
      <Hills a="#12804a" b="#0d6146" c="#073d38" />
      <g fill="none" strokeLinecap="round">
        <path d="M22 62 H120 C166 62 174 112 220 112 H378" stroke="#052e2b" strokeOpacity="0.45" strokeWidth="20" />
        <path d="M22 62 H378" stroke="#052e2b" strokeOpacity="0.45" strokeWidth="20" />
        <path d="M22 62 H378" stroke="#ecfccb" strokeOpacity="0.35" strokeWidth="2.5" strokeDasharray="10 12" />
        <path d="M22 62 H120 C166 62 174 112 220 112 H378" stroke="#ecfccb" strokeOpacity="0.85" strokeWidth="2.5" strokeDasharray="10 12" />
      </g>
      <g transform="translate(166 34)">
        <g className="sc-signal">
          <rect x="-26" y="-14" width="52" height="28" rx="9" fill="#ffffff" />
          <circle cx="-11" r="7" fill="#f43f5e" />
          <rect x="4" y="-7" width="14" height="14" rx="3.5" fill="#16a34a" />
        </g>
      </g>
      <g className="sc-runner">
        <circle r="13" fill="#ffffff" />
        <circle r="7" fill="#f43f5e" />
      </g>
    </>
  ),
}
