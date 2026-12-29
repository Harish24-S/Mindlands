import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, HelpCircle, Keyboard, Pause, Play, RotateCcw, Square, X } from 'lucide-react'
import { Modal } from '@/components/common/Modal'
import { useGameClock } from '@/hooks/useGameClock'
import { focusQuietly, useGameStage } from '@/hooks/useGameStage'
import { usePageMeta } from '@/hooks/usePageMeta'
import { PHONE } from '@/hooks/useMediaQuery'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { burst, GOLD } from '@/lib/fx'
import { clearRewards, playSound, setInPlay } from '@/lib/audio'
import { SoundQuickControls } from '@/components/settings/SoundSettings'
import { cn } from '@/lib/cn'
import { getDailyChallenge } from '@/lib/dailyChallenge'
import { applyLadder, describeTune } from '@/lib/difficulty'
import { MODIFIERS, modifierBonus, parseModifiers, type ModifierId } from '@/lib/modifiers'
import { useSearchParams } from 'react-router-dom'
import { isEndlessUnlocked, isLevelUnlocked, type RecordOutcome } from '@/lib/progression'
import { hashString, randomSeed, seedToCode } from '@/lib/random'
import { remixModifiers } from '@/lib/remix'
import { LEVELS_PER_GAME, TIER_COLORS, formatScore, playerLevelFromXp, titleForPlayerLevel } from '@/lib/scoring'
import { store, useSave } from '@/lib/store'
import type { GameId, GameResult, PlayMode } from '@/types'
import { GAME_COMPONENTS } from '@/games/components'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'
import type { LevelConfigBase } from '@/games/types'
import { toast } from '@/components/progression/Toasts'
import { ResultsScreen } from './ResultsScreen'
import { AnnounceContext, type Announce } from './session'

type Phase = 'intro' | 'countdown' | 'play' | 'stageClear' | 'complete' | 'results'

interface Props {
  gameId: GameId
  mode: PlayMode
  /** Seed from the URL (replays / shared links). */
  seedParam: number | null
}

const NO_MODS: ModifierId[] = []

/** One countdown beat (3, 2, 1, GO!). */
const BEAT_MS = 800
/** The countdown waits for the screen change to finish: long enough for the entrance to play out. */
const SETTLE_MS = 340
const SETTLE_REDUCED_MS = 60
/** Beat between closing the pause menu and the clock running again. */
const RESUME_MS = 1000
/** Taps this soon after a screen change were meant for the previous screen. */
const STRAY_TAP_MS = 300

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
  const remixParam = params.get('remix')
  const modifiers = useMemo(
    () => {
      if (mode.kind !== 'level' || mode.warmup || mode.challenge) return NO_MODS
      const remix = remixModifiers(save, remixParam, gameId)
      return remix.length ? remix : parseModifiers(modsParam, gameId, save)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [modsParam, remixParam, gameId, mode.kind],
  )
  const newModifiers = modifiers.filter((m) => !save.profile.seenModifiers.includes(m))
  const bonus = modifierBonus(modifiers)
  const [phase, setPhase] = useState<Phase>('intro')
  const [paused, setPaused] = useState(false)
  const [resuming, setResuming] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const helpFromMenu = useRef(false)
  /** False while the countdown screen is still arriving; the countdown clock only runs once it is true. */
  const [ready, setReady] = useState(false)
  const [countdown, setCountdown] = useState({ id: 0, beats: 3 })
  const [runKey, setRunKey] = useState(0)
  const [stage, setStage] = useState(1)
  const [accum, setAccum] = useState<StageAccum>(emptyAccum)
  const [outcome, setOutcome] = useState<{ result: GameResult; record: RecordOutcome } | null>(null)
  const [lastStage, setLastStage] = useState<{ score: number; ok: boolean } | null>(null)
  // One value per session: `randomSeed()` in the ref call would run again on every render.
  const [firstSeed] = useState(() => seedParam ?? randomSeed())
  const baseSeedRef = useRef(firstSeed)
  const challenge = mode.kind === 'level' && mode.challenge === true
  const reduce = useReducedMotion()

  const sessionRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const { align, focusBoard, rememberFocus, forgetFocus } = useGameStage(stageRef)

  // Screen-reader announcer. Written straight to the DOM so an announcement never re-renders the game.
  const politeRef = useRef<HTMLDivElement>(null)
  const assertiveRef = useRef<HTMLDivElement>(null)
  const announceTimer = useRef(0)
  const announce = useCallback<Announce>((message, urgency = 'polite') => {
    const el = urgency === 'assertive' ? assertiveRef.current : politeRef.current
    // A trailing no-break space makes a repeated message count as new.
    const other = urgency === 'assertive' ? politeRef.current : assertiveRef.current
    if (other) other.textContent = ''
    if (el) el.textContent = el.textContent === message ? `${message}\u00a0` : message
    // Then clear it, so nobody browsing the page later finds a stale "Go!".
    clearTimeout(announceTimer.current)
    announceTimer.current = window.setTimeout(() => {
      for (const region of [politeRef.current, assertiveRef.current]) if (region) region.textContent = ''
    }, 5000)
  }, [])

  // Swallows a double click or a last frantic tap that lands on the screen that just appeared.
  const phaseAt = useRef(0)
  const isStrayTap = () => performance.now() - phaseAt.current < STRAY_TAP_MS

  // Daily challenge: seed and level are fixed by the date. Quest steps: fixed by the stored quest record.
  const daily = mode.kind === 'daily' ? getDailyChallenge(mode.date) : null
  const questStep = mode.kind === 'quest' ? (save.quests[mode.date]?.steps[mode.step - 1] ?? null) : null
  const level =
    mode.kind === 'level' ? mode.level : mode.kind === 'daily' ? daily!.level : mode.kind === 'quest' ? (questStep?.level ?? 1) : LEVELS_PER_GAME + stage
  // Adaptive tuning applies to personal play (levels, quest steps). The shared Daily Challenge
  // stays identical for everyone; Endless has its own ramp; the warm-up is a fixed taster.
  // A friend's challenge runs at the standard settings, so both players get the same puzzle.
  const adapts = (mode.kind === 'level' && !mode.warmup && !mode.challenge) || mode.kind === 'quest'
  // Fixed for the length of a run: recording a result moves the stored tune while the finished board is still on screen.
  const [tune, setTune] = useState(() => (adapts ? save.difficulty[gameId].tune : 0))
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

  const locked =
    mode.kind === 'level' ? !mode.challenge && !isLevelUnlocked(save, gameId, mode.level) : mode.kind === 'endless' ? !isEndlessUnlocked(save, gameId) : false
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
      window.history.replaceState(window.history.state, '', url.toString())
    }
  }, [mode.kind, runKey])

  // Countdown: runs only when the stage is in place, nothing is paused and the tab is visible.
  const { elapsed: cdElapsed, reset: resetCd } = useGameClock(phase === 'countdown' && ready && !paused)
  const cdTotal = (countdown.beats + 1) * BEAT_MS
  const cdNumber = Math.max(0, countdown.beats - Math.floor(cdElapsed / BEAT_MS))
  const lastTick = useRef(-1)
  const beginCountdown = useCallback(
    (beats: number) => {
      resetCd()
      lastTick.current = -1
      forgetFocus()
      setReady(false)
      setPaused(false)
      setResuming(false)
      setCountdown((c) => ({ id: c.id + 1, beats }))
      setPhase('countdown')
    },
    [resetCd, forgetFocus],
  )
  useEffect(() => {
    if (phase !== 'countdown' || ready || paused) return
    let raf = 0
    const t = window.setTimeout(
      () => {
        raf = requestAnimationFrame(() => setReady(true))
      },
      reduce ? SETTLE_REDUCED_MS : SETTLE_MS,
    )
    return () => {
      clearTimeout(t)
      cancelAnimationFrame(raf)
    }
  }, [phase, ready, paused, reduce, countdown.id])
  useEffect(() => {
    if (phase === 'countdown' && ready && cdElapsed >= cdTotal) setPhase('play')
  }, [phase, ready, cdElapsed, cdTotal])
  useEffect(() => {
    if (phase !== 'countdown' || !ready || cdNumber === lastTick.current) return
    lastTick.current = cdNumber
    playSound(cdNumber === 0 ? 'start' : 'count')
    if (cdNumber === 0) {
      announce('Go!', 'assertive')
      // Someone who scrolled during the countdown is brought back before the clock starts.
      align(reduce ? 'instant' : 'smooth')
    }
  }, [cdNumber, phase, ready, align, announce, reduce])

  // Ambient sound steps back while a game is on; leaving or restarting drops rewards still waiting to play.
  useEffect(() => {
    setInPlay(phase === 'countdown' || phase === 'play')
    if (phase !== 'results') clearRewards()
    return () => setInPlay(false)
  }, [phase])
  useEffect(() => {
    if (phase === 'complete' && outcome) playSound(outcome.result.completed ? 'levelClear' : 'gameOver')
  }, [phase, outcome])

  // The stamp lands with a burst that grows with the tier, so an Expert clear feels bigger than a Beginner one.
  useEffect(() => {
    if (phase !== 'complete' || !outcome?.result.completed) return
    const t = window.setTimeout(() => {
      const stamp = stageRef.current?.querySelector('.stamp')
      burst(stamp, { colors: GOLD, count: 18 + config.level * 3, power: 7 + config.level * 0.35, shape: config.level >= 7 ? 'star' : 'spark', size: 8 })
    }, 330)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, outcome])

  // Every screen change: put the page where the new screen belongs and give it keyboard focus.
  // A layout effect, so both happen before the new screen is painted — nothing visibly jumps.
  useLayoutEffect(() => {
    phaseAt.current = performance.now()
    const session = sessionRef.current
    if (!session) return
    if (phase === 'intro') {
      align()
      focusQuietly(session.querySelector<HTMLElement>('[data-start]'))
    } else if (phase === 'countdown') {
      align()
      focusQuietly(stageRef.current)
    } else if (phase === 'complete') {
      focusQuietly(stageRef.current)
    } else if (phase === 'results') {
      align()
      focusQuietly(session.querySelector<HTMLElement>('[data-results-heading]'))
    }
  }, [phase, countdown.id, align])

  // Play starts or resumes: focus goes to the board, unless the player has moved to something else on the page.
  useLayoutEffect(() => {
    if (phase !== 'play') return
    if (paused) {
      if (resuming) focusQuietly(stageRef.current)
      return
    }
    const at = document.activeElement
    if (at && at !== document.body && !stageRef.current?.contains(at)) return
    focusBoard()
  }, [phase, paused, resuming, runKey, focusBoard])

  const pause = useCallback(() => {
    setResuming(false)
    setPaused(true)
  }, [])

  // Turning the phone swaps the layout, so line the stage up again. (Not on every resize: mobile
  // browsers fire that whenever the address bar moves.)
  useEffect(() => {
    if (phase !== 'countdown' && phase !== 'play') return
    const mq = window.matchMedia('(orientation: portrait)')
    const onTurn = () => {
      // The board changes shape in the player's hands, so the clock waits for them.
      if (window.matchMedia(PHONE).matches) pause()
      requestAnimationFrame(() => align())
    }
    mq.addEventListener('change', onTurn)
    return () => mq.removeEventListener('change', onTurn)
  }, [phase, align, pause])

  // Short "level clear" beat before the results screen.
  useEffect(() => {
    if (phase !== 'complete') return
    const t = window.setTimeout(() => setPhase('results'), 1250)
    return () => clearTimeout(t)
  }, [phase])

  const start = useCallback(() => {
    store.markIntroSeen(gameId)
    if (modifiers.length) store.markModifiersSeen(modifiers, gameId)
    beginCountdown(3)
  }, [gameId, beginCountdown, modifiers])

  // Returning players go straight to the countdown; a "How to play" button stays in the top bar.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (phase === 'intro' && skipIntro && !autoStarted.current && !locked && !questMissing) {
      autoStarted.current = true
      start()
    }
  }, [phase, skipIntro, locked, questMissing, start])
  const restart = useCallback(
    (newSeed: boolean) => {
      saveRun.current()
      if (newSeed && mode.kind !== 'daily' && !challenge) baseSeedRef.current = randomSeed()
      setStage(1)
      setAccum(emptyAccum())
      setOutcome(null)
      setLastStage(null)
      setTune(adapts ? save.difficulty[gameId].tune : 0)
      setRunKey((k) => k + 1)
      beginCountdown(3)
    },
    [mode.kind, challenge, beginCountdown, adapts, save.difficulty, gameId],
  )

  // Stages already cleared in an Endless run that isn't finished yet. Leaving, restarting or closing the page
  // saves them; only the stage in progress is lost.
  const unsaved = useRef<StageAccum | null>(null)
  const saveRun = useRef(() => {})
  const endlessResult = useCallback(
    (acc: StageAccum): GameResult => {
      const total = acc.correct + acc.incorrect
      return {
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
    },
    [gameId, mode],
  )
  useEffect(() => {
    saveRun.current = () => {
      const acc = unsaved.current
      if (!acc) return
      unsaved.current = null
      celebrate(store.record(endlessResult(acc)))
      toast.push({
        kind: 'info',
        title: 'Endless run saved',
        body: `${formatScore(acc.score)} points, ${acc.stagesCleared} ${acc.stagesCleared === 1 ? 'stage' : 'stages'} cleared.`,
      })
    }
  }, [endlessResult])
  useEffect(() => {
    const onHide = (e: PageTransitionEvent) => {
      if (e.persisted) return // the page may come back, run and all
      saveRun.current()
      store.flush()
    }
    window.addEventListener('pagehide', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      saveRun.current()
    }
  }, [])

  const finalizeEndless = useCallback(
    (acc: StageAccum) => {
      unsaved.current = null
      const result = endlessResult(acc)
      const record = store.record(result)
      setOutcome({ result, record })
      celebrate(record)
      setPhase('complete')
    },
    [endlessResult],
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
          unsaved.current = acc
          playSound('levelClear')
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
      celebrate(record)
      setPhase('complete')
    },
    [mode, accum, gameId, seed, config.targetScore, finalizeEndless, bonus, modifiers.length],
  )

  // Later endless stages get a short count-in, so the first tap is never a surprise.
  const nextStage = () => {
    setStage((s) => s + 1)
    setRunKey((k) => k + 1)
    beginCountdown(1)
  }

  const resume = useCallback(() => {
    if (phase === 'countdown') beginCountdown(countdown.beats)
    else if (phase === 'play') setResuming(true)
    else setPaused(false)
  }, [phase, beginCountdown, countdown.beats])
  useEffect(() => {
    if (!resuming) return
    const t = window.setTimeout(() => {
      setResuming(false)
      setPaused(false)
    }, RESUME_MS)
    return () => clearTimeout(t)
  }, [resuming])

  // Auto-pause when the tab is hidden, during the countdown as well.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden' && (phase === 'play' || phase === 'countdown')) pause()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [phase, pause])

  // Escape pauses and resumes. (Dialogs that close on Escape stop the event before it gets here.)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || (phase !== 'play' && phase !== 'countdown')) return
      if (paused && !resuming) resume()
      else pause()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, paused, resuming, pause, resume])

  // Holding Enter or Space must not press a button again and again (or press the next screen's button),
  // and Space or an arrow key on the game itself must not scroll the page.
  const onKeyDownCapture = (e: ReactKeyboardEvent) => {
    sessionRef.current?.setAttribute('data-keys', '')
    const press = e.key === 'Enter' || e.key === ' '
    if (press && e.repeat) e.preventDefault()
    const target = e.target as HTMLElement
    if ((e.key === ' ' || e.key.startsWith('Arrow')) && (target === stageRef.current || target.hasAttribute('data-board'))) e.preventDefault()
  }

  const outcomeLabel = !outcome
    ? ''
    : mode.kind === 'endless'
      ? 'Run over'
      : mode.kind === 'quest'
        ? outcome.record.quest?.completedQuest
          ? 'Quest clear'
          : 'Step clear'
        : outcome.result.completed
          ? 'Level clear'
          : 'Not this time'
  useEffect(() => {
    if (phase === 'complete' && outcome) {
      announce(`${outcomeLabel}. Final score ${formatScore(outcome.result.score)}, ${Math.round(outcome.result.accuracy * 100)}% accuracy.`)
    }
  }, [phase, outcome, outcomeLabel, announce])

  const closeHelp = () => {
    setShowHelp(false)
    // Opened from the pause menu, help goes back to it.
    if (helpFromMenu.current) helpFromMenu.current = false
    else resume()
  }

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

  const Component = GAME_COMPONENTS[gameId]
  const inStage = phase === 'countdown' || phase === 'play' || phase === 'stageClear' || phase === 'complete'
  const levelLabel =
    mode.kind === 'daily'
      ? 'Daily challenge'
      : mode.kind === 'quest'
        ? `Daily Quest step ${mode.step}`
        : mode.kind === 'endless'
          ? `Endless stage ${stage}`
          : mode.warmup
            ? 'Warm-up'
            : `Level ${level}`
  // The intro and results screens bring their own h1; in between, the game name is the page heading.
  const NameTag = inStage ? 'h1' : 'span'

  return (
    <AnnounceContext.Provider value={announce}>
      <div
        ref={sessionRef}
        className={cn('game-session max-w-2xl mx-auto', `accent-${game.accent}`)}
        onKeyDownCapture={onKeyDownCapture}
        onPointerDownCapture={() => sessionRef.current?.removeAttribute('data-keys')}
      >
        <div ref={politeRef} className="sr-only" role="status" aria-live="polite" />
        <div ref={assertiveRef} className="sr-only" role="alert" aria-live="assertive" />
        {/* Top bar */}
        {/* On a phone the HUD's pause button leads to everything here, so during play the space goes to the game. */}
        {inStage && <h1 className="sr-only hidden phone:block">{game.name}</h1>}
        <div className={cn('flex items-center justify-between gap-3 mb-3 phone:mb-2', inStage && 'phone:hidden')}>
          <Link data-sound="back" to={backHref} className="btn-ghost -ml-3 px-3 min-w-11" aria-label="Exit to level select">
            <ArrowLeft size={18} /> <span className="hidden sm:inline">Exit</span>
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <game.icon size={18} className={accent.text} />
            <NameTag className="font-display font-bold text-white truncate text-base tracking-normal">{game.name}</NameTag>
            <span className={cn('chip whitespace-nowrap shrink-0', TIER_COLORS[config.tier])}>
              {mode.kind === 'daily'
                ? 'Daily'
                : mode.kind === 'quest'
                  ? `Quest ${mode.step}/${questStep ? save.quests[mode.date].steps.length : mode.step} · Lv ${level}`
                  : mode.kind === 'endless'
                    ? `Stage ${stage}`
                    : mode.warmup
                      ? 'Warm-up'
                      : challenge
                        ? 'Challenge'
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
            {(phase === 'countdown' || phase === 'play') && (
              <button
                type="button"
                className="btn-icon"
                onClick={() => {
                  setShowHelp(true)
                  pause()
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
            onStart={() => {
              if (!isStrayTap()) start()
            }}
            showKeyboard={save.preferences.showKeyboardHints}
            skipNext={save.preferences.skipSeenIntros}
            tune={tune}
            tuning={tuning}
            modifiers={modifiers}
            newModifiers={newModifiers}
            bonus={bonus}
          />
        )}

        {inStage && (
          <div ref={stageRef} className="game-stage" role="region" aria-label={`${game.name}, ${levelLabel}`} aria-describedby="game-objective" tabIndex={-1}>
            <p id="game-objective" className="sr-only">
              {game.objective} {config.summary}
            </p>
            {/* Mounted from the countdown on, so nothing shifts when play starts. Inert whenever input doesn't count. */}
            <div
              inert={phase !== 'play' || paused}
              aria-hidden={phase !== 'play' || undefined}
              // Out of sight while paused, so stopping the clock can't be used to study the board.
              className={cn('transition-opacity duration-150', paused && !resuming && 'opacity-0')}
              onFocusCapture={(e) => rememberFocus(e.target)}
            >
              <Component
                key={runKey}
                config={config}
                seed={seed}
                mode={mode}
                paused={paused || phase !== 'play'}
                stage={mode.kind === 'endless' ? stage : undefined}
                modifiers={modifiers}
                onFinish={onFinish}
                onRequestPause={pause}
              />
            </div>

            {phase === 'countdown' && (
              <StageCover gradient={accent.gradient}>
                <button type="button" className="btn-icon absolute top-1.5 right-1.5 hidden phone:inline-flex" onClick={pause} aria-label="Pause the countdown">
                  <Pause size={20} />
                </button>
                <div className="label">{mode.kind === 'endless' && stage > 1 ? `Stage ${stage} · ${config.name}` : config.name}</div>
                <CountdownRing number={ready ? cdNumber : null} progress={cdElapsed / cdTotal} />
                <div className="max-w-md">
                  <p className="font-display font-bold text-white text-lg sm:text-xl leading-snug">{game.objective}</p>
                  <p className="text-ink-200 text-sm mt-1.5">{config.summary}</p>
                  {modifiers.map((m) => (
                    <p key={m} className="text-violet-200 text-sm mt-1.5">
                      <span className="font-semibold">{MODIFIERS[m].name}.</span> {MODIFIERS[m].rules[gameId]}
                    </p>
                  ))}
                  {save.preferences.showKeyboardHints && game.keyboard && hasFinePointer() && (
                    <p className="text-ink-300 text-xs mt-2.5 flex items-center justify-center gap-1.5">
                      <Keyboard size={14} aria-hidden="true" /> {game.keyboard.join(' · ')} · Esc pauses
                    </p>
                  )}
                </div>
              </StageCover>
            )}

            {resuming && (
              <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                <div className="glass-strong rounded-3xl px-8 py-5 text-center animate-pop">
                  <div className="label">Resuming</div>
                  <div className="font-display text-3xl font-bold text-white mt-1">Get ready</div>
                </div>
              </div>
            )}

            {phase === 'complete' && outcome && (
              <StageCover gradient={outcome.result.completed ? accent.gradient : 'from-ink-600 to-ink-700'}>
                <div
                  className={cn('stamp text-2xl sm:text-4xl', !outcome.result.completed && 'border-coral-300/80')}
                  style={{ textShadow: outcome.result.completed ? undefined : '0 0 24px rgb(251 113 133 / 0.8)' }}
                >
                  {outcomeLabel}
                </div>
                <div className="font-display font-extrabold text-5xl sm:text-6xl text-white tabular-nums animate-[rise_.5s_var(--ease-out-expo)_.35s_both]">
                  {formatScore(outcome.result.score)}
                </div>
                <div className="text-ink-200 text-sm animate-[rise_.5s_var(--ease-out-expo)_.5s_both]">
                  {outcome.record.beatBest ? 'New personal best' : `${Math.round(outcome.result.accuracy * 100)}% accuracy`}
                </div>
              </StageCover>
            )}
          </div>
        )}

        <Modal
          open={phase === 'stageClear' && lastStage !== null}
          title={`Stage ${stage} cleared`}
          hideClose
          manualReturnFocus
          className="max-w-sm text-center"
        >
          <div className="font-display text-4xl font-extrabold text-white">+{formatScore(lastStage?.score ?? 0)}</div>
          <div className="text-ink-300 text-sm mt-1">
            Run total {formatScore(accum.score)} · {accum.stagesCleared} {accum.stagesCleared === 1 ? 'stage' : 'stages'}
          </div>
          <div className="grid grid-cols-2 gap-3 mt-6">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                if (!isStrayTap()) finalizeEndless(accum)
              }}
            >
              <Square size={16} /> Stop & save
            </button>
            <button
              type="button"
              className="btn-primary"
              data-autofocus
              onClick={() => {
                if (!isStrayTap()) nextStage()
              }}
            >
              <Play size={16} /> Next stage
            </button>
          </div>
        </Modal>

        {phase === 'results' && outcome && (
          <ResultsScreen
            game={game}
            config={config}
            result={outcome.result}
            record={outcome.record}
            standard={tune === 0 && modifiers.length === 0}
            onRetry={() => {
              if (!isStrayTap()) restart(true)
            }}
            onReplaySame={mode.kind === 'level' && !challenge ? () => restart(false) : undefined}
            onNext={
              mode.kind === 'level' && level < LEVELS_PER_GAME && isLevelUnlocked(outcome.record.save, gameId, level + 1)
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

        <Modal open={showHelp} onClose={closeHelp} title={`How to play ${game.name}`} className="max-w-lg" manualReturnFocus>
          <ol className="space-y-2 text-sm text-ink-200">
            {game.howToPlay.map((st: string, i: number) => (
              <li key={i} className="flex gap-2.5">
                <span className={cn('size-5 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5', accent.bg, accent.text)}>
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
          <button type="button" className="btn-primary w-full mt-6" onClick={closeHelp} data-autofocus>
            Got it
          </button>
        </Modal>

        <Modal open={paused && !resuming && !showHelp && (phase === 'play' || phase === 'countdown')} title="Paused" hideClose manualReturnFocus>
          <p className="text-ink-300 mb-6">The timer is stopped. Take a breath — you get a moment to settle before it starts again.</p>
          <div className="grid gap-2.5">
            <button type="button" className="btn-primary" onClick={resume} data-autofocus>
              <Play size={18} /> Resume
            </button>
            <button type="button" className="btn-secondary" onClick={() => restart(mode.kind !== 'daily')}>
              <RotateCcw size={18} /> Restart
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                helpFromMenu.current = true
                setShowHelp(true)
              }}
            >
              <HelpCircle size={18} /> How to play
            </button>
            <Link to={backHref} data-sound="back" className="btn-ghost">
              <X size={18} />
              {accum.stagesCleared > 0
                ? 'Save run and quit'
                : `Quit to ${mode.kind === 'daily' ? 'daily challenge' : mode.kind === 'quest' ? 'quest' : 'level select'}`}
            </Link>
          </div>
          <SoundQuickControls />
        </Modal>
      </div>
    </AnnounceContext.Provider>
  )
}

const hasFinePointer = () => typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches

/** Opaque panel over the stage. It covers the mounted game exactly, so the page keeps its height. */
function StageCover({ gradient, children }: { gradient: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 rounded-3xl overflow-hidden bg-ink-900 border border-white/[0.08] animate-[stageIn_.3s_var(--ease-out-expo)]">
      <div className={cn('absolute inset-0 opacity-[0.16] bg-gradient-to-br', gradient)} aria-hidden="true" />
      <div
        className="absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }}
        aria-hidden="true"
      />
      <div className="relative h-full overflow-y-auto flex flex-col items-center p-4 sm:p-6">
        <div className="my-auto flex flex-col items-center gap-3 sm:gap-4 text-center">{children}</div>
      </div>
    </div>
  )
}

/** `number` is null until the screen has settled: the ring is there, the count hasn't begun. */
function CountdownRing({ number, progress }: { number: number | null; progress: number }) {
  const c = 2 * Math.PI * 46
  return (
    <div className="cd-ring relative flex items-center justify-center shrink-0" aria-hidden="true" data-count={number ?? 'waiting'}>
      {number !== null && <span key={`b-${number}`} className="absolute inset-0 rounded-full border-2 border-cyan-400/70 animate-[burst_.8s_ease-out_both]" />}
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="url(#cd-grad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, progress))}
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
        key={number ?? 'waiting'}
        className={cn(
          'cd-number font-display font-extrabold tabular-nums',
          number === null ? 'cd-word text-ink-300' : 'text-white neon animate-[countdownPop_.8s_ease-out_both]',
          number === 0 && 'cd-word text-gradient',
        )}
      >
        {number === null ? 'Ready?' : number === 0 ? 'GO!' : number}
      </div>
    </div>
  )
}

function celebrate(record: RecordOutcome) {
  if (record.leveledUpTo) {
    const before = playerLevelFromXp(record.save.stats.totalXp - record.xp.total).title
    const title = titleForPlayerLevel(record.leveledUpTo)
    toast.levelUp(record.leveledUpTo, title === before ? null : title)
  }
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
  const hasPointer = hasFinePointer()
  return (
    <div className="card p-6 sm:p-10 relative overflow-clip">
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
                  ? `Daily Quest · step ${mode.step}`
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
            <ol id="how-to-play" className="space-y-2 text-sm text-ink-200">
              {game.howToPlay.map((s: string, i: number) => (
                <li key={i} className="flex gap-2.5">
                  <span className={cn('size-5 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5', accent.bg, accent.text)}>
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

        {/* Pinned to the bottom of the screen until reached, so starting never needs a scroll. */}
        <div className="intro-start sticky bottom-0 z-10 mt-6 -mx-6 px-6 sm:-mx-10 sm:px-10 pt-3 pb-3">
          <button type="button" className="btn-primary w-full sm:w-auto px-8 text-lg min-h-14" onClick={onStart} data-start aria-describedby="how-to-play">
            <Play size={20} className="fill-white" /> {mode.kind === 'level' && mode.warmup ? 'Start warm-up' : 'Start'}
          </button>
        </div>
        <div className="mt-1">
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
