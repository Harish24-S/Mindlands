import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Infinity as InfinityIcon, Play, Star } from 'lucide-react'
import { cn } from '@/lib/cn'
import { gameStars, isEndlessUnlocked, levelKey } from '@/lib/progression'
import { LEVELS_PER_GAME, TIER_COLORS, formatScore, tierForLevel } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ACCENT_CLASSES } from '@/games/registry'
import { recommendedLevel } from '@/lib/adaptive'
import type { GameDefinition } from '@/games/types'
import { GameArt } from './GameArt'

const EDGE: Record<string, string> = {
  violet: 'rgb(139 92 246 / 0.55)',
  cyan: 'rgb(34 211 238 / 0.55)',
  coral: 'rgb(251 113 133 / 0.55)',
  lime: 'rgb(163 230 53 / 0.55)',
}
const HEX: Record<string, string> = { violet: '#a78bfa', cyan: '#22d3ee', coral: '#fb7185', lime: '#a3e635' }

function Ring({ value, color, size = 64, label }: { value: number; color: string; size?: number; label: string }) {
  const r = (size - 8) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={6} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, value))}
          style={{ transition: 'stroke-dashoffset .9s var(--ease-out-expo)', filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display font-extrabold text-sm text-white tabular-nums">
        {Math.round(value * 100)}%
      </span>
    </div>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function GameCard({ game, compact = false, headingLevel = 3 }: { game: GameDefinition<any>; compact?: boolean; headingLevel?: 2 | 3 }) {
  const Heading: 'h2' | 'h3' = headingLevel === 2 ? 'h2' : 'h3'
  const save = useSave()
  const reduce = useReducedMotion()
  const ref = useRef<HTMLAnchorElement>(null)
  const accent = ACCENT_CLASSES[game.accent]
  const stars = gameStars(save, game.id)
  const best = save.stats.perGame[game.id].bestScore
  const done = Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1).filter((l) => (save.levels[levelKey(game.id, l)]?.completions ?? 0) > 0).length
  const endless = isEndlessUnlocked(save, game.id)
  const rec = recommendedLevel(save, game.id)
  const Icon = game.icon

  // Subtle 3D tilt that follows the pointer (desktop only, motion-safe).
  const onMove = (e: React.MouseEvent) => {
    if (reduce || !ref.current || !window.matchMedia('(pointer: fine)').matches) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `perspective(900px) rotateX(${-y * 5}deg) rotateY(${x * 6}deg) translateY(-4px)`
  }
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = ''
  }

  return (
    <Link
      ref={ref}
      to={done === 0 || endless ? `/play/${game.id}` : `/play/${game.id}/${rec.level}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{ ['--edge-color' as string]: EDGE[game.accent], transition: 'transform .25s ease, box-shadow .3s ease, border-color .3s ease' }}
      className={cn(
        'card card-edge group relative overflow-hidden flex flex-col will-change-transform',
        compact ? 'p-4' : 'p-5 sm:p-6',
        'hover:border-white/[0.14]',
      )}
      aria-label={`${game.name}: ${game.category}. ${done} of ${LEVELS_PER_GAME} levels complete.`}
    >
      {/* glow + art */}
      <div
        className={cn(
          'absolute -top-20 -right-20 size-56 rounded-full blur-3xl opacity-30 group-hover:opacity-55 transition-opacity duration-500 bg-gradient-to-br',
          accent.gradient,
        )}
        aria-hidden="true"
      />
      <div className="absolute -right-3 -top-3 opacity-70 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500" aria-hidden="true">
        <GameArt gameId={game.id} size={compact ? 96 : 124} />
      </div>

      <div className="relative flex items-start gap-3.5 pr-24">
        <span
          className={cn('size-12 rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br text-white shadow-lg', accent.gradient)}
          style={{ boxShadow: `0 10px 30px -10px ${HEX[game.accent]}` }}
        >
          <Icon size={24} />
        </span>
        <div className="min-w-0">
          <Heading className="font-display text-xl font-extrabold text-white leading-tight">{game.name}</Heading>
          <div className={cn('text-[11px] font-bold uppercase tracking-[0.14em] mt-1', accent.text)}>{game.category}</div>
        </div>
      </div>
      {!compact && <p className="relative text-sm text-ink-300 mt-3 pr-20 line-clamp-2">{game.tagline}</p>}

      <div className="relative mt-4 flex items-center gap-4">
        <Ring value={done / LEVELS_PER_GAME} color={HEX[game.accent]} label={`${done} of ${LEVELS_PER_GAME} levels complete`} />
        <div className="flex-1 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-ink-400">Levels</div>
            <div className="font-display font-bold text-white tabular-nums">
              {done}
              <span className="text-ink-400 font-semibold">/{LEVELS_PER_GAME}</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-ink-400">Stars</div>
            <div className="font-display font-bold text-white tabular-nums flex items-center gap-1">
              <Star size={12} className="text-amber-400 fill-amber-400" /> {stars}
              <span className="text-ink-400 font-semibold">/{LEVELS_PER_GAME * 3}</span>
            </div>
          </div>
          <div className="col-span-2">
            <div className="text-[10px] uppercase tracking-wider text-ink-400">Best score</div>
            <div className="font-display font-bold text-white tabular-nums">{best ? formatScore(best) : '—'}</div>
          </div>
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-3">
        <span className={cn('chip', endless ? 'border-coral-400/40 bg-coral-400/10 text-coral-300' : TIER_COLORS[tierForLevel(rec.level)])}>
          {endless ? (
            <>
              <InfinityIcon size={12} /> Endless unlocked
            </>
          ) : rec.reason === 'step-up' ? (
            `↑ Ready for Lv ${rec.level}`
          ) : rec.reason === 'step-back' ? (
            `↓ Consolidate Lv ${rec.level}`
          ) : (
            `${tierForLevel(rec.level)} · Lv ${rec.level}`
          )}
        </span>
        <span className={cn('btn text-sm px-4 min-h-10 text-white bg-gradient-to-r shadow-lg group-hover:brightness-110 transition', accent.gradient)}>
          <Play size={14} className="fill-current" /> {done === 0 ? 'Play' : endless ? 'Continue' : `Level ${rec.level}`}
        </span>
      </div>
    </Link>
  )
}
