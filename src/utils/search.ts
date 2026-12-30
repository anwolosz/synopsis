import type { ContentScheme, SectionScheme, SynopsisScheme } from '@/interfaces/synopsisInterface'
import { evangelists, leadingCitations, type Evangelist } from './evangelists'

export interface SearchOptions {
  // Only an omitted selection follows the preferred translation's language.
  translations?: string[]
  preferredTranslation?: string
  evangelists?: Evangelist[]
  mode?: 'all' | 'any' | 'phrase'
  prefix?: boolean
  accents?: boolean
}

export interface TextRange {
  start: number
  end: number
}

interface Fragment {
  source: ContentScheme
  section: SectionScheme
  offset: number
}

interface Verse {
  id: string
  translation: string
  evangelistName: string
  evangelist: Evangelist
  chapter: number
  number: number
  text: string
  fragments: Fragment[]
}

export interface SearchHit {
  verse: Verse
  target: Fragment
  ranges: TextRange[]
}

export interface SearchResults {
  hits: SearchHit[]
  reference?: boolean
  filtered?: boolean
  suggestion?: string
  missing?: boolean
  pending?: boolean
  failed?: boolean
}

// Only send the text index and offsets across the worker boundary. The reader
// needs the original fragment objects to highlight the right copy of a verse.
export interface SearchDocument {
  id: number
  translation: string
  evangelist: Evangelist
  text: string
}

export interface SearchIndexData {
  documents: SearchDocument[]
  languages: Map<string, string>
}

export interface TextResults {
  hits: { id: number, ranges: TextRange[] }[]
  suggestion?: string
}

const aliases = {
  mt: ['mt', 'mat', 'matt', 'matthew', 'mate'],
  mk: ['mk', 'mrk', 'mark'],
  lk: ['lk', 'luk', 'luke', 'lukacs'],
  jn: ['jn', 'joh', 'john', 'janos']
}

export const lower = (word: string) => word.normalize('NFC').toLowerCase().replace(/ς/g, 'σ')
export const fold = (word: string) => lower(word).normalize('NFD').replace(/\p{M}/gu, '')
export const isQuoted = (query: string) => /^["„“].*["”]$/u.test(query)

function compareVerses(a: Verse, b: Verse) {
  return evangelists.indexOf(a.evangelist) - evangelists.indexOf(b.evangelist) || a.chapter - b.chapter || a.number - b.number
}

function collectVerses(synopsis: SynopsisScheme) {
  const verses = new Map<string, Verse>()
  for (const section of synopsis.parts.flatMap(part => part.sections)) {
    for (const evangelist of evangelists) {
      for (const card of leadingCitations(section, evangelist)) {
        for (const source of card.content) {
          const chapter = Number(source.chapter)
          const number = parseInt(source.verse, 10)
          const id = [evangelist, chapter, number].join('.')
          if (!verses.has(id)) {
            verses.set(id, {
              id, evangelist, chapter, number, translation: synopsis.translation,
              evangelistName: synopsis.evangelists[evangelist], text: '', fragments: []
            })
          }
          verses.get(id)!.fragments.push({ source, section, offset: 0 })
        }
      }
    }
  }
  // A verse split across two sections is still one searchable document.
  for (const verse of verses.values()) {
    verse.fragments.sort((a, b) => a.source.verse.localeCompare(b.source.verse))
    for (const part of verse.fragments) {
      if (verse.text) verse.text += ' '
      part.offset = verse.text.length
      verse.text += part.source.text ?? ''
    }
  }
  return verses
}

function lookupReference(ref: RegExpMatchArray, evangelist: Evangelist, verses: Map<string, Verse>): SearchResults {
  const [, , chapter, number, suffix, endChapter, endNumber, endSuffix] = ref
  const empty = { reference: true, hits: [] }
  const first = verses.get([evangelist, +chapter, Number(number || 1)].join('.'))
  const last = number ? verses.get([evangelist, Number(endChapter || chapter), Number(endNumber || number)].join('.')) : undefined
  if (!first || (number && !last)) return empty
  const begin = first.fragments.find(part => !suffix || part.source.verse.endsWith(suffix))
  const stop = endNumber ? endSuffix : suffix
  const end = last?.fragments.filter(part => !stop || part.source.verse.endsWith(stop)).pop()
  if (!begin || (last && !end)) return empty
  const hits: SearchHit[] = []
  for (const verse of verses.values()) {
    if (verse.evangelist !== evangelist || compareVerses(verse, first) < 0) continue
    if (last ? compareVerses(verse, last) > 0 : verse.chapter !== first.chapter) continue
    const target = verse === first ? begin : verse.fragments[0]
    const until = verse === last && end ? end.offset + (end.source.text?.length ?? 0) : verse.text.length
    if (until <= target.offset) continue
    hits.push({ verse, target, ranges: [{ start: target.offset, end: until }] })
  }
  return { hits, reference: true, missing: !hits.length && !first.text }
}

export function included(translation: string, options: SearchOptions, languages: Map<string, string>) {
  const { translations, preferredTranslation } = options
  if (translations) return translations.includes(translation)
  return !preferredTranslation || languages.get(translation) === languages.get(preferredTranslation)
}

export function createCatalog(synopses: SynopsisScheme[]) {
  const languages = new Map(synopses.map(s => [s.translation, s.language]))
  const versions = synopses.map(synopsis => ({
    translation: synopsis.translation, verses: collectVerses(synopsis)
  }))
  const verses = versions.flatMap(version => [...version.verses.values()])

  function reference(input: string, options: SearchOptions = {}): SearchResults | undefined {
    const ref = fold(input.trim()).match(/^([\p{L}]+)\.?\s*(\d+)(?:\s*[:,]\s*(\d+)([ab]?)(?:\s*[-–—]\s*(?:(\d+)\s*[:,]\s*)?(\d+)([ab]?))?)?$/u)
    if (!ref) return
    // Resolve a localized evangelist name once, even if the scope excludes its language.
    const evangelist = evangelists.find(key => aliases[key].includes(ref[1]) ||
      synopses.some(synopsis => fold(synopsis.evangelists[key]) === ref[1]))
    if (!evangelist) return
    if (options.translations?.length === 0 || (options.evangelists && !options.evangelists.includes(evangelist))) {
      return { hits: [], reference: true, filtered: true }
    }
    const results = versions.filter(v => included(v.translation, options, languages))
      .map(v => lookupReference(ref, evangelist, v.verses))
    const hits = results.flatMap(result => result.hits)
    const preferred = (hit: SearchHit) => Number(hit.verse.translation === options.preferredTranslation)
    hits.sort((a, b) => compareVerses(a.verse, b.verse) || preferred(b) - preferred(a))
    return { hits, reference: true, missing: !hits.length && results.some(result => result.missing) }
  }

  function indexData(): SearchIndexData {
    const documents = verses.map(({ translation, evangelist, text }, id) => ({ id, translation, evangelist, text }))
    return { documents, languages }
  }

  function resolve(result: TextResults): SearchResults {
    const hits = result.hits.map(({ id, ranges }) => {
      const verse = verses[id]
      const target = verse.fragments.find(part => part.offset + (part.source.text?.length ?? 0) > ranges[0].start)!
      return { verse, ranges, target }
    })
    return { hits, suggestion: result.suggestion }
  }

  return { reference, indexData, resolve }
}

export type Highlights = Map<ContentScheme, { ranges: TextRange[], target: boolean }>

export function passageHighlights(results: SearchResults, translation: string, verseId: string): Highlights {
  const highlights: Highlights = new Map()
  const selected = results.hits.find(hit => hit.verse.translation === translation && hit.verse.id === verseId)
  if (!selected) return highlights

  // Ranges in the index refer to a joined verse. A citation renders one fragment at a time.
  for (const hit of results.reference ? results.hits : [selected]) {
    if (hit.verse.translation !== translation) continue
    for (const { source, offset } of hit.verse.fragments) {
      const length = source.text?.length ?? 0
      const ranges = hit.ranges
        .map(({ start, end }) => ({ start: Math.max(0, start - offset), end: Math.min(length, end - offset) }))
        .filter(range => range.end > range.start)
      if (ranges.length) highlights.set(source, { ranges, target: source === selected.target.source })
    }
  }
  return highlights
}
