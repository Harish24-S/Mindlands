import { Link } from 'react-router-dom'
import { ArrowRight, Flame } from 'lucide-react'
import { ProgressBar } from '@/components/common/ProgressBar'
import { CountUp } from '@/components/common/CountUp'
import { LevelEmblem } from '@/components/progression/LevelEmblem'
import { playerSummary } from '@/lib/adaptive'
import { cn } from '@/lib/cn'
import { effectiveStreak } from '@/lib/progression'
import { formatPct, formatScore, playerLevelFromXp } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { GAMES } from '@/games/registry'

/** Who you are and how close the next level is. */
export function ProfileCard({ className }: { className?: string }) {
  const save = useSave()
  const lvl = playerLevelFromXp(save.stats.totalXp)
  const summary = playerSummary(save)
  const streak = effectiveStreak(save)
  const focus = summary.leastPractised
  return (
    <section className={cn('card p-5 sm:p-6 flex flex-col', className)} aria-label="Your profile">
      <div className="flex items-center gap-4">
        <LevelEmblem level={lvl.level} progress={lvl.progress} size={84} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-extrabold text-white truncate">{save.profile.name}</div>
          <div className="text-sm text-ink-200">{lvl.title}</div>
          <div className={cn('mt-1.5 flex items-center gap-1.5 text-sm font-semibold', streak > 0 ? 'text-amber-300' : 'text-ink-300')}>
            <Flame size={16} className={cn(streak > 0 && 'fill-amber-400/60')} /> {streak} day streak
          </div>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-semibold text-white tabular-nums">
            <CountUp value={lvl.current} format={formatScore} /> <span className="text-ink-300 font-normal">/ {formatScore(lvl.needed)} XP</span>
          </span>
          <span className="text-ink-200 tabular-nums">
            {formatScore(lvl.needed - lvl.current)} to level {lvl.level + 1}
          </span>
        </div>
        <ProgressBar value={lvl.progress} size="lg" color="amber" className="mt-2" label="XP progress" />
      </div>

      <dl className="mt-5 flex gap-6 text-sm">
        <div>
          <dt className="text-ink-300">Plays</dt>
          <dd className="font-display text-lg font-bold text-white tabular-nums">{summary.totalPlays}</dd>
        </div>
        <div>
          <dt className="text-ink-300">Accuracy</dt>
          <dd className="font-display text-lg font-bold text-white tabular-nums">{summary.totalPlays ? formatPct(summary.overallAccuracy) : '—'}</dd>
        </div>
        <div>
          <dt className="text-ink-300">Badges</dt>
          <dd className="font-display text-lg font-bold text-white tabular-nums">{Object.keys(save.achievements).length}</dd>
        </div>
      </dl>

      {focus && (
        <p className="mt-4 text-sm text-ink-200">
          {focus.plays === 0 ? (
            <>
              You haven't tried <strong className="text-white">{GAMES[focus.gameId].name}</strong> yet. It's in today's quest.
            </>
          ) : (
            <>
              <strong className="text-white">{GAMES[focus.gameId].name}</strong> could use some practice. Today's quest brings it back.
            </>
          )}
        </p>
      )}
      <Link to="/profile" className="btn-ghost mt-auto self-start -ml-3 text-sm">
        Full profile <ArrowRight size={16} />
      </Link>
    </section>
  )
}
