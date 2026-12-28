import { useCallback, useSyncExternalStore } from 'react'

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

/** Phones in either direction. Same condition as the `phone:` variant in index.css. */
export const PHONE = '(max-width: 639.98px), (max-height: 560px)'
/** A phone on its side, where the game sits beside its instructions. Same condition as in index.css. */
export const SIDEWAYS = '(max-height: 560px) and (min-width: 540px)'
