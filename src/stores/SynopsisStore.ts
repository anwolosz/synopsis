import { defineStore } from 'pinia'
import type { CitationScheme, PartScheme, SectionScheme, SynopsisScheme } from '@/interfaces/synopsisInterface'
import type { DictionaryScheme } from '@/interfaces/dictionaryInterface'
import router from '../router';
import type { RouteLocationRaw, RouteParamsRaw } from 'vue-router';

import { fetchGospel, isValidDate} from '@/utils/calendarGospel';


import dictionaryEn from '@/assets/languages/en.json'
import dictionaryHu from '@/assets/languages/hu.json'
import type { QuoteScheme } from '@/interfaces/dailyGospelInterface';
import { ErrorCode } from '@/enums/ErrorCode';
import { options } from '@/utils/options';
import { translations } from '@/utils/translations';

export const useSynopsisStore = defineStore('synopsis', {
    state: () => {
        return {
            currentDictionary: dictionaryHu,
            currentLanguage: "hu",
            currentTranslation: "",
            synopsis: null as SynopsisScheme | null,
            translationLoading: false,
            translationError: null as string | null,
            dictionary: {
               hu: dictionaryHu as DictionaryScheme,
               en: dictionaryEn as DictionaryScheme
            },
            translations,
            isLoading: false,
            date: new Date().toISOString().split('T')[0],
            color: null as null | string,
            dateGospel: null as null | QuoteScheme,
            dateGospelSections: [] as Array<string>,
            error: null as null | ErrorCode,
        }
    },
    getters: {
        currentSynopsis(state): SynopsisScheme {
            // Bible routes are only entered once their translation has loaded.
            if (!state.synopsis) throw new Error('No translation has been loaded')
            return state.synopsis
        },
    },
    actions: {
        changeLanguage(language: string) {
            if (options[language]) {
                return this.changeSelection(language, options[language][0])
            }
        },
        changeTranslation(translation: string) {
            return this.changeSelection(this.currentLanguage, translation)
        },
        changeSelection(language: string, translation: string) {
            const route = router.currentRoute.value
            const name = !route.name || route.name === 'notFound' ? 'synopsis' : route.name
            const params: RouteParamsRaw = { ...route.params, language }
            if (name === 'synopsis' || route.params.translation) {
                params.translation = translation
            } else {
                // Remember the selection on informational pages without downloading text.
                this.currentTranslation = translation
            }
            return router.push({ name, params, hash: route.hash, query: route.query })
        },
        locateSection(id: string): SectionScheme {
            for (let i = 0; i < this.currentSynopsis.parts.length; i++) {
                const part = this.currentSynopsis.parts[i]
                for (let j = 0; j < part.sections.length; j++) {
                    const section = part.sections[j]
                    if (section.id === id) {
                        return section
                    }
                }
            }
            return this.currentSynopsis.parts[0].sections[0]
        },
        formatVerse(evangelist: string, chapter: string, verse: string): string {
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
                                 // TODO: simple Lk 9,43 not working (in interval it's working properly)
                                if (
                                    content[l].chapter == chapter  
                                    && (content[l].verse == verse
                                    || content[l].verse == verse + 'a'
                                    || content[l].verse == verse + 'b')
                                ) {
                                    return content[l].verse
                                }
                            }
                        }
                    }
                }
            }
            const match = verse.match(/^\d+/); 
            return match ? match[0] : verse
        },
        setupLanguage(language: string | string[]) {
            if (typeof language === 'string' && language in this.dictionary) {
                this.currentLanguage = language
                this.currentDictionary = this.dictionary[language as keyof typeof this.dictionary]
            }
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
        pushToHistoryAndRedirect(pushToHistoryRoute: RouteLocationRaw, redirectRoute: RouteLocationRaw): void {
            router.push(pushToHistoryRoute)
            .then(
              () => {
                router.push(redirectRoute)
              }
            )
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
            if (!isValidDate(date))
            {
                this.error = ErrorCode.DATE
                return
            }
            useSynopsisStore().error = null



            

            // TODO: reduce try block length            
            try{
                if ((router.currentRoute.value.name === "today") || router.currentRoute.value.name === "calendar")
                {
                    this.isLoading = true
                }

                const  gospelInfo = await fetchGospel(new Date(date));
                const  gospel = gospelInfo.gospel
                this.color = gospelInfo.color
                this.date = date
                this.dateGospelSections = []
                
                this.isLoading = false
                for (let i = 0; i<gospel.intervals.length; i++)
                {
                    gospel.intervals[i].start.verse = this.formatVerse(gospel.evangelist, gospel.intervals[i].start.chapter, gospel.intervals[i].start.verse)
                    gospel.intervals[i].end.verse = this.formatVerse(gospel.evangelist, gospel.intervals[i].end.chapter, gospel.intervals[i].end.verse)
                }
                    this.dateGospel = gospel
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
                                            !this.dateGospelSections.includes(section.id) 
                                        ){
                                            this.dateGospelSections.push(section.id)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            catch (error) {
                this.isLoading = false
                this.error = ErrorCode.SERVER
            }
        },
        //TODO: quote? what is citation, what is quote, what is verse?
        isQuoteInGospel(evangelist: string, chapter: string, verse: string){
            let gospel = this.dateGospel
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
    }
})