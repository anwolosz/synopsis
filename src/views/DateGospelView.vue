<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Section from '@/components/Section.vue'
import ReadingDatePicker from '@/components/ReadingDatePicker.vue'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import ErrorMessage from '@/components/ErrorMessage.vue'
import Loader from '@/components/Loader.vue'
import { dateToString, stringToDate } from '@/utils/date'
import { isValidDate } from '@/utils/calendarGospel'

const route = useRoute()
const router = useRouter()
const synopsisStore = useSynopsisStore()
const readingDate = ref('')

watch(() => route.fullPath, (_, __, onCleanup) => {
    if (route.name === 'calendar') {
        const date = route.params.date as string
        readingDate.value = date
        if (isValidDate(date)) synopsisStore.selectedDate = date
        return
    }
    if (route.name !== 'today') return

    // Only the live Today link follows midnight. Explicit calendar dates stay fixed.
    synopsisStore.selectedDate = null
    let timer: number
    function syncToday() {
        const now = new Date()
        readingDate.value = dateToString(now)
        window.clearTimeout(timer)
        const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
        timer = window.setTimeout(syncToday, midnight.getTime() - now.getTime())
    }

    syncToday()
    document.addEventListener('visibilitychange', syncToday)
    window.addEventListener('focus', syncToday)
    onCleanup(() => {
        window.clearTimeout(timer)
        document.removeEventListener('visibilitychange', syncToday)
        window.removeEventListener('focus', syncToday)
    })
}, { immediate: true })

// Changing from a fixed date to Today on the same day needs no second fetch.
watch([readingDate, () => route.params.translation], ([date]) => {
    if (route.name === 'calendar' || route.name === 'today') synopsisStore.getGospel(date)
}, { immediate: true })

function navigateDate(date: string, followToday = false) {
    if (followToday) router.push({ name: 'today' })
    else if (date !== readingDate.value) router.push({ name: 'calendar', params: { date } })
}

function shiftDate(days: number) {
    const date = stringToDate(readingDate.value)
    date.setDate(date.getDate() + days)
    navigateDate(dateToString(date))
}
</script>

<style scoped>
  .white {
    border: 5px solid white;
    box-shadow: 0px 0px 2px lightgray;
  }
  .violet {
    border: 5px solid #6f42c1;
  }
  .rose {
    border: 5px solid #ffbbdd;
  }
  .black {
    border: 5px solid #000;
  }
  .red {
    border: 5px solid #dc3545;
  }
  .green {
    border: 5px solid #198754;
  }
</style>


<template>
    <h1 class="text-center">
        <i class="bi bi-sun" aria-hidden="true"></i>
        <span class="visually-hidden">{{ synopsisStore.currentDictionary.menu.dailyGospel }}</span>
    </h1>
    <div v-if="isValidDate(readingDate)" class="d-flex justify-content-center align-items-center gap-1">
        <button type="button" class="btn" @click="shiftDate(-1)" :disabled="readingDate <= '1901-01-01'"
            :aria-label="synopsisStore.currentDictionary.tooltips.previousDay"
            :title="synopsisStore.currentDictionary.tooltips.previousDay">
            <i class="bi bi-chevron-left" aria-hidden="true"></i>
        </button>
        <ReadingDatePicker :key="route.fullPath" :date="readingDate" @apply="navigateDate" />
        <button type="button" class="btn" @click="shiftDate(1)" :disabled="readingDate >= '2100-12-31'"
            :aria-label="synopsisStore.currentDictionary.tooltips.nextDay"
            :title="synopsisStore.currentDictionary.tooltips.nextDay">
            <i class="bi bi-chevron-right" aria-hidden="true"></i>
        </button>
    </div>
    <div v-if="synopsisStore.color && synopsisStore.error === null" class="d-flex justify-content-center"
        :title="synopsisStore.currentDictionary.tooltips.liturgicalColor">
        <hr class="w-25 rounded-pill opacity-100" :class="synopsisStore.color">
    </div>
    <Loader />
    <ErrorMessage v-if="synopsisStore.error !== null" class="mt-3" />
    <template v-else>
        <Section v-for="id in synopsisStore.dateGospelSections" :id="id" :key="id" />
    </template>
</template>
