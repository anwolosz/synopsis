import { createRouter, createWebHistory } from 'vue-router'
import SynopsisView from '@/views/SynopsisView.vue'
import IndexView from '@/views/IndexView.vue'
import DateGospelView from '@/views/DateGospelView.vue'
import SourcesView from '@/views/SourcesView.vue'
import AboutView from '@/views/AboutView.vue'
import ContactView from '@/views/ContactView.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import { useSynopsisStore } from "@/stores/SynopsisStore"
import { options } from '@/utils/options'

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
      if (savedPosition) return savedPosition
      if (from.name !== 'search' || to.query.page !== from.query.page) return { top: 0 }
      return false
    }
    if (to.name === 'synopsis' && to.query.verse && to.hash) {
      const verse = document.querySelector('[data-search-target]')
      if (verse) {
        verse.scrollIntoView({ block: 'center', behavior: 'instant' })
        return false
      }
    }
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

router.beforeEach(async (to, from, next) => {
  
  useSynopsisStore().setupLanguage(to.params.language)
  const translations = []
  for (let i = 0; i< useSynopsisStore().synopses.length; i++)
  {
    translations.push(useSynopsisStore().synopses[i].translation)
  }
  if (to.params.translation && !translations.includes(to.params.translation as string))
  {
    await useSynopsisStore().loadSynopsis((to.params.translation as string).toLowerCase())
  }
  useSynopsisStore().loadSynopses()
  useSynopsisStore().setupTranslation(to.params.translation, options)

  const requiresLanguage = to.matched.some((record) => {
    return record.path.includes(`/:language${languageOptionsRegex}?`);
  });
  const requiresTranslation = to.matched.some((record) => {
    return record.path.includes(`/:translation${translationOptionsRegex}?`);
  });
  const params = { ...to.params }
  if (requiresLanguage)
  {
    params.language = useSynopsisStore().currentLanguage
  }
  if (requiresTranslation)
  {
    params.translation = useSynopsisStore().currentTranslation
  }


  if (params.language !== to.params.language || params.translation !== to.params.translation) {
    next({ ...to, params: params });
  } else {
    next();
  }

})
export default router
