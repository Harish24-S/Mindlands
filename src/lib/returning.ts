import type { SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { ACHIEVEMENT_MAP } from './achievements'
import { dayOf, daysBetween, todayKey } from './dailyChallenge'
import { FRAMES, ownsFrame } from './frames'
import { formatWeekRange } from './weekly'
import { WORLDS } from './worlds'

/** How much of the dashboard to show. Features appear once there is something in them. */
export type HomeStage = 'new' | 'early' | 'full'
export function homeStage(save: SaveData): HomeStage {
  return save.stats.totalPlays === 0 ? 'new' : save.stats.totalPlays < 4 ? 'early' : 'full'
}

export const SESSION_GAP_MS = 30 * 60_000

export interface Session {
  plays: number
  games: number
  xp: number
  stars: number
  bests: number
  timeMs: number
}

/** The run of plays that is still going: each one started within half an hour of the next. */
export function currentSession(save: SaveData, now = Date.now()): Session | null {
  const run = []
  let next = now
  for (const h of save.history) {
    const at = Date.parse(h.at)
    if (!(next - at <= SESSION_GAP_MS)) break
    run.push(h)
    next = at - h.timeMs
  }
  if (!run.length) return null
  return {
    plays: run.length,
    games: new Set(run.map((h) => h.gameId)).size,
    xp: run.reduce((a, h) => a + h.xp, 0),
    stars: run.reduce((a, h) => a + h.stars, 0),
    bests: run.filter((h) => h.beatBest).length,
    timeMs: run.reduce((a, h) => a + h.timeMs, 0),
  }
}

/** Long enough that the results screen mentions stopping is fine. */
export const isGoodStop = (s: Session) => s.plays >= 5 || s.timeMs >= 12 * 60_000

export const daysAway = (save: SaveData, today = todayKey()): number => (save.history[0] ? Math.max(0, daysBetween(dayOf(save.history[0].at), today)) : 0)

export interface NewItem {
  kind: 'badge' | 'location' | 'frame' | 'remix'
  id: string
  label: string
  title: string
  to: string
}

/** Badges, places and frames gained since the dashboard was last seen. Empty on a first visit. */
export function whatsNew(save: SaveData, since: string | null, seenFrames: string[]): NewItem[] {
  if (!since) return []
  const items: NewItem[] = []
  for (const f of FRAMES) {
    if (f.target > 0 && ownsFrame(save, f) && !seenFrames.includes(f.id))
      items.push({ kind: 'frame', id: f.id, label: 'New emblem frame', title: f.name, to: '/profile#frames' })
  }
  for (const w of Object.values(save.weekly)) {
    if (w.completedAt && w.completedAt > since)
      items.push({ kind: 'remix', id: w.week, label: 'Weekly Remix open', title: formatWeekRange(w.week), to: '/progress#weekly' })
  }
  const recent = save.history.filter((h) => h.at > since && h.completed)
  for (const g of GAME_IDS) {
    for (const loc of WORLDS[g].locations) {
      const gate = loc.from - 1
      if (gate < 1) continue
      const clears = recent.filter(
        (h) =>
          h.gameId === g &&
          (h.mode.kind === 'level' ? h.mode.level === gate : h.mode.kind === 'quest' && save.quests[h.mode.date]?.steps[h.mode.step - 1]?.level === gate),
      ).length
      // It opened since the last visit only if every clear of its gate level is that recent.
      if (clears > 0 && clears === save.levels[`${g}:${gate}`]?.completions)
        items.push({ kind: 'location', id: `${g}-${loc.index}`, label: 'New location', title: loc.name, to: `/worlds/${g}` })
    }
  }
  for (const [id, at] of Object.entries(save.achievements).sort((a, b) => b[1].localeCompare(a[1]))) {
    if (at > since && ACHIEVEMENT_MAP[id]) items.push({ kind: 'badge', id, label: 'New badge', title: ACHIEVEMENT_MAP[id].name, to: '/progress#badges' })
  }
  return items
}
