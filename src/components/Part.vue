<script lang="ts">
import Section from '@/components/Section.vue'
import type { PartScheme } from '@/interfaces/synopsisInterface'
import type { PropType } from 'vue';

export default {
  props: {
    part: {
      type: Object as PropType<PartScheme>,
      required: true
    }
  },
  components: {
    Section
  }
}
</script>

<style scoped>
@media screen {
  .defer-rendering > .synopsis-section {
    /* Keep text searchable while deferring off-screen layout and painting. */
    content-visibility: auto;
    contain-intrinsic-block-size: auto 600px;
  }
}
</style>

<template>
  <!-- Anchor navigation needs exact section positions instead of estimated heights. -->
  <div :class="{ 'defer-rendering': !$route.hash }">
    <div class="row">
      <h3 class="event text-center display-5 mt-5">
        {{ part?.part_title }}
      </h3>
    </div>
    <div v-for="section in part.sections" :key="section.id" class="synopsis-section">
      <Section :id="section.id" />
    </div>
  </div>
</template>
