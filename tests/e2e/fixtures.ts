import { test as base } from '@playwright/test'

// The production beacon must not count browser tests as visits or require the CDN.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('https://static.cloudflareinsights.com/**', (route) =>
      route.fulfill({ contentType: 'application/javascript', body: '' })
    )
    await use(context)
  }
})
export { expect } from '@playwright/test'
