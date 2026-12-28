import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { ProgressBar } from '@/components/common/ProgressBar'
import { CountUp } from '@/components/common/CountUp'
import { LevelEmblem } from '@/components/progression/LevelEmblem'
import { playerSummary } from '@/lib/adaptive'
import { cn } from '@/lib/cn'
import { nextFrame } from '@/lib/frames'
import { effectiveStreak } from '@/lib/progression'
import { formatPct, formatScore, playerLevelFromXp } from '@/lib/scoring'
import { useSave } from '@/lib/store'

/** Who you are and how close the next level is. */
export function ProfileCard({ className }: { className?: string }) {
  const save = useSave()
  const lvl = playerLevelFromXp(save.stats.totalXp)
  const summary = playerSummary(save)
  const streak = effectiveStreak(save)
  const frame = nextFrame(save)
  return (
    <section className={cn('card p-4 sm:p-6 flex flex-col', className)} aria-label="Your profile">
      <div className="flex items-center gap-4">
        <LevelEmblem level={lvl.level} progress={lvl.progress} size={84} className="phone:-my-2 phone:scale-75 phone:-ml-2 phone:-mr-3" />
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-extrabold text-white truncate">{save.profile.name}</div>
          <div className="text-sm text-ink-200">{lvl.title}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-amber-300 whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={16} /> {save.stats.daysPlayed} {save.stats.daysPlayed === 1 ? 'day' : 'days'} played
            </span>
            {streak > 1 && <span className="text-ink-200 font-normal">{streak} in a row</span>}
          </div>
        </div>
      </div>

      <div className="mt-5 phone:mt-2">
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

      <dl className="mt-5 flex gap-6 text-sm phone:hidden">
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

      {frame && (
        <p className="mt-4 text-sm text-ink-200 phone:hidden">
          Next emblem frame: <strong className="text-white">{frame.def.name}</strong>. {frame.def.how} ({formatScore(frame.value)}/{frame.def.target}).
        </p>
      )}
      <Link to="/profile" className="btn-ghost mt-auto self-start -ml-3 text-sm phone:-mb-2">
        Full profile <ArrowRight size={16} />
      </Link>
    </section>
  )
}
