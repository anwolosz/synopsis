import { nextTick, watch } from 'vue'
import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router'
import SynopsisView from '@/views/SynopsisView.vue'
import IndexView from '@/views/IndexView.vue'
import DateGospelView from '@/views/DateGospelView.vue'
import SourcesView from '@/views/SourcesView.vue'
import AboutView from '@/views/AboutView.vue'
import ContactView from '@/views/ContactView.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import { useSynopsisStore } from "@/stores/SynopsisStore"
import { useSearchStore } from '@/stores/SearchStore'
import { options, translationCodes } from '@/utils/options'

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
const translationOptionsRegex = `(${translationCodes.join("|")})`;
function defaultLanguage() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (timeZone === "Europe/Budapest") {
    return `/hu/${options.hu[0]}`
  }
  if (timeZone === "Europe/Warsaw Poland") {
    return "/en/BT"
  }
  return `/en/${options.en[0]}`
}

function scrollToPassage(to: RouteLocationNormalized) {
  const verse = to.query.verse ? document.querySelector('[data-search-target]') : null
  const target = verse ?? document.getElementById(to.hash.slice(1))
  if (!target) return

  const align = () => target.scrollIntoView({ block: verse ? 'center' : 'start', behavior: 'instant' })
  align()

  // Nearby sections replace their estimated heights after the jump. Keep the
  // passage aligned until a full frame passes without a change in page height.
  let frame = 0
  new ResizeObserver((_, observer) => {
    if (router.currentRoute.value !== to) return observer.disconnect()
    align()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => observer.disconnect())
    })
  }).observe(document.body)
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
    ...languageDefaultRedirect('search'),
    ...translationDefaultRedirect('search'),
    {
      path: `/:language${languageOptionsRegex}?/:translation${translationOptionsRegex}?/search`,
      name: 'search',
      component: () => import('@/views/SearchView.vue')
    },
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
      component: SynopsisView,
      props: route => ({ sectionId: route.params.id })
    },
    {
      path: '/:param(.*)*',
      name: 'notFound',
      component: NotFoundView
    },
  ],
  async scrollBehavior(to, from, savedPosition) {
    const isSynopsis = to.name === 'synopsis'
    // A different translation or language of the same passage is an in-place update.
    const samePassage = to.hash === from.hash && to.query.verse === from.query.verse && to.query.q === from.query.q
    if (isSynopsis && from.name === to.name && to.path !== from.path && samePassage) return false

    // A direct link or a restored result list may still be waiting for the search worker.
    if ((isSynopsis && to.query.verse) || (to.name === 'search' && savedPosition?.top)) {
      const search = useSearchStore()
      if (search.results.pending) {
        await new Promise<void>(resolve => {
          watch(() => search.results, () => resolve(), { once: true, flush: 'post' })
        })
      }
      // A cached header result can already be ready while Vue is still rendering its highlight.
      await nextTick()
      if (router.currentRoute.value !== to) return false
    }

    if (isSynopsis && (to.hash || to.query.verse)) {
      scrollToPassage(to)
      return false
    }
    if (to.name === 'search') {
      if (savedPosition) return savedPosition
      if (from.name !== 'search' || from.query.q !== to.query.q || (from.query.page && !to.query.page)) return { top: 0 }
      return false
    }
    if (to.hash) {
      document.getElementById(to.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
      return false
    }

    if (to.name !== from.name) return { top: 0 }
  },
})

router.beforeEach(async to => {
  const store = useSynopsisStore()
  const { language, translation } = to.params
  store.setupLanguage(language)
  const code = typeof translation === 'string' && translation
    ? translation
    : store.currentTranslation || options[store.currentLanguage][0]
  if (code !== store.currentTranslation) await store.setupTranslation(code)
  if (!store.translationLoad) void store.loadSynopses().catch(console.error)

  // Fill optional path parameters without dropping search filters or the section hash.
  const path = to.matched[0]?.path ?? ''
  const params = { ...to.params }
  if (path.includes('/:language')) params.language = store.currentLanguage
  if (path.includes('/:translation')) params.translation = store.currentTranslation
  if (to.name && (params.language !== language || params.translation !== translation)) {
    return { name: to.name, params, query: to.query, hash: to.hash }
  }
})

export default router
