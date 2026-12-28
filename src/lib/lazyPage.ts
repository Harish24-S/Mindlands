import { lazy, type ComponentType } from 'react'

const RELOADED = 'mindlands:reloaded'

/**
 * A page loaded on demand. After a new release the old page files are gone, so a tab left open would
 * fail on its next page: reload once to pick up the new version, and only report it if that didn't help.
 */
export function lazyPage(load: () => Promise<ComponentType>) {
  return lazy(async () => {
    try {
      const page = await load()
      forget()
      return { default: page }
    } catch (error) {
      if (navigator.onLine && remember()) {
        window.location.reload()
        return new Promise<never>(() => {})
      }
      throw error
    }
  })
}

/** False when this tab has already tried a reload, or can't remember trying. */
function remember(): boolean {
  try {
    if (sessionStorage.getItem(RELOADED)) return false
    sessionStorage.setItem(RELOADED, '1')
    return true
  } catch {
    return false
  }
}
function forget() {
  try {
    sessionStorage.removeItem(RELOADED)
  } catch {
    /* nothing to forget */
  }
}

/** Run once the page has loaded and the browser has time to spare. (Safari has no requestIdleCallback.) */
export function whenIdle(run: () => void) {
  const later = () => ('requestIdleCallback' in window ? window.requestIdleCallback(run, { timeout: 4000 }) : setTimeout(run, 1500))
  if (document.readyState === 'complete') later()
  else window.addEventListener('load', later, { once: true })
}
