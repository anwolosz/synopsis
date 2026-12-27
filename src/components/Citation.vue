<script lang="ts">
import { computed, inject, type PropType } from 'vue'
import { searchHighlights } from '@/stores/SearchStore'
import SearchText from './SearchText.vue'
import type { CitationScheme, SectionScheme, EvangelistsScheme } from '@/interfaces/synopsisInterface';
import { useSynopsisStore } from "@/stores/SynopsisStore"
import { Redirection } from "@/enums/Redirection"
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
      synopsisStore: useSynopsisStore(),
      redirection: Redirection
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
  methods: {
    redirectToCitation(redirection: Redirection, citation: string): void {
      let redirectionSectionId = 0
      switch (redirection) {
        case Redirection.TO_LEADING:
          redirectionSectionId = toLeading[citation as keyof typeof toLeading]
          break
        case Redirection.TO_PREVIOUS:
          redirectionSectionId = toPrevious[citation as keyof typeof toPrevious]
          break
        case Redirection.TO_NEXT:
          redirectionSectionId = toNext[citation as keyof typeof toNext]
          break
      }
      this.synopsisStore.navigateFromSection(this.sectionId, { name: 'synopsis', hash: '#' + redirectionSectionId })
    },
    isLastSection(evangelist: string) {
      return ((evangelist === 'mt' && this.sectionId === '364')
        || (evangelist === 'mk' && this.sectionId === '363')
        || (evangelist === 'lk' && this.sectionId === '365')
        || (evangelist === 'jn' && this.sectionId === '367')
      )
    }
  },
  computed: {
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
  <div v-if="citation?.content" class="citation" :class="{ leading: citation.leading, secondary: citation.secondary }">
    <div class="citation-header d-flex align-items-center justify-content-between gap-1">
      <span>
        {{ synopsisStore.currentSynopsis.evangelists[evangelist as keyof EvangelistsScheme] }} {{
          synopsisStore.getCitation(citation.content[0].chapter, citation.content[0].verse,
            citation.content[citation.content.length - 1].chapter, citation.content[citation.content.length - 1].verse) }}
      </span>
      <div v-if="inSynopsis" class="d-flex flex-row-reverse">
        <button v-if="!citation.leading"
          @click="redirectToCitation(redirection.TO_LEADING,
                    evangelist +
                    synopsisStore.getCitation(
                      citation.content[0].chapter,
                      citation.content[0].verse,
                      citation.content[citation.content.length - 1].chapter,
                      citation.content[citation.content.length - 1].verse)
                    )"
          type="button" class="btn text-body-secondary" :title="synopsisStore.currentDictionary.tooltips.jumpToMainText">
          <i class="bi bi-compass"></i>
        </button>

        <button v-if="citation.leading
    && !isLastSection(evangelist)" @click="redirectToCitation(redirection.TO_NEXT,
                    evangelist +
                    synopsisStore.getCitation(
                      citation.content[0].chapter,
                      citation.content[0].verse,
                      citation.content[citation.content.length - 1].chapter,
                      citation.content[citation.content.length - 1].verse)
                    )"
          type="button" class="btn" :title="synopsisStore.currentDictionary.tooltips.nextMainText">
          <i class="bi bi-arrow-down"></i>
        </button>
        <button v-if="citation.leading && sectionId !== '1'"
                  @click="redirectToCitation(redirection.TO_PREVIOUS,
                    evangelist +
                    synopsisStore.getCitation(
                      citation.content[0].chapter,
                      citation.content[0].verse,
                      citation.content[citation.content.length - 1].chapter,
                      citation.content[citation.content.length - 1].verse)
                    )"
          type="button" class="btn" :title="synopsisStore.currentDictionary.tooltips.previousMainText">
          <i class="bi bi-arrow-up"></i>
        </button>
      </div>
    </div>
    <!-- TODO: verse.verse not good -->
    <p>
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
  margin-bottom: .75rem;
  border: var(--bs-border-width) solid var(--bs-border-color);
  border-radius: var(--bs-border-radius-sm);
  background: var(--bs-tertiary-bg);
  overflow-wrap: anywhere;
}
.citation:not(.leading, .secondary) {
  border-color: var(--bs-gray-500);
}
.citation-header {
  min-height: 1.5rem;
  padding-inline: .625rem .3125rem;
  font-size: .875rem;
  font-weight: 400;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.citation-header .btn {
  --bs-btn-hover-bg: var(--bs-secondary-bg);
  min-width: 1.625rem;
  min-height: 1.5rem;
  padding: 0;
  font-size: .9375rem;
  line-height: 1;
}
p {
  margin: .1875rem 0 0;
  padding: 0 .625rem .5rem;
}
.leading {
  border-color: var(--bs-body-color);
  box-shadow: 0 1px 3px rgba(var(--bs-dark-rgb), .26),
    0 4px 8px -2px rgba(var(--bs-dark-rgb), .29);
}
.leading .citation-header {
  --inner-radius: calc(var(--bs-border-radius-sm) - var(--bs-border-width));
  border-radius: var(--inner-radius) var(--inner-radius) 0 0;
  background: var(--bs-gray-400);
  font-size: .9375rem;
}
.leading .citation-header .btn {
  --bs-btn-hover-bg: var(--bs-gray-300);
  color: inherit;
}
.leading .btn:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.leading sup.text-secondary {
  color: var(--bs-gray-700) !important;
}
.secondary {
  background: transparent;
  font-size: .9375rem;
}
.secondary .citation-header {
  color: var(--bs-secondary-color);
}
@media (max-width: 991.98px) {
  .citation-header .btn {
    min-width: 2rem;
    min-height: 2rem;
  }
}
</style>
