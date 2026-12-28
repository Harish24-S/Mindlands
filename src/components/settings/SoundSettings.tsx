import { useId, type ReactNode } from 'react'
import { AudioWaveform, MousePointerClick, Play, Volume2, VolumeX } from 'lucide-react'
import { GAME_LIST } from '@/games/registry'
import { audioSupported, playSound } from '@/lib/audio'
import { cn } from '@/lib/cn'
import { store, usePreferences } from '@/lib/store'
import { Toggle } from './Toggle'

export function VolumeSlider({
  label,
  value,
  onChange,
  onRelease,
  disabled,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  /** Fires once the player lets go, so a preview plays once instead of machine-gunning. */
  onRelease?: () => void
  disabled?: boolean
}) {
  const id = useId()
  const pct = Math.round(value * 100)
  return (
    <div className={cn('flex items-center gap-3 sm:gap-4', disabled && 'opacity-45')}>
      <label htmlFor={id} className="w-16 sm:w-28 shrink-0 text-sm font-semibold text-ink-100">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        disabled={disabled}
        aria-valuetext={`${pct}%`}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onRelease}
        onKeyUp={(e) => {
          if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') onRelease?.()
        }}
        className="volume-slider min-w-0 flex-1 min-w-0"
        style={{ ['--fill' as string]: `${pct}%` }}
      />
      <span className="w-11 text-right text-sm text-ink-200 tabular-nums" aria-hidden="true">
        {pct}%
      </span>
    </div>
  )
}

function Block({ children, off }: { children: ReactNode; off?: boolean }) {
  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3', off && 'opacity-60')}>{children}</div>
  )
}

export function SoundSettings() {
  const p = usePreferences()
  const supported = audioSupported()
  const set = store.setPreferences
  const preview = () => playSound('confirm')
  const fxReady = p.sound && p.effects

  return (
    <section className="card p-4 sm:p-6" aria-labelledby="sound-title" id="sound">
      <div className="flex items-center gap-4">
        <span
          className={cn(
            'size-14 rounded-2xl flex items-center justify-center shrink-0 transition-colors',
            p.sound ? 'accent-violet game-icon' : 'bg-white/[0.06] text-ink-300',
          )}
        >
          {p.sound ? <Volume2 size={26} /> : <VolumeX size={26} />}
        </span>
        <div className="flex-1 min-w-0">
          <h2 id="sound-title" className="font-display text-xl font-extrabold text-white">
            Sound
          </h2>
          <p className="text-sm text-ink-200">Off until you turn it on. Every game plays fully without it.</p>
        </div>
      </div>

      {!supported && <p className="mt-4 text-sm text-amber-300">This browser can't play generated sound. Everything still works silently.</p>}

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
        <Block>
          <Toggle
            bare
            checked={p.sound}
            disabled={!supported}
            onChange={(v) => set({ sound: v })}
            label="All sound"
            description="Mutes or unmutes everything. Same as the speaker button at the top."
            icon={p.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          />
          <VolumeSlider label="Master" value={p.volume} disabled={!p.sound} onChange={(volume) => set({ volume })} onRelease={preview} />
        </Block>

        <Block off={!p.sound}>
          <Toggle
            bare
            checked={p.effects}
            disabled={!p.sound}
            onChange={(v) => set({ effects: v })}
            label="Sound effects"
            description="Taps, answers, countdowns and rewards."
            icon={<MousePointerClick size={18} />}
          />
          <VolumeSlider label="Effects" value={p.effectsVolume} disabled={!fxReady} onChange={(effectsVolume) => set({ effectsVolume })} onRelease={preview} />
          <div className="pt-1">
            <div className="text-sm font-semibold text-ink-100 mb-2">Hear each game's correct answer</div>
            <div className="flex flex-wrap gap-2.5 phone:grid phone:grid-cols-2 phone:gap-2 phone:[&>button]:px-1 max-[374px]:[&_svg]:hidden" data-sound="none">
              {GAME_LIST.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={!fxReady}
                  onClick={() => [0, 2, 4].forEach((step, i) => window.setTimeout(() => playSound('correct', { game: g.id, step }), i * 190))}
                  className={cn('btn-arcade min-h-11 px-3.5 text-sm disabled:opacity-40 disabled:pointer-events-none', `accent-${g.accent}`)}
                >
                  <Play size={13} className="fill-current" /> {g.name}
                </button>
              ))}
            </div>
          </div>
        </Block>

        <Block off={!p.sound}>
          <Toggle
            bare
            checked={p.ambient}
            disabled={!p.sound}
            onChange={(v) => set({ ambient: v })}
            label="Ambient background"
            description="A slow, soft wash of sound with no beat. It steps back while you play."
            icon={<AudioWaveform size={18} />}
          />
          <VolumeSlider label="Ambient" value={p.ambientVolume} disabled={!p.sound || !p.ambient} onChange={(ambientVolume) => set({ ambientVolume })} />
        </Block>
      </div>
      <p className="mt-4 text-sm text-ink-300">Hear nothing on an iPhone or iPad? Check that silent mode is off.</p>
    </section>
  )
}

/** Compact version for the pause menu, where the page header may be out of reach. */
export function SoundQuickControls() {
  const p = usePreferences()
  if (!audioSupported()) return null
  return (
    <div className="mt-5 pt-4 border-t border-white/10 flex items-center gap-3">
      <button
        type="button"
        data-sound="none"
        className="btn-icon shrink-0"
        aria-pressed={p.sound}
        aria-label={p.sound ? 'Mute sound' : 'Unmute sound'}
        onClick={() => store.setPreferences({ sound: !p.sound })}
      >
        {p.sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </button>
      <div className="flex-1 min-w-0">
        <VolumeSlider
          label="Volume"
          value={p.volume}
          disabled={!p.sound}
          onChange={(volume) => store.setPreferences({ volume })}
          onRelease={() => playSound('confirm')}
        />
      </div>
    </div>
  )
}
