/* eslint-env node, es2020 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { after, before, beforeEach, mock, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createPinia, setActivePinia } from 'pinia'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'

let server, router, defaultLanguage, useSynopsisStore, loadTranslation, translations, options
let store, requests
const originalTimeZone = process.env.TZ
const fixture = async id => JSON.parse(await readFile(
  new URL(`../src/assets/translations/${id.toLowerCase()}.json`, import.meta.url), 'utf8'))

before(async () => {
  process.env.TZ = 'Europe/Budapest'
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('..', import.meta.url)),
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    optimizeDeps: { noDiscovery: true, include: [] },
    ssr: { noExternal: ['vue-router'] },
    server: { middlewareMode: true, watch: null, hmr: { server: createHttpServer() } },
    plugins: [vue(), {
      name: 'translation-test-history',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id === 'vue-router' && importer?.endsWith('/src/router/index.ts')) {
          return '\0translation-test-history'
        }
      },
      load(id) {
        if (id === '\0translation-test-history') {
          return `export * from 'vue-router';
            export { createMemoryHistory as createWebHistory } from 'vue-router';`
        }
      }
    }]
  })
})

beforeEach(async () => {
  mock.restoreAll()
  process.env.TZ = 'Europe/Budapest'
  server.moduleGraph.invalidateAll()
  ;({ useSynopsisStore } = await server.ssrLoadModule('/src/stores/SynopsisStore.ts'))
  ;({ default: router, defaultLanguage } = await server.ssrLoadModule('/src/router/index.ts'))
  ;({ loadTranslation, translations } = await server.ssrLoadModule('/src/utils/translations.ts'))
  ;({ options } = await server.ssrLoadModule('/src/utils/options.ts'))
  const pinia = createPinia()
  setActivePinia(pinia)
  store = useSynopsisStore(pinia)
  requests = []
  mock.method(globalThis, 'fetch', url => new Promise((resolve, reject) => {
    requests.push({ url, resolve, reject })
  }))
  await router.push('/en/about')
})

after(async () => {
  mock.restoreAll()
  if (originalTimeZone === undefined) delete process.env.TZ
  else process.env.TZ = originalTimeZone
  await server?.close()
})

async function waitForRequests(count) {
  for (let i = 0; i < 100 && requests.length < count; i++) {
    await new Promise(resolve => setTimeout(resolve, 1))
  }
  assert.equal(requests.length, count)
}

async function respond(index) {
  const id = requests[index].url.match(/\/([a-z]+)\.json/)[1]
  const data = await fixture(id)
  requests[index].resolve({ ok: true, json: async () => data })
}

async function cacheTranslation(id) {
  const start = requests.length
  const pending = loadTranslation(id)
  if (requests.length > start) await respond(start)
  await pending
  requests = []
}

test('translation metadata matches all texts and preserves the menu order', async () => {
  assert.deepEqual(translations.map(item => item.translation), Object.values(options).flat())
  for (const item of translations) {
    const data = await fixture(item.translation)
    assert.equal(item.name, data.name)
    assert.equal(item.language, data.language)
  }
  assert.equal(requests.length, 0)
  assert.equal(store.synopsis, null)
})

test('Budapest selects Hungarian; other actual timezones select English', () => {
  for (const [zone, expected] of [
    ['Europe/Budapest', '/hu/SZIT'],
    ['Europe/London', '/en/ESV'],
    ['America/New_York', '/en/ESV'],
    ['Europe/Warsaw', '/en/ESV']
  ]) {
    process.env.TZ = zone
    assert.equal(defaultLanguage(), expected)
  }
})

test('the root automatically loads only the timezone default translation', async () => {
  const navigation = router.push('/')
  await waitForRequests(1)
  assert.match(requests[0].url, /\/szit\.json$/)
  assert.equal(store.translationLoading, true)
  await respond(0)
  await navigation
  assert.equal(router.currentRoute.value.fullPath, '/hu/SZIT')
  assert.equal(store.currentSynopsis.translation, 'SZIT')
  assert.equal(store.currentLanguage, 'hu')
  assert.equal(requests.length, 1)
})

test('language switching automatically loads its default; cached text is reused', async () => {
  await cacheTranslation('SZIT')
  await router.push('/hu/SZIT')
  const navigation = store.changeLanguage('en')
  await waitForRequests(1)
  assert.match(requests[0].url, /\/esv\.json$/)
  await respond(0)
  await navigation
  assert.equal(router.currentRoute.value.fullPath, '/en/ESV')
  assert.equal(store.currentSynopsis.translation, 'ESV')
  await store.changeLanguage('hu')
  assert.equal(store.currentSynopsis.translation, 'SZIT')
  assert.equal(requests.length, 1)
})

test('a direct section link loads just its requested translation and keeps the anchor', async () => {
  await cacheTranslation('ESV')
  const navigation = router.push('/EN/nv/163?source=share#163')
  await waitForRequests(1)
  assert.match(requests[0].url, /\/nv\.json$/)
  await respond(0)
  await navigation
  assert.equal(store.currentSynopsis.translation, 'NV')
  assert.equal(router.currentRoute.value.fullPath, '/en/NV/163?source=share#163')
  await store.changeTranslation('ESV')
  assert.equal(router.currentRoute.value.fullPath, '/en/ESV/163?source=share#163')
  assert.equal(requests.length, 1)
})

test('informational pages and selection menus do not download Bible texts', async () => {
  await router.push('/hu/sources')
  await store.changeTranslation('RSP')
  assert.equal(store.currentTranslation, 'RSP')
  assert.equal(store.synopsis, null)
  assert.equal(store.translations.length, 11)
  assert.equal(requests.length, 0)
})

test('concurrent requests for one translation share a download', async () => {
  const first = loadTranslation('KG')
  const second = loadTranslation('kg')
  assert.equal(first, second)
  assert.equal(requests.length, 1)
  await respond(0)
  const [a, b] = await Promise.all([first, second])
  assert.equal(a, b)
  assert.equal(await loadTranslation('KG'), a)
  assert.equal(requests.length, 1)
})

test('a failed initial translation can be retried without a page reload', async () => {
  const navigation = router.push('/en/BT#100')
  await waitForRequests(1)
  requests[0].resolve({ ok: false, status: 503 })
  await navigation
  assert.equal(store.synopsis, null)
  assert.equal(store.translationError, '/en/BT#100')
  assert.equal(store.translationLoading, false)
  const retry = router.push(store.translationError)
  await waitForRequests(2)
  assert.equal(store.translationError, null)
  await respond(1)
  await retry
  assert.equal(store.currentSynopsis.translation, 'BT')
  assert.equal(router.currentRoute.value.hash, '#100')
})

test('a failed switch preserves the displayed translation and can be retried', async () => {
  await cacheTranslation('ESV')
  await router.push('/en/ESV')
  const navigation = store.changeTranslation('BJW')
  await waitForRequests(1)
  requests[0].reject(new Error('Network unavailable'))
  await navigation
  assert.equal(store.currentSynopsis.translation, 'ESV')
  assert.equal(store.currentTranslation, 'ESV')
  assert.equal(store.translationError, '/en/BJW')
  const retry = router.push(store.translationError)
  await waitForRequests(2)
  await respond(1)
  await retry
  assert.equal(store.currentSynopsis.translation, 'BJW')
})

test('an older successful navigation cannot replace a newer translation', async () => {
  const older = router.push('/hu/KNB')
  await waitForRequests(1)
  const newer = router.push('/hu/RUF')
  await waitForRequests(2)
  await respond(1)
  await newer
  await respond(0)
  await older
  assert.equal(store.currentSynopsis.translation, 'RUF')
  assert.equal(router.currentRoute.value.fullPath, '/hu/RUF')
  assert.equal(store.translationLoading, false)
  assert.equal(store.translationError, null)
})

test('an older failure cannot replace the latest error or loading state', async () => {
  const older = router.push('/en/EU')
  await waitForRequests(1)
  const newer = router.push('/en/SBLGNT')
  await waitForRequests(2)
  requests[0].reject(new Error('Old failure'))
  await older
  assert.equal(store.translationError, null)
  assert.equal(store.translationLoading, true)
  await respond(1)
  await newer
  assert.equal(store.currentSynopsis.translation, 'SBLGNT')
  assert.equal(store.translationLoading, false)
})

test('index and calendar routes load the requested translation before entering', async () => {
  for (const [id, path] of [
    ['EU', '/en/EU/index'],
    ['RSP', '/en/RSP/calendar/2026-09-19']
  ]) {
    const index = requests.length
    const navigation = router.push(path)
    await waitForRequests(index + 1)
    assert.equal(store.translationLoading, true)
    assert.notEqual(router.currentRoute.value.fullPath, path)
    await respond(index)
    await navigation
    assert.equal(store.currentSynopsis.translation, id)
    assert.equal(router.currentRoute.value.fullPath, path)
  }
})

test('returning to the current route cancels a pending translation change', async () => {
  await cacheTranslation('ESV')
  await router.push('/en/ESV')
  const pending = router.push('/en/EU')
  await waitForRequests(1)
  await router.push('/en/ESV')
  await respond(0)
  await pending
  assert.equal(router.currentRoute.value.fullPath, '/en/ESV')
  assert.equal(store.currentSynopsis.translation, 'ESV')
  assert.equal(store.currentTranslation, 'ESV')
  assert.equal(store.translationLoading, false)
  assert.equal(store.translationError, null)
})
