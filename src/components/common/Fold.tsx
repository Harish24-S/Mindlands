import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { PHONE, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'

interface Props {
  /** Also the address of the section: a link to `#id` opens it and scrolls there. */
  id: string
  title: string
  /** The one fact worth seeing while the section is closed. */
  summary?: ReactNode
  /** Shown under the title when open. */
  intro?: ReactNode
  startOpen?: boolean
  className?: string
  children: ReactNode
}

/** A page section. On a phone it folds down to its title and key fact; on larger screens it is always open. */
export function Fold({ id, title, summary, intro, startOpen = false, className, children }: Props) {
  const phone = useMediaQuery(PHONE)
  const { hash } = useLocation()
  const linked = hash === `#${id}`
  const [open, setOpen] = useState(startOpen || linked)
  const [seenHash, setSeenHash] = useState(hash)
  if (hash !== seenHash) {
    setSeenHash(hash)
    if (linked) setOpen(true)
  }
  const shown = !phone || open
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('card scroll-mt-20 phone:rounded-2xl', className)}>
      <h2 id={`${id}-title`} className="font-display text-xl phone:text-lg font-bold text-white">
        {phone ? (
          <button
            type="button"
            className="w-full min-h-14 px-4 py-2 flex items-center gap-3 text-left rounded-2xl"
            aria-expanded={open}
            aria-controls={`${id}-body`}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="flex-1 min-w-0">{title}</span>
            {summary && <span className="text-sm font-sans font-medium tracking-normal text-ink-200 text-right">{summary}</span>}
            <ChevronDown size={20} className={cn('shrink-0 text-ink-200 transition-transform', open && 'rotate-180')} aria-hidden="true" />
          </button>
        ) : (
          <span className="flex items-baseline justify-between gap-4 px-6 pt-6">
            {title}
            {summary && <span className="text-sm font-sans font-medium tracking-normal text-ink-200">{summary}</span>}
          </span>
        )}
      </h2>
      {shown && (
        <div id={`${id}-body`} className="px-6 pb-6 pt-4 phone:px-4 phone:pb-4 phone:pt-1">
          {intro && <p className="text-sm text-ink-200 mb-4 max-w-2xl">{intro}</p>}
          {children}
        </div>
      )}
    </section>
  )
}
