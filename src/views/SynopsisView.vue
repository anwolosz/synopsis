<script setup lang="ts">
import { computed, provide, toRaw } from 'vue'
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

// Translations are replaced as a whole. Their individual verses are read-only.
const synopsis = computed(() => toRaw(store.currentSynopsis))

// Lay out the destination part and its predecessor so nearby sections above
// the heading have their real heights when the router scrolls to it.
const destinationPartIndex = computed(() => {
  if (!route.hash || route.query.verse) return -1
  const id = route.hash.slice(1)
  return synopsis.value.parts.findIndex(part => part.sections.some(section => section.id === id))
})
</script>

<template>
  <Section v-if="sectionId" :id="sectionId" :model="toRaw(store.locateSection(sectionId))" />
  <template v-else>
    <Loader v-if="store.isChangingSelection" />
    <h1 class="text-center display-1">{{ synopsis.heading }}</h1>
    <h2 class="text-center fs-6">{{ synopsis.subheading }}</h2>
    <!-- A part's title changes with the translation. Its first section stays the same. -->
    <Part
      v-for="(part, index) in synopsis.parts"
      :key="part.sections[0].id"
      :part="part"
      :defer-layout="index < destinationPartIndex - 1 || index > destinationPartIndex"
    />
  </template>
</template>
