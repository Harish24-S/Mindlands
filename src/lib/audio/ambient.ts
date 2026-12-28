import { degree } from './sounds'

/**
 * Optional background layer: three soft voices that drift slowly between open chords.
 * It is generated, not looped, and has no beat, melody or build-up — nothing that asks you to keep going.
 */

const CHORDS = [
  [-5, 0, 3],
  [-4, -1, 2],
  [-6, -2, 1],
  [-5, -2, 2],
]
const DRIFT_S = 9

export interface AmbientHandle {
  stop: () => void
}

export function startAmbient(c: AudioContext, out: AudioNode): AmbientHandle {
  const level = c.createGain()
  level.gain.setValueAtTime(0, c.currentTime)
  level.gain.linearRampToValueAtTime(1, c.currentTime + 3)
  const soften = c.createBiquadFilter()
  soften.type = 'lowpass'
  soften.frequency.value = 620
  soften.Q.value = 0.3
  soften.connect(level)
  level.connect(out)

  let chord = 0
  const voices = CHORDS[0].map((d, i) => {
    const osc = c.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = degree(d)
    osc.detune.value = [-4, 3, 0][i]
    const gain = c.createGain()
    gain.gain.value = [0.2, 0.15, 0.11][i]
    // Each voice swells on its own slow cycle, so the texture never repeats exactly.
    const swell = c.createOscillator()
    swell.frequency.value = [0.043, 0.061, 0.037][i]
    const depth = c.createGain()
    depth.gain.value = [0.06, 0.05, 0.05][i]
    swell.connect(depth)
    depth.connect(gain.gain)
    osc.connect(gain)
    gain.connect(soften)
    osc.start()
    swell.start()
    return { osc, gain, swell, depth }
  })

  let timer = 0
  const drift = () => {
    chord = (chord + 1 + Math.floor(Math.random() * (CHORDS.length - 1))) % CHORDS.length
    const t = c.currentTime
    voices.forEach((v, i) => {
      v.osc.frequency.cancelScheduledValues(t)
      v.osc.frequency.setTargetAtTime(degree(CHORDS[chord][i]), t, DRIFT_S / 5)
    })
    timer = window.setTimeout(drift, (14 + Math.random() * 12) * 1000)
  }
  timer = window.setTimeout(drift, 16_000)

  return {
    stop() {
      clearTimeout(timer)
      const t = c.currentTime
      level.gain.cancelScheduledValues(t)
      level.gain.setValueAtTime(level.gain.value, t)
      level.gain.linearRampToValueAtTime(0, t + 0.35)
      voices.forEach((v, i) => {
        v.osc.stop(t + 0.4)
        v.swell.stop(t + 0.4)
        v.osc.onended = () => {
          for (const n of [v.osc, v.gain, v.swell, v.depth]) n.disconnect()
          if (i === 0) {
            soften.disconnect()
            level.disconnect()
          }
        }
      })
    },
  }
}
