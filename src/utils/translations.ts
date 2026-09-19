import type { SynopsisScheme } from '@/interfaces/synopsisInterface'

export const translations = [
  { translation: 'SZIT', language: 'hu', name: 'Szent István Társulati Biblia' },
  { translation: 'KG', language: 'hu', name: 'Károli Gáspár revideált' },
  { translation: 'KNB', language: 'hu', name: 'Káldi-Neovulgáta' },
  { translation: 'RUF', language: 'hu', name: 'Revideált Új Fordítás' },
  { translation: 'ESV', language: 'en', name: 'English Standard Version' },
  { translation: 'EU', language: 'de', name: 'Einheitsübersetzung 2016' },
  { translation: 'BT', language: 'pl', name: 'Biblia Tysiąclecia' },
  { translation: 'BJW', language: 'pl', name: 'Biblia Jakuba Wujka' },
  { translation: 'RSP', language: 'ru', name: 'Синодальный перевод' },
  { translation: 'SBLGNT', language: 'el', name: 'SBL Greek New Testament' },
  { translation: 'NV', language: 'la', name: 'Nova Vulgata' }
]

// Import only asset URLs. The full JSON files stay out of the application bundle.
const translationUrls = import.meta.glob<string>('../assets/translations/*.json', {
  eager: true,
  query: '?url',
  import: 'default'
})
const loadedTranslations = new Map<string, Promise<SynopsisScheme>>()

export function loadTranslation(translation: string): Promise<SynopsisScheme> {
  const key = translation.toLowerCase()
  const url = translationUrls[`../assets/translations/${key}.json`]
  if (!url) return Promise.reject(new Error(`Unknown translation: ${translation}`))

  let pending = loadedTranslations.get(key)
  if (!pending) {
    pending = fetch(url)
      .then(async response => {
        if (!response.ok) throw new Error(`Translation request failed: ${response.status}`)
        const synopsis: SynopsisScheme = await response.json()
        if (synopsis.translation.toLowerCase() !== key || !synopsis.parts?.length) {
          throw new Error(`Invalid translation: ${translation}`)
        }
        return synopsis
      })
      .catch(error => {
        loadedTranslations.delete(key)
        throw error
      })
    loadedTranslations.set(key, pending)
  }
  return pending
}
