<script setup lang="ts">
import { computed } from 'vue'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import Citation from '@/components/Citation.vue'

const store = useSynopsisStore()
const roles = ['body', 'primary', 'secondary'] as const
type Role = typeof roles[number]

defineProps<{
  types: Record<Role, { title: string, description: string }>
}>()

// Excerpts from the first row of section 313 in the active translation.
const excerpts = {
  body: ['lk', 26, 27],
  primary: ['mk', 43, 45],
  secondary: ['jn', 5]
} as const

const example = computed(() => {
  const section = store.locateSection('313')
  if (!section) return

  const passages = []
  for (const role of roles) {
    const [evangelist, first, last = first] = excerpts[role]
    const citation = section[evangelist][0]
    if (!citation) return
    const content = citation.content.filter(({ verse }) => Number(verse) >= first && Number(verse) <= last)
    if (!content.length) return
    passages.push({ role, evangelist, citation: { ...citation, content } })
  }
  return { section, passages }
})
</script>

<template>
  <div class="row row-cols-1 row-cols-md-3 gx-3">
    <div v-for="role in roles" :key="role">
      <h3 :id="role" class="type-title mb-1">{{ types[role].title }}</h3>
      <p>{{ types[role].description }}</p>
    </div>
  </div>

  <section v-if="example" class="mb-3">
    <h3 class="example-title d-flex align-items-center gap-2 gap-md-3 text-center">
      <RouterLink
        :to="{
          name: 'section',
          params: { language: store.currentLanguage, translation: store.currentTranslation, id: example.section.id }
        }"
        class="link-dark link-offset-2 link-underline-opacity-0 link-underline-opacity-100-hover">
        {{ example.section.id }}. {{ example.section.section_title }}
        <i class="bi bi-arrow-up-right-square ms-1 small opacity-75" aria-hidden="true"></i>
      </RouterLink>
    </h3>
    <div class="row row-cols-1 row-cols-md-3 gx-3">
      <div v-for="{ role, evangelist, citation } in example.passages" :key="role" class="d-grid" role="group" :aria-labelledby="role">
        <span class="small fw-semibold mb-1 d-md-none" aria-hidden="true">{{ types[role].title }}</span>
        <Citation :section-id="example.section.id" :evangelist="evangelist" :citation="citation" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.type-title {
  font-size: clamp(1.125rem, 2vw, 1.25rem);
}

.example-title {
  margin-bottom: .875rem;
  font-size: 1.0625rem;
  font-weight: 550;
  line-height: 1.35;
  text-wrap: balance;
}

.example-title::before,
.example-title::after {
  content: "";
  flex: 1;
  min-width: 7%;
  height: 1px;
  background: #98a6b5;
}
</style>
