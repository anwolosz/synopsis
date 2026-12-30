import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { english, expectReadable, expectRoute, expectTop, section } from './navigation'

const search = english + '/search'
const results = (page: Page) => page.getByRole('main').getByTitle('Jump to main text')
const quick = (page: Page) => page.getByRole('combobox', { name: 'Quick search' })

async function expectHit(page: Page, reference: string, text: RegExp) {
  const verse = page.locator('[data-search-target]')
  await expect(verse.locator('sup')).toHaveText(reference)
  await expect(verse.locator('mark').first()).toHaveText(text)
  await expectReadable(verse.locator('mark').first())
}

for (const source of ['Quick search', 'Search page']) {
  const fromHeader = source === 'Quick search'
  test.describe(source, { tag: '@mobile' }, () => {
    test('Q01 Q02 Q14 S01 S04 S05 | verse link reveals the selected highlight even far below the title', async ({
      page
    }) => {
      await page.goto(fromHeader ? english + '#6' : search + '?q=John+3,16')
      if (fromHeader) await quick(page).fill('John 3,16')
      const list = page.getByRole(fromHeader ? 'dialog' : 'main')
      await list.getByRole('link', { name: 'John 3,16 (ESV)' }).click()
      await expect(page.getByRole('dialog')).toBeHidden()
      await expectRoute(page, english + '#27', { q: 'John 3,16', verse: 'jn.3.16' })
      await expectHit(page, '16', /For God so loved/)
    })

    test('Q03 Q14 S02 | section title opens the dedicated page at the top', async ({ page }) => {
      await page.goto(fromHeader ? english + '#13' : search + '?q=mt5,3')
      if (fromHeader) await quick(page).fill('mt5,3')
      const list = page.getByRole(fromHeader ? 'dialog' : 'main')
      await list.getByRole('link', { name: '51. The Beatitudes' }).click()
      await expect(page.getByRole('dialog')).toBeHidden()
      await expectRoute(page, english + '/51', { q: 'mt5,3', verse: 'mt.5.3' })
      await expectTop(page)
      await expect(section(page, 51).getByRole('heading')).toHaveText('51. The Beatitudes')
      await expectHit(page, '3', /poor in spirit/)
    })
  })
}

test('S16 | search highlights a leading verse in the second card of a stack', async ({ page }) => {
  await page.goto(search + '?q=John+6,67')
  await page.getByRole('link', { name: 'John 6,67 (ESV)' }).click()
  await expectRoute(page, english + '#158', { q: 'John 6,67', verse: 'jn.6.67' })
  await expectHit(page, '67', /So Jesus said to the twelve/)
})

test('S06 | different results in the same section target distinct verses', async ({ page }) => {
  await page.goto(search + '?q=mt5,3-12')
  for (const [verse, text] of [
    ['3', /poor in spirit/],
    ['4', /those who mourn/]
  ] as const) {
    await page.getByRole('link', { name: `Matthew 5,${verse} (ESV)` }).click()
    await expectRoute(page, english + '#51', { q: 'mt5,3-12', verse: 'mt.5.' + verse })
    await expectHit(page, verse, text)
    await page.goBack()
    await expect(page).toHaveURL(search + '?q=mt5,3-12')
  }
})

test('S07 S10 S11 | translated results preserve filters, UI language and the selected verse', async ({
  page
}) => {
  await page.goto(search + '?q=mt5,3-12')
  await page.getByRole('checkbox', { name: 'German', exact: true }).check()
  const filters = { q: 'mt5,3-12', translations: 'ESV,EU' }
  await expectRoute(page, search, filters)
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'German', exact: true })).toBeChecked()
  await expect(page.getByRole('searchbox')).toHaveValue(filters.q)
  await page.getByRole('link', { name: 'Matthäus 5,3 (EU)' }).click()
  await expectRoute(page, '/en/EU#51', { ...filters, verse: 'mt.5.3' })
  await expect(page.getByRole('combobox', { name: 'Quick search' })).toBeVisible()
  await expectHit(page, '3', /Selig/)
  await page.goBack()
  await expectRoute(page, search, filters)
  await page.getByRole('link', { name: '51. Die Seligpreisungen' }).first().click()
  await expectRoute(page, '/en/EU/51', { ...filters, verse: 'mt.5.3' })
  await expectTop(page)
  await expectHit(page, '3', /Selig/)
})

test(
  'S08 S09 | Load more appends results without changing the URL and Back restores the search',
  { tag: '@mobile' },
  async ({ page }) => {
    await page.goto(search + '?q=love&prefix=0')
    const rows = results(page)
    await expect(rows).toHaveCount(15)
    const firstBatch = await rows.allTextContents()
    await page.getByRole('button', { name: 'Load more' }).click()
    await expect(rows).toHaveCount(30)
    const filters = { q: 'love', prefix: '0' }
    await expectRoute(page, search, filters)
    const expanded = await rows.allTextContents()
    expect(expanded.slice(0, 15)).toEqual(firstBatch)
    expect(new Set(expanded).size).toBe(30)

    const result = rows.nth(23)
    const verse = new URL(
      await result.evaluate((link) => (link as HTMLAnchorElement).href)
    ).searchParams.get('verse')!
    await result.click()
    await expect(page).toHaveURL(
      (url) => url.hash !== '' && url.searchParams.get('verse') === verse
    )
    await expectHit(page, verse.split('.')[2], /^love$/i)
    await page.goBack()
    await expectRoute(page, search, filters)
    await expect(page.getByRole('searchbox')).toHaveValue('love')
    await expect(
      page.getByRole('checkbox', { name: 'Whole words only', includeHidden: true })
    ).toBeChecked()
    await expect(rows.first()).toBeVisible()
  }
)

test('S10 S11 | Gospel and word filters change the results and survive reloading', async ({
  page
}) => {
  await page.goto(search + '?q=love')
  await expect(results(page)).toHaveCount(15)
  await page.getByRole('checkbox', { name: 'John', exact: true }).uncheck()
  await page.getByRole('checkbox', { name: 'Whole words only' }).check()
  await page.getByRole('checkbox', { name: 'Ignore missing accents' }).uncheck()
  await page.getByRole('combobox', { name: 'Match' }).selectOption('any')
  const query = { q: 'love', gospel: 'mt,mk,lk', mode: 'any', prefix: '0', accents: '0' }
  await expectRoute(page, search, query)
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Match' })).toHaveValue('any')
  await expect(page.getByRole('checkbox', { name: 'John', exact: true })).not.toBeChecked()
  await expect(results(page).first()).toBeVisible()
  await expect(results(page).filter({ hasText: 'John' })).toHaveCount(0)
  await expect(page.getByRole('main').locator('mark').first()).toHaveText(/^love$/i)
})

for (const [example, first] of [
  ['John 3,16', 'John 3,16'],
  ['mt5,3-12', 'Matthew 5,3'],
  ['"In the beginning"', 'John 1,1']
]) {
  test(`S12 S15 | example ${example} round-trips through the URL and produces results`, async ({
    page
  }) => {
    await page.goto(search)
    await page.getByRole('link', { name: example, exact: true }).click()
    await expectRoute(page, search, { q: example })
    await expect(page.getByRole('searchbox')).toHaveValue(example)
    await expect(results(page).filter({ hasText: first }).first()).toBeVisible()
  })
}

test('S13 S14 S15 | editing an expanded search resets the list and clears the old verse', async ({
  page
}) => {
  await page.goto('/hu/SZIT/search?q=Jézus&verse=mt.1.1')
  const input = page.getByRole('searchbox')
  await page.getByRole('button', { name: 'További találatok' }).click()
  await expect(resultsHU(page)).toHaveCount(30)
  await input.fill('János 3,1-16')
  await input.press('Enter')
  await expectRoute(page, '/hu/SZIT/search', { q: 'János 3,1-16' })
  await expect(resultsHU(page).first()).toContainText('János 3,1')
  await expect(resultsHU(page)).toHaveCount(15)
  await page.getByRole('main').getByRole('button', { name: 'Keresés törlése' }).click()
  await expect(page).toHaveURL('/hu/SZIT/search')
  await expect(input).toHaveValue('')
  await expect(resultsHU(page)).toHaveCount(0)
})

function resultsHU(page: Page) {
  return page.getByRole('main').getByTitle('Ugrás a törzsszöveghez')
}
