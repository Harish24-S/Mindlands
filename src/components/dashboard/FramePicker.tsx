import { Lock } from 'lucide-react'
import { Fold } from '@/components/common/Fold'
import { ProgressBar } from '@/components/common/ProgressBar'
import { LevelEmblem } from '@/components/progression/LevelEmblem'
import { cn } from '@/lib/cn'
import { FRAMES, activeFrame, ownedFrames, ownsFrame } from '@/lib/frames'
import { playerLevelFromXp } from '@/lib/scoring'
import { store, useSave } from '@/lib/store'

/** Choose an earned emblem frame; locked ones show how far along they are. */
export function FramePicker() {
  const save = useSave()
  const lvl = playerLevelFromXp(save.stats.totalXp)
  const active = activeFrame(save)
  return (
    <Fold
      id="frames"
      title="Emblem frames"
      summary={`${ownedFrames(save).length} of ${FRAMES.length}`}
      intro="A new look for your level badge. Earned by playing, and yours for good."
    >
      <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {FRAMES.map((f) => {
          const owned = ownsFrame(save, f)
          const on = active.id === f.id
          const value = Math.min(f.target, f.value(save))
          return (
            <li key={f.id}>
              <button
                type="button"
                disabled={!owned}
                aria-pressed={on}
                onClick={() => store.setProfile({ frame: f.id })}
                className={cn(
                  'w-full h-full rounded-2xl border p-3 flex flex-col items-center text-center transition-colors',
                  on
                    ? 'border-cyan-300 bg-cyan-400/10'
                    : owned
                      ? 'border-white/10 bg-white/[0.03] hover:border-white/30'
                      : 'border-white/[0.06] bg-transparent',
                )}
              >
                <span className={cn('relative', !owned && 'opacity-45 saturate-50')} aria-hidden="true">
                  <LevelEmblem level={lvl.level} progress={1} size={64} frame={f} />
                </span>
                <span className="font-display font-bold text-white mt-2 flex items-center gap-1">
                  {!owned && <Lock size={12} aria-hidden="true" />} {f.name}
                </span>
                {owned ? (
                  <span className="text-xs text-ink-200 mt-0.5">{on ? 'In use' : 'Use this'}</span>
                ) : (
                  <>
                    <span className="text-xs text-ink-200 mt-0.5 leading-snug">{f.how}</span>
                    <span className="w-full mt-auto pt-2 block">
                      <ProgressBar value={value / f.target} size="sm" color="amber" label={`${f.name}: ${value} of ${f.target}`} />
                      <span className="block text-xs text-ink-200 tabular-nums mt-1">
                        {value}/{f.target}
                      </span>
                    </span>
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </Fold>
  )
}
