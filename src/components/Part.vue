<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Section from '@/components/Section.vue'
import type { PartScheme } from '@/interfaces/synopsisInterface'

defineProps<{ part: PartScheme }>()

// Only plain hashes need exact offsets. Search scrolls the matched verse into view.
const route = useRoute()
const deferSections = computed(() => !route.hash || !!route.query.verse)
</script>

<template>
  <div :class="{ 'defer-sections': deferSections }">
    <div class="row">
      <h3 class="event text-center display-5 mt-5">
        {{ part.part_title }}
      </h3>
    </div>
    <div v-for="section in part.sections" :key="section.id" class="synopsis-section">
      <Section :id="section.id" :model="section" in-synopsis />
    </div>
  </div>
</template>

<style scoped>
@media screen {
  .defer-sections > .synopsis-section {
    content-visibility: auto;
    contain-intrinsic-block-size: auto 600px;
  }

  @supports (content-visibility: auto) {
    /* Containment stops adjacent section margins from collapsing. */
    .defer-sections > .synopsis-section + .synopsis-section :deep(.scroll-margin) {
      margin-top: 0 !important;
    }
  }
}
</style>
