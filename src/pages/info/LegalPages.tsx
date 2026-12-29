import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { AsideCard, InfoLayout } from '@/components/layout/InfoLayout'
import { usePageMeta } from '@/hooks/usePageMeta'
import { CONTACT_EMAIL, SITE_URL } from '@/lib/site'

const UPDATED = '27 December 2026'

export function FaqPage() {
  usePageMeta({
    title: 'FAQ',
    description: 'Answers to common questions about Mindlands: accounts, saving progress, syncing, daily challenges, difficulty, accessibility and ads.',
    path: '/faq',
  })
  const items: { q: string; a: React.ReactNode }[] = [
    {
      q: 'Is Mindlands really free?',
      a: 'Yes. All four games, all 48 levels, Endless mode and the daily challenge are free. There is no premium tier. If advertising is enabled in future it will appear only on informational pages and post-game screens, never inside gameplay.',
    },
    { q: 'Do I need an account?', a: 'No. There is no sign-up and no login. Progress is saved automatically in your browser.' },
    {
      q: 'Will my progress sync between my phone and laptop?',
      a: (
        <>
          Not automatically — there is no server. Use <Link to="/settings">Export JSON</Link> on one device and Import on the other to move your progress by
          hand.
        </>
      ),
    },
    {
      q: 'I cleared my browser data and my progress vanished. Can you restore it?',
      a: 'Unfortunately not; we never had a copy. Exporting a backup occasionally is the only safeguard.',
    },
    {
      q: 'Is the daily challenge the same for everyone?',
      a: 'Yes. The challenge is generated from the date, so every player on the same calendar date sees the same game, level and puzzle. Scores are stored locally — there is no global leaderboard, and we don’t pretend there is.',
    },
    {
      q: 'Why did my streak reset?',
      a: 'Streaks count consecutive calendar days with at least one completed level. Missing a full day resets the count to zero — and that is fine. The site leads with your total days played, which never goes down. Your best run, levels, stars and achievements all stay exactly as they were. Several achievements (Five-Day Explorer, Regular) count distinct days, not consecutive ones, precisely so a rest day never costs you anything.',
    },
    {
      q: 'Does Mindlands send notifications or reminders?',
      a: 'No. There are no push notifications, emails, countdown timers outside gameplay, or "last chance" messages. The Daily Challenge and Weekly Challenge are optional; skipping them has no penalty. We would rather you play a few focused minutes when it suits you than feel nagged.',
    },
    {
      q: 'What is a challenge code?',
      a: 'Every level result shows a short code such as FF7-K3Q9Z. It encodes the game, level and puzzle seed, so a friend who enters it on the Daily page gets the identical puzzle. Scores are compared between you directly — there is no server or leaderboard involved.',
    },
    {
      q: 'Levels feel too hard / too easy.',
      a: 'Difficulty rises by configuration: bigger grids, less time, longer sequences, more rules. If a level feels too hard, replay the previous tier for three stars first — the strategies carry over. If everything feels easy, Endless mode escalates without a ceiling.',
    },
    {
      q: 'Does Mindlands improve my IQ or memory?',
      a: (
        <>
          We don’t claim that. Practice will make you better at these specific tasks and you can see it in your stats. Transfer to everyday cognition is
          scientifically contested, so we describe each game by the task it contains and leave it there. See <Link to="/about">About</Link>.
        </>
      ),
    },
    {
      q: 'Is it accessible?',
      a: 'We aim for it: full keyboard support in every game, visible focus rings, no game state communicated by colour alone, respect for reduced-motion preferences, and touch targets sized for thumbs. If something falls short, please tell us.',
    },
    {
      q: 'Which browsers are supported?',
      a: 'Current versions of Chrome, Edge, Firefox and Safari on desktop and mobile. Sound uses the Web Audio API and is off by default.',
    },
  ]
  return (
    <InfoLayout
      eyebrow="Help"
      title="Frequently asked questions"
      crumbs={[{ to: '/faq', label: 'FAQ' }]}
      aside={
        <AsideCard title="Still stuck?">
          <Link to="/contact" className="btn-secondary w-full">
            Contact us
          </Link>
        </AsideCard>
      }
    >
      <div className="not-prose grid gap-3">
        {items.map((it) => (
          <details key={it.q} className="card p-5 group">
            <summary className="font-display font-semibold text-white cursor-pointer list-none flex items-center justify-between gap-3 min-h-11">
              {it.q}
              <span className="text-ink-400 group-open:rotate-45 transition-transform text-xl leading-none">+</span>
            </summary>
            <div className="prose-bd text-sm mt-3">{it.a}</div>
          </details>
        ))}
      </div>
    </InfoLayout>
  )
}

export function PrivacyPage() {
  usePageMeta({
    title: 'Privacy Policy',
    description: 'How Mindlands handles data: local-only progress storage, no accounts, no analytics by default, and how advertising would work if enabled.',
    path: '/privacy',
  })
  return (
    <InfoLayout eyebrow={`Last updated ${UPDATED}`} title="Privacy policy" crumbs={[{ to: '/privacy', label: 'Privacy' }]}>
      <p>
        This policy explains what information Mindlands ("we", "us") handles when you use {SITE_URL}. The short version: the app runs in your browser, your game
        progress stays on your device, and we do not operate accounts or a backend.
      </p>
      <h2>1. Data stored on your device</h2>
      <p>
        Mindlands saves your progress — XP, levels, stars, achievements, game history, daily-challenge results and preferences — in your browser's local storage
        under the key <code>braindash:save</code>. This data never leaves your device unless you export it yourself. You can view, export, import or delete it
        at any time from the <Link to="/settings">settings page</Link>, or by clearing site data in your browser.
      </p>
      <h2>2. Data we collect on a server</h2>
      <p>
        None. There is no login, no account, no database and no server-side logging operated by us. Our static hosting provider may keep standard, short-lived
        web server logs (such as IP address, user agent and requested URL) for security and operational purposes, under their own privacy terms.
      </p>
      <h2>3. Cookies and analytics</h2>
      <p>
        Mindlands does not set cookies and does not include analytics scripts by default. If we add privacy-respecting, aggregate analytics in future, this
        policy will be updated first.
      </p>
      <h2>4. Advertising</h2>
      <p>
        Mindlands is built to support Google AdSense, but advertising is <strong>disabled</strong> unless and until the site is approved and we switch it on. If
        advertising is enabled, Google and its partners may use cookies or similar technologies to serve ads based on your visits to this and other websites, as
        described in Google's advertising policies. You can opt out of personalised advertising via Google's Ads Settings, and this page will describe the
        active configuration. Ads will never be placed inside active gameplay.
      </p>
      <h2>5. Third-party resources</h2>
      <p>Fonts, scripts and images all come from Mindlands itself. No third-party resources are loaded while advertising is disabled.</p>
      <h2>6. Children</h2>
      <p>
        Mindlands does not knowingly collect personal information from anyone, including children. Because no data is collected or stored by us, there is
        nothing to request, correct or delete on our side.
      </p>
      <h2>7. Sharing features</h2>
      <p>The "Share" buttons use your device's native share sheet or copy text to your clipboard. Nothing is posted anywhere unless you choose to send it.</p>
      <h2>8. Changes</h2>
      <p>
        If this policy changes, the "last updated" date above will change with it. Material changes (for example enabling advertising or analytics) will be
        noted here before they take effect.
      </p>
      <h2>9. Contact</h2>
      <p>
        Questions about privacy: <ContactLine />
      </p>
      {import.meta.env.DEV && (
        <p className="text-xs text-ink-400">
          Placeholder notice: replace the contact address and hosting details with your own before launch. This text is a starting point and is not legal
          advice.
        </p>
      )}
    </InfoLayout>
  )
}

export function TermsPage() {
  usePageMeta({
    title: 'Terms of Use',
    description: 'The terms under which you may use Mindlands, a free browser-based brain-training arcade.',
    path: '/terms',
  })
  return (
    <InfoLayout eyebrow={`Last updated ${UPDATED}`} title="Terms of use" crumbs={[{ to: '/terms', label: 'Terms' }]}>
      <p>By using Mindlands at {SITE_URL} you agree to these terms. If you do not agree, please do not use the site.</p>
      <h2>1. The service</h2>
      <p>
        Mindlands is a free collection of browser games provided for entertainment and personal practice. We may change, suspend or discontinue any part of it
        at any time without notice.
      </p>
      <h2>2. No medical or professional claims</h2>
      <p>
        Mindlands is not a medical device, diagnostic tool or therapy. Nothing on the site constitutes medical, psychological or educational advice. Scores and
        statistics describe performance in these games only. If you have concerns about your attention, memory or cognition, consult a qualified professional.
      </p>
      <h2>3. Your data</h2>
      <p>
        Progress is stored on your device as described in the <Link to="/privacy">privacy policy</Link>. We are not responsible for loss of locally stored data
        caused by clearing browser storage, device failure, browser updates or any other cause. You are responsible for any backups you want to keep.
      </p>
      <h2>4. Acceptable use</h2>
      <p>
        You may not attempt to interfere with the site's operation, scrape or republish its content at scale, or use it in a way that breaks applicable law. You
        are welcome to share links and score cards.
      </p>
      <h2>5. Intellectual property</h2>
      <p>
        The Mindlands name, logo, game designs, text and code are owned by the site operator unless stated otherwise. You may use the site for personal,
        non-commercial purposes.
      </p>
      <h2>6. Advertising</h2>
      <p>
        If advertising is enabled, third-party advertisements may appear on informational pages and post-game screens. Advertisers are responsible for their own
        content; a link from an advertisement is not an endorsement by us.
      </p>
      <h2>7. Disclaimer of warranties</h2>
      <p>
        The service is provided "as is" and "as available" without warranties of any kind, express or implied, including fitness for a particular purpose and
        non-infringement.
      </p>
      <h2>8. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, we are not liable for any indirect, incidental or consequential damages arising from your use of, or inability
        to use, the service.
      </p>
      <h2>9. Changes to these terms</h2>
      <p>We may update these terms; the date above will change when we do. Continued use after changes constitutes acceptance.</p>
      <h2>10. Contact</h2>
      <p>
        <ContactLine />
      </p>
      {import.meta.env.DEV && (
        <p className="text-xs text-ink-400">
          Placeholder notice: adapt the operator name, governing law and contact details to your situation before launch. This text is not legal advice.
        </p>
      )}
    </InfoLayout>
  )
}

function ContactLine() {
  return CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : <>see the contact page.</>
}

export function ContactPage() {
  usePageMeta({
    title: 'Contact',
    description: 'How to reach the Mindlands team with feedback, bug reports, accessibility issues or partnership questions.',
    path: '/contact',
  })
  return (
    <InfoLayout
      eyebrow="Get in touch"
      title="Contact"
      intro="Bug reports, accessibility issues, ideas for new games, or just a high score you're proud of — we read everything."
      crumbs={[{ to: '/contact', label: 'Contact' }]}
    >
      <div className="not-prose card p-6 flex items-center gap-4">
        <span className="size-12 rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-500 text-white flex items-center justify-center shrink-0">
          <Mail size={22} />
        </span>
        <div>
          <div className="label">Email</div>
          {CONTACT_EMAIL ? (
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-display font-bold text-white text-lg hover:text-cyan-300">
              {CONTACT_EMAIL}
            </a>
          ) : (
            <div className="text-ink-100">We haven’t published an address yet. Please check back soon.</div>
          )}
        </div>
      </div>
      <h2>What helps us help you</h2>
      <ul>
        <li>
          <strong>Bugs:</strong> which game, level and (if you have it) the challenge code from the results screen — it reproduces the exact puzzle. Add your
          browser and device and what you expected to happen.
        </li>
        <li>
          <strong>Accessibility:</strong> the assistive technology you use (screen reader, switch access, keyboard only, magnification) and the screen where the
          experience broke down. We treat these as bugs, not feature requests.
        </li>
        <li>
          <strong>Balance:</strong> if a level feels unfair rather than hard, tell us the level and your accuracy from the results screen. Every level is tuned
          against a simulated competent player; your numbers tell us where the simulation and real people disagree.
        </li>
        <li>
          <strong>Data questions:</strong> we hold none. Progress lives in your browser's local storage, and the Settings page can export it as a JSON file you
          control. We're happy to explain exactly what that file contains.
        </li>
      </ul>
      <h2>What to expect</h2>
      <p>
        Mindlands is a small independent project. We read every message, but we can't promise a response time. Bug reports with a challenge code usually get
        fixed fastest because we can replay them immediately. We don't send marketing email and won't add you to any list.
      </p>
      <h2>Before you write</h2>
      <p>
        Lost progress after clearing browser data cannot be recovered by us, because we never had a copy — see <Link to="/faq">the FAQ</Link> for how exports
        work. Questions about how a mechanic works are usually answered in <Link to="/how-to-play">How to Play</Link> or the <Link to="/guides">guides</Link>.
      </p>
    </InfoLayout>
  )
}

export function NotFoundPage() {
  usePageMeta({ title: 'Page not found', noIndex: true })
  return (
    <div className="max-w-lg mx-auto card p-10 text-center" role="alert">
      <div className="font-display text-7xl font-extrabold text-gradient" aria-hidden="true">
        404
      </div>
      <h1 className="text-2xl font-bold text-white mt-3">Page not found</h1>
      <p className="text-ink-300 mt-2">
        That address doesn't exist (or wandered off among the distractors). Try the dashboard, the worlds map or the game library.
      </p>
      <div className="flex gap-3 justify-center mt-6">
        <Link to="/" className="btn-primary">
          Dashboard
        </Link>
        <Link to="/games" className="btn-secondary">
          Games
        </Link>
      </div>
    </div>
  )
}
