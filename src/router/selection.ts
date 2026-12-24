import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'

type CurrentRoute = Pick<RouteLocationNormalizedLoaded, 'name' | 'params' | 'query' | 'hash'>

export function selectionLocation(route: CurrentRoute, language: string, translation: string): RouteLocationRaw {
  const { name, params, query, hash } = route
  const reader = name === 'synopsis' || name === 'section'

  // Only an interface language change leaves a highlighted passage.
  if (name === 'search' || (reader && query.verse && language !== params.language)) {
    return {
      name: 'search',
      params: { language, translation },
      query: { ...query, verse: undefined, page: undefined }
    }
  }

  const next = { ...params }
  if ('language' in params) next.language = language
  if ('translation' in params) next.translation = translation
  return { name: name ?? undefined, params: next, query, hash }
}
