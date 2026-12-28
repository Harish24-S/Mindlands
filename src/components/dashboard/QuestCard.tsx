import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Check, Gift, Map as MapIcon, Play, Sparkles } from 'lucide-react'
import { cn } from '@/lib/cn'
import { todayKey } from '@/lib/dailyChallenge'
import { QUEST_BONUS_XP, questMinutes, questProgress, questsCompleted } from '@/lib/quest'
import { store, useSave } from '@/lib/store'
import { GAMES } from '@/games/registry'

const QUEST_WORDS: Record<number, string> = { 3: 'Three', 4: 'Four', 5: 'Five' }

/** The hero of the returning-player dashboard: today's personalised quest. */
export function QuestCard({ className }: { className?: string }) {
  const save = useSave()
  const today = todayKey()
  useEffect(() => {
    store.ensureQuest(today)
  }, [today])
  const quest = save.quests[today]
  if (!quest) return <div className={cn('card p-6 min-h-[240px]', className)} aria-busy="true" />
  const prog = questProgress(quest)
  const finished = questsCompleted(save)
  const next = prog.nextStep ? quest.steps[prog.nextStep - 1] : null

  // Four or five stops need smaller markers to stay on one line.
  const compact = prog.total > 3

  return (
    <section
      className={cn('card card-edge relative overflow-hidden p-4 sm:p-7', className)}
      style={{ ['--edge-color' as string]: 'rgb(139 92 246 / 0.7)' }}
      aria-labelledby="quest-title"
    >
      <div className="glow -top-40 -right-36 size-[28rem]" style={{ ['--glow-color' as string]: 'rgb(124 58 237 / 0.32)' }} aria-hidden="true" />
      <div
        className="glow -bottom-44 -left-32 size-[26rem]"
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
          <span className="chip phone:hidden border-violet-400/40 bg-violet-500/15 text-violet-200">
            <MapIcon size={13} /> Today's Daily Quest
          </span>
          {finished > 0 && (
            <span className="chip phone:hidden border-amber-400/40 bg-amber-400/10 text-amber-300">
              <Check size={13} /> {finished} {finished === 1 ? 'quest' : 'quests'} completed
            </span>
          )}
        </div>
        <h2 id="quest-title" className="font-display text-xl sm:text-3xl font-extrabold text-white mt-3 phone:mt-0">
          <span className="hidden phone:block label font-sans mb-1">Daily Quest</span>
          {prog.complete
            ? 'Quest complete. Nicely done.'
            : prog.done === 0
              ? `${QUEST_WORDS[prog.total]} short games, picked for you`
              : `${prog.done} of ${prog.total} done`}
        </h2>
        <p className="text-sm text-ink-200 mt-1 max-w-lg">
          {prog.complete
            ? 'Tomorrow brings a different mix, based on how you play.'
            : `Built from your own history. About ${questMinutes(quest)} minutes in all.`}
        </p>

        <ol className="mt-7 phone:mt-4 flex items-start phone:gap-1.5" aria-label="Quest steps">
          {quest.steps.map((s, i) => {
            const g = GAMES[s.gameId]
            const done = Boolean(s.completedAt)
            const isNext = prog.nextStep === i + 1
            const Icon = g.icon
            return (
              <li key={i} className={cn('flex-1 min-w-0', `accent-${g.accent}`)} aria-current={isNext ? 'step' : undefined}>
                <div className="flex items-center">
                  <span
                    className={cn(
                      'trail-node shrink-0',
                      compact ? 'size-14' : 'size-16',
                      'phone:size-auto phone:w-full phone:max-w-14 phone:aspect-square phone:rounded-2xl phone:[&>svg]:size-5',
                      done ? 'bg-emerald-400 text-ink-900' : 'game-icon',
                      isNext && 'is-next',
                      !done && !isNext && 'opacity-60',
                    )}
                  >
                    {done ? <Check size={28} strokeWidth={3.5} /> : <Icon size={28} />}
                  </span>
                  <span className={'trail-link mx-3 phone:hidden'} style={{ ['--done' as string]: done ? 1 : 0 }} aria-hidden="true" />
                </div>
                <div className="mt-2.5 pr-3 phone:sr-only">
                  <div className="font-display font-bold text-white text-sm sm:text-base leading-tight">{g.name}</div>
                  <div className="text-xs sm:text-sm text-ink-200 mt-0.5">{done ? 'Done' : `Level ${s.level}`}</div>
                </div>
              </li>
            )
          })}
          <li className="shrink-0 phone:shrink phone:flex-1 text-center">
            <span
              className={cn(
                'trail-node mx-auto',
                compact ? 'size-14' : 'size-16',
                'phone:size-auto phone:w-full phone:max-w-14 phone:aspect-square phone:rounded-2xl phone:mx-0 phone:[&>svg]:size-5',
                prog.complete
                  ? 'bg-amber-400 text-ink-900 shadow-[0_3px_0_0_#a16207]'
                  : 'bg-white/[0.07] text-amber-300 border-2 border-dashed border-amber-300/50',
              )}
            >
              <Gift size={28} />
            </span>
            <div className="phone:sr-only mt-2.5 font-display font-bold text-amber-300 text-sm sm:text-base leading-tight">+{QUEST_BONUS_XP} XP</div>
            <div className="phone:sr-only text-xs sm:text-sm text-ink-200 mt-0.5">{prog.complete ? 'Collected' : 'Bonus'}</div>
          </li>
        </ol>

        {next && !prog.complete && (
          <p className="hidden phone:block mt-3 text-sm text-ink-200">
            Next: <strong className="text-white">{GAMES[next.gameId].name}</strong>, level {next.level}. Finish for +{QUEST_BONUS_XP} XP.
          </p>
        )}
        <div className="mt-5 phone:mt-3 flex items-center gap-3 flex-wrap">
          {next && !prog.complete ? (
            <Link to={`/play/${next.gameId}/quest?date=${today}&step=${prog.nextStep}`} className="btn-primary min-h-13 px-7 text-lg">
              <Play size={18} className="fill-white" /> {prog.done === 0 ? 'Start quest' : 'Continue quest'}
            </Link>
          ) : (
            <Link to="/quest" className="btn-secondary">
              <Sparkles size={16} /> View today's quest
            </Link>
          )}
          <Link to="/quest" className="link">
            Why these games?
          </Link>
        </div>
      </div>
    </section>
  )
}
