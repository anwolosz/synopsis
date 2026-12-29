import { test, expect } from './fixtures'
import { setupCalendar } from './calendar'
import { english, expectDedicated, expectReadable, expectSection, section } from './navigation'

// Clipboard contents can be shared across pages, so keep these in a single worker.
test.describe.configure({ mode: 'default' })
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

for (const inContext of [true, false]) {
  const button = inContext ? 'Copy share link in Synopsis' : 'Copy share link'
  test(`M11 M18 D02 D06 R07 | ${button} copies a clean absolute link without navigating`, async ({
    page,
    context
  }) => {
    const path = english + (inContext ? '#80' : '/80')
    const source =
      english +
      (inContext ? '' : '/80') +
      '?q=love&prefix=0&verse=lk.6.32' +
      (inContext ? '#80' : '')
    await page.goto(english + '/index')
    await page.goto(source)
    const highlight = page.locator('[data-search-target] mark').first()
    if (inContext) await expectReadable(highlight)
    else await expect(highlight).toBeVisible()
    const copy = section(page, 80).getByTitle(button, { exact: true })
    await copy.evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' })
    )
    await expectReadable(copy)
    // Other passages can replace estimated heights without moving the visible button.
    const position = () => copy.evaluate((element) => element.getBoundingClientRect().top)
    const before = await position()
    await copy.click()
    await expect(copy.locator('.bi-check')).toBeVisible()
    const expected = new URL(path, page.url()).href
    const readClipboard = () => page.evaluate(() => navigator.clipboard.readText())
    await expect.poll(readClipboard).toBe(expected)
    await expect(page).toHaveURL(source)
    expect(Math.abs((await position()) - before)).toBeLessThan(2)
    const copied = await readClipboard()
    await page.goBack()
    await expect(page).toHaveURL(english + '/index')
    const tab = await context.newPage()
    await tab.goto(copied)
    if (inContext) await expectSection(tab, 80)
    else await expectDedicated(tab, 80)
  })
}

test('C08 | copy the dedicated link of each reading on a multi-section day', async ({ page }) => {
  await setupCalendar(page)
  await page.goto(english + '/calendar/2026-12-30')
  for (const id of [9, 11]) {
    await section(page, id).getByTitle('Copy share link', { exact: true }).click()
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(new URL(`${english}/${id}`, page.url()).href)
  }
})
