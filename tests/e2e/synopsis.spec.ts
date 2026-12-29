import { test, expect } from './fixtures'
import {
  citation,
  english,
  expectDedicated,
  expectSection,
  leadingCitation,
  openInNewTab,
  section
} from './navigation'

const columns = [
  { gospel: 'Matthew', second: 6, last: 364, previous: 354 },
  { gospel: 'Mark', second: 13, last: 363, previous: 352 },
  { gospel: 'Luke', second: 2, last: 365, previous: 356 },
  { gospel: 'John', second: 13, last: 367, previous: 366 }
]

for (const { gospel, second, last, previous } of columns) {
  test(
    `M01–05 M12 | ${gospel} arrows follow leading texts within the column`,
    { tag: '@mobile' },
    async ({ page }) => {
      await page.goto(english)
      const first = leadingCitation(page, 1, gospel)
      await expect(first.getByRole('link')).toHaveCount(1)
      await first.getByTitle('Next main text').click()
      await expectSection(page, second)

      const middle = leadingCitation(page, second, gospel)
      await expect(middle.getByTitle('Next main text')).toBeVisible()
      await expect(middle.getByRole('link')).toHaveCount(2)
      await middle.getByTitle('Previous main text').click()
      await expectSection(page, 1)
    }
  )

  test(`M04 M13 | ${gospel} ends at ${last} and skips back to ${previous}`, async ({ page }) => {
    await page.goto(`${english}#${last}`)
    const end = leadingCitation(page, last, gospel)
    await expect(end.getByRole('link')).toHaveCount(1)
    await end.getByTitle('Previous main text').click()
    await expectSection(page, previous)
    await leadingCitation(page, previous, gospel).getByTitle('Next main text').click()
    await expectSection(page, last)
  })
}

test(
  'M06 M08 M14 | compasses and history disambiguate both genealogies',
  { tag: '@mobile' },
  async ({ page }) => {
    await page.goto(`${english}#6`)
    await citation(page, 6, 'Luke 3,23-38').getByTitle('Jump to main text').click()
    await expectSection(page, 19)
    await expect(citation(page, 19, 'Luke 3,23-38').getByTitle('Next main text')).toBeVisible()
    await citation(page, 19, 'Matthew 1,1-17').getByTitle('Jump to main text').click()
    await expectSection(page, 6)
    await expect(citation(page, 6, 'Matthew 1,2-17').getByTitle('Previous main text')).toBeVisible()
    for (const id of [19, 6]) {
      await page.goBack()
      await expectSection(page, id)
    }
    for (const id of [19, 6]) {
      await page.goForward()
      await expectSection(page, id)
    }
  }
)

for (const verse of [15, 19]) {
  test(`M07 M15 | Mark 16,${verse} points to its leading passage`, async ({ page }) => {
    await page.goto(`${english}#365`)
    await citation(page, 365, `Mark 16,${verse}`).getByTitle('Jump to main text').click()
    await expectSection(page, 363)
    await expect(citation(page, 363, 'Mark 16,9-20')).toBeVisible()
  })
}

test('M08 M17 | keyboard navigation and history survive long jumps', async ({ page }) => {
  await page.goto(english)
  await leadingCitation(page, 1, 'Mark').getByTitle('Next main text').press('Enter')
  await expectSection(page, 13)
  await leadingCitation(page, 13, 'Mark').getByTitle('Next main text').click()
  await expectSection(page, 16)
  await page.goBack()
  await expectSection(page, 13)
  await page.goBack()
  await expectSection(page, 1)
  await page.goForward()
  await expectSection(page, 13)
  await page.goForward()
  await expectSection(page, 16)
})

test(
  'M09 M10 D03 | separate view and history preserve the section',
  { tag: '@mobile' },
  async ({ page }) => {
    await page.goto(`${english}#13`)
    await section(page, 13).getByTitle('Open separately').click()
    await expectDedicated(page, 13)
    await page.goBack()
    await expectSection(page, 13)
    await page.goForward()
    await expectDedicated(page, 13)
    await page.goBack()
    await expectSection(page, 13)
  }
)

test('I06 | section links work in a new tab without changing the original history', async ({
  page
}) => {
  const base = '/hu/ESV'
  await page.goto(base + '/index')
  await page.getByRole('link', { name: '1', exact: true }).click()
  await expectSection(page, 1, base)
  const matthew = citation(page, 6, 'Matthew 1,2-17')
  await expect(matthew.getByRole('link', { name: 'Következő törzsszöveg' })).toHaveAttribute(
    'href',
    base + '#7'
  )
  await expect(matthew.getByRole('link', { name: 'Előző törzsszöveg' })).toHaveAttribute(
    'href',
    base + '#1'
  )
  const compass = citation(page, 6, 'Luke 3,23-38').getByRole('link')
  await expect(compass).toHaveAttribute('href', base + '#19')

  const open = section(page, 6).getByRole('link', { name: 'Megnyitás külön oldalon' })
  await expect(open).toHaveAttribute('href', base + '/6')
  // The menu is browser UI. Verify the app leaves the link's native context menu enabled.
  const menu = await open.evaluateHandle((link) => {
    const state = { event: null as Event | null }
    link.addEventListener('contextmenu', (event) => (state.event = event), { once: true })
    return state
  })
  await open.click({ button: 'right' })
  expect(await menu.evaluate((state) => state.event?.defaultPrevented)).toBe(false)
  await page.keyboard.press('Escape')
  const tab = await openInNewTab(open)
  await expectDedicated(tab, 6, base)
  await expect(tab.getByRole('link', { name: 'Megnyitás kontextusban' })).toHaveAttribute(
    'href',
    base + '#6'
  )
  await tab.close()
  await expect(page).toHaveURL(base + '#1')
  await page.goBack()
  await expect(page).toHaveURL(base + '/index')
})

test('M16 | opening a different visible section records its own hash before the dedicated page', async ({
  page
}) => {
  await page.goto(`${english}#365`)
  await expect(section(page, 365)).toBeVisible()
  const open = section(page, 366).getByTitle('Open separately')
  await open.scrollIntoViewIfNeeded()
  await expect(page).toHaveURL(`${english}#365`)
  await open.click()
  await expectDedicated(page, 366)
  await page.goBack()
  await expectSection(page, 366)
  await page.goBack()
  await expectSection(page, 365)
})

test(
  'D01 D04 D05 | a standalone passage can be reloaded and opened in context',
  { tag: '@mobile' },
  async ({ page }) => {
    await page.goto(`${english}/6`)
    await expectDedicated(page, 6)
    await page.reload()
    await expectDedicated(page, 6)
    await expect(page.getByText('Luke 3,23-38', { exact: true })).toBeVisible()
    await expect(page.locator('.citation-header button, .citation-header a')).toHaveCount(0)
    await section(page, 6).getByTitle('Open in Synopsis').click()
    await expectSection(page, 6)
    await page.goBack()
    await expectDedicated(page, 6)
  }
)

test(
  'R04 R06 | direct links and reloads align the final long heading',
  { tag: '@mobile' },
  async ({ page }) => {
    await page.goto(`${english}#367`)
    await expectSection(page, 367)
    await page.reload()
    await expectSection(page, 367)
  }
)

for (const invalid of [358, 999]) {
  test(`R08 | nonexistent section ${invalid} displays a recoverable error`, async ({ page }) => {
    await page.goto(`${english}/${invalid}`)
    await expect(
      page.getByRole('heading', { name: /Not found|Az oldal nem található/ })
    ).toBeVisible()
    await page.getByRole('link', { name: 'Index', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Index' })).toBeVisible()
  })
}
