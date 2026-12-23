<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { Collapse } from 'bootstrap'
import { useSearchStore } from '@/stores/SearchStore'
import SearchResults from './SearchResults.vue'

const route = useRoute()
const router = useRouter()
const search = useSearchStore()
const { labels, quickResults: results, preview } = storeToRefs(search)
const input = ref<HTMLInputElement>()
const panel = ref<HTMLElement>()
const draft = ref('')
const onSearchPage = computed(() => route.name === 'search')
const destination = computed(() => search.location(draft.value, search.headerOptions))
let timer: ReturnType<typeof setTimeout>

watch(() => route.fullPath, () => {
  clearTimeout(timer)
  preview.value = ''
  const query = onSearchPage.value || route.query.verse ? search.query : ''
  // Keep the space before the next word while a live search updates the URL.
  if (draft.value.trim() !== query) draft.value = query
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))

function update() {
  clearTimeout(timer)
  preview.value = ''
  const term = draft.value.trim()
  if (!term && route.query.verse) {
    router.replace({ path: route.path, hash: route.hash })
    return
  }
  timer = setTimeout(() => {
    if (onSearchPage.value) router.replace(destination.value)
    else preview.value = term
  }, 140)
}

function setQuery(value: string) {
  draft.value = value
  input.value?.focus()
  update()
}

function submit() {
  clearTimeout(timer)
  preview.value = ''
  router.push(destination.value)
}

function dismiss() {
  if (!onSearchPage.value) clearTimeout(timer)
  preview.value = ''
}

function focusInput() {
  const menu = document.getElementById('navbarNav')
  if (menu) Collapse.getInstance(menu)?.hide()
  if (!onSearchPage.value) preview.value = draft.value.trim()
}

function focusResult(direction: number) {
  const links = Array.from(panel.value?.querySelectorAll('a') ?? [])
  if (!links.length) return
  const index = links.findIndex(link => link === document.activeElement)
  if (index === 0 && direction < 0) input.value?.focus()
  else if (index < 0 && direction < 0) links[links.length - 1].focus()
  else links[(index + direction + links.length) % links.length].focus()
}

function onFocusOut(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) dismiss()
}
</script>

<template>
  <form role="search" class="header-search d-flex align-items-center gap-1 d-print-none"
    @submit.prevent="submit" @focusout="onFocusOut" @keydown.esc.prevent="input?.focus(); dismiss()"
    @keydown.down.prevent="focusResult(1)" @keydown.up.prevent="focusResult(-1)">
    <div class="input-group input-group-sm">
      <input ref="input" v-model="draft" class="form-control" maxlength="160" autocomplete="off" enterkeyhint="search"
        :placeholder="labels.placeholder" :aria-label="labels.placeholder" role="combobox" aria-haspopup="dialog"
        :aria-expanded="!!preview" :aria-controls="preview ? 'quick-results' : undefined"
        @input="update" @focus="focusInput" @click="focusInput" />
      <button v-if="draft" type="button" class="btn btn-light border border-start-0 px-1 px-sm-2"
        :aria-label="labels.clear" @click="setQuery('')">
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </div>
    <button type="submit" class="btn btn-sm btn-light border border-light-subtle d-flex align-items-center"
      :aria-label="labels.submit" :title="labels.submit">
      <i class="bi bi-search" aria-hidden="true"></i>
    </button>
    <div v-if="preview" id="quick-results" ref="panel" role="dialog" :aria-label="labels.submit"
      class="card d-block position-absolute top-100 end-0 z-3 mt-2 me-3 me-lg-0 shadow overflow-y-auto" @mousedown.prevent>
      <div class="card-header bg-body d-flex align-items-center justify-content-between">
        <span class="text-body-secondary" role="status">{{ search.status(results) }}</span>
        <button type="button" class="btn-close" :aria-label="labels.close" @click="dismiss"></button>
      </div>
      <SearchResults :query="preview" :options="search.headerOptions" :results="results" :limit="3" @suggest="setQuery" />
      <RouterLink v-if="results.hits.length" :to="destination"
        class="card-footer d-block text-center text-body text-decoration-none">
        {{ results.hits.length === 1 ? labels.advanced : labels.seeAll.replace('{count}', String(results.hits.length)) }}
        <i class="bi bi-arrow-right ms-1" aria-hidden="true"></i>
      </RouterLink>
    </div>
  </form>
</template>

<style scoped>
.header-search {
  min-width: 0;
  max-width: 19rem;
}
#quick-results {
  width: min(28rem, 100vw - 2rem);
  max-height: min(70dvh, 36rem);
}
@media (min-width: 992px) {
  .header-search { position: relative; }
}
</style>
