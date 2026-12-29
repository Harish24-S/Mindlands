import { Link, Navigate, useParams } from 'react-router-dom'
import { Play } from 'lucide-react'
import { AsideCard, InfoLayout } from '@/components/layout/InfoLayout'
import { usePageMeta } from '@/hooks/usePageMeta'
import { cn } from '@/lib/cn'
import { TIER_COLORS, formatScore } from '@/lib/scoring'
import { ACCENT_CLASSES, GAME_LIST } from '@/games/registry'
import type { GameId } from '@/types'

const SEO: Record<GameId, { title: string; description: string; intro: string; tips: string[]; faq: { q: string; a: string }[] }> = {
  'focus-finder': {
    title: 'Focus Finder — Attention & Visual Search Game',
    description:
      'Focus Finder is a free visual-search game: find every target among look-alike distractors before the clock runs out. 12 levels, combos and personal bests.',
    intro: 'A fast visual-search game. Hold a target in mind, scan a crowded grid, and tap every match before the timer empties.',
    tips: [
      'Scan in a fixed pattern — rows left to right, or a spiral — instead of jumping to whatever catches your eye. Systematic scanning beats random darting on dense grids.',
      'On conjunction levels (same colour OR same shape), decide which feature is rarer and filter by that first.',
      'A wrong tap costs 50 and your combo. If you are unsure, finish the obvious targets first and come back.',
      'Dual-target rounds reward alternating: sweep once for target A, once for target B, rather than checking each tile against both.',
    ],
    faq: [
      {
        q: 'What happens if time runs out?',
        a: 'The round ends, missed targets are highlighted briefly, and the next round begins. You lose that round’s time bonus, and the missed targets count against your accuracy. Find at least 4 in 10 overall to clear the level.',
      },
      {
        q: 'Why do tiles look so similar at higher levels?',
        a: 'That is the point of visual search: the harder it is to tell targets from distractors, the more selective attention is doing the work.',
      },
    ],
  },
  'memory-matrix': {
    title: 'Memory Matrix — Sequence Recall Memory Game',
    description:
      'Memory Matrix is a free sequence-recall game: watch tiles light up and repeat the path. Grids grow to 6×6, playback speeds up, expert levels run backwards.',
    intro: 'A spatial sequence-recall game. Watch a path of lights, then retrace it exactly — forwards on most levels, backwards on the hardest.',
    tips: [
      'Chunk the sequence into groups of two or three positions and give each chunk a shape ("corner, middle, down").',
      'Trace the path with your eyes during playback; many players find motor rehearsal easier than holding abstract positions.',
      'On reverse levels, rehearse the sequence backwards during the short gap before input instead of recalling it forwards and flipping it.',
      'Speed matters a little (up to +60%), accuracy matters a lot — a mistake forfeits the round and a life, and the next round stays at the same length rather than growing.',
    ],
    faq: [
      {
        q: 'Why can’t I pause during playback?',
        a: 'Pausing mid-sequence would reset what you had memorised, so the pause button is disabled while tiles are lighting up. You can pause during input.',
      },
      {
        q: 'What is “visual noise”?',
        a: 'From level 7, unrelated tiles flicker faintly while the sequence plays. Only the bright cyan tiles are part of the sequence.',
      },
    ],
  },
  'pattern-pulse': {
    title: 'Pattern Pulse — Pattern Recognition Game',
    description:
      'Pattern Pulse is a free pattern-recognition game: find the rule behind shape, colour, rotation and number sequences. Every puzzle has exactly one answer.',
    intro: 'A reasoning game built from curated puzzle templates. Infer the rule, fill the gap, and read the explanation after every answer.',
    tips: [
      'Look for what changes and what stays the same. If only colour changes, the rule is about colour; if two things change, there may be two independent rules.',
      'For number sequences, write the differences in your head. Constant differences mean addition; growing differences mean a second-order rule; ratios mean multiplication.',
      'Interleaved sequences (1, 10, 2, 20, 3, ?) are two sequences braided together — read every other item.',
      'The four options are built to be plausible. Check your candidate against the whole sequence, not just the last item.',
    ],
    faq: [
      {
        q: 'Could a puzzle have two valid answers?',
        a: 'No. Puzzles come from templates with a single generating rule, the correct item is always present once, and the distractors are always different items. There is one answer among the choices.',
      },
      {
        q: 'Are the puzzles random?',
        a: 'They are generated from a seed, so a level’s puzzles are reproducible. Retry gives you a fresh set; "Replay same puzzle" gives you the identical set.',
      },
    ],
  },
  'switch-sprint': {
    title: 'Switch Sprint — Reaction & Task-Switching Game',
    description:
      'Switch Sprint is a free reaction game about rule switching: match the colour, match the shape or pick the opposite — and keep up when the rule flips.',
    intro: 'A task-switching game. A rule tells you which feature of a coloured shape matters; respond fast, and faster still when the rule flips.',
    tips: [
      'Say the active rule to yourself at every switch ("colour… colour… shape!"). Verbalising the rule is the simplest way to beat the pull of the previous one.',
      'Ignore the feature that doesn’t matter. Under the shape rule, the stimulus colour is pure distraction.',
      'For opposite rules, memorise the two pairs rather than working them out each time: Violet↔Amber, Cyan↔Coral; Circle↔Square, Triangle↔Star.',
      'When buttons rearrange every trial, read the buttons before the stimulus appears — the brief cue screen gives you a head start.',
    ],
    faq: [
      {
        q: 'What does “rule hidden” mean?',
        a: 'On brief-cue levels the rule is shown only when it changes, then hidden. You have to hold it in memory until the next switch.',
      },
      {
        q: 'What counts as a timeout?',
        a: 'Not answering before the ring empties. It costs 25 points and breaks your combo, but counts as a single mistake like a wrong answer.',
      },
    ],
  },
}

export function GameGuidePage() {
  const { slug } = useParams()
  const game = GAME_LIST.find((g) => g.slug === slug)
  const seo = game ? SEO[game.id as GameId] : null
  usePageMeta({ title: seo?.title ?? 'Game', description: seo?.description, path: `/games/${slug}` })
  if (!game || !seo) return <Navigate to="/games" replace />
  const accent = ACCENT_CLASSES[game.accent]
  const Icon = game.icon
  return (
    <InfoLayout
      eyebrow={game.category}
      title={game.name}
      intro={seo.intro}
      crumbs={[
        { to: '/games', label: 'Games' },
        { to: `/games/${game.slug}`, label: game.name },
      ]}
      aside={
        <>
          <AsideCard title="Play now">
            <div className={cn('rounded-2xl p-4 mb-3 bg-gradient-to-br text-white flex items-center gap-3', accent.gradient)}>
              <Icon size={28} />
              <div>
                <div className="font-display font-bold">{game.name}</div>
                <div className="text-xs text-white/80">12 levels · Endless</div>
              </div>
            </div>
            <Link to={`/play/${game.id}`} className="btn-primary w-full">
              <Play size={16} className="fill-white" /> Open level map
            </Link>
          </AsideCard>
          <AsideCard title="Practises">
            <ul className="text-sm space-y-1">
              {game.practises.map((p: string) => (
                <li key={p} className="text-ink-200">
                  • {p}
                </li>
              ))}
            </ul>
          </AsideCard>
          <AsideCard title="Other games">
            <ul className="text-sm space-y-1.5">
              {GAME_LIST.filter((g) => g.id !== game.id).map((g) => (
                <li key={g.id}>
                  <Link to={`/games/${g.slug}`} className="inline-flex items-center min-h-8 phone:min-h-11 text-white hover:text-cyan-300">
                    {g.name}
                  </Link>
                </li>
              ))}
            </ul>
          </AsideCard>
        </>
      }
    >
      <h2>How it works</h2>
      <p>{game.description}</p>
      <ol>
        {game.howToPlay.map((s: string, i: number) => (
          <li key={i}>{s}</li>
        ))}
      </ol>

      <h2>Scoring</h2>
      <ul>
        {game.scoring.map((s: string, i: number) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      {game.keyboard && (
        <p>
          <strong>Keyboard:</strong> {game.keyboard.join('; ')}; Escape pauses.
        </p>
      )}

      <h2>The twelve levels</h2>
      <p>Difficulty is configuration-driven: each level changes a few parameters rather than inventing new rules. Here is exactly what changes.</p>
      <div className="not-prose -mx-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-ink-400">
              <th className="py-2 px-2">Lv</th>
              <th className="py-2 px-2 phone:hidden">Tier</th>
              <th className="py-2 px-2">Name</th>
              <th className="py-2 px-2 phone:hidden">What changes</th>
              <th className="py-2 px-2 text-right">3★ target</th>
            </tr>
          </thead>
          <tbody>
            {game.levels.map((l: { level: number; tier: keyof typeof TIER_COLORS; name: string; summary: string; targetScore: number }) => (
              <tr key={l.level} className="border-t border-white/[0.06]">
                <td className="py-2 px-2 font-display font-bold text-white">{l.level}</td>
                <td className="py-2 px-2 phone:hidden">
                  <span className={cn('chip text-xs', TIER_COLORS[l.tier])}>{l.tier}</span>
                </td>
                <td className="py-2 px-2 text-white">
                  {l.name}
                  <span className="hidden phone:block text-ink-200 mt-0.5">{l.summary}</span>
                </td>
                <td className="py-2 px-2 text-ink-300 phone:hidden">{l.summary}</td>
                <td className="py-2 px-2 text-right tabular-nums text-amber-300">{formatScore(l.targetScore)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Strategy tips</h2>
      <ul>
        {seo.tips.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>

      <h2>What this game practises — and what it doesn't</h2>
      <p>
        {game.name} contains a {game.category.toLowerCase()} task. With repetition you should expect to get faster and more accurate at <em>this task</em>. We
        make no claim that those gains transfer to unrelated activities, raise IQ, or have any medical effect. If you enjoy the challenge and like watching your
        own numbers improve, that is the honest pitch.
      </p>

      <h2>Frequently asked</h2>
      {seo.faq.map((f) => (
        <div key={f.q}>
          <h3>{f.q}</h3>
          <p>{f.a}</p>
        </div>
      ))}
      <p>
        <Link to={`/play/${game.id}`} className="btn-primary no-underline mt-2">
          <Play size={16} className="fill-white" /> Play {game.name}
        </Link>
      </p>
    </InfoLayout>
  )
}
