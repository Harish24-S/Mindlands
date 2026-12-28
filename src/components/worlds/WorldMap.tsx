import { Link } from 'react-router-dom'
import { Check, Lock, Star } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { WorldProgress } from '@/lib/worlds'

/**
 * Winding-trail world map. Pure SVG so it scales to any width; the trail
 * runs top → bottom so portrait phones get a tall, scrollable map rather
 * than a squashed landscape.
 *
 * 12 level nodes sit on a serpentine path; every third node is the start of a
 * location, marked by a signpost. Locked locations are veiled in fog.
 */

const VW = 420
const VH = 1180
const TOP = 90
const STEP = 86 // vertical distance between nodes

/** x position of node i (0-based): a gentle sine so the path meanders. */
const nodeX = (i: number) => VW / 2 + Math.sin(i * 0.95 + 0.6) * 118
const nodeY = (i: number) => TOP + i * STEP

interface Props {
  world: WorldProgress
  suggested: number
  /** Build the play link for a level. */
  href: (level: number) => string
}

export function WorldMap({ world, suggested, href }: Props) {
  const [h1, h2] = world.def.hues
  const pts = Array.from({ length: 12 }, (_, i) => [nodeX(i), nodeY(i)] as const)
  // Smooth path through nodes (Catmull-Rom → cubic bezier).
  let d = `M ${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`
  }
  const gid = `w-${world.def.id}`

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <svg viewBox={`0 0 ${VW} ${VH}`} className="w-full h-auto block" role="presentation" aria-hidden="true">
        <defs>
          <linearGradient id={`${gid}-trail`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={h1} />
            <stop offset="100%" stopColor={h2} />
          </linearGradient>
          <radialGradient id={`${gid}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={h1} stopOpacity="0.55" />
            <stop offset="100%" stopColor={h1} stopOpacity="0" />
          </radialGradient>
          <filter id={`${gid}-blur`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
          <filter id={`${gid}-soft`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <pattern id={`${gid}-dots`} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1.2" fill="white" opacity="0.08" />
          </pattern>
          <linearGradient id={`${gid}-edge`}>
            <stop offset="0" stopColor="#000" />
            <stop offset="0.16" stopColor="#fff" />
            <stop offset="0.84" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id={`${gid}-fade`} maskUnits="userSpaceOnUse" x="0" y="0" width={VW} height={VH}>
            <rect width={VW} height={VH} fill={`url(#${gid}-edge)`} />
          </mask>
        </defs>

        {/* Terrain: layered blobs per location, faded at the sides so the map has no hard edge */}
        <g mask={`url(#${gid}-fade)`}>
          {world.locations.map((l, i) => {
            const cy = nodeY(i * 3 + 1)
            const locked = l.state === 'locked'
            return (
              <g key={l.def.index} opacity={locked ? 0.35 : 1}>
                <ellipse cx={VW / 2 + (i % 2 ? 60 : -60)} cy={cy} rx={230} ry={150} fill={i % 2 ? h2 : h1} opacity="0.13" filter={`url(#${gid}-blur)`} />
                <ellipse cx={VW / 2 + (i % 2 ? -90 : 90)} cy={cy + 40} rx={150} ry={90} fill={i % 2 ? h1 : h2} opacity="0.12" filter={`url(#${gid}-blur)`} />
              </g>
            )
          })}
          <rect width={VW} height={VH} fill={`url(#${gid}-dots)`} />
        </g>

        {/* Trail (dim) + lit portion up to the frontier */}
        <path d={d} fill="none" stroke="white" strokeOpacity="0.08" strokeWidth="18" strokeLinecap="round" />
        <path d={d} fill="none" stroke="white" strokeOpacity="0.12" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
        <path
          d={d}
          fill="none"
          stroke={`url(#${gid}-trail)`}
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.max(0, (Math.min(world.completed, 11) / 11) * 100)} 100`}
          style={{ filter: `drop-shadow(0 0 8px ${h1})` }}
        />

        {/* Fog over locked locations */}
        {world.locations.map((l, i) =>
          l.state === 'locked' ? (
            <g key={`fog-${i}`} className="animate-[fogDrift_14s_ease-in-out_infinite]" style={{ animationDelay: `${i * -3}s` }}>
              <ellipse cx={VW / 2} cy={nodeY(i * 3 + 1)} rx={260} ry={120} fill="#0b1020" opacity="0.65" filter={`url(#${gid}-blur)`} />
              <ellipse cx={VW / 2 - 80} cy={nodeY(i * 3) + 20} rx={160} ry={60} fill="#1a2140" opacity="0.5" filter={`url(#${gid}-blur)`} />
              <ellipse cx={VW / 2 + 100} cy={nodeY(i * 3 + 2) - 10} rx={170} ry={60} fill="#1a2140" opacity="0.5" filter={`url(#${gid}-blur)`} />
            </g>
          ) : null,
        )}

        {/* Signposts: pinned beside the location's first node, on whichever side has room */}
        {world.locations.map((l, i) => {
          const n = i * 3
          const x = nodeX(n)
          const y = nodeY(n)
          const right = x < VW / 2
          const sx = right ? x + 44 : x - 44 - 168
          const locked = l.state === 'locked'
          return (
            <g key={`sign-${i}`} opacity={locked ? 0.65 : 1}>
              <line x1={right ? x + 30 : x - 30} y1={y} x2={right ? sx : sx + 168} y2={y} stroke="white" strokeOpacity="0.25" strokeWidth="2" />
              <g transform={`translate(${sx}, ${y - 21})`}>
                <rect
                  width="168"
                  height="42"
                  rx="10"
                  fill="#0d1226"
                  fillOpacity="0.92"
                  stroke={locked ? 'rgba(255,255,255,0.12)' : h1}
                  strokeOpacity={locked ? 1 : 0.6}
                />
                <text x="12" y="17" fill="white" fontSize="12.5" fontWeight="700" fontFamily="Outfit Variable, Inter, sans-serif" opacity={locked ? 0.6 : 1}>
                  {l.def.name}
                </text>
                <text x="12" y="32" fill="white" fontSize="9.5" fontWeight="600" opacity="0.5" fontFamily="Inter Variable, Inter, sans-serif">
                  {locked
                    ? `OPENS AFTER LEVEL ${l.def.from - 1}`
                    : l.state === 'mastered'
                      ? 'MASTERED · 9★'
                      : l.state === 'cleared'
                        ? `CLEARED · ${l.stars}★`
                        : `LEVELS ${l.def.from}–${l.def.to} · ${l.stars}★`}
                </text>
              </g>
            </g>
          )
        })}

        {/* Suggested-node glow */}
        {(() => {
          const i = suggested - 1
          return <circle cx={nodeX(i)} cy={nodeY(i)} r="54" fill={`url(#${gid}-glow)`} className="animate-[pulse-glow_2.4s_ease-in-out_infinite]" />
        })()}
      </svg>

      {/* Interactive nodes as positioned HTML (keyboard + screen-reader friendly) */}
      <ol className="absolute inset-0 m-0 p-0 list-none" aria-label={`${world.def.name} levels`}>
        {world.locations.flatMap((l) =>
          l.levels.map((lv) => {
            const i = lv.level - 1
            const x = (nodeX(i) / VW) * 100
            const y = (nodeY(i) / VH) * 100
            const isNext = lv.level === suggested && lv.unlocked
            const node = (
              <span
                className={cn(
                  'flex flex-col items-center justify-center size-12 sm:size-14 rounded-full font-display font-extrabold text-base sm:text-lg border-2 transition-transform duration-300 relative',
                  !lv.unlocked && 'bg-ink-800/90 border-white/10 text-ink-400',
                  lv.unlocked && !lv.completed && 'bg-ink-800 border-white/30 text-white group-hover:scale-110',
                  lv.completed && 'text-white group-hover:scale-110',
                  isNext && 'ring-4 ring-white/15',
                )}
                style={
                  lv.completed
                    ? { background: `linear-gradient(135deg, ${h1}, ${h2})`, borderColor: 'rgba(255,255,255,0.5)', boxShadow: `0 0 24px -4px ${h1}` }
                    : undefined
                }
              >
                {!lv.unlocked ? <Lock size={16} /> : lv.level}
                {lv.completed && lv.stars === 3 && (
                  <span className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-amber-400 text-ink-900 flex items-center justify-center shadow-[0_0_10px_rgba(251,191,36,0.8)]">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
                {lv.unlocked && (
                  <span className="absolute -bottom-4 flex gap-px" aria-hidden="true">
                    {[1, 2, 3].map((s) => (
                      <Star key={s} size={9} className={s <= lv.stars ? 'text-amber-400 fill-amber-400' : 'text-white/15'} />
                    ))}
                  </span>
                )}
              </span>
            )
            return (
              <li key={lv.level} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
                {lv.unlocked ? (
                  <Link
                    to={href(lv.level)}
                    className="group block rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/60"
                    aria-label={`Level ${lv.level}, ${l.def.name}${lv.completed ? `, ${lv.stars} of 3 stars, best ${lv.bestScore.toLocaleString()}` : isNext ? ', up next' : ''}`}
                  >
                    {node}
                    {isNext && (
                      <span className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+18px)]">
                        <span className="block whitespace-nowrap chip bg-white text-ink-900 border-transparent text-[10px] font-extrabold">UP NEXT</span>
                      </span>
                    )}
                  </Link>
                ) : (
                  <span className="block" role="img" aria-label={`Level ${lv.level}, locked — complete level ${lv.level - 1} first`}>
                    {node}
                  </span>
                )}
              </li>
            )
          }),
        )}
      </ol>
    </div>
  )
}
