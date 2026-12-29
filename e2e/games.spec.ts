import { expect, test } from '@playwright/test'
import { autoplay, clearedSave, type Game, GAMES, inPlay, readSave, results, start, watchErrors, withSave } from './helpers'

/** Puzzles in Pattern Pulse level 1. */
const PUZZLES = 8

for (const game of GAMES) {
  test(`${game}: a new player clears level 1 and moves on to level 2`, async ({ page }) => {
    const errors = watchErrors(page)
    await start(page, `/play/${game}/1`)
    await autoplay(page, game)
    await expect(results(page)).toBeVisible({ timeout: 120_000 })
    await expect(results(page)).toBeFocused()
    expect(await page.evaluate(() => scrollY)).toBe(0)

    const save = await readSave(page)
    const run = save.history[0]
    expect(run).toMatchObject({ gameId: game, completed: true, incorrect: 0, accuracy: 1 })
    expect(run.score).toBeGreaterThan(0)
    // Every number on the profile comes from this one run.
    expect(save.stats).toMatchObject({ totalPlays: 1, gamesCompleted: 1, totalXp: run.xp, totalCorrect: run.correct, currentStreak: 1, daysPlayed: 1 })
    expect(save.levels[`${game}:1`]).toMatchObject({ bestScore: run.score, completions: 1, stars: run.stars })

    await page.waitForTimeout(400)
    await page.getByRole('button', { name: /Next level/ }).click()
    await expect(page).toHaveURL(new RegExp(`/play/${game}/2`))
    await inPlay(page)
    expect(errors).toEqual([])
  })

  test(`${game}: wrong answers never clear a level, unlock anything or push the score below zero`, async ({ page }) => {
    await start(page, `/play/${game}/1`)
    await autoplay(page, game, true)
    await expect(results(page)).toBeVisible({ timeout: 120_000 })
    const save = await readSave(page)
    expect(save.history[0]).toMatchObject({ completed: false, stars: 0 })
    expect(save.history[0].score).toBeGreaterThanOrEqual(0)
    expect(save.history[0].incorrect).toBeGreaterThan(0)
    expect(save.stats).toMatchObject({ gamesCompleted: 0, currentStreak: 0, totalXp: 0 })
    await expect(page.getByRole('button', { name: /Next level/ })).toHaveCount(0)
    await page.goto(`/play/${game}/2`)
    await expect(page.getByRole('heading', { name: 'Level locked' })).toBeVisible()
  })
}

for (const game of ['focus-finder', 'switch-sprint'] as const) {
  test(`${game}: left alone, the level ends but earns nothing`, async ({ page }) => {
    await start(page, `/play/${game}/1`)
    await expect(results(page)).toBeVisible({ timeout: 130_000 })
    const save = await readSave(page)
    expect(save.history[0]).toMatchObject({ completed: false, score: 0, xp: 0 })
    expect(save.achievements).toEqual({})
  })
}

test('pausing stops the clock, hides the board and gives it back on resume', async ({ page }) => {
  await withSave(page, clearedSave())
  await start(page, '/play/pattern-pulse/10')
  await inPlay(page)
  await page.keyboard.press('Escape')
  const menu = page.getByRole('dialog', { name: 'Paused' })
  await expect(menu).toBeVisible()
  const content = page.locator('.game-stage > div').first()
  await expect(content).toHaveCSS('opacity', '0')
  const before = await content.innerText()
  await page.keyboard.press('1') // answers must not get through
  await page.waitForTimeout(2500)
  expect(await content.innerText()).toBe(before)
  await menu.getByRole('button', { name: 'Resume' }).click()
  await inPlay(page)
  await expect(content).toHaveCSS('opacity', '1')
  await expect.poll(() => content.innerText()).not.toBe(before)
})

test('one answer per question, however fast the input', async ({ page }) => {
  await start(page, '/play/pattern-pulse/1')
  await inPlay(page)
  await page.waitForTimeout(400)
  await page.evaluate(() => {
    const [a, b] = document.querySelectorAll<HTMLElement>('[data-board] button')
    for (const el of [a, a, b, a]) el.click()
    for (const key of ['1', '2', '3']) window.dispatchEvent(new KeyboardEvent('keydown', { key }))
  })
  await autoplay(page, 'pattern-pulse')
  await expect(results(page)).toBeVisible({ timeout: 90_000 })
  const run = (await readSave(page)).history[0]
  expect(run.correct + run.incorrect).toBe(PUZZLES)
})

test('leaving an Endless run part-way keeps the stages already cleared', async ({ page }) => {
  await withSave(page, clearedSave())
  await start(page, '/play/focus-finder/endless')
  await autoplay(page, 'focus-finder')
  await page.getByRole('button', { name: 'Next stage' }).click({ timeout: 120_000 })
  await inPlay(page)
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Save run and quit' }).click()
  await expect(page.getByText('Endless run saved')).toBeVisible()
  const { stats, history } = await readSave(page)
  expect(stats.perGame['focus-finder'].bestEndlessStage).toBe(1)
  expect(stats.perGame['focus-finder'].bestEndlessScore).toBeGreaterThan(0)
  expect(history).toHaveLength(1)
})

test('a new player’s first Daily Quest: every step counts, the bonus lands once, and the totals agree', async ({ page }) => {
  test.setTimeout(420_000)
  await page.goto('/quest')
  await page.getByRole('link', { name: /Start quest/ }).click()
  let steps = 0
  for (;;) {
    await page.waitForTimeout(400)
    if (await page.locator('[data-start]').isVisible()) await page.locator('[data-start]').click()
    await inPlay(page)
    await autoplay(page, new URL(page.url()).pathname.split('/')[2] as Game)
    await expect(results(page)).toBeVisible({ timeout: 120_000 })
    steps++
    await page.waitForTimeout(400)
    const next = page.getByRole('button', { name: /Next quest step/ })
    if (!(await next.isVisible())) break
    await next.click()
  }
  await expect(page.getByRole('heading', { name: 'Quest complete!' })).toBeVisible()
  await expect.poll(async () => Object.values<{ bonusAwarded: boolean }>((await readSave(page)).quests)[0].bonusAwarded).toBe(true)
  const save = await readSave(page)
  const [quest] = Object.values<{ steps: { completedAt: string | null }[] }>(save.quests)
  expect(steps).toBe(quest.steps.length)
  expect(quest.steps.every((s) => s.completedAt)).toBe(true)
  expect(save.history.reduce((a: number, h: { xp: number }) => a + h.xp, 0)).toBe(save.stats.totalXp)
  expect(save.achievements).toHaveProperty('quest-runner')

  await page.reload()
  expect((await readSave(page)).stats).toEqual(save.stats)
})

test('a whole level can be played with the keyboard alone', async ({ page }) => {
  await page.goto('/play/pattern-pulse/1')
  await expect(page.locator('[data-start]')).toBeFocused()
  await page.waitForTimeout(400)
  await page.keyboard.down('Enter')
  await inPlay(page)
  await page.waitForTimeout(500)
  await page.keyboard.up('Enter')
  // Still holding the key that pressed Start must not have answered anything.
  await expect(page.getByRole('progressbar').or(page.locator('.game-stage')).first()).toContainText(/1\/\d/)
  for (let i = 0; i < PUZZLES; i++) {
    await expect(page.locator('[data-board] button[aria-disabled=false]').first()).toBeVisible()
    await page.waitForTimeout(250)
    const key = await page.evaluate(() => {
      const label = (e: Element) => e.getAttribute('aria-label') ?? ''
      const back = [...document.querySelectorAll('.seq > [role=listitem]')].map(label).at(-3)
      return [...document.querySelectorAll('[data-board] button')].findIndex((b) => label(b).endsWith(`: ${back}`)) + 1
    })
    await page.keyboard.press(String(key))
    await expect(page.locator('[data-board] button[aria-disabled=true]').first()).toBeVisible()
  }
  await expect(results(page)).toBeFocused({ timeout: 15_000 })
  expect((await readSave(page)).history[0]).toMatchObject({ correct: PUZZLES, incorrect: 0, completed: true })
})
