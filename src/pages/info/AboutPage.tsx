import { Link } from 'react-router-dom'
import { AsideCard, InfoLayout } from '@/components/layout/InfoLayout'
import { usePageMeta } from '@/hooks/usePageMeta'
import { GAME_LIST } from '@/games/registry'

export function AboutPage() {
  usePageMeta({
    title: 'About Mindlands',
    description: 'What Mindlands is, what each game actually practises, how scoring works, and what we deliberately do not claim.',
    path: '/about',
  })
  return (
    <InfoLayout
      eyebrow="About"
      title="A brain-training arcade that tells you the truth"
      intro="Mindlands is a free collection of short, demanding games built around specific cognitive tasks. It runs entirely in your browser, needs no account, and keeps your progress on your own device."
      crumbs={[{ to: '/about', label: 'About' }]}
      aside={
        <>
          <AsideCard title="The games">
            <ul className="space-y-2 text-sm">
              {GAME_LIST.map((g) => (
                <li key={g.id}>
                  <Link to={`/games/${g.slug}`} className="inline-flex items-center min-h-8 phone:min-h-11 text-white hover:text-cyan-300 font-semibold">
                    {g.name}
                  </Link>
                  <div className="text-ink-400 text-xs">{g.category}</div>
                </li>
              ))}
            </ul>
          </AsideCard>
          <AsideCard title="Start playing">
            <Link to="/games" className="btn-primary w-full">
              Open the library
            </Link>
          </AsideCard>
        </>
      }
    >
      <h2>Why we built it</h2>
      <p>
        Most "brain training" products lean on two things: a slick dashboard and a big promise. We wanted the first without the second. Mindlands exists because
        practising focused, time-boxed mental tasks is enjoyable in its own right — the same way a crossword or a speed-chess puzzle is — and because a
        well-designed arcade makes you want to come back and beat yesterday's score.
      </p>
      <p>
        Every design decision follows from that: levels are short (most finish in under two minutes), difficulty climbs in clear, configurable steps, feedback
        is immediate, and your personal bests are always one tap away.
      </p>

      <h2>What each game practises</h2>
      <p>We describe games by the task they contain, not by vague faculties they might "boost". Concretely:</p>
      <ul>
        <li>
          <strong>Focus Finder</strong> is a visual-search task. You hold a target in mind and scan a field of distractors that share some of its features. It
          exercises selective attention and processing speed under time pressure.
        </li>
        <li>
          <strong>Memory Matrix</strong> is a spatial sequence-recall task in the tradition of block-tapping tests. You watch a sequence of positions and
          reproduce it, forwards or (on expert levels) backwards. It exercises visuospatial working memory.
        </li>
        <li>
          <strong>Pattern Pulse</strong> is an inductive-reasoning task. You infer the rule generating a sequence of shapes, rotations, colours or numbers and
          select the item that fits. It exercises pattern recognition and numerical fluency.
        </li>
        <li>
          <strong>Switch Sprint</strong> is a task-switching task with incongruent stimuli. A rule tells you which feature of a coloured shape matters — and the
          rule keeps changing. It exercises cognitive flexibility, inhibitory control and reaction speed.
        </li>
      </ul>

      <h2>What we don't claim</h2>
      <p>
        We do not claim that Mindlands raises your IQ, improves your memory in daily life, treats or prevents attention disorders, slows cognitive decline, or
        produces any medical outcome. The research on whether gains in games like these transfer to unrelated real-world tasks is mixed and much debated. What
        is reliably true is narrower and still worthwhile: with practice you will get measurably better at these specific tasks, and you can watch that happen
        in your own stats.
      </p>
      <p>
        If you have concerns about attention, memory or cognition, please speak to a qualified clinician. Mindlands is a game, not a diagnostic or therapeutic
        tool.
      </p>

      <h2>How scoring and progression work</h2>
      <p>
        Each game has twelve levels grouped into four tiers (Beginner, Intermediate, Advanced, Expert). Every level has a published target score. Finishing a
        level earns one star; reaching 60% of the target earns two; 90% earns three. XP is awarded for completions, with bonuses for accuracy and stars, and a
        flat replay amount so that grinding a single easy level is never the fastest way up. Completing all twelve levels unlocks an Endless mode where
        difficulty keeps rising.
      </p>
      <p>
        Every puzzle is generated from a seed, so the Daily Challenge gives everyone the identical puzzle, shared links reproduce the same layout, and you can
        replay exactly the board that beat you.
      </p>

      <h2>Privacy by architecture</h2>
      <p>
        There is no server behind Mindlands. Your progress lives in your browser's local storage; you can export it as JSON, import it on another device, or
        wipe it from the <Link to="/settings">settings page</Link>. See the <Link to="/privacy">privacy policy</Link> for the full picture, including how
        advertising may work if it is enabled.
      </p>
    </InfoLayout>
  )
}
