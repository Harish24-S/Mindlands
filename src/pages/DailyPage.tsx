import { Link, Navigate, useParams } from 'react-router-dom'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Play, Share2 } from 'lucide-react'
import { DailyCard } from '@/components/dashboard/DailyCard'
import { ChallengeCodeEntry } from '@/components/common/ChallengeCodeEntry'
import { Stars } from '@/components/common/Stars'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useShare } from '@/hooks/useShare'
import { cn } from '@/lib/cn'
import { addDays, formatDateLong, formatDateShort, getDailyChallenge, isValidDateKey, todayKey } from '@/lib/dailyChallenge'
import { formatScore } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'

export function DailyPage() {
  const { date: dateParam } = useParams()
  const save = useSave()
  const today = todayKey()
  const date = isValidDateKey(dateParam) && dateParam <= today ? dateParam : today
  const badParam = dateParam !== undefined && date !== dateParam
  const isToday = date === today
  const ch = getDailyChallenge(date)
  const game = GAMES[ch.gameId]
  const accent = ACCENT_CLASSES[game.accent]
  const rec = save.daily[date]
  const { share, copied } = useShare()
  usePageMeta({
    title: isToday ? 'Daily Challenge' : `Daily Challenge · ${formatDateLong(date)}`,
    description: 'One featured brain-training challenge every day. Everyone gets the same puzzle — play it, save your best and share your score card.',
    path: isToday ? '/daily' : `/daily/${date}`,
    noIndex: !isToday,
  })

  // Last 14 days history
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, -i))
  const completedCount = Object.values(save.daily).filter((d) => d.completedAt).length
  const Icon = game.icon

  if (badParam) return <Navigate to="/daily" replace />
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 phone:gap-4">
      <header>
        <div className="label">Shared challenge</div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Daily Challenge</h1>
        <p className="text-ink-300 mt-2 max-w-2xl">
          One featured challenge per day, generated from the date so every player gets the identical puzzle. Full XP is awarded once, on the day. Your results
          stay on this device — there's no global leaderboard.
        </p>
      </header>

      {isToday ? (
        <DailyCard />
      ) : (
        <section className="card p-6 relative overflow-hidden">
          <div className={cn('absolute inset-0 opacity-[0.14] bg-gradient-to-br', accent.gradient)} aria-hidden="true" />
          <div className="relative">
            <div className="chip border-white/15 bg-white/10 text-white">
              <CalendarDays size={13} /> {formatDateLong(date)}
            </div>
            <h2 className="font-display text-2xl font-extrabold text-white mt-3 flex items-center gap-2">
              <Icon size={24} className={accent.text} /> {game.name} · {game.getLevel(ch.level).name}
            </h2>
            <p className="text-sm text-ink-200 mt-1">A past challenge — playable for fun and personal bests (replay XP only).</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {rec && (
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl font-bold text-white">{formatScore(rec.bestScore)}</span>
                  <Stars value={rec.stars} size={16} />
                </div>
              )}
              <Link to={`/play/${ch.gameId}/daily?date=${date}`} className="btn-primary">
                <Play size={16} className="fill-white" /> Play this challenge
              </Link>
              <Link to="/daily" className="btn-secondary">
                Today's challenge
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="flex items-center justify-between">
        <Link to={`/daily/${addDays(date, -1)}`} className="btn-ghost text-sm" aria-label={`${formatDateShort(addDays(date, -1))}, previous day`}>
          <ChevronLeft size={16} /> {formatDateShort(addDays(date, -1))}
        </Link>
        <button
          type="button"
          className="btn-secondary text-sm phone:px-3.5"
          onClick={() =>
            share({
              title: 'Mindlands Daily Challenge',
              text: rec
                ? `Mindlands Daily Challenge ${date} — ${game.name}: ${formatScore(rec.bestScore)} pts ${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)}. Can you beat it?`
                : `Try today's Mindlands Daily Challenge — ${game.name}. Same puzzle for everyone.`,
              url: `${window.location.origin}/daily/${date}`,
            })
          }
        >
          <Share2 size={16} /> {copied ? 'Link copied!' : 'Share challenge'}
        </button>
        {!isToday ? (
          <Link
            to={addDays(date, 1) === today ? '/daily' : `/daily/${addDays(date, 1)}`}
            className="btn-ghost text-sm"
            aria-label={`${formatDateShort(addDays(date, 1))}, next day`}
          >
            {formatDateShort(addDays(date, 1))} <ChevronRight size={16} />
          </Link>
        ) : (
          <span className="w-24 phone:w-0" />
        )}
      </div>

      <ChallengeCodeEntry />

      <section className="card p-5 sm:p-6 phone:p-3">
        <div className="flex items-center justify-between mb-4 phone:px-1">
          <div>
            <div className="label">History</div>
            <h2 className="font-display text-xl font-bold text-white">
              {completedCount} daily challenge{completedCount === 1 ? '' : 's'} completed
            </h2>
          </div>
        </div>
        <ul className="grid grid-cols-7 gap-1 sm:gap-2" aria-label="Last 14 days">
          {days
            .slice()
            .reverse()
            .map((d) => {
              const r = save.daily[d]
              const c = getDailyChallenge(d)
              const G = GAMES[c.gameId].icon
              return (
                <li key={d}>
                  <Link
                    to={d === today ? '/daily' : `/daily/${d}`}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-xl border px-0.5 py-2.5 min-h-12 text-center transition-colors',
                      r?.completedAt
                        ? 'border-emerald-400/40 bg-emerald-400/10'
                        : r
                          ? 'border-amber-400/30 bg-amber-400/[0.06]'
                          : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]',
                      d === date && 'ring-1 ring-cyan-400/50',
                    )}
                    aria-label={`${formatDateShort(d)}: ${r?.completedAt ? `completed, ${r.bestScore} points` : r ? 'attempted' : 'not played'}`}
                  >
                    <span className="flex flex-col sm:flex-row sm:gap-1 text-xs text-ink-300 leading-tight">
                      {formatDateShort(d)
                        .split(' ')
                        .map((part) => (
                          <span key={part}>{part}</span>
                        ))}
                    </span>
                    <G size={14} className="text-ink-200" />
                    {r?.completedAt ? <Check size={12} className="text-emerald-400" /> : <span className="size-3" />}
                  </Link>
                </li>
              )
            })}
        </ul>
      </section>
    </div>
  )
}
