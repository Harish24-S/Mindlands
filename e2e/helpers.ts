import { expect, type Page } from '@playwright/test'

export const GAMES = ['focus-finder', 'memory-matrix', 'pattern-pulse', 'switch-sprint'] as const
export type Game = (typeof GAMES)[number]

/** Collects anything the browser complains about, so a test can insist on silence. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text())
  })
  return errors
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const readSave = (page: Page): Promise<any> => page.evaluate(() => JSON.parse(localStorage.getItem('mindlands:save') ?? 'null'))

/** Start from a save, written once so that later reloads keep whatever the app has done since. */
export async function withSave(page: Page, save: unknown) {
  await page.addInitScript((json) => {
    if (sessionStorage.getItem('e2e')) return
    sessionStorage.setItem('e2e', '1')
    localStorage.setItem('mindlands:save', json)
  }, JSON.stringify(save))
}

/** Every level of every game cleared with one star. */
export function clearedSave() {
  const at = new Date().toISOString()
  const record = { bestScore: 100, stars: 1, plays: 1, completions: 1, bestAccuracy: 0.6, bestTimeMs: 60_000, lastPlayedAt: at }
  const levels = Object.fromEntries(GAMES.flatMap((g) => Array.from({ length: 12 }, (_, i) => [`${g}:${i + 1}`, record])))
  return { version: 5, createdAt: at, updatedAt: at, levels, profile: { name: 'Tester', seed: 7, seenIntros: [...GAMES] } }
}

export async function start(page: Page, path: string) {
  await page.goto(path)
  const button = page.locator('[data-start]')
  const stage = page.locator('.game-stage')
  await expect(button.or(stage).first()).toBeVisible()
  // The page ignores taps that land in the first moments of a new screen.
  await page.waitForTimeout(400)
  if (await button.isVisible()) await button.click()
  await expect(stage).toBeVisible()
}

/** The board accepts input: countdown over, nothing covering it. */
export const inPlay = (page: Page) => expect(page.locator('.game-stage > div:not([inert]) [data-board]')).toBeVisible({ timeout: 15_000 })

/**
 * Plays by reading the screen, the way a player does: labels, the lit tiles, the rule banner.
 * `wrong` picks a wrong answer instead. Keeps going until the page changes.
 */
export async function autoplay(page: Page, game: Game, wrong = false) {
  await page.evaluate(
    ([game, wrong]) => {
      const all = <T extends Element>(sel: string) => [...document.querySelectorAll<T>(sel)]
      const press = (el?: HTMLElement | null) => el?.click()
      const label = (el: Element | null | undefined) =>
        el?.getAttribute('aria-label') ?? el?.querySelector('title')?.textContent ?? el?.textContent?.trim() ?? ''
      let shown: string[] = []
      let lit = ''
      let busy = false
      const soon = (ms: number, run: () => void) => {
        busy = true
        setTimeout(() => {
          run()
          setTimeout(() => (busy = false), 250)
        }, ms)
      }
      const w = window as unknown as { player?: number }
      clearInterval(w.player) // one player at a time, when a test moves on to another game
      w.player = window.setInterval(
        () => {
          if (document.querySelector('[inert] [data-board]') && game !== 'memory-matrix') return
          if (game === 'focus-finder') {
            const targets = all('[data-testid=target-banner] svg[aria-label]').map(label)
            const open = all<HTMLElement>('[role=gridcell][aria-disabled=false][aria-selected=false]')
            press(open.find((t) => targets.includes(label(t)) !== wrong))
          } else if (game === 'memory-matrix') {
            const now = all<HTMLElement>("[role=gridcell][aria-label$=', lit']").map((t) => t.dataset.idx!)
            if (now.length && now.join() !== lit) shown.push(...now)
            lit = now.join()
            if (busy || !shown.length || !document.querySelector('[role=gridcell][aria-disabled=false]')) return
            const path = wrong ? [String((Number(shown[0]) + 1) % 9)] : shown
            shown = []
            busy = true
            path.forEach((idx, i) =>
              setTimeout(
                () => {
                  press(document.querySelector<HTMLElement>(`[data-idx='${idx}']`))
                  if (i === path.length - 1) setTimeout(() => (busy = false), 300)
                },
                250 + i * 340,
              ),
            )
          } else {
            const answers = all<HTMLElement>('[data-board] button[aria-disabled=false]')
            if (busy || !answers.length) return
            let right: HTMLElement | undefined
            if (game === 'pattern-pulse') {
              // Level 1 alternates two items, so the gap repeats the item two places back.
              const twoBack = all('.seq > [role=listitem]').map(label).at(-3)
              right = answers.find((a) => label(a).endsWith(`: ${twoBack}`))
            } else {
              const rule = document.querySelector<HTMLElement>('[data-testid=rule-banner]')!.innerText.toLowerCase()
              const [color, shape] = label(document.querySelector('.game-board svg[aria-label]')).split(' ')
              right = answers.find((a) => label(a).includes(rule.includes('shape') ? ` ${shape}` : `: ${color}`))
            }
            soon(260, () => press(wrong ? answers.find((a) => a !== right) : right))
          }
        },
        game === 'focus-finder' ? 140 : 20,
      )
    },
    [game, wrong] as const,
  )
}

export const results = (page: Page) => page.locator('[data-results-heading]')
