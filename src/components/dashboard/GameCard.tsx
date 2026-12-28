import { Link } from 'react-router-dom'
import { Infinity as InfinityIcon, Play, Star, Trophy } from 'lucide-react'
import { cn } from '@/lib/cn'
import { gameStars, isEndlessUnlocked, levelKey } from '@/lib/progression'
import { LEVELS_PER_GAME, TIERS, formatScore, tierForLevel } from '@/lib/scoring'
import { useSave } from '@/lib/store'
import { usePlayInView } from '@/hooks/usePlayInView'
import { recommendedLevel } from '@/lib/adaptive'
import type { GameDefinition } from '@/games/types'
import { GameScene } from './GameScene'

/** Twelve stops: gold for three stars, filled for cleared, ringed for where you are. */
function LevelTrack({ stars, current }: { stars: (number | null)[]; current: number }) {
  return (
    <div className="flex items-center gap-1 phone:gap-0.5" aria-hidden="true">
      {stars.map((s, i) => (
        <span
          key={i}
          className={cn('level-stop', s === 3 ? 'is-gold' : s !== null ? 'is-done' : i + 1 === current ? 'is-here' : undefined)}
          style={{ ['--i' as string]: i }}
        />
      ))}
    </div>
  )
}

/** Tier name plus filled bars, so difficulty isn't carried by colour alone. */
export function DifficultyMeter({ level, className }: { level: number; className?: string }) {
  const tier = tierForLevel(level)
  const rank = TIERS.indexOf(tier) + 1
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm font-semibold text-white', className)}>
      <span className="flex items-end gap-[3px]" aria-hidden="true">
        {TIERS.map((t, i) => (
          <span key={t} className="w-[5px] rounded-full" style={{ height: 6 + i * 3, background: i < rank ? 'var(--a1)' : 'rgb(255 255 255 / 0.16)' }} />
        ))}
      </span>
      {tier}
    </span>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function GameCard({ game, headingLevel = 3 }: { game: GameDefinition<any>; headingLevel?: 2 | 3 }) {
  const Heading: 'h2' | 'h3' = headingLevel === 2 ? 'h2' : 'h3'
  const save = useSave()
  const ref = usePlayInView<HTMLAnchorElement>()
  const best = save.stats.perGame[game.id].bestScore
  const levels = Array.from({ length: LEVELS_PER_GAME }, (_, i) => {
    const rec = save.levels[levelKey(game.id, i + 1)]
    return rec && rec.completions > 0 ? rec.stars : null
  })
  const done = levels.filter((s) => s !== null).length
  const endless = isEndlessUnlocked(save, game.id)
  const rec = recommendedLevel(save, game.id)
  const Icon = game.icon
  const note = rec.reason === 'step-up' ? 'Ready to step up' : rec.reason === 'step-back' ? 'Worth another pass' : null

  return (
    <Link
      ref={ref}
      to={done === 0 || endless ? `/play/${game.id}` : `/play/${game.id}/${rec.level}`}
      className={cn('game-card scene-host group', `accent-${game.accent}`)}
      aria-label={`${game.name}: ${game.category}. ${tierForLevel(rec.level)}, level ${rec.level}. ${done} of ${LEVELS_PER_GAME} levels complete.${best ? ` Best score ${formatScore(best)}.` : ''}`}
    >
      <div className="relative h-20 sm:h-40 overflow-hidden rounded-t-[inherit]">
        <GameScene gameId={game.id} className="game-card-scene" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[var(--card)] to-transparent" aria-hidden="true" />
        <span className="absolute top-3 left-3 phone:top-2 phone:left-2 rounded-full bg-ink-950/60 px-2.5 py-1 text-xs font-bold text-white flex items-center gap-1 tabular-nums">
          <Star size={13} className="text-amber-400 fill-amber-400" /> {gameStars(save, game.id)}/{LEVELS_PER_GAME * 3}
        </span>
      </div>

      <div className="relative px-5 pb-5 -mt-7 phone:px-3 phone:pb-3 phone:-mt-4 flex flex-col flex-1">
        <div className="flex items-end gap-3 phone:flex-col phone:items-start phone:gap-2">
          <span className="game-icon size-14 phone:size-10 phone:rounded-xl phone:[&>svg]:size-5">
            <Icon size={27} strokeWidth={2.2} />
          </span>
          <div className="min-w-0 pb-0.5">
            <Heading className="font-display text-2xl phone:text-base font-extrabold text-white leading-none">{game.name}</Heading>
          </div>
        </div>
        <p className="text-sm text-ink-200 mt-3 phone:hidden">{game.tagline}</p>

        <div className="mt-4 phone:mt-2">
          <LevelTrack stars={levels} current={endless ? 0 : rec.level} />
          <div className="mt-2.5 phone:hidden flex items-center justify-between gap-3 text-sm">
            <DifficultyMeter level={rec.level} />
            <span className="text-ink-200 tabular-nums">
              {done}/{LEVELS_PER_GAME} levels
            </span>
          </div>
        </div>

        <div className="mt-auto pt-4 phone:pt-2.5 flex items-center justify-between gap-3">
          <div className="text-sm min-w-0 phone:hidden">
            {best ? (
              <span className="flex items-center gap-1.5 text-ink-200">
                <Trophy size={15} className="text-amber-400 shrink-0" />
                Best <strong className="font-display text-base text-white tabular-nums">{formatScore(best)}</strong>
              </span>
            ) : (
              <span className="text-ink-200">No score yet</span>
            )}
            {endless ? (
              <span className="flex items-center gap-1.5 text-xs mt-1 font-semibold" style={{ color: 'var(--a1)' }}>
                <InfinityIcon size={13} /> Endless unlocked
              </span>
            ) : (
              note && (
                <span className="block text-xs mt-1 font-semibold" style={{ color: 'var(--a1)' }}>
                  {note}
                </span>
              )
            )}
          </div>
          <span className="btn-arcade px-5 phone:w-full phone:px-2">
            <Play size={16} className="fill-current" /> {done === 0 ? 'Play' : endless ? 'Continue' : `Level ${rec.level}`}
          </span>
        </div>
      </div>
    </Link>
  )
}
