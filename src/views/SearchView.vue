<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useSearchStore } from '@/stores/SearchStore'
import SearchFilters from '@/components/SearchFilters.vue'
import SearchInput from '@/components/SearchInput.vue'
import SearchResults from '@/components/SearchResults.vue'

const route = useRoute()
const router = useRouter()
const search = useSearchStore()
const { labels, options, query, results, source } = storeToRefs(search)
const batchSize = 15
const count = computed(() => results.value.hits.length)
const batches = computed(() => Math.max(1, Math.trunc(Number(route.query.page)) || 1))
const limit = computed(() => batches.value * batchSize)

const examples = computed(() => {
  const { evangelists, parts } = source.value
  const text = parts[0].sections[0].jn[0][0]?.content[0].text
  const phrase = text?.split(/\s+/).slice(0, 3).join(' ')
  return [evangelists.jn + ' 3,16', 'mt5,3-12', phrase ? '"' + phrase + '"' : evangelists.jn]
})
</script>

<template>
  <main class="container" :aria-label="labels.submit">
    <div class="search-layout">
      <div class="d-flex gap-2">
        <SearchInput class="col" />
        <button type="button" class="btn btn-light border d-md-none text-nowrap" data-bs-toggle="collapse"
          data-bs-target="#search-filters" aria-controls="search-filters" aria-expanded="false"
          :aria-label="labels.filters" :title="labels.filters">
          <i class="bi bi-funnel" aria-hidden="true"></i><span class="d-none d-sm-inline ms-1">{{ labels.filters }}</span>
        </button>
      </div>
      <h2 class="fs-5 mb-0 d-none d-md-block align-self-center">{{ labels.filters }}</h2>
      <aside>
        <SearchFilters id="search-filters" class="collapse d-md-block" />
      </aside>
      <div>
        <p v-if="!search.selected.length || !search.gospels.length" class="text-body-secondary py-3">{{ labels.selectSources }}</p>
        <p v-else-if="results.failed" class="text-body-secondary py-3" role="alert">{{ labels.failed }}</p>
        <div v-else-if="!query" class="py-3">
          <p class="text-body-secondary">{{ labels.examples }}</p>
          <RouterLink v-for="example of examples" :key="example" :to="search.location(example, options)"
            class="btn btn-sm btn-light border me-2 mb-2">{{ example }}</RouterLink>
        </div>
        <template v-else>
          <div class="text-body-secondary border-bottom pt-3 pb-2" role="status">{{ search.status(results) }}</div>
          <SearchResults :query="query" :options="options" :results="results" :limit="limit"
            @suggest="router.push(search.location($event, options))" />
        </template>
        <div v-if="limit < count" class="border-top py-3 text-center">
          <button type="button" class="btn btn-light border"
            @click="router.replace(search.location(query, options, batches + 1))">
            {{ labels.loadMore }}
          </button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
@media (min-width: 768px) {
  .search-layout {
    display: grid;
    grid-template-columns: 1fr minmax(0, 2fr);
    grid-template-rows: auto 1fr;
    column-gap: var(--bs-gutter-x);
  }
  h2 { grid-area: 1 / 1; }
}
@media (min-width: 992px) {
  .search-layout { grid-template-columns: 1fr minmax(0, 3fr); }
}
</style>
