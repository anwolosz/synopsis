<script setup lang="ts">
import { computed } from 'vue'
import { useSearchStore } from '@/stores/SearchStore'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import type { SearchOptions, SearchResults } from '@/utils/search'
import SearchText from './SearchText.vue'

const props = defineProps<{
  results: SearchResults
  query: string
  options?: SearchOptions
  limit: number
  emptyMessage?: string
}>()
defineEmits<{ suggest: [term: string], select: [] }>()
const search = useSearchStore()
const store = useSynopsisStore()
const visible = computed(() => props.results.hits.slice(0, props.limit))
const emptyText = computed(() => {
  if (props.results.missing) return search.labels.missing
  if (props.results.reference && !props.results.filtered) return search.labels.invalid
  return props.emptyMessage ?? search.labels.empty
})
</script>

<template>
  <div v-if="results.suggestion" class="px-3 py-2 bg-body-tertiary">
    <button type="button" class="btn btn-link btn-sm text-body p-0" @click="$emit('suggest', results.suggestion)">
      {{ search.labels.suggest.replace('{term}', results.suggestion) }}
    </button>
  </div>
  <p v-if="!results.hits.length && !results.pending && !results.failed" class="text-body-secondary mx-3 my-2" role="status">
    {{ emptyText }}
  </p>
  <div v-else-if="results.hits.length" class="list-group list-group-flush">
    <div v-for="hit of visible" :key="hit.verse.translation + hit.verse.id"
      class="list-group-item list-group-item-action text-break py-2">
      <div class="d-flex align-items-baseline flex-wrap column-gap-2 mb-1">
        <RouterLink :to="search.passage(hit, query, options)" :title="store.currentDictionary.tooltips.jumpToMainText"
          class="stretched-link text-body text-decoration-none" @click="$emit('select')">
          <strong>{{ hit.verse.evangelistName }} {{ hit.verse.chapter }},{{ hit.verse.number }}</strong>
          <small class="text-body-secondary fw-bold"> ({{ hit.verse.translation }})</small>
        </RouterLink>
        <RouterLink :to="search.passage(hit, query, options, 'section')" :title="store.currentDictionary.tooltips.openSeparately"
          @click="$emit('select')"
          class="small text-body-secondary position-relative z-1 link-underline-secondary link-underline-opacity-0 link-underline-opacity-100-hover">
          {{ hit.target.section.id }}. {{ hit.target.section.section_title }}<i class="bi bi-arrow-up-right-square ms-1" aria-hidden="true"></i>
        </RouterLink>
      </div>
      <SearchText :text="hit.verse.text" :ranges="hit.ranges" />
    </div>
  </div>
</template>
