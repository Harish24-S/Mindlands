import { useEffect, useRef } from 'react'
import { ADS } from '@/lib/site'
import { cn } from '@/lib/cn'

interface Props {
  /** Ad unit slot ID from AdSense (data-ad-slot). */
  slot: string
  className?: string
  /** Reserved height to avoid layout shift once ads are live. */
  minHeight?: number
  format?: 'auto' | 'horizontal' | 'rectangle'
  /** Show a small "Advertisement" caption above the unit (recommended near any interactive UI). */
  labelled?: boolean
}

let scriptLoaded = false

function loadAdSenseScript(publisherId: string) {
  if (scriptLoaded || typeof document === 'undefined') return
  scriptLoaded = true
  const s = document.createElement('script')
  s.async = true
  s.crossOrigin = 'anonymous'
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publisherId)}`
  document.head.appendChild(s)
}

/**
 * Reusable AdSense slot.
 *
 * - Renders NOTHING unless VITE_ADS_ENABLED=true and both a publisher ID and slot ID are set.
 * - Never renders a fake/placeholder ad.
 * - When enabled, reserves a fixed min-height so content doesn't jump.
 * - Never place inside active gameplay — use on informational pages and post-game screens only.
 */
export function AdSlot({ slot, className, minHeight = 100, format = 'auto', labelled = false }: Props) {
  const ref = useRef<HTMLModElement>(null)
  const enabled = ADS.enabled && Boolean(ADS.publisherId) && Boolean(slot)

  useEffect(() => {
    if (!enabled) return
    loadAdSenseScript(ADS.publisherId)
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] }
      w.adsbygoogle = w.adsbygoogle || []
      w.adsbygoogle.push({})
    } catch {
      /* AdSense not available (blocked) — fail silently */
    }
  }, [enabled, slot])

  if (!enabled) return null

  return (
    <div className={cn('w-full overflow-hidden', className)} style={{ minHeight }} aria-label="Advertisement">
      {labelled && <div className="text-[10px] uppercase tracking-wider text-ink-500 text-center mb-1">Advertisement</div>}
      <ins
        ref={ref}
        className="adsbygoogle block"
        style={{ display: 'block', minHeight }}
        data-ad-client={ADS.publisherId}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  )
}
