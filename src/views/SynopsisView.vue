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
</script>

<template>
  <Section v-if="sectionId" :id="sectionId" :model="toRaw(store.locateSection(sectionId))" />
  <template v-else>
    <Loader v-if="store.isChangingSelection" />
    <h1 class="text-center display-1">{{ synopsis.heading }}</h1>
    <h2 class="text-center fs-6">{{ synopsis.subheading }}</h2>
    <!-- A part's title changes with the translation. Its first section stays the same. -->
    <Part v-for="part in synopsis.parts" :key="part.sections[0].id" :part="part" />
  </template>
</template>
