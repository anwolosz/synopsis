# Gospel search requirements

Readers can find a passage or text across the four Gospels, refine the results by translation and evangelist, and open a match in the full synopsis or in a standalone section. The header preview and the search page use the same search rules.

## Header and quick results

- Preserve the existing header, navigation and selectors. Right-align the search field, magnifying-glass submit button, interface language selector and translation selector in that order. On narrow screens, keep search accessible beside the navigation toggle.
- Use one field for references, words, names and quoted phrases. Limit input to 160 characters. Use one search icon outside the field. Provide a clear action when the field contains text.
- Outside the search page, show up to three live results and the total count after a short typing pause. Start matching from the first character. Discard responses for superseded queries.
- Support keyboard navigation through preview links with the arrow keys. Escape, the preview close button or moving focus outside the search dismisses the preview.
- Enter and the search button open the search page, including for a single verse or an empty field. The preview's **See all results (N)** link opens the same query and filters there. For one hit, the link reads **Advanced search**.
- On the search page, typing in the header updates the full results directly. Keep the current filters when the query changes.

## Scope and ranking

Use the language recorded on the selected Bible translation. The interface language controls labels independently. A fresh header search and the initial search page select all translations in the current translation's language and all four Gospels.

For example, selecting SZIT includes SZIT, KG, KNB and RUF by default. Selecting ESV includes English even when the interface is Hungarian. The filters can include any combination of available translations across languages. Never add a deselected translation back solely to give it priority.

Changing the translation in the full synopsis or a standalone section keeps the reader there. Preserve the section, query and explicit filters. Center the matched verse in the full synopsis if it still matches, otherwise keep the section in view.

Changing either selector on the results page returns to page one. Changing the interface language from a highlighted passage also returns to page one. Keep the query and explicit filters. When the translation filter is at its default, follow the selected translation's language.

For text queries, rank matches in this order.

1. Whole words with the typed accents.
2. Word beginnings with the typed accents.
3. Whole words found through accent fallback.
4. Word beginnings found through accent fallback.

Within each level, show the selected translation first, then interleave the remaining translations in their relevance order. For passage lookups, keep biblical verse order and put the selected translation first **within each verse**.

## Query rules

| Input or setting | Expected behavior |
| --- | --- |
| `Jn 3,16`, `John 3:16`, `János 3,16` | Recognize Gospel abbreviations and localized book names. Resolve the same passage in each selected translation. |
| `Jn 3`, `mt5,3-12`, `Jn 3:36-4:2` | Accept whole chapters, inclusive ranges and ranges across chapters. Support optional spacing, commas or colons, and hyphens or en dashes. |
| `Mk 1,14a`, `Mk 1,14b` | Resolve a requested verse fragment in its own section. |
| All words | Default. Require every term in the same verse, in any order. |
| Any word | Require at least one term in the verse. |
| Exact phrase or quoted words | Require consecutive whole words in order. Accept straight and typographic double quotes. Preserve accents and skip spelling correction. |
| Whole words only | Off initially. Turning it on excludes longer words that merely start with the typed term. |
| Ignore missing accents | On initially. Within each translation, try accent-insensitive matching only when the original spelling has no hits. |

Match text case-insensitively while retaining the original characters for display. Index main-text occurrences once per verse and translation. Join verse fragments for searching, including phrases that cross a section boundary. Use the first matching fragment to choose the destination section.

### Spelling assistance

- Use the indexed Gospel vocabulary, without a separate similar-word dictionary or a spelling preference in the interface.
- Attempt correction only after ordinary text matching finds no results. Protect valid prefixes in every selected translation. Skip exact phrases, references, terms containing digits and terms outside the 5–40 character range.
- Recognize common errors such as adjacent letter swaps. Show a proposed spelling only when it produces results within the selected scope. Show the corrected matches and let the reader accept the suggestion explicitly.

## Search page and filters

Keep the localized page heading visible throughout the search. Show **Keresés** before a query, the default Bootstrap spinner while searching, and the total result count in parentheses when complete, including **Keresés (0)**. Count the whole result set across pages.

Use a left-hand filter column on desktop. On mobile, put the **Szűrők** button beside the title and open the filter panel below it. The three category headings stay static. Keep all choices in single-column lists.

| Category | Controls |
| --- | --- |
| **Fordítások** / Translations | One hierarchy. Each language row has an expansion arrow, a checkbox and the localized language name, in that order. Start every language list collapsed, including single-translation languages. Expand independently to show one indented checkbox per translation code and expose its full name on hover. |
| **Evangélisták** / Evangelists | One checkbox per Gospel, using the selected source's book names. |
| **Egyezés** / Match | All words, any word or exact phrase, followed by the whole-word and accent checkboxes. |

- Expanding a language leaves its selection untouched. Checking the language selects all its translations. Clearing it deselects them. Show a partial check when only some are selected.
- Provide **Mind** / **All** checkboxes for translations and evangelists, including partial states. If either selection is empty, prompt the reader to choose at least one of each.
- Apply changes immediately and return to page one. Keep the query, selected filters and page in the URL so links and browser history restore the search.
- With an empty query, offer clickable examples including a localized John 3,16 reference, `mt5,3-12` and a quoted phrase from the selected text. Preserve filters when an example is chosen.
- Keep all filters editable for examples and manually entered queries. Passage searches honor translation and Gospel selections while retaining word preferences for the next text search. Changing a setting incompatible with an exact phrase leaves phrase mode and removes enclosing quotes.
- Keep language selection inside **Fordítások**. Omit a separate same-language shortcut, spelling toggle, reset button and return-to-synopsis button.

## Results, navigation and highlighting

- Use the same result layout in both lists. Show the bold localized reference and a smaller bold translation code in parentheses, such as **Máté 2,23 (SZIT)**. Put the section number, title and existing open-separately icon alongside it. Allow wrapping on small screens. Show the verse text below.
- Clicking the reference or verse text opens the full synopsis in the result's translation and centers the matched passage. Clicking the section title or its icon opens only that section. Both destinations preserve the query, filters and highlighted match, including on reload.
- Highlight the complete matched word for a prefix, the full sequence for a phrase, or the requested text for a passage, range or fragment. Preserve original spelling and punctuation. Map highlights back to the original fragments when a verse spans sections.
- For a text search, highlight the selected verse in the reader. For a passage range, highlight the requested verses in the open translation that are present in the view. Clearing the search removes the highlights.
- Paginate the full list at 15 results per page. Use numbered Bootstrap pagination with previous and next page buttons and ellipses for long lists. Omit a separate previous/next match navigator and trailing result chevrons.
- Distinguish loading, no matches, invalid references, missing verse text, empty source selections and search failures. Localize controls and messages in Hungarian and English.
- Use existing Bootstrap components, icons and colors. Use neutral text for interactive elements and the existing subtle warning background for matches. Avoid blue text and middle-dot separators.

## Implementation and verification

The implementation uses MiniSearch in a browser Web Worker with indexes built on demand per translation. A separate reference lookup resolves passages directly. Search runs locally against the available translation data.

Run `npm run test:search` for the search regression suite and `npm run build` for type checking and the production build. Use these examples for a browser check with the Hungarian interface and SZIT selected.

| Check | Expected outcome |
| --- | --- |
| Type `N`, `Ná`, `Náz`, `Názá`, `Názár`, `Názáre`, `Názáret` in sequence. | Every step yields valid word beginnings. A spelling suggestion for `Lázár` never replaces them. |
| Search for `Jézsu`. | The suggestion offers `Jézus` and matching verses. |
| Choose `mt5,3-12` with the default filters. | The current four Hungarian translations yield 40 results. Deselecting Matthew yields zero. |
| Expand Hungarian and clear one translation. | The language checkbox becomes indeterminate. Closing and reopening the list preserves the selection. |
| Search for `Názáret` and open the two links on the SZIT result for Matthew 2,23. | The main link centers the verse. The section link opens section 11. Both highlight `Názáret` and `Názáretinek`. |
| Switch from SZIT to RUF after opening Matthew 2,23 from search. | The full synopsis stays at section 11 and highlights the RUF match. The standalone section stays open when changing translation there. |
