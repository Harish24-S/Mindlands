import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Crosshair } from 'lucide-react'
import { GameHud } from '@/components/games/GameHud'
import { GameLayout, boardWidth } from '@/components/games/GameLayout'
import { useAnnounce } from '@/components/games/session'
import { Glyph } from '@/components/common/Glyph'
import { useGameClock } from '@/hooks/useGameClock'
import { SIDEWAYS, useMediaQuery } from '@/hooks/useMediaQuery'
import { useTap } from '@/hooks/useTap'
import { useTimerWarning } from '@/hooks/useTimerWarning'
import { playHit, playSound } from '@/lib/audio'
import { burstTile } from '@/lib/fx'
import { cn } from '@/lib/cn'
import { createRng } from '@/lib/random'
import { createInputGuard, gridMove } from '@/lib/stage'
import { median } from '@/lib/difficulty'
import { clearedLevel } from '@/lib/scoring'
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
  const wrongTimers = useRef<number[]>([])
  useEffect(() => () => wrongTimers.current.forEach(clearTimeout), [])
  const [guard] = useState(createInputGuard)
  const announce = useAnnounce()

  const { elapsed, now } = useGameClock(!paused && phase !== 'done')
  const round = rounds[roundIndex]
  const roundMs = effective.roundTime * 1000
  const timeLeft = phase === 'play' ? Math.max(0, roundMs - (elapsed - phaseStart)) : roundMs
  const timeFraction = timeLeft / roundMs
  useTimerWarning(phase === 'play', timeLeft)

  const bump = useCallback((value: number) => {
    setDelta({ value, key: Date.now() + Math.random() })
  }, [])

  const activeTargets =
    round.mode !== 'shift'
      ? round.displayTargets
      : shifted
        ? round.displayTargets.slice(round.targets.length / 2)
        : round.displayTargets.slice(0, round.targets.length / 2)
  // On its side a phone is wide and short, so the longer edge of the grid lies across it. Same tiles, same order.
  const sideways = useMediaQuery(SIDEWAYS)
  const cols = sideways ? Math.max(effective.cols, effective.rows) : effective.cols
  const rows = effective.cols + effective.rows - cols
  const instruction =
    round.mode === 'odd-one-out' ? 'Find the odd ones out' : round.mirrored ? 'Find the mirror image of' : shifted ? 'New target!' : 'Find all'
  const targetNames = activeTargets.map(describeSym).join(' and ')
  const spoken = round.mode === 'odd-one-out' ? `Find everything except ${targetNames}` : `${instruction} ${targetNames}`
  useEffect(() => {
    if (phase === 'intro' && !paused) announce(`Round ${roundIndex + 1} of ${rounds.length}. ${spoken}. ${round.targetCount} to find.`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, roundIndex])
  useEffect(() => {
    if (shifted) announce(spoken, 'assertive')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shifted])

  // Phase transitions driven by the pausable clock.
  useEffect(() => {
    if (phase === 'intro' && elapsed - phaseStart >= (roundIndex === 0 ? INTRO_MS : INTRO_LATER_MS)) {
      setPhase('play')
      setPhaseStart(now())
      lastTapAt.current = now()
      if (roundIndex > 0) playSound('count')
    } else if (phase === 'roundEnd' && elapsed - phaseStart >= ROUND_END_MS) {
      if (roundIndex + 1 >= rounds.length) {
        setPhase('done')
      } else {
        setRoundIndex((i) => i + 1)
        setFound(new Set())
        setWrong(new Set())
        setMissed(new Set())
        setRoundResult(null)
        setShifted(false)
        setPhase('intro')
        setPhaseStart(now())
      }
    }
  }, [elapsed, phase, phaseStart, roundIndex, rounds.length, now])

  const endRound = useCallback(
    (complete: boolean) => {
      // The last tap and the timer can land together; whichever comes first decides the round.
      if (!guard.once(`end:${roundIndex}`)) return
      const bonus = complete ? roundBonus(timeLeft / roundMs) : 0
      if (bonus > 0) {
        setScore((s) => s + bonus)
        bump(bonus)
      }
      if (!complete) {
        missedCount.current += round.targetCount - found.size
        announce(`Time's up. ${round.targetCount - found.size} missed.`)
        setMissed(new Set(round.cells.filter((c) => c.isTarget && !found.has(c.id)).map((c) => c.id)))
        setCombo(0)
        playSound('wrong')
      } else {
        announce(`Round clear. Plus ${bonus} time bonus.`)
        playSound('roundClear')
      }
      setRoundResult({ bonus, complete })
      setPhase('roundEnd')
      setPhaseStart(now())
    },
    [timeLeft, roundMs, round, roundIndex, found, now, bump, announce, guard],
  )

  // Time out.
  useEffect(() => {
    if (phase === 'play' && timeLeft <= 0) endRound(false)
  }, [phase, timeLeft, endRound])

  // Finish.
  useEffect(() => {
    if (phase !== 'done' || finished.current) return
    finished.current = true
    // A target nobody found is a miss, just as a timeout is in the other games.
    const errors = incorrect + missedCount.current
    const total = correct + errors
    onFinish({
      score,
      correct,
      incorrect: errors,
      accuracy: total ? correct / total : 0,
      timeMs: now(),
      completed: clearedLevel(correct, total),
      maxCombo,
      extras: { medianResponseMs: median(tapTimes.current) ?? 0, missedTargets: missedCount.current },
    })
  }, [phase, correct, incorrect, score, maxCombo, onFinish, now])

  /** `at` is the event's own timestamp, so a slow device can't stretch a double tap past the window. */
  const select = (id: number, at: number) => {
    if (phase !== 'play' || paused) return
    if (found.has(id) || wrong.has(id)) return
    const cell = round.cells[id]
    const active = cell.isTarget && (round.mode !== 'shift' || (cell.phase ?? 0) === (shifted ? 1 : 0))
    if (active) {
      if (!guard.once(`${roundIndex}:${id}`)) return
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
      burstTile(id, combo + 1)
      // One sound per tap: a new target or a cleared round replaces the ordinary hit.
      const targetChanges = round.mode === 'shift' && !shifted && nextFound.size >= round.shiftAfter
      if (targetChanges) {
        setShifted(true)
        playSound('newTarget')
      } else if (nextFound.size < round.targetCount) {
        playHit('focus-finder', combo + 1)
      }
      if (nextFound.size >= round.targetCount) endRound(true)
      else if (round.mode !== 'shift' || nextFound.size !== round.shiftAfter) announce(`Found. ${nextFound.size} of ${round.targetCount}.`)
    } else {
      if (guard.isDoubleTap(`${roundIndex}:${id}`, at)) return
      announce('Not a match.')
      setWrong((w) => new Set(w).add(id))
      setScore((s) => Math.max(0, s + POINTS.wrong))
      setCombo(0)
      setIncorrect((c) => c + 1)
      bump(POINTS.wrong)
      playSound('wrong')
      wrongTimers.current.push(
        window.setTimeout(() => {
          setWrong((w) => {
            const n = new Set(w)
            n.delete(id)
            return n
          })
        }, 700),
      )
    }
  }

  // Keyboard: arrows move focus, Enter/Space select.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      // On the board itself (not a tile yet) these keys do nothing, so a stray press can't cost points.
      if (!e.repeat && e.target !== gridRef.current) select(focusIdx, e.timeStamp)
      return
    }
    const next = e.target === gridRef.current && e.key.startsWith('Arrow') ? focusIdx : gridMove(e.key, focusIdx, cols, round.cells.length)
    if (next === null) return
    e.preventDefault()
    setFocusIdx(next)
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${next}"]`)?.focus({ preventScroll: true })
  }

  const tap = useTap(select)
  const isIntro = phase === 'intro'
  const isPlay = phase === 'play'
  // Kept between clock ticks: with up to 64 tiles this is by far the largest part of the screen.
  const tiles = useMemo(
    () =>
      Array.from({ length: Math.ceil(round.cells.length / cols) }, (_, row) => (
        <div key={row} role="row" className="contents">
          {round.cells.slice(row * cols, (row + 1) * cols).map((cell, col) => {
            const idx = row * cols + col
            const isFound = found.has(cell.id)
            const isWrong = wrong.has(cell.id)
            const isMissed = missed.has(cell.id)
            return (
              <button
                key={idx}
                type="button"
                data-idx={idx}
                role="gridcell"
                tabIndex={idx === focusIdx ? 0 : -1}
                aria-label={isFound ? `${describeSym(cell.sym)}, found` : describeSym(cell.sym)}
                aria-selected={isFound}
                aria-disabled={!isPlay}
                {...tap(cell.id)}
                onFocus={() => setFocusIdx(idx)}
                className={cn(
                  'tile aspect-square',
                  isFound && 'tile-correct scale-[0.97]',
                  isWrong && 'tile-wrong',
                  isMissed && 'border-amber-400/70 bg-amber-400/10',
                  !isPlay && !isFound && !isMissed && 'cursor-default',
                )}
                style={{
                  animation: isIntro ? undefined : `rise .4s var(--ease-out-expo) both`,
                  animationDelay: `${(idx % cols) * 20 + Math.floor(idx / cols) * 25}ms`,
                }}
              >
                <Glyph variant={cell.sym.variant} color={COLOR_HEX[cell.sym.color as PaletteColor]} size="72%" />
                {isFound && (
                  <span className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-emerald-400 text-ink-900 flex items-center justify-center animate-pop">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )),
    [round, cols, found, wrong, missed, focusIdx, isIntro, isPlay, tap],
  )

  return (
    <GameLayout
      hud={
        <GameHud
          score={score}
          combo={combo}
          progress={(roundIndex + (phase === 'roundEnd' || phase === 'done' ? 1 : 0)) / rounds.length}
          progressLabel={`Round ${Math.min(roundIndex + 1, rounds.length)}/${rounds.length}`}
          timer={{ fraction: timeFraction, seconds: Math.ceil(timeLeft / 1000) }}
          onPause={onRequestPause}
          scoreDelta={delta}
        />
      }
      info={
        <div
          key={`${roundIndex}-${shifted}`}
          className={cn(
            'glass rounded-2xl px-4 py-3 flex items-center justify-center gap-4 phone:px-3 phone:py-1 phone:gap-3 phone:min-h-14',
            shifted && 'border-amber-400/50 animate-[flashGreen_.6s_ease-out]',
          )}
          data-testid="target-banner"
        >
          <span className="label flex items-center gap-1.5 phone:text-sm phone:font-bold phone:normal-case phone:tracking-normal phone:text-white phone:leading-tight">
            <Crosshair size={14} className="shrink-0 phone:hidden" /> {instruction}
          </span>
          <div className="flex items-center gap-3">
            {activeTargets.map((t, i) => (
              <div key={i} className="flex items-center gap-2">
                <div
                  className={cn(
                    'size-12 rounded-xl bg-white/[0.08] border border-white/20 flex items-center justify-center animate-[ringPulse_1.6s_ease-out_3]',
                    round.mirrored && 'ring-1 ring-violet-400/50',
                  )}
                >
                  <Glyph variant={t.variant} color={COLOR_HEX[t.color as PaletteColor]} size={34} title={describeSym(t)} />
                </div>
                <span className={cn('text-sm text-ink-200 capitalize leading-tight', activeTargets.length > 1 && 'phone:hidden')}>
                  {round.mode === 'odd-one-out' ? 'everything else' : describeSym(t)}
                </span>
              </div>
            ))}
          </div>
          <span
            className="text-sm phone:text-lg phone:ml-auto font-semibold text-cyan-300 tabular-nums"
            aria-label={`${found.size} of ${round.targetCount} found`}
          >
            {found.size}/{round.targetCount}
          </span>
        </div>
      }
    >
      <div className="relative">
        <div
          ref={gridRef}
          role="grid"
          data-board
          tabIndex={-1}
          aria-label="Symbol grid. Arrow keys move, Enter selects."
          onKeyDown={onKeyDown}
          className={cn(
            'tile-grid mx-auto w-full transition-[filter,opacity] duration-300',
            isIntro && 'blur-md opacity-20 phone:blur-none phone:opacity-0 pointer-events-none',
          )}
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: boardWidth(cols, rows, 560) }}
        >
          {tiles}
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
    </GameLayout>
  )
}
