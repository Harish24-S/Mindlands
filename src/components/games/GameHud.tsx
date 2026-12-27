import { Flame, Pause } from 'lucide-react'
import { TimerRing } from '@/components/common/TimerRing'
import { cn } from '@/lib/cn'
import { formatScore } from '@/lib/scoring'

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
  const hot = combo >= 5
  return (
    <div
      className={cn(
        'glass rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col gap-2.5 transition-shadow duration-500',
        hot && 'shadow-[0_0_0_1px_rgba(251,191,36,.35),0_12px_40px_-14px_rgba(251,191,36,.6)]',
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="label">Score</div>
          <div className="relative inline-flex items-baseline gap-2">
            <span
              key={scoreDelta?.key ?? 'score'}
              className={cn('stat-value text-white', scoreDelta && scoreDelta.value > 0 && 'neon animate-[scoreTick_.35s_var(--ease-spring)]')}
              aria-live="polite"
              aria-atomic="true"
            >
              {formatScore(score)}
            </span>
            {scoreDelta && scoreDelta.value !== 0 && (
              <span
                key={`d-${scoreDelta.key}`}
                className={cn(
                  'absolute -right-2 -top-3 translate-x-full font-display font-bold text-sm sm:text-base animate-[floatUp_.9s_ease-out_both]',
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
          <div className={cn('chip border-amber-400/40 bg-amber-400/10 text-amber-300', hot && 'animate-[comboGlow_1.2s_ease-in-out_infinite]')} key={combo}>
            <Flame size={13} className={cn('fill-amber-300', hot && 'animate-pulse')} /> {combo}× · {multiplier.toFixed(1)}
            {combo >= 10 ? ' · Unstoppable' : combo >= 5 ? ' · On fire' : ''}
          </div>
          <div className="hidden sm:flex gap-0.5" aria-label={`Combo ${combo} of 10`}>
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1 w-2.5 rounded-sm transition-colors duration-200',
                  i < Math.min(combo, 10) ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]' : 'bg-white/10',
                )}
              />
            ))}
          </div>
        </div>

        {lives && (
          <div className="flex items-center gap-1" aria-label={`${lives.left} of ${lives.total} lives left`} role="img">
            {Array.from({ length: lives.total }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'size-3 rounded-full transition-all duration-300',
                  i < lives.left ? 'bg-coral-400 shadow-[0_0_10px_#fb7185]' : 'bg-white/10 scale-75',
                )}
              />
            ))}
          </div>
        )}
        {timer && <TimerRing fraction={timer.fraction} seconds={timer.seconds} size={48} />}
        <button type="button" className="btn-icon shrink-0" onClick={onPause} disabled={pauseDisabled} aria-label="Pause game">
          <Pause size={20} />
        </button>
      </div>
      <div className="flex items-center gap-3">
        <div
          className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden relative"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={progressLabel}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-[width] duration-500 ease-[var(--ease-out-expo)] shadow-[0_0_12px_-2px_#22d3ee]"
            style={{ width: `${Math.min(100, progress * 100)}%` }}
          />
        </div>
        <span className="text-xs text-ink-300 font-semibold tabular-nums whitespace-nowrap">{progressLabel}</span>
      </div>
    </div>
  )
}
