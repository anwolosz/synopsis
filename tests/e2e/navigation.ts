import { expect, type Locator, type Page } from '@playwright/test'

export const english = '/en/ESV'

export async function openInNewTab(link: Locator) {
  const context = link.page().context()
  // Headless Chromium supports middle-click. WebKit opens middle-clicks in the same tab.
  const chromium = context.browser()?.browserType().name() === 'chromium'
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    link.click(chromium ? { button: 'middle' } : { modifiers: ['ControlOrMeta'] })
  ])
  return tab
}

export function section(page: Page, id: number) {
  return page.locator(`[id="${id}"]`)
}

export function synopsisSection(page: Page, id: number) {
  return page.locator('.synopsis-section').filter({ has: section(page, id) })
}

export function citation(page: Page, id: number, reference: string) {
  return synopsisSection(page, id).locator('.citation-header').filter({ hasText: reference })
}

export function citationCell(page: Page, id: number, reference: string) {
  return synopsisSection(page, id)
    .locator('.content > div')
    .filter({ has: page.getByText(reference, { exact: true }) })
}

export function leadingCitation(page: Page, id: number, gospel: string) {
  return synopsisSection(page, id).locator('.leading .citation-header').filter({ hasText: gospel })
}

export async function expectTop(page: Page) {
  await expect
    .poll(() => page.evaluate(() => window.scrollY), {
      message: 'Page should start at the top'
    })
    .toBe(0)
}

// Check highlights and copy buttons after layout settles below the sticky navigation.
export async function expectReadable(target: Locator) {
  await expect(target).toBeVisible()
  await expect
    .poll(
      () =>
        target.evaluate(async (element) => {
          const header = document.querySelector('nav')!
          const frame = () => new Promise(requestAnimationFrame)
          const start = element.getBoundingClientRect().top
          await frame()
          await frame()
          const { top, bottom, left, right } = element.getBoundingClientRect()
          const gap = top - header.getBoundingClientRect().bottom
          return {
            stable: Math.abs(top - start) < 1,
            belowHeader: gap >= 0,
            inViewport: bottom <= innerHeight && left >= 0 && right <= innerWidth
          }
        }),
      { message: `Expected ${target} to be readable below the navigation bar` }
    )
    .toEqual({ stable: true, belowHeader: true, inViewport: true })
}

export async function expectSection(page: Page, id: number, base = english) {
  await expect(page).toHaveURL(`${base}#${id}`)
  const title = section(page, id).getByRole('heading')
  await expect(title).toHaveText(new RegExp(`^${id}[.] .+`))
}

export async function expectDedicated(page: Page, id: number, base = english) {
  await expect(page).toHaveURL(`${base}/${id}`)
  const title = section(page, id).getByRole('heading')
  await expect(title).toHaveText(new RegExp(`^${id}[.] .+`))
  await expectTop(page)
}

// Compare decoded parameters independently of their order and URL encoding.
export async function expectRoute(page: Page, path: string, query: Record<string, string>) {
  await expect(page).toHaveURL((url) => url.pathname + url.hash === path)
  await expect
    .poll(() => [...new URL(page.url()).searchParams].sort())
    .toEqual(Object.entries(query).sort())
}

export async function chooseLanguage(page: Page, current: 'EN' | 'HU', next: 'EN' | 'HU') {
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: current, exact: true }).click()
  await nav.locator('.dropdown-menu').getByRole('button', { name: next, exact: true }).click()
}

export async function chooseTranslation(page: Page, name: RegExp) {
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: /^(Translations|Fordítások)$/ }).click()
  await nav.getByRole('button', { name }).click()
}
