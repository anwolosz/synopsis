<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import { pageSize, useSearchStore } from '@/stores/SearchStore'
import { books, type Book, type SearchOptions } from '@/utils/search'
import SearchFilterGroup from '@/components/SearchFilterGroup.vue'
import SearchResults from '@/components/SearchResults.vue'

const route = useRoute()
const router = useRouter()
const store = useSynopsisStore()
const search = useSearchStore()
const translations = store.getTranslationsList()
const selected = computed(() => search.options.translations ?? store.synopses
  .filter(version => version.language === store.currentSynopsis.language)
  .map(version => version.translation))
const gospels = computed(() => search.options.gospels ?? books)
const noSources = computed(() => !selected.value.length || !gospels.value.length)
const languages = computed(() => {
  const names = new Intl.DisplayNames([store.currentLanguage], { type: 'language' })
  const groups = new Map<string, { code: string, name: string }[]>()
  for (const { language, translation, name } of store.synopses) {
    if (!groups.has(language)) groups.set(language, [])
    groups.get(language)!.push({ code: translation, name })
  }
  return [...groups].map(([language, versions]) => {
    const codes = versions.map(version => version.code)
    const checked = codes.filter(code => selected.value.includes(code)).length
    return { language, name: names.of(language), versions, codes, checked }
  })
})
const exampleSource = computed(() => selected.value.includes(store.currentTranslation)
  ? store.currentSynopsis : store.synopses.find(s => s.translation === selected.value[0]) ?? store.currentSynopsis)
const count = computed(() => search.results.hits.length)
const pages = computed(() => Math.ceil(count.value / pageSize))
const page = computed(() => Math.max(1, Math.min(pages.value, Math.trunc(Number(route.query.page)) || 1)))
const pageLinks = computed(() => {
  const last = pages.value
  const current = page.value
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1)
  if (current <= 4) return [1, 2, 3, 4, 5, null, last]
  if (current >= last - 3) return [1, null, last - 4, last - 3, last - 2, last - 1, last]
  return [1, null, current - 1, current, current + 1, null, last]
})
const quoted = computed(() => /^["„“].*["”]$/u.test(search.query))
const phrase = computed(() => quoted.value || search.options.mode === 'phrase')
const examples = computed(() => {
  const { jn } = exampleSource.value.evangelists
  const text = exampleSource.value.parts[0].sections[0].jn[0]?.content[0].text
  const phrase = text?.split(/\s+/).slice(0, 3).join(' ')
  return [jn + ' 3,16', 'mt5,3-12', phrase ? '"' + phrase + '"' : jn]
})

function filter(patch: SearchOptions, query = search.query) {
  router.replace(search.location(query, { ...search.options, ...patch }))
}

function changeMatching(patch: Pick<SearchOptions, 'mode' | 'prefix' | 'accents'>) {
  // Quotes force exact matching. Changing either checkbox leaves phrase mode
  // and keeps the other checkbox as displayed.
  const query = quoted.value ? search.query.slice(1, -1) : search.query
  if (phrase.value && !patch.mode) {
    filter({ mode: 'all', prefix: false, accents: false, ...patch }, query)
  } else {
    filter(patch, query)
  }
}

function toggleTranslations(codes: string[]) {
  const check = codes.some(code => !selected.value.includes(code))
  filter({ translations: translations.filter(code => codes.includes(code) ? check : selected.value.includes(code)) })
}

function toggleGospel(book: Book) {
  filter({ gospels: books.filter(key => key === book ? !gospels.value.includes(key) : gospels.value.includes(key)) })
}

function showPage(n: number) {
  router.replace(search.location(search.query, search.options, n))
}
</script>

<template>
  <div class="container">
    <div class="row gx-4">
      <div class="col-md-8 col-lg-9">
        <div class="d-flex align-items-center justify-content-between gap-2 border-bottom pb-2">
          <h1 id="search-title" class="fs-5 mb-0" aria-live="polite" :aria-busy="!!search.results.pending">
            {{ search.labels.submit }}
            <span v-if="search.results.pending" class="spinner-border spinner-border-sm" aria-hidden="true"></span>
            <span v-else-if="search.query && !search.results.failed">({{ count }})</span>
          </h1>
          <button type="button" class="btn btn-sm btn-light border d-md-none" data-bs-toggle="collapse"
            data-bs-target="#search-filters" aria-controls="search-filters" aria-expanded="false">
            <i class="bi bi-funnel me-1" aria-hidden="true"></i>{{ search.labels.filters }}
          </button>
        </div>
      </div>
      <h2 class="col-md-4 col-lg-3 order-md-first fs-5 mb-0 d-none d-md-block">{{ search.labels.filters }}</h2>
      <aside class="col-md-4 col-lg-3">
        <div id="search-filters" class="collapse d-md-block">
          <SearchFilterGroup id="search-translations" class="pt-2" :title="store.currentDictionary.menu.translations"
            :selection="{ label: search.labels.allTranslations, count: selected.length, total: translations.length }"
            @toggle-all="toggleTranslations(translations)">
            <div v-for="group in languages" :key="group.language">
              <div class="d-flex align-items-center">
                <button type="button" class="btn btn-sm p-0 pe-2 text-body-secondary" data-bs-toggle="collapse"
                  :data-bs-target="'#translations-' + group.language" :aria-controls="'translations-' + group.language"
                  aria-expanded="false" :aria-label="store.currentDictionary.menu.translations + ' (' + group.name + ')'">
                  <i class="bi bi-chevron-down" aria-hidden="true"></i>
                </button>
                <label class="form-check small mb-0 text-capitalize flex-grow-1">
                  <input type="checkbox" class="form-check-input" :checked="group.checked === group.codes.length"
                    :indeterminate="group.checked > 0 && group.checked < group.codes.length"
                    @change="toggleTranslations(group.codes)" />
                  {{ group.name }}
                </label>
              </div>
              <div :id="'translations-' + group.language" class="collapse ms-5" role="group" :aria-label="group.name">
                <label v-for="version in group.versions" :key="version.code" :title="version.name" class="form-check small mb-0">
                  <input type="checkbox" class="form-check-input" :checked="selected.includes(version.code)"
                    @change="toggleTranslations([version.code])" />
                  {{ version.code }}
                </label>
              </div>
            </div>
          </SearchFilterGroup>
          <SearchFilterGroup id="search-evangelists" :title="search.labels.evangelists"
            :selection="{ label: search.labels.allGospels, count: gospels.length, total: books.length }"
            @toggle-all="filter({ gospels: gospels.length === books.length ? [] : undefined })">
            <label v-for="book of books" :key="book" class="form-check small mb-0">
              <input type="checkbox" class="form-check-input" :checked="gospels.includes(book)" @change="toggleGospel(book)" />
              {{ exampleSource.evangelists[book] }}
            </label>
          </SearchFilterGroup>
          <SearchFilterGroup id="search-matching" :title="search.labels.match">
            <select id="mode" class="form-select form-select-sm mb-2" :aria-label="search.labels.match"
              :value="quoted ? 'phrase' : search.options.mode"
              @change="changeMatching({ mode: ($event.target as HTMLSelectElement).value as SearchOptions['mode'] })">
              <option value="all">{{ search.labels.all }}</option>
              <option value="any">{{ search.labels.any }}</option>
              <option value="phrase">{{ search.labels.phrase }}</option>
            </select>
            <label class="form-check small mb-0">
              <input type="checkbox" class="form-check-input" :checked="phrase || !search.options.prefix"
                @change="changeMatching({ prefix: !($event.target as HTMLInputElement).checked })" />
              {{ search.labels.whole }}
            </label>
            <label class="form-check small mb-0">
              <input type="checkbox" class="form-check-input" :checked="!phrase && search.options.accents"
                @change="changeMatching({ accents: ($event.target as HTMLInputElement).checked })" />
              {{ search.labels.accents }}
            </label>
          </SearchFilterGroup>
        </div>
      </aside>
      <main class="col-md-8 col-lg-9" aria-labelledby="search-title">
        <p v-if="noSources" class="text-body-secondary py-3">{{ search.labels.selectSources }}</p>
        <p v-else-if="search.results.failed" class="text-body-secondary py-3" role="alert">{{ search.labels.failed }}</p>
        <div v-else-if="!search.query" class="py-3">
          <p class="text-body-secondary">{{ search.labels.examples }}</p>
          <RouterLink v-for="example of examples" :key="example" :to="search.location(example, search.options)"
            class="btn btn-sm btn-light border me-2 mb-2">{{ example }}</RouterLink>
        </div>
        <SearchResults v-else :query="search.query" :options="search.options" :results="search.results"
          :start="(page - 1) * pageSize" :limit="pageSize"
          @suggest="router.push(search.location($event, search.options))" />
        <nav v-if="pages > 1" class="border-top py-3" :aria-label="search.labels.pagination">
          <ul class="pagination pagination-sm justify-content-end mb-0">
            <li class="page-item" :class="{ disabled: page === 1 }">
              <button type="button" class="page-link px-1 px-sm-2" :disabled="page === 1"
                :aria-label="search.labels.previous" @click="showPage(page - 1)">
                <i class="bi bi-chevron-left" aria-hidden="true"></i>
              </button>
            </li>
            <li v-for="(n, i) in pageLinks" :key="i" class="page-item" :class="{ active: n === page, disabled: n === null }">
              <span v-if="n === null" class="page-link px-1 px-sm-2" aria-hidden="true">…</span>
              <span v-else-if="n === page" class="page-link px-1 px-sm-2" aria-current="page">{{ n }}</span>
              <button v-else type="button" class="page-link px-1 px-sm-2" @click="showPage(n)">{{ n }}</button>
            </li>
            <li class="page-item" :class="{ disabled: page === pages }">
              <button type="button" class="page-link px-1 px-sm-2" :disabled="page === pages"
                :aria-label="search.labels.next" @click="showPage(page + 1)">
                <i class="bi bi-chevron-right" aria-hidden="true"></i>
              </button>
            </li>
          </ul>
        </nav>
      </main>
    </div>
  </div>
</template>

<style scoped>
[aria-expanded="false"] .bi-chevron-down::before {
  transform: rotate(-90deg);
}

.pagination {
  --bs-pagination-color: var(--bs-body-color);
  --bs-pagination-hover-color: var(--bs-emphasis-color);
  --bs-pagination-focus-color: var(--bs-emphasis-color);
}
</style>
