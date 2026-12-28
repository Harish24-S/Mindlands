import { Component, type ErrorInfo, type ReactNode } from 'react'
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom'

// Static hosts without SPA rewrites can set VITE_ROUTER=hash at build time.
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter
import { AppShell } from '@/components/layout/AppShell'
import { HomePage } from '@/pages/HomePage'
import { lazyPage, whenIdle } from '@/lib/lazyPage'

const play = () => import('@/pages/PlayPage').then((m) => m.PlayPage)
const levels = () => import('@/pages/LevelsPage').then((m) => m.LevelsPage)
const quest = () => import('@/pages/QuestPage').then((m) => m.QuestPage)
const PlayPage = lazyPage(play)
const LevelsPage = lazyPage(levels)
const QuestPage = lazyPage(quest)
const DailyPage = lazyPage(() => import('@/pages/DailyPage').then((m) => m.DailyPage))
const LibraryPage = lazyPage(() => import('@/pages/LibraryPage').then((m) => m.LibraryPage))
const ProgressPage = lazyPage(() => import('@/pages/ProgressPage').then((m) => m.ProgressPage))
const ProfilePage = lazyPage(() => import('@/pages/ProfilePage').then((m) => m.ProfilePage))
const SettingsPage = lazyPage(() => import('@/pages/SettingsPage').then((m) => m.SettingsPage))
const WorldsOverviewPage = lazyPage(() => import('@/pages/WorldsPage').then((m) => m.WorldsOverviewPage))
const WorldPage = lazyPage(() => import('@/pages/WorldsPage').then((m) => m.WorldPage))
const AboutPage = lazyPage(() => import('@/pages/info/AboutPage').then((m) => m.AboutPage))
const GameGuidePage = lazyPage(() => import('@/pages/info/GameGuidePage').then((m) => m.GameGuidePage))
const GuidesIndexPage = lazyPage(() => import('@/pages/info/GuidesPage').then((m) => m.GuidesIndexPage))
const GuidePage = lazyPage(() => import('@/pages/info/GuidesPage').then((m) => m.GuidePage))
const HowToPlayPage = lazyPage(() => import('@/pages/info/HowToPlayPage').then((m) => m.HowToPlayPage))
const FaqPage = lazyPage(() => import('@/pages/info/LegalPages').then((m) => m.FaqPage))
const PrivacyPage = lazyPage(() => import('@/pages/info/LegalPages').then((m) => m.PrivacyPage))
const TermsPage = lazyPage(() => import('@/pages/info/LegalPages').then((m) => m.TermsPage))
const ContactPage = lazyPage(() => import('@/pages/info/LegalPages').then((m) => m.ContactPage))
const NotFoundPage = lazyPage(() => import('@/pages/info/LegalPages').then((m) => m.NotFoundPage))

// The game is one tap away from every page, so have it ready once the first page has settled.
whenIdle(() => {
  for (const load of [play, levels, quest]) load().catch(() => {})
})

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
      </Router>
    </ErrorBoundary>
  )
}
