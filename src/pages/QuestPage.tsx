import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Check, Clock, Lock, Map as MapIcon, Play, Share2, Sparkles } from 'lucide-react'
import { Stars } from '@/components/common/Stars'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useShare } from '@/hooks/useShare'
import { cn } from '@/lib/cn'
import { formatDateLong, todayKey } from '@/lib/dailyChallenge'
import { QUEST_BONUS_XP, QUEST_STEP_XP, questProgress, questStreak } from '@/lib/quest'
import { TIER_COLORS, formatScore } from '@/lib/scoring'
import { store, useSave } from '@/lib/store'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'
import type { LevelConfigBase } from '@/games/types'

export function QuestPage() {
  usePageMeta({
    title: 'Daily Quest',
    description: 'Your personalised Daily Quest: three short brain challenges chosen from your own play history, about five minutes a day.',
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
  const totalScore = quest.steps.reduce((a, s) => a + (s.score ?? 0), 0)
  const completedQuests = Object.values(save.quests).filter((q) => q.completedAt).length

  return (
    <div className="grid gap-6 max-w-3xl mx-auto stagger">
      <header className="card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute -top-24 -right-16 size-72 rounded-full bg-violet-600/30 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-24 -left-10 size-64 rounded-full bg-cyan-500/20 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="chip border-violet-400/40 bg-violet-500/15 text-violet-200">
              <MapIcon size={13} /> Daily Quest
            </span>
            <span className="text-xs text-ink-300">{formatDateLong(today)}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-3">
            {prog.complete ? 'Quest complete — see you tomorrow' : prog.done === 0 ? 'Three challenges, built for you' : `${prog.total - prog.done} to go`}
          </h1>
          <p className="text-ink-200 mt-2 max-w-xl">
            Picked from your own history: a skill you've neglected, one to push, and one for variety. About five minutes. New every day, never the same sequence
            twice in a row.
          </p>
          <div className="mt-5 flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              {quest.steps.map((s, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-2.5 w-12 rounded-full transition-all',
                    s.completedAt ? 'bg-gradient-to-r from-violet-400 to-cyan-400 shadow-[0_0_10px_#22d3ee]' : 'bg-white/10',
                  )}
                />
              ))}
              <span className="text-sm font-semibold text-white ml-1 tabular-nums">
                {prog.done}/{prog.total}
              </span>
            </div>
            <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-300">🔥 {streak} quest streak</span>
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
            <div className="mt-6 flex flex-wrap gap-3 items-center">
              <div className="font-display text-2xl font-bold text-white">
                {formatScore(totalScore)} <span className="text-sm text-ink-300 font-sans font-medium">quest points</span>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  share({
                    title: 'Mindlands Daily Quest',
                    text: `Daily Quest ${today} done — ${quest.steps.map((s) => `${GAMES[s.gameId].name} ${'★'.repeat(s.stars)}`).join(', ')} · ${formatScore(totalScore)} pts. ${streak}-day quest streak.`,
                    url: window.location.origin,
                  })
                }
              >
                <Share2 size={16} /> {copied ? 'Copied!' : 'Share'}
              </button>
            </div>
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
          const lockedStep = !done && !isNext
          const Icon = game.icon
          const body = (
            <>
              <div className="flex items-center gap-4">
                <span
                  className={cn(
                    'relative size-14 rounded-2xl flex items-center justify-center shrink-0 text-white bg-gradient-to-br',
                    done ? 'from-emerald-400 to-cyan-500' : accent.gradient,
                    lockedStep && 'opacity-60 saturate-50',
                  )}
                >
                  {done ? <Check size={26} strokeWidth={3} /> : lockedStep ? <Lock size={22} /> : <Icon size={26} />}
                  <span className="absolute -top-2 -left-2 size-6 rounded-full bg-ink-800 border border-white/15 text-[11px] font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg font-bold text-white">{game.name}</h2>
                    <span className={cn('chip', TIER_COLORS[cfg.tier])}>Lv {step.level}</span>
                  </div>
                  <div className="text-sm text-ink-300 mt-0.5">
                    {cfg.name} · <span className="text-ink-400">{cfg.summary}</span>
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
                    <span className="btn-primary text-sm min-h-10 px-4">
                      <Play size={14} className="fill-white" /> Play
                    </span>
                  ) : (
                    <span className="text-xs text-ink-400 inline-flex items-center gap-1">
                      <Clock size={12} /> ~90s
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
                <div className="card p-4 opacity-70">{body}</div>
              )}
            </li>
          )
        })}
      </ol>

      <section className="card p-5 grid sm:grid-cols-3 gap-4 text-sm">
        <div>
          <div className="label">How steps are chosen</div>
          <p className="text-ink-300 mt-1">
            Least-practised skill first, then the game you're ready to push, then one for variety — all from your local history.
          </p>
        </div>
        <div>
          <div className="label">How levels are chosen</div>
          <p className="text-ink-300 mt-1">Each step uses your recommended level for that game: three clean runs step you up, a rough patch steps you back.</p>
        </div>
        <div>
          <div className="label">Your record</div>
          <p className="text-ink-300 mt-1">
            <span className="text-white font-semibold">{completedQuests}</span> quest{completedQuests === 1 ? '' : 's'} completed · best streak counted in{' '}
            <Link to="/profile" className="text-cyan-300 hover:underline underline-offset-4">
              your profile
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  )
}
