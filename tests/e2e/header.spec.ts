import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import {
  english,
  expectDedicated,
  expectSection,
  expectTop,
  openInNewTab,
  chooseTranslation
} from './navigation'

for (const [label, path, title] of [
  ['Synopsis', english, 'Synopsis'],
  ['Index', english + '/index', 'Index'],
  ['About', '/en/about', 'About'],
  ['Sources', '/en/sources', 'Sources'],
  ['Contact', '/en/contact', 'Contact'],
  ['Szinopszis', english, 'Synopsis'] // Logo
]) {
  test(`H01–05 H07–09 | ${label} opens at the top and clears passage parameters`, async ({
    page
  }) => {
    await page.goto(english + '?q=love#27')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    await page.getByRole('navigation').getByRole('link', { name: label, exact: true }).click()
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toBeVisible()
    await expectTop(page)
  })
}

test('H10 H11 | internal links and header navigation preserve About and Index history', async ({
  page
}) => {
  const nav = page.getByRole('navigation')
  const about = page.getByRole('heading', { level: 1, name: 'About', exact: true })
  await page.goto('/en/contact')
  await page.getByRole('paragraph').getByRole('link', { name: 'Sources' }).click()
  await expect(page).toHaveURL('/en/sources')
  await expectTop(page)
  await nav.getByRole('link', { name: 'About', exact: true }).click()
  await expect(page).toHaveURL('/en/about')
  await expect(about).toBeVisible()
  await expectTop(page)
  await nav.getByRole('link', { name: 'Index', exact: true }).click()
  await expect(page).toHaveURL(english + '/index')
  await expectTop(page)
  await page.goBack()
  await expect(page).toHaveURL('/en/about')
  await expect(about).toBeVisible()
  await page.goForward()
  await expect(page).toHaveURL(english + '/index')
  await expect(page.getByRole('heading', { level: 1, name: 'Index', exact: true })).toBeVisible()
})

function indexRow(page: Page, id: number) {
  return page.getByRole('row').filter({
    has: page.getByRole('rowheader', { name: String(id), exact: true })
  })
}

for (const id of [1, 19, 367]) {
  test(`I01 I02 I04 | Index number and title for ${id} open distinct destinations`, async ({
    page
  }) => {
    await page.goto(english + '/index')
    const row = indexRow(page, id)
    await row.getByRole('link', { name: String(id), exact: true }).click()
    await expectSection(page, id)
    await page.goBack()
    await expect(page).toHaveURL(english + '/index')
    // Let Playwright follow the target while the Index renders in batches after Back.
    const title = row.getByRole('cell').getByRole('link')
    await title.click()
    await expectDedicated(page, id)
  })
}

test('I07 | Index combines stacked references and keeps their individual formatting', async ({
  page
}) => {
  await page.goto(english + '/index')
  await expect(indexRow(page, 119).getByText('16,1-2a.4', { exact: true })).toBeVisible()
  await expect(indexRow(page, 142).getByText('10,1.7-11.14', { exact: true })).toBeVisible()
  const john = indexRow(page, 158).getByText('6,66.67-71', { exact: true })
  await expect(john.locator('.text-body-secondary')).toHaveText('6,66')
  await expect(john.locator('.fw-bold')).toHaveText('.67-71')
})

test('I05 | Index links use the newly selected translation', async ({ page }) => {
  await page.goto(english + '/index')
  await chooseTranslation(page, /Szent István/)
  await expect(page).toHaveURL('/en/SZIT/index')
  const link = page.getByRole('link', { name: 'Keresztelő János', exact: true })
  await expect(link).toHaveAttribute('href', '/en/SZIT/13')
  await link.click()
  await expectDedicated(page, 13, '/en/SZIT')
})

for (const [label, path] of [
  ['1', '#1'],
  ['Prologue', '/1']
]) {
  test(`I06 | opening Index link "${label}" in a fresh tab preserves the selected language and translation`, async ({
    page
  }) => {
    await page.goto('/hu/ESV/index')
    const link = page.getByRole('link', { name: label, exact: true })
    await expect(link).toHaveAttribute('href', '/hu/ESV' + path)
    const tab = await openInNewTab(link)
    if (path === '#1') await expectSection(tab, 1, '/hu/ESV')
    else await expectDedicated(tab, 1, '/hu/ESV')
    await expect(page).toHaveURL('/hu/ESV/index')
  })
}
