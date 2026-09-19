<script lang="ts">
import Footer from '@/components/Footer.vue'
import Header from '@/components/Header.vue'
import { useSynopsisStore } from '@/stores/SynopsisStore'

export default {
  data() {
    return { synopsisStore: useSynopsisStore() }
  },
  components: {
    Footer, Header
  },
}
</script>

<template>
  <div class="d-flex flex-column min-vh-100">
    <Header />
    <div class="mt-4 wrapper flex-grow-1">
      <div class="container-fluid">
      <div v-if="synopsisStore.translationLoading" class="text-center my-4" role="status">
        <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
        {{ synopsisStore.currentDictionary.translation.loading }}
      </div>
      <div v-if="synopsisStore.translationError" class="alert alert-danger text-center" role="alert">
        <p>{{ synopsisStore.currentDictionary.translation.failed }}</p>
        <button class="btn btn-outline-danger" @click="$router.push(synopsisStore.translationError)">
          {{ synopsisStore.currentDictionary.translation.retry }}
        </button>
      </div>

      <RouterView />
    </div>
  </div>
    <Footer />
  </div>
</template>
