<script setup lang="ts">
import { useSynopsisStore } from '@/stores/SynopsisStore'

const store = useSynopsisStore()
</script>

<template>
  <div v-if="store.isLoading" class="fixed-top bottom-0 d-flex align-items-center justify-content-center bg-white bg-opacity-50">
    <div class="spinner-border" role="status">
      <span class="visually-hidden">Loading...</span>
    </div>
  </div>
</template>
