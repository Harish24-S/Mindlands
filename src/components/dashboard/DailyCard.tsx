import { Link } from 'react-router-dom'
import { CalendarDays, Check, Play } from 'lucide-react'
import { Stars } from '@/components/common/Stars'
import { cn } from '@/lib/cn'
import { formatDateLong, getDailyChallenge, todayKey } from '@/lib/dailyChallenge'
import { formatScore } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'

export function DailyCard({ className }: { className?: string }) {
  const save = useSave()
  const date = todayKey()
  const ch = getDailyChallenge(date)
  const game = GAMES[ch.gameId]
  const accent = ACCENT_CLASSES[game.accent]
  const rec = save.daily[date]
  const done = Boolean(rec?.completedAt)
  const config = game.getLevel(ch.level)
  const Icon = game.icon
  return (
    <section className={cn('card relative overflow-hidden p-5 sm:p-6', className)} aria-labelledby="daily-title">
      <div className={cn('absolute inset-0 opacity-[0.18] bg-gradient-to-br', accent.gradient)} aria-hidden="true" />
      <div className="absolute -bottom-10 -right-10 size-44 rounded-full border-[18px] border-white/[0.04]" aria-hidden="true" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <div className="chip border-white/15 bg-white/10 text-white">
            <CalendarDays size={13} /> Daily Challenge
          </div>
          {done && (
            <span className="chip border-emerald-400/40 bg-emerald-400/15 text-emerald-300">
              <Check size={13} /> Done today
            </span>
          )}
        </div>
        <div className="text-xs text-ink-200 mt-3">{formatDateLong(date)}</div>
        <h2 id="daily-title" className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1 flex items-center gap-2.5">
          <Icon size={26} className={accent.text} /> {game.name}
        </h2>
        <p className="text-sm text-ink-200 mt-1">
          {config.name} · <span className="text-ink-300">{config.summary}</span>
        </p>
        <div className="mt-5 flex items-center justify-between gap-3 flex-wrap">
          {rec ? (
            <div className="flex items-center gap-3">
              <div>
                <div className="label">Your best</div>
                <div className="font-display text-xl font-bold text-white tabular-nums">{formatScore(rec.bestScore)}</div>
              </div>
              <Stars value={rec.stars} size={18} />
            </div>
          ) : (
            <div className="text-sm text-ink-200">Same puzzle for everyone today. One shot at full XP — replays still count for your best.</div>
          )}
          <Link to={`/play/${ch.gameId}/daily?date=${date}`} className="btn-primary">
            <Play size={16} className="fill-white" /> {done ? 'Beat your best' : 'Play today’s challenge'}
          </Link>
        </div>
      </div>
    </section>
  )
}
