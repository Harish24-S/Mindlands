import { Component, Suspense, lazy, type ErrorInfo, type ReactNode } from 'react'
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom'

// Static hosts without SPA rewrites can set VITE_ROUTER=hash at build time.
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter
import { AppShell } from '@/components/layout/AppShell'
import { DailyPage } from '@/pages/DailyPage'
import { HomePage } from '@/pages/HomePage'
import { LevelsPage } from '@/pages/LevelsPage'
import { LibraryPage } from '@/pages/LibraryPage'
import { PlayPage } from '@/pages/PlayPage'
import { ProgressPage } from '@/pages/ProgressPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { QuestPage } from '@/pages/QuestPage'
import { SettingsPage } from '@/pages/SettingsPage'

const WorldsOverviewPage = lazy(() => import('@/pages/WorldsPage').then((m) => ({ default: m.WorldsOverviewPage })))
const WorldPage = lazy(() => import('@/pages/WorldsPage').then((m) => ({ default: m.WorldPage })))
const AboutPage = lazy(() => import('@/pages/info/AboutPage').then((m) => ({ default: m.AboutPage })))
const GameGuidePage = lazy(() =>
  import('@/pages/info/GameGuidePage').then((m) => ({
    default: m.GameGuidePage,
  })),
)
const GuidesIndexPage = lazy(() =>
  import('@/pages/info/GuidesPage').then((m) => ({
    default: m.GuidesIndexPage,
  })),
)
const GuidePage = lazy(() => import('@/pages/info/GuidesPage').then((m) => ({ default: m.GuidePage })))
const HowToPlayPage = lazy(() =>
  import('@/pages/info/HowToPlayPage').then((m) => ({
    default: m.HowToPlayPage,
  })),
)
const FaqPage = lazy(() => import('@/pages/info/LegalPages').then((m) => ({ default: m.FaqPage })))
const PrivacyPage = lazy(() => import('@/pages/info/LegalPages').then((m) => ({ default: m.PrivacyPage })))
const TermsPage = lazy(() => import('@/pages/info/LegalPages').then((m) => ({ default: m.TermsPage })))
const ContactPage = lazy(() => import('@/pages/info/LegalPages').then((m) => ({ default: m.ContactPage })))
const NotFoundPage = lazy(() => import('@/pages/info/LegalPages').then((m) => ({ default: m.NotFoundPage })))

function PageFallback() {
  return (
    <div className="py-20 flex justify-center" aria-busy="true" aria-label="Loading">
      <div className="size-10 rounded-full border-2 border-white/10 border-t-cyan-400 animate-spin" />
    </div>
  )
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Mindlands crashed:', error, info.componentStack)
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-6">
          <div className="card p-8 max-w-md text-center">
            <h1 className="text-2xl font-bold text-white">Something went wrong</h1>
            <p className="text-ink-300 mt-2 text-sm">Your progress is safe in local storage. Reload to continue.</p>
            <pre className="text-left text-xs text-coral-300 bg-black/30 rounded-xl p-3 mt-4 overflow-auto max-h-32">{String(this.state.error.message)}</pre>
            <button type="button" className="btn-primary mt-5" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <Router>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<HomePage />} />
              <Route path="games" element={<LibraryPage />} />
              <Route path="games/:slug" element={<GameGuidePage />} />
              <Route path="worlds" element={<WorldsOverviewPage />} />
              <Route path="worlds/:gameId" element={<WorldPage />} />
              <Route path="play/:gameId" element={<LevelsPage />} />
              <Route path="play/:gameId/:levelId" element={<PlayPage />} />
              <Route path="daily" element={<DailyPage />} />
              <Route path="daily/:date" element={<DailyPage />} />
              <Route path="progress" element={<ProgressPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="quest" element={<QuestPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="how-to-play" element={<HowToPlayPage />} />
              <Route path="guides" element={<GuidesIndexPage />} />
              <Route path="guides/:slug" element={<GuidePage />} />
              <Route path="faq" element={<FaqPage />} />
              <Route path="privacy" element={<PrivacyPage />} />
              <Route path="terms" element={<TermsPage />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </Router>
    </ErrorBoundary>
  )
}
