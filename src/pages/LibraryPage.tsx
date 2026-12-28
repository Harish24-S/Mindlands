import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { GameCard } from '@/components/dashboard/GameCard'
import { usePageMeta } from '@/hooks/usePageMeta'
import { GAME_LIST } from '@/games/registry'

export function LibraryPage() {
  usePageMeta({
    title: 'Brain Games Library',
    description:
      'All four Mindlands games — Focus Finder, Memory Matrix, Pattern Pulse and Switch Sprint — with the skill each one practises. 12 levels each, free to play.',
    path: '/games',
  })
  return (
    <div className="grid gap-6 stagger">
      <header>
        <div className="label">Game library</div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Four games, seven skills</h1>
        <p className="text-ink-300 mt-2 max-w-2xl">
          Every game has 12 configurable levels from Beginner to Expert, three-star ratings, and an Endless mode once you clear level 12. Tap a card to see its
          level map.
        </p>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {GAME_LIST.map((g) => (
          <GameCard key={g.id} game={g} headingLevel={2} />
        ))}
      </div>
      <div className="card p-5 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-3">
          <BookOpen className="text-cyan-300" />
          <div>
            <div className="font-display font-semibold text-white">Want the details first?</div>
            <div className="text-sm text-ink-300">Each game has a guide covering mechanics, scoring and what it practises.</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 phone:grid phone:grid-cols-2 phone:w-full">
          {GAME_LIST.map((g) => (
            <Link key={g.id} to={`/games/${g.slug}`} className="btn-secondary text-sm px-4 phone:px-2">
              {g.name} guide
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
