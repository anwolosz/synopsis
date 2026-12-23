<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Collapse } from 'bootstrap'
import { useSearchStore } from '@/stores/SearchStore'
import SearchResults from './SearchResults.vue'

const route = useRoute()
const router = useRouter()
const search = useSearchStore()
const advanced = computed(() => route.name === 'search')
const input = ref<HTMLInputElement>()
const panel = ref<HTMLElement>()
const draft = ref('')
const term = ref('')
const open = ref(false)
const visible = computed(() => open.value && !!term.value && term.value === draft.value.trim())
const results = computed(() => search.quickResults)
const destination = computed(() => search.location(draft.value, search.headerOptions))
let timer: ReturnType<typeof setTimeout>

watch(() => visible.value ? term.value : '', value => { search.preview = value })

watch(() => route.fullPath, () => {
  clearTimeout(timer)
  open.value = false
  const q = advanced.value || route.query.verse ? search.query : ''
  // Reflect browser history without trimming the space before the next word while typing.
  if (draft.value.trim() !== q) draft.value = q
  term.value = q
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))

function update() {
  clearTimeout(timer)
  open.value = !advanced.value && !!draft.value.trim()
  timer = setTimeout(() => {
    term.value = draft.value.trim()
    if (advanced.value) router.replace(destination.value)
  }, 140)
}

function closeMenu() {
  const menu = document.getElementById('navbarNav')
  if (menu) Collapse.getInstance(menu)?.hide()
}

function setQuery(value: string) {
  draft.value = value
  input.value?.focus()
  update()
  if (!value && (route.name === 'synopsis' || route.name === 'section') && route.query.verse) {
    router.replace({ name: route.name, params: route.params, hash: route.hash })
  }
}

function submit() {
  clearTimeout(timer)
  open.value = false
  router.push(destination.value)
}

function focusResult(direction: number) {
  const links = Array.from(panel.value?.querySelectorAll('a') ?? [])
  if (!links.length) return
  const index = links.findIndex(link => link === document.activeElement)
  if (index === 0 && direction < 0) input.value?.focus()
  else if (index < 0 && direction < 0) links[links.length - 1].focus()
  else links[(index + direction + links.length) % links.length].focus()
}

function dismiss(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) open.value = false
}
</script>

<template>
  <form role="search" class="header-search d-flex align-items-center gap-1 d-print-none"
    @submit.prevent="submit" @focusin="closeMenu"
    @focusout="dismiss" @keydown.esc.prevent="input?.focus(); open = false"
    @keydown.down.prevent="focusResult(1)" @keydown.up.prevent="focusResult(-1)">
    <div class="input-group input-group-sm">
      <input ref="input" v-model="draft" class="form-control" maxlength="160" autocomplete="off" enterkeyhint="search"
        :placeholder="search.labels.placeholder" :aria-label="search.labels.placeholder"
        :aria-expanded="visible" :aria-controls="visible ? 'quick-results' : undefined" role="combobox" aria-haspopup="dialog"
        @input="update" @focus="open = !advanced && !!draft.trim()" @click="open = !advanced && !!draft.trim()" />
      <button v-if="draft" type="button" class="btn btn-light border border-start-0 px-1 px-sm-2"
        :aria-label="search.labels.clear" @click="setQuery('')">
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </div>
    <button type="submit" class="btn btn-sm btn-light border border-light-subtle"
      :aria-label="search.labels.submit" :title="search.labels.submit">
      <i class="bi bi-search fs-5 align-middle" aria-hidden="true"></i>
    </button>
    <div v-if="visible" id="quick-results" ref="panel" role="dialog"
      :aria-label="search.labels.submit" class="quick-results position-absolute z-3 bg-body border rounded end-0 top-100 mt-2 me-3 me-lg-0 shadow overflow-y-auto"
      @mousedown.prevent>
      <div class="px-3 py-2 d-flex align-items-center justify-content-between border-bottom">
        <span class="text-body-secondary text-break" role="status">{{ search.status(results) }}</span>
        <button type="button" class="btn-close" :aria-label="search.labels.close" @click="open = false"></button>
      </div>
      <SearchResults :query="term" :options="search.headerOptions" :results="results" :start="0" :limit="3" @suggest="setQuery" />
      <RouterLink v-if="results.hits.length" :to="destination"
        class="d-block text-center py-2 bg-body-tertiary border-top text-body text-decoration-none">
        {{ results.hits.length === 1 ? search.labels.advanced : search.labels.seeAll.replace('{count}', String(results.hits.length)) }}
        <i class="bi bi-arrow-right ms-1" aria-hidden="true"></i>
      </RouterLink>
    </div>
  </form>
</template>

<style scoped>
.header-search {
  flex: 0 1 19rem;
  min-width: 0;
  max-width: calc(100% - 7.25rem);
}
.quick-results {
  width: min(28rem, calc(100% - 2rem));
  max-height: min(70dvh, 36rem);
}
@media (min-width: 992px) {
  .header-search { position: relative; }
  .quick-results { width: 28rem; }
}
</style>
