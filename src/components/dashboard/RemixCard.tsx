import { Link } from 'react-router-dom'
import { Lock, Play, Shuffle } from 'lucide-react'
import { cn } from '@/lib/cn'
import { todayKey } from '@/lib/dailyChallenge'
import { MODIFIERS } from '@/lib/modifiers'
import { weeklyRemix } from '@/lib/remix'
import { useSave } from '@/lib/store'
import { completedWeeks, formatWeekRange, weekStart } from '@/lib/weekly'
import { GAMES } from '@/games/registry'

/** The level a finished week opens. Shows the latest one earned until this week's is ready. */
export function RemixCard() {
  const save = useSave()
  const current = weeklyRemix(save, weekStart(todayKey()))
  const earned = completedWeeks(save)[0]
  const remix = current.open || !earned ? current : weeklyRemix(save, earned.week)
  const game = GAMES[remix.gameId]
  const mod = MODIFIERS[remix.modifier]
  return (
    <section className={cn('card p-5 flex items-center gap-4', `accent-${game.accent}`)} aria-labelledby="remix-title">
      <span className={cn('game-icon size-12', !remix.open && 'opacity-50')}>{remix.open ? <Shuffle size={22} /> : <Lock size={20} />}</span>
      <div className="min-w-0 flex-1">
        <h2 id="remix-title" className="font-display text-lg font-bold text-white leading-tight">
          Weekly Remix: {game.name} with {mod.name}
        </h2>
        <p className="text-sm text-ink-200 mt-0.5">
          {remix.open ? `${mod.rules[remix.gameId]} Yours to keep, from ${formatWeekRange(remix.week)}.` : 'Opens when all three weekly goals are done.'}
        </p>
      </div>
      {remix.open && (
        <Link to={remix.to} className="btn-arcade shrink-0" aria-label={`Play the Weekly Remix: ${game.name} with ${mod.name}`}>
          <Play size={16} className="fill-current" /> Play
        </Link>
      )}
    </section>
  )
}
