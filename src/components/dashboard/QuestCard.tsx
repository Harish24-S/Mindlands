import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Check, Map as MapIcon, Play, Sparkles } from 'lucide-react'
import { cn } from '@/lib/cn'
import { todayKey } from '@/lib/dailyChallenge'
import { questProgress, questStreak } from '@/lib/quest'
import { store, useSave } from '@/lib/store'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'

/** The hero of the returning-player dashboard: today's personalised three-step quest. */
export function QuestCard({ className }: { className?: string }) {
  const save = useSave()
  const today = todayKey()
  useEffect(() => {
    store.ensureQuest(today)
  }, [today])
  const quest = save.quests[today]
  if (!quest) return <div className={cn('card p-6 min-h-[240px]', className)} aria-busy="true" />
  const prog = questProgress(quest)
  const streak = questStreak(save, today)
  const next = prog.nextStep ? quest.steps[prog.nextStep - 1] : null

  return (
    <section
      className={cn('card card-edge relative overflow-hidden p-5 sm:p-7', className)}
      style={{ ['--edge-color' as string]: 'rgb(139 92 246 / 0.7)' }}
      aria-labelledby="quest-title"
    >
      <div className="glow -top-40 -right-36 size-[28rem] animate-float" style={{ ['--glow-color' as string]: 'rgb(124 58 237 / 0.32)' }} aria-hidden="true" />
      <div
        className="glow -bottom-44 -left-32 size-[26rem] animate-float"
        style={{ animationDelay: '-3s', ['--glow-color' as string]: 'rgb(34 211 238 / 0.22)' }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}
        aria-hidden="true"
      />
      <div className="relative">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="chip border-violet-400/40 bg-violet-500/15 text-violet-200">
            <MapIcon size={13} /> Today's Daily Quest
          </span>
          <span className={cn('chip', streak > 0 ? 'border-amber-400/40 bg-amber-400/10 text-amber-300' : 'border-white/10 bg-white/[0.04] text-ink-300')}>
            🔥 {streak} quest streak
          </span>
        </div>
        <h2 id="quest-title" className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-3">
          {prog.complete ? 'Quest complete. Nicely done.' : prog.done === 0 ? 'Three challenges, picked for you' : `Step ${prog.nextStep} of 3 is waiting`}
        </h2>
        <p className="text-sm text-ink-200 mt-1 max-w-lg">
          {prog.complete ? 'Tomorrow brings a fresh set based on how you played today.' : 'Built from your own history — about five minutes, new every day.'}
        </p>

        <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Quest steps">
          {quest.steps.map((s, i) => {
            const g = GAMES[s.gameId]
            const accent = ACCENT_CLASSES[g.accent]
            const done = Boolean(s.completedAt)
            const isNext = prog.nextStep === i + 1
            const Icon = g.icon
            return (
              <li
                key={i}
                className={cn(
                  'rounded-2xl border p-2.5 sm:p-3 flex flex-col gap-2 transition-colors',
                  done
                    ? 'border-emerald-400/30 bg-emerald-400/[0.07]'
                    : isNext
                      ? 'border-cyan-400/40 bg-cyan-400/[0.06]'
                      : 'border-white/[0.06] bg-white/[0.02]',
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      'size-8 rounded-lg flex items-center justify-center text-white bg-gradient-to-br',
                      done ? 'from-emerald-400 to-cyan-500' : accent.gradient,
                      !done && !isNext && 'opacity-50',
                    )}
                  >
                    {done ? <Check size={16} strokeWidth={3} /> : <Icon size={16} />}
                  </span>
                  <span className="text-[10px] font-bold text-ink-400">Lv {s.level}</span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-white truncate">{g.name}</div>
                  <div className="text-[10px] sm:text-[11px] text-ink-400 truncate" title={s.reason}>
                    {s.reason}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="mt-5 flex items-center gap-3 flex-wrap">
          {next && !prog.complete ? (
            <Link to={`/play/${next.gameId}/quest?date=${today}&step=${prog.nextStep}`} className="btn-primary min-h-13 px-6 text-base">
              <Play size={18} className="fill-white" /> {prog.done === 0 ? 'Start quest' : 'Continue quest'}
            </Link>
          ) : (
            <Link to="/quest" className="btn-secondary">
              <Sparkles size={16} /> View today's quest
            </Link>
          )}
          <Link to="/quest" className="text-sm text-cyan-300 hover:underline underline-offset-4">
            Why these three?
          </Link>
        </div>
      </div>
    </section>
  )
}
