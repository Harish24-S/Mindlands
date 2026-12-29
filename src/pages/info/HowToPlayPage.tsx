import { Link } from 'react-router-dom'
import { AsideCard, InfoLayout } from '@/components/layout/InfoLayout'
import { usePageMeta } from '@/hooks/usePageMeta'
import { GAME_LIST } from '@/games/registry'

export function HowToPlayPage() {
  usePageMeta({
    title: 'How to Play',
    description: 'How Mindlands works: levels, stars, XP, combos, the daily challenge, endless mode, and the controls for touch, mouse and keyboard.',
    path: '/how-to-play',
  })
  return (
    <InfoLayout
      eyebrow="Guide"
      title="How to play Mindlands"
      intro="Five minutes is enough to understand everything. Here's the whole system, from your first level to Endless mode."
      crumbs={[{ to: '/how-to-play', label: 'How to Play' }]}
      aside={
        <>
          <AsideCard title="Game guides">
            <ul className="space-y-1.5 text-sm">
              {GAME_LIST.map((g) => (
                <li key={g.id}>
                  <Link to={`/games/${g.slug}`} className="inline-flex items-center min-h-8 phone:min-h-11 text-white hover:text-cyan-300">
                    {g.name}
                  </Link>
                </li>
              ))}
            </ul>
          </AsideCard>
          <AsideCard title="Ready?">
            <Link to="/play/focus-finder/1" className="btn-primary w-full">
              Play level 1
            </Link>
          </AsideCard>
        </>
      }
    >
      <h2>1. Pick a game and a level</h2>
      <p>
        From the <Link to="/games">library</Link>, open a game to see its level map. Level 1 is always unlocked; each level unlocks the next when you complete
        it. Levels are grouped into Beginner (1–3), Intermediate (4–6), Advanced (7–9) and Expert (10–12). The map shows your stars and best score for every
        level, and marks the next one up.
      </p>

      <h2>2. Read the instruction screen</h2>
      <p>
        Every level starts with a short brief: what changes at this level, the three-star target, how scoring works, and keyboard shortcuts if you're on a
        desktop. Press Start when you're ready — a three-second countdown follows.
      </p>

      <h2>3. Play</h2>
      <p>
        The HUD at the top shows your score, combo multiplier, progress through the level and (where relevant) a timer ring and lives. The pause button — or the
        Escape key — freezes the timer and offers Resume, Restart and Quit. If you switch tabs mid-level, the game pauses itself.
      </p>
      <ul>
        <li>
          <strong>Combos.</strong> Consecutive correct answers raise your multiplier by 10% each, up to 2×. One mistake resets it.
        </li>
        <li>
          <strong>Mistakes.</strong> Wrong answers cost points (never below zero) and break your combo. In Memory Matrix they also cost a life.
        </li>
        <li>
          <strong>Time bonuses.</strong> Clearing rounds or answering quickly adds bonus points. Slow but accurate still clears the level.
        </li>
      </ul>

      <h2>4. The results screen</h2>
      <p>
        You'll see your score, accuracy, time, correct/incorrect counts, stars, XP breakdown and whether you set a personal best. From here you can go straight
        to the next level, retry with a fresh layout, replay the exact same puzzle, or share a score card.
      </p>

      <h2>Stars</h2>
      <ul>
        <li>★ — you cleared the level: at least 4 in 10 right, or lives left at the end in Memory Matrix.</li>
        <li>★★ — you completed it and scored at least 60% of the target.</li>
        <li>★★★ — you completed it and scored at least 90% of the target.</li>
      </ul>
      <p>Targets are shown before you start and on the results screen, so you always know what three stars require.</p>

      <h2>XP and player level</h2>
      <p>
        Completing a level earns 50 XP multiplied by its tier (×1, ×1.5, ×2, ×2.5), plus 30% extra for 95%+ accuracy, +15 for two stars, +50 for three stars,
        and +25 the first time you clear it. Replaying a level you've already cleared without improving your stars earns a flat 10 XP. Player levels need
        progressively more XP; your title changes as you climb from Rookie to Legend.
      </p>

      <h2>Daily challenge</h2>
      <p>
        Each day features one game at a mid-difficulty level, generated from the date so everyone plays the same puzzle. Completing it on the day earns 120 XP
        (plus a star bonus) once; replays still update your best. Your daily history is kept for streaks and bragging rights — locally, on your device.
      </p>

      <h2>Daily Quest</h2>
      <p>
        Three to five short games, about five minutes in all, picked from your own history: always the game you&apos;ve gone longest without, at levels that
        suit you now. Play the steps in any order. Each step adds 40 XP and finishing the quest adds 100.
      </p>

      <h2>Days played</h2>
      <p>
        We count every day you complete a level, and that number only goes up. Consecutive days are shown as a run, but missing one costs nothing: levels,
        stars, XP, achievements and frames are all kept.
      </p>

      <h2>Emblem frames</h2>
      <p>
        Frames change the look of your level badge. You earn them by finishing quests and weekly challenges, playing on different days, clearing levels and
        reaching higher player levels. Pick one on your <Link to="/profile">profile</Link>.
      </p>

      <h2>Worlds, weekly challenges and sharing</h2>
      <p>
        Each game is a world of four locations (three levels each). Clearing level 3, 6 or 9 opens the next location; nothing is paid for. The Weekly Challenge
        offers three optional goals that grow gently as you finish more weeks. All three open the Weekly Remix, a one-off level with a twist. Skipping a week
        costs nothing. Any level result can be shared as a score card with a challenge code (like FF7-K3Q9Z) that lets a friend play the identical puzzle.
      </p>

      <h2>Endless mode</h2>
      <p>
        Complete level 12 of a game to unlock Endless. Each stage is harder than the last; after every stage you choose to continue or to stop and bank your
        run. A failed stage ends the run. Endless awards 15 XP per cleared stage and tracks your best stage and score.
      </p>

      <h2>Controls</h2>
      <ul>
        <li>
          <strong>Touch / mouse:</strong> tap or click tiles and buttons.
        </li>
        <li>
          <strong>Keyboard:</strong> arrow keys move around grids and Enter/Space selects; number keys 1–4 pick answer options; Escape pauses.
        </li>
      </ul>
      <p>
        Prefer less motion? Turn on Reduce motion in <Link to="/settings">settings</Link> or in your operating system — Mindlands respects both. Sound is off by
        default and can be toggled from the header at any time.
      </p>
    </InfoLayout>
  )
}
