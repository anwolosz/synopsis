import { test, expect } from './fixtures'
import {
  english,
  expectDedicated,
  expectReadable,
  expectSection,
  expectTop,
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

test('H10 H11 | internal links open their own pages and history restores the previous route', async ({
  page
}) => {
  await page.goto('/en/contact')
  await page.getByRole('paragraph').getByRole('link', { name: 'Sources' }).click()
  await expect(page).toHaveURL('/en/sources')
  await expectTop(page)
  await page.getByRole('link', { name: 'About', exact: true }).click()
  await expect(page).toHaveURL('/en/about')
  await page
    .getByRole('listitem')
    .filter({ hasText: 'Body texts:' })
    .getByRole('link', { name: 'Index' })
    .click()
  await expect(page).toHaveURL(english + '/index')
  await expectTop(page)
  await page.goBack()
  await expect(page).toHaveURL('/en/about')
  await page.goForward()
  await expect(page).toHaveURL(english + '/index')
})

for (const id of [1, 19, 367]) {
  test(`I01 I02 I04 | Index number and title for ${id} open distinct destinations`, async ({
    page
  }) => {
    await page.goto(english + '/index')
    const row = page.getByRole('row').filter({
      has: page.getByRole('rowheader', { name: String(id), exact: true })
    })
    await row.getByRole('link', { name: String(id), exact: true }).click()
    await expectSection(page, id)
    await page.goBack()
    await expect(page).toHaveURL(english + '/index')
    // Let history navigation finish before clicking a row deep in the Index.
    // Either restored scroll position is valid as long as the chosen link is readable.
    const title = row.getByRole('cell').getByRole('link')
    await title.evaluate((link) => link.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await expectReadable(title)
    await title.click()
    await expectDedicated(page, id)
  })
}

test('I05 | Index links use the newly selected translation', async ({ page }) => {
  await page.goto(english + '/index')
  await chooseTranslation(page, /Szent István/)
  await expect(page).toHaveURL('/en/SZIT/index')
  await page.getByRole('link', { name: 'Keresztelő János', exact: true }).click()
  await expectDedicated(page, 13, '/en/SZIT')
})

for (const [label, path] of [
  ['1', '#1'],
  ['Prologue', '/1']
]) {
  test(`I06 | opening Index link "${label}" in a fresh tab preserves the selected language and translation`, async ({
    page,
    context
  }) => {
    await page.goto('/hu/ESV/index')
    const link = page.getByRole('link', { name: label, exact: true })
    const target = await link.getAttribute('href')
    expect(target).toBeTruthy()
    // Opening the actual href exercises native navigation without relying on OS shortcuts.
    const tab = await context.newPage()
    await tab.goto(new URL(target!, page.url()).href)
    await expect(tab).toHaveURL('/hu/ESV' + path)
    if (path === '#1') await expectSection(tab, 1, '/hu/ESV')
    else await expectDedicated(tab, 1, '/hu/ESV')
  })
}
