# Synopsis
Website for the parallel Gospels of Matthew, Mark, Luke and John.

Running on [synopticus.org](https://www.synopticus.org/).

## Contribution
All help is welcome!

The main field of upcoming development is adding new Gospel translations. See how to do it in commit [Add new translation](https://github.com/anwolosz/synopsis/commit/92a87e3fd6ee29f74109729fcfd058e175cb1182).
Keep the menu metadata in `src/utils/translations.ts` and the choices in `src/utils/options.ts` in sync when adding a translation. Full Bible texts are fetched only when selected; application tests check the metadata against the translation files.
<!-- Daily reading -->


## Dependencies

- npm >= 9.2.0

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

### Run regression tests

```sh
npm test
bash tests/test.sh
```
