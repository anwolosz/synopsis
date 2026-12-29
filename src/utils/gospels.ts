import type { SectionScheme } from '@/interfaces/synopsisInterface'

export const books = ['mt', 'mk', 'lk', 'jn'] as const
export type Book = typeof books[number]

export function* leadingCitations(section: SectionScheme, book: Book) {
  for (const cell of section[book]) {
    for (const citation of cell) {
      if (citation.leading) yield citation
    }
  }
}
