import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, Globe2, Home, Map as MapIcon, Menu, Settings, UserRound, Volume2, VolumeX, X } from 'lucide-react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { cn } from '@/lib/cn'
import { clearRewards } from '@/lib/audio'
import { effectiveStreak } from '@/lib/progression'
import { playerLevelFromXp } from '@/lib/scoring'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { setPersistFailureHandler, store, storageInfo, useSave } from '@/lib/store'
import { ToastHost, toast } from '@/components/progression/Toasts'
import { Logo } from './Logo'

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/quest', label: 'Quest', icon: MapIcon },
  { to: '/worlds', label: 'Worlds', icon: Globe2 },
  { to: '/daily', label: 'Daily', icon: CalendarDays, desktopOnly: true },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

const FOOTER_LINKS = [
  { to: '/games', label: 'All games' },
  { to: '/about', label: 'About' },
  { to: '/how-to-play', label: 'How to Play' },
  { to: '/progress', label: 'Progress & achievements' },
  { to: '/guides', label: 'Guides' },
  { to: '/faq', label: 'FAQ' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/contact', label: 'Contact' },
]

function PageFallback() {
  return (
    <div className="py-20 flex justify-center" aria-busy="true" aria-label="Loading">
      <div className="size-10 rounded-full border-2 border-white/10 border-t-cyan-400 animate-spin" />
    </div>
  )
}

export function AppShell() {
  const location = useLocation()
  const save = useSave()
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const inGame = /^\/play\//.test(location.pathname)
  const inSession = /^\/play\/[^/]+\/[^/]+/.test(location.pathname)
  const lvl = playerLevelFromXp(save.stats.totalXp)
  const streak = effectiveStreak(save)

  // New page: start at the top and move keyboard focus into it. The link that was clicked is usually
  // gone by now, which would leave focus on <body>. Pages that place focus themselves (a game) keep it.
  const firstPath = useRef(location.pathname)
  useEffect(() => {
    setOpen(false)
    clearRewards()
    if (firstPath.current === location.pathname) return
    firstPath.current = ''
    const main = document.getElementById('main')
    if (main && main !== document.activeElement && main.contains(document.activeElement)) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    const heading = main?.querySelector<HTMLElement>('h1') ?? main
    if (heading && !heading.hasAttribute('tabindex')) heading.tabIndex = -1
    heading?.focus({ preventScroll: true })
  }, [location.pathname])

  // Links to a section of a page (#badges, #frames). Runs after the page has placed itself at the top.
  useEffect(() => {
    if (!location.hash) return
    let tries = 0
    // The page itself may still be loading, so keep looking for up to three seconds.
    const t = window.setInterval(() => {
      const target = document.getElementById(location.hash.slice(1))
      target?.scrollIntoView({ block: 'start', behavior: 'instant' })
      if (target || ++tries > 30) clearInterval(t)
    }, 100)
    return () => clearInterval(t)
  }, [location.pathname, location.hash])

  // The nav marker slides to the current section. Measured after layout, written straight to the element.
  const navRef = useRef<HTMLElement>(null)
  const markerRef = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const place = () => {
      const marker = markerRef.current
      const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
      if (!marker) return
      marker.style.opacity = active?.offsetWidth ? '1' : '0'
      if (active?.offsetWidth) {
        marker.style.width = `${active.offsetWidth}px`
        marker.style.transform = `translateX(${active.offsetLeft}px)`
      }
    }
    place()
    window.addEventListener('resize', place)
    void document.fonts?.ready.then(place)
    return () => window.removeEventListener('resize', place)
  }, [location.pathname])

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', save.preferences.reduceMotion)
  }, [save.preferences.reduceMotion])

  // One honest notice if the previous save could not be read (details + raw copy on the Settings page).
  useEffect(() => {
    setPersistFailureHandler(() =>
      toast.push({ kind: 'info', title: 'Progress not saved', body: 'Browser storage is full or blocked. Export a backup from Settings.' }),
    )
    if (storageInfo.recovered)
      toast.push({ kind: 'info', title: 'Saved progress could not be read', body: 'We started fresh. The unreadable copy is kept — see Settings → Your data.' })
    else if (!storageInfo.available) toast.push({ kind: 'info', title: 'Progress won’t be saved', body: 'Local storage is unavailable in this browser mode.' })
  }, [])

  const toggleSound = () => {
    store.setPreferences({ sound: !save.preferences.sound })
  }

  return (
    <div className={cn('min-h-dvh flex flex-col', inGame && 'in-game', inSession && 'in-session')}>
      {/* Ambient orbs — static stage lighting behind every screen (animating full-viewport glows costs real frame time on low-end devices) */}
      {!reduce && (
        <>
          <div className="orb size-[720px] -top-72 -left-64" style={{ ['--orb-color' as string]: 'rgb(124 58 237 / 0.30)' }} aria-hidden="true" />
          <div className="orb size-[640px] top-1/4 -right-72" style={{ ['--orb-color' as string]: 'rgb(34 211 238 / 0.22)' }} aria-hidden="true" />
          <div className="orb size-[520px] -bottom-56 left-1/4" style={{ ['--orb-color' as string]: 'rgb(244 63 94 / 0.16)' }} aria-hidden="true" />
        </>
      )}
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] btn-primary">
        Skip to content
      </a>
      <header
        data-site-header
        className="sticky top-0 z-40 pt-[var(--safe-t)] bg-ink-900/70 backdrop-blur-xl phone:bg-ink-900 phone:backdrop-blur-none border-b border-white/[0.06] [@media(max-height:560px)]:static"
      >
        <div className="hairline-gradient h-px w-full absolute bottom-0 left-0 opacity-70" aria-hidden="true" />
        <div className="mx-auto max-w-6xl pl-[max(1rem,var(--safe-l))] pr-[max(1rem,var(--safe-r))] sm:px-6 h-16 phone:h-14 flex items-center gap-4">
          <Link
            to="/"
            className="shrink-0 inline-flex items-center min-h-11 rounded-xl transition-transform hover:scale-[1.03] active:scale-[0.98] [&_svg]:transition-[filter] hover:[&_svg]:drop-shadow-[0_0_16px_rgba(34,211,238,.7)]"
            aria-label="Mindlands home"
          >
            <Logo />
          </Link>
          <nav ref={navRef} className="relative hidden lg:flex items-center gap-1 ml-4" aria-label="Primary">
            <span ref={markerRef} className="nav-marker" style={{ opacity: 0 }} aria-hidden="true" />
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cn(
                    'nav-link relative px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2',
                    isActive ? 'text-white' : 'text-ink-200 hover:text-white',
                  )
                }
              >
                <n.icon size={16} /> {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {!inGame && save.stats.totalPlays > 0 && (
              <div className="hidden sm:flex items-center gap-2 mr-1">
                <span className="chip border-violet-400/30 bg-violet-500/10 text-violet-300" title="Player level">
                  Lv {lvl.level}
                </span>
                {streak > 1 && (
                  <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-300" title="Days in a row">
                    🔥 {streak}
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              className="btn-icon"
              data-sound="none"
              onClick={toggleSound}
              aria-pressed={save.preferences.sound}
              aria-label={save.preferences.sound ? 'Mute sound' : 'Unmute sound'}
            >
              {save.preferences.sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
            <NavLink
              to="/settings"
              className={({ isActive }) => cn('btn-icon hidden lg:inline-flex', isActive && 'bg-white/[0.08] text-white')}
              aria-label="Settings"
            >
              <Settings size={20} />
            </NavLink>
            <button
              type="button"
              className="btn-icon lg:hidden"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label="Menu"
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
        <nav
          id="mobile-nav"
          className={cn(
            'lg:hidden overflow-hidden border-t border-white/[0.06] transition-[max-height,opacity] duration-300 ease-[var(--ease-out-expo)]',
            open ? 'max-h-[420px] opacity-100' : 'max-h-0 opacity-0 border-t-0',
          )}
          aria-label="Mobile"
          aria-hidden={!open}
        >
          <div className="px-4 py-3 grid gap-1">
            {[...NAV, { to: '/settings', label: 'Settings', icon: Settings, end: false }].map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                tabIndex={open ? 0 : -1}
                className={({ isActive }) =>
                  cn('px-3.5 py-3 rounded-xl font-semibold flex items-center gap-3', isActive ? 'bg-white/[0.08] text-white' : 'text-ink-200')
                }
              >
                <n.icon size={18} /> {n.label}
              </NavLink>
            ))}
            {save.stats.totalPlays > 0 && (
              <div className="flex gap-2 px-2 pt-2">
                <span className="chip border-violet-400/30 bg-violet-500/10 text-violet-300">Lv {lvl.level}</span>
                {streak > 1 && <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-300">🔥 {streak} days in a row</span>}
              </div>
            )}
          </div>
        </nav>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={cn(
          'flex-1 mx-auto w-full max-w-6xl pl-[max(1rem,var(--safe-l))] pr-[max(1rem,var(--safe-r))] sm:px-6 outline-none',
          inSession ? 'py-3 sm:py-5' : 'py-4 sm:py-10',
        )}
      >
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<PageFallback />}>
            <div key={location.pathname} className={cn(!reduce && 'animate-rise')}>
              <Outlet />
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>

      {!inGame && (
        <footer className="border-t border-white/[0.06] mt-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 phone:py-6 grid gap-8 phone:gap-4 md:grid-cols-[1.2fr_1fr_1fr]">
            <div className="phone:hidden">
              <Logo />
              <p className="text-sm text-ink-300 mt-3 max-w-sm">
                Train your focus. Challenge your mind. Beat your best. Free, browser-based brain games with no sign-up. Progress is stored locally on this
                device.
              </p>
            </div>
            <div className="phone:hidden">
              <div className="label mb-3 phone:mb-1">Games</div>
              <ul className="space-y-1 phone:space-y-0 phone:grid phone:grid-cols-2 text-sm">
                {[
                  ['/games/focus-finder', 'Focus Finder'],
                  ['/games/memory-matrix', 'Memory Matrix'],
                  ['/games/pattern-pulse', 'Pattern Pulse'],
                  ['/games/switch-sprint', 'Switch Sprint'],
                ].map(([to, label]) => (
                  <li key={to}>
                    <Link to={to} className="inline-flex items-center min-h-8 phone:min-h-11 text-ink-200 hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="label mb-3 phone:mb-1">Mindlands</div>
              <ul className="space-y-1 phone:space-y-0 phone:grid phone:grid-cols-2 text-sm">
                {FOOTER_LINKS.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="inline-flex items-center min-h-8 phone:min-h-11 text-ink-200 hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 pb-8 text-xs text-ink-400">
            © {new Date().getFullYear()} Mindlands. Games practise specific skills; we make no medical or IQ claims.
          </div>
        </footer>
      )}

      {/* Mobile bottom nav */}
      {!inGame && (
        <nav
          className="lg:hidden sticky bottom-0 z-40 bg-ink-900/85 backdrop-blur-xl phone:bg-ink-900 phone:backdrop-blur-none border-t border-white/[0.08] pb-[var(--safe-b)]"
          aria-label="Bottom"
        >
          <div className="grid grid-cols-4">
            {NAV.filter((n) => !('desktopOnly' in n && n.desktopOnly)).map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-1 min-h-14 [@media(max-height:560px)]:flex-row [@media(max-height:560px)]:min-h-11 text-xs font-semibold active:bg-white/[0.06]',
                    isActive ? 'text-cyan-300' : 'text-ink-300',
                  )
                }
              >
                <n.icon size={20} /> {n.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
      <ToastHost />
    </div>
  )
}
