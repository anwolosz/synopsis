<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useSearchStore } from '@/stores/SearchStore'
import SearchFilters from '@/components/SearchFilters.vue'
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
  const text = parts[0].sections[0].jn[0]?.content[0].text
  const phrase = text?.split(/\s+/).slice(0, 3).join(' ')
  return [evangelists.jn + ' 3,16', 'mt5,3-12', phrase ? '"' + phrase + '"' : evangelists.jn]
})
</script>

<template>
  <div class="container">
    <div class="row">
      <div class="col-md-8 col-lg-9">
        <div class="d-flex align-items-center justify-content-between border-bottom pb-2">
          <h1 id="search-title" class="fs-5 mb-0 d-flex align-items-center gap-2" aria-live="polite" :aria-busy="!!results.pending">
            {{ labels.submit }}
            <span v-if="results.pending" class="visually-hidden" role="status">{{ labels.searching }}</span>
            <span v-else-if="query && !results.failed">({{ count }})</span>
          </h1>
          <button type="button" class="btn btn-sm btn-light border d-md-none" data-bs-toggle="collapse"
            data-bs-target="#search-filters" aria-controls="search-filters" aria-expanded="false">
            <i class="bi bi-funnel me-1" aria-hidden="true"></i>{{ labels.filters }}
          </button>
        </div>
      </div>
      <h2 class="col-md-4 col-lg-3 order-md-first fs-5 mb-0 d-none d-md-block">{{ labels.filters }}</h2>
      <aside class="col-md-4 col-lg-3">
        <SearchFilters id="search-filters" class="collapse d-md-block" />
      </aside>
      <main class="col-md-8 col-lg-9" aria-labelledby="search-title">
        <p v-if="!search.selected.length || !search.gospels.length" class="text-body-secondary py-3">{{ labels.selectSources }}</p>
        <p v-else-if="results.failed" class="text-body-secondary py-3" role="alert">{{ labels.failed }}</p>
        <div v-else-if="!query" class="py-3">
          <p class="text-body-secondary">{{ labels.examples }}</p>
          <RouterLink v-for="example of examples" :key="example" :to="search.location(example, options)"
            class="btn btn-sm btn-light border me-2 mb-2">{{ example }}</RouterLink>
        </div>
        <SearchResults v-else :query="query" :options="options" :results="results"
          :limit="limit"
          @suggest="router.push(search.location($event, options))" />
        <div v-if="limit < count" class="border-top py-3 text-center">
          <button type="button" class="btn btn-light border"
            @click="router.replace(search.location(query, options, batches + 1))">
            {{ labels.loadMore }}
          </button>
        </div>
      </main>
    </div>
  </div>
</template>
