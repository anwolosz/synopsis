import { computed, onScopeDispose, ref, shallowRef, toRaw, watch, type ComputedRef, type InjectionKey } from 'vue'
import { defineStore } from 'pinia'
import { useRoute } from 'vue-router'
import { useSynopsisStore } from './SynopsisStore'
import { books, createCatalog, type SearchHit, type SearchOptions, type SearchResults, type TextRange, type TextResults } from '@/utils/search'
import type { ContentScheme } from '@/interfaces/synopsisInterface'

export const pageSize = 15
export type Highlights = Map<ContentScheme, { ranges: TextRange[], target: boolean }>
export const searchHighlights: InjectionKey<ComputedRef<Highlights>> = Symbol('searchHighlights')

function selection<T extends string>(value: unknown, choices: readonly T[]): T[] | undefined {
  if (value === 'none') return []
  if (value === 'all') return [...choices]
  if (typeof value !== 'string') return
  const keys = value.split(',')
  const selected = choices.filter(key => keys.includes(key))
  return selected.length ? selected : undefined
}

function selectedCodes(keys?: string[]) {
  return keys?.length === 0 ? 'none' : keys?.join(',')
}

export const useSearchStore = defineStore('search', () => {
  const store = useSynopsisStore()
  const route = useRoute()
  const labels = computed(() => store.currentDictionary.search)
  const translations = store.getTranslationsList()
  const query = computed(() => typeof route.query.q === 'string' ? route.query.q.slice(0, 160) : '')
  const options = computed<SearchOptions>(() => ({
    translations: selection(route.query.translations, translations),
    preferredTranslation: store.currentTranslation,
    gospels: selection(route.query.gospel, books),
    mode: route.query.mode === 'any' || route.query.mode === 'phrase' ? route.query.mode : 'all',
    prefix: route.query.prefix !== '0',
    accents: route.query.accents !== '0'
  }))

  // An advanced result keeps its filters for highlighting, while the header
  // starts a fresh search in the language of the open translation.
  const headerOptions = computed<SearchOptions>(() => route.name === 'search'
    ? options.value : { preferredTranslation: store.currentTranslation, mode: 'all', prefix: true, accents: true })

  // The reader loads the remaining translations in the background. Wait for
  // them before assigning document IDs, which must stay stable across routes.
  let catalog: Promise<ReturnType<typeof createCatalog>> | undefined
  async function loadCatalog() {
    if (store.synopses.length < translations.length) await store.loadSynopses()
    const sources = translations.map(code => store.synopses.find(s => s.translation === code))
    if (sources.some(source => !source)) throw new Error('Missing search translation')
    return createCatalog(sources.map(source => toRaw(source!)))
  }

  let worker: Worker | undefined
  let nextId = 0
  const requests = new Map<number, (result: TextResults | undefined) => void>()
  function stopWorker() {
    worker?.terminate()
    worker = undefined
    for (const resolve of requests.values()) resolve(undefined)
    requests.clear()
  }
  onScopeDispose(stopWorker)

  async function run(q: string, filters: SearchOptions): Promise<SearchResults> {
    try {
      const library = await (catalog ??= loadCatalog())
      const reference = library.reference(q, filters)
      if (reference) return reference
      if (!worker) {
        worker = new Worker(new URL('../utils/search.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = ({ data }) => {
          requests.get(data.id)?.(data.result)
          requests.delete(data.id)
        }
        worker.onerror = stopWorker
        worker.postMessage(library.indexData())
      }
      const id = ++nextId
      const result = await new Promise<TextResults | undefined>(resolve => {
        requests.set(id, resolve)
        worker!.postMessage({ id, query: q, options: filters })
      })
      if (result) return library.resolve(result)
    } catch (error) {
      console.error(error)
      catalog = undefined
      stopWorker()
    }
    return { hits: [], failed: true }
  }

  // Reuse a search when moving from the preview to the full list or changing pages.
  let last: { key: string, promise: Promise<SearchResults> } | undefined
  function search(q: string, filters: SearchOptions) {
    const key = JSON.stringify([q, filters])
    if (key !== last?.key) {
      const promise = run(q, filters)
      last = { key, promise }
      promise.then(result => {
        if (result.failed && last?.promise === promise) last = undefined
      })
    }
    return last.promise
  }

  function readResults(term: () => string, filters: ComputedRef<SearchOptions>) {
    const state = shallowRef<SearchResults>({ hits: [] })
    watch([term, () => JSON.stringify(filters.value)], ([q], _, onCleanup) => {
      if (!q) {
        state.value = { hits: [] }
        return
      }
      let current = true
      onCleanup(() => { current = false })
      state.value = { hits: [], pending: true }
      search(q, filters.value).then(result => { if (current) state.value = result })
    }, { immediate: true })
    return state
  }

  const preview = ref('')
  const quickResults = readResults(() => preview.value, headerOptions)
  const results = readResults(() => query.value, options)
  const active = computed(() => route.query.verse
    ? results.value.hits.find(hit => hit.verse.translation === store.currentTranslation && hit.verse.id === route.query.verse)
    : undefined)

  function location(q: string, filters: SearchOptions = {}, page = 1) {
    return {
      name: 'search',
      params: { language: store.currentLanguage, translation: store.currentTranslation },
      query: {
        q: q.trim() || undefined,
        translations: filters.translations?.length === translations.length ? 'all' : selectedCodes(filters.translations),
        gospel: filters.gospels?.length === books.length ? undefined : selectedCodes(filters.gospels),
        mode: filters.mode === 'all' ? undefined : filters.mode,
        prefix: filters.prefix === false ? '0' : undefined,
        accents: filters.accents === false ? '0' : undefined,
        page: page > 1 ? String(page) : undefined
      }
    }
  }

  function passage(hit: SearchHit, q: string, filters: SearchOptions = {}, destination: 'synopsis' | 'section' = 'synopsis') {
    const { params, query } = location(q, filters)
    const target = { ...params, translation: hit.verse.translation }
    const id = hit.target.section.id
    const selection = { ...query, verse: hit.verse.id }
    return destination === 'section'
      ? { name: 'section', params: { ...target, id }, query: selection }
      : { name: 'synopsis', params: target, query: selection, hash: '#' + id }
  }

  function status(results: SearchResults) {
    if (results.pending) return labels.value.searching
    if (results.failed) return labels.value.failed
    const count = results.hits.length
    return (count === 1 ? labels.value.result : labels.value.results).replace('{count}', String(count))
  }

  return { labels, query, options, headerOptions, results, preview, quickResults, active, location, passage, status }
})
