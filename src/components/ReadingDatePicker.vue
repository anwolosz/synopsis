<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { VueDatePicker, type AriaLabelsConfig, type CalendarMonthYear } from '@vuepic/vue-datepicker'
import '@vuepic/vue-datepicker/dist/main.css'
import { enUS } from 'date-fns/locale/en-US'
import { hu } from 'date-fns/locale/hu'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import { dateToString, stringToDate } from '@/utils/date'

const props = defineProps<{ date: string }>()
const emit = defineEmits<{ apply: [date: string, followToday: boolean] }>()
const store = useSynopsisStore()
const labels = computed(() => store.currentDictionary.calendar)
const hungarian = computed(() => store.currentLanguage === 'hu')
const locale = computed(() => hungarian.value ? hu : enUS)
const date = computed(() => stringToDate(props.date))
const displayDate = computed(() => {
    if (Number.isNaN(date.value.getTime())) return labels.value.chooseDate
    return date.value.toLocaleDateString(locale.value.code, {
        year: 'numeric',
        month: hungarian.value ? '2-digit' : 'short',
        day: hungarian.value ? '2-digit' : 'numeric'
    })
})

const picker = useTemplateRef<InstanceType<typeof VueDatePicker>>('picker')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const open = ref(false)
const mobileScreen = window.matchMedia('(max-width: 575px)')
const mobile = ref(mobileScreen.matches)
const resize = () => { mobile.value = mobileScreen.matches }
mobileScreen.addEventListener('change', resize)
onUnmounted(() => mobileScreen.removeEventListener('change', resize))

watch(() => open.value && mobile.value, (locked, _, onCleanup) => {
    const classes = document.body.classList
    if (!locked || classes.contains('overflow-hidden')) return
    classes.add('overflow-hidden')
    onCleanup(() => classes.remove('overflow-hidden'))
})

const minDate = stringToDate('1901-01-01')
const maxDate = stringToDate('2100-12-31')
const spokenDate = computed(() => new Intl.DateTimeFormat(locale.value.code, { dateStyle: 'full' }))
const ariaLabels = computed<Partial<AriaLabelsConfig>>(() => ({
    menu: labels.value.chooseDate,
    toggleOverlay: labels.value.chooseDate,
    day: ({ value }) => spokenDate.value.format(value),
    prevMonth: labels.value.prevMonth,
    nextMonth: labels.value.nextMonth,
    openMonthsOverlay: labels.value.chooseMonth,
    openYearsOverlay: labels.value.chooseYear,
    monthPicker: () => labels.value.chooseMonth,
    yearPicker: () => labels.value.chooseYear
}))

// The visible month can differ from both the reading and the draft selection.
let visibleMonth: CalendarMonthYear
function onOpen() {
    visibleMonth = { month: date.value.getMonth(), year: date.value.getFullYear() }
    open.value = true
}

let choseToday = false
function previewToday() {
    const now = new Date()
    const month = now.getMonth()
    const year = now.getFullYear()
    picker.value?.switchView('calendar')
    if (visibleMonth.month !== month || visibleMonth.year !== year) {
        picker.value?.setMonthYear({ month, year })
    }
    picker.value?.updateInternalModelValue(now)
    choseToday = true
}

function apply(value: Date) {
    const selected = dateToString(value)
    emit('apply', selected, choseToday && selected === dateToString(new Date()))
}

function close() {
    open.value = false
    choseToday = false
    if (document.activeElement?.closest('#reading-calendar')) {
        trigger.value?.focus({ preventScroll: true })
    }
}
</script>

<template>
    <VueDatePicker ref="picker" class="w-auto" :model-value="date"
        :locale="locale" :week-start="hungarian ? 1 : 0" :year-first="hungarian"
        :day-names="hungarian ? ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'] : undefined"
        :aria-labels="ariaLabels" :formats="{ month: 'LLLL' }"
        :time-config="{ enableTimePicker: false }" :auto-apply="false"
        :min-date="minDate" :max-date="maxDate" :year-range="[1901, 2100]"
        prevent-min-max-navigation arrow-navigation six-weeks
        :config="{ monthChangeOnScroll: false, setDateOnMenuClose: false }"
        :floating="{ placement: 'bottom', offset: 8, arrow: false }"
        menu-id="reading-calendar" teleport :centered="mobile"
        @open="onOpen" @closed="close" @date-click="choseToday = false"
        @update-month-year="visibleMonth = $event"
        @update:model-value="apply">
        <template #trigger>
            <button type="button" ref="trigger" class="btn btn-light border d-flex align-items-center gap-2"
                :class="{ active: open }" :title="labels.chooseDate"
                aria-haspopup="dialog" aria-controls="reading-calendar" :aria-expanded="open">
                <i class="bi bi-calendar3" aria-hidden="true"></i>
                <span class="flex-grow-1">{{ displayDate }}</span>
            </button>
        </template>
        <template #action-row="{ disabled, selectDate, closePicker }">
            <div class="d-flex align-items-center gap-2 w-100">
                <button type="button" class="btn btn-sm btn-outline-secondary me-auto"
                    @click="previewToday">{{ labels.today }}</button>
                <button type="button" class="btn btn-sm btn-light"
                    @click="closePicker">{{ labels.cancel }}</button>
                <button type="button" class="btn btn-sm btn-dark px-3" :disabled="disabled"
                    @click="selectDate">{{ labels.apply }}</button>
            </div>
        </template>
    </VueDatePicker>
    <Teleport to="body">
        <div v-if="open && mobile" class="modal-backdrop show"></div>
    </Teleport>
</template>

<style>
#reading-calendar {
    --dp-primary-color: var(--bs-dark);
}
</style>
