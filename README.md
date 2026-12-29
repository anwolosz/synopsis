# Synopsis
Website for the parallel Gospels of Matthew, Mark, Luke and John.

Running on [synopticus.org](https://www.synopticus.org/).

## Contribution
All help is welcome!

The main field of upcoming development is adding new Gospel translations. See how to do it in commit [Add new translation](https://github.com/anwolosz/synopsis/commit/92a87e3fd6ee29f74109729fcfd058e175cb1182).

### Translation rows

Each section has four Gospel columns (`mt`, `mk`, `lk`, `jn`) with the same number of rows.
Each row in a column is a list of cards. Use `[]` for an empty cell, `[card]` for one passage,
and `[card1, card2]` to stack two passages in reading order. Each card keeps its own
`leading`, optional `secondary`, and `content` fields.

For example, in section 119, `mt[1]` contains two cards (16,1–2a and 16,4) alongside
one card in `lk[1]` (11,29–32). Both `mk[1]` and `jn[1]` are empty lists.
Use [the translation template](tests/synopsis_blank.json) for the current layout.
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

## Tests

### Data

```sh
./tests/test.sh
```

### UI

```sh
npx playwright install chromium firefox webkit
npm run test:e2e
```
