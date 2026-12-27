import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CloudFog, Compass, ListOrdered, Lock, MapPin, Sparkles, Star, Trophy } from 'lucide-react'
import { GameArt } from '@/components/dashboard/GameArt'
import { ProgressBar } from '@/components/common/ProgressBar'
import { WorldMap } from '@/components/worlds/WorldMap'
import { AchievementBadge } from '@/components/progression/AchievementBadge'
import { usePageMeta } from '@/hooks/usePageMeta'
import { cn } from '@/lib/cn'
import { ACHIEVEMENT_MAP } from '@/lib/achievements'
import { MODIFIERS, MODIFIER_IDS, completedLevelsTotal } from '@/lib/modifiers'
import { useSave } from '@/lib/store'
import { LEVELS_PER_GAME, formatScore } from '@/lib/scoring'
import { WORLD_LIST, WORLDS, allWorlds, locationsOpened, nextWorldUnlock, suggestedLevel, worldProgress } from '@/lib/worlds'
import { ACCENT_CLASSES, getGame } from '@/games/registry'
import type { GameId } from '@/types'

const WORLD_ACHIEVEMENT: Record<GameId, string> = {
  'focus-finder': 'focus-explorer',
  'memory-matrix': 'memory-explorer',
  'pattern-pulse': 'pattern-explorer',
  'switch-sprint': 'reflex-explorer',
}

/** /worlds — the four worlds at a glance. */
export function WorldsOverviewPage() {
  const save = useSave()
  usePageMeta({ title: 'Worlds', description: 'Four worlds, forty-eight levels. Open new locations, modifiers and achievements as you play.', path: '/worlds' })
  const worlds = allWorlds(save)
  const opened = locationsOpened(save)
  const totalCompleted = completedLevelsTotal(save)
  const nextMod = MODIFIER_IDS.map((id) => MODIFIERS[id]).find((m) => m.unlockAt > totalCompleted)

  return (
    <div className="grid gap-6 stagger">
      <header className="card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute -top-20 -right-20 size-72 rounded-full blur-3xl opacity-30 bg-gradient-to-br from-violet-500 to-cyan-400" aria-hidden="true" />
        <div className="relative flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="label">Mindlands Worlds</p>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl mt-1">
              Four worlds. <span className="text-gradient-animated">One map of your progress.</span>
            </h1>
            <p className="text-ink-200 mt-2 max-w-xl">
              Each world is a game; each has four locations of three levels. Clear a location’s last level and the next one opens. No purchases, no shortcuts —
              just play.
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <Stat label="Locations open" value={`${opened}/16`} icon={MapPin} />
            <Stat label="Levels cleared" value={`${totalCompleted}/48`} icon={Star} />
          </div>
        </div>
      </header>

      <div className="grid sm:grid-cols-2 gap-4">
        {worlds.map((w) => {
          const game = getGame(w.def.id)!
          const accent = ACCENT_CLASSES[game.accent]
          const next = suggestedLevel(save, w.def.id)
          const opened = w.locations.filter((l) => l.state !== 'locked').length
          return (
            <Link
              key={w.def.id}
              to={`/worlds/${w.def.id}`}
              className="card card-edge group relative overflow-hidden p-5 sm:p-6 block hover:-translate-y-0.5 transition-transform sheen"
            >
              <div
                className="absolute -top-16 -right-10 size-56 rounded-full blur-3xl opacity-25 group-hover:opacity-40 transition-opacity"
                style={{ background: `linear-gradient(135deg, ${w.def.hues[0]}, ${w.def.hues[1]})` }}
                aria-hidden="true"
              />
              <div className="absolute right-3 top-3 opacity-70 group-hover:opacity-100 transition-opacity">
                <GameArt gameId={w.def.id} size={88} />
              </div>
              <div className="relative">
                <p className="label">{w.def.subtitle}</p>
                <h2 className="font-display font-extrabold text-2xl mt-1">{w.def.name}</h2>
                <p className="text-sm text-ink-200 mt-1 max-w-[32ch]">{w.def.tagline}</p>
                <div className="mt-4 flex items-center gap-1.5" role="img" aria-label={`${opened} of 4 locations open`}>
                  {w.locations.map((l) => (
                    <span
                      key={l.def.index}
                      className={cn(
                        'h-2 flex-1 rounded-full transition-colors',
                        l.state === 'locked' ? 'bg-white/[0.08]' : l.state === 'mastered' ? 'bg-amber-400' : 'bg-gradient-to-r',
                      )}
                      style={
                        l.state === 'locked' || l.state === 'mastered'
                          ? undefined
                          : { backgroundImage: `linear-gradient(90deg, ${w.def.hues[0]}, ${w.def.hues[1]})`, opacity: l.state === 'cleared' ? 1 : 0.55 }
                      }
                      title={`${l.def.name}: ${l.state}`}
                    />
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-ink-300">
                  <span>
                    {w.completed}/{LEVELS_PER_GAME} levels · {w.stars}/36★
                  </span>
                  <span className={cn('inline-flex items-center gap-1 font-semibold', accent.text)}>
                    {w.explored ? 'Explored' : `Up next: level ${next}`} <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="label">Rewards along the way</p>
            <h2 className="font-display font-bold text-lg">What opening locations unlocks</h2>
          </div>
          <Link to="/progress" className="btn-ghost text-sm">
            <Trophy size={16} /> All achievements
          </Link>
        </div>
        <div className="mt-4 grid sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MapPin size={16} className="text-cyan-300" /> New locations
            </div>
            <p className="text-xs text-ink-300 mt-1">
              Complete level 3, 6 and 9 of a world to open its next area. Each location has its own look and its own kind of challenge.
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CloudFog size={16} className="text-violet-300" /> Modifiers
            </div>
            <p className="text-xs text-ink-300 mt-1">
              {nextMod ? (
                <>
                  <strong className="text-white">{nextMod.name}</strong> opens after {nextMod.unlockAt - totalCompleted} more cleared level
                  {nextMod.unlockAt - totalCompleted === 1 ? '' : 's'} (any world).
                </>
              ) : (
                'All five modifiers are unlocked. Mix them on any level map for a bonus.'
              )}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Compass size={16} className="text-amber-300" /> Explorer badges
            </div>
            <p className="text-xs text-ink-300 mt-1">
              Open every location in a world for its Explorer badge; a second location in all four earns World Explorer.
            </p>
            <div className="mt-2 flex gap-1.5">
              {WORLD_LIST.map((w) => (
                <AchievementBadge key={w.id} id={WORLD_ACHIEVEMENT[w.id]} unlocked={Boolean(save.achievements[WORLD_ACHIEVEMENT[w.id]])} size={34} />
              ))}
              <AchievementBadge id="world-explorer" unlocked={Boolean(save.achievements['world-explorer'])} size={34} />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Star }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] border border-white/[0.06] px-4 py-3 min-w-[120px]">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ink-300 font-semibold">
        <Icon size={12} /> {label}
      </div>
      <div className="font-display font-extrabold text-xl mt-0.5">{value}</div>
    </div>
  )
}

/** /worlds/:gameId — one world's map. */
export function WorldPage() {
  const { gameId } = useParams()
  const game = getGame(gameId)
  const save = useSave()
  usePageMeta({ title: game ? `${WORLDS[game.id].name} — Map` : 'World', description: game?.description, path: `/worlds/${gameId}`, noIndex: true })
  if (!game) return <Navigate to="/worlds" replace />
  const w = worldProgress(save, game.id)
  const suggested = suggestedLevel(save, game.id)
  const upNext = nextWorldUnlock(save, game.id)
  const accent = ACCENT_CLASSES[game.accent]
  const mods = (save.profile.activeModifiers[game.id] ?? []).filter(Boolean)
  const href = (level: number) => `/play/${game.id}/${level}${mods.length ? `?mods=${mods.join(',')}` : ''}`
  const badgeId = WORLD_ACHIEVEMENT[game.id]
  const badge = ACHIEVEMENT_MAP[badgeId]
  const pg = save.stats.perGame[game.id]

  return (
    <div className="grid gap-6 stagger">
      <div className="flex items-center justify-between gap-3">
        <Link to="/worlds" className="btn-ghost text-sm -ml-2">
          <ArrowLeft size={16} /> All worlds
        </Link>
        <div className="flex gap-2">
          <Link to={`/play/${game.id}`} className="btn-ghost text-sm">
            <ListOrdered size={16} /> List & modifiers
          </Link>
          <Link to={`/games/${game.id}`} className="btn-ghost text-sm hidden sm:inline-flex">
            <BookOpen size={16} /> Guide
          </Link>
        </div>
      </div>

      <header className="card relative overflow-hidden p-6 sm:p-8">
        <div
          className="absolute -top-24 -right-24 size-80 rounded-full blur-3xl opacity-30"
          style={{ background: `linear-gradient(135deg, ${w.def.hues[0]}, ${w.def.hues[1]})` }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col md:flex-row md:items-end md:justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="hidden sm:block shrink-0">
              <GameArt gameId={game.id} size={96} />
            </div>
            <div>
              <p className="label">{w.def.subtitle}</p>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl mt-1">{w.def.name}</h1>
              <p className="text-ink-200 mt-2 max-w-xl">{w.def.tagline}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="chip">
                  <Star size={12} className="text-amber-400" /> {w.stars}/36
                </span>
                <span className="chip">
                  {w.completed}/{LEVELS_PER_GAME} levels
                </span>
                {pg.bestScore > 0 && <span className="chip">Best {formatScore(pg.bestScore)}</span>}
              </div>
            </div>
          </div>
          <Link to={href(suggested)} className={cn('btn-primary shrink-0', accent.ring)}>
            <Sparkles size={18} /> {w.completed === 0 ? 'Start the journey' : w.explored ? `Replay level ${suggested}` : `Continue · level ${suggested}`}
          </Link>
        </div>
        <div className="relative mt-5">
          <ProgressBar value={w.completed / LEVELS_PER_GAME} color={game.accent} label={`${w.def.name} progress`} />
        </div>
      </header>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
        <section className="card p-3 sm:p-6 overflow-hidden relative" aria-label={`${w.def.name} map`}>
          <WorldMap world={w} suggested={suggested} href={href} />
        </section>

        <aside className="grid gap-4 lg:sticky lg:top-20">
          <div className="card p-5">
            <p className="label">Locations</p>
            <ol className="mt-3 grid gap-2">
              {w.locations.map((l) => (
                <li
                  key={l.def.index}
                  className={cn(
                    'rounded-2xl border p-3 transition-colors',
                    l.state === 'locked' ? 'border-white/[0.06] bg-white/[0.02] opacity-70' : 'border-white/[0.1] bg-white/[0.04]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="size-7 rounded-lg flex items-center justify-center shrink-0 text-ink-900 font-extrabold text-xs"
                        style={{ background: l.state === 'locked' ? 'rgba(255,255,255,0.1)' : `linear-gradient(135deg, ${w.def.hues[0]}, ${w.def.hues[1]})` }}
                      >
                        {l.state === 'locked' ? <Lock size={12} className="text-ink-300" /> : l.def.index + 1}
                      </span>
                      <span className="font-display font-semibold text-sm truncate">{l.def.name}</span>
                    </div>
                    <span
                      className={cn(
                        'text-[10px] font-bold uppercase tracking-wider shrink-0',
                        l.state === 'mastered'
                          ? 'text-amber-300'
                          : l.state === 'cleared'
                            ? 'text-emerald-300'
                            : l.state === 'open'
                              ? accent.text
                              : 'text-ink-400',
                      )}
                    >
                      {l.state === 'locked' ? `after lv ${l.def.from - 1}` : l.state === 'open' ? `${l.completed}/3` : l.state}
                    </span>
                  </div>
                  <p className="text-xs text-ink-300 mt-1.5 leading-snug">{l.def.blurb}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="card p-5">
            <p className="label">Up next</p>
            {upNext ? (
              <div className="mt-2 flex items-start gap-3">
                <span className="size-10 rounded-xl bg-white/[0.06] flex items-center justify-center shrink-0">
                  {upNext.kind === 'location' ? <MapPin size={18} className="text-cyan-300" /> : <CloudFog size={18} className="text-violet-300" />}
                </span>
                <div>
                  <div className="font-display font-semibold text-sm">{upNext.def.name}</div>
                  <div className="text-xs text-ink-300 mt-0.5">
                    {upNext.levelsToGo === 0
                      ? 'Unlocked — go take a look.'
                      : upNext.kind === 'location'
                        ? `Opens after ${upNext.levelsToGo} more level${upNext.levelsToGo === 1 ? '' : 's'} on this trail.`
                        : `Modifier · ${upNext.levelsToGo} more cleared level${upNext.levelsToGo === 1 ? '' : 's'} in any world.`}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-200 mt-2">Everything here is open. Chase the stars, try the modifiers, or set new bests.</p>
            )}
            <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center gap-3">
              <AchievementBadge id={badgeId} unlocked={Boolean(save.achievements[badgeId])} size={44} />
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm">{badge?.name}</div>
                <div className="text-xs text-ink-300">{save.achievements[badgeId] ? 'Unlocked' : badge?.description}</div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
