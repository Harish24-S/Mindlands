import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { BookOpen, Check, CloudFog, Copy, FlipHorizontal, Infinity as InfinityIcon, Lock, Play, Shuffle, Sparkles, Star, Undo2 } from 'lucide-react'
import {
  MODIFIERS,
  MODIFIER_IDS,
  completedLevelsTotal,
  isModifierUnlocked,
  modifierBonus,
  nextModifierUnlock,
  supportsModifier,
  type ModifierId,
} from '@/lib/modifiers'
import { store } from '@/lib/store'
import { ProgressBar } from '@/components/common/ProgressBar'
import { Stars } from '@/components/common/Stars'
import { usePageMeta } from '@/hooks/usePageMeta'
import { cn } from '@/lib/cn'
import { gameStars, highestUnlockedLevel, isEndlessUnlocked, isLevelUnlocked, levelKey } from '@/lib/progression'
import { LEVELS_PER_GAME, TIER_COLORS, formatScore } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { ACCENT_CLASSES, getGame } from '@/games/registry'
import type { Tier } from '@/types'

const TIERS: Tier[] = ['Beginner', 'Intermediate', 'Advanced', 'Expert']
const TIER_EDGE: Record<Tier, string> = {
  Beginner: 'rgb(52 211 153 / 0.6)',
  Intermediate: 'rgb(34 211 238 / 0.6)',
  Advanced: 'rgb(167 139 250 / 0.6)',
  Expert: 'rgb(251 113 133 / 0.6)',
}
const TIER_BADGE: Record<Tier, string> = {
  Beginner: 'from-emerald-400 to-cyan-500',
  Intermediate: 'from-cyan-400 to-blue-500',
  Advanced: 'from-violet-400 to-blue-500',
  Expert: 'from-coral-400 to-amber-400',
}

export function LevelsPage() {
  const { gameId } = useParams()
  const game = getGame(gameId)
  const save = useSave()
  usePageMeta({ title: game ? `${game.name} — Levels` : 'Levels', description: game?.description, path: `/play/${gameId}`, noIndex: true })
  const [mods, setMods] = useState<ModifierId[]>(() => (game ? (save.profile.activeModifiers[game.id] ?? []).filter((m) => supportsModifier(game.id, m)) : []))
  if (!game) return <Navigate to="/games" replace />
  const modsQuery = mods.length ? `?mods=${mods.join(',')}` : ''
  const toggleMod = (m: ModifierId) => {
    const next = mods.includes(m) ? mods.filter((x) => x !== m) : [...mods, m]
    setMods(next)
    store.setProfile({ activeModifiers: { ...save.profile.activeModifiers, [game.id]: next } })
  }
  const MOD_ICONS = { 'cloud-fog': CloudFog, 'flip-horizontal': FlipHorizontal, shuffle: Shuffle, copy: Copy, 'undo-2': Undo2 } as const
  const nextUnlock = nextModifierUnlock(save)
  const accent = ACCENT_CLASSES[game.accent]
  const next = highestUnlockedLevel(save, game.id)
  const stars = gameStars(save, game.id)
  const done = Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1).filter((l) => (save.levels[levelKey(game.id, l)]?.completions ?? 0) > 0).length
  const endless = isEndlessUnlocked(save, game.id)
  const pg = save.stats.perGame[game.id]
  const Icon = game.icon

  return (
    <div className="grid gap-6 stagger">
      <header className="card p-6 sm:p-8 relative overflow-hidden">
        <div className={cn('absolute -top-24 -right-24 size-80 rounded-full blur-3xl opacity-30 bg-gradient-to-br', accent.gradient)} aria-hidden="true" />
        <div className="relative flex flex-col md:flex-row md:items-center gap-6">
          <div className="flex items-start gap-4 flex-1">
            <span className={cn('size-16 rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br text-white', accent.gradient)}>
              <Icon size={30} />
            </span>
            <div>
              <div className={cn('text-xs font-bold uppercase tracking-wider', accent.text)}>{game.category}</div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-0.5">{game.name}</h1>
              <p className="text-ink-200 mt-1 max-w-xl">{game.tagline}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                {game.practises.map((p: string) => (
                  <span key={p} className="chip border-white/10 bg-white/[0.04] text-ink-200 normal-case tracking-normal">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 md:grid-cols-1 gap-2 md:w-44 text-center md:text-right">
            <div>
              <div className="label">Levels</div>
              <div className="font-display text-xl font-bold text-white">
                {done}/{LEVELS_PER_GAME}
              </div>
            </div>
            <div>
              <div className="label">Stars</div>
              <div className="font-display text-xl font-bold text-white flex items-center md:justify-end justify-center gap-1">
                <Star size={16} className="text-amber-400 fill-amber-400" /> {stars}/{LEVELS_PER_GAME * 3}
              </div>
            </div>
            <div>
              <div className="label">Best</div>
              <div className="font-display text-xl font-bold text-white">{pg.bestScore ? formatScore(pg.bestScore) : '—'}</div>
            </div>
          </div>
        </div>
        <ProgressBar value={done / LEVELS_PER_GAME} className="relative mt-6" color={game.accent} label="Levels complete" />
        <div className="relative mt-5 flex flex-wrap gap-3">
          <Link to={`/play/${game.id}/${next}${modsQuery}`} className="btn-primary">
            <Play size={16} className="fill-white" /> {done === 0 ? 'Start level 1' : done >= LEVELS_PER_GAME ? 'Replay a level' : `Continue · Level ${next}`}
          </Link>
          {endless ? (
            <Link to={`/play/${game.id}/endless`} className="btn-coral">
              <InfinityIcon size={18} /> Endless mode
            </Link>
          ) : (
            <span className="btn-secondary opacity-70 cursor-not-allowed" aria-disabled="true" title="Complete level 12 to unlock">
              <Lock size={16} /> Endless · unlock at Lv 12
            </span>
          )}
          <Link to={`/games/${game.slug}`} className="btn-ghost">
            <BookOpen size={16} /> Guide
          </Link>
        </div>
      </header>

      {/* Modifiers */}
      <section className="card p-5" aria-labelledby="mods-title">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="label">Modifiers</div>
            <h2 id="mods-title" className="font-display text-xl font-bold text-white">
              Twist any level{' '}
              {mods.length > 0 && <span className="text-violet-300 text-sm font-sans font-semibold ml-2">+{Math.round(modifierBonus(mods) * 100)}% score</span>}
            </h2>
          </div>
          <p className="text-xs text-ink-400 max-w-sm">
            Unlock by completing levels in any game ({completedLevelsTotal(save)} so far). Modifiers apply to level play — the Daily Challenge and Quest stay
            standard.
            {nextUnlock && ` Next: ${nextUnlock.def.name} in ${nextUnlock.remaining} more level${nextUnlock.remaining === 1 ? '' : 's'}.`}
          </p>
        </div>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {MODIFIER_IDS.filter((m) => supportsModifier(game.id, m)).map((m) => {
            const def = MODIFIERS[m]
            const unlocked = isModifierUnlocked(save, m)
            const on = mods.includes(m)
            const Icon = MOD_ICONS[def.icon]
            return (
              <button
                key={m}
                type="button"
                disabled={!unlocked}
                onClick={() => toggleMod(m)}
                aria-pressed={on}
                className={cn(
                  'text-left rounded-2xl border p-3.5 flex gap-3 transition-all',
                  on
                    ? 'border-violet-400/60 bg-violet-500/15 shadow-[0_0_24px_-8px_rgba(139,92,246,.8)]'
                    : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]',
                  !unlocked && 'opacity-55 cursor-not-allowed saturate-50',
                )}
              >
                <span
                  className={cn(
                    'size-10 rounded-xl flex items-center justify-center shrink-0',
                    on ? 'bg-gradient-to-br from-violet-500 to-cyan-500 text-white' : 'bg-white/[0.06] text-ink-200',
                  )}
                >
                  {unlocked ? <Icon size={18} /> : <Lock size={16} />}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-display font-semibold text-white">{def.name}</span>
                    {on && <Check size={14} className="text-violet-300" />}
                    {!unlocked && <span className="text-[10px] uppercase tracking-wider text-ink-400">{def.unlockAt} levels</span>}
                  </span>
                  <span className="block text-xs text-ink-300 mt-0.5 leading-snug">{def.rules[game.id]}</span>
                </span>
              </button>
            )
          })}
        </div>
        {mods.length > 0 && (
          <div className="mt-3 text-xs text-ink-300 flex items-center gap-1.5">
            <Sparkles size={12} className="text-violet-300" /> Active for every level you start from this page. Instructions are repeated on the game's intro
            screen.
          </div>
        )}
      </section>

      {TIERS.map((tier) => {
        const levels = game.levels.filter((l: { tier: Tier }) => l.tier === tier)
        return (
          <section
            key={tier}
            aria-labelledby={`tier-${tier}`}
            className="tier-rail"
            style={{ ['--rail' as string]: `linear-gradient(180deg, ${TIER_EDGE[tier]}, transparent)`, ['--rail-glow' as string]: TIER_EDGE[tier] }}
          >
            <div className="flex items-center gap-3 mb-3">
              <h2 id={`tier-${tier}`} className={cn('chip text-sm', TIER_COLORS[tier])}>
                {tier}
              </h2>
              <span className="text-xs text-ink-400">
                Levels {levels[0].level}–{levels[levels.length - 1].level}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {levels.map((lvl: { level: number; name: string; summary: string; targetScore: number }) => {
                const rec = save.levels[levelKey(game.id, lvl.level)]
                const unlocked = isLevelUnlocked(save, game.id, lvl.level)
                const completed = (rec?.completions ?? 0) > 0
                const isNext = unlocked && !completed
                const body = (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            'size-11 rounded-xl flex items-center justify-center font-display font-black text-lg shrink-0 transition-transform group-hover:scale-105',
                            completed
                              ? `bg-gradient-to-br ${TIER_BADGE[tier]} text-ink-900 shadow-[0_8px_20px_-8px_rgba(255,255,255,.5)]`
                              : unlocked
                                ? 'bg-white/[0.08] text-white ring-1 ring-white/15'
                                : 'bg-white/[0.04] text-ink-400 border border-dashed border-white/15',
                          )}
                        >
                          {unlocked ? lvl.level : <Lock size={16} />}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display font-semibold text-white leading-tight">{lvl.name}</div>
                          <div className="text-xs text-ink-400 line-clamp-2 mt-0.5">{lvl.summary}</div>
                        </div>
                      </div>
                      {completed && <Check size={16} className="text-emerald-400 shrink-0 mt-1" aria-label="Completed" />}
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <Stars value={rec?.stars ?? 0} size={15} />
                      <div className="text-xs text-ink-300 tabular-nums">
                        {rec?.bestScore ? `Best ${formatScore(rec.bestScore)}` : `Target ${formatScore(lvl.targetScore)}`}
                      </div>
                    </div>
                    {isNext && (
                      <span className="absolute -top-2 right-3 chip border-cyan-400/50 bg-ink-800 text-cyan-200 text-[10px] animate-[ringPulse_1.8s_ease-out_infinite]">
                        Next up
                      </span>
                    )}
                    {completed && (
                      <span className="absolute inset-x-4 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" aria-hidden="true" />
                    )}
                  </>
                )
                return unlocked ? (
                  <Link
                    key={lvl.level}
                    to={`/play/${game.id}/${lvl.level}${modsQuery}`}
                    style={{ ['--edge-color' as string]: TIER_EDGE[tier] }}
                    className={cn(
                      'card card-hover card-edge group relative p-4',
                      isNext && 'ring-1 ring-cyan-400/40 shadow-[0_0_30px_-10px_rgba(34,211,238,.6)]',
                    )}
                    aria-label={`Level ${lvl.level}, ${lvl.name}${completed ? `, completed with ${rec?.stars ?? 0} stars` : ', unlocked'}`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div key={lvl.level} className="card relative p-4 opacity-55 saturate-50" aria-label={`Level ${lvl.level}, locked`}>
                    {body}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <section className={cn('card p-5 flex items-center gap-4', !endless && 'opacity-70')}>
        <span className="size-12 rounded-2xl bg-gradient-to-br from-coral-500 to-amber-400 flex items-center justify-center text-white shrink-0">
          <InfinityIcon size={24} />
        </span>
        <div className="flex-1">
          <div className="font-display font-bold text-white">Endless mode</div>
          <div className="text-sm text-ink-300">
            {endless
              ? `Best run: stage ${pg.bestEndlessStage} · ${formatScore(pg.bestEndlessScore)} pts`
              : 'Clear all twelve levels to unlock stage-by-stage escalating difficulty.'}
          </div>
        </div>
        {endless && (
          <Link to={`/play/${game.id}/endless`} className="btn-coral">
            Play
          </Link>
        )}
      </section>
    </div>
  )
}
