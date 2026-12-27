<script lang="ts">
import Citation from '@/components/Citation.vue'
import FunctionButtons from '@/components/FunctionButtons.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import type { PropType } from 'vue'
import type { CitationScheme, SectionScheme } from '@/interfaces/synopsisInterface';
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

    <template v-for="index in section.mt.length" :key="index">
        <div class="row content mx-3">
            <div class="col-lg-3 col-md-12 d-grid" v-for="evangelist in ['mt', 'mk', 'lk', 'jn']" :key="evangelist">
                <Citation v-if="section[evangelist as keyof SectionScheme][index - 1] !== null"
                :citation="section[evangelist as keyof SectionScheme][index - 1] as CitationScheme"
                :evangelist="evangelist"
                :in-synopsis="inSynopsis"
                :section-id="id" />
            </div>
        </div>
        <hr class="d-lg-none">
    </template>
    </template>
</template>
