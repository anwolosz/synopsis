import type { Page } from '@playwright/test'

// Use real calendar navigation while keeping the third-party service and the
// computer's local date out of the result. The second fixture spans two sections.
export async function setupCalendar(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-29T12:00:00Z'))
  await page.route('https://www.synopticus.org/gospel-calendar/api.php*', async (route) => {
    const date = new URL(route.request().url()).searchParams.get('date')
    const readings: Record<string, [string, string, string, string]> = {
      '2026-12-29': ['lk', '2', '22', '35'],
      '2026-12-30': ['lk', '2', '36', '40'],
      '2026-12-31': ['jn', '1', '1', '18'],
      '2027-01-01': ['lk', '2', '16', '21'],
      '2024-02-28': ['mt', '1', '2', '4'],
      '2024-02-29': ['mk', '1', '2', '6'],
      '2024-03-01': ['jn', '3', '16', '17'],
      '2024-03-02': ['jn', '6', '67', '71']
    }
    const reading = date && readings[date]
    if (!reading) return route.fulfill({ status: 404 })
    const [evangelist, chapter, from, to] = reading
    const start = { chapter, verse: from }
    const end = { chapter, verse: to }
    await route.fulfill({
      json: { colors: ['white'], gospels: [{ evangelist, intervals: [{ start, end }] }] }
    })
  })
}
