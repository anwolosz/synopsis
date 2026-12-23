/* eslint-env node, es2020 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { createCatalog, passageHighlights } from '../src/utils/search.ts'
import { createTextSearch } from '../src/utils/textSearch.ts'
import { selectionLocation } from '../src/router/selection.ts'
import { options } from '../src/utils/options.ts'

const translations = new URL('../src/assets/translations/', import.meta.url)
const load = name => JSON.parse(readFileSync(new URL(name, translations), 'utf8'))
function createSearch(versions) {
  const catalog = createCatalog(versions)
  const text = createTextSearch(catalog.indexData())
  return (q, filters) => catalog.reference(q, filters) ?? catalog.resolve(text(q, filters))
}
const codes = Object.values(options).flat()
const all = createSearch(codes.map(code => load(code.toLowerCase() + '.json')))
const search = (q, options) => all(q, { translations: ['SZIT'], ...options })
const ids = result => result.hits.map(hit => hit.verse.id).sort()

test('references accept local names, abbreviations, separators, chapters and cross-chapter ranges', () => {
  for (const q of ['Jn 3,16', 'János 3:16', 'John 3:16', 'JN3,16', 'janos 3:16']) {
    const result = search(q)
    assert.equal(result.reference, true)
    assert.deepEqual(ids(result), ['jn.3.16'])
    assert.equal(result.hits[0].target.section.id, '27')
  }
  assert.equal(search('Jn 3').hits.length, 36)
  assert.equal(search('Mt 5,3–12').hits.length, 10)
  assert.deepEqual(ids(search('mt5,3-12')), ids(search('Mt 5,3–12')))
  assert.deepEqual(ids(search('Jn 3:36-4:2')), ['jn.3.36', 'jn.4.1', 'jn.4.2'])
  assert.equal(search('János').reference, undefined)
})

test('an invalid range or address cannot turn into a spelling suggestion', () => {
  for (const q of ['Jn 3:99', 'Jn 3,16-9', 'Mt 5:3-55', 'Jn 3,16a']) {
    const result = search(q)
    assert.equal(result.reference, true)
    assert.equal(result.hits.length, 0)
    assert.equal(result.suggestion, undefined)
  }
  assert.equal(search('Mk 9:44').missing, true)
})

test('one result per verse and the correct section for a matching fragment', () => {
  const beatitude = search('Mt 5,3').hits
  assert.equal(beatitude.length, 1)
  assert.equal(beatitude[0].target.section.id, '51')
  assert.equal(search('Mk 1,14a').hits[0].target.section.id, '30')
  assert.equal(search('Mk 1,14b').hits[0].target.section.id, '32')
  const joined = search('"Galileába ment s ott hirdette"').hits
  assert.deepEqual(joined.map(h => h.verse.id), ['mk.1.14'])
  assert.equal(joined[0].verse.fragments.length, 2)
  const second = search('"ott hirdette"').hits.find(hit => hit.verse.id === 'mk.1.14')
  assert.equal(second.target.section.id, '32')
})

test('typeahead searches word beginnings before trying spelling corrections', () => {
  for (const [q, count] of [['N', 2070], ['Ná', 61], ['Náz', 22], ['Názá', 22], ['Názár', 22], ['Názáre', 22], ['Názáret', 22]]) {
    const result = search(q)
    assert.equal(result.hits.length, count, q)
    assert.equal(result.suggestion, undefined, q)
    for (const { verse, ranges } of result.hits) {
      assert.ok(ranges.length > 0)
      for (const { start, end } of ranges) {
        assert.ok(verse.text.slice(start, end).toLowerCase().startsWith(q.toLowerCase()), q)
      }
    }
  }
  assert.deepEqual(ids(search('Nazar')), ids(search('Názár')))
  assert.equal(search('Jézus Názár').suggestion, undefined)
  assert.ok(search('Jézus Názár').hits.length > 0)
  assert.equal(search('Názár', { prefix: false }).hits.length, 0)
  assert.equal(search('"Názár"').hits.length, 0)
})

test('verses with a whole word rank before verses with only a prefix match', () => {
  for (const q of ['Názáret', 'Jézus', 'kert', 'kért']) {
    const whole = search(q, { prefix: false })
    const result = search(q)
    assert.ok(result.hits.length > whole.hits.length)
    assert.deepEqual(ids({ hits: result.hits.slice(0, whole.hits.length) }), ids(whole))
  }
})

test('exact, missing-accent and spelling matches use the original printed text', () => {
  const literal = search('Nikodémus')
  assert.equal(literal.hits.length, 5)
  assert.deepEqual(ids(search('NIKODEMUS')), ids(literal))
  assert.deepEqual(ids(search('Nikode\u0301mus')), ids(literal))
  assert.equal(search('Nikodemus', { accents: false }).hits.length, 0)
  assert.deepEqual(ids(search('kert', { prefix: false })), ['jn.18.1', 'jn.19.41'])
  assert.deepEqual(ids(search('kért', { prefix: false })), ['lk.1.63'])
  const typo = search('Nikodémuss')
  assert.equal(typo.suggestion, 'Nikodémus')
  assert.deepEqual(ids(typo), ids(literal))
  for (const { ranges, verse } of typo.hits) {
    assert.equal(verse.text.slice(ranges[0].start, ranges[0].end), 'Nikodémus')
  }
  assert.equal(search('Jézsu').suggestion, 'Jézus')
  assert.equal(search('xyz').suggestion, undefined)
})

test('all, any, exact phrase, whole words, prefixes and Gospel filters', () => {
  assert.ok(ids(search('világot szerette')).includes('jn.3.16'))
  assert.deepEqual(ids(search('"úgy szerette"')), ['jn.3.16'])
  assert.deepEqual(ids(search('„úgy szerette”')), ['jn.3.16'])
  assert.deepEqual(ids(search('szerette úgy', { mode: 'phrase' })), [])
  assert.deepEqual(ids(search('"Nikodémuss"')), [])
  assert.deepEqual(ids(search('Nikodémus kert', { mode: 'all' })), [])
  assert.equal(search('Nikodémus kert', { mode: 'any', prefix: false }).hits.length, 7)
  assert.equal(search('Jézus', { prefix: false }).hits.length, 493)
  assert.equal(search('Jézus').hits.length, 586)
  assert.equal(search('Jézus', { gospels: ['jn'], prefix: false }).hits.length, 215)
  assert.equal(search(' [] .*  ').hits.length, 0)
})

test('all translations share reference searches, with one result per verse and version', () => {
  for (const q of ['Jn 3,16', 'János 3,16', 'Johannes 3:16', 'Иоанн 3:16']) {
    const result = all(q)
    assert.equal(result.reference, true)
    assert.deepEqual(result.hits.map(hit => hit.verse.translation), codes)
    assert.ok(result.hits.every(hit => hit.verse.id === 'jn.3.16'))
  }
  const pair = all('Johannes 3:16-17', { translations: ['SZIT', 'ESV'] })
  assert.deepEqual(pair.hits.map(hit => [hit.verse.bookName, hit.verse.number]), [
    ['János', 16], ['John', 16], ['János', 17], ['John', 17]
  ])
})

test('text search spans translations and applies the same scope to prefixes and suggestions', () => {
  const result = all('Názár')
  assert.equal(result.suggestion, undefined)
  assert.deepEqual(result.hits.slice(0, 3).map(hit => hit.verse.translation), ['SZIT', 'KG', 'KNB'])
  assert.ok(result.hits.every(hit => hit.ranges.every(({ start, end }) =>
    /^n[aá]z[aá]r/i.test(hit.verse.text.slice(start, end)))))
  const pair = all('Názár', { translations: ['SZIT', 'RUF'] })
  assert.equal(pair.hits.length, 44)
  assert.deepEqual([...new Set(pair.hits.map(hit => hit.verse.translation))], ['SZIT', 'RUF'])
  const filtered = all('Názár', { gospels: ['jn'], translations: ['RUF'] })
  assert.ok(filtered.hits.length)
  assert.ok(filtered.hits.every(hit => hit.verse.translation === 'RUF' && hit.verse.book === 'jn'))
  const english = all('Nazareth')
  assert.equal(english.suggestion, undefined)
  assert.ok(english.hits.some(hit => hit.verse.translation === 'ESV'))
  assert.ok(!english.hits.some(hit => hit.verse.translation === 'SZIT'))
  assert.equal(search('Nazareth').suggestion, 'Názáret')
  assert.equal(all('Jézsu').suggestion, 'Jézus')
  assert.equal(all('Jézus').suggestion, undefined)
})

test('default search uses the selected translation language for both references and text', () => {
  const versions = result => [...new Set(result.hits.map(hit => hit.verse.translation))]
  const hu = { preferredTranslation: 'RUF' }
  assert.deepEqual(versions(all('Jn 3,16', hu)), ['RUF', 'SZIT', 'KG', 'KNB'])
  const prefix = all('Názár', hu)
  assert.equal(prefix.hits.length, 88)
  assert.deepEqual(versions(prefix), ['RUF', 'SZIT', 'KG', 'KNB'])
  assert.deepEqual(versions(all('Jézsu', hu)).sort(), ['KG', 'KNB', 'RUF', 'SZIT'])
  const pl = { preferredTranslation: 'BJW' }
  assert.deepEqual(versions(all('Jn 3,16', pl)), ['BJW', 'BT'])
  assert.deepEqual(versions(all('Jezus', pl)), ['BJW', 'BT'])
  for (const code of ['ESV', 'EU', 'RSP', 'SBLGNT', 'NV']) {
    assert.deepEqual(versions(all('Jn 3,16', { preferredTranslation: code })), [code])
  }
  assert.equal(all('Jn 3,16', { ...pl, translations: codes }).hits.length, codes.length)
  assert.deepEqual(versions(all('Jn 3,16', { ...pl, translations: ['ESV', 'BT'] })), ['ESV', 'BT'])
})

test('translation and evangelist checkboxes combine across text, spelling and verse references', () => {
  const filters = { translations: ['SZIT', 'RUF'], gospels: ['mt', 'jn'] }
  const matches = all('Jézus', filters).hits
  assert.deepEqual(new Set(matches.map(hit => hit.verse.book)), new Set(['mt', 'jn']))
  assert.deepEqual(new Set(matches.map(hit => hit.verse.translation)), new Set(['SZIT', 'RUF']))
  const suggested = all('Jézsu', filters)
  assert.equal(suggested.suggestion, 'Jézus')
  assert.deepEqual(ids(suggested), ids({ hits: matches }))
  assert.equal(all('Jn 3,16', filters).hits.length, 2)
  assert.equal(all('Lk 1,1', filters).hits.length, 0)
  assert.equal(all('Lk 1,1', filters).filtered, true)
  for (const q of ['Jézus', 'Jézsu', 'Jn 3,16']) {
    assert.equal(all(q, { translations: [], preferredTranslation: 'SZIT' }).hits.length, 0)
    assert.equal(all(q, { gospels: [] }).hits.length, 0)
  }
})

test('translation priority reorders matches without changing the scope or overriding match quality', () => {
  const preferred = { preferredTranslation: 'RUF', translations: codes }
  const ranked = all('Názár', preferred)
  const keys = result => result.hits.map(({ verse }) => verse.translation + ':' + verse.id)
  assert.deepEqual(keys(ranked).sort(), keys(all('Názár')).sort())
  const ruf = all('Názár', { translations: ['RUF'] })
  assert.deepEqual(keys(ranked).slice(0, ruf.hits.length), keys(ruf))

  const restricted = { translations: ['SZIT', 'KG'] }
  assert.deepEqual(keys(all('Názár', { ...preferred, ...restricted })), keys(all('Názár', restricted)))

  const matches = all('Názáret', preferred).hits
  const whole = all('Názáret', { prefix: false, accents: false }).hits
  assert.ok(whole.some(hit => hit.verse.translation !== 'RUF'))
  assert.ok(matches.slice(0, whole.length).every(({ verse, ranges }) =>
    ranges.some(({ start, end }) => verse.text.slice(start, end).toLowerCase() === 'názáret')))
  assert.equal(matches[whole.length].verse.translation, 'RUF')
})

test('passages keep verse order with the current translation first for each verse', () => {
  const result = all('Jn 3,16-17', { preferredTranslation: 'ESV', translations: ['SZIT', 'ESV'] })
  assert.deepEqual(result.hits.map(({ verse }) => [verse.number, verse.translation]), [
    [16, 'ESV'], [16, 'SZIT'], [17, 'ESV'], [17, 'SZIT']
  ])
})

test('every translation resolves its own book names and verse text', () => {
  for (const file of readdirSync(translations).filter(name => name.endsWith('.json'))) {
    const translation = load(file)
    const lookup = q => all(q, { translations: [translation.translation] })
    const result = lookup(translation.evangelists.jn + ' 3,16')
    assert.deepEqual(ids(result), ['jn.3.16'], file)
    const phrase = result.hits[0].verse.text.slice(0, 40).split(' ').slice(0, -1).join(' ')
    assert.ok(ids(lookup('"' + phrase + '"')).includes('jn.3.16'), file)
    const combined = all('"' + phrase + '"')
    assert.ok(combined.hits.some(hit => hit.verse.id === 'jn.3.16' && hit.verse.translation === translation.translation), file)
  }
})

test('switching translations keeps a reader on the same passage and preserves explicit filters', () => {
  const query = { q: 'Názáret', verse: 'mt.2.23', translations: 'SZIT,RUF', gospel: 'mt' }
  const params = { language: 'hu', translation: 'SZIT' }
  const reader = { name: 'synopsis', params, query, hash: '#11' }
  const section = { name: 'section', params: { ...params, id: '11' }, query, hash: '' }
  for (const route of [reader, section]) {
    assert.deepEqual(selectionLocation(route, 'hu', 'RUF'), {
      ...route, params: { ...route.params, translation: 'RUF' }
    })
  }
  const changed = selectionLocation(reader, 'en', 'SZIT')
  assert.equal(changed.name, 'search')
  assert.equal(changed.query.verse, undefined)
  assert.equal(changed.query.q, query.q)
})

test('changing translation on a results page resets pagination and keeps the chosen scope', () => {
  const params = { language: 'hu', translation: 'SZIT' }
  for (const translations of [undefined, 'SZIT,RUF', 'all', 'none']) {
    const query = { q: 'Jn 3', page: '3', translations, gospel: 'jn' }
    const next = selectionLocation({ name: 'search', params, query, hash: '' }, 'hu', 'ESV')
    assert.equal(next.name, 'search')
    assert.equal(next.params.translation, 'ESV')
    assert.equal(next.query.page, undefined)
    assert.equal(next.query.translations, translations)
    assert.equal(next.query.gospel, 'jn')
    assert.equal(next.query.q, query.q)
  }
})

test('highlights use the matching fragments and never leak into another translation', () => {
  const joined = search('"Galileába ment s ott hirdette"')
  const highlights = passageHighlights(joined, 'SZIT', 'mk.1.14')
  assert.deepEqual([...highlights.values()].map(item => item.target), [true, false])
  const text = [...highlights].map(([source, { ranges: [range] }]) => source.text.slice(range.start, range.end))
  assert.equal(text.join(' '), 'Galileába ment, s ott hirdette')
  assert.equal(passageHighlights(joined, 'ESV', 'mk.1.14').size, 0)
  const range = all('mt5,3-12', { preferredTranslation: 'SZIT' })
  assert.equal(range.hits.length, 40)
  assert.equal(passageHighlights(range, 'RUF', 'mt.5.4').size, 10)
})
