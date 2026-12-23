# Freeday × Vue 3: identity presets

One Vite app with one page per identity preset. Each preset has its own host page (`<name>.html` in
the app root) that sets the axes on `<html>`, and its own folder (`src/<name>/`) that loads only that
preset's identity. Vite builds every `*.html` in the app root, so a new preset adds a page and a
folder, never config. Today that is `ledger`.

> **Want to use Freeday in your own Vue project?** Follow
> [`../../docs/getting-started.md`](../../docs/getting-started.md), install from npm
> (`npm i @cahyo-dimas/freeday`), not `file:../..` like this example.

## Run

```bash
cd examples/vue-presets
npm install     # links @cahyo-dimas/freeday from the repo root (file:../..)
npm run dev     # then open /ledger.html on the URL Vite prints
```

`npm run build` for a production build, `npm run typecheck` to check types (`vue-tsc`).

## Adopting a preset

Copy `src/<name>/` into your app, and the host page's `<html>` attributes and favicon line into
your `index.html`.
