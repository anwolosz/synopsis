import { test, expect } from './fixtures'
import { english, expectSection, expectTop } from './navigation'

test.describe('Mobile header', { tag: '@mobile' }, () => {
  test('R01 R02 | menu opens and closes with all destinations and preferences', async ({
    page
  }) => {
    await page.goto(english + '/index')
    const nav = page.getByRole('navigation')
    const toggle = nav.getByRole('button', { name: 'Toggle navigation' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    for (const name of ['Synopsis', 'Index', 'About', 'Sources', 'Contact', 'Daily Gospel']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible()
    }
    await expect(nav.getByRole('button', { name: 'EN', exact: true })).toBeVisible()
    await expect(nav.getByRole('button', { name: 'Translations' })).toBeVisible()
    await toggle.click()
    await expect(nav.getByRole('link', { name: 'Contact' })).toBeHidden()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  test('R03 R04 | selecting Index closes the menu and leaves the wrapped heading readable', async ({
    page
  }) => {
    await page.goto(english + '#13')
    await expectSection(page, 13)
    const toggle = page.getByRole('button', { name: 'Toggle navigation' })
    await toggle.click()
    await page.getByRole('link', { name: 'Index', exact: true }).click()
    await expect(page).toHaveURL(english + '/index')
    await expectTop(page)
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await page.getByRole('link', { name: '2', exact: true }).click()
    await expectSection(page, 2)
  })
})
