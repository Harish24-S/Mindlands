import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { GameScene } from '@/components/dashboard/GameScene'
import { usePlayInView } from '@/hooks/usePlayInView'
import { cn } from '@/lib/cn'
import type { Pick } from '@/lib/recommend'
import { GAMES } from '@/games/registry'

/** One recommendation: what to play, and the recorded fact it is based on. */
export function PickCard({ pick, headingLevel = 3 }: { pick: Pick; headingLevel?: 3 | 4 }) {
  const ref = usePlayInView<HTMLAnchorElement>()
  const game = GAMES[pick.gameId]
  const Heading: 'h3' | 'h4' = headingLevel === 3 ? 'h3' : 'h4'
  return (
    <Link ref={ref} to={pick.to} data-pick={pick.kind} className={cn('game-card scene-host group !flex-row overflow-hidden h-full', `accent-${game.accent}`)}>
      <div className="w-20 sm:w-32 shrink-0 relative overflow-hidden rounded-l-[inherit]" aria-hidden="true">
        <div className="absolute inset-0">
          <GameScene gameId={game.id} className="game-card-scene" />
        </div>
      </div>
      <div className="flex-1 min-w-0 p-4 phone:py-3 flex flex-col">
        <Heading className="font-display text-lg phone:text-base font-extrabold text-white leading-tight">{pick.title}</Heading>
        <p className="text-sm text-ink-200 mt-1">{pick.because}</p>
        <span className="mt-auto pt-3 phone:pt-1.5 inline-flex items-center gap-1 font-display font-bold" style={{ color: 'var(--a1)' }}>
          {pick.level === null ? 'Play Endless' : `Play level ${pick.level}`}
          <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  )
}
