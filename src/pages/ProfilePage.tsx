import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Award, Check, Flame, Pencil, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react'
import { PlayerLevelCard, StatTile, WeeklyChart, HistoryList } from '@/components/dashboard/widgets'
import { FramePicker } from '@/components/dashboard/FramePicker'
import { Stars } from '@/components/common/Stars'
import { GameTrends, PersonalBestList, RecentChallengeList } from '@/components/dashboard/trends'
import { usePageMeta } from '@/hooks/usePageMeta'
import { playerSummary } from '@/lib/adaptive'
import { cn } from '@/lib/cn'
import { todayKey } from '@/lib/dailyChallenge'
import { effectiveStreak } from '@/lib/progression'
import { LEVELS_PER_GAME, TIER_COLORS, formatPct, formatScore, tierForLevel } from '@/lib/scoring'
import { store, useSave } from '@/lib/store'
import { ACCENT_CLASSES, GAMES } from '@/games/registry'
import { DEFAULT_THRESHOLDS, applyLadder, describeTune, median } from '@/lib/difficulty'

export function ProfilePage() {
  usePageMeta({
    title: 'Your Player Profile',
    description: 'Your local Mindlands player profile: accuracy by game, recommended levels, bests and recent activity.',
    path: '/profile',
    noIndex: true,
  })
  const save = useSave()
  const today = todayKey()
  const summary = playerSummary(save, today)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(save.profile.name)
  const completedQuests = Object.values(save.quests).filter((q) => q.completedAt).length

  const saveName = () => {
    const name = draft.trim().slice(0, 24)
    if (name) store.setProfile({ name })
    setEditing(false)
  }

  return (
    <div className="grid gap-6 stagger">
      <header className="card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute -top-20 -right-20 size-72 rounded-full bg-cyan-500/20 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
          <span className="size-20 rounded-3xl bg-gradient-to-br from-violet-500 via-blue-500 to-cyan-400 flex items-center justify-center font-display font-black text-3xl text-white shadow-[0_20px_50px_-20px_rgba(139,92,246,.9)] shrink-0">
            {save.profile.name
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="label">Local player profile</div>
            {editing ? (
              <form
                className="flex items-center gap-2 mt-1"
                onSubmit={(e) => {
                  e.preventDefault()
                  saveName()
                }}
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={24}
                  autoFocus
                  aria-label="Display name"
                  className="bg-white/[0.06] border border-white/15 rounded-xl px-3 py-2 font-display font-bold text-xl text-white outline-none focus:border-cyan-400 min-w-0"
                />
                <button type="submit" className="btn-primary min-h-10 px-3" aria-label="Save name">
                  <Check size={16} />
                </button>
              </form>
            ) : (
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-0.5 flex items-center gap-3 flex-wrap">
                {save.profile.name}
                <button type="button" className="btn-icon size-9" onClick={() => setEditing(true)} aria-label="Edit display name">
                  <Pencil size={16} />
                </button>
              </h1>
            )}
            <p className="text-sm text-ink-300 mt-1">Generated on this device, stored only here. Rename it if you like — nothing is sent anywhere.</p>
          </div>
          <Link to="/progress" className="btn-secondary self-start sm:self-center">
            Full history & achievements <ArrowRight size={16} />
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Games played" value={String(summary.totalPlays)} sub={`${save.stats.gamesCompleted} completed`} />
        <StatTile
          label="Overall accuracy"
          value={summary.totalPlays ? formatPct(summary.overallAccuracy) : '—'}
          sub="Across every answer you've given"
          icon={<Target size={16} className="text-emerald-300" />}
        />
        <StatTile
          label="Days played"
          value={String(save.stats.daysPlayed)}
          sub={effectiveStreak(save) > 1 ? `${effectiveStreak(save)} in a row right now` : `Longest run ${save.stats.bestStreak}`}
          icon={<Flame size={16} className="text-amber-300" />}
          accent="text-amber-300"
        />
        <StatTile label="Quests done" value={String(completedQuests)} sub="Personalised daily quests" icon={<Award size={16} className="text-violet-300" />} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <PlayerLevelCard />
        <WeeklyChart />
      </div>

      <FramePicker />

      {/* Personal progress — real sessions only */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
          <div>
            <div className="label">Your trends, per game</div>
            <h2 className="font-display text-xl font-bold text-white">Are you improving?</h2>
            <p className="text-sm text-ink-300 mt-1 max-w-xl">
              Each line is the accuracy of your last twelve sessions. The comparison is your most recent five against the five before — your own history,
              nothing else.
            </p>
          </div>
        </div>
        <GameTrends />
      </section>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="card p-5">
          <div className="label">Personal bests</div>
          <h2 className="font-display text-lg font-bold text-white mb-3">Top score in each world</h2>
          <PersonalBestList />
        </section>
        <section className="card p-5">
          <div className="label">Recently completed</div>
          <h2 className="font-display text-lg font-bold text-white mb-3">Challenges &amp; quests</h2>
          <RecentChallengeList />
        </section>
      </div>

      {/* Adaptive levels */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
          <div>
            <div className="label">Your difficulty, per game</div>
            <h2 className="font-display text-xl font-bold text-white">Where Mindlands will start you next</h2>
          </div>
          <p className="text-xs text-ink-400 max-w-sm">
            Transparent rule: three 3★ runs at a level → step up; under 60% accuracy or two failures → step back. Nothing hidden.
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          {summary.games.map((g) => {
            const game = GAMES[g.gameId]
            const accent = ACCENT_CLASSES[game.accent]
            const Icon = game.icon
            const rec = g.recommended
            return (
              <Link key={g.gameId} to={`/play/${g.gameId}/${rec.level}`} className="card card-hover p-4">
                <div className="flex items-center gap-3">
                  <span className={cn('size-11 rounded-xl flex items-center justify-center bg-gradient-to-br text-white', accent.gradient)}>
                    <Icon size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-semibold text-white">{game.name}</div>
                    <div className="text-xs text-ink-300 flex items-center gap-1.5">
                      {rec.reason === 'step-up' ? (
                        <TrendingUp size={12} className="text-emerald-400" />
                      ) : rec.reason === 'step-back' ? (
                        <TrendingDown size={12} className="text-amber-400" />
                      ) : (
                        <Sparkles size={12} className="text-cyan-300" />
                      )}
                      {rec.label}
                    </div>
                  </div>
                  <span className={cn('chip', TIER_COLORS[tierForLevel(rec.level)])}>Lv {rec.level}</span>
                </div>
                <dl className="grid grid-cols-4 gap-2 mt-3 text-center text-xs">
                  {[
                    ['Plays', String(g.plays)],
                    ['Accuracy', g.plays ? formatPct(g.avgAccuracy) : '—'],
                    ['Avg score', g.plays ? formatScore(g.avgScore) : '—'],
                    ['Best', g.bestScore ? formatScore(g.bestScore) : '—'],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-white/[0.04] py-1.5">
                      <dt className="text-ink-400">{k}</dt>
                      <dd className="font-semibold text-white tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-2 text-[11px] text-ink-400">
                  {g.levelsDone}/{LEVELS_PER_GAME} levels · {g.stars} stars ·{' '}
                  {g.daysSincePlayed === null ? 'never played' : g.daysSincePlayed === 0 ? 'played today' : `last played ${g.daysSincePlayed}d ago`}
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Adaptive tuning */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
          <div>
            <div className="label">Adaptive tuning, per game</div>
            <h2 className="font-display text-xl font-bold text-white">How each game is currently tuned for you</h2>
          </div>
          <p className="text-xs text-ink-400 max-w-md">
            Judged on your last {DEFAULT_THRESHOLDS.windowSize} runs: ≥{Math.round(DEFAULT_THRESHOLDS.increaseAccuracy * 100)}% and consistent → one notch
            harder; under {Math.round(DEFAULT_THRESHOLDS.decreaseAccuracy * 100)}% in {DEFAULT_THRESHOLDS.decreaseCount} of{' '}
            {DEFAULT_THRESHOLDS.decreaseLookback} → one notch easier. One parameter changes at a time. Speed is only measured against your own pace on this
            device, and never raises difficulty by itself.
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          {summary.games.map((g) => {
            const game = GAMES[g.gameId]
            const dp = save.difficulty[g.gameId]
            const Icon = game.icon
            const base = game.getLevel(g.recommended.level)
            const applied = dp.tune === 0 ? [] : applyLadder(base, dp.tune, game.ladder).applied
            const win = dp.window
            const answers = win.reduce((a, w) => a + w.correct + w.incorrect, 0)
            const acc = answers ? win.reduce((a, w) => a + w.correct, 0) / answers : null
            const med = median(win.map((w) => w.medianResponseMs).filter((x): x is number => x !== null && x > 0))
            const sw = win.reduce((a, w) => a + (w.extras.switchTotal ?? 0), 0)
            const swc = win.reduce((a, w) => a + (w.extras.switchCorrect ?? 0), 0)
            const rp = win.reduce((a, w) => a + (w.extras.repeatTotal ?? 0), 0)
            const rpc = win.reduce((a, w) => a + (w.extras.repeatCorrect ?? 0), 0)
            const missed = win.reduce((a, w) => a + (w.extras.missedTargets ?? 0), 0)
            return (
              <div key={g.gameId} className="card p-4">
                <div className="flex items-center gap-3">
                  <span
                    className={cn('size-10 rounded-xl flex items-center justify-center bg-gradient-to-br text-white', ACCENT_CLASSES[game.accent].gradient)}
                  >
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-semibold text-white">{game.name}</div>
                    <div className="text-xs text-ink-400">
                      {win.length} run{win.length === 1 ? '' : 's'} in window · {acc === null ? 'no data' : `${Math.round(acc * 100)}% accuracy`}
                      {med ? ` · median response ${(med / 1000).toFixed(2)}s` : ''}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'chip',
                      dp.tune > 0
                        ? 'border-coral-400/40 bg-coral-400/10 text-coral-200'
                        : dp.tune < 0
                          ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                          : 'border-white/10 bg-white/[0.04] text-ink-200',
                    )}
                  >
                    {describeTune(dp.tune)}
                  </span>
                </div>
                {applied.length > 0 && <div className="mt-2 text-xs text-ink-200">Active changes: {applied.join(' → ')}</div>}
                {dp.lastChange && <div className="mt-1 text-xs text-ink-400">Last change: {dp.lastChange.reason}.</div>}
                {g.gameId === 'switch-sprint' && sw + rp > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-center">
                    <div className="rounded-lg bg-white/[0.04] py-1.5">
                      <div className="text-ink-400">Switch trials</div>
                      <div className="font-semibold text-white">{sw ? `${Math.round((swc / sw) * 100)}%` : '—'}</div>
                    </div>
                    <div className="rounded-lg bg-white/[0.04] py-1.5">
                      <div className="text-ink-400">Repeat trials</div>
                      <div className="font-semibold text-white">{rp ? `${Math.round((rpc / rp) * 100)}%` : '—'}</div>
                    </div>
                  </div>
                )}
                {g.gameId === 'focus-finder' && win.length > 0 && <div className="mt-2 text-xs text-ink-400">Missed targets in window: {missed}</div>}
              </div>
            )
          })}
        </div>
      </section>

      <div className="grid md:grid-cols-3 gap-4">
        <section className="card p-5">
          <div className="label">Most played</div>
          {summary.mostPlayed ? (
            <>
              <div className="font-display text-xl font-bold text-white mt-1">{GAMES[summary.mostPlayed.gameId].name}</div>
              <div className="text-sm text-ink-300">
                {summary.mostPlayed.plays} plays · {formatPct(summary.mostPlayed.avgAccuracy)} accuracy
              </div>
            </>
          ) : (
            <div className="text-sm text-ink-300 mt-1">Play a level to find out.</div>
          )}
        </section>
        <section className="card p-5">
          <div className="label">Least practised</div>
          {summary.leastPractised && (
            <>
              <div className="font-display text-xl font-bold text-white mt-1">{GAMES[summary.leastPractised.gameId].name}</div>
              <div className="text-sm text-ink-300">
                {summary.leastPractised.plays === 0 ? 'Not played yet' : `Last played ${summary.leastPractised.daysSincePlayed}d ago`} —{' '}
                <Link to={`/play/${summary.leastPractised.gameId}`} className="text-cyan-300 hover:underline underline-offset-4">
                  give it a go
                </Link>
              </div>
            </>
          )}
        </section>
        <section className="card p-5">
          <div className="label">Best performances</div>
          {summary.bestPerformances.length === 0 ? (
            <div className="text-sm text-ink-300 mt-1">Your top runs will appear here.</div>
          ) : (
            <ul className="mt-1 space-y-1.5">
              {summary.bestPerformances.slice(0, 3).map((b) => (
                <li key={`${b.gameId}-${b.level}`} className="flex items-center justify-between text-sm">
                  <span className="text-white">
                    {GAMES[b.gameId].name} <span className="text-ink-400">Lv {b.level}</span>
                  </span>
                  <span className="flex items-center gap-2 tabular-nums text-ink-200">
                    {formatScore(b.score)} <Stars value={b.stars} size={11} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="label">Recent activity</div>
        <h2 className="font-display text-xl font-bold text-white mb-2">Last 10 games</h2>
        <HistoryList entries={save.history.slice(0, 10)} />
      </section>
    </div>
  )
}
