import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Gauge, Infinity as InfinityIcon, Map as MapIcon, Play } from 'lucide-react'
import { DailyCard } from '@/components/dashboard/DailyCard'
import { WeeklyCard } from '@/components/dashboard/WeeklyCard'
import { QuestCard } from '@/components/dashboard/QuestCard'
import { ProfileCard } from '@/components/dashboard/ProfileCard'
import { GameCard } from '@/components/dashboard/GameCard'
import { BadgeShelf, HistoryList, PersonalBests, WeeklyChart } from '@/components/dashboard/widgets'
import { LogoMark } from '@/components/layout/Logo'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useSave } from '@/lib/store'
import { GAMES, GAME_LIST } from '@/games/registry'
import { PickCard } from '@/components/dashboard/PickCard'
import { WhatsNew } from '@/components/dashboard/WhatsNew'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { cn } from '@/lib/cn'
import { todayKey } from '@/lib/dailyChallenge'
import { questProgress } from '@/lib/quest'
import { recommend, type Pick } from '@/lib/recommend'
import { currentSession, daysAway, homeStage } from '@/lib/returning'
import { formatScore } from '@/lib/scoring'
import type { SaveData } from '@/types'
import { HeroIslands } from '@/components/dashboard/HeroIslands'

export function HomePage() {
  usePageMeta({
    title: 'Mindlands — Explore Your Mind, One Level at a Time',
    description:
      'Free brain games in your browser: focus, memory, pattern and reaction challenges across 48 levels, plus a daily challenge and achievements. No sign-up.',
    path: '/',
  })
  const save = useSave()
  const stage = homeStage(save)
  const picks = recommend(save)
  const hero = picks[0]
  return (
    <div className="grid gap-6 sm:gap-10 stagger">
      {/* Hero */}
      <section className="hero relative overflow-hidden rounded-[2rem]">
        <HeroIslands className="relative h-[8.5rem] max-w-[14rem] mt-2 sm:h-[18rem] sm:max-w-[26rem] sm:mt-3 mx-auto w-full lg:absolute lg:right-4 xl:right-10 lg:top-1/2 lg:-translate-y-1/2 lg:mt-0 lg:h-[24rem] lg:w-[30rem] lg:max-w-none" />
        <div className="relative p-5 pt-2 sm:p-10 lg:p-12 lg:pr-[32rem] lg:min-h-[27rem] flex flex-col justify-center pointer-events-none [&_a]:pointer-events-auto">
          {stage === 'new' ? <NewHero /> : <ReturningHero save={save} pick={hero} />}
        </div>
      </section>

      {stage === 'new' ? (
        <ul
          className="grid sm:grid-cols-3 gap-3 phone:gap-0 phone:rounded-3xl phone:border phone:border-white/[0.08] phone:bg-ink-800/55"
          aria-label="How Mindlands works"
        >
          {[
            { t: 'Quick rounds', d: 'Most levels take about a minute. The rules appear right before you play.', icon: Play },
            { t: 'Tuned to you', d: 'Levels get harder when you do well and ease off when you need it.', icon: Gauge },
            { t: 'New every day', d: 'A five-minute quest and a daily puzzle, whenever you feel like one.', icon: CalendarDays },
          ].map((it) => (
            <li key={it.t} className="sm:rounded-3xl sm:border sm:border-white/[0.08] sm:bg-ink-800/55 p-5 phone:px-4 phone:py-3 flex gap-4">
              <span className="size-10 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 text-white flex items-center justify-center shrink-0">
                <it.icon size={18} />
              </span>
              <div>
                <div className="font-display font-bold text-white">{it.t}</div>
                <p className="text-sm text-ink-200 mt-1">{it.d}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <WhatsNew />
          <section className="grid lg:grid-cols-[1.5fr_1fr] gap-4 sm:gap-6">
            <QuestCard />
            <ProfileCard />
          </section>
          <section aria-labelledby="picks-title">
            <h2 id="picks-title" className="text-xl sm:text-3xl font-extrabold text-white mb-3 sm:mb-4">
              Picked for you
            </h2>
            <ul className="grid lg:grid-cols-3 gap-3 sm:gap-4 phone:[&>li:nth-child(3)]:hidden">
              {picks.slice(1, 4).map((p) => (
                <li key={p.gameId}>
                  <PickCard pick={p} />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* Games */}
      <section>
        <div className="flex items-center justify-between mb-2 sm:mb-4">
          <div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-white">{stage === 'new' ? 'Four games, four worlds' : 'Pick a world'}</h2>
          </div>
          <Link to="/worlds" className="btn-ghost text-sm">
            World map <ArrowRight size={16} />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {GAME_LIST.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {/* Shared daily + weekly challenges */}
      {stage !== 'new' && (
        <section className={cn('grid gap-4 sm:gap-6', stage === 'full' && 'lg:grid-cols-[1.5fr_1fr]')}>
          <DailyCard />
          {stage === 'full' && <WeeklyCard compact />}
        </section>
      )}

      {/* Progress row: once there is enough of it to be worth reading */}
      {stage === 'full' && (
        <section className="grid lg:grid-cols-3 gap-4 sm:gap-6">
          <WeeklyChart />
          <div className="card p-5 sm:p-6 flex flex-col phone:hidden">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Personal bests</h2>
              </div>
              <Link to="/progress" className="link">
                Details
              </Link>
            </div>
            <PersonalBests />
          </div>
          <div className="card p-5 sm:p-6 phone:hidden">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Recent activity</h2>
              </div>
            </div>
            <HistoryList entries={save.history.slice(0, 5)} emptyText="Play a level and it will show up here." />
          </div>
        </section>
      )}

      {/* Achievements */}
      {stage !== 'new' && (
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Badges</h2>
              <p className="text-sm text-ink-200">
                {Object.keys(save.achievements).length} of {ACHIEVEMENTS.length} unlocked
              </p>
            </div>
            <Link to="/progress" className="link">
              See all
            </Link>
          </div>
          <BadgeShelf />
        </section>
      )}

      {/* Endless teaser + honesty note */}
      <section className={cn('grid md:grid-cols-2 gap-4', stage !== 'new' && 'phone:hidden')}>
        <div className="card p-6 flex gap-4 items-start">
          <span className="size-11 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center text-white shrink-0">
            <InfinityIcon size={22} />
          </span>
          <div>
            <h3 className="font-display font-bold text-white text-lg">Endless mode</h3>
            <p className="text-sm text-ink-300 mt-1">Clear all 12 levels of a game to unlock an open-ended mode where every stage is harder than the last.</p>
          </div>
        </div>
        <div className="card p-6 flex gap-4 items-start">
          <span className="size-11 rounded-2xl bg-white/[0.06] flex items-center justify-center shrink-0">
            <LogoMark size={28} />
          </span>
          <div>
            <h3 className="font-display font-bold text-white text-lg">Honest about what this is</h3>
            <p className="text-sm text-ink-300 mt-1">
              Each game practises a specific task — visual search, sequence recall, rule inference, task switching. We don't claim it raises IQ or treats
              anything.{' '}
              <Link to="/about" className="text-cyan-300 hover:underline underline-offset-4">
                Read more
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

const TITLE = 'font-display text-3xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.02]'

function NewHero() {
  return (
    <>
      <h1 className={TITLE}>Your personal brain arcade.</h1>
      <p className="text-ink-100 text-base sm:text-lg mt-2 sm:mt-4 max-w-lg">
        Four quick games for attention, memory, reasoning and task switching. Your first one takes about a minute.
      </p>
      <div className="flex flex-wrap gap-3.5 mt-5 sm:mt-7 phone:gap-2.5 phone:[&_a]:flex-auto phone:[&_a]:px-4 phone:[&_a]:text-base phone:[&_a]:whitespace-nowrap">
        <Link to="/play/focus-finder/1?warmup=1" className="btn-primary min-h-14 px-8 text-lg">
          <Play size={20} className="fill-white" /> Play now
        </Link>
        <Link to="/worlds" className="btn-secondary min-h-14 px-6 text-lg">
          Look around
        </Link>
      </div>
      <p className="text-sm text-ink-200 mt-5 sm:mt-7">Free, no sign-up. Your progress stays on your device.</p>
    </>
  )
}

/** Says hello, then offers one good next thing: the quest if it is half done, otherwise the top pick. */
function ReturningHero({ save, pick }: { save: SaveData; pick: Pick }) {
  const today = todayKey()
  const quest = save.quests[today] ?? null
  const q = questProgress(quest)
  const session = currentSession(save)
  const away = daysAway(save, today)
  const name = save.profile.name.split(' ')[0]
  const midQuest = quest && q.done > 0 && !q.complete && q.nextStep ? quest.steps[q.nextStep - 1] : null
  const heading = session ? `Nice playing, ${name}.` : away >= 2 ? `Good to see you, ${name}.` : `Ready, ${name}?`
  const line = midQuest
    ? `You're ${q.done} of ${q.total} steps into today's quest. ${GAMES[midQuest.gameId].name} is next.`
    : `${pick.title}${pick.title.endsWith('?') ? '' : '.'} ${pick.because}`
  return (
    <>
      <h1 className={TITLE}>{heading}</h1>
      {session ? (
        <p className="text-ink-100 text-base sm:text-lg mt-2 sm:mt-4 max-w-lg">
          {session.plays} {session.plays === 1 ? 'round' : 'rounds'} and {formatScore(session.xp)} XP this session, all saved. Stop here, or keep going.
        </p>
      ) : away >= 2 ? (
        <p className="text-ink-100 text-base sm:text-lg mt-2 sm:mt-4 max-w-lg">Everything is just where you left it.</p>
      ) : null}
      <p className={cn('text-base sm:text-lg max-w-lg', session || away >= 2 ? 'text-ink-200 mt-1 sm:mt-2' : 'text-ink-100 mt-2 sm:mt-4')}>{line}</p>
      <div className="flex flex-wrap gap-3.5 mt-5 sm:mt-7 phone:gap-2.5 phone:[&_a]:flex-auto phone:[&_a]:px-4 phone:[&_a]:text-base phone:[&_a]:whitespace-nowrap">
        {midQuest ? (
          <Link to={`/play/${midQuest.gameId}/quest?date=${today}&step=${q.nextStep}`} className="btn-primary min-h-14 px-8 text-lg">
            <Play size={20} className="fill-white" /> Continue quest
          </Link>
        ) : (
          <Link to={pick.to} className="btn-primary min-h-14 px-8 text-lg">
            <Play size={20} className="fill-white" /> Play {GAMES[pick.gameId].name}
          </Link>
        )}
        <Link to={midQuest ? '/worlds' : '/quest'} className="btn-secondary min-h-14 px-6 text-lg">
          {midQuest ? (
            'Pick a game'
          ) : (
            <>
              <MapIcon size={18} /> {q.complete ? "Today's quest: done" : "Today's quest"}
            </>
          )}
        </Link>
      </div>
    </>
  )
}
