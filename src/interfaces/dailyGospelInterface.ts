import type { Book } from '@/utils/gospels'

export interface GospelScheme {
    color: string;
    gospel: QuoteScheme;
}

interface VerseScheme {
    chapter: string;
    verse: string;
}

interface QuoteIntervalScheme {
    start: VerseScheme
    end: VerseScheme
}

export interface QuoteScheme {
    evangelist: Book,
    intervals: QuoteIntervalScheme[]
    start: VerseScheme
    end: VerseScheme
}

