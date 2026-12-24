<script setup lang="ts">
import { useSearchStore } from '@/stores/SearchStore'

defineProps<{
  title: string
  selection?: { label: string, count: number, total: number }
}>()
defineEmits<{ toggleAll: [] }>()
const search = useSearchStore()
</script>

<template>
  <fieldset class="mb-3">
    <legend class="fs-6 fw-medium d-flex align-items-center justify-content-between gap-2 border-bottom pb-1">
      {{ title }}
      <label v-if="selection" class="form-check small fw-normal mb-0">
        <input type="checkbox" class="form-check-input" :aria-label="selection.label"
          :checked="selection.total > 0 && selection.count === selection.total"
          :indeterminate="selection.count > 0 && selection.count < selection.total"
          @change="$emit('toggleAll')" />
        {{ search.labels.selectAll }}
      </label>
    </legend>
    <slot />
  </fieldset>
</template>
