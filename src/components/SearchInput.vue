<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useSearchStore } from '@/stores/SearchStore'

const router = useRouter()
const search = useSearchStore()
const { labels, query } = storeToRefs(search)
const input = ref<HTMLInputElement>()
const draft = ref(query.value)
let timer: ReturnType<typeof setTimeout>

watch(query, value => {
  clearTimeout(timer)
  // Keep the space before the next word while a live search updates the URL.
  if (draft.value.trim() !== value) draft.value = value
})
onBeforeUnmount(() => clearTimeout(timer))

function submit() {
  clearTimeout(timer)
  router.replace(search.location(draft.value, search.options))
}

function update() {
  clearTimeout(timer)
  timer = setTimeout(submit, 140)
}

function clear() {
  draft.value = ''
  submit()
  input.value?.focus()
}
</script>

<template>
  <form role="search" :aria-label="labels.submit" class="d-flex gap-2 d-print-none" @submit.prevent="submit">
    <div class="input-group input-group-lg">
      <input ref="input" v-model="draft" class="form-control" role="searchbox" maxlength="160" autocomplete="off"
        enterkeyhint="search" :placeholder="labels.placeholder" :aria-label="labels.submit" @input="update" />
      <button v-if="draft" type="button" class="btn btn-light border border-start-0" :aria-label="labels.clear"
        @click="clear">
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </div>
    <button type="submit" class="btn btn-lg btn-light border" :aria-label="labels.submit" :title="labels.submit">
      <i class="bi bi-search" aria-hidden="true"></i>
    </button>
  </form>
</template>

<style scoped>
@media (max-width: 359.98px) {
  .btn-lg { padding-inline: .5rem; }
  .form-control::placeholder { font-size: .875rem; }
}
@media (max-width: 575.98px) {
  .form-control {
    font-size: 1rem;
    padding-inline: .5rem;
  }
}
</style>
