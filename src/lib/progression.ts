import type { GameId, GameResult, HistoryEntry, SaveData } from '@/types'
import { evaluateAchievements, type AchievementContext } from './achievements'
import { addDays, dayOf, daysBetween, todayKey } from './dailyChallenge'
import { calcLevelXp, calcStars, DAILY_XP, ENDLESS_STAGE_XP, LEVELS_PER_GAME, REPLAY_XP, playerLevelFromXp, type XpBreakdown } from './scoring'
import { QUEST_BONUS_XP, QUEST_STEP_XP } from './quest'
import { recordSession, type Decision } from './difficulty'
import { HISTORY_LIMIT } from './storage'
import { WEEKLY_BONUS_XP, WEEKLY_GOAL_XP, ensureWeekly, weekStart, weeklyProgress } from './weekly'

export interface RecordOutcome {
  save: SaveData
  stars: 0 | 1 | 2 | 3
  xp: XpBreakdown
  /** Highest score so far, including the very first one. */
  isNewRecord: boolean
  /** Beat a score that was already there. Only this counts as a personal best. */
  beatBest: boolean
  previousBest: number
  unlockedAchievements: string[]
  leveledUpTo: number | null
  unlockedNextLevel: boolean
  unlockedEndless: boolean
  streak: number
  streakExtended: boolean
  /** Quest bookkeeping, when the result was a quest step. */
  quest?: { step: number; total: number; completedQuest: boolean; nextStep: number | null }
  /** Adaptive difficulty decision taken after this session (undefined when the mode doesn't adapt). */
  adaptive?: Decision & { tune: number }
  /** Weekly challenge goals completed by this session (titles) and whether the whole week finished. */
  weekly?: { goalsDone: string[]; xp: number; completedWeek: boolean }
}

export const levelKey = (g: GameId, level: number) => `${g}:${level}`

export function isLevelUnlocked(save: SaveData, gameId: GameId, level: number): boolean {
  if (level <= 1) return true
  return (save.levels[levelKey(gameId, level - 1)]?.completions ?? 0) > 0
}

export function isEndlessUnlocked(save: SaveData, gameId: GameId): boolean {
  return (save.levels[levelKey(gameId, LEVELS_PER_GAME)]?.completions ?? 0) > 0
}

export function highestUnlockedLevel(save: SaveData, gameId: GameId): number {
  let l = 1
  while (l < LEVELS_PER_GAME && (save.levels[levelKey(gameId, l)]?.completions ?? 0) > 0) l++
  return l
}

export function gameStars(save: SaveData, gameId: GameId): number {
  let total = 0
  for (let l = 1; l <= LEVELS_PER_GAME; l++) total += save.levels[levelKey(gameId, l)]?.stars ?? 0
  return total
}

export function totalStars(save: SaveData): number {
  return Object.values(save.levels).reduce((a, l) => a + l.stars, 0)
}

function updateStreak(save: SaveData, date: string): { streak: number; extended: boolean } {
  const s = save.stats
  if (s.lastPlayedDate === date) return { streak: s.currentStreak, extended: false }
  const gap = s.lastPlayedDate ? daysBetween(s.lastPlayedDate, date) : null
  // Flying west can put the local date back a day. That isn't a missed day.
  if (gap === -1) return { streak: s.currentStreak, extended: false }
  if (gap === 1) {
    s.currentStreak += 1
  } else {
    s.currentStreak = 1
  }
  s.lastPlayedDate = date
  s.bestStreak = Math.max(s.bestStreak, s.currentStreak)
  if (!s.activeDates.includes(date)) {
    s.activeDates = [...s.activeDates, date].slice(-60)
    s.daysPlayed += 1
  }
  return { streak: s.currentStreak, extended: true }
}

/** The streak shown in the UI: broken if the player missed yesterday and hasn't played today. */
export function effectiveStreak(save: SaveData, today = todayKey()): number {
  const last = save.stats.lastPlayedDate
  if (!last) return 0
  if (last === today || last === addDays(today, -1)) return save.stats.currentStreak
  return 0
}

/**
 * Pure function: apply a finished game to the save.
 * Returns a new save object (structural clone of touched parts) and reward info.
 */
export function recordResult(prev: SaveData, result: GameResult, now = new Date()): RecordOutcome {
  const save: SaveData = {
    ...prev,
    stats: {
      ...prev.stats,
      perGame: { ...prev.stats.perGame, [result.gameId]: { ...prev.stats.perGame[result.gameId], extras: { ...prev.stats.perGame[result.gameId].extras } } },
    },
    levels: { ...prev.levels },
    achievements: { ...prev.achievements },
    history: prev.history.slice(),
    daily: { ...prev.daily },
    quests: { ...prev.quests },
    weekly: { ...prev.weekly },
    difficulty: { ...prev.difficulty },
    profile: { ...prev.profile },
  }
  const iso = now.toISOString()
  const date = todayKey(now)
  const stars = calcStars(result)
  const beforeLevel = playerLevelFromXp(save.stats.totalXp).level
  let xp: XpBreakdown = { base: 0, accuracyBonus: 0, starBonus: 0, firstClearBonus: 0, total: 0, note: '' }
  let isNewRecord = false
  let previousBest = 0
  let unlockedNextLevel = false
  let unlockedEndless = false

  const pg = save.stats.perGame[result.gameId]
  pg.plays += 1
  save.stats.totalPlays += 1
  save.stats.totalCorrect += result.correct
  save.stats.totalIncorrect += result.incorrect
  save.stats.totalTimeMs += result.timeMs
  for (const [k, v] of Object.entries(result.extras ?? {})) {
    pg.extras[k] = Math.max(pg.extras[k] ?? 0, v)
  }

  let questInfo: RecordOutcome['quest'] | undefined
  const applyLevel = (level: number, awardLevelXp: boolean) => {
    const key = levelKey(result.gameId, level)
    const rec = save.levels[key] ?? {
      bestScore: 0,
      stars: 0 as const,
      plays: 0,
      completions: 0,
      bestAccuracy: 0,
      bestTimeMs: null,
      lastPlayedAt: iso,
    }
    previousBest = rec.bestScore
    const wasCompletedBefore = rec.completions > 0
    const nextWasUnlocked = level < LEVELS_PER_GAME && wasCompletedBefore
    if (awardLevelXp) {
      xp = calcLevelXp({ level, stars, accuracy: result.accuracy, previousStars: rec.stars, previousCompletions: rec.completions, tried: result.correct > 0 })
    }
    isNewRecord = result.score > rec.bestScore && result.score > 0
    save.levels[key] = {
      ...rec,
      plays: rec.plays + 1,
      completions: rec.completions + (result.completed ? 1 : 0),
      bestScore: Math.max(rec.bestScore, result.score),
      stars: Math.max(rec.stars, stars) as 0 | 1 | 2 | 3,
      bestAccuracy: Math.max(rec.bestAccuracy, result.accuracy),
      bestTimeMs: result.completed ? (rec.bestTimeMs === null ? result.timeMs : Math.min(rec.bestTimeMs, result.timeMs)) : rec.bestTimeMs,
      lastPlayedAt: iso,
    }
    if (result.completed) {
      pg.completions += 1
      save.stats.gamesCompleted += 1
      pg.bestScore = Math.max(pg.bestScore, result.score)
      if (level < LEVELS_PER_GAME && !nextWasUnlocked) unlockedNextLevel = true
      if (level === LEVELS_PER_GAME && !wasCompletedBefore) unlockedEndless = true
    }
  }

  if (result.mode.kind === 'level' && result.mode.challenge && !isLevelUnlocked(prev, result.gameId, result.mode.level)) {
    // A friend's code for a level this player hasn't reached: a real play, but it must not open the level after it.
    if (result.completed) {
      pg.completions += 1
      save.stats.gamesCompleted += 1
      xp = { ...xp, base: REPLAY_XP, total: REPLAY_XP, note: 'Challenge played' }
    } else xp = { ...xp, note: 'Challenge not cleared' }
  } else if (result.mode.kind === 'level') {
    applyLevel(result.mode.level, true)
    if (result.mode.warmup && result.completed) save.profile.warmupDone = true
  } else if (result.mode.kind === 'quest') {
    const q = save.quests[result.mode.date]
    const stepIdx = result.mode.step - 1
    const step = q?.steps[stepIdx]
    if (q && step) {
      applyLevel(step.level, true)
      const firstTime = !step.completedAt && result.completed
      const steps = q.steps.map((st, i) =>
        i === stepIdx
          ? {
              ...st,
              score: Math.max(st.score ?? 0, result.score),
              stars: Math.max(st.stars, stars) as 0 | 1 | 2 | 3,
              completedAt: st.completedAt ?? (result.completed ? iso : null),
            }
          : st,
      )
      const allDone = steps.every((st) => st.completedAt)
      const onTheDay = result.mode.date === date
      const stepXp = firstTime && onTheDay ? QUEST_STEP_XP : 0
      const bonus = allDone && !q.bonusAwarded && onTheDay ? QUEST_BONUS_XP : 0
      xp = {
        ...xp,
        total: xp.total + stepXp + bonus,
        note: bonus ? 'Quest complete! +' + QUEST_BONUS_XP + ' bonus' : stepXp ? `${xp.note} · quest step +${QUEST_STEP_XP}` : xp.note,
      }
      save.quests[result.mode.date] = { ...q, steps, completedAt: q.completedAt ?? (allDone ? iso : null), bonusAwarded: q.bonusAwarded || bonus > 0 }
      const next = steps.findIndex((st) => !st.completedAt)
      questInfo = { step: result.mode.step, total: steps.length, completedQuest: allDone, nextStep: next === -1 ? null : next + 1 }
    } else {
      // Quest record missing (cleared storage mid-run): still count the play as a free level attempt.
      applyLevel(1, true)
    }
  } else if (result.mode.kind === 'endless') {
    const stage = result.extras?.stagesCleared ?? 0
    previousBest = pg.bestEndlessScore
    isNewRecord = result.score > pg.bestEndlessScore && result.score > 0
    pg.bestEndlessScore = Math.max(pg.bestEndlessScore, result.score)
    pg.bestEndlessStage = Math.max(pg.bestEndlessStage, stage)
    const total = stage * ENDLESS_STAGE_XP
    xp = { base: total, accuracyBonus: 0, starBonus: 0, firstClearBonus: 0, total, note: `${stage} stage${stage === 1 ? '' : 's'} × ${ENDLESS_STAGE_XP} XP` }
    if (stage > 0) {
      pg.completions += 1
      save.stats.gamesCompleted += 1
    }
  } else {
    // daily
    const d = save.daily[result.mode.date] ?? {
      date: result.mode.date,
      gameId: result.gameId,
      bestScore: 0,
      stars: 0 as const,
      plays: 0,
      completedAt: null,
      xpAwarded: false,
    }
    previousBest = d.bestScore
    isNewRecord = result.score > d.bestScore && result.score > 0
    // Full daily XP only once, and only on the day itself (past challenges can be played for fun).
    const first = !d.xpAwarded && result.completed && result.mode.date === date
    const total = first ? DAILY_XP + (stars === 3 ? 50 : stars === 2 ? 15 : 0) : result.completed ? 10 : 0
    xp = {
      base: first ? DAILY_XP : result.completed ? 10 : 0,
      accuracyBonus: 0,
      starBonus: first && stars > 1 ? (stars === 3 ? 50 : 15) : 0,
      firstClearBonus: 0,
      total,
      note: first ? 'Daily challenge complete' : result.completed ? 'Daily replay' : 'Not completed',
    }
    save.daily[result.mode.date] = {
      ...d,
      plays: d.plays + 1,
      bestScore: Math.max(d.bestScore, result.score),
      stars: Math.max(d.stars, stars) as 0 | 1 | 2 | 3,
      completedAt: d.completedAt ?? (result.completed ? iso : null),
      xpAwarded: d.xpAwarded || first,
    }
    if (result.completed) {
      pg.completions += 1
      save.stats.gamesCompleted += 1
    }
  }

  save.stats.totalXp += xp.total

  let streakInfo = { streak: effectiveStreak(save, date), extended: false }
  if (result.completed) streakInfo = updateStreak(save, date)

  const beatBest = isNewRecord && previousBest > 0
  const entry: HistoryEntry = {
    id: `${now.getTime().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    at: iso,
    gameId: result.gameId,
    mode: result.mode,
    score: result.score,
    accuracy: result.accuracy,
    stars,
    xp: xp.total,
    timeMs: result.timeMs,
    completed: result.completed,
    isRecord: isNewRecord,
    beatBest,
    correct: result.correct,
    incorrect: result.incorrect,
    modifiers: result.extras?.modifierCount ?? 0,
  }
  save.history = [entry, ...save.history].slice(0, HISTORY_LIMIT)

  // Weekly challenge: award XP for goals this session completed (once each), plus a bonus for the full set.
  let weekly: RecordOutcome['weekly']
  {
    const week = weekStart(date)
    const rec = { ...ensureWeekly(prev, week), awarded: ensureWeekly(prev, week).awarded.slice() }
    const progress = weeklyProgress(save, week, rec)
    const newly = progress.filter((g) => g.done && !rec.awarded.includes(g.goal.id))
    let wxp = 0
    for (const g of newly) {
      rec.awarded.push(g.goal.id)
      wxp += WEEKLY_GOAL_XP
    }
    const allDone = progress.length > 0 && progress.every((g) => g.done)
    let completedWeek = false
    if (allDone && !rec.bonusAwarded) {
      rec.bonusAwarded = true
      rec.completedAt = iso
      wxp += WEEKLY_BONUS_XP
      completedWeek = true
    }
    if (newly.length || completedWeek || !save.weekly[week]) save.weekly[week] = rec
    if (wxp) {
      save.stats.totalXp += wxp
      entry.xp += wxp
      xp = { ...xp, total: xp.total + wxp, weeklyBonus: wxp, note: `${xp.note}, plus ${wxp} for your weekly goals` }
    }
    if (newly.length) weekly = { goalsDone: newly.map((g) => g.title), xp: wxp, completedWeek }
  }

  const ctx: AchievementContext = {
    gameId: result.gameId,
    level:
      result.mode.kind === 'level'
        ? result.mode.level
        : result.mode.kind === 'quest'
          ? (save.quests[result.mode.date]?.steps[result.mode.step - 1]?.level ?? null)
          : null,
    stars,
    accuracy: result.accuracy,
    correct: result.correct,
    incorrect: result.incorrect,
    timeMs: result.timeMs,
    completed: result.completed,
    isDaily: result.mode.kind === 'daily',
    isEndless: result.mode.kind === 'endless',
    endlessStage: result.extras?.stagesCleared,
    modifierCount: result.extras?.modifierCount ?? 0,
    isRecord: beatBest,
  }
  const unlockedAchievements = evaluateAchievements(save, ctx)
  for (const id of unlockedAchievements) save.achievements[id] = iso

  // Adaptive difficulty: learn from real level play (quest steps included). The shared daily
  // challenge must stay identical for everyone, Endless has its own ramp, and the warm-up is a taster.
  let adaptive: RecordOutcome['adaptive']
  const adaptLevel =
    result.mode.kind === 'level' && !result.mode.warmup && !result.mode.challenge
      ? result.mode.level
      : result.mode.kind === 'quest'
        ? (save.quests[result.mode.date]?.steps[result.mode.step - 1]?.level ?? null)
        : null
  if (adaptLevel !== null) {
    const ex = result.extras ?? {}
    const { profile: dp, decision } = recordSession(save.difficulty[result.gameId], {
      at: iso,
      level: adaptLevel,
      accuracy: result.accuracy,
      correct: result.correct,
      incorrect: result.incorrect,
      completed: result.completed,
      timeMs: result.timeMs,
      medianResponseMs: typeof ex.medianResponseMs === 'number' ? ex.medianResponseMs : null,
      extras: ex,
    })
    save.difficulty[result.gameId] = dp
    adaptive = { ...decision, tune: dp.tune }
  }

  const afterLevel = playerLevelFromXp(save.stats.totalXp).level
  save.updatedAt = iso

  return {
    save,
    stars,
    xp,
    isNewRecord,
    beatBest,
    previousBest,
    unlockedAchievements,
    leveledUpTo: afterLevel > beforeLevel ? afterLevel : null,
    unlockedNextLevel,
    unlockedEndless,
    streak: streakInfo.streak,
    streakExtended: streakInfo.extended,
    quest: questInfo,
    adaptive,
    weekly,
  }
}

/** Weekly summary for the dashboard: last 7 days. */
export function weeklySummary(save: SaveData, today = todayKey()) {
  const days: { date: string; label: string; plays: number; xp: number; active: boolean }[] = []
  for (let i = 6; i >= 0; i--) {
    const date = addDays(today, -i)
    const label = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' })
    const entries = save.history.filter((h) => dayOf(h.at) === date)
    days.push({ date, label, plays: entries.length, xp: entries.reduce((a, h) => a + h.xp, 0), active: entries.length > 0 })
  }
  const totalPlays = days.reduce((a, d) => a + d.plays, 0)
  const totalXp = days.reduce((a, d) => a + d.xp, 0)
  const activeDays = days.filter((d) => d.active).length
  const minutes = Math.round(save.history.filter((h) => dayOf(h.at) >= days[0].date).reduce((a, h) => a + h.timeMs, 0) / 60_000)
  return { days, totalPlays, totalXp, activeDays, minutes }
}

export function categoryPerformance(save: SaveData) {
  return (Object.keys(save.stats.perGame) as GameId[]).map((g) => {
    const entries = save.history.filter((h) => h.gameId === g)
    const acc = entries.length ? entries.reduce((a, h) => a + h.accuracy, 0) / entries.length : 0
    return {
      gameId: g,
      plays: save.stats.perGame[g].plays,
      completions: save.stats.perGame[g].completions,
      bestScore: save.stats.perGame[g].bestScore,
      stars: gameStars(save, g),
      avgAccuracy: acc,
      levelsDone: Array.from({ length: LEVELS_PER_GAME }, (_, i) => i + 1).filter((l) => (save.levels[levelKey(g, l)]?.completions ?? 0) > 0).length,
    }
  })
}
