import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarRange, Map as MapIcon, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSave } from '@/lib/store'
import { formatScore } from '@/lib/scoring'
import { accuracyTrend, gamePerformance, improvement, personalBests, recentChallenges } from '@/lib/trends'
import { WORLDS } from '@/lib/worlds'
import { ACCENT_CLASSES, GAME_LIST, getGame } from '@/games/registry'

const HUE: Record<string, string> = { violet: '#a78bfa', cyan: '#22d3ee', coral: '#fb7185', lime: '#a3e635', amber: '#fbbf24', blue: '#60a5fa' }

/** Tiny SVG sparkline; values 0..1. */
export function Sparkline({ values, color = '#22d3ee', height = 36, className }: { values: number[]; color?: string; height?: number; className?: string }) {
  const w = 120
  if (values.length < 2) {
    return (
      <svg width={w} height={height} className={className} aria-hidden="true">
        <line x1="0" y1={height / 2} x2={w} y2={height / 2} stroke="white" strokeOpacity="0.12" strokeDasharray="3 4" />
      </svg>
    )
  }
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 6) + 3, height - 4 - Math.max(0, Math.min(1, v)) * (height - 8)] as const)
  const d = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const area = `${d} L ${pts[pts.length - 1][0].toFixed(1)} ${height} L ${pts[0][0].toFixed(1)} ${height} Z`
  const last = pts[pts.length - 1]
  return (
    <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${color.replace('#', '')})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
    </svg>
  )
}

/** Per-game trend row: sparkline of recent accuracy + improvement vs the previous block of sessions. */
export function GameTrends({ className }: { className?: string }) {
  const save = useSave()
  return (
    <div className={cn('grid gap-3', className)}>
      {GAME_LIST.map((g) => {
        const trend = accuracyTrend(save, g.id)
        const imp = improvement(save, g.id)
        const perf = gamePerformance(save, g.id)
        const accent = ACCENT_CLASSES[g.accent]
        const Icon = g.icon
        return (
          <div key={g.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 sm:p-4 flex items-center gap-3 sm:gap-4">
            <span className={cn('size-10 rounded-xl flex items-center justify-center shrink-0 text-white bg-gradient-to-br', accent.gradient)}>
              <Icon size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-semibold text-sm truncate">{g.name}</div>
                <div className="text-xs text-ink-400 shrink-0 tabular-nums">
                  {perf.sessions} session{perf.sessions === 1 ? '' : 's'}
                  {perf.avgAccuracy !== null && ` · ${Math.round(perf.avgAccuracy * 100)}% avg`}
                </div>
              </div>
              <div className="mt-1 flex items-center gap-3">
                <Sparkline values={trend} color={HUE[g.accent] ?? '#22d3ee'} />
                <div className="text-xs leading-snug">
                  {imp ? (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 font-semibold',
                        imp.accuracyDelta > 0 ? 'text-emerald-300' : imp.accuracyDelta < 0 ? 'text-coral-300' : 'text-ink-200',
                      )}
                    >
                      {imp.accuracyDelta > 0 ? <TrendingUp size={14} /> : imp.accuracyDelta < 0 ? <TrendingDown size={14} /> : <Minus size={14} />}
                      {imp.accuracyDelta > 0 ? '+' : ''}
                      {imp.accuracyDelta} pts accuracy
                      <span className="text-ink-400 font-normal">vs your previous {imp.window}</span>
                    </span>
                  ) : trend.length ? (
                    <span className="text-ink-400">
                      {trend.length < 10 ? `${10 - trend.length} more session${10 - trend.length === 1 ? '' : 's'} until a trend` : 'Last 12 sessions'}
                    </span>
                  ) : (
                    <span className="text-ink-400">Not played yet</span>
                  )}
                  {imp && imp.scoreDelta !== 0 && (
                    <div className={cn('text-xs', imp.scoreDelta > 0 ? 'text-emerald-300/80' : 'text-ink-400')}>
                      scores {imp.scoreDelta > 0 ? 'up' : 'down'} {Math.abs(Math.round(imp.scoreDelta * 100))}% relative to your bests
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function PersonalBestList({ className }: { className?: string }) {
  const save = useSave()
  const bests = personalBests(save)
  if (!bests.length) return <p className={cn('text-sm text-ink-400', className)}>Complete a level and your best scores will appear here.</p>
  return (
    <ul className={cn('grid gap-2', className)}>
      {bests.map((b) => {
        const g = getGame(b.gameId)!
        const accent = ACCENT_CLASSES[g.accent]
        const loc = WORLDS[b.gameId].locations[Math.floor((b.level - 1) / 3)]
        return (
          <li key={b.gameId} className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <div className="min-w-0">
              <div className="font-display font-semibold text-sm truncate">{g.name}</div>
              <div className="text-xs text-ink-400 truncate">
                Level {b.level} · {loc.name} · {'★'.repeat(b.stars)}
                {'☆'.repeat(3 - b.stars)}
              </div>
            </div>
            <Link
              to={`/play/${b.gameId}/${b.level}`}
              className={cn(
                'font-display font-extrabold text-lg tabular-nums hover:underline underline-offset-4 inline-flex items-center justify-end min-h-11 min-w-11 -my-1.5',
                accent.text,
              )}
            >
              {formatScore(b.score)}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function RecentChallengeList({ className, limit = 6 }: { className?: string; limit?: number }) {
  const save = useSave()
  const items = recentChallenges(save, limit)
  if (!items.length) return <p className={cn('text-sm text-ink-400', className)}>Completed Daily Challenges, Quests and Weekly goals will be listed here.</p>
  const ICON = { daily: CalendarCheck, quest: MapIcon, weekly: CalendarRange } as const
  return (
    <ul className={cn('grid gap-2', className)}>
      {items.map((c, i) => {
        const Icon = ICON[c.kind]
        return (
          <li key={`${c.kind}-${c.at}-${i}`} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <span
              className={cn(
                'size-8 rounded-lg flex items-center justify-center shrink-0',
                c.kind === 'daily'
                  ? 'bg-amber-400/15 text-amber-300'
                  : c.kind === 'quest'
                    ? 'bg-violet-400/15 text-violet-300'
                    : 'bg-cyan-400/15 text-cyan-300',
              )}
            >
              <Icon size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-display font-semibold text-sm truncate">{c.title}</div>
              <div className="text-xs text-ink-400 truncate">{c.detail}</div>
            </div>
            <time className="text-xs text-ink-400 shrink-0" dateTime={c.at}>
              {new Date(c.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </time>
          </li>
        )
      })}
    </ul>
  )
}
