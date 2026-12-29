import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye, Hand, Undo2 } from 'lucide-react'
import { GameHud } from '@/components/games/GameHud'
import { GameLayout, boardWidth } from '@/components/games/GameLayout'
import { useAnnounce } from '@/components/games/session'
import { useTap } from '@/hooks/useTap'
import { useGameClock } from '@/hooks/useGameClock'
import { playSound } from '@/lib/audio'
import { burstTile } from '@/lib/fx'
import { cn } from '@/lib/cn'
import { createRng } from '@/lib/random'
import { createInputGuard, gridMove } from '@/lib/stage'
import { median } from '@/lib/difficulty'
import type { GameComponentProps } from '../../types'
import type { MemoryMatrixConfig } from '../config'
import { generateRound, partialPoints, roundPoints } from '../logic'

type Phase = 'intro' | 'show' | 'input' | 'roundEnd' | 'done'

const INTRO_MS = 1000
const SHOW_LEAD_MS = 450
const ROUND_END_MS = 1100

export function MemoryMatrixGame({ config, seed, paused, modifiers, onFinish, onRequestPause }: GameComponentProps<MemoryMatrixConfig>) {
  const fog = modifiers.includes('fog')
  const mirror = modifiers.includes('mirror')
  const forceReverse = modifiers.includes('reverse')
  const ruleShift = modifiers.includes('rule-shift')
  const prevSeq = useRef<number[] | undefined>(undefined)
  const [tapped, setTapped] = useState<Set<number>>(() => new Set())
  const [roundIndex, setRoundIndex] = useState(0)
  const [successes, setSuccesses] = useState(0)
  // Sequence length grows only after a success, so a slip never snowballs into an impossible round.
  const round = useMemo(() => {
    const rng = createRng(seed).fork(`round-${roundIndex}`)
    const shiftReverse = ruleShift ? rng.fork('dir').chance(0.5) : undefined
    const r = generateRound(config, config.startLength + successes, rng, {
      reverse: forceReverse ? true : shiftReverse,
      mirror,
      pattern: config.patternRounds && roundIndex % 2 === 1,
      avoid: prevSeq.current,
    })
    prevSeq.current = r.sequence
    return r
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, seed, roundIndex, successes, forceReverse, mirror, ruleShift])
  const isPattern = round.kind === 'pattern'
  const totalRounds = config.rounds
  const noiseTiles = useMemo(() => {
    if (!config.noise) return new Map<number, number>()
    const rng = createRng(seed).fork('noise')
    const cells = config.gridSize * config.gridSize
    const m = new Map<number, number>()
    for (let i = 0; i < cells; i++) if (rng.chance(0.35)) m.set(i, rng.int(0, 900))
    return m
  }, [config, seed])

  const [phase, setPhase] = useState<Phase>('intro')
  const [phaseStart, setPhaseStart] = useState(0)
  const [step, setStep] = useState(0)
  const [lives, setLives] = useState(config.lives)
  const [score, setScore] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [incorrect, setIncorrect] = useState(0)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [bestLen, setBestLen] = useState(0)
  const [roundsCleared, setRoundsCleared] = useState(0)
  const [lastTap, setLastTap] = useState<{ id: number; ok: boolean; key: number } | null>(null)
  const [roundOutcome, setRoundOutcome] = useState<{ ok: boolean; points: number } | null>(null)
  const [reveal, setReveal] = useState<number[] | null>(null)
  const [delta, setDelta] = useState<{ value: number; key: number } | null>(null)
  const [focusIdx, setFocusIdx] = useState(0)
  const gridRef = useRef<HTMLDivElement>(null)
  const finished = useRef(false)
  const tileTimes = useRef<number[]>([])
  const lastTileAt = useRef<number | null>(null)
  const [guard] = useState(createInputGuard)
  const announce = useAnnounce()

  const { elapsed, now } = useGameClock(!paused && phase !== 'done')
  const cells = config.gridSize * config.gridSize
  const stepMs = config.showMs + config.gapMs
  const patternShowMs = 700 + round.length * 260
  const showDuration = isPattern ? SHOW_LEAD_MS + patternShowMs + 200 : SHOW_LEAD_MS + round.length * stepMs + 200

  const bump = useCallback((v: number) => setDelta({ value: v, key: Date.now() + Math.random() }), [])

  // Which tile is lit during playback (derived from the clock, so a pause stops it exactly where it is).
  const patternLit = isPattern && phase === 'show' && elapsed - phaseStart - SHOW_LEAD_MS >= 0 && elapsed - phaseStart - SHOW_LEAD_MS < patternShowMs
  const litIndex = useMemo(() => {
    if (phase !== 'show' || isPattern) return -1
    const t = elapsed - phaseStart - SHOW_LEAD_MS
    if (t < 0) return -1
    const i = Math.floor(t / stepMs)
    if (i >= round.length) return -1
    return t - i * stepMs < config.showMs ? i : -1
  }, [phase, elapsed, phaseStart, stepMs, round.length, config.showMs, isPattern])

  useEffect(() => {
    // Rises with the order, never the position. Silent when decoys are flickering: a tone would give the real tiles away.
    if (litIndex >= 0 && !config.noise) playSound('playback', { step: litIndex })
  }, [litIndex, config.noise])

  useEffect(() => {
    const dt = elapsed - phaseStart
    if (phase === 'intro' && dt >= INTRO_MS) {
      setPhase('show')
      setPhaseStart(now())
    } else if (phase === 'show' && dt >= showDuration) {
      setPhase('input')
      setPhaseStart(now())
      setStep(0)
      lastTileAt.current = now()
    } else if (phase === 'roundEnd' && dt >= ROUND_END_MS) {
      const gameOver = lives <= 0
      if (gameOver || roundIndex + 1 >= totalRounds) {
        setPhase('done')
      } else {
        setRoundIndex((i) => i + 1)
        // Together with the index: growing the length earlier would build a round nobody plays.
        if (roundOutcome?.ok) setSuccesses((n) => n + 1)
        setStep(0)
        setTapped(new Set())
        setReveal(null)
        setRoundOutcome(null)
        setPhase('intro')
        setPhaseStart(now())
      }
    }
  }, [elapsed, phase, phaseStart, showDuration, lives, roundIndex, totalRounds, roundOutcome, now])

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
      completed: lives > 0,
      maxCombo,
      extras: { bestSequence: bestLen, roundsCleared, medianResponseMs: median(tileTimes.current) ?? 0 },
    })
  }, [phase, correct, incorrect, score, lives, maxCombo, bestLen, roundsCleared, onFinish, now])

  /** `at` is the event's own timestamp, so a slow device can't stretch a double tap past the window. */
  const tap = (id: number, at: number) => {
    if (phase !== 'input' || paused) return
    if (isPattern && tapped.has(id)) return
    // A sequence never uses the same tile twice in a row, so a quick second tap is a double click, not an answer.
    if (guard.isDoubleTap(`${roundIndex}:${id}`, at)) return
    if (!guard.once(`${roundIndex}:${step}`)) return
    const expected = round.expected[step]
    const tNow = now()
    if (lastTileAt.current !== null) tileTimes.current.push(tNow - lastTileAt.current)
    lastTileAt.current = tNow
    const ok = isPattern ? round.expected.includes(id) : id === expected
    if (ok) {
      if (isPattern) setTapped((t) => new Set(t).add(id))
      if (step + 1 < round.length) playSound('correct', { game: 'memory-matrix', step })
      burstTile(id, combo)
      setLastTap({ id, ok: true, key: Date.now() })
      setCorrect((c) => c + 1)
      const nextStep = step + 1
      if (nextStep >= round.length) {
        const inputMs = now() - phaseStart
        const pts = roundPoints(round.length, inputMs)
        setScore((s) => s + pts)
        bump(pts)
        setCombo((c) => {
          const n = c + 1
          setMaxCombo((m) => Math.max(m, n))
          return n
        })
        setBestLen((b) => Math.max(b, round.length))
        setRoundsCleared((r) => r + 1)
        setRoundOutcome({ ok: true, points: pts })
        setPhase('roundEnd')
        setPhaseStart(now())
        playSound('roundClear')
      } else {
        setStep(nextStep)
      }
    } else {
      playSound('wrong')
      setLastTap({ id, ok: false, key: Date.now() })
      setIncorrect((c) => c + 1)
      setCombo(0)
      const pts = partialPoints(step)
      if (pts > 0) {
        setScore((s) => s + pts)
        bump(pts)
      }
      setLives((l) => l - 1)
      setReveal(round.expected)
      setRoundOutcome({ ok: false, points: pts })
      setPhase('roundEnd')
      setPhaseStart(now())
    }
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      // On the board itself (not a tile yet) these keys do nothing, so a stray press can't cost a life.
      if (!e.repeat && e.target !== gridRef.current) tap(focusIdx, e.timeStamp)
      return
    }
    const next = e.target === gridRef.current && e.key.startsWith('Arrow') ? focusIdx : gridMove(e.key, focusIdx, config.gridSize, cells)
    if (next === null) return
    e.preventDefault()
    setFocusIdx(next)
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${next}"]`)?.focus({ preventScroll: true })
  }

  const tapProps = useTap(tap)
  // Kept between clock ticks; only a change to the board redraws the tiles.
  const tiles = useMemo(
    () =>
      Array.from({ length: config.gridSize }, (_, row) => (
        <div key={row} role="row" className="contents">
          {Array.from({ length: config.gridSize }, (_, col) => {
            const i = row * config.gridSize + col
            const isLit = (litIndex >= 0 && round.sequence[litIndex] === i) || (patternLit && round.sequence.includes(i))
            const trailLit = config.trail && !isPattern && phase === 'show' && litIndex > 0 && round.sequence.slice(0, litIndex).includes(i)
            const patternDone = isPattern && tapped.has(i) && phase === 'input'
            const isTapped = lastTap?.id === i && phase === 'roundEnd'
            const justTapped = !isPattern && step > 0 && lastTap?.id === i && phase === 'input'
            const revealOrder = reveal ? reveal.map((v, idx) => (v === i ? idx + 1 : null)).filter((x): x is number => x !== null) : []
            const noiseDelay = noiseTiles.get(i)
            const noisy = phase === 'show' && noiseDelay !== undefined && !isLit
            return (
              <button
                key={i}
                type="button"
                data-idx={i}
                role="gridcell"
                tabIndex={i === focusIdx ? 0 : -1}
                aria-label={`Tile ${Math.floor(i / config.gridSize) + 1}-${(i % config.gridSize) + 1}${isLit ? ', lit' : ''}`}
                aria-disabled={phase !== 'input'}
                {...tapProps(i)}
                onFocus={() => setFocusIdx(i)}
                className={cn(
                  'tile aspect-square',
                  isLit && 'tile-lit',
                  trailLit && 'border-cyan-400/30 bg-cyan-400/10',
                  patternDone && 'tile-correct',
                  fog && phase === 'input' && 'border-transparent bg-white/[0.02] hover:bg-white/[0.02]',
                  justTapped && 'tile-tapped',
                  isTapped && lastTap?.ok && 'tile-correct',
                  isTapped && !lastTap?.ok && 'tile-wrong',
                  phase !== 'input' && 'cursor-default',
                  revealOrder.length > 0 && !isTapped && 'border-cyan-400/40 bg-cyan-400/10',
                )}
                style={noisy ? { animation: 'pulse-glow 0.9s ease-in-out infinite', animationDelay: `${noiseDelay}ms`, opacity: 0.75 } : undefined}
              >
                {revealOrder.length > 0 && <span className="font-display font-bold text-cyan-100 text-base tabular-nums">{revealOrder.join(',')}</span>}
              </button>
            )
          })}
        </div>
      )),
    [config, round, isPattern, phase, litIndex, patternLit, tapped, lastTap, step, reveal, noiseTiles, focusIdx, fog, tapProps],
  )

  const statusText =
    phase === 'show'
      ? isPattern
        ? 'Memorise the pattern'
        : 'Watch the sequence'
      : phase === 'input'
        ? isPattern
          ? `Tap the pattern (any order)${round.mirrored ? ' — mirrored' : ''}`
          : round.reverse
            ? `Repeat it backwards${round.mirrored ? ', mirrored' : ''}`
            : round.mirrored
              ? 'Repeat it, mirrored left-to-right'
              : 'Repeat the sequence'
        : phase === 'intro'
          ? 'Get ready'
          : roundOutcome?.ok
            ? 'Perfect recall!'
            : lives <= 0
              ? 'Out of lives'
              : 'Not quite'

  useEffect(() => {
    if (paused) return
    if (phase === 'intro') announce(`Round ${roundIndex + 1} of ${totalRounds}. ${isPattern ? 'Pattern' : 'Sequence'} of ${round.length} tiles. Watch.`)
    else if (phase === 'input') announce(`Your turn. ${statusText}.`, 'assertive')
    else if (phase === 'roundEnd')
      announce(roundOutcome?.ok ? `Perfect recall. Plus ${roundOutcome.points}.` : `Wrong tile. ${Math.max(0, lives)} ${lives === 1 ? 'life' : 'lives'} left.`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, roundIndex])

  return (
    <GameLayout
      hud={
        <GameHud
          score={score}
          combo={combo}
          progress={(roundIndex + (phase === 'roundEnd' || phase === 'done' ? 1 : 0)) / totalRounds}
          progressLabel={`Round ${Math.min(roundIndex + 1, totalRounds)}/${totalRounds}`}
          lives={{ total: config.lives, left: Math.max(0, lives) }}
          onPause={onRequestPause}
          pauseDisabled={phase === 'show'}
          scoreDelta={delta}
        />
      }
      info={
        <div className="glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3 min-h-[52px] phone:px-3 phone:py-1 phone:min-h-14 phone:leading-tight">
          <div className="flex items-center gap-2 font-display font-semibold text-white">
            {phase === 'show' ? (
              <Eye size={18} className="text-cyan-400" />
            ) : round.reverse ? (
              <Undo2 size={18} className="text-coral-400" />
            ) : (
              <Hand size={18} className="text-violet-400" />
            )}
            <span>{statusText}</span>
          </div>
          <div className="text-sm text-ink-300 tabular-nums">
            {phase === 'roundEnd' ? (
              // After a miss the board shows the right order, so the message stays up here, clear of the tiles.
              !roundOutcome?.ok && (
                <span className="text-coral-300 font-semibold">
                  {roundOutcome && roundOutcome.points > 0 ? `+${roundOutcome.points} partial · ` : ''}
                  {lives > 0 ? 'same length again' : 'order shown below'}
                </span>
              )
            ) : (
              <>
                {phase === 'input' && (
                  <>
                    <span className="text-cyan-300 font-semibold phone:text-lg">{step}</span>
                    <span className="phone:hidden"> entered of </span>
                    <span className="hidden phone:inline">/</span>
                  </>
                )}
                <span className={cn('text-white font-semibold', phase === 'input' && 'phone:text-lg')}>{round.length}</span>
                <span className={cn(phase === 'input' && 'phone:hidden')}> tiles</span>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="relative">
        <div
          ref={gridRef}
          role="grid"
          data-board
          tabIndex={-1}
          aria-label="Memory grid. Arrow keys move, Enter taps."
          onKeyDown={onKeyDown}
          className="tile-grid is-roomy mx-auto w-full"
          style={{ gridTemplateColumns: `repeat(${config.gridSize}, minmax(0, 1fr))`, maxWidth: boardWidth(config.gridSize, config.gridSize, 460) }}
        >
          {tiles}
        </div>

        {phase === 'intro' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="glass-strong rounded-3xl px-8 py-5 text-center animate-pop">
              <div className="label">Round {roundIndex + 1}</div>
              <div className="font-display text-3xl font-bold text-white mt-1">{round.length} tiles</div>
              {isPattern ? (
                <div className="text-violet-300 text-sm font-semibold mt-1">Pattern round — all at once</div>
              ) : round.reverse ? (
                <div className="text-coral-300 text-sm font-semibold mt-1">Reverse order!</div>
              ) : ruleShift ? (
                <div className="text-cyan-300 text-sm font-semibold mt-1">Forward this time</div>
              ) : null}
              {round.mirrored && <div className="text-amber-300 text-xs font-semibold mt-1">Mirrored left ↔ right</div>}
            </div>
          </div>
        )}
        {phase === 'roundEnd' && roundOutcome?.ok && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="glass-strong rounded-2xl px-6 py-3 text-center animate-pop border-emerald-400/40">
              <div className="font-display text-xl font-bold text-white">Perfect recall!</div>
              <div className="text-sm font-semibold text-emerald-400">+{roundOutcome.points}</div>
            </div>
          </div>
        )}
      </div>
    </GameLayout>
  )
}
