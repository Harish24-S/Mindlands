import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Award, Check, Home, Infinity as InfinityIcon, LockOpen, Repeat, RotateCcw, Share2, Sparkles, Target, Timer, X } from 'lucide-react'
import { Confetti } from '@/components/common/Confetti'
import { CountUp } from '@/components/common/CountUp'
import { AchievementBadge } from '@/components/progression/AchievementBadge'
import { ACHIEVEMENT_MAP } from '@/lib/achievements'
import { clearRewards, queueRewards, type SoundName } from '@/lib/audio'
import { cn } from '@/lib/cn'
import type { RecordOutcome } from '@/lib/progression'
import { formatPct, formatScore, formatTime, starScoreCutoffs } from '@/lib/scoring'
import { ACCENT_CLASSES } from '@/games/registry'
import type { GameDefinition, LevelConfigBase } from '@/games/types'
import type { GameResult } from '@/types'
import { ShareButton } from '@/components/common/ShareButton'
import { BadgesNear, NextGames, SessionStrip, StarRow, XpGain } from './ResultsParts'
import { challengeCode, challengeUrl, type ShareCardData } from '@/lib/shareCard'
import { WORLDS, locationIndexForLevel, isLocationOpen } from '@/lib/worlds'
import { CalendarDays, CalendarRange, MapPin } from 'lucide-react'
import { AdSlot } from '@/components/ads/AdSlot'
import { ADS } from '@/lib/site'
import { describeTune } from '@/lib/difficulty'
import { TrendingDown, TrendingUp, Gauge } from 'lucide-react'

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  game: GameDefinition<any>
  config: LevelConfigBase
  result: GameResult
  record: RecordOutcome
  /** Played at the level's standard settings, so its challenge code gives a friend the same puzzle. */
  standard: boolean
  onRetry: () => void
  onReplaySame?: () => void
  onNext?: () => void
  onEndless?: () => void
  onNextQuestStep?: () => void
}

export function ResultsScreen({ game, config, result, record, standard, onRetry, onReplaySame, onNext, onEndless, onNextQuestStep }: Props) {
  const accent = ACCENT_CLASSES[game.accent]
  const [fire, setFire] = useState(0)
  // A badge can unlock on a failed run; it gets its own card, not confetti over a loss.
  const big = result.completed && (record.stars === 3 || record.beatBest || record.unlockedAchievements.length > 0 || record.unlockedEndless)
  const cutoffs = useMemo(() => starScoreCutoffs(result.targetScore), [result.targetScore])
  const isEndless = result.mode.kind === 'endless'
  // How far off the next star was, but only when it was close enough to be worth another go.
  const nextCut = result.score < cutoffs.two ? cutoffs.two : result.score < cutoffs.three ? cutoffs.three : null
  const gap =
    !isEndless && result.completed && nextCut !== null && nextCut - result.score <= nextCut * 0.25
      ? `${formatScore(nextCut - result.score)} points from ${nextCut === cutoffs.two ? 'two' : 'three'} stars`
      : null
  const isDaily = result.mode.kind === 'daily'
  const isQuest = result.mode.kind === 'quest'
  const isFirstEver = record.save.stats.totalPlays === 1
  const questDone = Boolean(record.quest?.completedQuest)
  const questSteps = (result.mode.kind === 'quest' && record.save.quests[result.mode.date]?.steps) || []
  const stepsDone = questSteps.filter((x) => x.completedAt).length

  useEffect(() => {
    if (big) {
      const t = window.setTimeout(() => setFire((f) => f + 1), 350)
      return () => clearTimeout(t)
    }
  }, [big, result.completed])

  // Rewards in rising order of importance, after the stars have landed. At most three, so it stays a flourish.
  useEffect(() => {
    const earned: SoundName[] = []
    if (record.xp.total > 0 && result.completed) earned.push('xp')
    if (record.unlockedNextLevel || record.unlockedEndless) earned.push('unlock')
    if (record.beatBest) earned.push('best')
    if (record.unlockedAchievements.length) earned.push('achievement')
    if (record.leveledUpTo) earned.push('levelUp')
    if (questDone) earned.push('quest')
    queueRewards(earned.slice(-3), isEndless ? 500 : 700 + record.stars * 300)
    return clearRewards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const headline = isEndless
    ? `${record.save.stats.perGame[game.id].bestEndlessStage > 0 ? 'Run over' : 'Run over'} — ${result.extras?.stagesCleared ?? 0} stage${(result.extras?.stagesCleared ?? 0) === 1 ? '' : 's'} cleared`
    : questDone
      ? 'Quest complete!'
      : !result.completed
        ? result.score >= cutoffs.two * 0.6
          ? 'So close'
          : 'Not this time'
        : record.stars === 3
          ? 'Flawless!'
          : record.stars === 2
            ? 'Great work!'
            : 'Level complete'

  const nextName = game.levels.find((l: { level: number }) => l.level === config.level + 1)?.name

  const shareUrl = isDaily ? `${window.location.origin}/daily/${(result.mode as { date: string }).date}` : window.location.href

  // A location opens when its gate level (3, 6, 9) is completed for the first time in level play.
  const openedLocation = (() => {
    if (result.mode.kind !== 'level' || !result.completed || !record.unlockedNextLevel) return null
    const lvl = result.mode.level
    if (lvl % 3 !== 0 || lvl >= 12) return null
    const idx = locationIndexForLevel(lvl + 1)
    return isLocationOpen(record.save, game.id, idx) ? WORLDS[game.id].locations[idx] : null
  })()
  const locationName = result.mode.kind === 'level' || isQuest ? WORLDS[game.id].locations[locationIndexForLevel(config.level)]?.name : undefined
  const isPerfect = result.completed && result.incorrect === 0 && result.correct >= 10
  const hues = WORLDS[game.id].hues
  const cardKind = isDaily ? 'daily' : record.beatBest ? 'best' : isPerfect ? 'perfect' : 'result'
  const cardHeadline = isDaily
    ? `Daily challenge · ${(result.mode as { date: string }).date}`
    : record.beatBest
      ? 'New personal best'
      : isPerfect
        ? 'Perfect round'
        : isEndless
          ? 'Endless run'
          : result.completed
            ? 'Level complete'
            : `Level ${config.level} attempt`
  const code = !isDaily && !isEndless ? challengeCode(game.id, config.level, result.seed) : undefined
  const cardData: ShareCardData = {
    kind: cardKind,
    headline: cardHeadline,
    title: game.name,
    subtitle: isEndless ? `${result.extras?.stagesCleared ?? 0} stages cleared` : `Level ${config.level}${locationName ? ` · ${locationName}` : ''}`,
    score: result.score,
    stars: isEndless ? undefined : record.stars,
    accuracy: result.accuracy,
    code,
    url: isDaily ? shareUrl : code ? challengeUrl(window.location.origin, game.id, config.level, result.seed) : shareUrl,
    accent: hues,
    chips: [
      { label: 'Accuracy', value: formatPct(result.accuracy) },
      { label: 'Time', value: formatTime(result.timeMs) },
      ...(result.maxCombo > 1 ? [{ label: 'Combo', value: `${result.maxCombo}×` }] : []),
    ],
  }

  return (
    <div className="relative">
      {fire > 0 && <Confetti fireKey={fire} />}
      <div className={cn('card overflow-hidden', `accent-${game.accent}`)}>
        <div
          className={cn(
            'relative overflow-hidden px-6 pt-8 pb-6 phone:px-4 phone:pt-4 phone:pb-4 sm:px-10 text-center bg-gradient-to-b',
            result.completed ? accent.gradient : 'from-ink-600 to-ink-700',
          )}
        >
          <div className="absolute inset-0 bg-ink-950/45" aria-hidden="true" />
          {result.completed && (
            <div
              className="absolute left-1/2 top-1/2 size-[150vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.1]"
              style={{ background: 'repeating-conic-gradient(from 0deg, transparent 0deg 12deg, white 12deg 16deg)' }}
              aria-hidden="true"
            />
          )}
          <div className="relative">
            <div className="label text-white/70">{isDaily ? 'Daily challenge' : isEndless ? 'Endless mode' : `${game.name} · Level ${config.level}`}</div>
            <h1 tabIndex={-1} data-results-heading className="text-3xl sm:text-4xl font-extrabold text-white mt-1 animate-rise outline-none">
              {headline}
            </h1>
            {!isEndless && (
              <div className="mt-5 phone:mt-1 [@media(max-height:560px)_and_(orientation:landscape)]:hidden">
                <StarRow stars={record.stars} />
              </div>
            )}
            <div className="mt-4 phone:mt-1">
              <div className="label text-white/70 phone:hidden">Final score</div>
              <div className="font-display font-extrabold text-6xl sm:text-7xl phone:text-5xl text-white tabular-nums leading-none mt-1">
                <CountUp value={result.score} duration={1200} delay={300} />
              </div>
              {gap && <p className="mt-3 phone:mt-1.5 text-white/90 font-semibold">{gap}</p>}
              {record.beatBest ? (
                <div
                  className="mt-3 phone:mt-1.5 inline-flex items-center gap-1.5 chip border-amber-400/50 bg-amber-400/20 text-amber-200 animate-pop"
                  style={{ animationDelay: '900ms', animationFillMode: 'both' }}
                >
                  <Sparkles size={13} /> New personal best, up {formatScore(result.score - record.previousBest)}
                </div>
              ) : record.previousBest > 0 ? (
                <div className="mt-3 phone:mt-1.5 text-sm text-white/80">Your best is {formatScore(record.previousBest)}</div>
              ) : result.completed && !isEndless ? (
                <div className="mt-3 phone:mt-1.5 text-sm text-white/80">First score on the board</div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-8 phone:p-4 grid grid-cols-[minmax(0,1fr)] gap-6 phone:gap-5">
          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5 phone:[&>.btn-ghost]:col-span-2">
            {onNextQuestStep && result.completed && (
              <button type="button" className="btn-primary col-span-2 min-h-14 text-lg" onClick={onNextQuestStep}>
                Next quest step <ArrowRight size={20} />
              </button>
            )}
            {isQuest && questDone && (
              <Link to="/quest" className="btn-primary col-span-2 min-h-14 text-lg">
                See your completed quest <ArrowRight size={20} />
              </Link>
            )}
            {onNext && result.completed && (
              <button type="button" className="btn-arcade col-span-2 min-h-[4.5rem] !justify-between px-5 sm:px-7 text-left" onClick={onNext}>
                <span className="flex items-center gap-3.5 min-w-0">
                  {record.unlockedNextLevel && (
                    <LockOpen size={26} className="unlock-pop shrink-0" style={{ animationDelay: '1.3s', animationFillMode: 'backwards' }} />
                  )}
                  <span className="min-w-0">
                    <span className="block text-xl font-extrabold leading-tight">Next level</span>
                    <span className="block text-sm font-semibold opacity-80 truncate">
                      {config.level + 1}. {nextName}
                    </span>
                  </span>
                </span>
                <ArrowRight size={26} className="shrink-0" />
              </button>
            )}
            {onEndless && (
              <button type="button" className="btn-primary col-span-2 min-h-14 text-lg" onClick={onEndless}>
                <InfinityIcon size={20} /> Play Endless
              </button>
            )}
            <button
              type="button"
              className={cn(
                result.completed && (onNext || onNextQuestStep || questDone) ? 'btn-secondary' : 'btn-primary',
                !onReplaySame && 'phone:col-span-2',
              )}
              onClick={onRetry}
            >
              <RotateCcw size={18} /> {isDaily ? 'Play again' : 'Retry'}
            </button>
            {onReplaySame && (
              <button type="button" className="btn-secondary" onClick={onReplaySame} title="Replay this exact puzzle layout">
                <Repeat size={18} /> Replay same puzzle
              </button>
            )}
            <Link to="/" className={cn('btn-ghost', onReplaySame && 'col-span-2')}>
              <Home size={18} /> Done, back to dashboard
            </Link>
          </div>

          {/* XP */}
          <div>
            <XpGain totalXp={record.save.stats.totalXp} gained={record.xp.total} note={record.xp.note} />
            {(record.xp.accuracyBonus > 0 || record.xp.starBonus > 0 || record.xp.firstClearBonus > 0) && (
              <div className="flex flex-wrap gap-2 mt-3 text-xs">
                {record.xp.base > 0 && (
                  <span className="chip border-white/10 bg-white/[0.04] text-ink-200 normal-case tracking-normal">Base +{record.xp.base}</span>
                )}
                {record.xp.accuracyBonus > 0 && (
                  <span className="chip border-emerald-400/30 bg-emerald-400/10 text-emerald-300 normal-case tracking-normal">
                    Accuracy +{record.xp.accuracyBonus}
                  </span>
                )}
                {record.xp.starBonus > 0 && (
                  <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-300 normal-case tracking-normal">Stars +{record.xp.starBonus}</span>
                )}
                {record.xp.firstClearBonus > 0 && (
                  <span className="chip border-cyan-400/30 bg-cyan-400/10 text-cyan-300 normal-case tracking-normal">
                    First clear +{record.xp.firstClearBonus}
                  </span>
                )}
              </div>
            )}
          </div>

          {(!isQuest || questDone) && <NextGames save={record.save} current={game.id} failed={!result.completed} firstEver={isFirstEver} />}

          {/* Unlocks */}
          {(record.unlockedAchievements.length > 0 || record.unlockedEndless || (record.streakExtended && !isFirstEver) || openedLocation || record.weekly) && (
            <div className="grid gap-2">
              {openedLocation && (
                <div
                  className="flex items-center gap-3 rounded-2xl border px-4 py-3 animate-rise"
                  style={{ borderColor: `${hues[0]}55`, background: `linear-gradient(90deg, ${hues[0]}22, transparent)` }}
                >
                  <span
                    className="size-10 rounded-xl text-ink-900 flex items-center justify-center shrink-0"
                    style={{ background: `linear-gradient(135deg, ${hues[0]}, ${hues[1]})` }}
                  >
                    <MapPin size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs uppercase tracking-wider font-bold" style={{ color: hues[0] }}>
                      New location opened
                    </div>
                    <div className="font-display font-semibold text-white">{openedLocation.name}</div>
                    <div className="text-xs text-ink-300">{openedLocation.blurb}</div>
                  </div>
                  <Link to={`/worlds/${game.id}`} className="btn-ghost text-sm shrink-0">
                    Map
                  </Link>
                </div>
              )}
              {record.weekly && (
                <div className="flex items-center gap-3 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 animate-rise">
                  <span className="size-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-ink-900 flex items-center justify-center shrink-0">
                    <CalendarRange size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs uppercase tracking-wider text-cyan-300 font-bold">
                      {record.weekly.completedWeek ? 'Weekly challenge complete' : 'Weekly goal done'}
                    </div>
                    <div className="font-display font-semibold text-white">{record.weekly.goalsDone.join(' · ')}</div>
                    <div className="text-xs text-ink-300">+{record.weekly.xp} XP</div>
                  </div>
                </div>
              )}
              {record.unlockedAchievements.map((id, i) => {
                const a = ACHIEVEMENT_MAP[id]
                return (
                  <div
                    key={id}
                    className="flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 animate-rise"
                    style={{ animationDelay: `${800 + i * 150}ms` }}
                  >
                    <AchievementBadge id={id} unlocked size={52} animate />
                    <div>
                      <div className="text-xs uppercase tracking-wider text-amber-300 font-bold">Achievement unlocked</div>
                      <div className="font-display font-semibold text-white">{a?.name}</div>
                    </div>
                  </div>
                )
              })}
              {record.unlockedEndless && (
                <div className="flex items-center gap-3 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 animate-rise">
                  <span className="size-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-ink-900 flex items-center justify-center shrink-0">
                    <InfinityIcon size={20} />
                  </span>
                  <div>
                    <div className="text-xs uppercase tracking-wider text-cyan-300 font-bold">Endless mode unlocked</div>
                    <div className="font-display font-semibold text-white">{game.name} now goes beyond level 12.</div>
                  </div>
                </div>
              )}
              {record.streakExtended && !isFirstEver && (
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 animate-rise">
                  <span className="size-10 rounded-xl bg-white/[0.08] text-amber-300 flex items-center justify-center shrink-0">
                    <CalendarDays size={20} />
                  </span>
                  <div>
                    <div className="font-display font-semibold text-white">Day {record.save.stats.daysPlayed} in Mindlands</div>
                    {record.streak > 1 && <div className="text-sm text-ink-200">{record.streak} days in a row</div>}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat icon={<Target size={16} />} label="Accuracy" value={formatPct(result.accuracy)} tone="text-cyan-300" />
            <Stat icon={<Timer size={16} />} label="Time" value={formatTime(result.timeMs)} />
            <Stat icon={<Check size={16} className="text-emerald-400" />} label="Correct" value={String(result.correct)} />
            <Stat icon={<X size={16} className="text-coral-400" />} label="Incorrect" value={String(result.incorrect)} />
          </div>

          {/* Target ring */}
          {!isEndless && (
            <div className="glass rounded-2xl p-4 flex items-center gap-5">
              <ScoreRing score={result.score} two={cutoffs.two} three={cutoffs.three} />
              <div className="flex-1 min-w-0">
                <div className="label">Star targets</div>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {[
                    ['★', 'Clear the level', result.completed],
                    ['★★', formatScore(cutoffs.two), result.completed && result.score >= cutoffs.two],
                    ['★★★', formatScore(cutoffs.three), result.completed && result.score >= cutoffs.three],
                  ].map(([k, v, ok]) => (
                    <li
                      key={String(k)}
                      className={cn('flex items-center justify-between rounded-lg px-2.5 py-1', ok ? 'bg-amber-400/10 text-amber-200' : 'text-ink-300')}
                    >
                      <span className="font-semibold tracking-wider">{k as string}</span>
                      <span className="tabular-nums">{v as string}</span>
                    </li>
                  ))}
                </ul>
                {!result.completed && (
                  <div className="text-xs text-coral-300 mt-2">
                    {game.id === 'memory-matrix' ? 'Finish with a life left to clear the level.' : 'Get at least 4 in 10 right to clear the level.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {(result.extras?.modifierCount ?? 0) > 0 && (
            <div className="rounded-2xl border border-violet-400/30 bg-violet-500/10 px-4 py-3 text-sm flex items-center justify-between gap-3">
              <span className="text-ink-100">
                <span className="font-display font-bold text-white">
                  {result.extras!.modifierCount} modifier{result.extras!.modifierCount === 1 ? '' : 's'}
                </span>{' '}
                on — score includes a +{result.extras!.modifierBonusPct}% bonus.
              </span>
            </div>
          )}

          {/* Adaptive difficulty */}
          {record.adaptive && (
            <div
              className={cn(
                'rounded-2xl border px-4 py-3 flex items-start gap-3 text-sm',
                record.adaptive.delta > 0
                  ? 'border-coral-400/30 bg-coral-400/[0.07]'
                  : record.adaptive.delta < 0
                    ? 'border-emerald-400/30 bg-emerald-400/[0.07]'
                    : 'border-white/[0.08] bg-white/[0.03]',
              )}
              aria-live="polite"
            >
              <span
                className={cn(
                  'size-9 rounded-xl flex items-center justify-center shrink-0',
                  record.adaptive.delta > 0
                    ? 'bg-coral-400/20 text-coral-200'
                    : record.adaptive.delta < 0
                      ? 'bg-emerald-400/20 text-emerald-200'
                      : 'bg-white/[0.06] text-ink-200',
                )}
              >
                {record.adaptive.delta > 0 ? <TrendingUp size={18} /> : record.adaptive.delta < 0 ? <TrendingDown size={18} /> : <Gauge size={18} />}
              </span>
              <div className="min-w-0">
                <div className="font-display font-semibold text-white">
                  {record.adaptive.delta > 0
                    ? 'Next time: a notch harder'
                    : record.adaptive.delta < 0
                      ? 'Next time: a notch easier'
                      : `Difficulty: ${describeTune(record.adaptive.tune).toLowerCase()}`}
                </div>
                <div className="text-ink-300">{record.adaptive.reason}.</div>
                {record.adaptive.delta !== 0 && (
                  <div className="text-xs text-ink-400 mt-1">
                    One change at a time:{' '}
                    {game.ladder[record.adaptive.delta > 0 ? 'harder' : 'easier'][Math.abs(record.adaptive.tune) - 1]?.label ?? 'adjusted'}.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quest progress */}
          {isQuest && record.quest && (
            <div className="glass rounded-2xl p-4 flex items-center justify-between gap-3">
              <div>
                <div className="label">Daily Quest</div>
                <div className="font-display font-bold text-white">
                  {questDone ? `All ${record.quest.total} steps done` : `${stepsDone} of ${record.quest.total} steps done`}
                </div>
              </div>
              <div className="flex gap-1.5" role="img" aria-label={`${stepsDone} of ${record.quest.total} steps done`}>
                {Array.from({ length: record.quest.total }, (_, i) => (
                  <span key={i} className={cn('size-3 rounded-full', questSteps[i]?.completedAt ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]' : 'bg-white/10')} />
                ))}
              </div>
            </div>
          )}

          {!isFirstEver && <BadgesNear save={record.save} />}

          <SessionStrip save={record.save} />

          {/* Share card: image via native share, text + link fallback, challenge code for seeded replays */}
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 grid sm:grid-cols-[1fr_auto] gap-3 items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Share2 size={16} className="text-cyan-300" />
                {cardKind === 'daily'
                  ? 'Share today’s challenge'
                  : cardKind === 'best'
                    ? 'Share your new best'
                    : cardKind === 'perfect'
                      ? 'Share this perfect round'
                      : 'Share this result'}
              </div>
              {code ? (
                <p className="text-xs text-ink-300 mt-1">
                  Challenge code <code className="font-mono font-bold text-white bg-white/[0.06] rounded px-1.5 py-0.5">{code}</code> — friends can enter it on
                  the Daily page {standard ? 'to play this same puzzle.' : 'to play this level at its standard settings.'}
                </p>
              ) : (
                <p className="text-xs text-ink-300 mt-1">
                  {isDaily ? 'Everyone gets the same daily puzzle, so friends can compare scores.' : 'The card is drawn on your device; nothing is uploaded.'}
                </p>
              )}
            </div>
            <ShareButton data={cardData} />
          </div>
          <p className="text-xs text-ink-400 text-center">
            <Award size={11} className="inline -mt-0.5 mr-1" />
            Scores are personal bests stored on this device — not a global leaderboard.
          </p>
          {/* Post-game ad: disabled until configured; kept well clear of the action buttons and visibly labelled. */}
          {ADS.enabled && <AdSlot slot={ADS.slots.results} className="mt-8" labelled />}
        </div>
      </div>
    </div>
  )
}

function ScoreRing({ score, two, three }: { score: number; two: number; three: number }) {
  const size = 150
  const r = 64
  const c = 2 * Math.PI * r
  const frac = Math.min(1, three ? score / three : 0)
  const twoAngle = (two / three) * 360
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(frac * 100)} percent of the three-star target`}
    >
      <svg width={size} height={size} viewBox="0 0 150 150" className="-rotate-90">
        <circle cx="75" cy="75" r={r} stroke="rgba(255,255,255,0.08)" strokeWidth="10" fill="none" />
        <circle
          cx="75"
          cy="75"
          r={r}
          stroke="url(#sr-grad)"
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ ['--circ' as string]: c, animation: 'ringGrow 1.4s var(--ease-out-expo) .3s both', filter: 'drop-shadow(0 0 8px rgba(251,191,36,.7))' }}
        />
        {/* 2★ tick */}
        <line x1="75" y1="4" x2="75" y2="16" stroke="rgba(255,255,255,0.7)" strokeWidth="2" transform={`rotate(${twoAngle} 75 75)`} />
        <defs>
          <linearGradient id="sr-grad" x1="0" x2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#fb7185" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display font-extrabold text-2xl text-white tabular-nums">{Math.round(frac * 100)}%</span>
        <span className="text-xs uppercase tracking-wider text-ink-300">of 3★ target</span>
      </div>
    </div>
  )
}

function Stat({ icon, label, value, tone = 'text-white' }: { icon: React.ReactNode; label: string; value: string; tone?: string }) {
  return (
    <div className="glass rounded-2xl p-3.5">
      <div className="flex items-center gap-1.5 text-xs text-ink-300">
        {icon} {label}
      </div>
      <div className={cn('font-display text-2xl font-bold mt-1 tabular-nums', tone)}>{value}</div>
    </div>
  )
}
