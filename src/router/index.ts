import { watch } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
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
  scrollBehavior(to, from, savedPosition) {
    if (to.name === 'search') {
      if (savedPosition) {
        const search = useSearchStore()
        if (!savedPosition.top || !search.results.pending) return savedPosition
        // Wait until the previous result list is tall enough to restore its scroll position.
        return new Promise<typeof savedPosition | false>(resolve => {
          watch(() => search.results, () => resolve(router.currentRoute.value === to ? savedPosition : false),
            { once: true, flush: 'post' })
        })
      }
      if (from.name !== 'search' || from.query.q !== to.query.q || (from.query.page && !to.query.page)) return { top: 0 }
      return false
    }
    // SynopsisView centers the selected passage once its highlights are rendered.
    if (to.name === 'synopsis' && to.query.verse) return false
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
