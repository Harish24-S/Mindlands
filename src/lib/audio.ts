/**
 * Tiny procedural sound engine built on the Web Audio API.
 * No audio files. Muted unless the player opts in.
 */

type SoundName = 'tap' | 'correct' | 'wrong' | 'tick' | 'start' | 'complete' | 'unlock' | 'levelup' | 'switch'

let ctx: AudioContext | null = null
let enabled = false
let master: GainNode | null = null

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) {
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.18
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function setSoundEnabled(on: boolean) {
  enabled = on
  if (on) ensureCtx()
}

export function isSoundEnabled() {
  return enabled
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 1) {
  if (!ctx || !master) return
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(gain, start + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(g)
  g.connect(master)
  osc.start(start)
  osc.stop(start + dur + 0.02)
}

export function playSound(name: SoundName) {
  if (!enabled) return
  const c = ensureCtx()
  if (!c) return
  const t = c.currentTime
  switch (name) {
    case 'tap':
      tone(520, t, 0.06, 'triangle', 0.5)
      break
    case 'tick':
      tone(880, t, 0.05, 'square', 0.25)
      break
    case 'correct':
      tone(660, t, 0.09, 'triangle', 0.7)
      tone(990, t + 0.07, 0.14, 'triangle', 0.7)
      break
    case 'wrong':
      tone(180, t, 0.18, 'sawtooth', 0.5)
      tone(140, t + 0.05, 0.2, 'sawtooth', 0.4)
      break
    case 'switch':
      tone(440, t, 0.07, 'square', 0.4)
      tone(620, t + 0.06, 0.07, 'square', 0.4)
      tone(440, t + 0.12, 0.09, 'square', 0.4)
      break
    case 'start':
      tone(523, t, 0.12, 'triangle', 0.6)
      tone(784, t + 0.1, 0.18, 'triangle', 0.6)
      break
    case 'complete':
      ;[523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.22, 'triangle', 0.7))
      break
    case 'unlock':
      ;[784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.3, 'sine', 0.6))
      break
    case 'levelup':
      ;[392, 523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.08, 0.35, 'triangle', 0.7))
      break
  }
}
