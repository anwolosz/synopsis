<script setup lang="ts">
import { computed, provide, toRaw, watch } from 'vue'
import Part from '@/components/Part.vue'
import Section from '@/components/Section.vue'
import Loader from '@/components/Loader.vue'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import { searchHighlights, useSearchStore, type Highlights } from '@/stores/SearchStore'

const props = defineProps<{ sectionId?: string }>()
const store = useSynopsisStore()
const search = useSearchStore()

// On a direct link the worker can finish after the router has scrolled.
watch(() => search.active, hit => {
  if (hit && !props.sectionId) {
    document.querySelector('[data-search-target]')?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }
}, { flush: 'post' })

provide(searchHighlights, computed(() => {
  const map: Highlights = new Map()
  const selected = search.active
  if (!selected) return map
  const hits = search.results.reference ? search.results.hits : [selected]
  for (const hit of hits) {
    if (hit.verse.translation !== store.currentTranslation) continue
    for (const { source, offset } of hit.verse.fragments) {
      const length = source.text?.length ?? 0
      const ranges = hit.ranges
        .map(({ start, end }) => ({ start: Math.max(0, start - offset), end: Math.min(length, end - offset) }))
        .filter(range => range.end > range.start)
      if (ranges.length) map.set(source, { ranges, target: source === selected.target.source })
    }
  }
  return map
}))

// Translations are replaced as a whole. Their individual verses are read-only.
const synopsis = computed(() => toRaw(store.currentSynopsis))
</script>

<template>
  <Section v-if="sectionId" :id="sectionId" :model="toRaw(store.locateSection(sectionId))" />
  <template v-else>
    <Loader />
    <h1 class="text-center display-1">{{ synopsis.heading }}</h1>
    <h2 class="text-center fs-6">{{ synopsis.subheading }}</h2>
    <Part v-for="part in synopsis.parts" :key="part.part_title" :part="part" />
  </template>
</template>
