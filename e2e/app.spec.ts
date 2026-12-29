import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'
import { clearedSave, inPlay, readSave, start, watchErrors, withSave } from './helpers'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const PAGES = [
  '/',
  '/games',
  '/worlds',
  '/worlds/memory-matrix',
  '/play/focus-finder',
  '/quest',
  '/daily',
  '/profile',
  '/progress',
  '/settings',
  '/how-to-play',
  '/games/switch-sprint',
  '/guides',
  '/faq',
  '/about',
  '/privacy',
  '/contact',
  '/no-such-page',
]

for (const [who, save] of [
  ['new', null],
  ['returning', clearedSave()],
] as const) {
  test(`every page works for a ${who} player: no errors, no sideways scroll, no broken numbers, accessible`, async ({ page }) => {
    const errors = watchErrors(page)
    if (save) await withSave(page, save)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const path of PAGES) {
      await page.goto(path)
      await expect(page.locator('main h1').first()).toBeVisible()
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(wide, `${path} scrolls sideways`).toBeLessThanOrEqual(0)
      expect(await page.locator('body').innerText(), path).not.toMatch(/NaN|undefined|Invalid Date/)
      await page.addScriptTag({ path: AXE })
      const violations = await page.evaluate(async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const r = await (window as any).axe.run(document, {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
          // Cards are one link with a short spoken name that starts with the visible title; this rule wants every word on the card.
          rules: { 'label-content-name-mismatch': { enabled: false } },
        })
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return r.violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`)
      })
      expect(violations, path).toEqual([])
    }
    expect(errors).toEqual([])
  })
}

test('a new player can play a friend’s code for a level they have not reached', async ({ page }) => {
  await page.goto('/daily')
  await page.getByLabel('Challenge code', { exact: true }).fill('ff7-k3q9z')
  await page.getByRole('button', { name: 'Play it' }).click()
  await page.waitForTimeout(400)
  await page.locator('[data-start]').click()
  await inPlay(page)
  await page.goto('/play/focus-finder/7')
  await expect(page.getByRole('heading', { name: 'Level locked' })).toBeVisible()
})

test('a daily link always opens that day’s own game, and never a future one', async ({ page }) => {
  const seen = new Set<string>()
  for (const g of ['focus-finder', 'memory-matrix', 'pattern-pulse', 'switch-sprint']) {
    await page.goto(`/play/${g}/daily?date=2030-01-01`)
    await expect(page.locator('[data-start]')).toBeVisible()
    seen.add(new URL(page.url()).pathname)
  }
  expect([...seen]).toHaveLength(1)
})

test('a page that cannot be downloaded leaves the menus working', async ({ page }) => {
  await page.route('**/assets/ProgressPage*', (r) => r.abort())
  await page.goto('/progress')
  await expect(page.getByRole('heading', { name: 'This page didn’t load' })).toBeVisible()
  await page.locator('a[href="/worlds"]:visible').last().click()
  await expect(page.getByRole('heading', { name: /Four worlds/ })).toBeVisible()
})

for (const [name, setup] of Object.entries({
  'unreadable save': () => localStorage.setItem('mindlands:save', '{oops'),
  'storage blocked': () =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new Error('denied')
      },
    }),
  'storage full': () => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  },
})) {
  test(`the app still opens and plays with ${name}`, async ({ page }) => {
    const crashes: string[] = []
    page.on('pageerror', (e) => crashes.push(e.message))
    await page.addInitScript(setup)
    for (const path of ['/', '/quest', '/progress', '/settings']) {
      await page.goto(path)
      await expect(page.locator('main h1').first()).toBeVisible()
    }
    await start(page, '/play/switch-sprint/1')
    await inPlay(page)
    expect(crashes).toEqual([])
  })
}

test('sound: nothing is created until it is turned on, and the choice survives a reload', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { made: number }
    w.made = 0
    const Real = window.AudioContext
    window.AudioContext = class extends Real {
      constructor(o?: AudioContextOptions) {
        super(o)
        w.made++
      }
    }
  })
  const made = () => page.evaluate(() => (window as unknown as { made: number }).made)
  await page.goto('/settings')
  await page.locator('main h1').click()
  expect(await made()).toBe(0)
  await page.getByRole('button', { name: 'Unmute sound' }).click()
  await expect.poll(made).toBe(1)
  await expect.poll(async () => (await readSave(page)).preferences.sound).toBe(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Mute sound', exact: true })).toBeVisible()
  expect(await made()).toBe(0) // on, but still waiting for the first tap
  await page.getByRole('button', { name: 'Mute sound', exact: true }).click()
  await expect.poll(async () => (await readSave(page)).preferences.sound).toBe(false)
})

test('progress made in one tab appears in another', async ({ page, context }) => {
  await withSave(page, clearedSave())
  await page.goto('/settings')
  const other = await context.newPage()
  await other.goto('/profile')
  await page
    .getByRole('switch', { name: /Reduce motion/ })
    .or(page.getByLabel(/Reduce motion/))
    .first()
    .press('Space')
  await expect(other.locator('html')).toHaveClass(/reduce-motion/)
})

test('opening another page moves keyboard focus to its heading and starts at the top', async ({ page }) => {
  await page.goto('/')
  for (const [link, heading] of [
    ['/about', /brain-training arcade/],
    ['/faq', /Frequently asked/],
  ] as const) {
    await page.locator(`footer a[href="${link}"]`).click()
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeFocused()
    expect(await page.evaluate(() => scrollY)).toBe(0)
  }
})

test('a player whose storage fills up mid-visit is told, once', async ({ page }) => {
  await page.goto('/settings')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.getByRole('button', { name: 'Unmute sound' }).click()
  await expect(page.getByText('Progress not saved')).toHaveCount(1)
})
