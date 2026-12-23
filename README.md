# Synopsis
Website for the parallel Gospels of Matthew, Mark, Luke and John.

Running on [synopticus.org](https://www.synopticus.org/).

## Gospel search

See the [search requirements and acceptance checks](docs/search-requirements.md) for header search, filters, ranking and passage navigation. Run `npm run test:search` to check the search engine.

## Contribution
All help is welcome!

The main field of upcoming development is adding new Gospel translations. See how to do it in commit [Add new translation](https://github.com/anwolosz/synopsis/commit/92a87e3fd6ee29f74109729fcfd058e175cb1182).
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
