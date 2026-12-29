<script lang="ts">
import { computed, inject, type PropType } from 'vue'
import { searchHighlights } from '@/stores/SearchStore'
import SearchText from './SearchText.vue'
import type { CitationScheme, EvangelistsScheme } from '@/interfaces/synopsisInterface';
import { useSynopsisStore } from "@/stores/SynopsisStore"
import toLeading from "@/assets/redirect/toLeading.json"
import toPrevious from "@/assets/redirect/toPrevious.json"
import toNext from "@/assets/redirect/toNext.json"

export default {
  components: { SearchText },
  setup(props) {
    const passage = inject(searchHighlights, null)
    // Keep unrelated cards' computed value stable when the selected passage changes.
    const highlights = computed(() => {
      if (!props.citation?.leading) return undefined
      const matches = passage?.value
      return matches?.size && props.citation.content.some(verse => matches.has(verse))
        ? matches
        : undefined
    })
    return { highlights }
  },
  data() {
    return {
      synopsisStore: useSynopsisStore()
    }
  },
  props: {
    inSynopsis: Boolean,
    evangelist: {
      type: String,
      required: true,
    },
    citation: {
      type: Object as PropType<CitationScheme | null>,
      required: true
    },
    sectionId: {
      type: String,
      required: true
    },
  },
  computed: {
    reference(): string {
      const verses = this.citation?.content
      if (!verses?.length) return ''
      const first = verses[0]
      const last = verses[verses.length - 1]
      return this.synopsisStore.getCitation(first.chapter, first.verse, last.chapter, last.verse)
    },
    navigationLinks() {
      const key = this.evangelist + this.reference
      const labels = this.synopsisStore.currentDictionary.tooltips
      if (!this.citation?.leading) {
        const id = toLeading[key as keyof typeof toLeading]
        return [{ hash: '#' + id, title: labels.jumpToMainText, icon: 'bi-compass' }]
      }

      // The first and last leading citations have only one neighbour in the redirect tables.
      const next = toNext[key as keyof typeof toNext]
      const previous = toPrevious[key as keyof typeof toPrevious]
      const links = []
      if (next) links.push({ hash: '#' + next, title: labels.nextMainText, icon: 'bi-arrow-down' })
      if (previous) links.push({ hash: '#' + previous, title: labels.previousMainText, icon: 'bi-arrow-up' })
      return links
    },
    spanClass() {
      return (evangelist: string, chapter:string, verse:string) => {
        const isInDateGospel = this.synopsisStore.dateGospel &&
          this.synopsisStore.isQuoteInGospel(evangelist, chapter, verse);
        if (isInDateGospel) {
          return "bg-warning-subtle"
        }
        return '';
      };
    },
  },
}
</script>

<template>
  <div v-if="citation?.content" class="citation mb-2 border rounded-1" :class="{
    'leading bg-body-tertiary border-dark': citation.leading,
    'bg-body-tertiary border-secondary border-opacity-50': !citation.leading && !citation.secondary,
    'secondary bg-transparent': citation.secondary
  }">
    <div class="citation-header d-flex align-items-center justify-content-between gap-1 ps-2 pe-1 fw-normal lh-sm"
      :class="{ 'rounded-top-1': citation.leading, small: !citation.leading, 'text-body-secondary': citation.secondary }">
      <span>{{ synopsisStore.currentSynopsis.evangelists[evangelist as keyof EvangelistsScheme] }} {{ reference }}</span>
      <div v-if="inSynopsis" class="d-flex flex-row-reverse">
        <a v-for="link in navigationLinks" :key="link.hash"
          class="btn p-0 lh-1" :class="{ 'text-body-secondary': !citation.leading }" :title="link.title"
          :href="synopsisStore.synopsisHref + link.hash"
          @click.left.exact.prevent="synopsisStore.navigateFromSection(sectionId, { name: 'synopsis', hash: link.hash })">
          <i class="bi" :class="link.icon" aria-hidden="true"></i>
        </a>
      </div>
    </div>
    <!-- TODO: verse.verse not good -->
    <p class="mt-1 mb-0 px-2 pb-2">
      <template v-for="verse in citation.content" :key="verse.chapter+','+verse.verse">
        <span :class="spanClass(evangelist, verse.chapter, verse.verse)"
          :data-search-target="highlights?.get(verse)?.target ? '' : undefined">
          {{ " " }}<sup class="text-secondary">{{ verse.verse }}</sup>
          <SearchText v-if="verse.text && highlights?.has(verse)" :text="verse.text" :ranges="highlights.get(verse)!.ranges" />
          <template v-else>{{ verse.text }}</template>
        </span>
      </template>
    </p>
  </div>
</template>

<style scoped>
.citation {
  overflow-wrap: anywhere;
}
.citation-header {
  min-height: 1.5rem;
  font-variant-numeric: tabular-nums;
}
.leading .citation-header,
.secondary p,
.btn {
  font-size: .9375rem;
}
.btn {
  --bs-btn-hover-bg: var(--bs-secondary-bg);
  display: grid;
  place-items: center;
  min-width: 1.625rem;
  min-height: 1.5rem;
}
.leading {
  box-shadow: 0 1px 3px rgba(var(--bs-dark-rgb), .26),
    0 4px 8px -2px rgba(var(--bs-dark-rgb), .29);
}
.leading .citation-header {
  background: var(--bs-gray-400);
}
.leading .btn {
  --bs-btn-hover-bg: var(--bs-gray-300);
}
.leading .btn:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.leading sup.text-secondary {
  color: var(--bs-gray-700) !important;
}
@media (max-width: 991.98px) {
  .btn {
    min-width: 2rem;
    min-height: 2rem;
  }
}
</style>
