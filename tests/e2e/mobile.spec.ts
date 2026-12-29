import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'
import { english, expectSection, expectTop } from './navigation'

const menuButton = (page: Page) => page.getByRole('button', { name: 'Toggle navigation' })

async function expectMenuClosed(page: Page) {
  await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
  // Bootstrap updates aria-expanded before the collapse animation finishes.
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Index' })).toBeHidden()
}

test.describe('Mobile header', { tag: '@mobile' }, () => {
  test('R01 R02 | menu opens and closes with all destinations and preferences', async ({
    page
  }) => {
    await page.goto(english + '/index')
    const nav = page.getByRole('navigation')
    const toggle = menuButton(page)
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
    await menuButton(page).tap()
    await page.getByRole('link', { name: 'Index', exact: true }).tap()
    await expect(page).toHaveURL(english + '/index')
    await expectMenuClosed(page)
    await expectTop(page)
    await page.getByRole('link', { name: '2', exact: true }).tap()
    await expectSection(page, 2)
  })

  test('R03 R04 | selecting a language or translation closes the menu and keeps the heading visible', async ({
    page
  }) => {
    await page.goto(english + '#2')
    await expectSection(page, 2)
    const nav = page.getByRole('navigation')
    const toggle = menuButton(page)
    await toggle.tap()
    // Both selectors sit at the bottom of the animated panel.
    await expect(nav.getByRole('button', { name: 'Translations' })).toBeInViewport({ ratio: 1 })
    await nav.getByRole('button', { name: 'EN', exact: true }).tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await nav.getByRole('button', { name: 'HU', exact: true }).tap()
    await expectMenuClosed(page)
    await expectSection(page, 2, '/hu/SZIT')

    await toggle.tap()
    const translations = nav.getByRole('button', { name: 'Fordítások' })
    await expect(translations).toBeInViewport({ ratio: 1 })
    await translations.tap()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await nav.getByRole('button', { name: /^KG\b/ }).tap()
    await expectMenuClosed(page)
    await expectSection(page, 2, '/hu/KG')
  })

  test('R03 | reselecting the current page or focusing quick search closes the menu', async ({
    page
  }) => {
    await page.goto(english + '/index')
    const nav = page.getByRole('navigation')
    await menuButton(page).tap()
    await nav.getByRole('link', { name: 'Index' }).tap()
    await expectMenuClosed(page)

    await menuButton(page).tap()
    const input = nav.getByRole('combobox')
    await input.tap()
    await expectMenuClosed(page)
    await expect(input).toBeFocused()
    await expect(page).toHaveURL(english + '/index')
  })
})
