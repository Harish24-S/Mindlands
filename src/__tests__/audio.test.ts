import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SOUNDS, degree, soundLength, type Rule, type SoundName, type SoundParams } from '@/lib/audio/sounds'
import { createEmptySave, sanitizeSave } from '@/lib/storage'
import { GAME_IDS } from '@/types'

const NAMES = Object.keys(SOUNDS) as SoundName[]
const RULES: Rule[] = ['color', 'shape', 'opposite-color', 'opposite-shape']

/** Every variation a sound can take. */
function variants(name: SoundName): SoundParams[] {
  if (name === 'correct') return GAME_IDS.flatMap((game) => [0, 3, 9, 50].map((step) => ({ game, step })))
  if (name === 'ruleSwitch') return RULES.map((rule) => ({ rule }))
  return [0, 5, 10, 50].map((step) => ({ step }))
}

describe('sound library', () => {
  it('keeps every note inside a comfortable range with a soft start', () => {
    for (const name of NAMES)
      for (const p of variants(name))
        for (const n of SOUNDS[name].notes(p)) {
          expect(n.f, name).toBeGreaterThanOrEqual(90)
          expect(n.f, name).toBeLessThanOrEqual(2400)
          expect(n.gain, name).toBeLessThanOrEqual(0.4)
          expect(n.attack ?? 0.005, name).toBeGreaterThanOrEqual(0.002)
        }
  })
  it('keeps effects short; only rewards and endings may run on', () => {
    for (const name of NAMES)
      for (const p of variants(name)) {
        const max = SOUNDS[name].kind === 'ui' ? 0.25 : SOUNDS[name].kind === 'reward' ? 1.4 : ['levelClear', 'gameOver'].includes(name) ? 0.75 : 0.5
        expect(soundLength(SOUNDS[name].notes(p)), name).toBeLessThanOrEqual(max)
      }
  })
  it('gives each game its own correct sound and each rule its own cue', () => {
    expect(new Set(GAME_IDS.map((game) => JSON.stringify(SOUNDS.correct.notes({ game, step: 0 })))).size).toBe(4)
    expect(new Set(RULES.map((rule) => JSON.stringify(SOUNDS.ruleSwitch.notes({ rule })))).size).toBe(4)
  })
  it('climbs with a combo, then holds', () => {
    const f = (step: number) => SOUNDS.correct.notes({ game: 'focus-finder', step })[0].f
    expect(f(3)).toBeGreaterThan(f(0))
    expect(f(50)).toBe(f(7))
  })
  it('has the scale right', () => {
    expect(degree(5)).toBeCloseTo(523.26, 1)
    expect(degree(-5)).toBeCloseTo(130.8, 1)
  })
})

describe('sound preferences', () => {
  it('is silent by default, ambient included', () => {
    expect(createEmptySave().preferences).toMatchObject({ sound: false, effects: true, ambient: false })
  })
  it('upgrades an older save and repairs bad values', () => {
    const old = JSON.parse(JSON.stringify(createEmptySave()))
    old.preferences = { sound: true, reduceMotion: false, theme: 'dark', showKeyboardHints: true }
    expect(sanitizeSave(old).preferences).toMatchObject({ sound: true, volume: 0.7, effects: true, effectsVolume: 0.8, ambient: false, ambientVolume: 0.4 })
    old.preferences.volume = 7
    old.preferences.effectsVolume = 'loud'
    old.preferences.ambientVolume = -1
    expect(sanitizeSave(old).preferences).toMatchObject({ volume: 1, effectsVolume: 0.8, ambientVolume: 0 })
  })
})

/* ---- Engine, against a fake AudioContext ---- */

class Param {
  value = 0
  setValueAtTime(v: number) {
    this.value = v
  }
  linearRampToValueAtTime(v: number) {
    this.value = v
  }
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
  cancelScheduledValues() {}
}
let live = 0
class FakeNode {
  gain = new Param()
  frequency = new Param()
  detune = new Param()
  Q = new Param()
  threshold = new Param()
  knee = new Param()
  ratio = new Param()
  attack = new Param()
  release = new Param()
  type = ''
  buffer: unknown = null
  onended: (() => void) | null = null
  links = 0
  connect() {
    if (!this.links++) live++
  }
  disconnect() {
    if (this.links) live--
    this.links = 0
  }
  start() {}
  stop(at = 0) {
    setTimeout(() => this.onended?.(), Math.max(0, at - FakeContext.last!.currentTime) * 1000)
  }
}
class FakeContext {
  static last: FakeContext | null = null
  static made = 0
  /** What resume() does: 'ok', 'refuse' (autoplay blocked) or 'void' (old Safari returns nothing). */
  static mode: 'ok' | 'refuse' | 'void' = 'ok'
  state = 'suspended'
  sampleRate = 8000
  destination = new FakeNode()
  t0 = Date.now()
  constructor() {
    FakeContext.last = this
    FakeContext.made++
  }
  get currentTime() {
    return (Date.now() - this.t0) / 1000
  }
  resume() {
    if (FakeContext.mode === 'refuse') return Promise.reject(new Error('NotAllowedError'))
    this.state = 'running'
    return FakeContext.mode === 'void' ? undefined : Promise.resolve()
  }
  suspend() {
    this.state = 'suspended'
    return Promise.resolve()
  }
  createBuffer(_: number, n: number) {
    return { getChannelData: () => new Float32Array(n) }
  }
  createGain = () => new FakeNode()
  createOscillator = () => new FakeNode()
  createBiquadFilter = () => new FakeNode()
  createConvolver = () => new FakeNode()
  createDynamicsCompressor = () => new FakeNode()
  createBufferSource = () => new FakeNode()
}

const ON = { sound: true, volume: 0.7, effects: true, effectsVolume: 0.8, ambient: false, ambientVolume: 0.4 }

describe('audio engine', () => {
  let doc: EventTarget & { visibilityState: string }
  let win: EventTarget & Record<string, unknown>
  let engine: typeof import('@/lib/audio/engine')
  const tap = async () => {
    win.dispatchEvent(new Event('pointerup'))
    await vi.advanceTimersByTimeAsync(1)
  }
  const hide = async (hidden: boolean) => {
    doc.visibilityState = hidden ? 'hidden' : 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(1)
  }

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.resetModules()
    live = 0
    FakeContext.made = 0
    FakeContext.last = null
    FakeContext.mode = 'ok'
    doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
    win = Object.assign(new EventTarget(), { AudioContext: FakeContext, setTimeout: (f: () => void, ms?: number) => setTimeout(f, ms) }) as never
    vi.stubGlobal('window', win)
    vi.stubGlobal('document', doc)
    engine = await import('@/lib/audio/engine')
    engine.installAudio()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('never creates a context before the first tap', async () => {
    engine.configureAudio(ON)
    engine.playSound('click')
    engine.queueRewards(['xp'])
    await vi.advanceTimersByTimeAsync(2000)
    expect(FakeContext.made).toBe(0)
    await tap()
    engine.playSound('click')
    expect(FakeContext.made).toBe(1)
    expect(engine.audioState().voices).toBe(1)
  })
  it('creates nothing at all while sound is off', async () => {
    await tap()
    engine.playSound('correct')
    expect(FakeContext.made).toBe(0)
  })
  it('stays quiet without errors when the browser refuses, then works on a later tap', async () => {
    FakeContext.mode = 'refuse'
    engine.configureAudio(ON)
    await tap()
    engine.playSound('correct')
    await vi.advanceTimersByTimeAsync(5)
    expect(engine.audioState().voices).toBe(0)
    FakeContext.mode = 'ok'
    await tap()
    engine.playSound('roundClear')
    expect(engine.audioState().voices).toBe(1)
  })
  it('works with a Safari-style context: prefixed, promise-less, interrupted', async () => {
    delete win.AudioContext
    win.webkitAudioContext = FakeContext
    FakeContext.mode = 'void'
    engine.configureAudio(ON)
    await tap()
    engine.playSound('correct')
    expect(engine.audioState().voices).toBe(1)
    FakeContext.last!.state = 'interrupted'
    await tap()
    expect(FakeContext.last!.state).toBe('running')
    expect(FakeContext.made).toBe(1)
  })
  it('does nothing in a browser with no Web Audio', async () => {
    delete win.AudioContext
    engine.configureAudio(ON)
    await tap()
    expect(() => engine.playSound('correct')).not.toThrow()
    expect(engine.audioSupported()).toBe(false)
  })
  it('releases every node after sounds finish', async () => {
    engine.configureAudio(ON)
    await tap()
    const idle = live
    for (let i = 0; i < 40; i++) {
      engine.playSound(NAMES[i % NAMES.length], { step: i })
      await vi.advanceTimersByTimeAsync(90)
    }
    await vi.advanceTimersByTimeAsync(3000)
    expect(engine.audioState().voices).toBe(0)
    expect(live).toBe(idle)
  })
  it('caps simultaneous sounds, and rapid repeats of one sound', async () => {
    engine.configureAudio(ON)
    await tap()
    for (let i = 0; i < 20; i++) engine.playSound('wrong')
    expect(engine.audioState().voices).toBe(1)
    for (const n of NAMES) engine.playSound(n)
    expect(engine.audioState().voices).toBeLessThanOrEqual(5)
  })
  it('plays queued rewards one at a time and drops them when the player leaves', async () => {
    engine.configureAudio(ON)
    await tap()
    engine.queueRewards(['xp', 'achievement', 'quest'], 100)
    let most = 0
    let heard = 0
    let before = 0
    for (let i = 0; i < 400; i++) {
      await vi.advanceTimersByTimeAsync(10)
      const v = engine.audioState().voices
      if (v > before) heard++
      before = v
      most = Math.max(most, v)
    }
    expect(most).toBe(1)
    expect(heard).toBe(3)
    engine.queueRewards(['xp', 'best'], 50)
    engine.clearRewards()
    await vi.advanceTimersByTimeAsync(2000)
    expect(engine.audioState()).toMatchObject({ voices: 0, queued: 0 })
  })
  it('goes silent in a background tab and comes back', async () => {
    engine.configureAudio({ ...ON, ambient: true })
    await tap()
    expect(engine.audioState().ambient).toBe(true)
    engine.playSound('levelClear')
    engine.queueRewards(['xp'], 200)
    await hide(true)
    expect(engine.audioState()).toMatchObject({ state: 'suspended', voices: 0, queued: 0, ambient: false })
    engine.playSound('correct')
    await vi.advanceTimersByTimeAsync(1000)
    expect(engine.audioState().voices).toBe(0)
    await hide(false)
    expect(engine.audioState()).toMatchObject({ state: 'running', ambient: true })
  })
  it('mutes everything at once, and ambient is separate from effects', async () => {
    engine.configureAudio({ ...ON, ambient: true, effects: false })
    await tap()
    engine.playSound('correct')
    expect(engine.audioState()).toMatchObject({ voices: 0, ambient: true })
    engine.configureAudio({ ...ON, ambient: true, sound: false })
    await vi.advanceTimersByTimeAsync(300)
    expect(engine.audioState()).toMatchObject({ voices: 0, ambient: false, state: 'suspended' })
  })
  it('lets the audio hardware sleep when idle and wakes for the next sound', async () => {
    engine.configureAudio(ON)
    await tap()
    engine.playSound('click')
    await vi.advanceTimersByTimeAsync(25_000)
    expect(engine.audioState().state).toBe('suspended')
    engine.playSound('correct')
    await vi.advanceTimersByTimeAsync(1)
    expect(engine.audioState()).toMatchObject({ state: 'running', voices: 1 })
  })
})
