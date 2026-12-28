import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { GameHud } from '@/components/games/GameHud'
import { GameLayout, onArrow } from '@/components/games/GameLayout'
import { useAnnounce } from '@/components/games/session'
import { Glyph } from '@/components/common/Glyph'
import { useGameClock } from '@/hooks/useGameClock'
import { useTimerWarning } from '@/hooks/useTimerWarning'
import { playHit, playSound } from '@/lib/audio'
import { burstTile } from '@/lib/fx'
import { cn } from '@/lib/cn'
import { createRng } from '@/lib/random'
import { answerFromKey, createInputGuard, MIN_REACTION_MS } from '@/lib/stage'
import { median } from '@/lib/difficulty'
import type { GameComponentProps } from '../../types'
import type { PatternPulseConfig } from '../config'
import { answerPoints, COLOR_HEX, describeItem, generatePuzzles, itemKey, POINTS, type Item } from '../logic'

type Phase = 'question' | 'feedback' | 'done'
const FEEDBACK_OK_MS = 900
const FEEDBACK_BAD_MS = 1700

export function ItemView({ item, size = 56, className }: { item: Item; size?: number; className?: string }) {
  if (item.kind === 'number') {
    return (
      <span className={cn('font-display font-bold tabular-nums text-white', className)} style={{ fontSize: size * 0.55 }}>
        {item.value}
      </span>
    )
  }
  const color = COLOR_HEX[item.color] ?? '#fff'
  const count = item.count ?? 1
  if (count > 1) {
    const cols = count <= 4 ? 2 : 3
    const dot = Math.max(8, size / (cols + 1.6))
    return (
      <span
        className={cn('grid place-items-center', className)}
        style={{ gridTemplateColumns: `repeat(${cols}, ${dot}px)`, gap: dot * 0.25 }}
        role="img"
        aria-label={describeItem(item)}
      >
        {Array.from({ length: count }, (_, i) => (
          <Glyph key={i} variant={item.shape} color={color} size={dot} />
        ))}
      </span>
    )
  }
  return <Glyph variant={item.shape} color={color} size={size} rotate={item.rotate} className={className} title={describeItem(item)} />
}

export function PatternPulseGame({ config, seed, paused, modifiers, onFinish, onRequestPause }: GameComponentProps<PatternPulseConfig>) {
  const reverse = modifiers.includes('reverse')
  const fog = modifiers.includes('fog')
  const FOG_MS = 3200
  const puzzles = useMemo(() => generatePuzzles(config, createRng(seed)), [config, seed])
  const [qi, setQi] = useState(0)
  const [phase, setPhase] = useState<Phase>('question')
  const [phaseStart, setPhaseStart] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [incorrect, setIncorrect] = useState(0)
  const [delta, setDelta] = useState<{ value: number; key: number } | null>(null)
  const [lastOk, setLastOk] = useState<boolean | null>(null)
  const finished = useRef(false)
  const answerTimes = useRef<number[]>([])
  const [guard] = useState(createInputGuard)
  const announce = useAnnounce()

  const { elapsed, now } = useGameClock(!paused && phase !== 'done')
  const puzzle = puzzles[qi]
  const timed = config.timePerQuestion > 0
  const qMs = config.timePerQuestion * 1000
  const timeLeft = timed && phase === 'question' ? Math.max(0, qMs - (elapsed - phaseStart)) : qMs
  useTimerWarning(timed && phase === 'question' && qMs >= 6000, timeLeft)
  const answerIdx = useMemo(() => puzzle.options.findIndex((o) => itemKey(o) === itemKey(puzzle.answer)), [puzzle])

  const bump = useCallback((v: number) => setDelta({ value: v, key: Date.now() + Math.random() }), [])

  const resolve = useCallback(
    (idx: number | null) => {
      if (phase !== 'question' || paused) return
      if (idx !== null && now() - phaseStart < MIN_REACTION_MS) return // left over from the previous puzzle
      if (!guard.once(String(qi))) return
      const ok = idx !== null && idx === answerIdx
      if (idx !== null) answerTimes.current.push(elapsed - phaseStart)
      setChosen(idx)
      setLastOk(ok)
      if (ok) {
        const pts = answerPoints(combo, timed ? timeLeft / qMs : null)
        setScore((s) => s + pts)
        setCorrect((c) => c + 1)
        setCombo((c) => {
          const n = c + 1
          setMaxCombo((m) => Math.max(m, n))
          return n
        })
        bump(pts)
        burstTile(idx!, combo + 1)
        playHit('pattern-pulse', combo + 1)
      } else {
        setIncorrect((c) => c + 1)
        setCombo(0)
        if (idx !== null) {
          setScore((s) => Math.max(0, s + POINTS.wrong))
          bump(POINTS.wrong)
        }
        playSound('wrong')
      }
      setPhase('feedback')
      setPhaseStart(now())
    },
    [phase, paused, answerIdx, combo, timed, timeLeft, qMs, now, bump, elapsed, phaseStart, guard, qi],
  )

  // Timeout
  useEffect(() => {
    if (timed && phase === 'question' && timeLeft <= 0) resolve(null)
  }, [timed, phase, timeLeft, resolve])

  // Advance after feedback
  useEffect(() => {
    if (phase !== 'feedback') return
    const dur = lastOk ? FEEDBACK_OK_MS : FEEDBACK_BAD_MS
    if (elapsed - phaseStart >= dur) {
      if (qi + 1 >= puzzles.length) setPhase('done')
      else {
        setQi((i) => i + 1)
        setChosen(null)
        setLastOk(null)
        setPhase('question')
        setPhaseStart(now())
      }
    }
  }, [phase, elapsed, phaseStart, lastOk, qi, puzzles.length, now])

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
      extras: { medianResponseMs: median(answerTimes.current) ?? 0 },
    })
  }, [phase, correct, incorrect, score, maxCombo, onFinish, now])

  // Keyboard 1-4
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || phase !== 'question') return
      const answer = answerFromKey(e, puzzle.options.length)
      if (answer === null) return
      e.preventDefault()
      resolve(answer)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, phase, puzzle.options.length, resolve])

  const isMissingMiddle = puzzle.sequence[puzzle.sequence.length - 1] !== null
  const displaySeq = reverse ? puzzle.sequence.slice().reverse() : puzzle.sequence
  const fogged = fog && phase === 'question' && elapsed - phaseStart >= FOG_MS

  const prompt = isMissingMiddle ? 'Which item is missing?' : reverse ? 'What came before?' : 'What comes next?'
  useEffect(() => {
    if (paused) return
    if (phase === 'question')
      announce(`Puzzle ${qi + 1} of ${puzzles.length}. ${prompt} ${displaySeq.map((it) => (it === null ? 'missing item' : describeItem(it))).join(', ')}.`)
    else if (phase === 'feedback') announce(`${lastOk ? 'Correct.' : chosen === null ? "Time's up." : 'Not quite.'} ${puzzle.rule}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, qi])

  return (
    <GameLayout
      hud={
        <GameHud
          score={score}
          combo={combo}
          progress={(qi + (phase !== 'question' ? 1 : 0)) / puzzles.length}
          progressLabel={`Puzzle ${Math.min(qi + 1, puzzles.length)}/${puzzles.length}`}
          timer={timed ? { fraction: timeLeft / qMs, seconds: Math.ceil(timeLeft / 1000) } : null}
          onPause={onRequestPause}
          scoreDelta={delta}
        />
      }
      after={
        <div className="min-h-[52px]">
          {phase === 'feedback' && (
            <div
              className={cn(
                'glass rounded-2xl px-4 py-3 text-sm sm:text-base animate-[slideDown_.3s_ease-out]',
                lastOk ? 'border-emerald-400/30' : 'border-coral-400/30',
              )}
            >
              <span className={cn('font-display font-bold mr-2', lastOk ? 'text-emerald-400' : 'text-coral-400')}>
                {lastOk ? 'Correct!' : chosen === null ? "Time's up." : 'Not quite.'}
              </span>
              <span className="text-ink-200">{puzzle.rule}</span>
            </div>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-3 sm:gap-4">
        <div className="glass rounded-3xl p-4 sm:p-6">
          <div className="label text-center mb-3">
            {prompt}
            {fog && phase === 'question' && !fogged && (
              <span className="ml-2 text-cyan-300 normal-case tracking-normal">
                · fades in {Math.max(0, Math.ceil((FOG_MS - (elapsed - phaseStart)) / 1000))}s
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" role="list" aria-label="Pattern sequence">
            {displaySeq.map((it, i) => (
              <div key={`${qi}-${i}`} role="listitem" className="flex items-center gap-2 sm:gap-3">
                <div
                  className={cn(
                    'seq-cell rounded-2xl flex items-center justify-center border transition-all',
                    it === null
                      ? phase === 'feedback'
                        ? lastOk
                          ? 'border-emerald-400/60 bg-emerald-400/10'
                          : 'border-coral-400/60 bg-coral-400/10'
                        : 'border-dashed border-cyan-400/60 bg-cyan-400/5 animate-[ringPulse_1.8s_ease-out_infinite]'
                      : 'border-white/10 bg-white/[0.04]',
                    fogged && it !== null && 'opacity-0 transition-opacity duration-700',
                  )}
                  style={{
                    animation: it !== null ? `rise .45s var(--ease-out-expo) both` : undefined,
                    animationDelay: it !== null ? `${i * 70}ms` : undefined,
                  }}
                  aria-label={it === null ? 'missing item' : describeItem(it)}
                >
                  {it === null ? (
                    phase === 'feedback' ? (
                      <ItemView item={puzzle.answer} size={44} />
                    ) : (
                      <span className="font-display text-3xl font-bold text-cyan-300">?</span>
                    )
                  ) : (
                    <ItemView item={it} size={44} />
                  )}
                </div>
                {i < puzzle.sequence.length - 1 && (
                  <span className="seq-arrow text-ink-400 text-lg hidden sm:inline" aria-hidden="true">
                    ›
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3" role="group" aria-label="Answer choices" data-board tabIndex={-1} onKeyDown={onArrow}>
          {puzzle.options.map((opt, i) => {
            const isAnswer = i === answerIdx
            const isChosen = chosen === i
            const revealed = phase === 'feedback'
            return (
              <button
                key={i}
                type="button"
                data-idx={i}
                aria-disabled={phase !== 'question'}
                onClick={() => resolve(i)}
                aria-label={`Option ${i + 1}: ${describeItem(opt)}`}
                className={cn(
                  'tile min-h-[88px] sm:min-h-[104px] flex-col gap-1',
                  revealed && isAnswer && 'tile-correct',
                  revealed && isChosen && !isAnswer && 'tile-wrong',
                  revealed && !isAnswer && !isChosen && 'opacity-40',
                )}
              >
                <span className="absolute top-2 left-2.5 text-[11px] font-bold text-ink-400 tabular-nums">{i + 1}</span>
                {/* Keyed by puzzle so each new set of answers animates in; the button itself stays, and keeps focus. */}
                <span key={qi} className="flex" style={{ animation: `rise .4s var(--ease-out-expo) backwards`, animationDelay: `${i * 60}ms` }}>
                  <ItemView item={opt} size={48} />
                </span>
                {revealed && isAnswer && (
                  <span className="absolute -top-1.5 -right-1.5 size-6 rounded-full bg-emerald-400 text-ink-900 flex items-center justify-center animate-pop">
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
                {revealed && isChosen && !isAnswer && (
                  <span className="absolute -top-1.5 -right-1.5 size-6 rounded-full bg-coral-400 text-ink-900 flex items-center justify-center animate-pop">
                    <X size={14} strokeWidth={3} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </GameLayout>
  )
}
