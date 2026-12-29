import type { GameId, HistoryEntry, PlayMode, Preferences, QuestRecord, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { emptyProfile, type DifficultyProfile, type SessionSample } from './difficulty'
import { MODIFIER_IDS, type ModifierId } from './modifiers'
import { isValidDateKey } from './dailyChallenge'
import { LEVELS_PER_GAME } from './scoring'

export const STORAGE_KEY = 'mindlands:save'
/** Key used before the rename; read once and migrated forward. */
export const LEGACY_STORAGE_KEY = 'braindash:save'
export const SCHEMA_VERSION = 5
/** History entries kept locally (a busy week is ~100 sessions). */
export const HISTORY_LIMIT = 400

export const DEFAULT_PREFERENCES: Preferences = {
  sound: false,
  volume: 0.7,
  effects: true,
  effectsVolume: 0.8,
  ambient: false,
  ambientVolume: 0.4,
  reduceMotion: false,
  theme: 'dark',
  showKeyboardHints: true,
  skipSeenIntros: true,
}

const level = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback)

const ADJECTIVES = ['Swift', 'Calm', 'Bright', 'Bold', 'Keen', 'Quick', 'Steady', 'Sharp', 'Lucid', 'Nimble', 'Vivid', 'Clever']
const ANIMALS = ['Falcon', 'Otter', 'Lynx', 'Heron', 'Fox', 'Panda', 'Owl', 'Dolphin', 'Ibex', 'Raven', 'Tiger', 'Koala']

/** Friendly local handle, e.g. "Keen Otter #4821". Deterministic from the profile seed. */
export function generateHandle(seed: number): string {
  const a = ADJECTIVES[seed % ADJECTIVES.length]
  const b = ANIMALS[Math.floor(seed / 97) % ANIMALS.length]
  return `${a} ${b} #${String(seed % 10000).padStart(4, '0')}`
}

function newProfileSeed(): number {
  try {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    return buf[0]
  } catch {
    return Math.floor(Math.random() * 0xffffffff) >>> 0
  }
}

function emptyPerGame() {
  return Object.fromEntries(
    GAME_IDS.map((g) => [g, { plays: 0, completions: 0, bestScore: 0, bestEndlessStage: 0, bestEndlessScore: 0, extras: {} }]),
  ) as SaveData['stats']['perGame']
}

export function createEmptySave(now = new Date()): SaveData {
  const iso = now.toISOString()
  return {
    version: SCHEMA_VERSION,
    createdAt: iso,
    updatedAt: iso,
    stats: {
      totalXp: 0,
      gamesCompleted: 0,
      totalPlays: 0,
      totalCorrect: 0,
      totalIncorrect: 0,
      totalTimeMs: 0,
      currentStreak: 0,
      bestStreak: 0,
      lastPlayedDate: null,
      daysPlayed: 0,
      activeDates: [],
      perGame: emptyPerGame(),
    },
    levels: {},
    achievements: {},
    history: [],
    daily: {},
    quests: {},
    weekly: {},
    difficulty: emptyDifficulty(),
    profile: {
      name: generateHandle(seedForProfile()),
      seed: seedForProfile(),
      seenIntros: [],
      warmupDone: false,
      activeModifiers: {},
      seenModifiers: [],
      frame: 'classic',
      seenAt: null,
      seenFrames: [],
    },
    preferences: { ...DEFAULT_PREFERENCES },
  }
}

export function emptyDifficulty(): Record<GameId, DifficultyProfile> {
  return Object.fromEntries(GAME_IDS.map((g) => [g, emptyProfile(g)])) as Record<GameId, DifficultyProfile>
}

let cachedSeed: number | null = null
function seedForProfile(): number {
  if (cachedSeed === null) cachedSeed = newProfileSeed()
  return cachedSeed
}

export function isStorageAvailable(): boolean {
  try {
    const k = '__bd_test__'
    window.localStorage.setItem(k, '1')
    window.localStorage.removeItem(k)
    return true
  } catch {
    return false
  }
}

/** Run schema migrations. Future versions add cases here. */
function migrate(data: Record<string, unknown>): SaveData {
  const version = typeof data.version === 'number' ? data.version : 0
  let d = data
  if (version < 1) {
    d = { ...createEmptySave(), ...d, version: 1 }
  }
  if (version < 2) {
    // v2: quests + profile. Defaults are filled by sanitizeSave.
    d = { ...d, version: 2 }
  }
  if (version < 3) {
    // v3: adaptive difficulty profiles. Defaults are filled by sanitizeSave.
    d = { ...d, version: 3 }
  }
  if (version < 4) {
    // v4: weekly challenges + richer history entries. Defaults are filled by sanitizeSave.
    d = { ...d, version: 4 }
  }
  if (version < 5) {
    // v5: total days played, emblem frames, what's-new marker. Defaults are filled by sanitizeSave.
    d = { ...d, version: 5 }
  }
  return d as unknown as SaveData
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

// Every field below may come from a hand-edited import or a half-written save, so nothing is taken on trust.
const amount = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : fallback)
const whole = (v: unknown) => Math.floor(amount(v))
const share = (v: unknown) => Math.min(1, amount(v))
const starCount = (v: unknown) => Math.min(3, Math.round(amount(v))) as 0 | 1 | 2 | 3
const isTime = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isLevel = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= LEVELS_PER_GAME
const isDay = (v: unknown): v is string => typeof v === 'string' && isValidDateKey(v)

function cleanMode(m: Record<string, unknown>): PlayMode | null {
  if (m.kind === 'endless') return { kind: 'endless' }
  if (m.kind === 'daily' && isDay(m.date)) return { kind: 'daily', date: m.date }
  if (m.kind === 'quest' && isDay(m.date) && whole(m.step) >= 1) return { kind: 'quest', date: m.date, step: whole(m.step) }
  if (m.kind === 'level' && isLevel(m.level))
    return { kind: 'level', level: m.level, ...(m.warmup === true && { warmup: true }), ...(m.challenge === true && { challenge: true }) }
  return null
}

function cleanEntry(h: Record<string, unknown>): HistoryEntry | null {
  const mode = isObj(h.mode) ? cleanMode(h.mode) : null
  if (!mode || typeof h.id !== 'string' || !isTime(h.at) || !GAME_IDS.includes(h.gameId as GameId)) return null
  return {
    id: h.id,
    at: h.at,
    gameId: h.gameId as GameId,
    mode,
    score: amount(h.score),
    accuracy: share(h.accuracy),
    stars: starCount(h.stars),
    xp: amount(h.xp),
    timeMs: amount(h.timeMs),
    completed: Boolean(h.completed),
    isRecord: Boolean(h.isRecord),
    // Left out of older entries on purpose: "unknown" is not the same as zero.
    ...(typeof h.beatBest === 'boolean' && { beatBest: h.beatBest }),
    ...(typeof h.correct === 'number' && { correct: whole(h.correct) }),
    ...(typeof h.incorrect === 'number' && { incorrect: whole(h.incorrect) }),
    ...(typeof h.modifiers === 'number' && { modifiers: whole(h.modifiers) }),
  }
}

/**
 * Validate + repair a parsed save. Unknown or malformed sections fall back to
 * defaults so a partially corrupted save never crashes the app.
 */
export function sanitizeSave(input: unknown): SaveData {
  const base = createEmptySave()
  if (!isObj(input)) return base
  const d = migrate(input)
  const out: SaveData = {
    ...base,
    version: SCHEMA_VERSION,
    createdAt: isTime(d.createdAt) ? d.createdAt : base.createdAt,
    updatedAt: isTime(d.updatedAt) ? d.updatedAt : base.updatedAt,
  }
  if (isObj(d.stats)) {
    const s = d.stats as Record<string, unknown>
    const num = (k: string) => (typeof s[k] === 'number' && Number.isFinite(s[k]) ? (s[k] as number) : 0)
    out.stats = {
      totalXp: Math.max(0, num('totalXp')),
      gamesCompleted: Math.max(0, num('gamesCompleted')),
      totalPlays: Math.max(0, num('totalPlays')),
      totalCorrect: Math.max(0, num('totalCorrect')),
      totalIncorrect: Math.max(0, num('totalIncorrect')),
      totalTimeMs: Math.max(0, num('totalTimeMs')),
      currentStreak: Math.max(0, num('currentStreak')),
      bestStreak: Math.max(0, num('bestStreak')),
      lastPlayedDate: isDay(s.lastPlayedDate) ? s.lastPlayedDate : null,
      activeDates: Array.isArray(s.activeDates) ? (s.activeDates as unknown[]).filter(isDay).slice(-60) : [],
      daysPlayed: 0,
      perGame: emptyPerGame(),
    }
    // Saves from before v5 only have the list of recent days.
    out.stats.daysPlayed = Math.max(Math.floor(num('daysPlayed')), out.stats.activeDates.length)
    if (isObj(s.perGame)) {
      for (const g of GAME_IDS) {
        const pg = (s.perGame as Record<string, unknown>)[g]
        if (isObj(pg)) {
          const n = (k: string) => amount(pg[k])
          out.stats.perGame[g] = {
            plays: n('plays'),
            completions: n('completions'),
            bestScore: n('bestScore'),
            bestEndlessStage: n('bestEndlessStage'),
            bestEndlessScore: n('bestEndlessScore'),
            extras: isObj(pg.extras) ? (Object.fromEntries(Object.entries(pg.extras).filter(([, v]) => typeof v === 'number')) as Record<string, number>) : {},
          }
        }
      }
    }
  }
  if (isObj(d.levels)) {
    for (const [k, v] of Object.entries(d.levels)) {
      if (!isObj(v)) continue
      const [g, lvl] = k.split(':')
      if (!GAME_IDS.includes(g as GameId) || !isLevel(Number(lvl)) || String(Number(lvl)) !== lvl) continue
      const n = (key: string) => amount(v[key])
      const stars = starCount(v.stars)
      out.levels[k] = {
        bestScore: n('bestScore'),
        stars,
        plays: n('plays'),
        completions: n('completions'),
        bestAccuracy: share(v.bestAccuracy),
        bestTimeMs: typeof v.bestTimeMs === 'number' ? amount(v.bestTimeMs) : null,
        lastPlayedAt: isTime(v.lastPlayedAt) ? v.lastPlayedAt : base.updatedAt,
      }
    }
  }
  if (isObj(d.achievements)) {
    for (const [k, v] of Object.entries(d.achievements)) if (isTime(v)) out.achievements[k] = v
  }
  if (Array.isArray(d.history)) {
    out.history = (d.history as unknown[])
      .filter(isObj)
      .map(cleanEntry)
      .filter((h) => h !== null)
      .slice(0, HISTORY_LIMIT)
  }
  if (isObj(d.daily)) {
    for (const [k, v] of Object.entries(d.daily)) {
      if (!isObj(v) || !isDay(k) || !GAME_IDS.includes(v.gameId as GameId)) continue
      out.daily[k] = {
        date: k,
        gameId: v.gameId as GameId,
        bestScore: amount(v.bestScore),
        stars: starCount(v.stars),
        plays: whole(v.plays),
        completedAt: isTime(v.completedAt) ? v.completedAt : null,
        xpAwarded: Boolean(v.xpAwarded),
      }
    }
  }
  if (isObj(d.preferences)) {
    const p = d.preferences
    out.preferences = {
      sound: typeof p.sound === 'boolean' ? p.sound : DEFAULT_PREFERENCES.sound,
      volume: level(p.volume, DEFAULT_PREFERENCES.volume),
      effects: typeof p.effects === 'boolean' ? p.effects : DEFAULT_PREFERENCES.effects,
      effectsVolume: level(p.effectsVolume, DEFAULT_PREFERENCES.effectsVolume),
      ambient: typeof p.ambient === 'boolean' ? p.ambient : DEFAULT_PREFERENCES.ambient,
      ambientVolume: level(p.ambientVolume, DEFAULT_PREFERENCES.ambientVolume),
      reduceMotion: typeof p.reduceMotion === 'boolean' ? p.reduceMotion : DEFAULT_PREFERENCES.reduceMotion,
      theme: 'dark',
      showKeyboardHints: typeof p.showKeyboardHints === 'boolean' ? p.showKeyboardHints : true,
      skipSeenIntros: typeof p.skipSeenIntros === 'boolean' ? p.skipSeenIntros : true,
    }
  }
  if (isObj(d.quests)) {
    for (const [k, v] of Object.entries(d.quests)) {
      if (!isObj(v) || !isDay(k) || !Array.isArray(v.steps)) continue
      const steps = (v.steps as unknown[])
        .filter(isObj)
        .filter((st) => GAME_IDS.includes(st.gameId as GameId) && isLevel(st.level) && typeof st.seed === 'number' && Number.isFinite(st.seed))
        .map((st) => ({
          gameId: st.gameId as GameId,
          level: st.level as number,
          seed: st.seed as number,
          reason: typeof st.reason === 'string' ? st.reason : '',
          score: typeof st.score === 'number' ? amount(st.score) : null,
          stars: starCount(st.stars),
          completedAt: isTime(st.completedAt) ? st.completedAt : null,
        }))
      if (steps.length === 0) continue
      const rec: QuestRecord = { date: k, steps, completedAt: isTime(v.completedAt) ? v.completedAt : null, bonusAwarded: Boolean(v.bonusAwarded) }
      out.quests[k] = rec
    }
  }
  if (isObj(d.weekly)) {
    for (const [k, v] of Object.entries(d.weekly)) {
      if (!isObj(v) || !isDay(k) || !Array.isArray(v.goals)) continue
      const goals = (v.goals as unknown[])
        .filter(isObj)
        .filter((g) => typeof g.id === 'string' && amount(g.target) > 0)
        .map((g) => ({ id: g.id as string, target: g.target as number }))
      if (goals.length === 0) continue
      out.weekly[k] = {
        week: k,
        goals,
        awarded: Array.isArray(v.awarded) ? (v.awarded as unknown[]).filter((x): x is string => typeof x === 'string') : [],
        completedAt: isTime(v.completedAt) ? v.completedAt : null,
        bonusAwarded: Boolean(v.bonusAwarded),
      }
    }
  }
  if (isObj(d.difficulty)) {
    for (const g of GAME_IDS) {
      const dp = (d.difficulty as Record<string, unknown>)[g]
      if (!isObj(dp)) continue
      const num = (x: unknown, fb = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : fb)
      const window: SessionSample[] = Array.isArray(dp.window)
        ? (dp.window as unknown[])
            .filter(isObj)
            .map((w) => ({
              at: typeof w.at === 'string' ? w.at : base.updatedAt,
              level: num(w.level, 1),
              accuracy: Math.max(0, Math.min(1, num(w.accuracy))),
              correct: num(w.correct),
              incorrect: num(w.incorrect),
              completed: Boolean(w.completed),
              timeMs: num(w.timeMs),
              medianResponseMs: typeof w.medianResponseMs === 'number' ? w.medianResponseMs : null,
              extras: isObj(w.extras) ? (Object.fromEntries(Object.entries(w.extras).filter(([, v]) => typeof v === 'number')) as Record<string, number>) : {},
            }))
            .slice(-12)
        : []
      const lc =
        isObj(dp.lastChange) && typeof dp.lastChange.reason === 'string'
          ? { delta: num(dp.lastChange.delta), reason: dp.lastChange.reason, at: typeof dp.lastChange.at === 'string' ? dp.lastChange.at : base.updatedAt }
          : null
      out.difficulty[g] = {
        gameId: g,
        tune: Math.max(-6, Math.min(6, Math.round(num(dp.tune)))),
        window,
        sinceAdjust: num(dp.sinceAdjust),
        totalSessions: num(dp.totalSessions),
        baselineMedianMs: typeof dp.baselineMedianMs === 'number' ? dp.baselineMedianMs : null,
        lastChange: lc,
      }
    }
  }
  if (isObj(d.profile)) {
    const pr = d.profile
    const seed = typeof pr.seed === 'number' && Number.isFinite(pr.seed) ? pr.seed >>> 0 : out.profile.seed
    out.profile = {
      seed,
      name: typeof pr.name === 'string' && pr.name.trim() ? pr.name.trim().slice(0, 24) : generateHandle(seed),
      seenIntros: Array.isArray(pr.seenIntros) ? (pr.seenIntros as unknown[]).filter((g): g is GameId => GAME_IDS.includes(g as GameId)) : [],
      warmupDone: Boolean(pr.warmupDone),
      activeModifiers: isObj(pr.activeModifiers)
        ? (Object.fromEntries(
            Object.entries(pr.activeModifiers)
              .filter(([g, v]) => GAME_IDS.includes(g as GameId) && Array.isArray(v))
              .map(([g, v]) => [g, (v as unknown[]).filter((m): m is ModifierId => MODIFIER_IDS.includes(m as ModifierId))]),
          ) as Partial<Record<GameId, ModifierId[]>>)
        : {},
      seenModifiers: Array.isArray(pr.seenModifiers)
        ? (pr.seenModifiers as unknown[]).filter((m): m is ModifierId => MODIFIER_IDS.includes(m as ModifierId))
        : [],
      frame: typeof pr.frame === 'string' ? pr.frame : 'classic',
      seenAt: typeof pr.seenAt === 'string' && !Number.isNaN(Date.parse(pr.seenAt)) ? pr.seenAt : null,
      seenFrames: Array.isArray(pr.seenFrames) ? (pr.seenFrames as unknown[]).filter((f): f is string => typeof f === 'string') : [],
    }
  }
  return out
}

export interface LoadResult {
  data: SaveData
  /** true when nothing could be loaded and a fresh save was created */
  fresh: boolean
  /** true when stored JSON was corrupted and repaired/replaced */
  recovered: boolean
  available: boolean
}

export function loadSave(): LoadResult {
  if (typeof window === 'undefined' || !isStorageAvailable()) {
    return { data: createEmptySave(), fresh: true, recovered: false, available: false }
  }
  let raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    // Migrate progress saved under the old product name (Mindlands → Mindlands).
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (legacy) {
      raw = legacy
      try {
        window.localStorage.setItem(STORAGE_KEY, legacy)
        window.localStorage.removeItem(LEGACY_STORAGE_KEY)
      } catch {
        /* keep reading from the legacy key if the move fails */
      }
    }
  }
  if (!raw) return { data: createEmptySave(), fresh: true, recovered: false, available: true }
  try {
    const parsed = JSON.parse(raw)
    return { data: sanitizeSave(parsed), fresh: false, recovered: false, available: true }
  } catch {
    // Keep a copy of the corrupted blob for the user, then start fresh.
    try {
      window.localStorage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, raw)
    } catch {
      /* ignore */
    }
    return { data: createEmptySave(), fresh: true, recovered: true, available: true }
  }
}

export function persistSave(data: SaveData): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

export function exportSaveJson(data: SaveData): string {
  return JSON.stringify({ app: 'Mindlands', exportedAt: new Date().toISOString(), save: data }, null, 2)
}

export function parseImportJson(text: string): SaveData {
  const parsed = JSON.parse(text)
  const candidate = isObj(parsed) && isObj(parsed.save) ? parsed.save : parsed
  if (!isObj(candidate) || !('stats' in candidate)) throw new Error('This file does not look like a Mindlands export.')
  return sanitizeSave(candidate)
}
