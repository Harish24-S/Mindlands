import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { CountUp } from '@/components/common/CountUp'
import { GameScene } from '@/components/dashboard/GameScene'
import { DifficultyMeter } from '@/components/dashboard/GameCard'
import { BadgeProgress } from '@/components/dashboard/widgets'
import { LevelEmblem } from '@/components/progression/LevelEmblem'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { usePlayInView } from '@/hooks/usePlayInView'
import { closestAchievements } from '@/lib/achievementProgress'
import { playerSummary } from '@/lib/adaptive'
import { cn } from '@/lib/cn'
import { playSound } from '@/lib/audio'
import { burst, GOLD } from '@/lib/fx'
import { formatScore, playerLevelFromXp } from '@/lib/scoring'
import { GAMES } from '@/games/registry'
import type { GameId, SaveData } from '@/types'

const STAR =
  'M50 6 C53 6 55 8 56.5 11 L66 31 L88 34 C95 35 97 42 92 47 L76 62 L80 84 C81 91 75 95 69 92 L50 82 L31 92 C25 95 19 91 20 84 L24 62 L8 47 C3 42 5 35 12 34 L34 31 L43.5 11 C45 8 47 6 50 6Z'

/** Three sockets; earned stars slam into them one at a time. */
export function StarRow({ stars }: { stars: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timers = Array.from({ length: stars }, (_, i) =>
      window.setTimeout(
        () => {
          playSound('star', { step: i })
          burst(ref.current?.children[i], { colors: GOLD, count: 14 + i * 5, power: 5 + i, shape: 'star', size: 7 })
        },
        560 + i * 300,
      ),
    )
    return () => timers.forEach(clearTimeout)
  }, [stars])
  return (
    <div ref={ref} className="flex items-end justify-center gap-1 sm:gap-2" role="img" aria-label={`${stars} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn('relative block', i === 1 ? 'size-24 sm:size-28 mb-3' : 'size-18 sm:size-22', i === 0 && '-rotate-12', i === 2 && 'rotate-12')}
        >
          <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden="true">
            <path d={STAR} fill="rgb(3 6 18 / 0.4)" stroke="rgb(255 255 255 / 0.22)" strokeWidth="2.5" />
          </svg>
          {i < stars && (
            <svg viewBox="0 0 100 100" className="absolute inset-0 star-slam" style={{ animationDelay: `${300 + i * 300}ms` }} aria-hidden="true">
              <path d={STAR} transform="translate(0 4)" fill="#b45309" />
              <path d={STAR} fill="#fbbf24" />
              <path d="M50 12 L41 33 L18 37 C30 26 40 24 50 12Z" fill="#fff" opacity="0.55" />
            </svg>
          )}
        </span>
      ))}
    </div>
  )
}

/** XP fills from where the player was; a level-up fills the bar, then starts the next one. */
export function XpGain({ totalXp, gained, note }: { totalXp: number; gained: number; note: string }) {
  const reduce = useReducedMotion()
  const after = playerLevelFromXp(totalXp)
  const before = playerLevelFromXp(Math.max(0, totalXp - gained))
  const levelled = after.level > before.level
  const [step, setStep] = useState<'before' | 'full' | 'after'>(reduce ? 'after' : 'before')
  const emblem = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (reduce) {
      setStep('after')
      return
    }
    const timers = [window.setTimeout(() => setStep(levelled ? 'full' : 'after'), 900)]
    if (levelled)
      timers.push(
        window.setTimeout(() => {
          setStep('after')
          burst(emblem.current, { colors: ['#a78bfa', '#fbbf24', '#ffffff'], count: 26, power: 7, shape: 'star' })
        }, 1750),
      )
    return () => timers.forEach(clearTimeout)
  }, [reduce, levelled])

  const lvl = step === 'after' ? after : before
  const fill = step === 'full' ? 1 : lvl.progress
  return (
    <section className="flex items-center gap-4 sm:gap-5" aria-label="Experience">
      <span ref={emblem} key={lvl.level} className={cn('inline-flex', levelled && step === 'after' && 'unlock-pop')}>
        <LevelEmblem level={lvl.level} progress={fill} size={76} />
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display text-2xl font-extrabold text-white tabular-nums whitespace-nowrap">
            +<CountUp value={gained} delay={700} /> XP
          </span>
          <span className="text-sm text-ink-200 tabular-nums text-right">
            {levelled && step === 'after' ? `Level ${after.level}: ${after.title}` : `${formatScore(after.needed - after.current)} to level ${after.level + 1}`}
          </span>
        </div>
        <div
          className="mt-2 h-3.5 rounded-full bg-white/[0.08] overflow-hidden"
          role="progressbar"
          aria-label="Level progress"
          aria-valuenow={Math.round(after.progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {/* Keyed by level so the new level's bar starts from empty instead of sliding backwards. */}
          <div
            key={lvl.level}
            className={cn(
              'h-full w-full rounded-full origin-left bg-gradient-to-r from-amber-400 to-amber-300 transition-transform duration-700 ease-[var(--ease-out-expo)]',
              levelled && step === 'after' && 'bar-grow-x',
            )}
            style={{ transform: `scaleX(${fill})`, borderRadius: 0 }}
          />
        </div>
        <p className="text-sm text-ink-300 mt-1.5">{note}</p>
      </div>
    </section>
  )
}

/** A different game to try next: the one that has gone longest without practice. */
export function RecommendedGame({ save, current }: { save: SaveData; current: GameId }) {
  const ref = usePlayInView<HTMLAnchorElement>()
  const pick = playerSummary(save)
    .games.filter((g) => g.gameId !== current)
    .sort((a, b) => Number(a.plays > 0) - Number(b.plays > 0) || (b.daysSincePlayed ?? 0) - (a.daysSincePlayed ?? 0) || a.plays - b.plays)[0]
  if (!pick) return null
  const game = GAMES[pick.gameId]
  const level = pick.recommended.level
  return (
    <section aria-label="Recommended next game">
      <h2 className="font-display font-bold text-white mb-3">Try something different</h2>
      <Link ref={ref} to={`/play/${game.id}/${level}`} className={cn('game-card scene-host group !flex-row overflow-hidden', `accent-${game.accent}`)}>
        <div className="w-32 sm:w-52 shrink-0 relative overflow-hidden rounded-l-[inherit]">
          <div className="absolute inset-0">
            <GameScene gameId={game.id} className="game-card-scene" />
          </div>
        </div>
        <div className="flex-1 min-w-0 p-4 sm:p-5">
          <div className="font-display text-xl font-extrabold text-white leading-tight">{game.name}</div>
          <p className="text-sm text-ink-200 mt-0.5">{pick.plays === 0 ? "You haven't played this one yet." : game.tagline}</p>
          <div className="mt-3 flex items-center justify-between gap-3 flex-wrap">
            <DifficultyMeter level={level} />
            <span className="inline-flex items-center gap-1 font-display font-bold" style={{ color: 'var(--a1)' }}>
              Level {level} <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </div>
      </Link>
    </section>
  )
}

export function BadgesNear({ save }: { save: SaveData }) {
  const near = closestAchievements(save, 2)
  if (!near.length) return null
  return (
    <section aria-label="Badges within reach">
      <h2 className="font-display font-bold text-white mb-3">Badges within reach</h2>
      <ul className="grid sm:grid-cols-2 gap-4">
        {near.map(({ def, progress }) => (
          <BadgeProgress key={def.id} id={def.id} name={def.name} description={def.description} value={progress.value} target={progress.target} />
        ))}
      </ul>
    </section>
  )
}
