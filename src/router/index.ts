import { createRouter, createWebHistory, isNavigationFailure, NavigationFailureType } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import type { SynopsisScheme } from '@/interfaces/synopsisInterface'
import SynopsisView from '@/views/SynopsisView.vue'
import IndexView from '@/views/IndexView.vue'
import DateGospelView from '@/views/DateGospelView.vue'
import SourcesView from '@/views/SourcesView.vue'
import AboutView from '@/views/AboutView.vue'
import ContactView from '@/views/ContactView.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import Section from '@/components/Section.vue'
import { useSynopsisStore } from "@/stores/SynopsisStore"
import { options } from '@/utils/options'
import { loadTranslation } from '@/utils/translations'

const languageDefaultRedirect = (path : string) =>
  Object.keys(options).map(language => ({
    path: `/${language}/${path}`,
    redirect: `/${language}/${options[language][0]}/${path}`
  }));

const translationDefaultRedirect = (path : string) =>
  Object.entries(options).flatMap(([language, versions]) =>
    versions.map(version => ({
      path: `/${version}/${path}`,
      redirect: `/${language}/${version}/${path}`
    }))
  );

const languageOptionsRegex = `(${Object.keys(options).join("|")})`;
const translationOptionsRegex = `(${Object.values(options).flat().join("|")})`;
export function defaultLanguage() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (timeZone === "Europe/Budapest") {
    return `/hu/${options.hu[0]}`
  }
  if (timeZone === "Europe/Warsaw Poland") {
    return "/en/BT"
  }
  return `/en/${options.en[0]}`
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: defaultLanguage(),
    },
    ...languageDefaultRedirect(''),
    ...translationDefaultRedirect(''),
    {
      path: `/:language${languageOptionsRegex}?/:translation${translationOptionsRegex}?`,
      name: 'synopsis',
      component: SynopsisView
    },
    ...languageDefaultRedirect('index'),
    ...translationDefaultRedirect('index'),
    {
      path: `/:language${languageOptionsRegex}?/about`,
      name: 'about',
      component: AboutView
    },
    {
      path: `/:language${languageOptionsRegex}?/:translation${translationOptionsRegex}?/index`,
      name: 'index',
      component: IndexView
    },
    ...languageDefaultRedirect('calendar/today'),
    ...translationDefaultRedirect('calendar/today'),
    {
      path: `/:language${languageOptionsRegex}?/:translation${translationOptionsRegex}?/calendar/today`,
      name: 'today',
      redirect: (to) => {
        const today = useSynopsisStore().date;
        return {
          name: 'calendar',
          params: {
            language: to.params.language,
            translation: to.params.translation,
            date: today,
          },
        };
      },
    },    
    {
      path: `/:language${languageOptionsRegex}?/:translation${translationOptionsRegex}?/calendar/:date`,
      name: 'calendar',
      component: DateGospelView
    },
    {
      path: `/:language${languageOptionsRegex}?/sources`,
      name: 'sources',
      component: SourcesView
    },
    {
      path: `/:language${languageOptionsRegex}?/contact`,
      name: 'contact',
      component: ContactView
    },
    {
      path: `/:language${languageOptionsRegex}?/:translation${translationOptionsRegex}?/:id([1-9]|[1-9]\\d|[12]\\d{2}|3[0-5]\\d|36[0-7])`,
      name: 'section',
      component: Section,
      props: true
    },
    {
      path: '/:param(.*)*',
      name: 'notFound',
      component: NotFoundView
    },
  ],
  scrollBehavior(to, from) {
    if (to.hash) {
      const el = window.location.href.split("#")[1];
      if (el.length) {
        const element = document.getElementById(el);
        if (element) {
          const elementPosition = element.getBoundingClientRect().top + window.scrollY;

          const offset = 60;
          window.scrollTo({
            top: elementPosition - offset,
            behavior: 'smooth'
          });
          return
        }
      }
    }

    if (to.name !== from.name) {
      setTimeout(() => {
        window.scrollTo(0, 0);
      }, 0);
    }
  },
})

let navigationId = 0
const navigationSynopses = new WeakMap<RouteLocationNormalized, SynopsisScheme>()
router.beforeEach(async (to) => {
  const id = ++navigationId
  const store = useSynopsisStore()
  store.translationError = null
  store.translationLoading = false

  const requiresLanguage = to.matched.some(record =>
    record.path.includes(`/:language${languageOptionsRegex}?`))
  const requiresTranslation = to.matched.some(record =>
    record.path.includes(`/:translation${translationOptionsRegex}?`))
  const language = ((to.params.language as string) || store.currentLanguage).toLowerCase()
  const translation = ((to.params.translation as string) || store.currentTranslation || options[language][0]).toUpperCase()
  const params = { ...to.params }
  if (requiresLanguage) params.language = language
  if (requiresTranslation) params.translation = translation

  if (params.language !== to.params.language || params.translation !== to.params.translation) {
    return { ...to, params }
  }

  store.setupLanguage(language)
  if (!requiresTranslation) return

  try {
    store.translationLoading = store.synopsis?.translation !== translation
    const synopsis = await loadTranslation(translation)
    if (id !== navigationId) return false
    navigationSynopses.set(to, synopsis)
  } catch {
    if (id === navigationId) store.translationError = to.fullPath
    return false
  } finally {
    if (id === navigationId) store.translationLoading = false
  }
})

router.afterEach((to, from, failure) => {
  const store = useSynopsisStore()
  if (isNavigationFailure(failure, NavigationFailureType.duplicated)) {
    // Returning to the current URL also cancels any unfinished translation change.
    ++navigationId
    store.translationLoading = false
    store.translationError = null
    store.setupLanguage(to.params.language)
  }
  const synopsis = navigationSynopses.get(to)
  if (!failure && synopsis) {
    // Commit only after navigation succeeds, so cancelled guards cannot change the text.
    store.synopsis = synopsis
    store.currentTranslation = synopsis.translation
  }
  navigationSynopses.delete(to)
})
export default router
