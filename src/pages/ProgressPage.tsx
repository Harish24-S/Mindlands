import { Link } from 'react-router-dom'
import { Award, Clock, Flame, Gamepad2, Star, Target } from 'lucide-react'
import { ProgressBar } from '@/components/common/ProgressBar'
import { AchievementGrid, HistoryList, PlayerLevelCard, StatTile, WeeklyChart } from '@/components/dashboard/widgets'
import { WeeklyCard } from '@/components/dashboard/WeeklyCard'
import { RemixCard } from '@/components/dashboard/RemixCard'
import { WorldUnlocks } from '@/components/dashboard/WorldUnlocks'
import { gameStats } from '@/lib/gameStats'
import { RecentChallengeList } from '@/components/dashboard/trends'
import { completedWeeks, formatWeekRange, weeklyGoalTitle } from '@/lib/weekly'
import { usePageMeta } from '@/hooks/usePageMeta'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { cn } from '@/lib/cn'
import { categoryPerformance, effectiveStreak, totalStars } from '@/lib/progression'
import { LEVELS_PER_GAME, formatPct, formatScore, formatTime } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'

export function ProgressPage() {
  usePageMeta({
    title: 'Your Progress',
    description: 'Your Mindlands XP, level, streak, stars, achievements and per-game performance.',
    path: '/progress',
    noIndex: true,
  })
  const save = useSave()
  const totalAnswers = save.stats.totalCorrect + save.stats.totalIncorrect
  const accuracy = totalAnswers ? save.stats.totalCorrect / totalAnswers : 0
  const cats = categoryPerformance(save)
  const stars = totalStars(save)

  return (
    <div className="grid gap-6 stagger">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="label">Progress & achievements</div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Your training log</h1>
          <p className="text-ink-300 mt-1 text-sm">Every number here comes from your actual plays, stored locally in this browser.</p>
        </div>
        <Link to="/settings" className="btn-secondary text-sm">
          Export / reset data
        </Link>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label="Games completed"
          value={String(save.stats.gamesCompleted)}
          sub={`${save.stats.totalPlays} total plays`}
          icon={<Gamepad2 size={16} className="text-cyan-300" />}
        />
        <StatTile
          label="Days played"
          value={String(save.stats.daysPlayed)}
          sub={effectiveStreak(save) > 1 ? `${effectiveStreak(save)} in a row right now` : `Longest run ${save.stats.bestStreak}`}
          icon={<Flame size={16} className="text-amber-300" />}
          accent="text-amber-300"
        />
        <StatTile label="Stars" value={`${stars}/${LEVELS_PER_GAME * 3 * 4}`} sub="Across all 48 levels" icon={<Star size={16} className="text-amber-300" />} />
        <StatTile
          label="Accuracy"
          value={totalAnswers ? formatPct(accuracy) : '—'}
          sub={`${formatTime(save.stats.totalTimeMs)} played`}
          icon={<Target size={16} className="text-emerald-300" />}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 sm:gap-6">
        <PlayerLevelCard />
        <WeeklyChart />
      </div>

      <section className="card p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-white mb-4">Each game</h2>
        <div className="grid md:grid-cols-2 gap-3">
          {cats.map((c) => {
            const g = GAMES[c.gameId]
            const accent = ACCENT_CLASSES[g.accent]
            const Icon = g.icon
            return (
              <Link key={c.gameId} to={`/play/${c.gameId}`} className="card card-hover p-4">
                <div className="flex items-center gap-3">
                  <span className={cn('size-10 rounded-xl flex items-center justify-center bg-gradient-to-br text-white', accent.gradient)}>
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-semibold text-white">{g.name}</div>
                    <div className={cn('text-xs', accent.text)}>{g.category}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-bold text-white tabular-nums">{c.bestScore ? formatScore(c.bestScore) : '—'}</div>
                    <div className="text-[10px] uppercase tracking-wider text-ink-400">Best</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 text-center text-xs">
                  <div className="rounded-lg bg-white/[0.04] py-1.5">
                    <div className="font-semibold text-white">
                      {c.levelsDone}/{LEVELS_PER_GAME}
                    </div>
                    <div className="text-ink-400">levels</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.04] py-1.5">
                    <div className="font-semibold text-white">{c.stars}</div>
                    <div className="text-ink-400">stars</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.04] py-1.5">
                    <div className="font-semibold text-white">{c.plays ? formatPct(c.avgAccuracy) : '—'}</div>
                    <div className="text-ink-400">avg acc.</div>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-1.5 text-sm">
                  {gameStats(save, c.gameId).map((s) => (
                    <div key={s.label} className="flex items-baseline justify-between gap-2">
                      <dt className="text-ink-300 text-xs leading-tight">{s.label}</dt>
                      <dd className="font-semibold text-white tabular-nums whitespace-nowrap">{s.value}</dd>
                    </div>
                  ))}
                </dl>
                <ProgressBar value={c.levelsDone / LEVELS_PER_GAME} size="sm" className="mt-3" color={g.accent} label={`${g.name} levels`} />
              </Link>
            )
          })}
        </div>
      </section>

      <WorldUnlocks />

      <section id="weekly" className="grid lg:grid-cols-[1.4fr_1fr] gap-4 sm:gap-6 scroll-mt-24 items-start">
        <div className="grid gap-4">
          <WeeklyCard />
          <RemixCard />
        </div>
        <div className="card p-5 sm:p-6">
          <div className="label">Past weeks</div>
          <h2 className="font-display text-lg font-bold text-white mb-3">Weekly challenges completed</h2>
          {completedWeeks(save).length ? (
            <ul className="grid gap-2">
              {completedWeeks(save)
                .slice(0, 8)
                .map((w) => (
                  <li key={w.week} className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.05] px-3 py-2.5">
                    <span className="font-display font-semibold text-sm">{formatWeekRange(w.week)}</span>
                    <span className="text-[11px] text-ink-300">{w.goals.map((g) => weeklyGoalTitle(g)).join(' · ')}</span>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-400">Finish all three goals in a week and it will be recorded here. Skipping a week costs nothing.</p>
          )}
          <div className="mt-5 pt-4 border-t border-white/[0.06]">
            <div className="label">Recently completed</div>
            <RecentChallengeList className="mt-2" limit={5} />
          </div>
        </div>
      </section>

      <section id="badges" className="card p-5 sm:p-6 scroll-mt-24">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="label">Achievements</div>
            <h2 className="font-display text-xl font-bold text-white">
              {Object.keys(save.achievements).length} / {ACHIEVEMENTS.length} unlocked
            </h2>
          </div>
          <Award className="text-amber-300" />
        </div>
        <AchievementGrid />
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="label">Recent history</div>
            <h2 className="font-display text-xl font-bold text-white">Last {Math.min(25, save.history.length)} games</h2>
          </div>
          <Clock className="text-ink-300" size={18} />
        </div>
        <HistoryList entries={save.history.slice(0, 25)} />
      </section>
    </div>
  )
}
