import MiniSearch from 'minisearch'
import type { ContentScheme, SectionScheme, SynopsisScheme } from '@/interfaces/synopsisInterface'

export const books = ['mt', 'mk', 'lk', 'jn'] as const
export type Book = typeof books[number]
export interface SearchOptions {
  // Only an omitted selection follows the preferred translation's language.
  translations?: string[]
  preferredTranslation?: string
  gospels?: Book[]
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
  bookName: string
  book: Book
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
interface SearchDocument {
  id: number
  translation: string
  book: Book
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

const lower = (word: string) => word.normalize('NFC').toLowerCase().replace(/ς/g, 'σ')
const fold = (word: string) => lower(word).normalize('NFD').replace(/\p{M}/gu, '')
const words = /[\p{L}\p{M}\p{N}]+/gu
const tokenize = (text: string) => text.match(words) ?? []

// Coordinates belong to the original text. Normalizing a Greek word, for instance,
// can change its length, so offsets into the normalized string cannot be displayed.
function matches(verse: SearchDocument, terms: string[], options: SearchOptions, normalize: typeof fold) {
  const tokens = Array.from(verse.text.matchAll(words))
  const values = tokens.map(token => normalize(token[0]))
  const phrase = options.mode === 'phrase'
  const ranges: TextRange[] = []
  const seen = new Set<string>()
  const whole = new Set<string>()
  for (let i = 0; i < values.length; i++) {
    const start = tokens[i].index!
    if (phrase) {
      if (!terms.every((term, j) => values[i + j] === term)) continue
      i += terms.length - 1
    } else {
      let found = false
      for (const term of terms) {
        if (values[i] === term) whole.add(term)
        else if (!options.prefix || !values[i].startsWith(term)) continue
        seen.add(term)
        found = true
      }
      if (!found) continue
    }
    ranges.push({ start, end: tokens[i].index! + tokens[i][0].length })
  }
  const enough = (matched: Set<string>) => options.mode === 'any' ? matched.size > 0 : terms.every(term => matched.has(term))
  if (!ranges.length || (!phrase && !enough(seen))) return
  return { ranges, exact: phrase || enough(whole) }
}

function compareVerses(a: Verse, b: Verse) {
  return books.indexOf(a.book) - books.indexOf(b.book) || a.chapter - b.chapter || a.number - b.number
}

function collectVerses(synopsis: SynopsisScheme) {
  const verses = new Map<string, Verse>()
  for (const section of synopsis.parts.flatMap(part => part.sections)) {
    for (const book of books) {
      for (const card of section[book]) {
        if (!card?.leading) continue
        for (const source of card.content) {
          const chapter = Number(source.chapter)
          const number = parseInt(source.verse, 10)
          const id = [book, chapter, number].join('.')
          if (!verses.has(id)) {
            verses.set(id, {
              id, book, chapter, number, translation: synopsis.translation,
              bookName: synopsis.evangelists[book], text: '', fragments: []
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

function lookupReference(ref: RegExpMatchArray, book: Book, verses: Map<string, Verse>): SearchResults {
  const [, , chapter, number, suffix, endChapter, endNumber, endSuffix] = ref
  const empty = { reference: true, hits: [] }
  const first = verses.get([book, +chapter, Number(number || 1)].join('.'))
  const last = number ? verses.get([book, Number(endChapter || chapter), Number(endNumber || number)].join('.')) : undefined
  if (!first || (number && !last)) return empty
  const begin = first.fragments.find(part => !suffix || part.source.verse.endsWith(suffix))
  const stop = endNumber ? endSuffix : suffix
  const end = last?.fragments.filter(part => !stop || part.source.verse.endsWith(stop)).pop()
  if (!begin || (last && !end)) return empty
  const hits: SearchHit[] = []
  for (const verse of verses.values()) {
    if (verse.book !== book || compareVerses(verse, first) < 0) continue
    if (last ? compareVerses(verse, last) > 0 : verse.chapter !== first.chapter) continue
    const target = verse === first ? begin : verse.fragments[0]
    const until = verse === last && end ? end.offset + (end.source.text?.length ?? 0) : verse.text.length
    if (until <= target.offset) continue
    hits.push({ verse, target, ranges: [{ start: target.offset, end: until }] })
  }
  return { hits, reference: true, missing: !hits.length && !first.text }
}

function included(translation: string, options: SearchOptions, languages: Map<string, string>) {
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
    // Resolve a localized book name once, even if the scope excludes its language.
    const book = books.find(key => aliases[key].includes(ref[1]) ||
      synopses.some(synopsis => fold(synopsis.evangelists[key]) === ref[1]))
    if (!book) return
    if (options.translations?.length === 0 || (options.gospels && !options.gospels.includes(book))) {
      return { hits: [], reference: true, filtered: true }
    }
    const results = versions.filter(v => included(v.translation, options, languages))
      .map(v => lookupReference(ref, book, v.verses))
    const hits = results.flatMap(result => result.hits)
    const preferred = (hit: SearchHit) => Number(hit.verse.translation === options.preferredTranslation)
    hits.sort((a, b) => compareVerses(a.verse, b.verse) || preferred(b) - preferred(a))
    return { hits, reference: true, missing: !hits.length && results.some(result => result.missing) }
  }

  function indexData(): SearchIndexData {
    const documents = verses.map(({ translation, book, text }, id) => ({ id, translation, book, text }))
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

function createIndex(documents: SearchDocument[]) {
  const spellings = new Map<string, string>()
  const index = new MiniSearch<SearchDocument>({
    fields: ['text'], tokenize,
    processTerm(word, field) {
      const key = fold(word)
      if (field && !spellings.has(key)) spellings.set(key, word)
      return key
    }
  })

  index.addAll(documents)

  function correct(key: string) {
    // MiniSearch counts swapping two neighboring letters as two edits.
    for (let i = 1; i < key.length; i++) {
      const swap = key.slice(0, i - 1) + key[i] + key[i - 1] + key.slice(i + 1)
      if (spellings.has(swap)) return spellings.get(swap)!
    }
    const suggestion = index.autoSuggest(key, { prefix: false, fuzzy: 1 })[0]
    return spellings.get(suggestion?.suggestion)
  }

  return { index, correct }
}

export function createTextSearch({ documents, languages }: SearchIndexData) {
  const groups = new Map<string, SearchDocument[]>()
  for (const doc of documents) {
    if (!groups.has(doc.translation)) groups.set(doc.translation, [])
    groups.get(doc.translation)!.push(doc)
  }
  const indexes = new Map<string, ReturnType<typeof createIndex>>()

  return (input: string, options: SearchOptions = {}): TextResults => {
    const query = input.trim()
    const terms = tokenize(query)
    if (!terms.length || options.gospels?.length === 0) return { hits: [] }
    const selected = [...groups.keys()].filter(key => included(key, options, languages)).map(key => {
      if (!indexes.has(key)) indexes.set(key, createIndex(groups.get(key)!))
      return indexes.get(key)!
    })
    const strict = options.mode === 'phrase' || /^["„“].*["”]$/u.test(query)
    options = strict ? { ...options, mode: 'phrase', prefix: false } : { ...options, prefix: options.prefix !== false }

    function search(inputTerms: string[]) {
      // Separate whole words, prefixes and their accent-insensitive fallbacks.
      const buckets: TextResults['hits'][][] = [[], [], [], []]
      for (const { index } of selected) {
        const candidates = index.search(inputTerms.join(' '), {
          combineWith: options.mode === 'any' ? 'OR' : 'AND',
          prefix: options.prefix
        })
        const select = (normalize: typeof fold, offset: number) => {
          const terms = inputTerms.map(normalize)
          const whole: TextResults['hits'] = []
          const prefixes: TextResults['hits'] = []
          for (const { id } of candidates) {
            const verse = documents[id]
            if (options.gospels && !options.gospels.includes(verse.book)) continue
            const match = matches(verse, terms, options, normalize)
            if (!match) continue
            const hits = match.exact ? whole : prefixes
            hits.push({ id, ranges: match.ranges })
          }
          if (whole.length) buckets[offset].push(whole)
          if (prefixes.length) buckets[offset + 1].push(prefixes)
          return whole.length + prefixes.length
        }
        if (!select(lower, 0) && !strict && options.accents !== false) select(fold, 2)
      }
      const hits: TextResults['hits'] = []
      for (const bucket of buckets) {
        // Lead with the selected version, then interleave the remaining versions.
        // Each list already follows MiniSearch's relevance order.
        const preferred = bucket.findIndex(list => documents[list[0].id].translation === options.preferredTranslation)
        if (preferred >= 0) hits.push(...bucket.splice(preferred, 1)[0])
        for (let i = 0; bucket.some(list => i < list.length); i++) {
          for (const list of bucket) if (list[i]) hits.push(list[i])
        }
      }
      return hits
    }

    const hits = search(terms)
    if (hits.length || strict) return { hits }
    // Never let one translation "correct" a valid prefix in another.
    const suggested = terms.map(word => {
      const key = fold(word)
      if (key.length < 5 || key.length > 40 || /\d/u.test(key)) return word
      if (selected.some(({ index }) => index.search(key, { prefix: true }).length)) return word
      for (const { correct } of selected) {
        const suggestion = correct(key)
        if (suggestion) return suggestion
      }
      return word
    })
    if (terms.every((term, i) => term === suggested[i])) return { hits }
    const corrected = search(suggested)
    return corrected.length ? { hits: corrected, suggestion: suggested.join(' ') } : { hits }
  }
}
