import MiniSearch from 'minisearch'
import {
  fold, included, isQuoted, lower,
  type SearchDocument, type SearchIndexData, type SearchOptions, type TextRange, type TextResults
} from './search'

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

type Hits = TextResults['hits']
type Index = ReturnType<typeof createIndex>

function collectMatches(candidates: SearchDocument[], words: string[], options: SearchOptions, normalize: typeof fold) {
  const terms = words.map(normalize)
  const whole: Hits = []
  const prefixes: Hits = []
  for (const verse of candidates) {
    const match = matches(verse, terms, options, normalize)
    if (!match) continue
    const list = match.exact ? whole : prefixes
    list.push({ id: verse.id, ranges: match.ranges })
  }
  return { whole, prefixes }
}

// Preserve MiniSearch relevance within a translation and alternate the other translations.
function interleave(bucket: Map<string, Hits>, preferred?: string) {
  const hits = preferred ? bucket.get(preferred) ?? [] : []
  if (preferred) bucket.delete(preferred)
  const lists = [...bucket.values()]
  for (let i = 0; lists.some(list => i < list.length); i++) {
    for (const list of lists) if (list[i]) hits.push(list[i])
  }
  return hits
}

function rankedMatches(terms: string[], options: SearchOptions, selected: Map<string, Index>, documents: SearchDocument[]) {
  const whole = new Map<string, Hits>()
  const prefixes = new Map<string, Hits>()
  const foldedWhole = new Map<string, Hits>()
  const foldedPrefixes = new Map<string, Hits>()

  for (const [translation, { index }] of selected) {
    const candidates = index.search(terms.join(' '), {
      combineWith: options.mode === 'any' ? 'OR' : 'AND',
      prefix: options.prefix
    }).map(({ id }) => documents[id]).filter(verse => !options.evangelists || options.evangelists.includes(verse.evangelist))

    const exact = collectMatches(candidates, terms, options, lower)
    if (exact.whole.length || exact.prefixes.length) {
      whole.set(translation, exact.whole)
      prefixes.set(translation, exact.prefixes)
    } else if (options.accents !== false) {
      const fallback = collectMatches(candidates, terms, options, fold)
      foldedWhole.set(translation, fallback.whole)
      foldedPrefixes.set(translation, fallback.prefixes)
    }
  }

  return [whole, prefixes, foldedWhole, foldedPrefixes].flatMap(bucket => interleave(bucket, options.preferredTranslation))
}

function suggest(word: string, indexes: Index[]) {
  const key = fold(word)
  if (key.length < 5 || key.length > 40 || /\d/u.test(key)) return word
  // Never let one translation "correct" a valid prefix in another.
  if (indexes.some(({ index }) => index.search(key, { prefix: true }).length)) return word
  for (const { correct } of indexes) {
    const suggestion = correct(key)
    if (suggestion) return suggestion
  }
  return word
}

export function createTextSearch({ documents, languages }: SearchIndexData) {
  const groups = new Map<string, SearchDocument[]>()
  for (const doc of documents) {
    if (!groups.has(doc.translation)) groups.set(doc.translation, [])
    groups.get(doc.translation)!.push(doc)
  }
  const indexes = new Map<string, Index>()

  return (input: string, options: SearchOptions = {}): TextResults => {
    const query = input.trim()
    const terms = tokenize(query)
    if (!terms.length || options.evangelists?.length === 0) return { hits: [] }

    const selected = new Map<string, Index>()
    for (const [code, group] of groups) {
      if (!included(code, options, languages)) continue
      if (!indexes.has(code)) indexes.set(code, createIndex(group))
      selected.set(code, indexes.get(code)!)
    }

    const strict = options.mode === 'phrase' || isQuoted(query)
    const filters: SearchOptions = strict
      ? { ...options, mode: 'phrase', prefix: false, accents: false }
      : { ...options, prefix: options.prefix !== false }

    const hits = rankedMatches(terms, filters, selected, documents)
    if (hits.length || strict) return { hits }

    const vocabulary = [...selected.values()]
    const suggested = terms.map(word => suggest(word, vocabulary))
    if (terms.every((term, i) => term === suggested[i])) return { hits }
    const corrected = rankedMatches(suggested, filters, selected, documents)
    return corrected.length ? { hits: corrected, suggestion: suggested.join(' ') } : { hits }
  }
}
