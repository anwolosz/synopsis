import type { SectionScheme } from '@/interfaces/synopsisInterface'

export const evangelists = ['mt', 'mk', 'lk', 'jn'] as const
export type Evangelist = typeof evangelists[number]

export function* leadingCitations(section: SectionScheme, evangelist: Evangelist) {
  for (const cell of section[evangelist]) {
    for (const citation of cell) {
      if (citation.leading) yield citation
    }
  }
}
