export interface DictionaryScheme {
    menu: MenuScheme,
    search: SearchLabels,
    about: {
        lastUpdated: string
    },
    tooltips: TooltipsScheme,
    notFound: NotFoundScheme,
    error: ErrorScheme
}

interface SearchLabels {
    quick: string
    quickEmpty: string
    placeholder: string
    advanced: string
    submit: string
    clear: string
    results: string
    result: string
    seeAll: string
    selectAll: string
    selectSources: string
    allTranslations: string
    searching: string
    failed: string
    suggest: string
    empty: string
    invalid: string
    missing: string
    examples: string
    evangelists: string
    allGospels: string
    match: string
    all: string
    any: string
    phrase: string
    whole: string
    accents: string
    filters: string
    loadMore: string
    close: string
}

interface MenuScheme {
    synopsis: string,
    index: string,
    about: string, 
    sources: string, 
    contact: string,
    dailyGospel: string,
    translations: string
}

interface TooltipsScheme {
    share: string,
    location: string,
    openInSynopsis: string,
    openSeparately: string,
    nextMainText: string,
    previousMainText: string,
    jumpToMainText: string,
    liturgicalColor: string,
    nextDay: string,
    previousDay: string
}

interface NotFoundScheme {
    notFound: string 
}

interface ErrorScheme {
    server: string,
    date: string
}


