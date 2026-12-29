import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, Check, X } from 'lucide-react'
import { GameHud } from '@/components/games/GameHud'
import { GameLayout, onArrow } from '@/components/games/GameLayout'
import { useAnnounce } from '@/components/games/session'
import { Glyph } from '@/components/common/Glyph'
import { useTap } from '@/hooks/useTap'
import { useGameClock } from '@/hooks/useGameClock'
import { playHit, playSound } from '@/lib/audio'
import { burstTile } from '@/lib/fx'
import { cn } from '@/lib/cn'
import { createRng } from '@/lib/random'
import { answerFromKey, createInputGuard, MIN_REACTION_MS } from '@/lib/stage'
import { median } from '@/lib/difficulty'
import { clearedLevel } from '@/lib/scoring'
import type { GameComponentProps } from '../../types'
import type { SwitchSprintConfig } from '../config'
import { COLOR_HEX, generateTrials, POINTS, responsePoints, RULE_HINT, RULE_LABEL, type Stim } from '../logic'

type Phase = 'cue' | 'trial' | 'feedback' | 'done'
const CUE_MS = 1300
const FEEDBACK_MS = 380
const FEEDBACK_WRONG_MS = 800
const SWITCH_GRACE_MS = 400

function StimView({ stim, size = 64 }: { stim: Stim; size?: number | string }) {
  return <Glyph variant={stim.shape} color={COLOR_HEX[stim.color]} size={size} title={`${stim.color} ${stim.shape}`} />
}

const MINI_ROUND = 8
const FOG_SHOW_MS = 650

export function SwitchSprintGame({ config, seed, paused, modifiers, onFinish, onRequestPause }: GameComponentProps<SwitchSprintConfig>) {
  const mirror = modifiers.includes('mirror')
  const fog = modifiers.includes('fog')
  const effective = useMemo(() => {
    let c = config
    if (modifiers.includes('rule-shift')) c = { ...c, switchEvery: [1, 2], cue: 'brief' }
    if (modifiers.includes('reverse')) c = { ...c, rules: ['opposite-color', 'opposite-shape'] }
    return c
  }, [config, modifiers])
  const trials = useMemo(
    () => generateTrials(effective, createRng(seed), { mirror, doubleSignal: modifiers.includes('double-signal') }),
    [effective, seed, mirror, modifiers],
  )
  const [roundBreak, setRoundBreak] = useState<{ n: number; correct: number } | null>(null)
  const roundCorrect = useRef(0)
  const [ti, setTi] = useState(0)
  const [phase, setPhase] = useState<Phase>('cue')
  const [phaseStart, setPhaseStart] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [lastOk, setLastOk] = useState<boolean | null>(null)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [incorrect, setIncorrect] = useState(0)
  const [reactionSum, setReactionSum] = useState(0)
  const [delta, setDelta] = useState<{ value: number; key: number } | null>(null)
  const finished = useRef(false)
  const rts = useRef<number[]>([])
  const [guard] = useState(createInputGuard)
  const announce = useAnnounce()
  const split = useRef({ switchCorrect: 0, switchTotal: 0, repeatCorrect: 0, repeatTotal: 0 })

  const { elapsed, now } = useGameClock(!paused && phase !== 'done')
  const trial = trials[ti]
  const allowance = effective.responseTime * 1000 + (trial.switched ? SWITCH_GRACE_MS : 0)
  const timeLeft = phase === 'trial' ? Math.max(0, allowance - (elapsed - phaseStart)) : allowance
  const showRule = effective.cue === 'named' || phase === 'cue' || (phase === 'feedback' && lastOk === false)
  const stimHidden = fog && phase === 'trial' && elapsed - phaseStart >= FOG_SHOW_MS

  const bump = useCallback((v: number) => setDelta({ value: v, key: Date.now() + Math.random() }), [])

  const resolve = useCallback(
    (idx: number | null) => {
      if (phase !== 'trial' || paused) return
      if (idx !== null && now() - phaseStart < MIN_REACTION_MS) return // left over from the previous trial
      if (!guard.once(String(ti))) return
      const ok = idx === trial.answer
      if (idx !== null) rts.current.push(elapsed - phaseStart)
      if (trial.switched) {
        split.current.switchTotal++
        if (ok) split.current.switchCorrect++
      } else {
        split.current.repeatTotal++
        if (ok) split.current.repeatCorrect++
      }
      setChosen(idx)
      setLastOk(ok)
      if (ok) roundCorrect.current++
      if (ok) {
        const rt = elapsed - phaseStart
        const pts = responsePoints(combo, 1 - rt / allowance)
        setScore((s) => s + pts)
        setCorrect((c) => c + 1)
        setReactionSum((r) => r + rt)
        setCombo((c) => {
          const n = c + 1
          setMaxCombo((m) => Math.max(m, n))
          return n
        })
        bump(pts)
        burstTile(idx!, combo + 1)
        playHit('switch-sprint', combo + 1)
      } else {
        setIncorrect((c) => c + 1)
        setCombo(0)
        const pen = idx === null ? POINTS.timeout : POINTS.wrong
        setScore((s) => Math.max(0, s + pen))
        bump(pen)
        playSound('wrong')
      }
      setPhase('feedback')
      setPhaseStart(now())
    },
    [phase, paused, trial.answer, trial.switched, elapsed, phaseStart, combo, allowance, now, bump, guard, ti],
  )

  useEffect(() => {
    if (phase === 'trial' && timeLeft <= 0) resolve(null)
  }, [phase, timeLeft, resolve])

  useEffect(() => {
    const dt = elapsed - phaseStart
    if (phase === 'cue' && dt >= CUE_MS) {
      setPhase('trial')
      setPhaseStart(now())
    } else if (phase === 'feedback' && dt >= (lastOk ? FEEDBACK_MS : FEEDBACK_WRONG_MS)) {
      if (ti + 1 >= trials.length) setPhase('done')
      else {
        const next = trials[ti + 1]
        const endOfRound = (ti + 1) % MINI_ROUND === 0
        if (endOfRound) {
          setRoundBreak({ n: (ti + 1) / MINI_ROUND, correct: roundCorrect.current })
          roundCorrect.current = 0
        } else setRoundBreak(null)
        setTi(ti + 1)
        setChosen(null)
        setLastOk(null)
        if (next.switched || endOfRound) {
          if (next.switched) playSound('ruleSwitch', { rule: next.rule })
          setPhase('cue')
        } else setPhase('trial')
        setPhaseStart(now())
      }
    }
  }, [phase, elapsed, phaseStart, ti, trials, now, lastOk])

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
      completed: clearedLevel(correct, trials.length),
      maxCombo,
      extras: { avgReactionMs: correct ? Math.round(reactionSum / correct) : 0, medianResponseMs: median(rts.current) ?? 0, ...split.current },
    })
  }, [phase, correct, incorrect, score, maxCombo, reactionSum, trials.length, onFinish, now])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || phase !== 'trial') return
      const answer = answerFromKey(e, 4)
      if (answer === null) return
      e.preventDefault()
      resolve(answer)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, phase, resolve])

  const tap = useTap((i: number) => resolve(i), 'down')
  const ruleTone =
    trial.rule === 'color'
      ? 'from-violet-500/30 to-blue-500/20 border-violet-400/40'
      : trial.rule === 'shape'
        ? 'from-cyan-500/30 to-blue-500/20 border-cyan-400/40'
        : 'from-coral-500/30 to-amber-500/20 border-coral-400/40'

  useEffect(() => {
    if (paused) return
    if (phase === 'cue') announce(`${trial.switched ? 'New rule. ' : ''}${RULE_LABEL[trial.rule]}.`, 'assertive')
    else if (phase === 'trial') announce(`${trial.stim.color} ${trial.stim.shape}`, 'assertive')
    else if (phase === 'feedback' && !lastOk) announce(chosen === null ? 'Too slow.' : 'Wrong.', 'assertive')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, ti])

  return (
    <GameLayout
      hud={
        <GameHud
          score={score}
          combo={combo}
          progress={(ti + (phase === 'feedback' || phase === 'done' ? 1 : 0)) / trials.length}
          progressLabel={`Trial ${Math.min(ti + 1, trials.length)}/${trials.length}`}
          timer={{ fraction: timeLeft / allowance, seconds: Math.ceil(timeLeft / 1000) }}
          onPause={onRequestPause}
          scoreDelta={delta}
        />
      }
      info={
        <div
          key={`${trial.rule}-${showRule}`}
          className={cn(
            'rounded-2xl border bg-gradient-to-r px-4 py-3 flex items-center justify-between gap-3 min-h-[66px] phone:relative phone:px-3 phone:py-1.5 phone:min-h-16 phone:justify-center phone:text-center',
            showRule ? `${ruleTone} animate-[slideDown_.35s_ease-out]` : 'from-white/[0.03] to-white/[0.03] border-white/10',
          )}
          data-testid="rule-banner"
        >
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'size-9 rounded-xl flex items-center justify-center phone:hidden',
                trial.switched && phase === 'cue' ? 'bg-white/15 animate-[spin_.6s_ease-out]' : 'bg-white/[0.06]',
              )}
            >
              <ArrowLeftRight size={18} />
            </span>
            <div>
              <div className="font-display font-bold text-white text-lg phone:text-xl leading-tight">
                {showRule ? RULE_LABEL[trial.rule] : 'Rule hidden — remember it'}
              </div>
              <div className="text-sm text-ink-200 phone:leading-tight">{showRule ? RULE_HINT[trial.rule] : 'The rule only shows when it changes.'}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 phone:absolute phone:-top-2 phone:right-2">
            {mirror && <span className="chip border-amber-400/40 bg-amber-400/10 text-amber-200">Mirror</span>}
            {trial.switched && phase === 'cue' && <span className="chip border-white/20 bg-white/10 text-white">New rule</span>}
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4 phone:gap-2 phone:flex-1">
        <div className="glass rounded-3xl px-5 flex items-center justify-center h-[clamp(10rem,24svh,12.75rem)] phone:h-auto phone:min-h-28 phone:flex-1 relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{ background: `radial-gradient(260px 120px at 50% 60%, ${COLOR_HEX[trial.stim.color]}33, transparent 70%)` }}
          />
          {phase === 'cue' ? (
            <div className="text-center animate-pop">
              {roundBreak ? (
                <>
                  <div className="label">Round {roundBreak.n} done</div>
                  <div className="font-display text-2xl font-bold text-white mt-1">
                    {roundBreak.correct}/{MINI_ROUND} correct
                  </div>
                  <div className="text-xs text-ink-300 mt-1">{trial.switched ? `Next: ${RULE_LABEL[trial.rule]}` : 'Same rule — keep going'}</div>
                </>
              ) : (
                <>
                  <div className="label">Get set</div>
                  <div className="font-display text-2xl font-bold text-white mt-1">{RULE_LABEL[trial.rule]}</div>
                </>
              )}
              {mirror && <div className="text-amber-300 text-xs font-semibold mt-2">Mirror: tap the opposite position</div>}
            </div>
          ) : (
            <div key={ti} className="relative animate-pop flex items-center justify-center gap-4 sm:gap-6">
              {(trial.decoy ? (trial.activeSide === 'left' ? [trial.stim, trial.decoy] : [trial.decoy, trial.stim]) : [trial.stim]).map((st, k) => {
                const isReal = st === trial.stim
                return (
                  <div key={k} className="flex flex-col items-center gap-2">
                    <div
                      className={cn(
                        'size-32 phone:size-[clamp(5.5rem,20svh,8.5rem)] rounded-3xl bg-white/[0.05] border flex items-center justify-center transition-all',
                        isReal && trial.decoy ? 'border-cyan-400 ring-2 ring-cyan-400/60 shadow-[0_0_30px_-6px_#22d3ee]' : 'border-white/10',
                        !isReal && 'opacity-80',
                        phase === 'feedback' && isReal && (lastOk ? 'animate-[flashGreen_.4s_ease-out]' : 'animate-[flashRed_.4s_ease-out]'),
                      )}
                    >
                      {stimHidden ? <span className="font-display text-4xl font-bold text-ink-300">?</span> : <StimView stim={st} size="66%" />}
                    </div>
                    <span className={cn('text-sm capitalize [@media(max-height:330px)]:hidden', isReal ? 'text-ink-200' : 'text-ink-400')}>
                      {stimHidden ? (isReal ? 'hidden' : '') : `${st.color} ${st.shape}`}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          {phase === 'feedback' && (
            <span
              className={cn(
                'absolute top-3 right-3 size-8 rounded-full flex items-center justify-center animate-pop',
                lastOk ? 'bg-emerald-400 text-ink-900' : 'bg-coral-400 text-ink-900',
              )}
              aria-hidden="true"
            >
              {lastOk ? <Check size={18} strokeWidth={3} /> : <X size={18} strokeWidth={3} />}
            </span>
          )}
        </div>

        {/* Buttons */}
        <div className="tile-grid is-roomy grid-cols-4" role="group" aria-label="Response buttons" data-board tabIndex={-1} onKeyDown={onArrow}>
          {trial.buttons.map((b, i) => {
            const isAnswer = i === trial.answer
            const revealed = phase === 'feedback'
            return (
              <button
                key={i}
                type="button"
                data-idx={i}
                aria-disabled={phase !== 'trial'}
                {...tap(i)}
                aria-label={`Button ${i + 1}: ${b.color} ${b.shape}`}
                className={cn(
                  'tile min-h-[110px] phone:min-h-[clamp(5.75rem,17svh,7.5rem)] flex-col gap-1.5',
                  revealed && isAnswer && 'tile-correct',
                  revealed && chosen === i && !isAnswer && 'tile-wrong',
                  phase === 'cue' && 'opacity-60',
                )}
              >
                <span
                  data-key={i + 1}
                  className="absolute top-1.5 left-2 text-xs font-bold text-ink-300 tabular-nums phone:hidden before:content-[attr(data-key)]"
                  aria-hidden="true"
                />
                <StimView stim={b} size={44} />
                <span className="text-xs text-ink-200 capitalize leading-tight text-center phone:[word-spacing:100vw]">
                  {b.color} {b.shape}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </GameLayout>
  )
}
