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
        return [{ hash: '#' + id, title: labels.jumpToMainText, icon: 'bi-compass text-secondary' }]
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
  <div class="card h-100" v-if="citation?.content" :class="{ 'shadow border-2 border-secondary bg-body-tertiary': citation.leading }">
    <div class="card-header bg-white z-1" :class="{ 'bg-dark-subtle': citation.leading }">
      {{ synopsisStore.currentSynopsis.evangelists[evangelist as keyof EvangelistsScheme] }} {{ reference }}
      <template v-if="inSynopsis">
        <a v-for="link in navigationLinks" :key="link.hash"
          class="float-end btn btn-sm py-0 m-0" :title="link.title"
          :href="synopsisStore.synopsisHref + link.hash"
          @click.left.exact.prevent="synopsisStore.navigateFromSection(sectionId, { name: 'synopsis', hash: link.hash })">
          <i class="bi fs-6" :class="link.icon" aria-hidden="true"></i>
        </a>
      </template>

    </div>
    <!-- TODO: verse.verse not good -->
    <div class="card-body">
      <p>
        <template v-for="verse in citation?.content" :key="verse.chapter+','+verse.verse">
          <span :class="spanClass(evangelist, verse.chapter, verse.verse)"
            :data-search-target="highlights?.get(verse)?.target ? '' : undefined">{{ " " }}<sup class="text-secondary">{{ verse.verse }}</sup><SearchText
              v-if="verse.text && highlights?.has(verse)" :text="verse.text" :ranges="highlights.get(verse)!.ranges" /><template v-else>{{ verse.text }}</template></span>
        </template>
      </p>
    </div>
  </div>
</template>
