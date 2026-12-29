<script setup lang="ts">
import Section from '@/components/Section.vue'
import type { PartScheme } from '@/interfaces/synopsisInterface'

defineProps<{ part: PartScheme }>()
</script>

<template>
  <div>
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
  .synopsis-section {
    content-visibility: auto;
    contain-intrinsic-block-size: auto 600px;
  }

  @supports (content-visibility: auto) {
    /* Containment stops adjacent section margins from collapsing. */
    .synopsis-section + .synopsis-section :deep(.scroll-margin) {
      margin-top: 0 !important;
    }
  }
}
</style>
