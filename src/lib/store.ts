import { useSyncExternalStore } from 'react'
import type { GameResult, Preferences, SaveData } from '@/types'
import { configureAudio, playSound, unlockAudio } from './audio'
import { recordResult, type RecordOutcome } from './progression'
import { ownedFrames } from './frames'
import { buildQuest } from './quest'
import type { GameId, PlayerProfile } from '@/types'
import type { ModifierId } from './modifiers'
import { clearSave, createEmptySave, loadSave, persistSave, sanitizeSave, STORAGE_KEY } from './storage'

/**
 * A tiny external store. One source of truth for all player data,
 * persisted to localStorage on every change.
 */

const loaded = loadSave()
let state: SaveData = loaded.data
export const storageInfo = { available: loaded.available, recovered: loaded.recovered }
configureAudio(state.preferences)
// Keep a new player's generated name and seed from the first visit on.
if (loaded.fresh && loaded.available) persistSave(state)

const listeners = new Set<() => void>()
let persistTimer: number | null = null
let dirty = false

function emit() {
  for (const l of listeners) l()
}

function schedulePersist() {
  if (persistTimer !== null) return
  persistTimer = window.setTimeout(() => {
    persistTimer = null
    if (persistSave(state)) dirty = false
    else notifyPersistFailure()
  }, 50)
}

let warnedPersist = false
function notifyPersistFailure() {
  if (warnedPersist) return
  warnedPersist = true
  // Lazy import keeps the store free of UI dependencies at module load.
  void import('@/components/progression/Toasts').then(({ toast }) =>
    toast.push({ kind: 'info', title: 'Progress not saved', body: 'Browser storage is full or blocked. Export a backup from Settings.' }),
  )
}

function setState(next: SaveData) {
  state = next
  dirty = true
  schedulePersist()
  emit()
}

export const store = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  record(result: GameResult): RecordOutcome {
    const outcome = recordResult(state, result)
    setState(outcome.save)
    return outcome
  },
  /** Generate today's quest once and persist it, so steps stay stable for the day. */
  ensureQuest(date: string) {
    if (state.quests[date]) return state.quests[date]
    const q = buildQuest(state, date)
    setState({ ...state, quests: { ...state.quests, [date]: q }, updatedAt: new Date().toISOString() })
    return q
  },
  setProfile(patch: Partial<PlayerProfile>) {
    setState({ ...state, profile: { ...state.profile, ...patch }, updatedAt: new Date().toISOString() })
  },
  markModifiersSeen(mods: ModifierId[], gameId: GameId) {
    const seen = Array.from(new Set([...state.profile.seenModifiers, ...mods]))
    setState({ ...state, profile: { ...state.profile, seenModifiers: seen, activeModifiers: { ...state.profile.activeModifiers, [gameId]: mods } } })
  },
  /** The dashboard has shown what's new, so the next visit starts from here. */
  markSeen() {
    setState({ ...state, profile: { ...state.profile, seenAt: new Date().toISOString(), seenFrames: ownedFrames(state).map((f) => f.id) } })
  },
  markIntroSeen(gameId: GameId) {
    if (state.profile.seenIntros.includes(gameId)) return
    setState({ ...state, profile: { ...state.profile, seenIntros: [...state.profile.seenIntros, gameId] } })
  },
  setPreferences(patch: Partial<Preferences>) {
    const preferences = { ...state.preferences, ...patch }
    configureAudio(preferences)
    // Turning sound on is itself a tap, so audio may start here. The chirp confirms it worked.
    if (patch.sound) void unlockAudio().then(() => playSound('toggleOn'))
    setState({ ...state, preferences, updatedAt: new Date().toISOString() })
  },
  reset() {
    clearSave()
    const fresh = createEmptySave()
    fresh.preferences = { ...state.preferences }
    setState(fresh)
  },
  replace(data: SaveData) {
    configureAudio(data.preferences)
    setState(data)
  },
  flush() {
    if (persistTimer !== null) {
      window.clearTimeout(persistTimer)
      persistTimer = null
    }
    // Only write when this tab actually changed something, so an idle tab never
    // clobbers progress made in another tab.
    if (dirty && persistSave(state)) dirty = false
  },
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => store.flush())
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') store.flush()
  })
  // Keep multiple tabs in sync: adopt changes written by another tab.
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || e.newValue === null) return
    try {
      state = sanitizeSave(JSON.parse(e.newValue))
      dirty = false
      configureAudio(state.preferences)
      emit()
    } catch {
      /* ignore malformed writes from elsewhere */
    }
  })
}

export function useSave(): SaveData {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

export function usePreferences(): Preferences {
  return useSave().preferences
}
