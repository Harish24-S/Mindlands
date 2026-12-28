import { Link } from 'react-router-dom'
import { ArrowRight, Infinity as InfinityIcon, Map as MapIcon, Play, Zap } from 'lucide-react'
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
import { ACHIEVEMENTS } from '@/lib/achievements'
import { recommendedLevel } from '@/lib/adaptive'
import { formatScore, playerLevelFromXp } from '@/lib/scoring'
import { HeroIslands } from '@/components/dashboard/HeroIslands'

export function HomePage() {
  usePageMeta({
    title: 'Mindlands — Explore Your Mind, One Level at a Time',
    description:
      'Free brain games in your browser: focus, memory, pattern and reaction challenges across 48 levels, plus a daily challenge and achievements. No sign-up.',
    path: '/',
  })
  const save = useSave()
  const isNew = save.stats.totalPlays === 0
  const warmupHref = '/play/focus-finder/1?warmup=1'
  const lvl = playerLevelFromXp(save.stats.totalXp)
  const toNext = lvl.needed - lvl.current
  const cleared = Object.values(save.levels).filter((l) => l.completions > 0).length
  // Pick up where they left off: the game played last, at the level recommended for it.
  const upNext = (() => {
    const game = GAMES[save.history[0]?.gameId ?? 'focus-finder']
    const level = recommendedLevel(save, game.id).level
    return { name: game.name, level, to: `/play/${game.id}/${level}` }
  })()

  return (
    <div className="grid gap-8 sm:gap-10 stagger">
      {/* Hero */}
      <section className="hero relative overflow-hidden rounded-[2rem]">
        <HeroIslands className="relative h-[15.5rem] sm:h-[18rem] mx-auto w-full max-w-[26rem] mt-3 lg:absolute lg:right-4 xl:right-10 lg:top-1/2 lg:-translate-y-1/2 lg:mt-0 lg:h-[24rem] lg:w-[30rem] lg:max-w-none" />
        <div className="relative p-6 pt-3 sm:p-10 lg:p-12 lg:pr-[32rem] lg:min-h-[27rem] flex flex-col justify-center pointer-events-none [&_a]:pointer-events-auto">
          {isNew ? (
            <>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.02]">Your personal brain arcade.</h1>
              <p className="text-ink-100 text-base sm:text-lg mt-4 max-w-lg">
                Explore your mind, one level at a time. Four quick games for attention, memory, reasoning and task switching, tuned to how you play.
              </p>
              <div className="flex flex-wrap gap-3.5 mt-7">
                <Link to={warmupHref} className="btn-primary min-h-14 px-8 text-lg">
                  <Play size={20} className="fill-white" /> Play now
                </Link>
                <Link to="/quest" className="btn-secondary min-h-14 px-6 text-lg">
                  <MapIcon size={18} /> Today's quest
                </Link>
              </div>
              <p className="text-sm text-ink-200 mt-7">Free, no sign-up. Your progress stays on your device.</p>
            </>
          ) : (
            <>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-[1.02]">Ready, {save.profile.name.split(' ')[0]}?</h1>
              <p className="text-ink-100 text-base sm:text-lg mt-4 max-w-lg">
                {upNext.name} is waiting at level {upNext.level}.{' '}
                {toNext <= 400 ? `You're ${formatScore(toNext)} XP from player level ${lvl.level + 1}.` : `You've cleared ${cleared} of 48 levels.`}
              </p>
              <div className="flex flex-wrap gap-3.5 mt-7">
                <Link to={upNext.to} className="btn-primary min-h-14 px-8 text-lg">
                  <Play size={20} className="fill-white" /> Play {upNext.name}
                </Link>
                <Link to="/quest" className="btn-secondary min-h-14 px-6 text-lg">
                  <MapIcon size={18} /> Today's quest
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* First-time: how it works in three beats */}
      {isNew && (
        <section className="grid sm:grid-cols-3 gap-3" aria-label="How Mindlands works">
          {[
            {
              n: '1',
              t: 'Play now',
              d: 'A 60-second warm-up drops you straight into your first game. Instructions appear right where you need them — and you can skip them next time.',
              icon: Play,
            },
            {
              n: '2',
              t: 'It adapts',
              d: 'Three clean runs at a level and we step you up; a rough patch and we step you back. The rule is public — no hidden scores.',
              icon: Zap,
            },
            {
              n: '3',
              t: 'Come back tomorrow',
              d: 'Your Daily Quest picks three short challenges from your own history: a neglected skill, one to push, one for variety.',
              icon: MapIcon,
            },
          ].map((it) => (
            <div key={it.n} className="card p-5 flex gap-4">
              <span className="size-10 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 text-white flex items-center justify-center shrink-0">
                <it.icon size={18} />
              </span>
              <div>
                <div className="font-display font-bold text-white">{it.t}</div>
                <p className="text-sm text-ink-300 mt-1">{it.d}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Quest + profile */}
      <section className="grid lg:grid-cols-[1.5fr_1fr] gap-4 sm:gap-6">
        <QuestCard />
        <ProfileCard />
      </section>

      {/* Games */}
      <section>
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Pick a world</h2>
          </div>
          <Link to="/worlds" className="btn-ghost text-sm">
            World map <ArrowRight size={16} />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 gap-5 sm:gap-6">
          {GAME_LIST.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {/* Shared daily + weekly challenges */}
      <section className="grid lg:grid-cols-[1.5fr_1fr] gap-4 sm:gap-6">
        <DailyCard />
        <WeeklyCard compact />
      </section>

      {/* Progress row */}
      <section className="grid lg:grid-cols-3 gap-4 sm:gap-6">
        <WeeklyChart />
        <div className="card p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Personal bests</h2>
            </div>
            <Link to="/progress" className="text-sm text-cyan-300 hover:underline underline-offset-4">
              Details
            </Link>
          </div>
          <PersonalBests />
        </div>
        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Recent activity</h2>
            </div>
          </div>
          <HistoryList entries={save.history.slice(0, 5)} emptyText="Play a level and it will show up here." />
        </div>
      </section>

      {/* Achievements */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Badges</h2>
            <p className="text-sm text-ink-200">
              {Object.keys(save.achievements).length} of {ACHIEVEMENTS.length} unlocked
            </p>
          </div>
          <Link to="/progress" className="text-sm text-cyan-300 hover:underline underline-offset-4">
            See all
          </Link>
        </div>
        <BadgeShelf />
      </section>

      {/* Endless teaser + honesty note */}
      <section className="grid md:grid-cols-2 gap-4">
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
