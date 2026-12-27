import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Crosshair } from 'lucide-react'
import { GameHud } from '@/components/games/GameHud'
import { Glyph } from '@/components/common/Glyph'
import { useGameClock } from '@/hooks/useGameClock'
import { playSound } from '@/lib/audio'
import { cn } from '@/lib/cn'
import { createRng } from '@/lib/random'
import { median } from '@/lib/difficulty'
import type { GameComponentProps } from '../../types'
import type { FocusFinderConfig } from '../config'
import { COLOR_HEX, correctPoints, describeSym, generateRounds, POINTS, roundBonus, type PaletteColor } from '../logic'

type Phase = 'intro' | 'play' | 'roundEnd' | 'done'

const INTRO_MS = 1100
const INTRO_LATER_MS = 700
const ROUND_END_MS = 900

export function FocusFinderGame({ config, seed, paused, modifiers, onFinish, onRequestPause }: GameComponentProps<FocusFinderConfig>) {
  const fog = modifiers.includes('fog')
  const effective = useMemo(() => (modifiers.includes('double-signal') ? { ...config, dualTarget: true } : config), [config, modifiers])
  const rounds = useMemo(
    () =>
      generateRounds(effective, createRng(seed), {
        oddOneOut: modifiers.includes('reverse'),
        mirror: modifiers.includes('mirror'),
        targetShift: modifiers.includes('rule-shift'),
      }),
    [effective, seed, modifiers],
  )
  const [shifted, setShifted] = useState(false)
  const [roundIndex, setRoundIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('intro')
  const [phaseStart, setPhaseStart] = useState(0)
  const [found, setFound] = useState<Set<number>>(() => new Set())
  const [wrong, setWrong] = useState<Set<number>>(() => new Set())
  const [missed, setMissed] = useState<Set<number>>(() => new Set())
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [incorrect, setIncorrect] = useState(0)
  const [delta, setDelta] = useState<{ value: number; key: number } | null>(null)
  const [roundResult, setRoundResult] = useState<{ bonus: number; complete: boolean } | null>(null)
  const [focusIdx, setFocusIdx] = useState(0)
  const gridRef = useRef<HTMLDivElement>(null)
  const finished = useRef(false)
  const tapTimes = useRef<number[]>([])
  const lastTapAt = useRef<number | null>(null)
  const missedCount = useRef(0)

  const { elapsed, now } = useGameClock(!paused && phase !== 'done')
  const round = rounds[roundIndex]
  const roundMs = effective.roundTime * 1000
  const timeLeft = phase === 'play' ? Math.max(0, roundMs - (elapsed - phaseStart)) : roundMs
  const timeFraction = timeLeft / roundMs

  const bump = useCallback((value: number) => {
    setDelta({ value, key: Date.now() + Math.random() })
  }, [])

  // Phase transitions driven by the pausable clock.
  useEffect(() => {
    if (phase === 'intro' && elapsed - phaseStart >= (roundIndex === 0 ? INTRO_MS : INTRO_LATER_MS)) {
      setPhase('play')
      setPhaseStart(now())
      lastTapAt.current = now()
      playSound('start')
    } else if (phase === 'roundEnd' && elapsed - phaseStart >= ROUND_END_MS) {
      if (roundIndex + 1 >= rounds.length) {
        setPhase('done')
      } else {
        setRoundIndex((i) => i + 1)
        setFound(new Set())
        setWrong(new Set())
        setMissed(new Set())
        setRoundResult(null)
        setFocusIdx(0)
        setShifted(false)
        setPhase('intro')
        setPhaseStart(now())
      }
    }
  }, [elapsed, phase, phaseStart, roundIndex, rounds.length, now])

  const endRound = useCallback(
    (complete: boolean, foundCount: number) => {
      const bonus = complete ? roundBonus(timeLeft / roundMs) : 0
      if (bonus > 0) {
        setScore((s) => s + bonus)
        bump(bonus)
      }
      if (!complete) {
        missedCount.current += round.targetCount - found.size
        setMissed(new Set(round.cells.filter((c) => c.isTarget && !found.has(c.id)).map((c) => c.id)))
        setCombo(0)
        playSound('wrong')
      } else {
        playSound('correct')
      }
      setRoundResult({ bonus, complete })
      setPhase('roundEnd')
      setPhaseStart(now())
      void foundCount
    },
    [timeLeft, roundMs, round, found, now, bump],
  )

  // Time out.
  useEffect(() => {
    if (phase === 'play' && timeLeft <= 0) endRound(false, found.size)
  }, [phase, timeLeft, endRound, found.size])

  // Finish.
  useEffect(() => {
    if (phase !== 'done' || finished.current) return
    finished.current = true
    const total = correct + incorrect
    onFinish({
      score,
      correct,
      incorrect,
      accuracy: total ? correct / total : 0,
      timeMs: now(),
      completed: true,
      maxCombo,
      extras: { medianResponseMs: median(tapTimes.current) ?? 0, missedTargets: missedCount.current },
    })
  }, [phase, correct, incorrect, score, maxCombo, onFinish, now])

  const select = (id: number) => {
    if (phase !== 'play' || paused) return
    if (found.has(id) || wrong.has(id)) return
    const cell = round.cells[id]
    const active = cell.isTarget && (round.mode !== 'shift' || (cell.phase ?? 0) === (shifted ? 1 : 0))
    if (active) {
      const t = now()
      if (lastTapAt.current !== null) tapTimes.current.push(t - lastTapAt.current)
      lastTapAt.current = t
      const pts = correctPoints(combo)
      const nextFound = new Set(found)
      nextFound.add(id)
      setFound(nextFound)
      setScore((s) => s + pts)
      setCombo((c) => {
        const n = c + 1
        setMaxCombo((m) => Math.max(m, n))
        return n
      })
      setCorrect((c) => c + 1)
      bump(pts)
      playSound('correct')
      if (round.mode === 'shift' && !shifted && nextFound.size >= round.shiftAfter) {
        setShifted(true)
        playSound('switch')
      }
      if (nextFound.size >= round.targetCount) endRound(true, nextFound.size)
    } else {
      setWrong((w) => new Set(w).add(id))
      setScore((s) => Math.max(0, s + POINTS.wrong))
      setCombo(0)
      setIncorrect((c) => c + 1)
      bump(POINTS.wrong)
      playSound('wrong')
      window.setTimeout(() => {
        setWrong((w) => {
          const n = new Set(w)
          n.delete(id)
          return n
        })
      }, 700)
    }
  }

  // Keyboard: arrows move focus, Enter/Space select.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const total = round.cells.length
    let next = focusIdx
    if (e.key === 'ArrowRight') next = (focusIdx + 1) % total
    else if (e.key === 'ArrowLeft') next = (focusIdx - 1 + total) % total
    else if (e.key === 'ArrowDown') next = (focusIdx + effective.cols) % total
    else if (e.key === 'ArrowUp') next = (focusIdx - effective.cols + total) % total
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      select(focusIdx)
      return
    } else return
    e.preventDefault()
    setFocusIdx(next)
    const el = gridRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${next}"]`)
    el?.focus()
  }

  const tileSize = useMemo(() => {
    // Rough responsive sizing: shrink glyphs on big grids.
    if (effective.cols >= 8) return 'text-[22px]'
    if (effective.cols >= 6) return 'text-[26px]'
    return 'text-[30px]'
  }, [effective.cols])

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <GameHud
        score={score}
        combo={combo}
        progress={(roundIndex + (phase === 'roundEnd' || phase === 'done' ? 1 : 0)) / rounds.length}
        progressLabel={`Round ${Math.min(roundIndex + 1, rounds.length)}/${rounds.length}`}
        timer={{ fraction: timeFraction, seconds: Math.ceil(timeLeft / 1000) }}
        onPause={onRequestPause}
        scoreDelta={delta}
      />

      {/* Target banner */}
      <div
        key={`${roundIndex}-${shifted}`}
        className={cn(
          'glass rounded-2xl px-4 py-3 flex items-center justify-center gap-4 flex-wrap',
          shifted && 'border-amber-400/50 animate-[flashGreen_.6s_ease-out]',
        )}
        aria-live="polite"
      >
        <span className="label flex items-center gap-1.5">
          <Crosshair size={14} />{' '}
          {round.mode === 'odd-one-out' ? 'Find the odd ones out' : round.mirrored ? 'Find the mirror image of' : shifted ? 'New target!' : 'Find all'}
        </span>
        <div className="flex items-center gap-3">
          {(round.mode === 'shift'
            ? shifted
              ? round.displayTargets.slice(round.targets.length / 2)
              : round.displayTargets.slice(0, round.targets.length / 2)
            : round.displayTargets
          ).map((t, i) => (
            <div key={i} className="flex items-center gap-2">
              <div
                className={cn(
                  'size-12 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center animate-[ringPulse_1.6s_ease-out_infinite]',
                  round.mirrored && 'ring-1 ring-violet-400/50',
                )}
              >
                <Glyph variant={t.variant} color={COLOR_HEX[t.color as PaletteColor]} size={34} title={describeSym(t)} />
              </div>
              <span className="text-sm text-ink-200 capitalize hidden sm:inline">{round.mode === 'odd-one-out' ? 'everything else' : describeSym(t)}</span>
            </div>
          ))}
        </div>
        <span className="text-sm font-semibold text-cyan-300 tabular-nums">
          {found.size}/{round.targetCount}
        </span>
      </div>

      {/* Grid */}
      <div className="relative">
        <div
          ref={gridRef}
          role="grid"
          aria-label="Symbol grid"
          onKeyDown={onKeyDown}
          className={cn(
            'grid gap-1.5 sm:gap-2 mx-auto w-full max-w-[560px] transition-all duration-300',
            phase === 'intro' && 'blur-md opacity-20 pointer-events-none',
          )}
          style={{ gridTemplateColumns: `repeat(${effective.cols}, minmax(0, 1fr))` }}
        >
          {round.cells.map((cell, idx) => {
            const isFound = found.has(cell.id)
            const isWrong = wrong.has(cell.id)
            const isMissed = missed.has(cell.id)
            return (
              <button
                key={`${roundIndex}-${cell.id}`}
                type="button"
                data-idx={idx}
                role="gridcell"
                tabIndex={idx === focusIdx ? 0 : -1}
                aria-label={isFound ? `${describeSym(cell.sym)}, found` : describeSym(cell.sym)}
                aria-pressed={isFound}
                disabled={phase !== 'play'}
                onClick={() => select(cell.id)}
                onFocus={() => setFocusIdx(idx)}
                className={cn(
                  'tile aspect-square',
                  tileSize,
                  isFound && 'tile-correct scale-[0.97]',
                  isWrong && 'tile-wrong',
                  isMissed && 'border-amber-400/70 bg-amber-400/10',
                  phase !== 'play' && !isFound && !isMissed && 'cursor-default',
                )}
                style={{
                  animation: phase === 'intro' ? undefined : `rise .4s var(--ease-out-expo) both`,
                  animationDelay: `${(idx % effective.cols) * 20 + Math.floor(idx / effective.cols) * 25}ms`,
                }}
              >
                <Glyph variant={cell.sym.variant} color={COLOR_HEX[cell.sym.color as PaletteColor]} size="68%" />
                {isFound && (
                  <span className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-emerald-400 text-ink-900 flex items-center justify-center animate-pop">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {fog && phase === 'play' && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl" aria-hidden="true">
            <div
              className="absolute -inset-x-1/2 inset-y-0 w-[200%]"
              style={{
                background:
                  'radial-gradient(40% 60% at 30% 40%, rgb(13 19 38 / 0.97) 0%, rgb(13 19 38 / 0.9) 35%, transparent 70%), radial-gradient(35% 55% at 70% 65%, rgb(13 19 38 / 0.97) 0%, rgb(13 19 38 / 0.85) 40%, transparent 72%)',
                animation: 'fogDrift 9s ease-in-out infinite alternate',
              }}
            />
          </div>
        )}

        {phase === 'intro' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="glass-strong rounded-3xl px-8 py-5 text-center animate-pop">
              <div className="label">Round {roundIndex + 1}</div>
              <div className="font-display text-3xl font-bold text-white mt-1">Get ready</div>
            </div>
          </div>
        )}
        {phase === 'roundEnd' && roundResult && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              className={cn(
                'glass-strong rounded-3xl px-8 py-5 text-center animate-pop',
                roundResult.complete ? 'border-emerald-400/40' : 'border-amber-400/40',
              )}
            >
              <div className="font-display text-2xl font-bold text-white">{roundResult.complete ? 'Round clear!' : "Time's up"}</div>
              {roundResult.complete ? (
                <div className="text-emerald-400 font-semibold mt-1">+{roundResult.bonus} time bonus</div>
              ) : (
                <div className="text-amber-300 text-sm mt-1">Missed targets highlighted</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
