import type { GameId } from '@/types'

/**
 * The sound library, as data. Every sound is a handful of short notes synthesised on the spot:
 * no audio files, nothing downloaded.
 *
 * House rules, checked by src/__tests__/audio.test.ts:
 * - Everything sits on a C major pentatonic scale, so any two sounds that overlap still agree.
 * - Effects are under half a second; only rewards run longer, and those are queued one at a time.
 * - Fundamentals stay between 90 Hz and 2.4 kHz, and every note fades in and out (no clicks).
 */

export type Wave = 'sine' | 'triangle'

export interface Note {
  /** Fundamental in Hz. For noise, the centre of the filter band. */
  f: number
  /** Seconds after the sound starts. */
  at?: number
  dur: number
  gain: number
  wave?: Wave | 'noise'
  /** Glide to this frequency over the note. */
  to?: number
  attack?: number
  /** Extra partials as [ratio, level]; they decay faster than the fundamental, like a struck bar. */
  partials?: [number, number][]
  /** How much goes to the shared room reverb, 0..1. */
  room?: number
}

export type SoundName =
  | 'click'
  | 'nav'
  | 'toggleOn'
  | 'toggleOff'
  | 'confirm'
  | 'back'
  | 'count'
  | 'start'
  | 'correct'
  | 'wrong'
  | 'combo'
  | 'timer'
  | 'roundClear'
  | 'levelClear'
  | 'gameOver'
  | 'playback'
  | 'newTarget'
  | 'ruleSwitch'
  | 'star'
  | 'xp'
  | 'achievement'
  | 'unlock'
  | 'best'
  | 'levelUp'
  | 'quest'

export type Rule = 'color' | 'shape' | 'opposite-color' | 'opposite-shape'

export interface SoundParams {
  game?: GameId
  /** Position in a run (combo, sequence step, star number). Raises the pitch, up to a ceiling. */
  step?: number
  rule?: Rule
}

export interface SoundDef {
  kind: 'ui' | 'game' | 'reward'
  /** The same sound won't retrigger within this many ms. */
  cooldown: number
  /** When too much is playing, higher priority wins a slot. */
  priority: number
  notes: (p: SoundParams) => Note[]
}

/* C major pentatonic */
const SCALE = [0, 2, 4, 7, 9]
const C4 = 261.63
/** Degree of the scale above middle C; negative degrees go below. */
export function degree(n: number): number {
  const octave = Math.floor(n / 5)
  return C4 * 2 ** (octave + SCALE[n - octave * 5] / 12)
}

const BELL: [number, number][] = [
  [2, 0.28],
  [3.01, 0.1],
]
const GLASS: [number, number][] = [[2.76, 0.16]]
const WOOD: [number, number][] = [[3.9, 0.22]]

/** Pitch climbs with a run, then holds, so a long combo never turns shrill. */
const climb = (step = 0, max = 7) => Math.min(max, Math.max(0, step))

/** One voice per game: same meaning, different material. */
const CORRECT: Record<GameId, (step: number) => Note[]> = {
  // Clean glass ping
  'focus-finder': (s) => [{ f: degree(5 + climb(s)), dur: 0.2, gain: 0.3, attack: 0.003, partials: GLASS, room: 0.2 }],
  // Marimba bar. The pitch follows the step in the sequence, never the tile's position.
  'memory-matrix': (s) => [{ f: degree(2 + climb(s, 9)), dur: 0.26, gain: 0.36, attack: 0.004, partials: WOOD, room: 0.12 }],
  // Two notes that resolve, like a piece dropping into place
  'pattern-pulse': (s) => [
    { f: degree(2 + climb(s, 5)), dur: 0.16, gain: 0.28, attack: 0.005, wave: 'triangle', room: 0.15 },
    { f: degree(5 + climb(s, 5)), at: 0.085, dur: 0.3, gain: 0.32, attack: 0.005, partials: BELL, room: 0.25 },
  ],
  // Short dry blip that is out of the way before the next trial
  'switch-sprint': (s) => [{ f: degree(4 + climb(s, 6)), dur: 0.12, gain: 0.32, attack: 0.003, wave: 'triangle', partials: WOOD }],
}

const RULE_CUE: Record<Rule, number[]> = {
  // Colour rises, shape falls; the "opposite" rules turn back on themselves.
  color: [2, 5],
  shape: [5, 2],
  'opposite-color': [2, 5, 2],
  'opposite-shape': [5, 2, 5],
}

const arpeggio = (degrees: number[], gap: number, note: Omit<Note, 'f' | 'at'>): Note[] => degrees.map((d, i) => ({ ...note, f: degree(d), at: i * gap }))

export const SOUNDS: Record<SoundName, SoundDef> = {
  /* Interface: quiet, dry and very short */
  click: { kind: 'ui', cooldown: 45, priority: 0, notes: () => [{ f: 620, to: 480, dur: 0.05, gain: 0.15, attack: 0.002 }] },
  nav: {
    kind: 'ui',
    cooldown: 80,
    priority: 0,
    notes: () => [
      { f: degree(3), dur: 0.07, gain: 0.13, attack: 0.004 },
      { f: degree(5), at: 0.045, dur: 0.09, gain: 0.12, attack: 0.004 },
    ],
  },
  back: {
    kind: 'ui',
    cooldown: 80,
    priority: 0,
    notes: () => [
      { f: degree(5), dur: 0.07, gain: 0.12, attack: 0.004 },
      { f: degree(3), at: 0.045, dur: 0.09, gain: 0.13, attack: 0.004 },
    ],
  },
  toggleOn: { kind: 'ui', cooldown: 60, priority: 1, notes: () => [{ f: degree(4), to: degree(7), dur: 0.1, gain: 0.17, attack: 0.004 }] },
  toggleOff: { kind: 'ui', cooldown: 60, priority: 1, notes: () => [{ f: degree(5), to: degree(2), dur: 0.1, gain: 0.17, attack: 0.004 }] },
  confirm: {
    kind: 'ui',
    cooldown: 100,
    priority: 1,
    notes: () => [
      { f: degree(2), dur: 0.09, gain: 0.18, attack: 0.004, wave: 'triangle' },
      { f: degree(5), at: 0.06, dur: 0.18, gain: 0.2, attack: 0.004, wave: 'triangle', room: 0.15 },
    ],
  },

  /* Session */
  count: { kind: 'game', cooldown: 300, priority: 3, notes: () => [{ f: degree(3), dur: 0.13, gain: 0.26, attack: 0.004, partials: WOOD }] },
  start: {
    kind: 'game',
    cooldown: 400,
    priority: 4,
    notes: () => arpeggio([3, 5, 8], 0.07, { dur: 0.26, gain: 0.25, attack: 0.005, partials: BELL, room: 0.25 }),
  },
  timer: { kind: 'game', cooldown: 700, priority: 2, notes: () => [{ f: degree(1), dur: 0.09, gain: 0.2, attack: 0.004, partials: WOOD }] },
  roundClear: {
    kind: 'game',
    cooldown: 300,
    priority: 4,
    notes: () => arpeggio([5, 7, 9], 0.075, { dur: 0.28, gain: 0.24, attack: 0.005, partials: BELL, room: 0.3 }),
  },

  /* Answers */
  correct: { kind: 'game', cooldown: 40, priority: 3, notes: ({ game = 'focus-finder', step = 0 }) => CORRECT[game](step) },
  // A soft, low step down: clear, but not a buzzer
  wrong: {
    kind: 'game',
    cooldown: 120,
    priority: 3,
    notes: () => [
      { f: degree(-3), to: degree(-4), dur: 0.2, gain: 0.34, attack: 0.008, wave: 'triangle' },
      { f: 420, dur: 0.06, gain: 0.09, wave: 'noise', attack: 0.003 },
    ],
  },
  // Replaces the normal hit at 5 and 10 in a row
  combo: {
    kind: 'game',
    cooldown: 300,
    priority: 4,
    notes: ({ step = 5 }) => arpeggio(step >= 10 ? [7, 9, 10, 12] : [5, 7, 9], 0.05, { dur: 0.24, gain: 0.23, attack: 0.004, partials: GLASS, room: 0.35 }),
  },
  playback: {
    kind: 'game',
    cooldown: 60,
    priority: 3,
    notes: ({ step = 0 }) => [{ f: degree(2 + climb(step, 9)), dur: 0.24, gain: 0.26, attack: 0.012, room: 0.2 }],
  },
  newTarget: {
    kind: 'game',
    cooldown: 300,
    priority: 5,
    notes: () => arpeggio([7, 4, 7], 0.08, { dur: 0.16, gain: 0.26, attack: 0.004, partials: GLASS, room: 0.15 }),
  },
  ruleSwitch: {
    kind: 'game',
    cooldown: 200,
    priority: 5,
    notes: ({ rule = 'color' }) => arpeggio(RULE_CUE[rule], 0.095, { dur: 0.17, gain: 0.3, attack: 0.004, wave: 'triangle', partials: WOOD, room: 0.1 }),
  },

  /* Endings */
  levelClear: {
    kind: 'game',
    cooldown: 800,
    priority: 6,
    notes: () => [
      ...arpeggio([0, 2, 3, 5], 0.085, { dur: 0.42, gain: 0.23, attack: 0.006, partials: BELL, room: 0.35 }),
      { f: degree(-5), dur: 0.5, gain: 0.16, attack: 0.02 },
    ],
  },
  // Settles rather than scolds
  gameOver: {
    kind: 'game',
    cooldown: 800,
    priority: 6,
    notes: () => arpeggio([3, 2, 0], 0.15, { dur: 0.36, gain: 0.24, attack: 0.012, wave: 'triangle', room: 0.35 }),
  },

  /* Rewards: queued, so they are heard one after another */
  star: {
    kind: 'game',
    cooldown: 120,
    priority: 4,
    notes: ({ step = 0 }) => [{ f: degree(5 + climb(step, 2) * 2), dur: 0.32, gain: 0.25, attack: 0.003, partials: BELL, room: 0.4 }],
  },
  xp: { kind: 'reward', cooldown: 500, priority: 5, notes: () => arpeggio([3, 4, 5, 7], 0.05, { dur: 0.14, gain: 0.17, attack: 0.004, room: 0.15 }) },
  unlock: {
    kind: 'reward',
    cooldown: 500,
    priority: 5,
    notes: () => [
      { f: 900, dur: 0.05, gain: 0.08, wave: 'noise', attack: 0.003 },
      ...arpeggio([4, 7], 0.1, { dur: 0.34, gain: 0.23, attack: 0.004, partials: BELL, room: 0.3 }).map((n) => ({ ...n, at: (n.at ?? 0) + 0.05 })),
    ],
  },
  best: {
    kind: 'reward',
    cooldown: 500,
    priority: 5,
    notes: () => arpeggio([5, 7, 8, 10], 0.09, { dur: 0.38, gain: 0.22, attack: 0.004, partials: GLASS, room: 0.4 }),
  },
  achievement: {
    kind: 'reward',
    cooldown: 500,
    priority: 6,
    notes: () => [
      ...arpeggio([2, 5], 0.13, { dur: 0.6, gain: 0.23, attack: 0.006, partials: BELL, room: 0.45 }),
      { f: degree(7), at: 0.13, dur: 0.6, gain: 0.15, attack: 0.006, partials: BELL, room: 0.45 },
    ],
  },
  levelUp: {
    kind: 'reward',
    cooldown: 500,
    priority: 6,
    notes: () => [
      ...arpeggio([0, 2, 3, 5, 7], 0.08, { dur: 0.45, gain: 0.21, attack: 0.005, partials: BELL, room: 0.4 }),
      { f: degree(-5), at: 0.32, dur: 0.6, gain: 0.17, attack: 0.02 },
    ],
  },
  quest: {
    kind: 'reward',
    cooldown: 500,
    priority: 7,
    notes: () => [
      ...arpeggio([0, 3, 5], 0.12, { dur: 0.4, gain: 0.21, attack: 0.006, partials: BELL, room: 0.4 }),
      ...[5, 7, 8].map((d) => ({ f: degree(d), at: 0.42, dur: 0.85, gain: 0.14, attack: 0.012, partials: BELL, room: 0.5 })),
    ],
  },
}

export const soundLength = (notes: Note[]) => Math.max(...notes.map((n) => (n.at ?? 0) + n.dur))
