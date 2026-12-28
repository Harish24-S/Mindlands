import { startAmbient, type AmbientHandle } from './ambient'
import { SOUNDS, soundLength, type Note, type SoundName, type SoundParams } from './sounds'

/**
 * Central audio engine. One AudioContext for the whole app, created inside the first tap or key
 * press and never before, so the browser's autoplay rules are followed rather than fought.
 *
 *   note → effects volume ┐
 *   note → room reverb ───┼→ master volume → gentle top-end roll-off → limiter → speakers
 *   ambient → its volume ─┘
 *
 * Nothing here is needed to play: every cue has a visual twin, and if the browser has no Web Audio
 * (or refuses it) each call quietly does nothing.
 */

export interface AudioSettings {
  /** Global switch. Off means silent, whatever else is set. */
  sound: boolean
  volume: number
  effects: boolean
  effectsVolume: number
  ambient: boolean
  ambientVolume: number
}

const MAX_VOICES = 5
const REWARD_GAP_MS = 110
const MAX_QUEUED_REWARDS = 4
/** Release the audio hardware after this long without a sound. */
const IDLE_MS = 20_000
/** If the context takes longer than this to wake, the moment has passed: skip the sound. */
const LATE_MS = 180

interface Voice {
  out: GainNode
  sources: AudioScheduledSourceNode[]
  nodes: AudioNode[]
  priority: number
  startedAt: number
  left: number
}

/** Sliders feel linear when the gain follows a square curve. */
export const toGain = (v: number) => Math.max(0, Math.min(1, v)) ** 2

let settings: AudioSettings = { sound: false, volume: 0.7, effects: true, effectsVolume: 0.8, ambient: false, ambientVolume: 0.4 }
let ctx: AudioContext | null = null
let master: GainNode
let effects: GainNode
let room: ConvolverNode
let ambientBus: GainNode
let ambient: AmbientHandle | null = null
let noise: AudioBuffer | null = null

/** True once the browser has let us start; until then sounds are dropped, not saved up. */
let unlocked = false
let inPlay = false
const voices = new Set<Voice>()
const lastPlayed = new Map<SoundName, number>()
let queue: { name: SoundName; params: SoundParams }[] = []
let queueTimer = 0
let idleTimer = 0

const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
const effectsOn = () => settings.sound && settings.effects && settings.volume > 0 && settings.effectsVolume > 0
const ambientOn = () => settings.sound && settings.ambient && settings.volume > 0 && settings.ambientVolume > 0

/** Safari has shipped a promise-less resume/suspend, and either call may reject. */
function settle(p: Promise<void> | undefined): Promise<void> {
  return Promise.resolve(p).catch(() => undefined)
}

export function buildRoom(c: BaseAudioContext): AudioBuffer {
  const length = Math.floor(c.sampleRate * 0.7)
  const buf = c.createBuffer(2, length, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < length; i++) {
      lp += 0.35 * (Math.random() * 2 - 1 - lp) // dull the tail so it never hisses
      d[i] = lp * (1 - i / length) ** 3
    }
  }
  return buf
}

function buildNoise(c: BaseAudioContext): AudioBuffer {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return buf
}

/** Everything after the master volume. Shared with offline rendering so tests hear what players hear. */
export function buildOutput(c: BaseAudioContext): AudioNode {
  const top = c.createBiquadFilter()
  top.type = 'highshelf'
  top.frequency.value = 5000
  top.gain.value = -8
  const limiter = c.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.knee.value = 10
  limiter.ratio.value = 8
  limiter.attack.value = 0.003
  limiter.release.value = 0.18
  top.connect(limiter)
  limiter.connect(c.destination)
  return top
}

function create(): boolean {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return false
  try {
    ctx = new AC({ latencyHint: 'interactive' })
  } catch {
    return false
  }
  master = ctx.createGain()
  effects = ctx.createGain()
  ambientBus = ctx.createGain()
  room = ctx.createConvolver()
  room.buffer = buildRoom(ctx)
  effects.connect(master)
  room.connect(effects)
  ambientBus.connect(master)
  master.connect(buildOutput(ctx))
  noise = buildNoise(ctx)
  master.gain.value = 0
  ambientBus.gain.value = 0
  effects.gain.value = toGain(settings.effectsVolume)
  return true
}

/** Glide to a value: a jump in gain is an audible click. */
function glide(p: AudioParam, value: number, seconds: number) {
  if (!ctx) return
  const t = ctx.currentTime
  p.cancelScheduledValues(t)
  p.setValueAtTime(p.value, t)
  p.linearRampToValueAtTime(value, t + seconds)
}

function applyLevels(seconds = 0.08) {
  if (!ctx) return
  glide(master.gain, settings.sound ? toGain(settings.volume) : 0, seconds)
  glide(effects.gain, settings.effects ? toGain(settings.effectsVolume) : 0, seconds)
  // The ambient layer steps back while a game is on, so it never competes with a cue.
  glide(ambientBus.gain, ambientOn() ? toGain(settings.ambientVolume) * (inPlay ? 0.35 : 1) : 0, ambientOn() ? 1.2 : 0.3)
}

function syncAmbient() {
  if (!ctx) return
  if (ambientOn() && unlocked && !hidden()) {
    ambient ??= startAmbient(ctx, ambientBus)
  } else if (ambient) {
    ambient.stop()
    ambient = null
  }
}

function touchIdle() {
  clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => {
    if (ctx?.state === 'running' && !voices.size && !ambient) void settle(ctx.suspend())
  }, IDLE_MS)
}

function stopVoice(v: Voice, fade = 0.03) {
  if (!ctx) return
  voices.delete(v)
  const t = ctx.currentTime
  glide(v.out.gain, 0, fade)
  for (const s of v.sources) {
    try {
      s.stop(t + fade + 0.01)
    } catch {
      /* already stopped */
    }
  }
}

/** Build one sound's nodes. Also used for offline rendering, so it takes everything it needs. */
export function schedule(c: BaseAudioContext, notes: Note[], when: number, dry: AudioNode, wet: AudioNode | null, noiseBuffer: AudioBuffer | null) {
  const sources: AudioScheduledSourceNode[] = []
  const nodes: AudioNode[] = []
  for (const n of notes) {
    const start = when + (n.at ?? 0)
    const attack = Math.min(n.attack ?? 0.005, n.dur / 3)
    const layers: [number, number, number][] = [[1, 1, n.dur], ...(n.partials ?? []).map(([r, l]): [number, number, number] => [r, l, n.dur * 0.55])]
    for (const [ratio, level, dur] of layers) {
      const env = c.createGain()
      const peak = n.gain * level
      env.gain.setValueAtTime(0, start)
      env.gain.linearRampToValueAtTime(peak, start + attack)
      env.gain.exponentialRampToValueAtTime(peak * 0.004, start + dur)
      env.gain.linearRampToValueAtTime(0, start + dur + 0.012)
      let src: AudioScheduledSourceNode
      if (n.wave === 'noise') {
        const s = c.createBufferSource()
        s.buffer = noiseBuffer
        const band = c.createBiquadFilter()
        band.type = 'bandpass'
        band.frequency.value = n.f
        band.Q.value = 1.2
        s.connect(band)
        band.connect(env)
        nodes.push(band)
        src = s
      } else {
        const o = c.createOscillator()
        o.type = n.wave ?? 'sine'
        o.frequency.setValueAtTime(n.f * ratio, start)
        if (n.to) o.frequency.exponentialRampToValueAtTime(n.to * ratio, start + dur)
        o.connect(env)
        src = o
      }
      env.connect(dry)
      if (wet && n.room) {
        const send = c.createGain()
        send.gain.value = n.room
        env.connect(send)
        send.connect(wet)
        nodes.push(send)
      }
      src.start(start)
      src.stop(start + dur + 0.02)
      sources.push(src)
      nodes.push(env)
    }
  }
  return { sources, nodes }
}

function trigger(name: SoundName, params: SoundParams) {
  if (!ctx || ctx.state !== 'running') return
  const def = SOUNDS[name]
  if (voices.size >= MAX_VOICES) {
    // Make room by fading the least important (then oldest) sound, or stay silent if this one is it.
    const victim = [...voices].sort((a, b) => a.priority - b.priority || a.startedAt - b.startedAt)[0]
    if (victim.priority > def.priority) return
    stopVoice(victim)
  }
  const out = ctx.createGain()
  const wet = ctx.createGain()
  out.connect(effects)
  wet.connect(room)
  const { sources, nodes } = schedule(ctx, def.notes(params), ctx.currentTime + 0.004, out, wet, noise)
  const voice: Voice = { out, sources, nodes, priority: def.priority, startedAt: ctx.currentTime, left: sources.length }
  voices.add(voice)
  for (const s of sources) {
    s.onended = () => {
      s.onended = null
      s.disconnect()
      if (--voice.left > 0) return
      voices.delete(voice)
      for (const n of nodes) n.disconnect()
      out.disconnect()
      wet.disconnect()
    }
  }
  touchIdle()
  if (import.meta.env.VITE_AUDIO_PROBE)
    (window as unknown as { __sounds?: unknown[] }).__sounds?.push({ name, ...params, t: performance.now(), voices: voices.size })
}

/** Play an effect now. Dropped (never delayed) when sound is off, the tab is hidden or the browser hasn't allowed audio. */
export function playSound(name: SoundName, params: SoundParams = {}) {
  if (!effectsOn() || !ctx || hidden()) return
  const now = performance.now()
  if (now - (lastPlayed.get(name) ?? -Infinity) < SOUNDS[name].cooldown) return
  lastPlayed.set(name, now)
  if (ctx.state === 'running') {
    trigger(name, params)
    return
  }
  // Asleep after a quiet spell: wake it, and play only if that was quick enough to still feel connected.
  void settle(ctx.resume()).then(() => {
    if (performance.now() - now < LATE_MS && effectsOn() && !hidden()) trigger(name, params)
  })
}

/** Play rewards one after another, so an XP gain, a badge and a level-up never land on top of each other. */
export function queueRewards(names: SoundName[], delayMs = 0) {
  if (!effectsOn() || !ctx) return
  queue = [...queue, ...names.map((name) => ({ name, params: {} }))].slice(0, MAX_QUEUED_REWARDS)
  if (!queueTimer) queueTimer = window.setTimeout(nextReward, delayMs)
}
function nextReward() {
  queueTimer = 0
  const item = queue.shift()
  if (!item) return
  playSound(item.name, item.params)
  queueTimer = window.setTimeout(nextReward, soundLength(SOUNDS[item.name].notes(item.params)) * 1000 + REWARD_GAP_MS)
}

/** Drop anything still queued: the player has moved on. */
export function clearRewards() {
  queue = []
  clearTimeout(queueTimer)
  queueTimer = 0
}

export function stopAllSounds() {
  clearRewards()
  for (const v of [...voices]) stopVoice(v)
}

export function setInPlay(on: boolean) {
  if (inPlay === on) return
  inPlay = on
  if (ambient) applyLevels(0.6)
}

export function configureAudio(next: AudioSettings) {
  const silenced = settings.sound && !next.sound
  settings = { ...next }
  if (silenced) clearRewards()
  applyLevels()
  syncAmbient()
  if (silenced) {
    // Let the fade finish, then let go of the hardware.
    window.setTimeout(() => {
      if (settings.sound || !ctx) return
      stopAllSounds()
      if (ctx.state === 'running') void settle(ctx.suspend())
    }, 150)
  }
}

/**
 * Called from inside a real tap or key press. Creates the context the first time, and wakes it again
 * if the system took it away (a phone call, a locked screen, Safari's "interrupted" state).
 */
export function unlockAudio(): Promise<void> {
  const done = Promise.resolve()
  if (!settings.sound) return done
  if (!ctx && !create()) return done
  const c = ctx!
  if (c.state === 'closed') return done
  const ready = () => {
    if (c.state !== 'running') return
    const first = !unlocked
    unlocked = true
    applyLevels(first ? 0.02 : 0.08)
    syncAmbient()
    touchIdle()
  }
  if (c.state === 'running') {
    if (!unlocked) ready()
    return done
  }
  return settle(c.resume()).then(ready)
}

function onVisibility() {
  if (!ctx) return
  if (hidden()) {
    // Nothing plays from a background tab, including sounds already scheduled.
    stopAllSounds()
    if (ambient) {
      ambient.stop()
      ambient = null
    }
    if (ctx.state === 'running') void settle(ctx.suspend())
  } else if (unlocked && settings.sound) {
    // Allowed again without a tap in most browsers; where it isn't, the next tap wakes it.
    void settle(ctx.resume()).then(() => {
      applyLevels()
      syncAmbient()
      touchIdle()
    })
  }
}

let installed = false
/** Attach the global listeners once, at startup. Creates no audio by itself. */
export function installAudio() {
  if (installed || typeof window === 'undefined') return
  installed = true
  // The events browsers accept as a user gesture. Capture phase, so audio is ready before the click's own sound.
  for (const type of ['pointerup', 'touchend', 'keydown', 'click'] as const)
    window.addEventListener(type, () => void unlockAudio(), { capture: true, passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', stopAllSounds)
}

export const audioSupported = () =>
  typeof window !== 'undefined' && Boolean(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)

/** For tests. */
export const audioState = () => ({
  created: ctx !== null,
  state: ctx?.state ?? null,
  unlocked,
  voices: voices.size,
  queued: queue.length,
  ambient: ambient !== null,
})
