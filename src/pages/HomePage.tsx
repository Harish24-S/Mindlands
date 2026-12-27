import { Link } from 'react-router-dom'
import { ArrowRight, Infinity as InfinityIcon, Map as MapIcon, Play, ShieldCheck, Sparkles, Timer, Zap } from 'lucide-react'
import { DailyCard } from '@/components/dashboard/DailyCard'
import { WeeklyCard } from '@/components/dashboard/WeeklyCard'
import { QuestCard } from '@/components/dashboard/QuestCard'
import { ProfileCard } from '@/components/dashboard/ProfileCard'
import { GameCard } from '@/components/dashboard/GameCard'
import { AchievementGrid, HistoryList, PersonalBests, WeeklyChart } from '@/components/dashboard/widgets'
import { LogoMark } from '@/components/layout/Logo'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useSave } from '@/lib/store'
import { GAME_LIST } from '@/games/registry'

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

  return (
    <div className="grid gap-8 sm:gap-10 stagger">
      {/* Hero */}
      <section className="relative card overflow-hidden p-6 sm:p-10 lg:p-14">
        <div className="glow -top-56 -left-44 size-[640px] animate-float" style={{ ['--glow-color' as string]: 'rgb(124 58 237 / 0.32)' }} aria-hidden="true" />
        <div
          className="glow -bottom-64 -right-40 size-[640px] animate-float"
          style={{ animationDelay: '-3s', ['--glow-color' as string]: 'rgb(34 211 238 / 0.22)' }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true"
        />
        <div className="relative grid lg:grid-cols-[1.3fr_1fr] gap-8 items-center">
          <div>
            <div className="chip border-cyan-400/30 bg-cyan-400/10 text-cyan-300 mb-5">
              <Sparkles size={13} /> {isNew ? 'Free · No sign-up · Playing in 10 seconds' : `Welcome back, ${save.profile.name.split(' ')[0]}`}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-[1.05]">
              Your Personal
              <br />
              <span className="text-gradient-animated">Brain Arcade.</span>
            </h1>
            <p className="text-ink-200 text-base sm:text-lg mt-5 max-w-xl">
              Explore your mind, one level at a time. Four sharp games — attention, memory, reasoning and task switching — tuned to how <em>you</em> play.
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              {isNew ? (
                <>
                  <Link to={warmupHref} className="btn-primary min-h-14 px-7 text-lg">
                    <Play size={20} className="fill-white" /> Play now
                  </Link>
                  <Link to="/quest" className="btn-secondary min-h-14 px-6 text-lg">
                    <MapIcon size={18} /> Today's quest
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/quest" className="btn-primary min-h-14 px-7 text-lg">
                    <MapIcon size={20} /> Today's quest
                  </Link>
                  <Link to="/games" className="btn-secondary min-h-14 px-6 text-lg">
                    Browse games <ArrowRight size={18} />
                  </Link>
                </>
              )}
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 mt-7 text-sm text-ink-300">
              <li className="flex items-center gap-1.5">
                <Timer size={15} className="text-cyan-400" /> {isNew ? '60-second warm-up, no tutorial' : '~5 minutes a day'}
              </li>
              <li className="flex items-center gap-1.5">
                <Zap size={15} className="text-amber-400" /> Difficulty adapts to your last 3 runs
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-emerald-400" /> Progress stays on your device
              </li>
            </ul>
          </div>
          <div className="hidden lg:flex items-center justify-center" aria-hidden="true">
            <HeroArt />
          </div>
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

      {/* Shared daily + weekly challenges */}
      <section className="grid lg:grid-cols-[1.5fr_1fr] gap-4 sm:gap-6">
        <DailyCard />
        <WeeklyCard compact />
      </section>

      {/* Games */}
      <section>
        <div className="flex items-end justify-between mb-4">
          <div>
            <div className="label">Your games · levels adapt to you</div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Pick your workout</h2>
          </div>
          <Link to="/worlds" className="btn-ghost text-sm">
            World map <ArrowRight size={16} />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          {GAME_LIST.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {/* Progress row */}
      <section className="grid lg:grid-cols-3 gap-4 sm:gap-6">
        <WeeklyChart />
        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="label">Personal bests</div>
              <h2 className="font-display text-xl font-bold text-white">Top scores</h2>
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
              <div className="label">Recent activity</div>
              <h2 className="font-display text-xl font-bold text-white">Latest games</h2>
            </div>
          </div>
          <HistoryList entries={save.history.slice(0, 5)} emptyText="Play a level and it will show up here." />
        </div>
      </section>

      {/* Achievements */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="label">Achievements</div>
            <h2 className="font-display text-xl font-bold text-white">{Object.keys(save.achievements).length} unlocked</h2>
          </div>
          <Link to="/progress" className="text-sm text-cyan-300 hover:underline underline-offset-4">
            See all
          </Link>
        </div>
        <AchievementGrid limit={6} />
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

/** Procedural hero illustration: a floating tile cluster. */
function HeroArt() {
  const tiles = [
    { x: 10, y: 20, c: '#8b5cf6', d: 0 },
    { x: 120, y: 0, c: '#22d3ee', d: 0.6 },
    { x: 230, y: 40, c: '#fb7185', d: 1.2 },
    { x: 40, y: 140, c: '#3b82f6', d: 1.8 },
    { x: 160, y: 120, c: '#a3e635', d: 0.3 },
    { x: 270, y: 160, c: '#fbbf24', d: 0.9 },
    { x: 100, y: 240, c: '#a78bfa', d: 1.5 },
    { x: 220, y: 260, c: '#22d3ee', d: 2.1 },
  ]
  return (
    <div className="relative w-[360px] h-[340px]">
      <svg className="absolute inset-0" viewBox="0 0 360 340" aria-hidden="true">
        <defs>
          <linearGradient id="hero-line" x1="0" x2="1">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.6" />
          </linearGradient>
        </defs>
        <g stroke="url(#hero-line)" strokeWidth="1.5" fill="none" opacity="0.7">
          <path d="M50 60 L160 40 L270 80 L200 160 L80 180 Z" />
          <path d="M80 180 L140 280 L260 300 L270 80" />
          <path d="M160 40 L200 160 L140 280" />
        </g>
      </svg>
      {tiles.map((t, i) => (
        <div
          key={i}
          className="absolute size-20 rounded-3xl bg-ink-800/90 border border-white/[0.1] flex items-center justify-center animate-float will-change-transform"
          style={{ left: t.x, top: t.y, animationDelay: `-${t.d}s`, boxShadow: `0 0 0 1px ${t.c}44, 0 20px 40px -14px ${t.c}aa` }}
        >
          <span className="size-9 rounded-xl" style={{ background: t.c, boxShadow: `0 0 18px ${t.c}` }} />
        </div>
      ))}
    </div>
  )
}
