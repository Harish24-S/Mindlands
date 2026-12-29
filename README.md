# Mindlands — Gamified Brain-Training Arcade

> Your Personal Brain Arcade — every day is a new challenge, every session adapts to you.

A free, browser-only brain-training arcade: four games × 12 configurable levels (48 total) plus Endless mode, a deterministic Daily Challenge, XP / stars / achievements / streaks, and full local persistence. No backend, no login, no paid services.

**Stack:** React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Motion · Lucide · Vitest. Deployable as a static site.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (logic, generators, progression, storage)
npm run build      # type-check + production build → dist/
npm run preview    # serve dist/ locally
```

Copy `.env.example` to `.env` and set `VITE_SITE_URL` (used for canonical URLs and share links).

## Deploying to Cloudflare Pages

1. Push this repository to GitHub/GitLab.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Build settings:
   - Framework preset: **Vite** (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Node version: 20+ (set `NODE_VERSION=22` in environment variables if needed)
4. Environment variables (Production):
   - `VITE_SITE_URL=https://your-domain.com`
   - `VITE_CONTACT_EMAIL=you@your-domain.com`
   - `VITE_ADS_ENABLED=false` (flip to `true` only after AdSense approval)
5. Deploy. Cloudflare creates the project as a Worker with static assets; `wrangler.jsonc` (committed) sets `not_found_handling: single-page-application`, which makes client-side routes work on refresh and deep links. `public/_headers` still applies.
6. Add your custom domain under **Custom domains**.

After deploying, replace `https://mindlands.example.com` in `public/robots.txt` and `public/sitemap.xml` with your real domain.

> Hosting somewhere without SPA rewrites? Build with `VITE_ROUTER=hash npm run build` to use hash-based URLs instead.

## Enabling AdSense (after approval)

Ads are fully wired but **disabled by default** — no script is loaded and nothing renders until all of these are set:

```
VITE_ADS_ENABLED=true
VITE_ADSENSE_PUBLISHER_ID=ca-pub-XXXXXXXXXXXXXXXX
VITE_ADSENSE_SLOT_INFO_TOP=1234567890
VITE_ADSENSE_SLOT_INFO_BOTTOM=1234567890
VITE_ADSENSE_SLOT_RESULTS=1234567890
```

Then fill in `public/ads.txt`. The reusable `<AdSlot>` component (`src/components/ads/AdSlot.tsx`) reserves height to avoid layout shift and is placed only on informational pages and the post-game results screen — never inside active gameplay. Approval is not guaranteed; that's Google's call.

## Project structure

```
src/
  components/
    layout/        AppShell (nav, footer, page transitions), Logo, InfoLayout
    dashboard/     GameCard, DailyCard, stat widgets
    games/         GameShell (intro → countdown → play → results), GameHud, ResultsScreen
    progression/   Toasts, AchievementIcon
    common/        Glyph (all procedural SVG symbols), ProgressBar, TimerRing, Stars, Confetti, Modal, CountUp
    ads/           AdSlot
  games/
    types.ts       GameDefinition / LevelConfigBase contracts
    registry.ts    the four games, metadata, accents
    focus-finder/  config.ts (12 levels + endless extrapolation) · logic.ts (pure, seeded) · components/
    memory-matrix/
    pattern-pulse/ 18 curated puzzle templates, each with exactly one valid answer (tested)
    switch-sprint/
  lib/
    random.ts      seeded PRNG (mulberry32), string hash, seed codes for URLs
    scoring.ts     stars, XP rules, player-level curve
    progression.ts recordResult() — pure function applying a result to the save (unlocks, XP, streaks, achievements)
    achievements.ts 16 achievements with check functions
    dailyChallenge.ts date → deterministic game/level/seed
    storage.ts     versioned schema, sanitise/migrate, corruption recovery, export/import
    store.ts       tiny external store + React hooks, debounced localStorage persistence
    audio/         sound engine: sounds.ts (library as data) · engine.ts · ambient.ts · ui.ts · hit.ts
  pages/           Home, Library, Levels, Play, Daily, Progress, Settings, info/*
  hooks/           useGameClock (pausable rAF clock), usePageMeta (SEO), useShare, useReducedMotion
public/            robots.txt, sitemap.xml, ads.txt, _redirects, favicon.svg, og-image.svg
```

## Sound (`src/lib/audio/`)

Every sound is synthesised in the browser with the Web Audio API: no audio files, libraries, services or network requests. Sound is **off by default** and the games never depend on it.

- **`sounds.ts`** — the library as plain data. To add a sound, add an entry of notes (pitch, start, length, level) and call `playSound('name')`. Everything uses one C major pentatonic scale so overlapping sounds stay in tune.
- **`engine.ts`** — one lazily created `AudioContext`, unlocked by a tap or key press. Handles volumes, cooldowns, a five-voice limit, a limiter, and the queue that plays results rewards one after another. It suspends when idle, muted or in a hidden tab, and resumes on the next tap.
- **`ambient.ts`** — optional, separately controlled background chords with no beat; quieter during play.
- **`ui.ts`** — one listener gives buttons and links their sounds. Override with `data-sound="back"` or silence with `data-sound="none"`.
- **Fair play** — Memory Matrix tones follow the order of the sequence, never tile positions, and are silent on levels with decoy tiles. No sound carries information that isn't also on screen.
- **Preferences** — master, effects and ambient switches and volumes are stored with the save; the pause menu has quick controls.

## Gameplay depth & modifiers (`src/lib/modifiers.ts`)

- **Modifiers** — five reusable twists, each with a one-line rule per game, unlocked by total completed levels (Fog 4 → Reverse 8 → Rule Shift 12 → Double Signal 16 → Mirror 20), chosen on a game's level map, explained on the intro screen (the intro is never skipped when a modifier is new to the player), carried through "Next level", and worth +10% score each (capped at +30%). Level play only — the shared Daily Challenge, Quest steps and the warm-up stay standard.
  - *Focus Finder*: Fog = drifting fog bank over the grid; Reverse = odd-one-out (a sea of one symbol, tap the few that differ); Rule Shift = the target changes mid-round; Double Signal = two targets; Mirror = find the mirror image of the shown symbol (mirror-image decoys guaranteed).
  - *Memory Matrix*: Fog = grid lines vanish during input; Reverse = backwards recall; Rule Shift = forward/backward chosen per round; Mirror = positions flipped left-right.
  - *Pattern Pulse*: Fog = the sequence fades after ~3 s; Reverse = right-to-left with the gap at the start.
  - *Switch Sprint*: Fog = stimulus flashes then hides; Reverse = opposite-only rules; Rule Shift = switches every 1–2 trials with a hidden banner; Double Signal = a decoy stimulus beside the real (framed) one; Mirror = tap the mirrored position.
- **New base mechanics**: Memory Matrix pattern rounds (every second round on levels 3/6/9/12 flashes a shape all at once; tap it back in any order), trail illumination on levels 1–2, mini-rounds with stat banners in Switch Sprint, combo milestone callouts in the HUD.
- **Replayability guarantees**: consecutive Focus Finder rounds never reuse the previous target symbol; consecutive Memory Matrix rounds never repeat a sequence; consecutive Pattern Pulse puzzles are never identical and avoid back-to-back templates; Retry rolls a fresh seed while "Replay same puzzle" keeps it.
- **Pattern Pulse validator**: `fitsAnyNumberRule` recognises arithmetic, geometric, second-order, Fibonacci-like, interleaved and square sequences; `isAmbiguousDistractor` rejects any option that would also complete a rule-consistent sequence, so every numeric puzzle has exactly one defensible answer. `validatePuzzle` now enforces this and is exercised across all levels × 40 seeds plus 3,000 template draws.

## Adaptive difficulty engine (`src/lib/difficulty.ts`)

- **Independent profile per game**, persisted in the save (`difficulty[gameId]`, schema v3): a rolling window of the last 6 completed sessions (accuracy, correct/incorrect, completion, time, **median** per-response time, game extras), a slowly-moving personal response-time baseline, and an integer `tune` from −4 to +4.
- **Rules** (all in `DEFAULT_THRESHOLDS`, configurable): need ≥3 sessions and ≥12 answers; ≥85% rolling accuracy with every run completed and ≥75% → one notch harder; 65–85% → hold; <60% (or a failed run) in 2 of the last 3 → one notch easier; a cooldown of 2 sessions between changes; consecutive tune values differ by at most 1 (tested), so there are no spikes.
- **Speed is a brake, not a throttle**: response time can only *prevent* an increase (recent median > 1.35× the player's own baseline), never cause one, and baselines are per device so timings are never compared across devices.
- **One parameter per step**: each game defines a tuning ladder (`*_LADDER` in its `config.ts`) of single-parameter modifiers applied on top of the fixed level config —
  Focus Finder: colours → targets → grid width → conjunction distractors (easier: time → targets → simpler distractors → smaller grid);
  Memory Matrix: sequence length → flash duration → grid size → reverse recall (easier: longer flashes → shorter sequences → forward/no noise → extra life);
  Pattern Pulse: deeper number rules → five options → multi-rule templates → more puzzles (easier: more time → three options → single-rule only → no timer), with every tuned puzzle still having exactly one valid answer (tested);
  Switch Sprint: switch frequency → conflicting "opposite" rules / hidden cue → moving buttons → response window (easier: the reverse). Switch-trial and repeat-trial accuracy are tracked separately.
- **Scope**: applies to level play and quest steps. The shared Daily Challenge stays identical for everyone, Endless keeps its own ramp, the warm-up is fixed. Level progression, unlocks, stars and scoring are unchanged; tuned configs recompute their published target.
- **Transparency**: the intro screen and top bar show the active tuning, the results screen explains each decision in words, and the Profile page shows per-game window stats, active changes and the rule itself.

## Personalisation layer (all local, deterministic)

- **Adaptive difficulty** (`src/lib/adaptive.ts`): each game has a recommended level derived from the last three runs at the most recently played level — three 3★ runs step up (if unlocked), under 60% accuracy or two failures step back. The rule is shown to the player on the Profile page; there are no hidden "brain scores".
- **Daily Quest** (`src/lib/quest.ts`, `/quest`): three to five short games, about five minutes, generated once per day from `hash(date + profile seed)` and the player's history. Every sensible line-up is scored: it always includes the game that has gone longest without a play, favours games played less this week, opens with a familiar level, lands near five minutes (`src/games/levels.ts` estimates each level from its own rounds and timers) and never repeats a line-up within seven days. Steps can be played in any order. Rewards: normal level XP + 40 XP per step + 100 XP for finishing. The summary (`questSummary`) adds up recorded plays only.
- **Next-game picks** (`src/lib/recommend.ts`): one pick per game from plain rules (unexplored, step up, easier round, near a badge, beat your best, missing this week, not played lately, Endless, continue). Each pick carries the recorded fact behind it, which the UI always shows. Same save + same day = same picks. Used by the dashboard hero, "Picked for you" and the results screen.
- **Shared Daily Challenge** (`/daily`) is separate and unchanged: same puzzle for everyone on a date.
- **Player profile** (`/profile`): auto-generated local handle (editable), games played, accuracy and average score per game, bests, most-played / least-practised, recommended levels, recent activity.
- **First-time flow**: "Play now" → `/play/focus-finder/1?warmup=1`, a trimmed ~60 s level → results with two unexplored games and what's new tomorrow. The dashboard opens up in stages (`homeStage`: `new` → `early` after one round → `full` after four) so nobody sees empty panels.
- **Coming back** (`src/lib/returning.ts`): greeting, "New since your last visit" (badges, locations, frames, Remix; shown once, marked by `profile.seenAt`), and a one-tap way back in. No popups, no mention of missed days.
- **Between games**: results show a personal best only when an earlier score was beaten, offer other games, total up the session, and say when it's a good place to stop. Nothing starts by itself.

## Progression & retention layer (all local, no accounts)

**Worlds** (`src/lib/worlds.ts`, `/worlds`, `/worlds/:gameId`) — each game is a world of four locations × three levels. A location opens when the level before it is completed (the same gate the level list always used), so nothing depends on payments. The map is pure SVG (winding trail, fog over locked areas, signposts) with HTML nodes for keyboard/screen-reader access. Opening locations unlocks Explorer badges; modifiers still unlock by total cleared levels and are surfaced as the "up next" waypoint.

**Achievements** (`src/lib/achievements.ts`) — 32 badges, all checked against the real save: world explorers (one per world + World Explorer + Cartographer), consistency (Five-Day Explorer and Regular count *distinct* days, not streaks), Weekly Challenger / Weekly Regular, Twist Taster (modifier clear), Self-Improver (10 personal bests), Steady Hand (5 sessions ≥90%), Daily Regular. Badges are SVG shields with bronze/silver/gold metals and can be shared as cards.

**Weekly challenges** (`src/lib/weekly.ts`) — three optional goals per week (Monday start) from a 14-goal pool, one per family, never repeating last week's. Targets have three tiers (first week, after one finished week, after four) and goals a player can't reach yet are left out. Each goal awards 40 XP once; all three add 120 XP and open the **Weekly Remix** (`src/lib/remix.ts`), a seeded level with a borrowed modifier that stays open once earned. No countdown, no penalty for skipping.

**Emblem frames** (`src/lib/frames.ts`) — seven cosmetic looks for the level badge, earned from weekly challenges, quests, days played, levels cleared and player level. Ownership is worked out from the save, so it can't drift; the choice is stored in `profile.frame`.

**Personal progress** (`src/lib/trends.ts`, Profile & Progress pages) — accuracy sparkline of the last 12 sessions per game, improvement of the last five sessions against the five before (null until ten sessions exist — the UI says how many more are needed rather than guessing), personal bests with their world location, recently completed dailies/quests/weeks, and the existing weekly activity strip. Nothing is estimated.

**Shareable score cards** (`src/lib/shareCard.ts`, `ShareButton`) — a 1200×630 PNG drawn on a canvas on-device for daily challenges, personal bests, perfect rounds, achievements and weekly completions. Share order: Web Share API with the image file → Web Share text + link → clipboard copy; a download button always works. Every level result carries a **challenge code** (`FF7-K3Q9Z` = game, level, seed) and link; the Daily page has an input that parses a code and opens the identical seeded puzzle. There is no leaderboard and the copy says so.

**Healthy engagement** — no notifications, no email, no countdown timers outside gameplay, no "last chance" copy. Streak messaging is neutral ("rest days are fine, your progress stays"); several achievements reward distinct days precisely so a missed day costs nothing. See the FAQ entries on streaks and notifications.

**Dates**: timestamps are stored in UTC and always bucketed with `dayOf()` (the player's local day). **Days played** only ever goes up and is what the UI leads with; a run of consecutive days is secondary and shown only from two days.

Schema is now **v5** (adds `stats.daysPlayed`, `history[].beatBest`, `profile.frame/seenAt/seenFrames`); older saves migrate in `sanitizeSave`. History keeps 400 entries so a busy week is fully countable.

## Game session: focus, viewport and input

Every game runs inside `GameShell`, which owns all transitions; the four game components only play.

- **Flow:** intro → countdown → play → level clear → results. The game is mounted (inert) under the countdown, so nothing shifts when play starts. The countdown clock waits for the screen to settle, and holds while the tab is hidden, help is open or the game is paused.
- **Viewport** (`src/lib/stage.ts`, `src/hooks/useGameStage.ts`): the page is positioned in the same frame as the content swap. If the stage fits it stays at the top; if not, the HUD lines up under the header. Boards size themselves from the height left (`--board-h` in `index.css`). Under 560px tall the header scrolls away, and wide screens put the HUD beside the board.
- **Focus:** Start → stage → board → stage → results heading. Never scroll by focusing: use `focusQuietly`. Tiles use `aria-disabled` rather than `disabled`, because disabling a focused button drops focus to `<body>`.
- **Input** (`createInputGuard`): one decision per round/trial, quick second taps on the same tile ignored, and answers within 150 ms of a new prompt ignored.
- **Screen readers:** one announcer per session. Games call `useAnnounce()`; don't add `aria-live` to HUD elements.
- **A new game** should use `GameLayout`, put `data-board tabIndex={-1}` on its interaction area, and use the helpers above.

## Phones and touch

Built for phones first, portrait first; landscape works but is never required.

- **`phone:` variant** (`index.css`): narrower than 640px, or shorter than 560px. Prefer it to `sm:` for anything about cramped screens.
- **A session on a phone is one screen.** The site header, tab bar and game top bar go away and the stage fills `100svh`, so nothing moves when the address bar opens or closes. Pause holds Resume, Restart, How to play and Quit. Turning the phone pauses the game.
- **`useTap`** handles touch on boards. `'up'` acts when the finger lifts inside the tile, so sliding off cancels; `'down'` acts on contact (Switch Sprint). Mouse, keyboard and assistive tech go through `click`. Gaps in a `.tile-grid` belong to the nearest tile.
- **Zoom stays on.** Boards use `touch-action: pinch-zoom`: no panning, but pinch works.
- **`Fold`** collapses secondary dashboard and progress sections to a title and one key fact. Desktop shows them open.
- **Hover** styles go inside `@media (hover: hover)`; give every control an `:active` state too. Text is 12px or larger, fields 16px (smaller makes iOS zoom).
- **Pages load on demand** (`lib/lazyPage.ts`); Home is in the main bundle. Import game components from `games/components.ts`, never from the registry, or every page downloads every game.
- **State colours** for tiles (lit, right, wrong) sit outside the CSS components layer, or the `tile` utility overrides them.

Checked in headless Chrome with touch emulation, at the height left with the address bar showing: 320, 360, 375, 390, 414 and 430 wide, landscape 568, 667 and 844, tablet 768 and desktop 1280. Not checked: Safari, Firefox or any physical phone. The densest Focus Finder grids (levels 9–12) go under 44px on narrow phones, down to 34.5px at 320; landscape goes down to 25px on 568×250.

## Visual language & motion

- **Game colours:** put `accent-cyan | violet | coral | lime` on a container; everything inside reads `--a1` (light face), `--a2`, `--a3` (button lip), `--on-a` (text on it) and `--card`.
- **Buttons** have a solid lip and sink when pressed (`btn-primary`, `btn-secondary`, `btn-coral`, and `btn-arcade` for the current game's colour).
- **Scenes** (`GameScene.tsx`): still at rest. They play when a `.scene-host` is hovered, focused, or first scrolls into view (`usePlayInView`).
- **Particles** (`src/lib/fx.ts`): one shared canvas, created on first use, idle when nothing is flying, capped at 220. Call `burst(element, options)`; use it for rewards only.
- **Combos** step up at 5 and 10, then stop growing.
- **Motion rules:** animate transform and opacity; write per-frame values to the DOM, not React state; nothing loops except the hero islands, map fog and in-game cues. Both the system reduced-motion setting and the in-app toggle switch everything off.
- **Badge progress** (`achievementProgress.ts`): a new countable achievement needs a counter there; the test checks it agrees with the badge's own rule.

## How the systems work

- **Determinism.** Every puzzle derives from a 32-bit seed. Level play stores the seed in the URL (`?seed=`) so refresh/share reproduces the board; "Replay same puzzle" reuses it; "Retry" rolls a new one. The Daily Challenge seed is `hash("braindash-daily-v1-" + YYYY-MM-DD)`, so every player gets the same puzzle; games rotate on a strict 4-day cycle.
- **Stars.** 1★ complete · 2★ ≥60% of the level's target · 3★ ≥90%. Targets are published on the level map, intro screen and results.
- **XP.** 50 × tier multiplier (1/1.5/2/2.5) on completion, +30% for ≥95% accuracy, +15/+50 for 2★/3★, +25 first clear. Replays without star improvement earn a flat 10 XP; improved stars earn the delta. Daily: 120 XP once per date (on the day only). Endless: 15 XP per cleared stage. No farming, no fake rewards.
- **Unlocks.** Level n+1 unlocks on completing level n. Endless unlocks after level 12. Achievements are evaluated after every result against real save data.
- **Persistence.** One JSON blob under `braindash:save`, schema-versioned with a migration hook. Corrupted data is sanitised field-by-field; unparseable data is set aside (kept under a `:corrupt:` key) and a fresh save is created — the app never crashes on bad storage. Export/import JSON and reset live in Settings. The UI states clearly that progress is device-local.
- **Timers.** Games use a pausable `requestAnimationFrame` clock; all deadlines are computed against it, so pause is exact and nothing leaks on unmount. Tab-hide auto-pauses.
- **Accessibility.** Keyboard controls in all games (arrows + Enter/Space on grids, 1–4 for options, Esc to pause), visible focus rings, ARIA labels on every tile/button, state never conveyed by colour alone (icons + text + shape), `prefers-reduced-motion` and an in-app reduce-motion toggle.

## Final pre-release audit (Dec 2026) — what was run and what was fixed

Automated, repeatable checks (all passing at the time of writing):

- **Level sweep** (`src/__tests__/levels.sweep.test.ts`): every level of every game × 25 seeds × every modifier variant generates structurally valid content (right number of rounds/trials/puzzles, every answer index points at a real button, odd-one-out/shift/mirror invariants, Memory Matrix sequences fit the grid and never repeat back to back, Pattern Pulse puzzles validate with exactly one unambiguous answer). **Found and fixed:** under Mirror with dual targets, Focus Finder could pick two targets that were mirror images of each other, so the forced mirror decoy was identical to a live target but not tappable.
- **In-browser**: all 48 levels started (board + HUD render, Escape pauses) with zero console errors; full playthroughs of Focus Finder 12 (100%), Switch Sprint 12 (hidden rules, 36 trials), Memory Matrix 6 (fail path: three misses → "Out of lives" → results), plus the four-game regression, new-player journey and the share/challenge-code/weekly-persistence run.
- **Crawl** of 16 routes: 0 broken links, 0 horizontal overflow at 360/390/768/1024/1366/1920, 0 axe violations, metadata on every page. **Fixed:** at 768–1023px the desktop nav plus header controls overflowed the viewport (desktop nav now starts at `lg`), and `html` is clipped horizontally so decorative glows can never create scroll.
- **Performance**: throttled-phone profile loads with FCP ≈ 0.65 s, 260 kB transferred, CLS 0. **Fixed:** animated `filter: blur()` orbs and backdrop-filtered cards cost ~60 ms/frame in software rendering; orbs are now static radial gradients, cards no longer use backdrop-filter (only the header, bottom nav and modals do), the animated text-gradient was made static, and floating hero tiles lost their backdrop blur. Gameplay now samples at 16.7 ms/frame even in CPU-only rendering.
- **Error handling**: corrupt or malformed saves are repaired or reset with a copy kept; the app now shows a one-time notice when that happens. Unknown game/level/date routes redirect; the 404 page says "Page not found".
- **Reduced motion**: honoured from the OS setting and from the in-app toggle (mouse and keyboard), verified by counting running animations (0).
- **SEO**: titles ≤ 60 chars and descriptions ≤ 160 on all indexable pages, canonical/OG/Twitter on every route, `/worlds` added to the sitemap, guides expanded with sections on modifiers, span types, odd-one-out search, decoys and the unambiguity validator; Contact page expanded.
- **AdSense**: slot renders nothing without `VITE_ADS_ENABLED=true` + IDs; the post-game slot moved below the footnote with an "Advertisement" caption; no slots inside gameplay. Approval is never guaranteed and is not claimed anywhere.

## Earlier production-readiness audit (what was checked)

- **Crawl** of every internal link at 390 px (30 routes): no broken links, no horizontal overflow, title/description/canonical on every page, `noindex` on play/progress/settings/404.
- **Accessibility**: axe-core (WCAG 2.0/2.1 A+AA + best practices) — 0 violations on all routes; keyboard play in all games; interactive targets ≥ 24 px (most ≥ 44 px).
- **Performance**: no animation library (CSS only), self-hosted variable fonts (no third-party requests), lazy-loaded info pages, main bundle ≈ 137 kB gzipped, immutable caching for `/assets/*` via `public/_headers`.
- **Browser support**: current Chrome, Edge, Firefox, Safari (desktop + iOS/Android). Uses `dvh`, `backdrop-filter`, Web Audio (with `webkitAudioContext` fallback), Web Share (with clipboard fallback), `crypto.getRandomValues` (with fallback).
- **Storage**: versioned schema, corruption recovery, quota-failure notice, dirty-flag flush (idle tabs never overwrite), cross-tab sync via `storage` events.
- **PWA basics**: web manifest, maskable icon, apple-touch-icon, theme colour.
- **Security headers** (`public/_headers`): nosniff, frame-options, referrer-policy, permissions-policy. Add a CSP after enabling AdSense.
- **Advertising**: disabled unless `VITE_ADS_ENABLED=true` *and* publisher/slot IDs are set; no script is loaded and nothing renders otherwise. Approval is not assumed anywhere in the UI or copy.

## Testing

- `npm test`: unit tests for game logic, scoring, difficulty, progression and saves.
- `npm run test:e2e`: browser tests against the production build, so run `npm run build` first. The first time, also run `npx playwright install chromium`. Playwright is a development tool only; nothing from it ships.
- Latest audit: `Mindlands_PRODUCT_QUALITY_REPORT.md`.

Rules the tests hold: a level counts as cleared only with 4 in 10 right (`clearedLevel`), XP parts equal the total, every save field is validated in `sanitizeSave`, and cleared Endless stages survive leaving.

## Testing done

- `src/__tests__/engagement.test.ts` — recommendations (open levels only, one per game, deterministic, quoted facts match the save), quest length and non-repetition across 40 days at several skill levels, weekly tiers and reachability, Remix gating, first score vs beaten best, local-day bucketing, XP ledger = total, days-played migration, frames, what's new, sessions. The suite passes in UTC, Asia/Kolkata and America/Los_Angeles.
- `src/__tests__/retention.test.ts` — worlds gating, nearest-unlock logic, explorer achievements, weekly determinism/family variety/Monday weeks/every goal counter/XP-once + bonus-once + save round-trip, trend thresholds, personal bests & recent challenges, challenge-code round-trip, share text, achievement id uniqueness and empty-save safety, distinct-day badge, modifier badge.

- `npm test`: 21 unit tests — seeded RNG, scoring/XP rules, player-level curve, daily determinism, storage sanitisation & import, progression (unlocks, duplicate-reward prevention, streaks, daily XP once/day), and generator validity for all four games (3,000+ Pattern Pulse puzzles checked for exactly one valid answer among distinct options; Focus Finder grids full with exact target marking; Memory Matrix sequences; Switch Sprint trials with a unique correct button).
- `npm run build`: clean TypeScript (strict) + Vite production build.
- Headless Chrome run against the production build: all four games played start-to-finish by script (intro → countdown → play → results), XP/stars/achievements recorded, data survived reload, zero console errors, no horizontal overflow at 390 px and 1366 px widths.

## Balance notes

`scripts/balance.sim.test.ts` models a competent-but-human player per game (scan time per tile, span failure rates, 85% puzzle accuracy, ~1 s reactions) and prints score vs. three-star target for all 48 levels (`npx vitest run scripts`). Current tuning: Beginner–Advanced earn 3★ with solid play (ratios ≈ 1.0–1.2); Expert levels give the modelled player 2★ and reserve 3★ for near-clean runs. In Memory Matrix a failed round repeats its length instead of growing, so one slip never cascades.

## Known limitations / next steps

- No cross-device sync by design (V1 has no backend). Export/import covers the gap.
- Sitemap/robots contain the placeholder domain until you replace it; `og:image` and JSON-LD use `VITE_SITE_URL` at build time.
- Legal pages are solid starting points, not legal advice — review before launch.
- Ideas for V2: more games, weekly challenges, optional account sync, PWA install/offline caching.
