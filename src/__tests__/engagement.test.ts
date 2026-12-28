import { afterEach, describe, expect, it, vi } from 'vitest'
import { GAME_IDS, type GameId, type GameResult, type SaveData } from '@/types'
import { estimateLevelMs } from '@/games/levels'
import { addDays, dayOf, todayKey } from '@/lib/dailyChallenge'
import { FRAMES, activeFrame, nextFrame, ownedFrames } from '@/lib/frames'
import { gameStats } from '@/lib/gameStats'
import { recordResult, weeklySummary } from '@/lib/progression'
import { QUEST_REPEAT_DAYS, buildQuest, estimateQuestMs, questSummary } from '@/lib/quest'
import { easierRound, recommend } from '@/lib/recommend'
import { remixModifiers, weeklyRemix } from '@/lib/remix'
import { currentSession, homeStage, isGoodStop, whatsNew } from '@/lib/returning'
import { createEmptySave, sanitizeSave } from '@/lib/storage'
import { buildWeeklyGoals, weekStart, weeklyProgress, WEEKLY_GOAL_MAP } from '@/lib/weekly'

const TODAY = '2026-12-28'
const at = (day: string, minute = 0) => new Date(`${day}T10:${String(minute % 60).padStart(2, '0')}:00`)

function play(save: SaveData, gameId: GameId, level: number, over: Partial<GameResult> = {}, when = at(TODAY)): SaveData {
  return recordResult(
    save,
    {
      gameId,
      mode: { kind: 'level', level },
      seed: 1,
      score: 500,
      correct: 10,
      incorrect: 0,
      accuracy: 1,
      timeMs: 40_000,
      completed: true,
      maxCombo: 5,
      targetScore: 500,
      ...over,
    },
    when,
  ).save
}
/** Clear levels 1..n in every game, or in some of them. */
function cleared(n: number, games: GameId[] = GAME_IDS, day = '2026-12-27'): SaveData {
  let s = createEmptySave()
  for (const g of games) for (let l = 1; l <= n; l++) s = play(s, g, l, {}, at(day, l))
  return s
}
afterEach(() => vi.useRealTimers())

describe('recommendations', () => {
  it('points at an unexplored game, and says so', () => {
    const s = play(createEmptySave(), 'focus-finder', 1)
    const picks = recommend(s, { today: TODAY })
    expect(picks[0].kind).toBe('explore')
    expect(picks[0].title).toMatch(/^You haven't explored .+ yet$/)
    expect(picks.filter((p) => p.kind === 'explore').map((p) => p.gameId)).not.toContain('focus-finder')
  })

  it('offers a harder level only after three strong rounds, quoting the real accuracy', () => {
    let s = cleared(4)
    for (const accuracy of [0.9, 0.9, 0.96]) s = play(s, 'memory-matrix', 4, { accuracy }, at(TODAY))
    const p = recommend(s, { today: TODAY }).find((x) => x.gameId === 'memory-matrix')!
    expect(p.kind).toBe('step-up')
    expect(p.level).toBe(5)
    expect(p.because).toContain('92%')
    s = play(s, 'memory-matrix', 4, { completed: false, accuracy: 0.4, score: 90 })
    expect(recommend(s, { today: TODAY }).find((x) => x.gameId === 'memory-matrix')!.kind).not.toBe('step-up')
  })

  it('does not send a strong player back to a level that already has three stars', () => {
    let s = cleared(5, ['focus-finder'])
    for (let i = 0; i < 3; i++) s = play(s, 'focus-finder', 2)
    expect(recommend(s, { today: TODAY }).find((x) => x.gameId === 'focus-finder')).toMatchObject({ kind: 'step-up', level: 6 })
  })

  it('offers an easier level after two unfinished rounds, never below level 1', () => {
    let s = cleared(4, ['pattern-pulse'])
    for (let i = 0; i < 2; i++) s = play(s, 'pattern-pulse', 5, { completed: false, accuracy: 0.3, score: 50 })
    expect(easierRound(s, 'pattern-pulse', TODAY)).toMatchObject({ level: 4 })
    let t = createEmptySave()
    for (let i = 0; i < 3; i++) t = play(t, 'pattern-pulse', 1, { completed: false, accuracy: 0.3, score: 50 })
    expect(easierRound(t, 'pattern-pulse', TODAY)).toBeNull()
  })

  it('beat-your-best quotes the stored score', () => {
    const s = play(createEmptySave(), 'switch-sprint', 1, { score: 1234, targetScore: 9999 })
    const p = recommend(s, { today: TODAY }).find((x) => x.gameId === 'switch-sprint')!
    expect(p.kind).toBe('beat-best')
    expect(p.because).toBe('Your best on level 1 is 1,234, with 1 star.')
  })

  it('only ever recommends levels that are open, one per game, deterministically, without the excluded game', () => {
    let s = createEmptySave()
    for (let i = 0; i < 160; i++) {
      const g = GAME_IDS[(i * 7) % 4]
      const pick = recommend(s, { today: TODAY }).find((p) => p.gameId === g)!
      s = play(
        s,
        g,
        pick.level ?? 12,
        { completed: i % 5 !== 0, accuracy: 0.5 + (i % 6) / 10, score: 200 + ((i * 37) % 400) },
        at(addDays('2026-12-01', Math.floor(i / 6)), i),
      )
      const picks = recommend(s, { today: TODAY, exclude: g })
      expect(picks).toEqual(recommend(s, { today: TODAY, exclude: g }))
      expect(picks.map((p) => p.gameId)).not.toContain(g)
      expect(new Set(picks.map((p) => p.gameId)).size).toBe(3)
      for (const p of picks) {
        const open = p.level === null ? s.levels[`${p.gameId}:12`]?.completions > 0 : p.level === 1 || s.levels[`${p.gameId}:${p.level - 1}`]?.completions > 0
        expect(open, `${p.kind} ${p.gameId} ${p.level}`).toBe(true)
        expect(p.title.length).toBeLessThan(70)
        expect(`${p.title} ${p.because}`).not.toMatch(/\bIQ\b|weak|deficit|cognitive|brain age|undefined|NaN/i)
      }
    }
  })
})

describe('daily quest', () => {
  it('lasts about five minutes for new, middling and expert players', () => {
    for (const n of [0, 2, 5, 8, 12]) {
      const s = n ? cleared(n) : createEmptySave()
      for (let i = 0; i < 10; i++) {
        const q = buildQuest(s, addDays(TODAY, i))
        const min = estimateQuestMs(q.steps) / 60_000
        // Four level-1 rounds are the most a brand-new player has; they also read four sets of rules.
        expect(min, `after ${n} levels: ${min.toFixed(1)} min`).toBeGreaterThan(n ? 3.6 : 2.8)
        expect(min, `after ${n} levels: ${min.toFixed(1)} min`).toBeLessThan(6.4)
      }
    }
  })

  it('never repeats a line-up within a week, never repeats a game back to back, and only uses open levels', () => {
    for (const n of [1, 3, 7, 12]) {
      let s = cleared(n)
      const seen: string[] = []
      for (let i = 0; i < 40; i++) {
        const d = addDays(TODAY, i)
        const q = buildQuest(s, d)
        s = { ...s, quests: { ...s.quests, [d]: q } }
        const key = q.steps.map((x) => `${x.gameId}:${x.level}`).join('>')
        expect(seen.slice(-QUEST_REPEAT_DAYS), `day ${i} after ${n} levels`).not.toContain(key)
        seen.push(key)
        q.steps.forEach((x, k) => {
          if (k) expect(x.gameId).not.toBe(q.steps[k - 1].gameId)
          expect(x.level === 1 || s.levels[`${x.gameId}:${x.level - 1}`].completions > 0).toBe(true)
          expect(x.reason).toBeTruthy()
        })
      }
    }
  })

  it('is quick to build', () => {
    const s = cleared(8)
    const t = performance.now()
    buildQuest(s, TODAY)
    expect(performance.now() - t).toBeLessThan(60)
  })

  it('steps can be done in any order, and the summary adds up what was recorded', () => {
    let s = cleared(3)
    const q = buildQuest(s, TODAY)
    s = { ...s, quests: { [TODAY]: q } }
    const xp0 = s.stats.totalXp
    for (let n = q.steps.length; n >= 1; n--) s = play(s, q.steps[n - 1].gameId, 1, { mode: { kind: 'quest', date: TODAY, step: n }, score: 700 })
    const rec = s.quests[TODAY]
    expect(rec.completedAt).toBeTruthy()
    const sum = questSummary(s, rec)
    expect(sum).toMatchObject({
      score: 700 * q.steps.length,
      stars: 3 * q.steps.length,
      maxStars: 3 * q.steps.length,
      bests: q.steps.filter((x) => x.level <= 3).length,
      accuracy: 1,
    })
    expect(sum.xp).toBe(s.stats.totalXp - xp0)
  })
})

describe('weekly challenge', () => {
  it('grows gently with finished weeks and leaves out last week’s goals', () => {
    let s = cleared(6)
    let week = weekStart(TODAY)
    const kinds = new Set<string>()
    for (let i = 0; i < 20; i++) {
      const goals = buildWeeklyGoals(week, s)
      expect(goals).toHaveLength(3)
      const last = s.weekly[addDays(week, -7)]?.goals.map((g) => g.id) ?? []
      for (const g of goals) {
        expect(last).not.toContain(g.id)
        expect(g.target).toBe(WEEKLY_GOAL_MAP[g.id].targets[i >= 4 ? 2 : i >= 1 ? 1 : 0])
        expect(WEEKLY_GOAL_MAP[g.id].title(g.target)).not.toContain('undefined')
        kinds.add(g.id)
      }
      s = { ...s, weekly: { ...s.weekly, [week]: { week, goals, awarded: goals.map((g) => g.id), completedAt: at(week).toISOString(), bonusAwarded: true } } }
      week = addDays(week, 7)
    }
    expect(kinds.size).toBeGreaterThan(9)
  })

  it('never asks a new player for something out of reach', () => {
    for (let i = 0; i < 52; i++) {
      const ids = buildWeeklyGoals(addDays('2026-01-05', i * 7), createEmptySave()).map((g) => g.id)
      expect(ids).not.toContain('modifier-two')
      expect(ids).not.toContain('best-three')
    }
  })

  it('goals shown before the first round of the week are the ones recorded with it', () => {
    let s = cleared(1, GAME_IDS, '2026-12-20') // four levels cleared: one short of nothing, modifiers just opened
    s = { ...s, levels: Object.fromEntries(Object.entries(s.levels).slice(0, 3)) } // three cleared, so this round unlocks modifiers
    const week = weekStart(TODAY)
    const shown = weeklyProgress(s, week).map((g) => g.goal.id)
    s = play(s, 'switch-sprint', 1)
    expect(s.weekly[week].goals.map((g) => g.id)).toEqual(shown)
  })

  it('opens the Remix only for a finished week, on that week’s game', () => {
    const s = cleared(4)
    const week = weekStart(TODAY)
    const r = weeklyRemix(s, week)
    expect(r.open).toBe(false)
    expect(remixModifiers(s, week, r.gameId)).toEqual([])
    const done = { ...s, weekly: { [week]: { week, goals: [], awarded: [], completedAt: at(TODAY).toISOString(), bonusAwarded: true } } }
    expect(weeklyRemix(done, week).open).toBe(true)
    expect(remixModifiers(done, week, r.gameId)).toEqual([r.modifier])
    expect(
      remixModifiers(
        done,
        week,
        GAME_IDS.find((g) => g !== r.gameId)!,
      ),
    ).toEqual([])
    expect(remixModifiers(done, 'nonsense', r.gameId)).toEqual([])
  })
})

describe('accurate records', () => {
  it('a first score is not a beaten best', () => {
    let s = play(createEmptySave(), 'focus-finder', 1, { score: 300 })
    expect(s.history[0]).toMatchObject({ isRecord: true, beatBest: false })
    s = play(s, 'focus-finder', 1, { score: 301 })
    expect(s.history[0].beatBest).toBe(true)
    s = play(s, 'focus-finder', 1, { score: 301 })
    expect(s.history[0].beatBest).toBe(false)
  })

  it('files a round played after midnight under the local day, not the UTC one', () => {
    const late = new Date(2026, 11, 28, 0, 30) // half past midnight, wherever this runs
    expect(dayOf(late.toISOString())).toBe('2026-12-28')
    const s = play(createEmptySave(), 'focus-finder', 1, {}, late)
    expect(weeklySummary(s, '2026-12-28').days.at(-1)).toMatchObject({ date: '2026-12-28', plays: 1 })
  })

  it('XP in the history adds up to the player’s total, weekly bonuses included', () => {
    let s = createEmptySave()
    for (let i = 0; i < 30; i++) s = play(s, GAME_IDS[i % 4], 1 + Math.floor(i / 4), { score: 500 + i }, at(TODAY, i))
    expect(Object.values(s.weekly)[0].awarded.length).toBeGreaterThan(0)
    expect(s.history.reduce((a, h) => a + h.xp, 0)).toBe(s.stats.totalXp)
  })

  it('days played only goes up, and a missed day takes nothing away', () => {
    let s = createEmptySave()
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-02', '2026-12-20']) s = play(s, 'focus-finder', 1, {}, at(d))
    expect(s.stats).toMatchObject({ daysPlayed: 3, currentStreak: 1, bestStreak: 2 })
    const old = JSON.parse(JSON.stringify(s))
    delete old.stats.daysPlayed
    old.version = 4
    expect(sanitizeSave(old).stats.daysPlayed).toBe(3) // rebuilt from the day list
    expect(sanitizeSave({ ...old, stats: { ...old.stats, daysPlayed: 90 } }).stats.daysPlayed).toBe(90)
  })

  it('per-game stats show a dash until something is recorded', () => {
    expect(gameStats(createEmptySave(), 'memory-matrix').map((x) => x.value)).toEqual(['—', '0', '0', '—'])
    const s = play(createEmptySave(), 'memory-matrix', 1, { extras: { bestSequence: 7 } })
    expect(gameStats(s, 'memory-matrix').map((x) => x.value)).toEqual(['7', '1', '0', '40s'])
  })
})

describe('frames', () => {
  it('are earned from real progress; unearned choices fall back to Classic', () => {
    const s = createEmptySave()
    expect(ownedFrames(s).map((f) => f.id)).toEqual(['classic'])
    s.profile.frame = 'aurora'
    expect(activeFrame(s).id).toBe('classic')
    const t = cleared(6)
    expect(ownedFrames(t).map((f) => f.id)).toContain('summit')
    t.profile.frame = 'summit'
    expect(activeFrame(sanitizeSave(JSON.parse(JSON.stringify(t)))).id).toBe('summit')
    expect(nextFrame(t)!.value).toBeLessThan(nextFrame(t)!.def.target)
    expect(new Set(FRAMES.map((f) => f.id)).size).toBe(FRAMES.length)
  })
})

describe('coming back', () => {
  it('reveals the dashboard in stages', () => {
    let s = createEmptySave()
    expect(homeStage(s)).toBe('new')
    s = play(s, 'focus-finder', 1)
    expect(homeStage(s)).toBe('early')
    for (let i = 0; i < 3; i++) s = play(s, 'focus-finder', 1)
    expect(homeStage(s)).toBe('full')
  })

  it('lists only what was gained since the last visit', () => {
    let s = cleared(2, ['focus-finder'], '2026-12-20')
    expect(whatsNew(s, null, [])).toEqual([]) // first visit after the update: no flood
    const since = at('2026-12-21').toISOString()
    expect(whatsNew(s, since, [])).toEqual([])
    s = play(s, 'focus-finder', 3)
    const items = whatsNew(s, since, [])
    expect(items.filter((i) => i.kind === 'location').map((i) => i.title)).toEqual(['Signal Reef'])
    expect(items.filter((i) => i.kind === 'badge').map((i) => i.id)).toContain('focus-starter')
    // Clearing the gate again later is not news.
    const later = at('2026-12-29').toISOString()
    s = play(s, 'focus-finder', 3, {}, at('2026-12-30'))
    expect(whatsNew(s, later, []).filter((i) => i.kind === 'location')).toEqual([])
  })

  it('a session is the current run of plays, and long ones mention stopping', () => {
    let s = play(createEmptySave(), 'focus-finder', 1, {}, new Date('2026-12-28T08:00:00Z'))
    for (let i = 0; i < 4; i++) s = play(s, 'pattern-pulse', 1, { score: 500 + i }, new Date(`2026-12-28T10:0${i}:00Z`))
    const now = Date.parse('2026-12-28T10:05:00Z')
    const session = currentSession(s, now)!
    expect(session).toMatchObject({ plays: 4, games: 1, bests: 3, timeMs: 160_000 })
    expect(isGoodStop(session)).toBe(false)
    expect(isGoodStop({ ...session, plays: 5 })).toBe(true)
    expect(currentSession(s, now + 60 * 60_000)).toBeNull()
  })
})

it('estimates stay within sensible bounds for every level', () => {
  for (const g of GAME_IDS)
    for (let l = 1; l <= 12; l++) {
      const s = estimateLevelMs(g, l) / 1000
      expect(s, `${g} ${l}`).toBeGreaterThan(15)
      expect(s, `${g} ${l}`).toBeLessThan(150)
    }
  expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05')
})
