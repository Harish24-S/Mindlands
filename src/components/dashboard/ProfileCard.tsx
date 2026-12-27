import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { ProgressBar } from '@/components/common/ProgressBar'
import { playerSummary } from '@/lib/adaptive'
import { cn } from '@/lib/cn'
import { effectiveStreak } from '@/lib/progression'
import { formatPct, formatScore, playerLevelFromXp } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { GAMES } from '@/games/registry'

/** Compact identity + "how you're doing" card for the dashboard. */
export function ProfileCard({ className }: { className?: string }) {
  const save = useSave()
  const lvl = playerLevelFromXp(save.stats.totalXp)
  const summary = playerSummary(save)
  const initials = save.profile.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  const focus = summary.leastPractised
  return (
    <section className={cn('card p-5 sm:p-6 flex flex-col', className)} aria-label="Your profile">
      <div className="flex items-center gap-3.5">
        <span className="size-14 rounded-2xl bg-gradient-to-br from-violet-500 via-blue-500 to-cyan-400 flex items-center justify-center font-display font-black text-xl text-white shrink-0 shadow-[0_14px_30px_-14px_rgba(139,92,246,.9)]">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="label">Your arcade</div>
          <div className="font-display text-lg font-bold text-white truncate">{save.profile.name}</div>
          <div className="text-xs text-ink-300">
            Level {lvl.level} · {lvl.title} · 🔥 {effectiveStreak(save)} day streak
          </div>
        </div>
      </div>
      <ProgressBar value={lvl.progress} size="sm" className="mt-3" label="XP progress" />
      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        <div className="rounded-xl bg-white/[0.04] py-2">
          <div className="font-display font-bold text-white tabular-nums">{summary.totalPlays}</div>
          <div className="text-[10px] uppercase tracking-wider text-ink-400">Plays</div>
        </div>
        <div className="rounded-xl bg-white/[0.04] py-2">
          <div className="font-display font-bold text-white tabular-nums">{summary.totalPlays ? formatPct(summary.overallAccuracy) : '—'}</div>
          <div className="text-[10px] uppercase tracking-wider text-ink-400">Accuracy</div>
        </div>
        <div className="rounded-xl bg-white/[0.04] py-2">
          <div className="font-display font-bold text-white tabular-nums">{formatScore(save.stats.totalXp)}</div>
          <div className="text-[10px] uppercase tracking-wider text-ink-400">XP</div>
        </div>
      </div>
      {focus && (
        <div className="mt-4 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-2.5 text-xs text-ink-200 flex items-start gap-2">
          <Sparkles size={14} className="text-cyan-300 shrink-0 mt-0.5" />
          <span>
            {focus.plays === 0 ? (
              <>
                You haven't tried <strong className="text-white">{GAMES[focus.gameId].name}</strong> yet — it's in today's quest.
              </>
            ) : (
              <>
                <strong className="text-white">{GAMES[focus.gameId].name}</strong> is your least-practised skill ({focus.daysSincePlayed}d) — the quest brings
                it back.
              </>
            )}
          </span>
        </div>
      )}
      <Link to="/profile" className="btn-ghost mt-auto self-start -ml-3 text-sm">
        Full profile <ArrowRight size={16} />
      </Link>
    </section>
  )
}
