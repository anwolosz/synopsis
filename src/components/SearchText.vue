<script setup lang="ts">
import type { TextRange } from '@/utils/search'

defineProps<{ text: string, ranges: TextRange[] }>()
</script>

<template>
  <template v-for="(range, i) in ranges" :key="range.start">
    {{ text.slice(i ? ranges[i - 1].end : 0, range.start) }}<mark
      class="p-0">{{ text.slice(range.start, range.end) }}</mark>{{ i === ranges.length - 1 ? text.slice(range.end) : '' }}
  </template>
</template>

<style scoped>
mark {
  background: linear-gradient(to top, rgba(var(--bs-primary-rgb), 0.24), transparent 70%);
  text-decoration: underline 2px rgba(var(--bs-primary-rgb), 0.7);
}
</style>
