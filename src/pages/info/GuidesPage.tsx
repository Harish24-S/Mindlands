import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowRight, BookOpen } from 'lucide-react'
import { AsideCard, InfoLayout } from '@/components/layout/InfoLayout'
import { usePageMeta } from '@/hooks/usePageMeta'

interface Guide {
  slug: string
  title: string
  /** Short title for the browser tab / search snippet (≤ 48 chars so the suffix fits). */
  seoTitle: string
  description: string
  minutes: number
  body: React.ReactNode
}

const GUIDES: Guide[] = [
  {
    slug: 'how-to-get-better-at-brain-games',
    title: 'How to get better at brain games (without burning out)',
    seoTitle: 'How to get better at brain games',
    description: 'A practical routine for short daily sessions: when to push difficulty, when to replay, and how to read your own stats.',
    minutes: 5,
    body: (
      <>
        <p>
          Improvement at timed cognitive tasks follows a familiar curve: fast early gains as you learn the interface and build strategies, then slower, noisier
          progress that depends on consistent practice. Here is a routine that respects that curve.
        </p>
        <h2>Keep sessions short and frequent</h2>
        <p>
          Ten focused minutes a day beats an hour on Sunday. Mindlands levels are designed to finish in one to two minutes precisely so you can fit three or
          four into a coffee break. The daily challenge gives you a reason to show up; the active-days count rewards consistency without punishing a rest day.
        </p>
        <h2>Push difficulty, then consolidate</h2>
        <p>
          When you clear a level with one or two stars, move on — the next level will stretch you more than replaying this one. Come back for three stars once
          you've got comfortable a tier higher. Harder levels teach strategies that make easier levels feel trivial.
        </p>
        <h2>Replay the exact puzzle that beat you</h2>
        <p>
          The results screen offers "Replay same puzzle". Use it when you fail a Memory Matrix round or miss a Pattern Pulse rule: knowing the answer and
          executing it cleanly builds the motor and perceptual habits you need, and it's satisfying.
        </p>
        <h2>Read accuracy before score</h2>
        <p>
          Score rewards speed; accuracy tells you whether you're guessing. If your accuracy drops below about 85%, slow down — combos make a careful run score
          higher than a frantic one anyway.
        </p>
        <h2>Expect plateaus</h2>
        <p>
          Weeks where nothing improves are normal. Vary the game, try Endless mode for a change of pace, or set a process goal ("seven-day streak") rather than
          an outcome goal ("beat 2,000").
        </p>
        <h2>Use the adaptive level, not your ego</h2>
        <p>
          Each game card recommends a level based on your last few runs: three clean three-star runs step you up, two failures or an average under 60% step you
          back. The recommendation is deliberately conservative. If you keep forcing a level two above it, you'll see your accuracy drop and your combos break —
          and the adaptive difficulty inside each level will quietly ease off to compensate, which hides the problem. Play the suggested level, earn the step
          up.
        </p>
        <h2>Use modifiers to make easy levels useful again</h2>
        <p>
          Once Fog, Reverse, Rule Shift, Double Signal and Mirror are unlocked, a level you've mastered becomes a new exercise: Mirror on Focus Finder forces a
          mental flip before every tap, Reverse on Memory Matrix turns a forward span into a backward one, and Rule Shift on Switch Sprint removes the one thing
          you were relying on — the banner. Add one modifier at a time; stacking three is a party trick, not practice.
        </p>
        <h2>What the trends on your profile can and can't tell you</h2>
        <p>
          The profile compares your last five sessions with the five before. That's enough to spot a real change in accuracy, but not enough to separate a bad
          night's sleep from a plateau. Look at the direction over a few weeks rather than reacting to one comparison, and remember that moving up a level
          <em>should</em> lower your accuracy for a while — that dip is the point.
        </p>
      </>
    ),
  },
  {
    slug: 'working-memory-games-explained',
    title: 'Working memory games, explained',
    seoTitle: 'Working memory games, explained',
    description: 'What "working memory" means in cognitive science, why sequence-recall tasks are the classic way to exercise it, and how to chunk.',
    minutes: 6,
    body: (
      <>
        <p>
          Working memory is the system that holds a small amount of information in an active, usable state for a few seconds — a phone number while you dial it,
          the start of a sentence while you read the end. It has a famously limited capacity, and it's the faculty Memory Matrix leans on hardest.
        </p>
        <h2>Why sequences?</h2>
        <p>
          Block-tapping tasks (a researcher taps a set of blocks in order; you repeat it) have been used for decades to measure visuospatial span. Memory Matrix
          is a game-shaped version: positions light up in sequence, you reproduce them, and the sequence grows. Backward recall, used on the expert levels, is
          generally harder because you must transform the sequence rather than replay it.
        </p>
        <h2>Chunking</h2>
        <p>
          The single most effective strategy is to group items. A nine-tile sequence is brutal as nine items and manageable as three "moves" of three. Give each
          chunk a shape or a direction. Players often find a sequence suddenly easy once they notice it forms a letter, a zigzag or a corner-to-corner sweep.
        </p>
        <h2>Rehearsal</h2>
        <p>
          Trace the path with your eyes during playback and again in the half-second before input. On reverse levels, rehearse backwards during that gap instead
          of flipping the whole thing at once.
        </p>
        <h2>What practice does — and doesn't do</h2>
        <p>
          You will almost certainly extend your best sequence length with practice. Whether that generalises to remembering shopping lists is a separate,
          contested question, and we don't claim it. Treat the improvement for what it is: getting good at a demanding, satisfying task.
        </p>
        <h2>Forward, backward and pattern spans</h2>
        <p>
          Memory Matrix mixes three kinds of recall. A forward span is the classic: repeat the sequence in order. A backward span (the Reverse modifier) is
          harder than it looks because you must hold the whole list and then read it off from the end — researchers use it because it leans more on manipulation
          than storage. Pattern rounds flash a clustered shape all at once and let you tap it back in any order; that's closer to a visuospatial sketchpad task,
          where the grouping of cells matters more than their sequence. If one of the three feels disproportionately hard, that's useful information about which
          sub-skill to practise.
        </p>
        <h2>Why a failed round repeats the same length</h2>
        <p>
          When you miss a round, the next one keeps the same sequence length instead of shrinking. That's intentional: span tasks measure the longest list you
          can hold reliably, and bouncing between lengths produces noisy data and frustration. Treat a repeat as a second attempt at the same bar, not a
          penalty.
        </p>
      </>
    ),
  },
  {
    slug: 'attention-and-visual-search',
    title: 'Attention games: feature search vs conjunction search',
    seoTitle: 'Attention games: feature vs conjunction search',
    description: 'Why some targets "pop out" and others require a slow scan, and what that means for your Focus Finder strategy.',
    minutes: 4,
    body: (
      <>
        <p>Visual search is one of the best-studied tasks in attention research, and Focus Finder is built directly on its two classic conditions.</p>
        <h2>Feature search</h2>
        <p>
          If the target differs from every distractor by a single feature — a red circle among blue circles — it tends to "pop out". Search time barely changes
          as the grid grows. Early Focus Finder levels work like this, which is why they feel fast.
        </p>
        <h2>Conjunction search</h2>
        <p>
          If the target is defined by a combination — a red circle among red squares and blue circles — nothing pops out. Each candidate has to be checked, and
          search time grows with grid size. Focus Finder introduces conjunction rounds at level 8 and keeps them for the expert tier; that is where the time
          pressure really bites.
        </p>
        <h2>Strategy</h2>
        <ul>
          <li>Decide which feature is rarer in the grid and filter by it first; you'll check fewer candidates.</li>
          <li>Scan systematically. Random saccades revisit tiles you've already rejected.</li>
          <li>On dual-target rounds, sweep for one target at a time.</li>
        </ul>
        <h2>Look-alike glyphs</h2>
        <p>
          Mirrored letters (b/d/p/q) and rotated T and L shapes are hard for a different reason: they share all their parts and differ only in arrangement.
          These rounds reward slowing down slightly and confirming orientation before you tap.
        </p>
        <h2>Odd-one-out and target shifts</h2>
        <p>
          Two Focus Finder variants change the search. In odd-one-out rounds the grid is almost entirely one symbol and you hunt the few that differ by shape
          <em>or</em> colour — a rarity search, where the risk is "satisfaction of search": finding one target and relaxing before you've found them all. Count
          the targets the HUD tells you to expect and keep scanning until you've matched it. In shift rounds the target changes mid-round with a banner and a
          sound; the common mistake is to keep tapping the old target for a beat. Glance at the target panel after every few taps, not just at the start.
        </p>
        <h2>Mirror targets</h2>
        <p>
          With the Mirror modifier the target panel shows a mirrored glyph, and the grid is seeded with its mirror image as a decoy. The reliable method is to
          say the un-mirrored name to yourself ("left arrow") before you search, rather than trying to match the picture visually — verbal recoding beats mental
          rotation under time pressure.
        </p>
      </>
    ),
  },
  {
    slug: 'task-switching-and-inhibition',
    title: 'Task switching: why changing the rule costs you time',
    seoTitle: 'Task switching: why changing the rule costs time',
    description: 'The "switch cost", incongruent stimuli, and how to keep your accuracy up when Switch Sprint starts hiding the rule.',
    minutes: 5,
    body: (
      <>
        <p>
          Ask people to alternate between two simple tasks and they are reliably slower and more error-prone on the trial right after a switch. This "switch
          cost" is one of the most robust findings in cognitive psychology, and Switch Sprint is designed to make you feel it.
        </p>
        <h2>Incongruent stimuli</h2>
        <p>
          Every stimulus in Switch Sprint is a coloured shape where the colour points to one button and the shape points to a different one. Under the colour
          rule the shape is a distractor; under the shape rule the colour is. Suppressing the irrelevant feature is what inhibitory control means in practice.
        </p>
        <h2>The opposite rules</h2>
        <p>
          "Opposite colour" and "opposite shape" add a mapping step: you must identify the feature and then translate it. Memorise the pairs so the translation
          is a lookup, not a calculation.
        </p>
        <h2>Hidden rules and moving buttons</h2>
        <p>
          Expert levels show the rule only when it changes and shuffle the buttons every trial. Two habits help: say the rule to yourself at each switch, and
          use the brief cue screen to read the new button layout before the stimulus appears.
        </p>
        <h2>What you'll notice improving</h2>
        <p>
          Your average reaction time on correct answers (shown in your stats) tends to fall, and the dip right after a switch shrinks. As with every Mindlands
          game, we describe this as getting better at the task, not as a general upgrade to your brain.
        </p>
        <h2>Decoys and double signals</h2>
        <p>
          The Double Signal modifier shows a second stimulus beside the real, framed one, chosen to differ in <em>both</em> features. Your eyes will land on
          whichever appears more salient; the frame is the only thing that matters. Fixate the frame first, then read the glyph inside it. The same discipline
          helps with Mirror, where the correct button is the mirrored position: decide the answer, then flip, then tap — three steps, never two.
        </p>
        <h2>Mini-rounds and the switch/repeat split</h2>
        <p>
          Switch Sprint reports your accuracy separately for trials where the rule just changed and trials where it repeated. A big gap between the two is the
          classic switch cost and shrinks with practice; a small gap with low accuracy overall means the stimuli themselves (colour vs shape) are the problem.
          The mini-round banner every eight trials is a natural moment to reset your posture and breathing rather than to speed up.
        </p>
      </>
    ),
  },
  {
    slug: 'spotting-patterns-in-sequences',
    title: 'Spotting patterns: a short field guide to sequence puzzles',
    seoTitle: 'Spotting patterns in sequence puzzles',
    description: 'Cycles, differences, ratios, interleaving and multi-rule patterns — how to recognise each type in Pattern Pulse quickly.',
    minutes: 6,
    body: (
      <>
        <p>Pattern Pulse puzzles are generated from a fixed set of templates. Knowing the templates turns "stare and hope" into a checklist.</p>
        <h2>Cycles</h2>
        <p>
          Shapes or colours repeat with a period of two or three. Count how many items pass before the first one reappears — that's your period — then continue
          it.
        </p>
        <h2>Arithmetic sequences</h2>
        <p>Constant difference between neighbours: 4, 7, 10, 13 → 16. Negative differences appear from level 9.</p>
        <h2>Second-order sequences</h2>
        <p>The differences themselves grow: 2, 3, 5, 8, 12 (differences 1, 2, 3, 4). Compute two layers of differences before you answer.</p>
        <h2>Geometric and Fibonacci-style</h2>
        <p>
          Ratios instead of differences (3, 6, 12, 24), or each term equal to the sum of the previous two (2, 5, 7, 12, 19). If the numbers grow quickly, test
          these first.
        </p>
        <h2>Interleaved sequences</h2>
        <p>Two independent sequences alternate: 1, 10, 2, 20, 3, 30, ? — read every other item. The missing item belongs to whichever strand it continues.</p>
        <h2>Rotations and counts</h2>
        <p>
          Arrows rotate by a constant angle (45° or 90°); dot grids grow by a constant count. Some templates combine two rules — rotation plus alternating
          colour, or shape cycle plus rising count. Check each attribute separately.
        </p>
        <h2>Missing-middle puzzles</h2>
        <p>Sometimes the gap is inside the sequence. Use the items on both sides: the rule must hold going into the gap and coming out of it.</p>
        <h2>Why Mindlands never shows two valid answers</h2>
        <p>
          A sequence like 1, 2, 4, 7 could continue with 11 (differences grow by one) or with 8 (doubling, then +3 …). Puzzles that admit several defensible
          answers reward guessing the setter's intent rather than reasoning. Every Pattern Pulse puzzle is checked against a library of rule families —
          arithmetic, geometric, second-order differences, Fibonacci-style sums, interleaved pairs and squares — and any distractor that would also complete a
          consistent rule is thrown out and regenerated. If you're sure two options fit, re-read the sequence: one of them breaks a rule somewhere.
        </p>
        <h2>Reverse and fog</h2>
        <p>
          With Reverse the question becomes "what came before?", which means running the rule backwards: differences become subtractions, doubling becomes
          halving. With Fog the sequence fades after a few seconds, so encode the rule — not the items — as fast as you can; "add three" survives the fog, the
          picture of the numbers does not.
        </p>
      </>
    ),
  },
]

export function GuidesIndexPage() {
  usePageMeta({
    title: 'Brain Training Guides',
    description:
      'Short, honest guides to attention, working memory, pattern recognition and task switching — and how to improve at the games that practise them.',
    path: '/guides',
  })
  return (
    <InfoLayout
      eyebrow="Guides"
      title="Brain-training guides"
      intro="Plain-language explainers on the tasks behind Mindlands, plus practical strategy. No miracle claims — just how these games work and how to play them well."
      crumbs={[{ to: '/guides', label: 'Guides' }]}
      aside={
        <AsideCard title="Put it into practice">
          <Link to="/games" className="btn-primary w-full">
            Browse the games
          </Link>
        </AsideCard>
      }
    >
      <div className="not-prose grid gap-3">
        {GUIDES.map((g) => (
          <Link key={g.slug} to={`/guides/${g.slug}`} className="card card-hover p-5 flex gap-4 items-start no-underline">
            <span className="size-10 rounded-xl bg-white/[0.06] flex items-center justify-center shrink-0 text-cyan-300">
              <BookOpen size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="!mt-0 !mb-0 font-display font-bold !text-lg leading-snug">{g.title}</h2>
              <p className="text-sm text-ink-300 mt-1">{g.description}</p>
              <div className="text-xs text-ink-400 mt-2">{g.minutes} min read</div>
            </div>
            <ArrowRight size={18} className="text-ink-400 mt-1 shrink-0" />
          </Link>
        ))}
      </div>
    </InfoLayout>
  )
}

export function GuidePage() {
  const { slug } = useParams()
  const guide = GUIDES.find((g) => g.slug === slug)
  usePageMeta({ title: guide?.seoTitle ?? 'Guide', description: guide?.description, path: `/guides/${slug}` })
  if (!guide) return <Navigate to="/guides" replace />
  const others = GUIDES.filter((g) => g.slug !== guide.slug)
  return (
    <InfoLayout
      eyebrow={`Guide · ${guide.minutes} min read`}
      title={guide.title}
      intro={guide.description}
      crumbs={[
        { to: '/guides', label: 'Guides' },
        { to: `/guides/${guide.slug}`, label: guide.title },
      ]}
      aside={
        <>
          <AsideCard title="More guides">
            <ul className="space-y-2 text-sm">
              {others.map((g) => (
                <li key={g.slug}>
                  <Link to={`/guides/${g.slug}`} className="inline-flex items-center min-h-8 phone:min-h-11 text-white hover:text-cyan-300">
                    {g.title}
                  </Link>
                </li>
              ))}
            </ul>
          </AsideCard>
          <AsideCard title="Play">
            <Link to="/games" className="btn-primary w-full">
              Open the library
            </Link>
          </AsideCard>
        </>
      }
    >
      {guide.body}
    </InfoLayout>
  )
}

export const GUIDE_SLUGS = GUIDES.map((g) => g.slug)
