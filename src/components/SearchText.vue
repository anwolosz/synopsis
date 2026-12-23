<script setup lang="ts">
import type { TextRange } from '@/utils/search'

defineProps<{ text: string, ranges: TextRange[] }>()
</script>

<template>
  <template v-for="(range, i) in ranges" :key="range.start">
    {{ text.slice(i ? ranges[i - 1].end : 0, range.start) }}<mark
      class="p-0 bg-warning-subtle">{{ text.slice(range.start, range.end) }}</mark>{{ i === ranges.length - 1 ? text.slice(range.end) : '' }}
  </template>
</template>
