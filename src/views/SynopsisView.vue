<script setup lang="ts">
import { computed, toRaw } from 'vue'
import Part from '@/components/Part.vue'
import Loader from '@/components/Loader.vue'
import { useSynopsisStore } from '@/stores/SynopsisStore'

const store = useSynopsisStore()
// Translations are replaced as a whole. Their individual verses are read-only.
const synopsis = computed(() => toRaw(store.currentSynopsis))
</script>

<template>
  <Loader />
  <h1 class="text-center display-1">{{ synopsis.heading }}</h1>
  <h2 class="text-center fs-6">{{ synopsis.subheading }}</h2>
  <Part v-for="part in synopsis.parts" :key="part.part_title" :part="part" />
</template>
