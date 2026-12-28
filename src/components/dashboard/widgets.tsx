import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ProgressBar } from '@/components/common/ProgressBar'
import { Stars } from '@/components/common/Stars'
import { AchievementBadge } from '@/components/progression/AchievementBadge'
import { ShareButton } from '@/components/common/ShareButton'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { achievementProgress, closestAchievements } from '@/lib/achievementProgress'
import { PHONE, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { weeklySummary } from '@/lib/progression'
import { formatScore, nextTitle, playerLevelFromXp } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { GAMES } from '@/games/registry'
import type { HistoryEntry } from '@/types'

export function StatTile({
  label,
  value,
  sub,
  accent = 'text-white',
  icon,
}: {
  label: string
  value: string
  sub?: string
  accent?: string
  icon?: React.ReactNode
}) {
  return (
    <div className="card p-4 sm:p-5 phone:rounded-2xl phone:p-3">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        {icon}
      </div>
      <div className={cn('stat-value mt-2', accent)}>{value}</div>
      {sub && <div className="text-xs text-ink-300 mt-1.5">{sub}</div>}
    </div>
  )
}

export function PlayerLevelCard() {
  const save = useSave()
  const lvl = playerLevelFromXp(save.stats.totalXp)
  const title = nextTitle(lvl.level)
  return (
    <div className="card p-5 sm:p-6 relative overflow-hidden">
      <div className="absolute -top-10 -left-10 size-40 rounded-full bg-violet-500/20 blur-3xl" aria-hidden="true" />
      <div className="relative flex items-center gap-4">
        <div className="relative size-16 shrink-0">
          <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
            <circle cx="32" cy="32" r="28" stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="none" />
            <circle
              cx="32"
              cy="32"
              r="28"
              stroke="url(#lvl-grad)"
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 28}
              strokeDashoffset={2 * Math.PI * 28 * (1 - lvl.progress)}
              style={{ transition: 'stroke-dashoffset .8s var(--ease-out-expo)' }}
            />
            <defs>
              <linearGradient id="lvl-grad" x1="0" x2="1">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#22d3ee" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display font-extrabold text-xl text-white">{lvl.level}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="label">Player level</div>
          <div className="font-display text-xl font-bold text-white">{lvl.title}</div>
          <div className="text-xs text-ink-300 tabular-nums mt-0.5">
            {formatScore(lvl.current)} / {formatScore(lvl.needed)} XP to level {lvl.level + 1}
            {title && ` · ${title.name} at level ${title.level}`}
          </div>
          <ProgressBar value={lvl.progress} size="sm" className="mt-2" label="XP progress" />
        </div>
      </div>
      <div className="relative mt-4 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl bg-white/[0.04] py-2">
          <div className="font-display font-bold text-white text-base tabular-nums">{formatScore(save.stats.totalXp)}</div>
          <div className="text-ink-400 uppercase tracking-wider text-xs">Total XP</div>
        </div>
        <div className="rounded-xl bg-white/[0.04] py-2">
          <div className="font-display font-bold text-white text-base tabular-nums">{save.stats.gamesCompleted}</div>
          <div className="text-ink-400 uppercase tracking-wider text-xs">Completed</div>
        </div>
        <div className="rounded-xl bg-white/[0.04] py-2">
          <div className="font-display font-bold text-white text-base tabular-nums">{save.stats.daysPlayed}</div>
          <div className="text-ink-400 uppercase tracking-wider text-xs">Days played</div>
        </div>
      </div>
    </div>
  )
}

export function WeeklyChart() {
  const save = useSave()
  const w = weeklySummary(save)
  const max = Math.max(1, ...w.days.map((d) => d.xp))
  return (
    <div className="card p-4 sm:p-6 flex flex-col">
      <div className="flex items-center justify-between">
        <div>
          <div className="label">Last 7 days</div>
          <div className="font-display text-xl font-bold text-white">
            {w.activeDays} active day{w.activeDays === 1 ? '' : 's'}
          </div>
        </div>
        <div className="text-right text-xs text-ink-300">
          <div>
            <span className="text-white font-semibold">{w.totalPlays}</span> {w.totalPlays === 1 ? 'play' : 'plays'}
            {w.minutes > 0 && <> · {w.minutes} min</>}
          </div>
          <div>
            <span className="text-white font-semibold">{formatScore(w.totalXp)}</span> XP
          </div>
        </div>
      </div>
      <div
        className="mt-5 grid grid-cols-7 gap-2 items-end flex-1 min-h-36 phone:min-h-24"
        role="img"
        aria-label={`XP per day over the last 7 days: ${w.days.map((d) => `${d.label} ${d.xp}`).join(', ')}`}
      >
        {w.days.map((d, i) => (
          <div key={d.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
            <div className="w-full rounded-lg bg-white/[0.05] relative flex-1 flex items-end overflow-hidden">
              <div
                className={cn(
                  'w-full rounded-lg bar-grow-y',
                  d.active ? (i === 6 ? 'bg-gradient-to-t from-amber-500 to-amber-300' : 'bg-gradient-to-t from-violet-600 to-violet-400') : 'bg-white/5',
                )}
                style={{ height: `${Math.max(d.active ? 12 : 4, (d.xp / max) * 100)}%`, animationDelay: `${i * 60}ms` }}
              />
            </div>
            <span className={cn('text-xs font-semibold', i === 6 ? 'text-amber-300' : 'text-ink-300')}>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function AchievementGrid({ limit, showLocked = true }: { limit?: number; showLocked?: boolean }) {
  const save = useSave()
  const phone = useMediaQuery(PHONE)
  const [all, setAll] = useState(false)
  const share = (id: string) => {
    const p = achievementProgress(save, id)
    return save.achievements[id] ? 2 : p ? p.value / p.target : 0
  }
  const ranked = ACHIEVEMENTS.filter((a) => showLocked || save.achievements[a.id]).sort((a, b) => share(b.id) - share(a.id))
  const owned = Object.keys(save.achievements).length
  // On a phone: the badges you have, then the closest three.
  const list = ranked.slice(0, limit ?? (phone && !all ? owned + 3 : undefined))
  return (
    <>
      <ul className={cn('grid gap-2.5', limit ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3')} aria-label="Achievements">
        {list.map((a) => {
          const at = save.achievements[a.id]
          const prog = at ? null : achievementProgress(save, a.id)
          return (
            <li
              key={a.id}
              className={cn(
                'rounded-2xl border p-3 flex items-center gap-3 transition-colors',
                at
                  ? 'border-amber-400/30 bg-gradient-to-br from-amber-400/[0.09] to-transparent hover:border-amber-400/50'
                  : 'border-white/[0.06] bg-white/[0.02]',
              )}
              title={at ? `Unlocked ${new Date(at).toLocaleDateString()}` : 'Locked'}
            >
              <AchievementBadge id={a.id} unlocked={Boolean(at)} size={48} />
              <div className="min-w-0 flex-1">
                <div className={cn('font-display font-semibold text-sm leading-tight', at ? 'text-white' : 'text-ink-200')}>{a.name}</div>
                <div className="text-xs text-ink-300 mt-0.5 leading-snug">{a.description}</div>
                {prog && prog.value > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <ProgressBar value={prog.value / prog.target} size="sm" color="amber" label={`${a.name}: ${prog.value} of ${prog.target}`} />
                    <span className="text-xs text-ink-200 tabular-nums">
                      {formatScore(prog.value)}/{formatScore(prog.target)}
                    </span>
                  </div>
                )}
                <div
                  className={cn(
                    'text-xs uppercase tracking-wider mt-1 font-bold',
                    a.tier === 'gold' ? 'text-amber-300' : a.tier === 'silver' ? 'text-ink-200' : 'text-orange-300',
                  )}
                >
                  {a.tier}
                  {at ? ` · ${new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ''}
                </div>
                {at && !limit && (
                  <ShareButton
                    size="sm"
                    label="Share"
                    className="mt-2"
                    data={{
                      kind: 'achievement',
                      headline: 'Achievement unlocked',
                      title: a.name,
                      subtitle: a.description,
                      url: `${window.location.origin}/progress`,
                      accent: a.tier === 'gold' ? ['#fbbf24', '#f43f5e'] : a.tier === 'silver' ? ['#c7d2fe', '#22d3ee'] : ['#f6b26b', '#8b5cf6'],
                      chips: [{ label: 'Unlocked', value: new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) }],
                    }}
                  />
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {list.length < ranked.length && limit === undefined && (
        <button type="button" className="btn-secondary w-full mt-3" onClick={() => setAll(true)}>
          Show all {ranked.length}
        </button>
      )}
    </>
  )
}

export function HistoryList({ entries, emptyText = 'No games yet — your recent activity will appear here.' }: { entries: HistoryEntry[]; emptyText?: string }) {
  if (entries.length === 0) return <div className="text-sm text-ink-300 py-6 text-center rounded-2xl border border-dashed border-white/10">{emptyText}</div>
  return (
    <ul className="divide-y divide-white/[0.06]">
      {entries.map((h) => {
        const g = GAMES[h.gameId]
        const Icon = g.icon
        const label = h.mode.kind === 'level' ? `Level ${h.mode.level}` : h.mode.kind === 'endless' ? 'Endless' : h.mode.kind === 'quest' ? 'Quest' : 'Daily'
        return (
          <li key={h.id} className="py-2.5 flex items-center gap-3">
            <span className={cn('game-icon size-10 !rounded-xl', `accent-${g.accent}`)}>
              <Icon size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">
                {g.name} <span className="text-ink-400 font-normal">· {label}</span>
                {(h.beatBest ?? h.isRecord) && <span className="ml-2 text-xs uppercase tracking-wider text-amber-300 font-bold">Best</span>}
              </div>
              <div className="text-xs text-ink-400">
                {new Date(h.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} ·{' '}
                {Math.round(h.accuracy * 100)}% · +{h.xp} XP
              </div>
            </div>
            <div className="text-right">
              <div className="font-display font-bold text-white tabular-nums">{formatScore(h.score)}</div>
              {h.mode.kind !== 'endless' && <Stars value={h.stars} size={11} />}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function PersonalBests() {
  const save = useSave()
  const top = Math.max(1, ...Object.values(GAMES).map((g) => save.stats.perGame[g.id].bestScore))
  return (
    <ul className="grid gap-4 flex-1 content-around">
      {Object.values(GAMES).map((g, i) => {
        const pg = save.stats.perGame[g.id]
        const Icon = g.icon
        return (
          <li key={g.id} className={cn('flex items-center gap-3', `accent-${g.accent}`)}>
            <span className="game-icon size-10 !rounded-xl">
              <Icon size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <Link
                  to={`/play/${g.id}`}
                  className="text-sm font-semibold text-white hover:underline underline-offset-4 inline-flex items-center min-h-11 -my-2"
                >
                  {g.name}
                </Link>
                <span className="font-display font-bold text-white tabular-nums">{pg.bestScore ? formatScore(pg.bestScore) : '—'}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/[0.08] overflow-hidden" aria-hidden="true">
                <div
                  className="h-full rounded-full bar-grow-x"
                  style={{ width: `${(pg.bestScore / top) * 100}%`, background: 'linear-gradient(90deg, var(--a2), var(--a1))', animationDelay: `${i * 90}ms` }}
                />
              </div>
              {pg.bestEndlessStage > 0 && <div className="text-xs text-ink-300 mt-1">Endless: stage {pg.bestEndlessStage}</div>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Dashboard badges: the shelf you have, then the ones within reach. */
export function BadgeShelf() {
  const save = useSave()
  const owned = ACHIEVEMENTS.filter((a) => save.achievements[a.id]).sort((a, b) => save.achievements[b.id].localeCompare(save.achievements[a.id]))
  const near = closestAchievements(save, 3)
  const fresh = ACHIEVEMENTS.filter((a) => !save.achievements[a.id] && !near.some((n) => n.def.id === a.id)).slice(0, Math.max(0, 3 - near.length))
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr] items-start">
      <div>
        {owned.length > 0 ? (
          <ul className="flex flex-wrap gap-3" aria-label="Latest badges">
            {owned.slice(0, 8).map((a) => (
              <li key={a.id} className="w-[72px] phone:w-[calc(25%-0.6rem)] phone:[&:nth-child(n+5)]:hidden text-center">
                <span className="inline-block transition-transform duration-300 ease-[var(--ease-spring)] hover:-translate-y-1.5 hover:rotate-3">
                  <AchievementBadge id={a.id} unlocked size={64} />
                </span>
                <span className="block text-xs text-ink-200 leading-tight mt-1">{a.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-200">Your first badge is one completed level away.</p>
        )}
      </div>
      <div>
        <h3 className="font-display font-bold text-white mb-3">Within reach</h3>
        <ul className="grid gap-3">
          {near.map(({ def, progress }) => (
            <BadgeProgress key={def.id} id={def.id} name={def.name} description={def.description} value={progress.value} target={progress.target} />
          ))}
          {fresh.map((a) => (
            <BadgeProgress key={a.id} id={a.id} name={a.name} description={a.description} />
          ))}
        </ul>
      </div>
    </div>
  )
}

export function BadgeProgress({ id, name, description, value, target }: { id: string; name: string; description: string; value?: number; target?: number }) {
  return (
    <li className="flex items-center gap-3">
      <AchievementBadge id={id} unlocked={false} size={46} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display font-semibold text-white text-sm">{name}</span>
          {target !== undefined && value !== undefined && (
            <span className="text-sm text-ink-200 tabular-nums">
              {formatScore(value)}/{formatScore(target)}
            </span>
          )}
        </div>
        {target !== undefined && value !== undefined ? (
          <ProgressBar value={value / target} color="amber" className="mt-1.5" label={`${name}: ${value} of ${target}`} />
        ) : (
          <p className="text-sm text-ink-300">{description}</p>
        )}
      </div>
    </li>
  )
}
