import { playSound } from './engine'
import type { SoundName } from './sounds'

/**
 * Interface sounds from one listener, so every button in the app has one without being wired up.
 * `data-sound="back"` (or any sound name) overrides the choice; `data-sound="none"` opts out.
 */
export function soundForClick(target: EventTarget | null): SoundName | null {
  if (!(target instanceof Element)) return null
  const el = target.closest<HTMLElement>('button, a[href], [data-sound]')
  if (!el || el.closest('[data-board]')) return null // tiles and answers have the game's own sounds
  const chosen = el.closest<HTMLElement>('[data-sound]')?.dataset.sound
  if (chosen) return chosen === 'none' ? null : (chosen as SoundName)
  if (el.matches('.btn-primary, .btn-arcade, .btn-coral')) return 'confirm'
  return el.matches('a') ? 'nav' : 'click'
}

let installed = false
export function installUiSounds() {
  if (installed || typeof document === 'undefined') return
  installed = true
  document.addEventListener('click', (e) => {
    const name = soundForClick(e.target)
    if (name) playSound(name)
  })
  document.addEventListener('change', (e) => {
    const t = e.target
    if (t instanceof HTMLInputElement && t.type === 'checkbox' && !t.closest('[data-sound="none"]')) playSound(t.checked ? 'toggleOn' : 'toggleOff')
  })
}
