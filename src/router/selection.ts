import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'

type CurrentRoute = Pick<RouteLocationNormalizedLoaded, 'name' | 'params' | 'query' | 'hash'>

export function selectionLocation(route: CurrentRoute, language: string, translation: string): RouteLocationRaw {
  const { name, params, query, hash } = route

  if (name === 'search') {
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
