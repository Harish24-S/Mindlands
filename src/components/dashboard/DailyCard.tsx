import { Link } from 'react-router-dom'
import { CalendarDays, Check, Play } from 'lucide-react'
import { Stars } from '@/components/common/Stars'
import { cn } from '@/lib/cn'
import { usePlayInView } from '@/hooks/usePlayInView'
import { GameScene } from './GameScene'
import { formatDateLong, getDailyChallenge, todayKey } from '@/lib/dailyChallenge'
import { formatScore } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { GAMES } from '@/games/registry'

export function DailyCard({ className }: { className?: string }) {
  const save = useSave()
  const date = todayKey()
  const ch = getDailyChallenge(date)
  const game = GAMES[ch.gameId]
  const ref = usePlayInView<HTMLElement>()
  const rec = save.daily[date]
  const done = Boolean(rec?.completedAt)
  const config = game.getLevel(ch.level)
  const Icon = game.icon
  return (
    <section
      ref={ref}
      className={cn('scene-host relative overflow-hidden rounded-3xl daily-card p-5 sm:p-6 bg-[var(--card)]', `accent-${game.accent}`, className)}
      aria-labelledby="daily-title"
    >
      <div className="daily-scene" aria-hidden="true">
        <GameScene gameId={game.id} />
      </div>
      <div className="daily-body">
        <div className="flex items-center justify-between gap-3">
          <div className="absolute top-0 left-0 chip border-transparent bg-ink-950/60 text-white">
            <CalendarDays size={13} /> Daily Challenge
          </div>
          {done && (
            <span className="absolute top-0 right-0 chip border-transparent bg-emerald-400 text-ink-900">
              <Check size={13} /> Done today
            </span>
          )}
        </div>
        <div className="text-sm text-ink-200">{formatDateLong(date)}</div>
        <h2 id="daily-title" className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1 flex items-center gap-2.5">
          <Icon size={26} style={{ color: 'var(--a1)' }} /> {game.name}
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
          <Link to={`/play/${ch.gameId}/daily?date=${date}`} className="btn-arcade">
            <Play size={16} className="fill-current" /> {done ? 'Beat your best' : 'Play today’s challenge'}
          </Link>
        </div>
      </div>
    </section>
  )
}
