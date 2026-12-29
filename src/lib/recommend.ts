import type { GameId, HistoryEntry, SaveData } from '@/types'
import { GAME_IDS } from '@/types'
import { GAME_TEXT, levelInfo } from '@/games/levels'
import { achievementProgress } from './achievementProgress'
import { ACHIEVEMENT_MAP } from './achievements'
import { recommendedLevel } from './adaptive'
import { addDays, dayOf, daysBetween, todayKey } from './dailyChallenge'
import { highestUnlockedLevel, isEndlessUnlocked, levelKey } from './progression'
import { hashString } from './random'
import { formatPct, formatScore, LEVELS_PER_GAME } from './scoring'

/**
 * What to play next, from this browser's own history. Plain rules, no hidden rating of the player:
 * every pick carries the fact that produced it, and the UI shows it. The same save on the same day
 * always gives the same picks.
 */
export type PickKind = 'explore' | 'step-up' | 'steady' | 'badge' | 'beat-best' | 'balance' | 'return' | 'endless' | 'continue'

export interface Pick {
  kind: PickKind
  gameId: GameId
  /** Null for Endless. */
  level: number | null
  title: string
  /** The recorded fact behind the pick. */
  because: string
  to: string
  score: number
}

const levelOf = (save: SaveData, h: HistoryEntry): number | null =>
  h.mode.kind === 'level'
    ? h.mode.challenge
      ? null
      : h.mode.level
    : h.mode.kind === 'quest'
      ? (save.quests[h.mode.date]?.steps[h.mode.step - 1]?.level ?? null)
      : null

/** Badges earned inside a single game. Broader ones can't point at one level. */
const GAME_BADGES: Record<GameId, string[]> = {
  'focus-finder': ['focus-starter', 'focus-explorer', 'eagle-eye'],
  'memory-matrix': ['memory-explorer', 'memory-master'],
  'pattern-pulse': ['pattern-explorer', 'pattern-hunter'],
  'switch-sprint': ['reflex-explorer', 'rule-switcher'],
}
const EXPLORER_GATES = [3, 6, 9]

/** Levels still to clear for the nearest badge in a game, when it is close. */
function nearBadge(save: SaveData, gameId: GameId): { id: string; levels: number } | null {
  const cleared = (l: number) => (save.levels[levelKey(gameId, l)]?.completions ?? 0) > 0
  let best: { id: string; levels: number } | null = null
  for (const id of GAME_BADGES[gameId]) {
    if (save.achievements[id]) continue
    const p = achievementProgress(save, id)
    if (!p || p.value >= p.target) continue
    const levels = id.endsWith('-explorer') ? Array.from({ length: EXPLORER_GATES[2] }, (_, i) => i + 1).filter((l) => !cleared(l)).length : p.target - p.value
    if (levels >= 1 && levels <= 2 && (!best || levels < best.levels)) best = { id, levels }
  }
  return best
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

function picksFor(save: SaveData, gameId: GameId, today: string): Pick[] {
  const { name, kind } = GAME_TEXT[gameId]
  const make = (k: PickKind, score: number, level: number | null, title: string, because: string): Pick => ({
    kind: k,
    gameId,
    level,
    title,
    because,
    score,
    to: `/play/${gameId}/${level ?? 'endless'}`,
  })
  const all = save.history.filter((h) => h.gameId === gameId)
  if (save.stats.perGame[gameId].plays === 0) return [make('explore', 90, 1, `You haven't explored ${name} yet`, `A different type of challenge: ${kind}.`)]

  const out: Pick[] = []
  const plays = all.filter((h) => levelOf(save, h) !== null)
  const unlocked = highestUnlockedLevel(save, gameId)
  const rec = recommendedLevel(save, gameId)
  const last3 = plays.slice(0, 3)
  const lastLevel = last3[0] ? levelOf(save, last3[0])! : unlocked
  const avg = last3.reduce((a, h) => a + h.accuracy, 0) / Math.max(1, last3.length)

  // Going well: every recent round finished, accurately, and there is a higher level to try.
  // Skip ahead to the newest level when the next one up already has all its stars.
  const oneUp = Math.min(unlocked, lastLevel + 1)
  const next = (save.levels[levelKey(gameId, oneUp)]?.stars ?? 0) === 3 ? unlocked : oneUp
  if (last3.length === 3 && last3.every((h) => h.completed && h.stars >= 2) && avg >= 0.88 && next > lastLevel) {
    out.push(
      make(
        'step-up',
        80,
        next,
        `You've been doing great in ${name}`,
        `${formatPct(avg)} accuracy over your last three rounds. Try level ${next}, ${levelInfo(gameId, next).name}.`,
      ),
    )
  }
  // Rough going at one level: offer the one below, without a judgement attached.
  const sameLevel = plays.filter((h) => levelOf(save, h) === lastLevel).slice(0, 3)
  const unfinished = sameLevel.filter((h) => !h.completed).length
  if (lastLevel > 1 && unfinished >= 2) {
    out.push(
      make(
        'steady',
        76,
        lastLevel - 1,
        `An easier round of ${name}`,
        `Level ${lastLevel} ended early in ${unfinished} of your last ${sameLevel.length} tries. Level ${lastLevel - 1} is a good reset.`,
      ),
    )
  }
  const badge = nearBadge(save, gameId)
  if (badge && unlocked) {
    out.push(
      make(
        'badge',
        70 - badge.levels * 3,
        unlocked,
        `${plural(badge.levels, 'level')} from the ${ACHIEVEMENT_MAP[badge.id].name} badge`,
        `Next up in ${name}: level ${unlocked}, ${levelInfo(gameId, unlocked).name}.`,
      ),
    )
  }
  if (isEndlessUnlocked(save, gameId)) {
    const stage = save.stats.perGame[gameId].bestEndlessStage
    out.push(
      make(
        'endless',
        58,
        null,
        `${name} Endless is open`,
        stage ? `Your furthest run cleared ${plural(stage, 'stage')}.` : 'You cleared all 12 levels, so the game now goes on past them.',
      ),
    )
  }
  // A score worth another go: a cleared level with stars left, most recent first.
  const improvable = Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1)
    .map((l) => ({ l, r: save.levels[levelKey(gameId, l)] }))
    .filter(({ r }) => r && r.completions > 0 && r.bestScore > 0 && r.stars < 3)
    .sort((a, b) => b.r.lastPlayedAt.localeCompare(a.r.lastPlayedAt) || b.l - a.l)[0]
  if (improvable) {
    const { l, r } = improvable
    out.push(
      make(
        'beat-best',
        60,
        l,
        `Ready to beat your previous ${name} score?`,
        `Your best on level ${l} is ${formatScore(r.bestScore)}, with ${plural(r.stars, 'star')}.`,
      ),
    )
  }
  const away = all[0] ? daysBetween(dayOf(all[0].at), today) : null
  if (away !== null && away >= 4)
    out.push(make('return', 56 + Math.min(away, 14), rec.level, `Pick ${name} back up`, `You last played it ${away} days ago. Level ${rec.level} is ready.`))
  const weekAgo = addDays(today, -6)
  const week = save.history.filter((h) => dayOf(h.at) >= weekAgo)
  if (week.length >= 5 && !week.some((h) => h.gameId === gameId)) {
    out.push(make('balance', 64, rec.level, `Mix in some ${name}`, `${week.length} rounds in the past week, none of them ${kind}.`))
  }
  const L = levelInfo(gameId, rec.level)
  const done = (save.levels[levelKey(gameId, rec.level)]?.completions ?? 0) > 0
  out.push(
    make(
      'continue',
      45,
      rec.level,
      `Continue ${name}`,
      done ? `Level ${rec.level}, ${L.name}, is a good one to replay.` : `Next up: level ${rec.level}, ${L.name}.`,
    ),
  )
  return out
}

/** After a rough round: the same game, one level down, or null when that isn't called for. */
export function easierRound(save: SaveData, gameId: GameId, today = todayKey()): Pick | null {
  return picksFor(save, gameId, today).find((p) => p.kind === 'steady') ?? null
}

/** At most one pick per game, best first. `exclude` leaves out the game that was just played. */
export function recommend(save: SaveData, opts: { today?: string; exclude?: GameId; limit?: number } = {}): Pick[] {
  const today = opts.today ?? todayKey()
  const [a, b] = save.history
  return GAME_IDS.filter((g) => g !== opts.exclude)
    .map((g) => {
      // A small daily nudge so ties don't always fall the same way.
      const nudge = (hashString(`${today}-${g}-${save.profile.seed}`) % 100) / 20
      // Variety: step away from a game that was just played, more so after two in a row.
      const tired = a?.gameId === g && daysBetween(dayOf(a.at), today) === 0 ? (b?.gameId === g ? 22 : 8) : 0
      const top = picksFor(save, g, today).sort((x, y) => y.score - x.score)[0]
      return { ...top, score: top.score + nudge - tired }
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, opts.limit ?? GAME_IDS.length)
}
