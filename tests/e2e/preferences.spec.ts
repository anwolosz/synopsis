import type { Locator, Page } from '@playwright/test'
import { test, expect } from './fixtures'
import {
  chooseLanguage,
  chooseTranslation,
  english,
  expectRoute,
  expectSection,
  section
} from './navigation'

async function expectInterface(page: Page, language: 'en' | 'hu') {
  const nav = page.getByRole('navigation')
  await expect(nav.getByRole('button', { name: language.toUpperCase(), exact: true })).toBeVisible()
  await expect(
    nav.getByRole('link', { name: language === 'en' ? 'About' : 'Leírás' })
  ).toBeVisible()
}

// Keep a handle to this document. It becomes invalid on a full page load.
// Also catch a transient scroll to the top even if the router scrolls back later.
async function monitorReading(page: Page, anchor: Locator) {
  await expect(anchor).toBeInViewport()
  const before = await anchor.evaluate((element) => element.getBoundingClientRect().top)
  const monitor = await page.evaluateHandle(() => {
    const state = { reachedTop: false }
    window.addEventListener('scroll', () => {
      if (scrollY === 0) state.reachedTop = true
    })
    return state
  })
  return async () => {
    await expect(page.getByRole('status').filter({ hasText: 'Loading...' })).toBeHidden()
    await expect
      .poll(
        () => anchor.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), before),
        {
          message: 'Keep the reading within a few lines of its original location'
        }
      )
      .toBeLessThan(100)
    expect(
      await monitor.evaluate((state) => state.reachedTop),
      'The page scrolled to the top'
    ).toBe(false)
  }
}

test('L01–09 L11 | interface defaults, manual translations and history stay on the same passage', async ({
  page
}) => {
  const suffix = '?source=reader&note=one+two#13'
  await page.goto(english + suffix)
  await expectSection(page, 13, english + '?source=reader&note=one+two')
  const heading = section(page, 13).getByRole('heading')
  const sameReading = await monitorReading(page, heading)
  const check = async (path: string, language: 'en' | 'hu', text: string) => {
    await expect(page).toHaveURL(path + suffix)
    await expectInterface(page, language)
    await expect(page.getByText(text, { exact: false }).first()).toBeVisible()
    await sameReading()
  }
  await chooseTranslation(page, /Einheitsübersetzung/)
  await check('/en/EU', 'en', 'In jenen Tagen trat Johannes')
  await chooseLanguage(page, 'EN', 'HU')
  await check('/hu/SZIT', 'hu', 'Ezekben a napokban Júdea')
  await chooseTranslation(page, /Károli Gáspár/)
  await check('/hu/KG', 'hu', 'Azokban a napokban pedig eljöve')
  await chooseLanguage(page, 'HU', 'EN')
  await check(english, 'en', 'In those days John the Baptist')
  await page.goBack()
  await check('/hu/KG', 'hu', 'Azokban a napokban pedig eljöve')
  await page.goBack()
  await check('/hu/SZIT', 'hu', 'Ezekben a napokban Júdea')
  await page.goForward()
  await check('/hu/KG', 'hu', 'Azokban a napokban pedig eljöve')
  await page.goForward()
  await check(english, 'en', 'In those days John the Baptist')
})

test('L04–07 L12 | language and translation preserve a verse deep in a long section', async ({
  page
}) => {
  const query = { q: 'John 3,16', verse: 'jn.3.16', gospel: 'jn', source: 'reader' }
  await page.goto(english + '?q=John+3,16&verse=jn.3.16&gospel=jn&source=reader#27')
  const verse = page.locator('[data-search-target]')
  await expect(verse).toContainText('For God so loved')
  const sameReading = await monitorReading(page, verse)
  await chooseLanguage(page, 'EN', 'HU')
  await expectRoute(page, '/hu/SZIT#27', query)
  await expect(verse).toContainText('Mert úgy szerette Isten a világot')
  await sameReading()
  await chooseTranslation(page, /Károli Gáspár/)
  await expectRoute(page, '/hu/KG#27', query)
  await expect(verse).toContainText('Mert úgy szerette Isten e világot')
  await sameReading()
})

test('L03 L10 L16 | a translation can differ from the interface and an explicit URL overrides it', async ({
  page
}) => {
  await page.goto(english + '/13?source=index')
  await chooseTranslation(page, /SBL Greek/)
  await expect(page).toHaveURL('/en/SBLGNT/13?source=index')
  await expectInterface(page, 'en')
  await expect(page.getByText(/Ἐν δὲ ταῖς ἡμέραις/).first()).toBeVisible()
  await page.goto('/hu/ESV/13')
  await expectInterface(page, 'hu')
  await expect(section(page, 13)).toContainText('John the Baptist')
  await chooseLanguage(page, 'HU', 'EN')
  await expect(page).toHaveURL(english + '/13')
  await expectInterface(page, 'en')
})

for (const selection of ['language', 'translation']) {
  const languageChange = selection === 'language'
  const path = languageChange ? '/hu/SZIT/search' : '/en/EU/search'
  const change = (page: Page) =>
    languageChange
      ? chooseLanguage(page, 'EN', 'HU')
      : chooseTranslation(page, /Einheitsübersetzung/)

  test(`L13 | default search results follow a change of ${selection}`, async ({ page }) => {
    await page.goto(english + '/search?q=mt5,3')
    const main = page.getByRole('main')
    const original = main.getByRole('link', { name: 'Matthew 5,3 (ESV)' })
    await expect(original).toBeVisible()
    await change(page)
    await expectRoute(page, path, { q: 'mt5,3' })
    await expect(page.getByRole('searchbox')).toHaveValue('mt5,3')
    const reference = languageChange ? 'Máté 5,3 (SZIT)' : 'Matthäus 5,3 (EU)'
    await expect(main.getByRole('link', { name: reference })).toBeVisible()
    await expect(original).toHaveCount(0)
  })

  test(`L13 | changing ${selection} preserves the query and explicit search filters`, async ({
    page
  }) => {
    const query = { q: 'love', translations: 'ESV', prefix: '0' }
    await page.goto(english + '/search?q=love&translations=ESV&prefix=0')
    await page.getByRole('button', { name: 'Load more' }).click()
    await change(page)
    await expectRoute(page, path, query)
    await expect(page.getByRole('searchbox')).toHaveValue(query.q)
    const wholeWords = languageChange ? 'Csak teljes szavak' : 'Whole words only'
    await expect(page.getByRole('checkbox', { name: wholeWords })).toBeChecked()
    const rows = page
      .getByRole('main')
      .getByTitle(languageChange ? 'Ugrás a törzsszöveghez' : 'Jump to main text')
    await expect(rows.first()).toContainText('(ESV)')
    await expect(rows.filter({ hasNotText: '(ESV)' })).toHaveCount(0)
  })
}

test('L15 R10 | selecting active preferences adds no duplicate history entries', async ({
  page
}) => {
  await page.goto(english + '/13')
  await section(page, 13).getByTitle('Open in Synopsis').click()
  await expectSection(page, 13)
  const sameReading = await monitorReading(page, section(page, 13))
  await chooseLanguage(page, 'EN', 'EN')
  await chooseTranslation(page, /English Standard Version/)
  await expectSection(page, 13)
  await sameReading()
  await page.goBack()
  await expect(page).toHaveURL(english + '/13')
})

for (const path of ['about', 'sources', 'contact']) {
  test(`L17 | ${path} omits translation but remembers the selection for the next passage`, async ({
    page
  }) => {
    await page.goto('/en/' + path)
    await chooseTranslation(page, /Károli Gáspár/)
    await expect(page).toHaveURL('/en/' + path)
    await expectInterface(page, 'en')
    await page.getByRole('link', { name: 'Synopsis', exact: true }).click()
    await expect(page).toHaveURL('/en/KG')
    await expect(section(page, 1)).toContainText('Prológus')
  })
}
