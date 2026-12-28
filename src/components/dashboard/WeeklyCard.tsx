import { Link } from 'react-router-dom'
import { CalendarRange, Check, Trophy } from 'lucide-react'
import { cn } from '@/lib/cn'
import { todayKey } from '@/lib/dailyChallenge'
import { useSave } from '@/lib/store'
import { WEEKLY_BONUS_XP, WEEKLY_GOAL_XP, ensureWeekly, formatWeekRange, weekStart, weeklyProgress } from '@/lib/weekly'
import { ShareButton } from '@/components/common/ShareButton'

/**
 * This week's three optional goals. Progress is the player's own. No countdown, no "last chance" — just the week's date range.
 */
export function WeeklyCard({ className, compact = false }: { className?: string; compact?: boolean }) {
  const save = useSave()
  const week = weekStart(todayKey())
  const rec = ensureWeekly(save, week)
  const goals = weeklyProgress(save, week, rec)
  const done = goals.filter((g) => g.done).length
  const all = goals.length > 0 && done === goals.length

  return (
    <section
      className={cn('card card-edge relative overflow-hidden p-5 sm:p-6', className)}
      style={{ ['--edge-color' as string]: 'rgb(34 211 238 / 0.6)' }}
      aria-labelledby="weekly-title"
    >
      <div className="absolute -top-20 -right-16 size-64 rounded-full bg-cyan-500/15 blur-3xl" aria-hidden="true" />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label flex items-center gap-1.5">
              <CalendarRange size={12} className="shrink-0" />
              <span>
                Weekly<span className="phone:hidden"> challenge</span> · {formatWeekRange(week)}
              </span>
            </div>
            <h2 id="weekly-title" className="font-display text-xl font-bold text-white mt-0.5">
              {all ? 'Week complete — nicely done' : done === 0 ? 'Three optional goals' : `${done} of ${goals.length} goals done`}
            </h2>
          </div>
          <div className="flex items-center gap-1" aria-hidden="true">
            {goals.map((g) => (
              <span key={g.goal.id} className={cn('size-2.5 rounded-full', g.done ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,.8)]' : 'bg-white/15')} />
            ))}
          </div>
        </div>

        <ol className="mt-4 grid gap-2">
          {goals.map((g) => (
            <li
              key={g.goal.id}
              className={cn(
                'rounded-2xl border p-3 flex items-center gap-3',
                g.done ? 'border-cyan-400/30 bg-cyan-400/[0.07]' : 'border-white/[0.06] bg-white/[0.02]',
              )}
            >
              <span
                className={cn(
                  'size-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-extrabold tabular-nums',
                  g.done ? 'bg-cyan-400 text-ink-900' : 'bg-white/[0.06] text-ink-200',
                )}
              >
                {g.done ? <Check size={16} strokeWidth={3} /> : `${g.count}/${g.goal.target}`}
              </span>
              <div className="min-w-0 flex-1">
                <div className={cn('font-display font-semibold text-sm leading-tight', g.done ? 'text-white' : 'text-ink-100')}>{g.title}</div>
                {!compact && <div className="text-xs text-ink-400 mt-0.5 leading-snug">{g.def.description}</div>}
                {!g.done && (
                  <div className="mt-1.5 h-1 rounded-full bg-white/[0.06] overflow-hidden" aria-hidden="true">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-[width] duration-700"
                      style={{ width: `${(g.count / g.goal.target) * 100}%` }}
                    />
                  </div>
                )}
              </div>
              <span className="text-xs text-ink-400 shrink-0">+{WEEKLY_GOAL_XP} XP</span>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-ink-300 flex items-center gap-1.5">
            <Trophy size={12} className="text-amber-300" /> All three: +{WEEKLY_BONUS_XP} XP and the Weekly Remix. Entirely optional.
          </p>
          {all ? (
            <ShareButton
              size="sm"
              data={{
                kind: 'weekly',
                headline: 'Weekly challenge complete',
                title: formatWeekRange(week),
                subtitle: goals.map((g) => g.title).join(' · '),
                url: `${window.location.origin}/progress`,
                accent: ['#22d3ee', '#3b82f6'],
              }}
            />
          ) : (
            compact && (
              <Link to="/progress#weekly" className="link">
                Details
              </Link>
            )
          )}
        </div>
      </div>
    </section>
  )
}
