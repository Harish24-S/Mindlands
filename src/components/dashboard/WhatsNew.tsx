import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Shuffle } from 'lucide-react'
import { AchievementBadge } from '@/components/progression/AchievementBadge'
import { LevelEmblem } from '@/components/progression/LevelEmblem'
import { FRAMES } from '@/lib/frames'
import { whatsNew, type NewItem } from '@/lib/returning'
import { playerLevelFromXp } from '@/lib/scoring'
import { store, useSave } from '@/lib/store'

const SHOWN = 4

/** What was gained since the dashboard was last open. An ordinary section, gone on the next visit. */
export function WhatsNew() {
  // Fixed for this visit: marking it as seen below must not make it vanish while it is being read.
  const [items] = useState(() => {
    const s = store.get()
    return whatsNew(s, s.profile.seenAt, s.profile.seenFrames)
  })
  useEffect(() => {
    const t = window.setTimeout(() => store.markSeen(), 1500)
    return () => clearTimeout(t)
  }, [])
  if (!items.length) return null
  return (
    <section aria-labelledby="new-title">
      <h2 id="new-title" className="font-display text-2xl font-extrabold text-white mb-3">
        New since your last visit
      </h2>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.slice(0, SHOWN).map((it) => (
          <li key={`${it.kind}-${it.id}`}>
            <Link to={it.to} className="card card-hover p-3.5 flex items-center gap-3 h-full">
              <ItemIcon item={it} />
              <span className="min-w-0">
                <span className="block text-sm text-ink-200">{it.label}</span>
                <span className="block font-display font-bold text-white leading-tight">{it.title}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {items.length > SHOWN && (
        <Link to="/progress" className="btn-ghost text-sm mt-1 -ml-3">
          And {items.length - SHOWN} more <ArrowRight size={16} />
        </Link>
      )}
    </section>
  )
}

function ItemIcon({ item }: { item: NewItem }) {
  const save = useSave()
  if (item.kind === 'badge') return <AchievementBadge id={item.id} unlocked size={46} />
  if (item.kind === 'frame')
    return (
      <span aria-hidden="true">
        <LevelEmblem level={playerLevelFromXp(save.stats.totalXp).level} progress={1} size={46} frame={FRAMES.find((f) => f.id === item.id)} />
      </span>
    )
  return (
    <span className="size-11 rounded-xl bg-cyan-400 text-ink-900 flex items-center justify-center shrink-0" aria-hidden="true">
      {item.kind === 'location' ? <MapPin size={22} /> : <Shuffle size={20} />}
    </span>
  )
}
