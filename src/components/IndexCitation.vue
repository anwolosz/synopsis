<script setup lang="ts">
import { useSynopsisStore } from '@/stores/SynopsisStore'
import type { CitationScheme } from '@/interfaces/synopsisInterface'

defineProps<{ rows: CitationScheme[][] }>()
const store = useSynopsisStore()

function reference(cards: CitationScheme[], index: number) {
    const { content } = cards[index]
    const first = content[0]
    const last = content[content.length - 1]
    const label = store.getCitation(first.chapter, first.verse, last.chapter, last.verse)
    if (!index) return label

    const previous = cards[index - 1].content
    const sameChapter = previous[previous.length - 1].chapter === first.chapter
    return '.' + (sameChapter ? label.slice(first.chapter.length + 1) : label)
}
</script>

<template>
    <p v-for="(cards, index) in rows" :key="index" class="text-center text-nowrap m-1">
        <span v-if="!cards.length" class="text-secondary fw-light">-</span>
        <span v-for="(citation, card) in cards" :key="card"
            :class="{ 'fw-bold': citation.leading, 'text-body-secondary': citation.secondary }"
        >{{ reference(cards, card) }}</span>
    </p>
</template>
