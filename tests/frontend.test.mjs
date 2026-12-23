/* eslint-env node, es2020 */
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

let server
let browser

before(async () => {
  server = await createServer({
    cacheDir: 'node_modules/.vite-frontend',
    server: { host: '127.0.0.1', port: 0, hmr: false }
  })
  await server.listen()
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
})

after(async () => {
  await browser?.close()
  await server?.close()
})

async function openPage(t, path, width = 1280) {
  const page = await browser.newPage({
    baseURL: server.resolvedUrls.local[0],
    viewport: { width, height: 800 }
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  page.setDefaultTimeout(15000)
  await page.goto(path)
  return page
}

async function select(page, icon, choice) {
  const menu = page.locator('.navbar .dropdown').filter({ has: page.locator(icon) })
  await menu.locator('.dropdown-toggle').click()
  await menu.locator('.dropdown-item').filter({ hasText: choice }).click()
}

test('the mobile menu opens links and selectors together, with the first link next in tab order', async t => {
  const page = await openPage(t, '/hu/about', 375)
  const toggle = page.getByRole('button', { name: 'Toggle navigation' })
  const first = page.locator('.navbar-nav').getByRole('link', { name: 'Szinopszis', exact: true })
  await page.locator('h1').waitFor()
  assert.equal(await page.locator('.navbar .nav-link:visible').count(), 0)
  await toggle.press('Enter')
  await page.locator('.navbar-collapse.show').waitFor()
  await page.keyboard.press('Tab')
  assert.equal(await first.evaluate(el => el === document.activeElement), true)
  assert.equal(await page.locator('.navbar .nav-link:visible').count(), 6)
  assert.equal(await page.locator('.navbar .dropdown-toggle:visible').count(), 2)
  await toggle.click()
  await first.waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.navbar .dropdown-toggle:visible').count(), 0)
})

test('the desktop navigation keeps the language and Bible controls in one row on the right', async t => {
  const page = await openPage(t, '/hu/about')
  await page.locator('h1').waitFor()
  const lastLink = await page.locator('.navbar .nav-link').last().boundingBox()
  const [language, bible] = await page.locator('.navbar .dropdown-toggle').evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().toJSON()))
  assert.ok(lastLink.x + lastLink.width <= language.x)
  assert.ok(language.right <= bible.left)
  assert.equal(language.top, bible.top)
  assert.equal(language.height, bible.height)
})

test('changing interface language selects its default Bible and retains the section', async t => {
  const page = await openPage(t, '/hu/RUF/11')
  await page.getByText('egy Názáret nevű városban').first().waitFor()
  await select(page, '.bi-globe2', 'EN')
  await page.waitForURL('/en/ESV/11')
  await page.getByText('And he went and lived in a city called Nazareth').first().waitFor()
  await select(page, '.bi-globe2', 'HU')
  await page.waitForURL('/hu/SZIT/11')
  await page.getByText('Odaérve Názáret városában').first().waitFor()
})

test('changing only the Bible keeps the interface language and section across reload', async t => {
  const page = await openPage(t, '/hu/SZIT/11')
  await select(page, '.bi-book', 'Biblia Tysiąclecia')
  await page.waitForURL('/hu/BT/11')
  const heading = page.getByRole('heading', { name: '11. Dziecięctwo Jezusa w Nazarecie' })
  await heading.waitFor()
  await page.reload()
  await heading.waitFor()
  await page.getByRole('link', { name: 'Leírás' }).waitFor()
  await select(page, '.bi-book', 'Einheitsübersetzung')
  await page.waitForURL('/hu/EU/11')
  await page.getByRole('heading', { name: '11. Kindheit Jesu in Nazareth' }).waitFor()
})

test('language changes on About carry through to the next Bible page', async t => {
  const page = await openPage(t, '/hu/about')
  await select(page, '.bi-globe2', 'EN')
  await page.waitForURL('/en/about')
  await page.locator('.navbar').getByRole('link', { name: 'Index', exact: true }).click()
  await page.waitForURL('/en/ESV/index')
  await page.getByRole('link', { name: 'The Childhood of Jesus at Nazareth', exact: true }).click()
  await page.waitForURL('/en/ESV/11')
  await page.getByRole('heading', { name: '11. The Childhood of Jesus at Nazareth' }).waitFor()
})

test('the section link opens the correct passage in the full synopsis', async t => {
  const page = await openPage(t, '/hu/SZIT/11')
  await page.getByTitle('Megnyitás kontextusban', { exact: true }).click()
  await page.waitForURL('/hu/SZIT#11')
  await page.waitForFunction(() => {
    const rect = document.getElementById('11')?.getBoundingClientRect()
    return rect && rect.top >= 0 && rect.bottom < window.innerHeight
  })
  await page.getByRole('heading', { name: 'Szinopszis', exact: true }).waitFor()
})

for (const [path, title] of [['/hu/szit/11', 'Jézus gyermeksége Názáretben'], ['/en/esv/11', 'The Childhood of Jesus at Nazareth']]) {
  test('direct section links accept lowercase translation codes at ' + path, async t => {
    const page = await openPage(t, path)
    await page.getByRole('heading', { name: '11. ' + title }).waitFor()
    assert.equal(new URL(page.url()).pathname, path.replace(/\/(szit|esv)\//, code => code.toUpperCase()))
  })
}
