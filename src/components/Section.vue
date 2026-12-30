<script lang="ts">
import Citation from '@/components/Citation.vue'
import FunctionButtons from '@/components/FunctionButtons.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import type { PropType } from 'vue'
import type { SectionScheme } from '@/interfaces/synopsisInterface'
import { evangelists } from '@/utils/evangelists'
import { useSynopsisStore } from "@/stores/SynopsisStore"

export default {
    props: {
        id: {
            type: String,
            required: true
        },
        model: Object as PropType<SectionScheme>,
        inSynopsis: Boolean
    },
    data() {
        return {
            evangelists,
            synopsisStore: useSynopsisStore(),
        }
    },
    components: {
        Citation,
        FunctionButtons,
        NotFoundView
    },
    computed:
    {
        section() {
            return this.model ?? this.synopsisStore.locateSection(this.id)
        }
    }
}

</script>

<style scoped>
.scroll-margin {
    scroll-margin-top: 60px;
}
.content {
    --bs-gutter-x: .75rem;
}
/* Reserve the overlap below the text so the next card hides both bottom corners. */
.stack > .citation:not(:last-child) {
    padding-bottom: .5rem;
    margin-bottom: -.5rem !important;
}
@media (min-width: 992px) {
    /* Keep the passages together and let the lower card fill the column. */
    .stack {
        grid-auto-rows: auto 1fr;
    }
    /* Keep corresponding cards aligned when two columns share a stack. */
    .content:has(.stack ~ .stack) > .stack {
        grid-auto-rows: 1fr;
    }
}
</style>

<template>
    <NotFoundView v-if="!section" />
    <template v-else>
    <div class="scroll-margin row align-items-center mx-3 mt-1" :id="id">
        <div class="col-lg-2 col-md-12">
        </div>
        <div class="col-lg-8 col-md-12">
            <h4 class="text-center fs-3">
                {{ id }}. {{ section.section_title }}

            </h4>
        </div>
        <div class="col-lg-2 col-md-12 d-flex justify-content-center justify-content-lg-end">
            <FunctionButtons :id="id" :in-synopsis="inSynopsis" />
        </div>
    </div>

    <template v-for="(_, row) in section.mt" :key="row">
        <div class="row content mx-3">
            <div class="col-lg-3 col-md-12 d-grid" v-for="evangelist in evangelists" :key="evangelist"
                :class="{ stack: section[evangelist][row].length > 1 }">
                <Citation v-for="(citation, card) in section[evangelist][row]" :key="card"
                    :citation="citation" :evangelist="evangelist"
                    :in-synopsis="inSynopsis" :section-id="id" />
            </div>
        </div>
        <hr class="d-lg-none">
    </template>
    </template>
</template>
