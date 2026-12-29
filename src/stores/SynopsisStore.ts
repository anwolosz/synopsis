import { defineStore } from 'pinia'
import type { CitationScheme, PartScheme, SectionScheme, SynopsisScheme } from '@/interfaces/synopsisInterface'
import type { DictionaryScheme } from '@/interfaces/dictionaryInterface'
import router from '../router';
import { selectionLocation } from '@/router/selection'
import type { RouteLocationNamedRaw } from 'vue-router';

import { fetchGospel, isValidDate} from '@/utils/calendarGospel';
import { dateToString } from '@/utils/date';


import synopsisSZIT from '@/assets/translations/szit.json'
import synopsisESV from '@/assets/translations/esv.json'
import dictionaryEn from '@/assets/languages/en.json'
import dictionaryHu from '@/assets/languages/hu.json'
import type { QuoteScheme } from '@/interfaces/dailyGospelInterface';
import { ErrorCode } from '@/enums/ErrorCode';
import { options, translationCodes } from '@/utils/options'

export const useSynopsisStore = defineStore('synopsis', {
    state: () => {
        return {
            currentDictionary: dictionaryHu,
            currentLanguage: "hu",
            currentTranslation: "",
            currentSynopsis: synopsisSZIT as SynopsisScheme,
            dictionary: {
               hu: dictionaryHu as DictionaryScheme,
               en: dictionaryEn as DictionaryScheme
            },
            synopses: [
                synopsisSZIT as SynopsisScheme,
                synopsisESV as SynopsisScheme,
            ],
            translationLoad: null as Promise<SynopsisScheme[]> | null,
            isChangingSelection: false,
            isLoading: false,
            date: dateToString(new Date()),
            gospelRequestId: 0,
            color: null as null | string,
            dateGospel: null as null | QuoteScheme,
            dateGospelSections: [] as Array<string>,
            error: null as null | ErrorCode,
        }
    },
    getters: {
        readingParams: state => ({ language: state.currentLanguage, translation: state.currentTranslation }),
        // All cards share the same base URL, even when the current hash changes.
        synopsisHref(): string {
            return router.resolve({ name: 'synopsis', params: this.readingParams }).href
        }
    },
    actions: {
        changeLanguage(language: string) {
            if (language !== this.currentLanguage) return this.changeSelection(options[language][0], language)
        },
        async changeSelection(translation: string, language?: string) {
            language ??= this.currentLanguage
            const route = router.currentRoute.value
            if (translation === this.currentTranslation && language === this.currentLanguage) return

            // Pages such as About have no translation parameter for the guard to read.
            if (!route.params.translation) await this.setupTranslation(translation)
            const destination = selectionLocation(route, language, translation)
            if (route.name !== 'synopsis') return router.push(destination)

            this.isChangingSelection = true
            try {
                // Let the browser paint the loader before rendering a cached translation.
                await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)))
                return await router.push(destination)
            } finally {
                this.isChangingSelection = false
            }
        },
        locateSection(id: string): SectionScheme | undefined {
            for (let i = 0; i < this.currentSynopsis.parts.length; i++) {
                const part = this.currentSynopsis.parts[i]
                for (let j = 0; j < part.sections.length; j++) {
                    const section = part.sections[j]
                    if (section.id === id) {
                        return section
                    }
                }
            }
        },
        formatVerse(evangelist: string, chapter: string, verse: string, boundary: 'start' | 'end' = 'start'): string {
            let lastFragment: string | undefined
            for (let i = 0; i < this.currentSynopsis.parts.length; i++) {
                const part : PartScheme = this.currentSynopsis.parts[i]
                for (let j = 0; j < part.sections.length; j++) {
                    const section = part.sections[j][evangelist as keyof SectionScheme] as CitationScheme[]
                    for (let k = 0; k < section.length; k++)
                    {
                        if (section[k]?.leading)
                        {
                            const content = section[k].content;
                            for (let l = 0; l < content.length; l++)
                            {
                                if (
                                    content[l].chapter == chapter  
                                    && (content[l].verse == verse
                                    || content[l].verse == verse + 'a'
                                    || content[l].verse == verse + 'b')
                                ) {
                                    if (boundary === 'start' || content[l].verse === verse) {
                                        return content[l].verse
                                    }
                                    lastFragment = content[l].verse
                                }
                            }
                        }
                    }
                }
            }
            if (lastFragment) return lastFragment
            const match = verse.match(/^\d+/); 
            return match ? match[0] : verse
        },
        setupLanguage(language: string | string[]) {
            if (typeof language !== 'string' || !(language in this.dictionary)) return
            this.currentDictionary = this.dictionary[language as keyof typeof this.dictionary]
            this.currentLanguage = language
        },
        async setupTranslation(code: string) {
            if (code === this.currentTranslation) return
            this.currentSynopsis = await this.loadSynopsis(code)
            this.currentTranslation = this.currentSynopsis.translation
        },
        getCitation(firstChapter: string, firstVerse: string, lastChapter: string, lastVerse: string) {
            const citation = firstChapter + "," + firstVerse
            if (lastChapter !== firstChapter) {
                return citation + "-" + lastChapter + "," + lastVerse
            }
            if (lastChapter === firstChapter && lastVerse !== firstVerse) {
                return citation + "-" + lastVerse
            }
            return citation
        },
        navigateFromSection(id: string, destination: RouteLocationNamedRaw) {
            const route = router.currentRoute.value
            // Record the source for Back without navigating and scrolling there first.
            const source = route.path + '#' + id
            if (source !== route.fullPath) router.options.history.push(source)
            // After manual scrolling the address bar can already point at the destination.
            return router.push({ ...destination, params: { ...route.params, ...destination.params }, force: true })
        },
        delayedRender(index: number, preRender: () => void) {
            preRender()
            if (index < this.currentSynopsis.parts.length) {
              setTimeout(() => {
                this.delayedRender(index + 1, preRender);
              }, 0);
            }
        },
        async getGospel(date: string) : Promise<void> {
            const requestId = ++this.gospelRequestId
            this.dateGospel = null
            this.dateGospelSections = []
            this.color = null
            this.error = null
            this.isLoading = false

            if (!isValidDate(date))
            {
                this.error = ErrorCode.DATE
                return
            }
            // TODO: reduce try block length            
            try{
                if ((router.currentRoute.value.name === "today") || router.currentRoute.value.name === "calendar")
                {
                    this.isLoading = true
                }

                const  gospelInfo = await fetchGospel(date);
                if (requestId !== this.gospelRequestId) {
                    return
                }
                const  gospel = gospelInfo.gospel
                const dateGospelSections: string[] = []
                
                for (let i = 0; i<gospel.intervals.length; i++)
                {
                    gospel.intervals[i].start.verse = this.formatVerse(gospel.evangelist, gospel.intervals[i].start.chapter, gospel.intervals[i].start.verse)
                    gospel.intervals[i].end.verse = this.formatVerse(gospel.evangelist, gospel.intervals[i].end.chapter, gospel.intervals[i].end.verse, 'end')
                }
                    // TODO: duplicated functions in isInQuote
                    const parseChapterVerse = (chapter: string, verse: string) => {
                    const chapterNumber = parseInt(chapter, 10);
                    const match = verse.match(/^(\d+)([a-z]?)$/);

                    if (isNaN(chapterNumber) || !match) {
                        return { chapter: Infinity, verse: Infinity, letter: "" };
                    }

                    return {
                        chapter: chapterNumber,
                        verse: parseInt(match[1], 10),
                        letter: match[2] || ""
                    };
                 };

                //TODO: similar function used in isQuoteInGospel
                const compareChapterVerses = (
                    cv1: { chapter: number; verse: number; letter: string },
                    cv2: { chapter: number; verse: number; letter: string }
                ) => {
                    if (cv1.chapter !== cv2.chapter) return cv1.chapter - cv2.chapter;
                    if (cv1.verse !== cv2.verse) return cv1.verse - cv2.verse;
                    return cv1.letter.localeCompare(cv2.letter);
                };
            
                for ( let n = 0 ; n < gospel.intervals.length; n ++)
                {
                    for (let i = 0; i < this.currentSynopsis.parts.length; i++) {
                        const part: PartScheme = this.currentSynopsis.parts[i]
                        for (let j = 0; j < part.sections.length; j++) {
                            const section: SectionScheme = part.sections[j]
                            for (let l = 0; l < section[gospel.evangelist as keyof SectionScheme].length; l++) {
                                const citation = section[gospel.evangelist as keyof SectionScheme][l] as CitationScheme
                                if (citation?.leading) {
                                    for (let m = 0; m < citation.content.length; m++) {
                                        const content = citation.content[m]
                                        
                                        const contentQuote = parseChapterVerse(content.chapter, content.verse);
                                        const gospelStartQuote = parseChapterVerse(gospel.intervals[n].start.chapter, gospel.intervals[n].start.verse);
                                        const gospelEndQuote = parseChapterVerse(gospel.intervals[n].end.chapter, gospel.intervals[n].end.verse);

                                        if (
                                            compareChapterVerses(gospelStartQuote, contentQuote) <= 0 
                                            && 
                                            compareChapterVerses(contentQuote, gospelEndQuote) <= 0  
                                            &&
                                            !dateGospelSections.includes(section.id)
                                        ){
                                            dateGospelSections.push(section.id)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                this.color = gospelInfo.color
                this.date = date
                this.dateGospel = gospel
                this.dateGospelSections = dateGospelSections
            }
            catch (error) {
                if (requestId === this.gospelRequestId) {
                    this.error = ErrorCode.SERVER
                }
            }
            finally {
                if (requestId === this.gospelRequestId) {
                    this.isLoading = false
                }
            }
        },
        //TODO: quote? what is citation, what is quote, what is verse?
        isQuoteInGospel(evangelist: string, chapter: string, verse: string){
            const gospel = this.dateGospel
            if (gospel && gospel.evangelist === evangelist)
            {       
                const parseChapterVerse = (chapter: string, verse: string) => {
                    const chapterNumber = parseInt(chapter, 10);
                    const match = verse.match(/^(\d+)([a-z]?)$/);

                    if (isNaN(chapterNumber) || !match) {
                        return { chapter: Infinity, verse: Infinity, letter: "" };
                    }

                    return {
                        chapter: chapterNumber,
                        verse: parseInt(match[1], 10),
                        letter: match[2] || ""
                    };
                 };
            
                const compareChapterVerses = (
                    cv1: { chapter: number; verse: number; letter: string },
                    cv2: { chapter: number; verse: number; letter: string }
                ) => {
                    if (cv1.chapter !== cv2.chapter) return cv1.chapter - cv2.chapter;
                    if (cv1.verse !== cv2.verse) return cv1.verse - cv2.verse;
                    return cv1.letter.localeCompare(cv2.letter);
                };

                
                const parsedQuote = parseChapterVerse(chapter, verse);
                for (let i = 0; i < gospel.intervals.length; i++)
                    {
                    const parsedStart = parseChapterVerse(gospel.intervals[i].start.chapter, gospel.intervals[i].start.verse);
                    const parsedEnd = parseChapterVerse(gospel.intervals[i].end.chapter, gospel.intervals[i].end.verse);

                    if (compareChapterVerses(parsedQuote, parsedEnd) <= 0 && compareChapterVerses(parsedQuote, parsedStart) >= 0) {
                        return true;
                    }
                }

                return false;
            }
        },
        async loadSynopsis(code: string): Promise<SynopsisScheme> {
            const loaded = this.synopses.find(version => version.translation === code)
            if (loaded) return loaded

            const version = (await import(`../assets/translations/${code.toLowerCase()}.json`)).default
            if (!this.synopses.includes(version)) {
                this.synopses.push(version)
                this.synopses.sort((a, b) => translationCodes.indexOf(a.translation) - translationCodes.indexOf(b.translation))
            }
            return version
        },
        loadSynopses() {
            // The header and search share one ordered load. A failed request can be retried.
            return this.translationLoad ??= Promise.all(translationCodes.map(code => this.loadSynopsis(code)))
                .catch(error => {
                    this.translationLoad = null
                    throw error
                })
        }
    }
})
