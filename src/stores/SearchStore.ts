import { computed, onScopeDispose, ref, shallowRef, toRaw, watch, type ComputedRef, type InjectionKey } from 'vue'
import { defineStore } from 'pinia'
import { useRoute } from 'vue-router'
import { useSynopsisStore } from './SynopsisStore'
import { books, type Highlights, type SearchHit, type SearchOptions, type SearchResults } from '@/utils/search'
import { translationCodes as translations } from '@/utils/options'
import { createSearchClient } from '@/utils/searchClient'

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
  const query = computed(() => typeof route.query.q === 'string' ? route.query.q.slice(0, 160) : '')
  const options = computed<SearchOptions>(() => ({
    translations: selection(route.query.translations, translations),
    preferredTranslation: store.currentTranslation,
    gospels: selection(route.query.gospel, books),
    mode: route.query.mode === 'any' || route.query.mode === 'phrase' ? route.query.mode : 'all',
    prefix: route.query.prefix !== '0',
    accents: route.query.accents !== '0'
  }))

  const selected = computed(() => options.value.translations ?? store.synopses
    .filter(version => version.language === store.currentSynopsis.language)
    .map(version => version.translation))
  const gospels = computed(() => options.value.gospels ?? [...books])
  const source = computed(() => selected.value.includes(store.currentTranslation)
    ? store.currentSynopsis
    : store.synopses.find(version => version.translation === selected.value[0]) ?? store.currentSynopsis)

  // A new header search starts in the open translation's language, even on a highlighted passage.
  const headerOptions = computed<SearchOptions>(() => route.name === 'search'
    ? options.value : { preferredTranslation: store.currentTranslation, mode: 'all', prefix: true, accents: true })

  const client = createSearchClient(async () => (await store.loadSynopses()).map(source => toRaw(source)))
  onScopeDispose(client.stop)

  // Reuse a preview when entering the full list and ignore responses for superseded queries.
  let last: { key: string, promise: Promise<SearchResults> } | undefined
  function readResults(term: () => string, filters: ComputedRef<SearchOptions>) {
    const state = shallowRef<SearchResults>({ hits: [] })
    const requestKey = () => term() && JSON.stringify([term(), filters.value])
    watch(requestKey, async (key, _, onCleanup) => {
      if (!key) {
        state.value = { hits: [] }
        return
      }
      let current = true
      onCleanup(() => { current = false })
      state.value = { hits: [], pending: true }
      if (key !== last?.key) last = { key, promise: client.run(term(), filters.value) }
      const result = await last.promise
      if (result.failed && last?.key === key) last = undefined
      if (current) state.value = result
    }, { immediate: true })
    return state
  }

  const preview = ref('')
  const quickResults = readResults(() => preview.value, headerOptions)
  const results = readResults(() => query.value, options)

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

  return {
    labels, query, options, selected, gospels, source, results,
    headerOptions, preview, quickResults, location, passage, status
  }
})
