import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye, Hand, Undo2 } from 'lucide-react'
import { GameHud } from '@/components/games/GameHud'
import { useGameClock } from '@/hooks/useGameClock'
import { playSound } from '@/lib/audio'
import { cn } from '@/lib/cn'
import { createRng } from '@/lib/random'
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

  const { elapsed, now } = useGameClock(!paused && phase !== 'done')
  const cells = config.gridSize * config.gridSize
  const stepMs = config.showMs + config.gapMs
  const patternShowMs = 700 + round.length * 260
  const showDuration = isPattern ? SHOW_LEAD_MS + patternShowMs + 200 : SHOW_LEAD_MS + round.length * stepMs + 200

  const bump = useCallback((v: number) => setDelta({ value: v, key: Date.now() + Math.random() }), [])

  // Which tile is lit during playback (derived from the clock, so pausing is impossible mid-show by design).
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
    if (litIndex >= 0) playSound('tick')
  }, [litIndex])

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
        setStep(0)
        setTapped(new Set())
        setReveal(null)
        setRoundOutcome(null)
        setPhase('intro')
        setPhaseStart(now())
      }
    }
  }, [elapsed, phase, phaseStart, showDuration, lives, roundIndex, totalRounds, now])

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

  const tap = (id: number) => {
    if (phase !== 'input' || paused) return
    const expected = round.expected[step]
    const tNow = now()
    if (lastTileAt.current !== null) tileTimes.current.push(tNow - lastTileAt.current)
    lastTileAt.current = tNow
    if (isPattern && tapped.has(id)) return
    const ok = isPattern ? round.expected.includes(id) : id === expected
    if (ok) {
      if (isPattern) setTapped((t) => new Set(t).add(id))
      playSound('correct')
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
        setSuccesses((n) => n + 1)
        setRoundOutcome({ ok: true, points: pts })
        setPhase('roundEnd')
        setPhaseStart(now())
        playSound('complete')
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
    const n = config.gridSize
    let next = focusIdx
    if (e.key === 'ArrowRight') next = (focusIdx + 1) % cells
    else if (e.key === 'ArrowLeft') next = (focusIdx - 1 + cells) % cells
    else if (e.key === 'ArrowDown') next = (focusIdx + n) % cells
    else if (e.key === 'ArrowUp') next = (focusIdx - n + cells) % cells
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      tap(focusIdx)
      return
    } else return
    e.preventDefault()
    setFocusIdx(next)
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${next}"]`)?.focus()
  }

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
          : ''

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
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

      <div className="glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3" aria-live="polite">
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
          <span className="text-white font-semibold">{round.length}</span> tiles
          {phase === 'input' && (
            <>
              {' '}
              · <span className="text-cyan-300 font-semibold">{step}</span> entered
            </>
          )}
        </div>
      </div>

      <div className="relative">
        <div
          ref={gridRef}
          role="grid"
          aria-label="Memory grid"
          onKeyDown={onKeyDown}
          className="grid gap-2 sm:gap-2.5 mx-auto w-full max-w-[460px]"
          style={{ gridTemplateColumns: `repeat(${config.gridSize}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cells }, (_, i) => {
            const isLit = (litIndex >= 0 && round.sequence[litIndex] === i) || (patternLit && round.sequence.includes(i))
            const trailLit = config.trail && !isPattern && phase === 'show' && litIndex > 0 && round.sequence.slice(0, litIndex).includes(i)
            const patternDone = isPattern && tapped.has(i) && phase === 'input'
            const isTapped = lastTap?.id === i && phase === 'roundEnd'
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
                disabled={phase !== 'input'}
                onClick={() => tap(i)}
                onFocus={() => setFocusIdx(i)}
                className={cn(
                  'tile aspect-square',
                  isLit && 'tile-lit',
                  trailLit && 'border-cyan-400/30 bg-cyan-400/10',
                  patternDone && 'tile-correct',
                  fog && phase === 'input' && 'border-transparent bg-white/[0.02] hover:bg-white/[0.02]',
                  isTapped && lastTap?.ok && 'tile-correct',
                  isTapped && !lastTap?.ok && 'tile-wrong',
                  phase !== 'input' && 'cursor-default',
                  revealOrder.length > 0 && !isTapped && 'border-cyan-400/40 bg-cyan-400/10',
                )}
                style={noisy ? { animation: 'pulse-glow 0.9s ease-in-out infinite', animationDelay: `${noiseDelay}ms`, opacity: 0.75 } : undefined}
              >
                {isLit && <span className="absolute inset-2 rounded-xl bg-cyan-300/40 blur-md" aria-hidden="true" />}
                {revealOrder.length > 0 && (
                  <span className="font-display font-bold text-cyan-200 text-sm sm:text-base tabular-nums">{revealOrder.join(',')}</span>
                )}
              </button>
            )
          })}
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
        {phase === 'roundEnd' && roundOutcome && (
          <div className="absolute inset-x-0 -bottom-3 translate-y-full flex justify-center pointer-events-none">
            <div
              className={cn('glass-strong rounded-2xl px-6 py-3 text-center animate-pop', roundOutcome.ok ? 'border-emerald-400/40' : 'border-coral-400/40')}
            >
              <div className="font-display text-xl font-bold text-white">{roundOutcome.ok ? 'Perfect recall!' : lives <= 0 ? 'Out of lives' : 'Not quite'}</div>
              <div className={cn('text-sm font-semibold', roundOutcome.ok ? 'text-emerald-400' : 'text-coral-300')}>
                {roundOutcome.ok
                  ? `+${roundOutcome.points}`
                  : lives > 0
                    ? `${roundOutcome.points > 0 ? `+${roundOutcome.points} partial · ` : ''}same length again`
                    : 'Order shown above'}
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="h-10" />
    </div>
  )
}
