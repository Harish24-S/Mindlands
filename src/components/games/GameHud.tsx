import { Flame, Heart, Pause } from 'lucide-react'
import { RollingScore } from '@/components/common/RollingScore'
import { TimerRing } from '@/components/common/TimerRing'
import { cn } from '@/lib/cn'
import { comboTier } from '@/lib/fx'

interface Props {
  score: number
  combo: number
  /** 0..1 */
  progress: number
  progressLabel: string
  timer?: { fraction: number; seconds: number } | null
  lives?: { total: number; left: number }
  onPause: () => void
  pauseDisabled?: boolean
  scoreDelta?: { value: number; key: number } | null
}

export function GameHud({ score, combo, progress, progressLabel, timer, lives, onPause, pauseDisabled, scoreDelta }: Props) {
  const multiplier = 1 + 0.1 * Math.min(combo, 10)
  const tier = comboTier(combo)
  // Called out once on reaching each step, not on every answer after it.
  const call = combo === 5 ? 'On fire' : combo === 10 ? 'Unstoppable' : null
  return (
    <div
      className={cn(
        'glass relative rounded-2xl px-4 py-3 flex flex-col gap-2.5 phone:pl-3 phone:pr-1.5 phone:py-1.5',
        tier === 1 && 'shadow-[0_0_0_2px_rgba(251,191,36,.55)]',
        tier === 2 && 'shadow-[0_0_0_2px_rgba(167,139,250,.9)]',
      )}
    >
      <div className="flex items-center gap-3 phone:gap-2">
        <div className="flex-1 min-w-0">
          <div className="label phone:sr-only">Score</div>
          {/* On a phone the bar below has no room for its label, so it sits here. */}
          <div className="hidden phone:block text-xs font-medium text-ink-200 whitespace-nowrap" aria-hidden="true">
            {progressLabel}
          </div>
          <div className="relative inline-flex items-baseline gap-2">
            <span
              key={scoreDelta?.key ?? 'score'}
              className={cn('stat-value phone:text-2xl text-white', scoreDelta && scoreDelta.value > 0 && 'neon animate-[scoreTick_.35s_var(--ease-spring)]')}
            >
              <RollingScore value={score} />
            </span>
            <span className="hidden phone:inline -ml-1 text-xs text-ink-300" aria-hidden="true">
              pts
            </span>
            {scoreDelta && scoreDelta.value !== 0 && (
              <span
                key={`d-${scoreDelta.key}`}
                className={cn(
                  'absolute -right-2 phone:-right-6 -top-3 translate-x-full font-display font-bold text-sm sm:text-base animate-[floatUp_.9s_ease-out_both]',
                  scoreDelta.value > 0 ? 'text-emerald-400' : 'text-coral-400',
                )}
                aria-hidden="true"
              >
                {scoreDelta.value > 0 ? `+${scoreDelta.value}` : scoreDelta.value}
              </span>
            )}
          </div>
        </div>

        {/* Combo meter */}
        <div
          className={cn('flex flex-col items-end gap-1 transition-opacity duration-300', combo >= 2 ? 'opacity-100' : 'opacity-0 pointer-events-none')}
          aria-hidden={combo < 2}
        >
          <div
            className={cn(
              'chip phone:px-2 phone:gap-1',
              tier === 2 ? 'border-violet-300/60 bg-violet-500/30 text-white' : 'border-amber-400/40 bg-amber-400/10 text-amber-300',
            )}
          >
            <Flame key={combo} size={13} className={cn(tier === 2 ? 'fill-amber-300 text-amber-300' : 'fill-amber-300', 'animate-pop')} />
            <span className="phone:hidden">{combo} ·</span> {multiplier.toFixed(1)}×
          </div>
          <div className="flex phone:hidden gap-0.5" aria-label={`Combo ${combo} of 10`}>
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1 w-2.5 rounded-sm transition-colors duration-200',
                  i < Math.min(combo, 10) ? (tier === 2 ? 'bg-violet-300' : 'bg-amber-400') : 'bg-white/10',
                )}
              />
            ))}
          </div>
        </div>

        {lives && (
          <div className="flex items-center gap-1 phone:gap-0.5 phone:[&_svg]:size-4" aria-label={`${lives.left} of ${lives.total} lives left`} role="img">
            {Array.from({ length: lives.total }, (_, i) => (
              <Heart
                key={`${i}-${i < lives.left}`}
                size={18}
                className={i < lives.left ? 'text-coral-400 fill-coral-400' : 'text-white/20 animate-[heartLost_.5s_ease-out]'}
              />
            ))}
          </div>
        )}
        {timer && <TimerRing fraction={timer.fraction} seconds={timer.seconds} size={44} />}
        <button type="button" className="btn-icon shrink-0" onClick={onPause} disabled={pauseDisabled} aria-label="Pause game">
          <Pause size={20} />
        </button>
      </div>
      <div className="flex items-center gap-3 phone:absolute phone:inset-x-4 phone:bottom-0">
        <div
          className="flex-1 h-2.5 phone:h-1 rounded-full bg-white/[0.08] overflow-hidden relative"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={progressLabel}
        >
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-expo)]"
            style={{ width: `${Math.min(100, progress * 100)}%`, background: 'linear-gradient(90deg, var(--a2, #1191d6), var(--a1, #38d6f0))' }}
          />
        </div>
        <span className="phone:hidden text-xs text-ink-300 font-semibold tabular-nums whitespace-nowrap">{progressLabel}</span>
      </div>
      {call && (
        <div className="absolute inset-x-0 -top-6 phone:top-1/2 phone:-translate-y-1/2 z-20 flex justify-center pointer-events-none" aria-hidden="true">
          <span
            className={cn(
              'combo-call rounded-full px-5 py-1.5 font-display font-black text-lg text-ink-950',
              tier === 2 ? 'bg-gradient-to-b from-violet-300 to-cyan-300' : 'bg-gradient-to-b from-amber-200 to-amber-400',
            )}
          >
            {call}
          </span>
        </div>
      )}
    </div>
  )
}
