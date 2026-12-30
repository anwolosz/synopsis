import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { setupCalendar } from './calendar'
import {
  chooseLanguage,
  chooseTranslation,
  english,
  expectSection,
  expectTop,
  section
} from './navigation'

test.beforeEach(async ({ page }) => setupCalendar(page))

async function expectDay(page: Page, date: string, ids: number[], base = english) {
  await expect(page).toHaveURL(`${base}/calendar/${date}`)
  await expect(page.locator('input[type=date]')).toHaveValue(date)
  await expect(page.getByRole('heading', { level: 4 })).toHaveText(
    ids.map((id) => new RegExp(`^${id}[.] `))
  )
  await expect(page.locator('.citation .bg-warning-subtle').first()).toBeVisible()
}

test('C01–03 C06 H06 | Daily Gospel resolves today and preserves individual dates in history', async ({
  page
}) => {
  await page.goto(english + '#13')
  await expectSection(page, 13)
  await page.getByRole('link', { name: 'Daily Gospel' }).click()
  await expectDay(page, '2026-12-29', [9])
  await expectTop(page)
  await page.getByTitle('Next day').click()
  await expectDay(page, '2026-12-30', [9, 11])
  await page.goBack()
  await expectDay(page, '2026-12-29', [9])
  await page.goForward()
  await expectDay(page, '2026-12-30', [9, 11])
  await page.getByTitle('Previous day').click()
  await expectDay(page, '2026-12-29', [9])
})

test(
  'C04 C05 C10 | date picker, year boundary, leap day and reload',
  { tag: '@mobile' },
  async ({ page }) => {
    await page.goto(english + '/calendar/2026-12-31')
    await expectDay(page, '2026-12-31', [1])
    await page.getByTitle('Next day').click()
    await expectDay(page, '2027-01-01', [8, 9])
    await page.locator('input[type=date]').fill('2024-02-28')
    await expectDay(page, '2024-02-28', [6])
    await page.getByTitle('Next day').click()
    await expectDay(page, '2024-02-29', [13])
    await page.reload()
    await expectDay(page, '2024-02-29', [13])
    await page.getByTitle('Next day').click()
    await expectDay(page, '2024-03-01', [27])
  }
)

for (const id of [9, 11]) {
  test(`C07 C09 | daily reading opens section ${id} in the synopsis`, async ({ page }) => {
    await page.goto(english + '/calendar/2026-12-30')
    await expectDay(page, '2026-12-30', [9, 11])
    await section(page, id).getByTitle('Open in Synopsis').click()
    await expectSection(page, id)
    await page.goBack()
    await expectDay(page, '2026-12-30', [9, 11])
  })
}

test('C11 | Daily Gospel highlights only the requested verses in a stacked citation', async ({
  page
}) => {
  await page.goto(english + '/calendar/2024-03-02')
  await expectDay(page, '2024-03-02', [158])
  await expect(page.locator('.citation .bg-warning-subtle sup')).toHaveText([
    '67', '68', '69', '70', '71'
  ])
})

test('L14 | translation and language switches retain the selected date and readings', async ({
  page
}) => {
  await page.goto(english + '/calendar/2026-12-30')
  await expectDay(page, '2026-12-30', [9, 11])
  await chooseTranslation(page, /Einheitsübersetzung/)
  await expectDay(page, '2026-12-30', [9, 11], '/en/EU')
  await chooseLanguage(page, 'EN', 'HU')
  await expectDay(page, '2026-12-30', [9, 11], '/hu/SZIT')
})
