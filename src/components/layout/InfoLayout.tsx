import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { AdSlot } from '@/components/ads/AdSlot'
import { ADS } from '@/lib/site'
import { cn } from '@/lib/cn'

interface Props {
  eyebrow?: string
  title: string
  intro?: string
  children: ReactNode
  crumbs?: { to: string; label: string }[]
  aside?: ReactNode
  className?: string
}

/** Shared frame for informational pages: good reading width, breadcrumbs, optional ads top & bottom (never near gameplay). */
export function InfoLayout({ eyebrow, title, intro, children, crumbs, aside, className }: Props) {
  return (
    <div className={cn('grid lg:grid-cols-[minmax(0,1fr)_280px] gap-8', className)}>
      <article className="min-w-0">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="text-xs text-ink-400 flex items-center gap-1 mb-4 phone:mb-1 flex-wrap min-h-6">
            <Link to="/" className="hover:text-white inline-flex items-center min-h-8 phone:min-h-11 phone:min-w-11 phone:text-sm">
              Home
            </Link>
            {crumbs.map((c) => (
              <span key={c.to} className="flex items-center gap-1">
                <ChevronRight size={12} />
                <Link to={c.to} className="hover:text-white inline-flex items-center min-h-8 phone:min-h-11 phone:min-w-11 phone:text-sm">
                  {c.label}
                </Link>
              </span>
            ))}
          </nav>
        )}
        <header className="mb-6">
          {eyebrow && <div className="label">{eyebrow}</div>}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white mt-1 leading-tight">{title}</h1>
          {intro && <p className="text-ink-200 text-lg mt-3 max-w-2xl">{intro}</p>}
        </header>
        <AdSlot slot={ADS.slots.infoTop} className="mb-6" minHeight={90} format="horizontal" />
        <div className="prose-bd max-w-none">{children}</div>
        <AdSlot slot={ADS.slots.infoBottom} className="mt-10" minHeight={250} format="rectangle" />
      </article>
      {aside && <aside className="lg:sticky lg:top-24 self-start grid gap-4">{aside}</aside>}
    </div>
  )
}

export function AsideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="label mb-2">{title}</div>
      {children}
    </div>
  )
}
