/* eslint-env node, es2020 */
import assert from 'node:assert/strict'
import { createServer as createHttpServer } from 'node:http'
import { after, before, beforeEach, mock, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createPinia } from 'pinia'
import { createServer } from 'vite'

let server, useSynopsisStore, dateToString, stringToDate, isValidDate, ErrorCode
let store, requests
const originalTimeZone = process.env.TZ

before(async () => {
  // Reuse Vite's TypeScript/JSON loading; only the browser-only router is replaced.
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('..', import.meta.url)),
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, watch: null, hmr: { server: createHttpServer() } },
    plugins: [{
      name: 'calendar-test-router',
      enforce: 'pre',
      resolveId(id) {
        if (id === '../router') return '\0calendar-test-router'
      },
      load(id) {
        if (id === '\0calendar-test-router') {
          return 'export default { currentRoute: { value: { name: "calendar" } } }'
        }
      }
    }]
  })
  ;({ useSynopsisStore } = await server.ssrLoadModule('/src/stores/SynopsisStore.ts'))
  ;({ dateToString, stringToDate } = await server.ssrLoadModule('/src/utils/date.ts'))
  ;({ isValidDate } = await server.ssrLoadModule('/src/utils/calendarGospel.ts'))
  ;({ ErrorCode } = await server.ssrLoadModule('/src/enums/ErrorCode.ts'))
})

beforeEach(() => {
  mock.restoreAll()
  store = useSynopsisStore(createPinia())
  requests = []
  mock.method(globalThis, 'fetch', (url) => new Promise((resolve, reject) => {
    requests.push({ url, resolve, reject })
  }))
  mock.method(console, 'error', () => {})
})

after(async () => {
  mock.restoreAll()
  if (originalTimeZone === undefined) delete process.env.TZ
  else process.env.TZ = originalTimeZone
  await server?.close()
})

function respond(index, chapter = '1') {
  requests[index].resolve({
    ok: true,
    json: async () => ({
      colors: ['green'],
      gospels: [{
        evangelist: 'lk',
        intervals: [{ start: { chapter, verse: '1' }, end: { chapter, verse: '4' } }]
      }]
    })
  })
}

function assertNoReading() {
  assert.equal(store.dateGospel, null)
  assert.deepEqual(store.dateGospelSections, [])
  assert.equal(store.color, null)
}

for (const timeZone of ['America/New_York', 'Europe/Budapest', 'Pacific/Kiritimati']) {
  test(`calendar dates and API requests stay on the selected day in ${timeZone}`, async () => {
    process.env.TZ = timeZone
    for (const value of ['2026-09-19', '2026-03-08', '2026-11-01', '2026-03-29', '2026-10-25']) {
      const date = stringToDate(value)
      assert.equal(dateToString(date), value)
      assert.equal(date.getHours(), 0)
      date.setDate(date.getDate() + 1)
      const expected = new Date(`${value}T12:00:00Z`)
      expected.setUTCDate(expected.getUTCDate() + 1)
      assert.equal(dateToString(date), expected.toISOString().slice(0, 10))
      date.setDate(date.getDate() - 2)
      expected.setUTCDate(expected.getUTCDate() - 2)
      assert.equal(dateToString(date), expected.toISOString().slice(0, 10))
    }

    const pending = store.getGospel('2026-09-19')
    assert.equal(new URL(requests[0].url).searchParams.get('date'), '2026-09-19')
    respond(0)
    await pending
    assert.equal(store.date, '2026-09-19')
  })
}

test('the initial date uses the local day around midnight', () => {
  process.env.TZ = 'Europe/Budapest'
  const NativeDate = Date
  for (const localTime of ['2026-09-19T00:30:00', '2026-09-19T23:30:00']) {
    const now = new NativeDate(localTime).getTime()
    const dateMock = mock.method(globalThis, 'Date', class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [now])) }
    })
    assert.equal(useSynopsisStore(createPinia()).date, '2026-09-19')
    dateMock.mock.restore()
  }
})

test('invalid calendar dates are rejected', () => {
  for (const value of ['', '2026-02-29', '2026-02-30', '2026-13-01', '2026-01-00']) {
    assert.equal(isValidDate(value), false, value)
  }
  assert.equal(isValidDate('2024-02-29'), true)
})

test('an older success cannot replace a newer reading', async () => {
  const older = store.getGospel('2026-09-18')
  const newer = store.getGospel('2026-09-19')
  respond(1, '2')
  await newer
  const sections = [...store.dateGospelSections]
  respond(0)
  await older
  assert.equal(store.date, '2026-09-19')
  assert.equal(store.dateGospel.intervals[0].start.chapter, '2')
  assert.deepEqual(store.dateGospelSections, sections)
  assert.equal(store.error, null)
  assert.equal(store.isLoading, false)
})

for (const outcome of ['success', 'failure']) {
  test(`an older ${outcome} cannot stop a newer request's loading state`, async () => {
    const older = store.getGospel('2026-09-18')
    const newer = store.getGospel('2026-09-19')
    if (outcome === 'success') respond(0)
    else requests[0].reject(new Error('Older request failed'))
    await older
    assert.equal(store.isLoading, true)
    assert.equal(store.error, null)
    assertNoReading()
    respond(1)
    await newer
    assert.equal(store.date, '2026-09-19')
    assert.equal(store.isLoading, false)
  })
}

test('an older failure cannot mark a newer successful reading as failed', async () => {
  const older = store.getGospel('2026-09-18')
  const newer = store.getGospel('2026-09-19')
  respond(1)
  await newer
  requests[0].reject(new Error('Older request failed'))
  await older
  assert.equal(store.date, '2026-09-19')
  assert.equal(store.error, null)
  assert.ok(store.dateGospelSections.length > 0)
})

test('changing dates clears the reading immediately and leaves it cleared on failure', async () => {
  const initial = store.getGospel('2026-09-18')
  respond(0)
  await initial
  assert.ok(store.dateGospelSections.length > 0)

  const next = store.getGospel('2026-09-19')
  assertNoReading()
  assert.equal(store.isLoading, true)
  requests[1].reject(new Error('Network unavailable'))
  await next
  assertNoReading()
  assert.equal(store.error, ErrorCode.SERVER)
  assert.equal(store.isLoading, false)

  const retry = store.getGospel('2026-09-19')
  assert.equal(store.error, null)
  respond(2)
  await retry
  assert.equal(store.date, '2026-09-19')
  assert.ok(store.dateGospelSections.length > 0)
})

test('an invalid selection supersedes a pending request', async () => {
  const pending = store.getGospel('2026-09-19')
  await store.getGospel('')
  assert.equal(requests.length, 1)
  assertNoReading()
  assert.equal(store.error, ErrorCode.DATE)
  assert.equal(store.isLoading, false)
  respond(0)
  await pending
  assertNoReading()
  assert.equal(store.error, ErrorCode.DATE)
})
