<script setup lang="ts">
import { ref } from 'vue'
import Collapse from 'bootstrap/js/dist/collapse'
import { useSynopsisStore } from '@/stores/SynopsisStore'
import HeaderSearch from './HeaderSearch.vue'

const store = useSynopsisStore()
const toggle = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const links = [
  { name: 'synopsis', label: 'synopsis' },
  { name: 'index', label: 'index' },
  { name: 'about', label: 'about' },
  { name: 'sources', label: 'sources' },
  { name: 'contact', label: 'contact' },
  { name: 'today', label: 'dailyGospel' }
] as const

function closeMenu() {
  const panel = menu.value
  if (!panel || toggle.value?.getAttribute('aria-expanded') !== 'true') return

  // Bootstrap ignores hide() while the menu is still opening.
  if (panel.classList.contains('collapsing')) {
    panel.addEventListener('shown.bs.collapse', closeMenu, { once: true })
    return
  }
  Collapse.getInstance(panel)?.hide()
}

function selectPage(name: string) {
  closeMenu()
  if (name === 'synopsis') window.scrollTo({ top: 0 })
}
</script>

<template>
  <nav class="navbar navbar-expand-lg bg-body-tertiary sticky-top shadow-sm p-1">
    <div class="container-fluid">
      <RouterLink class="navbar-brand" :to="{ name: 'synopsis' }" @click.left.exact="selectPage('synopsis')">
        <img src="/favicon.svg" alt="Szinopszis" width="33" height="33" class="d-block">
      </RouterLink>

      <HeaderSearch class="col ms-auto me-2 order-lg-1" @focusin="closeMenu" @submit="closeMenu" />
      <button ref="toggle" class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav"
        aria-controls="navbarNav" aria-expanded="false" aria-label="Toggle navigation">
        <span class="navbar-toggler-icon"></span>
      </button>

      <div ref="menu" id="navbarNav" class="collapse navbar-collapse">
        <ul class="navbar-nav flex-shrink-0">
          <li v-for="link in links" :key="link.name" class="nav-item">
            <RouterLink class="nav-link" exact-active-class="active" :to="{ name: link.name }"
              @click.left.exact="selectPage(link.name)">
              {{ store.currentDictionary.menu[link.label] }}
            </RouterLink>
          </li>
        </ul>
        <ul class="navbar-nav order-lg-2 flex-shrink-0 mb-2 mb-lg-0">
          <li class="nav-item dropdown">
            <button type="button" class="btn btn-sm btn-light border border-light-subtle dropdown-toggle d-flex align-items-center"
              data-bs-toggle="dropdown" aria-expanded="false">
              <span class="me-2">{{ store.currentLanguage.toUpperCase() }}</span>
              <i class="bi bi-globe2" aria-hidden="true"></i>
            </button>
            <ul class="dropdown-menu dropdown-menu-end">
              <li v-for="language in Object.keys(store.dictionary)" :key="language">
                <button type="button" class="dropdown-item text-body" :class="{ 'bg-dark-subtle': language === store.currentLanguage }"
                  @click="closeMenu(); store.changeLanguage(language)">
                  {{ language.toUpperCase() }}
                </button>
              </li>
            </ul>
          </li>
          <li class="nav-item dropdown">
            <button type="button" class="btn btn-sm btn-light border border-light-subtle dropdown-toggle d-flex align-items-center"
              data-bs-toggle="dropdown" aria-expanded="false" :aria-label="store.currentDictionary.menu.translations">
              <i class="bi bi-book" aria-hidden="true"></i>
            </button>
            <ul class="dropdown-menu dropdown-menu-end">
              <li><h6 class="dropdown-header">{{ store.currentDictionary.menu.translations }}</h6></li>
              <li v-for="version in store.synopses" :key="version.translation">
                <button type="button" class="dropdown-item text-body d-flex justify-content-between"
                  :class="{ 'bg-dark-subtle': version.translation === store.currentTranslation }"
                  @click="closeMenu(); store.changeSelection(version.translation)">
                  <span class="me-3 d-sm-none">{{ version.translation }}</span>
                  <span class="me-3 d-none d-sm-block">{{ version.name }}</span>
                  <span>({{ version.language }})</span>
                </button>
              </li>
            </ul>
          </li>
        </ul>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.dropdown-menu {
  --bs-dropdown-link-active-bg: var(--bs-gray-500);
}

@media (min-width: 992px) {
  #navbarNav { display: contents !important; }
}
</style>
