<script setup lang="ts">
import { computed, provide, toRaw, watchPostEffect } from 'vue'
import Loader from '@/components/Loader.vue'
import Part from '@/components/Part.vue'
import Section from '@/components/Section.vue'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import { useRoute } from 'vue-router'
import { searchHighlights, useSearchStore } from '@/stores/SearchStore'
import { passageHighlights } from '@/utils/search'

defineProps<{ sectionId?: string }>()
const store = useSynopsisStore()
const search = useSearchStore()

const route = useRoute()
const highlights = computed(() => typeof route.query.verse === 'string'
  ? passageHighlights(search.results, store.currentTranslation, route.query.verse)
  : new Map())
provide(searchHighlights, highlights)

// A direct link can finish searching after the router has scrolled. If the new
// translation has no match, keep the same section in view.
watchPostEffect(() => {
  if (route.name !== 'synopsis' || !route.query.verse || search.results.pending) return
  const target = document.querySelector('[data-search-target]')
  if (target) target.scrollIntoView({ block: 'center', behavior: 'instant' })
  else document.getElementById(route.hash.slice(1))?.scrollIntoView()
})

// Translations are replaced as a whole. Their individual verses are read-only.
const synopsis = computed(() => toRaw(store.currentSynopsis))
</script>

<template>
  <Section v-if="sectionId" :id="sectionId" :model="toRaw(store.locateSection(sectionId))" />
  <template v-else>
    <Loader v-if="store.isChangingSelection" />
    <h1 class="text-center display-1">{{ synopsis.heading }}</h1>
    <h2 class="text-center fs-6">{{ synopsis.subheading }}</h2>
    <Part v-for="part in synopsis.parts" :key="part.part_title" :part="part" />
  </template>
</template>
