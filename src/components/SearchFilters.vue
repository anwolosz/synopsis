<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import { useSearchStore } from '@/stores/SearchStore'
import { translationCodes as translations } from '@/utils/options'
import { evangelists, type Evangelist } from '@/utils/evangelists'
import { isQuoted, type SearchOptions } from '@/utils/search'
import SearchFilterGroup from './SearchFilterGroup.vue'

const router = useRouter()
const store = useSynopsisStore()
const search = useSearchStore()
const { labels, options, query, selected } = storeToRefs(search)

function apply(patch: SearchOptions, term = query.value) {
  router.replace(search.location(term, { ...options.value, ...patch }))
}

const languages = computed(() => {
  const names = new Intl.DisplayNames([store.currentLanguage], { type: 'language' })
  const groups = new Map<string, { code: string, name: string }[]>()
  for (const { language, translation, name } of store.synopses) {
    if (!groups.has(language)) groups.set(language, [])
    groups.get(language)!.push({ code: translation, name })
  }
  return Array.from(groups, ([language, versions]) => {
    const codes = versions.map(version => version.code)
    const checked = codes.filter(code => selected.value.includes(code)).length
    return { language, name: names.of(language), versions, codes, checked }
  })
})

function toggleTranslations(codes: string[]) {
  const check = codes.some(code => !selected.value.includes(code))
  apply({ translations: translations.filter(code => codes.includes(code) ? check : selected.value.includes(code)) })
}

const selectedEvangelists = computed({
  get: () => search.selectedEvangelists,
  set: (codes: Evangelist[]) => apply({ evangelists: codes })
})

const quoted = computed(() => isQuoted(query.value))
const unquoted = computed(() => quoted.value ? query.value.slice(1, -1) : query.value)
const mode = computed({
  get: () => quoted.value ? 'phrase' : options.value.mode,
  set: (mode: SearchOptions['mode']) => apply({ mode }, unquoted.value)
})
const phrase = computed(() => mode.value === 'phrase')

// Leaving exact matching keeps the other checkbox as displayed.
function changeMatching(patch: Pick<SearchOptions, 'prefix' | 'accents'>) {
  if (phrase.value) apply({ mode: 'all', prefix: false, accents: false, ...patch }, unquoted.value)
  else apply(patch)
}
</script>

<template>
  <div>
    <SearchFilterGroup id="search-translations" class="pt-2" :title="store.currentDictionary.menu.translations"
      :selection="{ label: labels.allTranslations, count: selected.length, total: translations.length }"
      @toggle-all="toggleTranslations(translations)">
      <div v-for="group in languages" :key="group.language">
        <div class="d-flex align-items-center">
          <button type="button" class="btn btn-sm p-0 pe-2 text-body-secondary" data-bs-toggle="collapse"
            :data-bs-target="'#translations-' + group.language" :aria-controls="'translations-' + group.language"
            aria-expanded="false" :aria-label="store.currentDictionary.menu.translations + ' (' + group.name + ')'">
            <i class="bi bi-chevron-down" aria-hidden="true"></i>
          </button>
          <label class="form-check small mb-0 text-capitalize flex-grow-1">
            <input type="checkbox" class="form-check-input" :checked="group.checked === group.codes.length"
              :indeterminate="group.checked > 0 && group.checked < group.codes.length"
              @change="toggleTranslations(group.codes)" />
            {{ group.name }}
          </label>
        </div>
        <div :id="'translations-' + group.language" class="collapse ms-5" role="group" :aria-label="group.name">
          <label v-for="version in group.versions" :key="version.code" :title="version.name" class="form-check small mb-0">
            <input type="checkbox" class="form-check-input" :checked="selected.includes(version.code)"
              @change="toggleTranslations([version.code])" />
            {{ version.code }}
          </label>
        </div>
      </div>
    </SearchFilterGroup>
    <SearchFilterGroup id="search-evangelists" :title="labels.evangelists"
      :selection="{ label: labels.allGospels, count: selectedEvangelists.length, total: evangelists.length }"
      @toggle-all="apply({ evangelists: selectedEvangelists.length === evangelists.length ? [] : undefined })">
      <label v-for="evangelist of evangelists" :key="evangelist" class="form-check small mb-0">
        <input v-model="selectedEvangelists" type="checkbox" class="form-check-input" :value="evangelist" />
        {{ search.source.evangelists[evangelist] }}
      </label>
    </SearchFilterGroup>
    <SearchFilterGroup id="search-matching" :title="labels.match">
      <select id="mode" v-model="mode" class="form-select form-select-sm mb-2" :aria-label="labels.match">
        <option value="all">{{ labels.all }}</option>
        <option value="any">{{ labels.any }}</option>
        <option value="phrase">{{ labels.phrase }}</option>
      </select>
      <label class="form-check small mb-0">
        <input type="checkbox" class="form-check-input" :checked="phrase || !options.prefix"
          @change="changeMatching({ prefix: phrase || !options.prefix })" />
        {{ labels.whole }}
      </label>
      <label class="form-check small mb-0">
        <input type="checkbox" class="form-check-input" :checked="!phrase && options.accents"
          @change="changeMatching({ accents: phrase || !options.accents })" />
        {{ labels.accents }}
      </label>
    </SearchFilterGroup>
  </div>
</template>

<style scoped>
[aria-expanded="false"] .bi-chevron-down::before {
  transform: rotate(-90deg);
}
</style>
