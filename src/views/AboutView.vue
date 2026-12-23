<script lang="ts">
import { useSynopsisStore } from "@/stores/SynopsisStore"
import AboutHu from '@/components/hu/AboutHu.vue'
import AboutEn from "@/components/en/AboutEn.vue";


export default {
    data() {
        return {
            synopsisStore: useSynopsisStore(),
            buildDate: __BUILD_DATE__
        };
    },
    computed: {
        formattedDate() {
            return new Date(this.buildDate).toLocaleDateString(this.synopsisStore.currentLanguage, {
                dateStyle: 'long',
                timeZone: 'UTC'
            })
        }
    },
    components: {
        AboutHu,
        AboutEn
    }
}

</script>

<template>
    <div class="container">
        <h1 class="text-center">{{ synopsisStore.currentDictionary.menu.about }}</h1>
        <AboutHu v-if="synopsisStore.currentLanguage === 'hu'" />
        <AboutEn v-if="synopsisStore.currentLanguage !== 'hu'" />
        <p class="small text-end text-body-secondary">
            {{ synopsisStore.currentDictionary.about.lastUpdated }}:
            <time :datetime="buildDate">{{ formattedDate }}</time>
        </p>
    </div>
</template>