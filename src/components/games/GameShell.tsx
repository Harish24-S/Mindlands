import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, HelpCircle, Keyboard, Play, RotateCcw, Square, X } from 'lucide-react'
import { Modal } from '@/components/common/Modal'
import { useGameClock } from '@/hooks/useGameClock'
import { usePageMeta } from '@/hooks/usePageMeta'
import { playSound } from '@/lib/audio'
import { cn } from '@/lib/cn'
import { getDailyChallenge } from '@/lib/dailyChallenge'
import { applyLadder, describeTune } from '@/lib/difficulty'
import { MODIFIERS, modifierBonus, parseModifiers, type ModifierId } from '@/lib/modifiers'
import { useSearchParams } from 'react-router-dom'
import { isEndlessUnlocked, isLevelUnlocked, type RecordOutcome } from '@/lib/progression'
import { hashString, randomSeed, seedToCode } from '@/lib/random'
import { LEVELS_PER_GAME, TIER_COLORS, formatScore, titleForPlayerLevel } from '@/lib/scoring'
import { store, useSave } from '@/lib/store'
import type { GameId, GameResult, PlayMode } from '@/types'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'
import type { LevelConfigBase } from '@/games/types'
import { toast } from '@/components/progression/Toasts'
import { ResultsScreen } from './ResultsScreen'

type Phase = 'intro' | 'countdown' | 'play' | 'stageClear' | 'complete' | 'results'

interface Props {
  gameId: GameId
  mode: PlayMode
  /** Seed from the URL (replays / shared links). */
  seedParam: number | null
}

const NO_MODS: ModifierId[] = []

interface StageAccum {
  score: number
  correct: number
  incorrect: number
  timeMs: number
  maxCombo: number
  stagesCleared: number
  extras: Record<string, number>
}

const emptyAccum = (): StageAccum => ({ score: 0, correct: 0, incorrect: 0, timeMs: 0, maxCombo: 0, stagesCleared: 0, extras: {} })

export function GameShell({ gameId, mode, seedParam }: Props) {
  const game = GAMES[gameId]
  const save = useSave()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // Modifiers apply to plain level play only (never the shared daily, quests or the warm-up).
  const modsParam = params.get('mods')
  const modifiers = useMemo(
    () => (mode.kind === 'level' && !mode.warmup ? parseModifiers(modsParam, gameId, save) : NO_MODS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [modsParam, gameId, mode.kind],
  )
  const newModifiers = modifiers.filter((m) => !save.profile.seenModifiers.includes(m))
  const bonus = modifierBonus(modifiers)
  const [phase, setPhase] = useState<Phase>('intro')
  const [paused, setPaused] = useState(false)
  const [runKey, setRunKey] = useState(0)
  const [stage, setStage] = useState(1)
  const [accum, setAccum] = useState<StageAccum>(emptyAccum)
  const [outcome, setOutcome] = useState<{ result: GameResult; record: RecordOutcome } | null>(null)
  const [lastStage, setLastStage] = useState<{ score: number; ok: boolean } | null>(null)
  const baseSeedRef = useRef<number>(seedParam ?? randomSeed())

  // Daily challenge: seed and level are fixed by the date. Quest steps: fixed by the stored quest record.
  const daily = mode.kind === 'daily' ? getDailyChallenge(mode.date) : null
  const questStep = mode.kind === 'quest' ? (save.quests[mode.date]?.steps[mode.step - 1] ?? null) : null
  const level =
    mode.kind === 'level' ? mode.level : mode.kind === 'daily' ? daily!.level : mode.kind === 'quest' ? (questStep?.level ?? 1) : LEVELS_PER_GAME + stage
  // Adaptive tuning applies to personal play (levels, quest steps). The shared Daily Challenge
  // stays identical for everyone; Endless has its own ramp; the warm-up is a fixed taster.
  const adapts = (mode.kind === 'level' && !mode.warmup) || mode.kind === 'quest'
  const tune = adapts ? save.difficulty[gameId].tune : 0
  const { config, tuning } = useMemo(() => {
    const base = game.getLevel(level) as LevelConfigBase & { rounds?: number }
    if (mode.kind === 'level' && mode.warmup && typeof base.rounds === 'number') {
      return {
        config: {
          ...base,
          rounds: Math.max(2, Math.ceil(base.rounds * 0.67)),
          targetScore: Math.round(base.targetScore * 0.67),
          name: 'Warm-up',
          summary: 'A quick taste — two short rounds to get your eyes moving.',
        } as LevelConfigBase,
        tuning: [] as string[],
      }
    }
    if (tune === 0) return { config: base as LevelConfigBase, tuning: [] as string[] }
    const r = applyLadder(base, tune, game.ladder)
    return { config: r.config as LevelConfigBase, tuning: r.applied }
  }, [game, level, mode, tune])
  const seed =
    mode.kind === 'daily'
      ? daily!.seed
      : mode.kind === 'quest'
        ? (questStep?.seed ?? baseSeedRef.current)
        : mode.kind === 'endless'
          ? hashString(`${baseSeedRef.current}-stage-${stage}`)
          : baseSeedRef.current

  const locked = mode.kind === 'level' ? !isLevelUnlocked(save, gameId, mode.level) : mode.kind === 'endless' ? !isEndlessUnlocked(save, gameId) : false
  const questMissing = mode.kind === 'quest' && !questStep
  // Instructions are shown at the point of play the first time; afterwards they're one tap away.
  const introSeen = save.profile.seenIntros.includes(gameId)
  const skipIntro = save.preferences.skipSeenIntros && introSeen && newModifiers.length === 0
  const accent = ACCENT_CLASSES[game.accent]

  usePageMeta({
    title:
      mode.kind === 'daily'
        ? `Daily Challenge · ${game.name}`
        : mode.kind === 'quest'
          ? `Daily Quest · ${game.name}`
          : mode.kind === 'endless'
            ? `${game.name} · Endless`
            : `${game.name} · Level ${level}`,
    noIndex: true,
  })

  // Keep the seed in the URL for level play so a refresh / share reproduces the same puzzle.
  useEffect(() => {
    if (mode.kind !== 'level') return
    const url = new URL(window.location.href)
    if (url.searchParams.get('seed') !== seedToCode(baseSeedRef.current)) {
      url.searchParams.set('seed', seedToCode(baseSeedRef.current))
      window.history.replaceState(null, '', url.toString())
    }
  }, [mode.kind, runKey])

  // Countdown
  const { elapsed: cdElapsed, reset: resetCd } = useGameClock(phase === 'countdown' && !paused)
  const cdNumber = Math.max(0, 3 - Math.floor(cdElapsed / 800))
  useEffect(() => {
    if (phase === 'countdown' && cdElapsed >= 3200) {
      setPhase('play')
    }
  }, [phase, cdElapsed])
  const lastTick = useRef(-1)
  useEffect(() => {
    if (phase !== 'countdown') return
    if (cdNumber !== lastTick.current) {
      lastTick.current = cdNumber
      playSound(cdNumber === 0 ? 'start' : 'tick')
    }
  }, [cdNumber, phase])

  // Short "level clear" beat before the results screen.
  useEffect(() => {
    if (phase !== 'complete') return
    const t = window.setTimeout(() => setPhase('results'), 1250)
    return () => clearTimeout(t)
  }, [phase])

  const start = useCallback(() => {
    store.markIntroSeen(gameId)
    if (modifiers.length) store.markModifiersSeen(modifiers, gameId)
    resetCd()
    lastTick.current = -1
    setPhase('countdown')
  }, [gameId, resetCd, modifiers])

  // Returning players go straight to the countdown; a "How to play" button stays in the top bar.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (phase === 'intro' && skipIntro && !autoStarted.current && !locked && !questMissing) {
      autoStarted.current = true
      start()
    }
  }, [phase, skipIntro, locked, questMissing, start])
  const [showHelp, setShowHelp] = useState(false)

  const restart = useCallback(
    (newSeed: boolean) => {
      if (newSeed && mode.kind !== 'daily') baseSeedRef.current = randomSeed()
      setStage(1)
      setAccum(emptyAccum())
      setOutcome(null)
      setLastStage(null)
      setPaused(false)
      setRunKey((k) => k + 1)
      resetCd()
      lastTick.current = -1
      setPhase('countdown')
    },
    [mode.kind, resetCd],
  )

  const finalizeEndless = useCallback(
    (acc: StageAccum) => {
      const total = acc.correct + acc.incorrect
      const result: GameResult = {
        gameId,
        mode,
        seed: baseSeedRef.current,
        score: acc.score,
        correct: acc.correct,
        incorrect: acc.incorrect,
        accuracy: total ? acc.correct / total : 0,
        timeMs: acc.timeMs,
        completed: acc.stagesCleared > 0,
        maxCombo: acc.maxCombo,
        extras: { ...acc.extras, stagesCleared: acc.stagesCleared },
        targetScore: 0,
      }
      const record = store.record(result)
      setOutcome({ result, record })
      announce(record)
      setPhase('complete')
    },
    [gameId, mode],
  )

  const onFinish = useCallback(
    (partial: Omit<GameResult, 'gameId' | 'mode' | 'seed' | 'targetScore'>) => {
      if (mode.kind === 'endless') {
        const ok = partial.completed && partial.accuracy >= 0.5
        const acc: StageAccum = {
          score: accum.score + partial.score,
          correct: accum.correct + partial.correct,
          incorrect: accum.incorrect + partial.incorrect,
          timeMs: accum.timeMs + partial.timeMs,
          maxCombo: Math.max(accum.maxCombo, partial.maxCombo),
          stagesCleared: accum.stagesCleared + (ok ? 1 : 0),
          extras: { ...accum.extras },
        }
        for (const [k, v] of Object.entries(partial.extras ?? {})) acc.extras[k] = Math.max(acc.extras[k] ?? 0, v)
        setAccum(acc)
        setLastStage({ score: partial.score, ok })
        if (ok) {
          playSound('complete')
          setPhase('stageClear')
        } else {
          finalizeEndless(acc)
        }
        return
      }
      const boosted = bonus > 0 ? Math.round(partial.score * (1 + bonus)) : partial.score
      const result: GameResult = {
        ...partial,
        score: boosted,
        gameId,
        mode,
        seed,
        targetScore: config.targetScore,
        extras: { ...(partial.extras ?? {}), modifierBonusPct: Math.round(bonus * 100), modifierCount: modifiers.length },
      }
      const record = store.record(result)
      setOutcome({ result, record })
      announce(record)
      setPhase('complete')
    },
    [mode, accum, gameId, seed, config.targetScore, finalizeEndless, bonus, modifiers.length],
  )

  const nextStage = () => {
    setStage((s) => s + 1)
    setRunKey((k) => k + 1)
    setPhase('play')
  }

  // Auto-pause when the tab is hidden mid-game.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden' && phase === 'play') setPaused(true)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [phase])

  // Escape toggles pause during play.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'play') setPaused((p) => !p)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  const backHref = mode.kind === 'daily' ? '/daily' : mode.kind === 'quest' ? '/quest' : `/play/${gameId}`

  if (questMissing) {
    return (
      <div className="max-w-lg mx-auto card p-8 text-center">
        <h1 className="text-2xl font-bold mb-2">Quest not found</h1>
        <p className="text-ink-300 mb-6">This quest step isn't in your local save — it may be from another day or device.</p>
        <Link to="/quest" className="btn-primary">
          Today's quest
        </Link>
      </div>
    )
  }

  if (locked) {
    return (
      <div className="max-w-lg mx-auto card p-8 text-center">
        <h1 className="text-2xl font-bold mb-2">Level locked</h1>
        <p className="text-ink-300 mb-6">
          {mode.kind === 'endless'
            ? `Complete all ${LEVELS_PER_GAME} levels of ${game.name} to unlock Endless mode.`
            : `Complete level ${(mode as { level: number }).level - 1} first to unlock this one.`}
        </p>
        <Link to={`/play/${gameId}`} className="btn-primary">
          Back to levels
        </Link>
      </div>
    )
  }

  const Component = game.Component

  return (
    <div className="max-w-2xl mx-auto">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <Link to={backHref} className="btn-ghost -ml-3 px-3" aria-label="Exit to level select">
          <ArrowLeft size={18} /> <span className="hidden sm:inline">Exit</span>
        </Link>
        <div className="flex items-center gap-2 min-w-0">
          <game.icon size={18} className={accent.text} />
          <span className="font-display font-bold text-white truncate">{game.name}</span>
          <span className={cn('chip', TIER_COLORS[config.tier])}>
            {mode.kind === 'daily'
              ? 'Daily'
              : mode.kind === 'quest'
                ? `Quest ${mode.step}/3 · Lv ${level}`
                : mode.kind === 'endless'
                  ? `Stage ${stage}`
                  : mode.warmup
                    ? 'Warm-up'
                    : `Lv ${level}`}
          </span>
          {modifiers.map((m) => (
            <span key={m} className="chip hidden md:inline-flex border-violet-400/40 bg-violet-500/10 text-violet-200" title={MODIFIERS[m].rules[gameId]}>
              {MODIFIERS[m].name}
            </span>
          ))}
          {tune !== 0 && (
            <span
              className={cn(
                'chip hidden sm:inline-flex',
                tune > 0 ? 'border-coral-400/40 bg-coral-400/10 text-coral-200' : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200',
              )}
              title={tuning.join(' · ')}
            >
              {tune > 0 ? `+${tune}` : tune}
            </span>
          )}
        </div>
        <div className="w-[72px] sm:w-[88px] flex justify-end">
          {phase !== 'intro' && phase !== 'results' && (
            <button
              type="button"
              className="btn-icon"
              onClick={() => {
                setShowHelp(true)
                if (phase === 'play') setPaused(true)
              }}
              aria-label="How to play"
            >
              <HelpCircle size={20} />
            </button>
          )}
        </div>
      </div>

      {phase === 'intro' && (
        <IntroScreen
          gameId={gameId}
          config={config}
          mode={mode}
          stage={stage}
          onStart={start}
          showKeyboard={save.preferences.showKeyboardHints}
          skipNext={save.preferences.skipSeenIntros}
          tune={tune}
          tuning={tuning}
          modifiers={modifiers}
          newModifiers={newModifiers}
          bonus={bonus}
        />
      )}

      {phase === 'countdown' && (
        <div className="card p-10 min-h-[380px] flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div className={cn('absolute -inset-20 opacity-40 blur-3xl bg-gradient-to-br', accent.gradient)} aria-hidden="true" />
          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }}
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-center">
            <div className="label mb-4">{config.name}</div>
            <div className="relative size-44 sm:size-52 flex items-center justify-center">
              <span
                key={`b-${cdNumber}`}
                className="absolute inset-0 rounded-full border-2 border-cyan-400/70 animate-[burst_.8s_ease-out_both]"
                aria-hidden="true"
              />
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="url(#cd-grad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 46}
                  strokeDashoffset={2 * Math.PI * 46 * (1 - Math.min(1, cdElapsed / 3200))}
                  style={{ transition: 'stroke-dashoffset 120ms linear' }}
                />
                <defs>
                  <linearGradient id="cd-grad" x1="0" x2="1">
                    <stop offset="0%" stopColor="#a78bfa" />
                    <stop offset="100%" stopColor="#22d3ee" />
                  </linearGradient>
                </defs>
              </svg>
              <div
                key={cdNumber}
                className={cn(
                  'font-display font-extrabold text-white animate-[countdownPop_.8s_ease-out_both] tabular-nums neon',
                  cdNumber === 0 ? 'text-6xl sm:text-7xl text-gradient' : 'text-8xl sm:text-9xl',
                )}
                aria-live="assertive"
              >
                {cdNumber === 0 ? 'GO!' : cdNumber}
              </div>
            </div>
            <div className="text-ink-200 mt-5 max-w-sm">{config.summary}</div>
          </div>
        </div>
      )}

      {(phase === 'play' || phase === 'stageClear') && (
        <div className={cn(phase === 'stageClear' && 'pointer-events-none select-none blur-sm opacity-40')}>
          <Component
            key={runKey}
            config={config}
            seed={seed}
            mode={mode}
            paused={paused || phase !== 'play'}
            stage={mode.kind === 'endless' ? stage : undefined}
            modifiers={modifiers}
            onFinish={onFinish}
            onRequestPause={() => setPaused(true)}
          />
        </div>
      )}

      {phase === 'stageClear' && lastStage && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
          <div className="glass-strong rounded-3xl p-8 max-w-sm w-full text-center animate-pop">
            <div className="label">Stage {stage} cleared</div>
            <div className="font-display text-4xl font-extrabold text-white mt-2">+{formatScore(lastStage.score)}</div>
            <div className="text-ink-300 text-sm mt-1">
              Run total {formatScore(accum.score)} · {accum.stagesCleared} stages
            </div>
            <div className="grid grid-cols-2 gap-3 mt-6">
              <button type="button" className="btn-secondary" onClick={() => finalizeEndless(accum)}>
                <Square size={16} /> Stop & save
              </button>
              <button type="button" className="btn-primary" onClick={nextStage} autoFocus>
                <Play size={16} /> Next stage
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'complete' && outcome && (
        <div className="card min-h-[380px] flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div
            className={cn('absolute inset-0 bg-gradient-to-br opacity-[0.16]', outcome.result.completed ? accent.gradient : 'from-ink-600 to-ink-700')}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }}
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-center gap-4">
            <div
              className={cn('stamp text-2xl sm:text-4xl', !outcome.result.completed && 'border-coral-300/80')}
              style={{ textShadow: outcome.result.completed ? undefined : '0 0 24px rgb(251 113 133 / 0.8)' }}
            >
              {mode.kind === 'endless'
                ? 'Run over'
                : mode.kind === 'quest'
                  ? outcome.record.quest?.completedQuest
                    ? 'Quest clear'
                    : 'Step clear'
                  : outcome.result.completed
                    ? 'Level clear'
                    : 'Not this time'}
            </div>
            <div className="font-display font-extrabold text-5xl sm:text-6xl text-white tabular-nums animate-[rise_.5s_var(--ease-out-expo)_.35s_both]">
              {formatScore(outcome.result.score)}
            </div>
            <div className="text-ink-200 text-sm animate-[rise_.5s_var(--ease-out-expo)_.5s_both]">
              {outcome.record.isNewRecord ? 'New personal best' : `${Math.round(outcome.result.accuracy * 100)}% accuracy`}
            </div>
          </div>
        </div>
      )}

      {phase === 'results' && outcome && (
        <ResultsScreen
          game={game}
          config={config}
          result={outcome.result}
          record={outcome.record}
          onRetry={() => restart(true)}
          onReplaySame={mode.kind === 'level' ? () => restart(false) : undefined}
          onNext={
            mode.kind === 'level' && level < LEVELS_PER_GAME
              ? () => {
                  baseSeedRef.current = randomSeed()
                  navigate(`/play/${gameId}/${level + 1}?seed=${seedToCode(baseSeedRef.current)}${modifiers.length ? `&mods=${modifiers.join(',')}` : ''}`)
                  setStage(1)
                  setAccum(emptyAccum())
                  setOutcome(null)
                  setRunKey((k) => k + 1)
                  setPhase('intro')
                }
              : undefined
          }
          onEndless={
            mode.kind === 'level' && level === LEVELS_PER_GAME && isEndlessUnlocked(outcome.record.save, gameId)
              ? () => navigate(`/play/${gameId}/endless`)
              : undefined
          }
          onNextQuestStep={
            mode.kind === 'quest' && outcome.record.quest?.nextStep
              ? () => {
                  const q = outcome.record.save.quests[(mode as { date: string }).date]
                  const n = outcome.record.quest!.nextStep!
                  navigate(`/play/${q.steps[n - 1].gameId}/quest?date=${(mode as { date: string }).date}&step=${n}`)
                }
              : undefined
          }
        />
      )}

      <Modal open={showHelp} onClose={() => setShowHelp(false)} title={`How to play ${game.name}`} className="max-w-lg">
        <ol className="space-y-2 text-sm text-ink-200">
          {game.howToPlay.map((st: string, i: number) => (
            <li key={i} className="flex gap-2.5">
              <span className={cn('size-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5', accent.bg, accent.text)}>
                {i + 1}
              </span>
              <span>{st}</span>
            </li>
          ))}
        </ol>
        <div className="label mt-5 mb-1.5">Scoring</div>
        <ul className="text-sm text-ink-300 space-y-1">
          {game.scoring.map((st: string, i: number) => (
            <li key={i}>• {st}</li>
          ))}
        </ul>
        <button type="button" className="btn-primary w-full mt-6" onClick={() => setShowHelp(false)} autoFocus>
          Got it
        </button>
      </Modal>

      <Modal open={paused && phase === 'play' && !showHelp} title="Paused" hideClose>
        <p className="text-ink-300 mb-6">The timer is stopped. Take a breath.</p>
        <div className="grid gap-2.5">
          <button type="button" className="btn-primary" onClick={() => setPaused(false)} autoFocus>
            <Play size={18} /> Resume
          </button>
          <button type="button" className="btn-secondary" onClick={() => restart(mode.kind !== 'daily')}>
            <RotateCcw size={18} /> Restart
          </button>
          <Link to={backHref} className="btn-ghost">
            <X size={18} /> Quit to {mode.kind === 'daily' ? 'daily challenge' : 'level select'}
          </Link>
        </div>
      </Modal>
    </div>
  )
}

function announce(record: RecordOutcome) {
  if (record.leveledUpTo) {
    toast.levelUp(record.leveledUpTo, titleForPlayerLevel(record.leveledUpTo))
    playSound('levelup')
  }
  // Achievements are listed on the results screen itself; just play the sound.
  if (record.unlockedAchievements.length) window.setTimeout(() => playSound('unlock'), 700)
}

function IntroScreen({
  gameId,
  config,
  mode,
  stage,
  onStart,
  showKeyboard,
  skipNext,
  tune,
  tuning,
  modifiers,
  newModifiers,
  bonus,
}: {
  gameId: GameId
  config: LevelConfigBase
  mode: PlayMode
  stage: number
  onStart: () => void
  showKeyboard: boolean
  skipNext: boolean
  tune: number
  tuning: string[]
  modifiers: ModifierId[]
  newModifiers: ModifierId[]
  bonus: number
}) {
  const game = GAMES[gameId]
  const accent = ACCENT_CLASSES[game.accent]
  const hasPointer = typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches
  return (
    <div className="card p-6 sm:p-10 relative overflow-hidden">
      <div className={cn('absolute -top-24 -right-24 size-72 rounded-full blur-3xl opacity-30 bg-gradient-to-br', accent.gradient)} aria-hidden="true" />
      <div className="relative">
        <div className="flex items-start gap-4">
          <span className={cn('size-14 rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br text-white', accent.gradient)}>
            <game.icon size={28} />
          </span>
          <div>
            <div className="label">
              {mode.kind === 'daily'
                ? 'Daily challenge'
                : mode.kind === 'quest'
                  ? `Daily Quest · step ${mode.step} of 3`
                  : mode.kind === 'endless'
                    ? `Endless · stage ${stage}`
                    : mode.warmup
                      ? 'Warm-up · about 60 seconds'
                      : `Level ${config.level} · ${config.tier}`}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-1">{game.name}</h1>
            <p className="text-ink-200 mt-1">{game.tagline}</p>
          </div>
        </div>

        <div className="mt-6 glass rounded-2xl p-4">
          <div className="font-display font-bold text-white">{config.name}</div>
          <div className="text-sm text-ink-300 mt-0.5">{config.summary}</div>
          {tune !== 0 && (
            <div
              className={cn(
                'mt-2 inline-flex items-center gap-1.5 chip normal-case tracking-normal',
                tune > 0 ? 'border-coral-400/40 bg-coral-400/10 text-coral-200' : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200',
              )}
              title={tuning.join(' · ')}
            >
              {describeTune(tune)} for you: {tuning.join(', ')}
            </div>
          )}
          {mode.kind !== 'endless' && (
            <div className="text-xs text-ink-400 mt-2">
              Target for 3★: <span className="text-amber-300 font-semibold">{formatScore(config.targetScore)}</span> · 2★ at{' '}
              {formatScore(Math.ceil(config.targetScore * 0.6))}
            </div>
          )}
        </div>

        {modifiers.length > 0 && (
          <div className="mt-4 rounded-2xl border border-violet-400/30 bg-violet-500/10 p-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="label text-violet-200">Modifiers on · +{Math.round(bonus * 100)}% score</div>
              {newModifiers.length > 0 && <span className="chip border-amber-400/40 bg-amber-400/10 text-amber-200">New to you</span>}
            </div>
            <ul className="mt-2 space-y-2">
              {modifiers.map((m) => (
                <li key={m} className="text-sm text-ink-100">
                  <span className="font-display font-bold text-white">{MODIFIERS[m].name}.</span> {MODIFIERS[m].rules[gameId]}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <div className="label mb-2">How to play</div>
            <ol className="space-y-2 text-sm text-ink-200">
              {game.howToPlay.map((s: string, i: number) => (
                <li key={i} className="flex gap-2.5">
                  <span className={cn('size-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5', accent.bg, accent.text)}>
                    {i + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <div className="label mb-2">Scoring</div>
            <ul className="space-y-1.5 text-sm text-ink-200">
              {game.scoring.map((s: string, i: number) => (
                <li key={i} className="flex gap-2">
                  <span className="text-ink-400">•</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
            {showKeyboard && hasPointer && game.keyboard && (
              <div className="mt-3 text-xs text-ink-400 flex items-start gap-1.5">
                <Keyboard size={14} className="mt-0.5 shrink-0" />
                <span>{game.keyboard.join(' · ')} · Esc pauses</span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
          <button type="button" className="btn-primary w-full sm:w-auto px-8 text-lg min-h-14" onClick={onStart} autoFocus>
            <Play size={20} className="fill-white" /> {mode.kind === 'level' && mode.warmup ? 'Start warm-up' : 'Start'}
          </button>
          <label className="flex items-center gap-2 text-sm text-ink-300 cursor-pointer select-none">
            <input
              type="checkbox"
              className="size-4 accent-cyan-400"
              checked={skipNext}
              onChange={(e) => store.setPreferences({ skipSeenIntros: e.target.checked })}
            />
            Skip this screen next time (a help button stays in the game)
          </label>
        </div>
      </div>
    </div>
  )
}
