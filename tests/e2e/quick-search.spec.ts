import { test, expect } from './fixtures'
import { english, expectRoute, expectTop } from './navigation'

const search = english + '/search'
const start = english + '/13'

for (const [action, query] of [
  ['See all', 'love'],
  ['Advanced search', 'John 3,16'],
  ['Search', 'In the beginning'],
  ['Enter', '"In the beginning"'],
  ['Empty', '']
]) {
  test(
    `Q04–09 | ${action} opens the full search with the current query`,
    { tag: '@mobile' },
    async ({ page }) => {
      await page.goto(english + '#13')
      const nav = page.getByRole('navigation')
      const input = nav.getByRole('combobox')
      const popup = nav.getByRole('dialog')
      await input.fill(query)
      if (action === 'See all' || action === 'Advanced search') {
        await expect(popup.getByTitle('Jump to main text')).toHaveCount(
          action === 'See all' ? 3 : 1
        )
        await popup.getByRole('link', { name: new RegExp(action) }).click()
      } else if (action === 'Enter') {
        await input.press('Enter')
      } else {
        await nav.getByRole('button', { name: 'Search', exact: true }).click()
      }
      await expectRoute(page, search, query ? { q: query } : {})
      await expect(page.getByRole('searchbox')).toHaveValue(query)
      await expect(popup).toBeHidden()
      await expectTop(page)
      if (query)
        await expect(page.getByRole('main').getByTitle('Jump to main text').first()).toBeVisible()
      else await expect(page.getByText('Try a passage, a name or an exact phrase')).toBeVisible()
    }
  )
}

test('Q10 Q13 | rapid edits replace earlier links, including when there are no results', async ({
  page
}) => {
  await page.goto(start)
  const input = page.getByRole('combobox')
  const popup = page.getByRole('dialog')
  await input.fill('love')
  await expect(popup.getByTitle('Jump to main text')).toHaveCount(3)
  await input.fill('John 3,16')
  await input.fill('zzzzxyz')
  await expect(popup.getByText(/No results/)).toBeVisible()
  await expect(popup.getByRole('link')).toHaveCount(0)
  await expect(page).toHaveURL(start)
})

for (const method of ['Escape', 'Close search', 'Outside', 'Clear search']) {
  test(`Q11 Q12 | ${method} dismisses the popup without navigating`, async ({ page }) => {
    await page.goto(start)
    const input = page.getByRole('combobox')
    const popup = page.getByRole('dialog')
    await input.fill('love')
    await expect(popup.getByRole('link', { name: /See all/ })).toBeVisible()
    if (method === 'Escape') await input.press('Escape')
    else if (method === 'Outside') await page.getByRole('heading', { level: 4 }).click()
    else await page.getByRole('button', { name: method, exact: true }).click()
    await expect(popup).toBeHidden()
    await expect(input).toHaveAttribute('aria-expanded', 'false')
    await expect(input).toHaveValue(method === 'Clear search' ? '' : 'love')
    await expect(page).toHaveURL(start)
  })
}

test(
  'Q06 Q15 S03 | the two inputs remain independent until quick search is submitted',
  { tag: '@mobile' },
  async ({ page }) => {
    const initial = search + '?q=love&prefix=0'
    await page.goto(initial)
    const full = page.getByRole('searchbox')
    const quick = page.getByRole('combobox', { name: 'Quick search' })
    const popup = page.getByRole('dialog')
    await expect(full).toHaveValue('love')
    await page.getByRole('button', { name: 'Load more' }).click()
    await quick.fill('John 3,16')
    await expect(popup.getByText('1 result', { exact: true })).toBeVisible()
    await expect(full).toHaveValue('love')
    await expect(page.getByRole('main').getByTitle('Jump to main text')).toHaveCount(30)
    await expect(page).toHaveURL(initial)
    await quick.press('Escape')
    await full.fill('mt5,3-12')
    await full.press('Enter')
    await expectRoute(page, search, { q: 'mt5,3-12', prefix: '0' })
    await expect(quick).toHaveValue('John 3,16')
    await page.getByRole('main').getByRole('button', { name: 'Clear search' }).click()
    await expect(full).toHaveValue('')
    await expect(quick).toHaveValue('John 3,16')
    await quick.press('Enter')
    await expectRoute(page, search, { q: 'John 3,16' })
    await expect(full).toHaveValue('John 3,16')
    await expect(page.getByRole('main').getByTitle('Jump to main text')).toHaveCount(1)
  }
)

test('R09 | keyboard arrows focus quick results and Enter opens the focused verse', async ({
  page
}) => {
  await page.goto(start)
  const input = page.getByRole('combobox')
  await input.fill('John 3,16')
  const reference = page.getByRole('dialog').getByRole('link', { name: /John 3,16/ })
  await expect(reference).toBeVisible()
  await input.press('ArrowDown')
  await expect(reference).toBeFocused()
  await reference.press('ArrowUp')
  await expect(input).toBeFocused()
  await input.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expectRoute(page, english + '#27', { q: 'John 3,16', verse: 'jn.3.16' })
  await expect(page.locator('[data-search-target] mark')).toBeInViewport()
})
