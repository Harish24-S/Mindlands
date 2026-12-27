import { useEffect, useState } from 'react'
import { usePreferences } from '@/lib/store'

/** True when the OS prefers reduced motion OR the player turned it on in settings. */
export function useReducedMotion(): boolean {
  const prefs = usePreferences()
  const [system, setSystem] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false))
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (e: MediaQueryListEvent) => setSystem(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return system || prefs.reduceMotion
}
