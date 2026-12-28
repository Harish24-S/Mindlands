import { Link } from 'react-router-dom'
import { Check, Lock } from 'lucide-react'
import { Fold } from '@/components/common/Fold'
import { cn } from '@/lib/cn'
import { useSave } from '@/lib/store'
import { allWorlds, locationsOpened, nextWorldUnlock } from '@/lib/worlds'
import { GAMES } from '@/games/registry'

/** Every world's four locations, and what opens next. */
export function WorldUnlocks() {
  const save = useSave()
  return (
    <Fold id="worlds" title="Worlds" summary={`${locationsOpened(save)}/16 locations`}>
      <ul className="grid md:grid-cols-2 gap-x-8 gap-y-6">
        {allWorlds(save).map((w) => {
          const next = nextWorldUnlock(save, w.def.id)
          return (
            <li key={w.def.id} className={`accent-${GAMES[w.def.id].accent}`}>
              <div className="flex items-baseline justify-between gap-3">
                <Link
                  to={`/worlds/${w.def.id}`}
                  className="font-display font-bold text-white hover:underline underline-offset-4 inline-flex items-center min-h-11 -my-2"
                >
                  {w.def.name}
                </Link>
                <span className="text-sm text-ink-200 tabular-nums">{w.completed}/12 levels</span>
              </div>
              <ol className="mt-2.5 grid grid-cols-4 gap-1.5">
                {w.locations.map((l) => {
                  const locked = l.state === 'locked'
                  const done = l.state === 'cleared' || l.state === 'mastered'
                  return (
                    <li key={l.def.index} className="min-w-0">
                      <span className="block h-2 rounded-full bg-white/[0.08] overflow-hidden" aria-hidden="true">
                        <span className="block h-full rounded-full" style={{ width: `${(l.completed / 3) * 100}%`, background: 'var(--a1)' }} />
                      </span>
                      <span className={cn('mt-1.5 flex items-start gap-1 text-xs leading-tight', locked ? 'text-ink-300' : 'text-ink-100')}>
                        {locked ? <Lock size={11} className="mt-px shrink-0" /> : done ? <Check size={12} className="shrink-0" /> : null}
                        <span>
                          {l.def.name}
                          <span className="sr-only">{locked ? ', locked' : done ? ', cleared' : `, open, ${l.completed} of 3 levels cleared`}</span>
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ol>
              <p className="mt-2 text-sm text-ink-200">
                {next
                  ? `Clear ${next.levelsToGo} more ${next.levelsToGo === 1 ? 'level' : 'levels'} ${next.kind === 'location' ? `to open ${next.def.name}` : `in any world to unlock the ${next.def.name} modifier`}.`
                  : w.explored
                    ? 'Fully explored. Endless is open.'
                    : 'Every location is open.'}
              </p>
            </li>
          )
        })}
      </ul>
    </Fold>
  )
}
