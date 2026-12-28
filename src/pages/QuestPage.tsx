import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Check, Clock, Map as MapIcon, Play, Share2, Sparkles } from 'lucide-react'
import { Fold } from '@/components/common/Fold'
import { Stars } from '@/components/common/Stars'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useShare } from '@/hooks/useShare'
import { cn } from '@/lib/cn'
import { formatDateLong, todayKey } from '@/lib/dailyChallenge'
import { QUEST_BONUS_XP, QUEST_STEP_XP, STEP_OVERHEAD_MS, questMinutes, questProgress, questStreak, questSummary, questsCompleted } from '@/lib/quest'
import { TIER_COLORS, formatPct, formatScore } from '@/lib/scoring'
import { store, useSave } from '@/lib/store'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'
import { estimateLevelMs } from '@/games/levels'
import type { LevelConfigBase } from '@/games/types'

const formatStepTime = (ms: number) => (ms < 75_000 ? 'about 1 min' : `about ${Math.round(ms / 30_000) / 2} min`)

export function QuestPage() {
  usePageMeta({
    title: 'Daily Quest',
    description: 'Your personalised Daily Quest: a few short brain games chosen from your own play history, about five minutes in all.',
    path: '/quest',
    noIndex: true,
  })
  const save = useSave()
  const today = todayKey()
  useEffect(() => {
    store.ensureQuest(today)
  }, [today])
  const quest = save.quests[today]
  const { share, copied } = useShare()
  if (!quest) return null
  const prog = questProgress(quest)
  const streak = questStreak(save, today)
  const sum = questSummary(save, quest)
  const completedQuests = questsCompleted(save)

  return (
    <div className="grid gap-6 max-w-3xl mx-auto stagger">
      <header className="card relative overflow-hidden p-5 sm:p-8">
        <div className="absolute -top-24 -right-16 size-72 rounded-full bg-violet-600/30 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-24 -left-10 size-64 rounded-full bg-cyan-500/20 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="chip border-violet-400/40 bg-violet-500/15 text-violet-200">
              <MapIcon size={13} /> Daily Quest
            </span>
            <span className="text-xs text-ink-300 phone:hidden">{formatDateLong(today)}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-3">
            {prog.complete ? 'Quest complete' : prog.done === 0 ? `${prog.total} short games, built for you` : `${prog.total - prog.done} to go`}
          </h1>
          <p className="text-ink-200 mt-2 max-w-xl">
            {prog.complete
              ? 'That’s everything for today. A different mix arrives tomorrow.'
              : `Picked from your own history. About ${questMinutes(quest)} minutes in all. Play the steps in any order, or stop whenever you like.`}
          </p>
          <div className="mt-5 flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2 phone:w-full">
              {quest.steps.map((s, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-2.5 w-12 phone:w-auto phone:flex-1 rounded-full transition-all',
                    s.completedAt ? 'bg-gradient-to-r from-violet-400 to-cyan-400 shadow-[0_0_10px_#22d3ee]' : 'bg-white/10',
                  )}
                />
              ))}
              <span className="text-sm font-semibold text-white ml-1 tabular-nums">
                {prog.done}/{prog.total}
              </span>
            </div>
            {streak > 1 && <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-300">🔥 {streak} days in a row</span>}
            <span className="chip border-white/10 bg-white/[0.04] text-ink-200 normal-case tracking-normal">
              +{QUEST_STEP_XP} XP / step · +{QUEST_BONUS_XP} bonus
            </span>
          </div>
          {!prog.complete && prog.nextStep && (
            <Link
              to={`/play/${quest.steps[prog.nextStep - 1].gameId}/quest?date=${today}&step=${prog.nextStep}`}
              className="btn-primary mt-6 min-h-14 px-7 text-lg"
            >
              <Play size={20} className="fill-white" /> {prog.done === 0 ? 'Start quest' : `Continue · step ${prog.nextStep}`}
            </Link>
          )}
          {prog.complete && (
            <>
              <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="What you earned">
                {[
                  ['Quest score', formatScore(sum.score)],
                  ['Stars', `${sum.stars}/${sum.maxStars}`],
                  ['XP earned', `+${formatScore(sum.xp)}`],
                  sum.bests > 0 ? ['Bests beaten', String(sum.bests)] : ['Accuracy', sum.accuracy === null ? '—' : formatPct(sum.accuracy)],
                ].map(([k, v]) => (
                  <div key={k} className="glass rounded-2xl p-3.5">
                    <dt className="text-sm text-ink-200">{k}</dt>
                    <dd className="font-display text-2xl font-extrabold text-white tabular-nums mt-0.5">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap gap-3 items-center">
                <Link to="/" className="btn-primary">
                  <Check size={16} /> Done for today
                </Link>
                <Link to="/worlds" className="btn-secondary">
                  Play something else
                </Link>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    share({
                      title: 'Mindlands Daily Quest',
                      text: `Daily Quest ${today} done — ${quest.steps.map((s) => `${GAMES[s.gameId].name} ${'★'.repeat(s.stars)}`).join(', ')} · ${formatScore(sum.score)} points.`,
                      url: window.location.origin,
                    })
                  }
                >
                  <Share2 size={16} /> {copied ? 'Copied!' : 'Share'}
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <ol className="relative grid gap-3 pl-0" aria-label="Quest steps">
        <span
          className="absolute left-[2.1rem] top-8 bottom-8 w-px bg-gradient-to-b from-violet-400/60 via-cyan-400/40 to-transparent hidden sm:block"
          aria-hidden="true"
        />
        {quest.steps.map((step, i) => {
          const game = GAMES[step.gameId]
          const accent = ACCENT_CLASSES[game.accent]
          const cfg = game.getLevel(step.level) as LevelConfigBase
          const done = Boolean(step.completedAt)
          const isNext = prog.nextStep === i + 1
          const Icon = game.icon
          const body = (
            <>
              <div className="flex items-center gap-4 phone:gap-3">
                <span
                  className={cn(
                    'relative size-14 phone:size-12 rounded-2xl flex items-center justify-center shrink-0 text-white bg-gradient-to-br',
                    done ? 'from-emerald-400 to-cyan-500' : accent.gradient,
                  )}
                >
                  {done ? <Check size={26} strokeWidth={3} /> : <Icon size={26} />}
                  <span className="absolute -top-2 -left-2 size-6 rounded-full bg-ink-800 border border-white/15 text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg font-bold text-white">{game.name}</h2>
                    <span className={cn('chip', TIER_COLORS[cfg.tier])}>Lv {step.level}</span>
                  </div>
                  <div className="text-sm text-ink-300 mt-0.5">
                    {cfg.name}
                    <span className="phone:hidden"> · </span>
                    <span className="text-ink-400 phone:hidden">{cfg.summary}</span>
                  </div>
                  <div className={cn('text-xs mt-1.5 inline-flex items-center gap-1.5', done ? 'text-emerald-300' : 'text-cyan-300')}>
                    <Sparkles size={12} /> {step.reason}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {done ? (
                    <>
                      <div className="font-display font-bold text-white tabular-nums">{formatScore(step.score ?? 0)}</div>
                      <Stars value={step.stars} size={13} />
                    </>
                  ) : isNext ? (
                    <span className="btn-primary text-sm px-4 phone:px-0 phone:w-11">
                      <Play size={14} className="fill-white" /> <span className="phone:sr-only">Play</span>
                    </span>
                  ) : (
                    <span className="text-sm text-ink-200 inline-flex phone:hidden items-center gap-1 whitespace-nowrap">
                      <Clock size={13} /> {formatStepTime(estimateLevelMs(step.gameId, step.level) + STEP_OVERHEAD_MS)}
                    </span>
                  )}
                </div>
              </div>
            </>
          )
          return (
            <li key={i}>
              {isNext ? (
                <Link
                  to={`/play/${step.gameId}/quest?date=${today}&step=${i + 1}`}
                  className="card card-hover card-edge block p-4 ring-1 ring-cyan-400/40"
                  style={{ ['--edge-color' as string]: 'rgb(34 211 238 / 0.6)' }}
                >
                  {body}
                </Link>
              ) : done ? (
                <Link
                  to={`/play/${step.gameId}/quest?date=${today}&step=${i + 1}`}
                  className="card card-hover block p-4 border-emerald-400/20"
                  title="Replay for a better score"
                >
                  {body}
                </Link>
              ) : (
                <Link to={`/play/${step.gameId}/quest?date=${today}&step=${i + 1}`} className="card card-hover block p-4">
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ol>

      <Fold id="how" title="How your quest is made">
        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="label">How steps are chosen</div>
            <p className="text-ink-300 mt-1">
              Always the game you've gone longest without, then a mix that adds up to about five minutes. The same line-up never returns within a week.
            </p>
          </div>
          <div>
            <div className="label">How levels are chosen</div>
            <p className="text-ink-300 mt-1">
              A level you know may open the quest. The rest sit at your current level: three clean runs step you up, a rough patch steps you back.
            </p>
          </div>
          <div>
            <div className="label">Your record</div>
            <p className="text-ink-300 mt-1">
              <span className="text-white font-semibold">{completedQuests}</span> quest{completedQuests === 1 ? '' : 's'} completed. Finish five for the Trail{' '}
              <Link to="/profile#frames" className="text-cyan-300 hover:underline underline-offset-4">
                emblem frame
              </Link>
              .
            </p>
          </div>
        </div>
      </Fold>
    </div>
  )
}
