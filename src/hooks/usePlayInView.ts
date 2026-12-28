import { useEffect, useRef } from 'react'

/**
 * Plays a decorative scene once, when it first scrolls into view, by setting `data-play` on it.
 * Hover and keyboard focus replay it through CSS. No React state, so nothing re-renders.
 */
export function usePlayInView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let done = 0
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        el.setAttribute('data-play', '')
        done = window.setTimeout(() => el.removeAttribute('data-play'), 4200)
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      clearTimeout(done)
    }
  }, [])
  return ref
}
