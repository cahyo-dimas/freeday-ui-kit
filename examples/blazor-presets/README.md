# Freeday × Blazor (WASM): identity presets

One Blazor WebAssembly app with one page per identity preset. Each preset has its own host page
(`wwwroot/<name>.html`) that sets the axes on `<html>` and loads only that preset's identity, and
`App.razor` routes it to the preset's page (`@page "/<name>.html"`). Today that is `ledger`.

> **Want to use Freeday in your own Blazor project?** Follow
> [`../../docs/getting-started.md`](../../docs/getting-started.md) §Blazor (WASM).

## Run

```bash
npm run build                  # at the repo root, once: writes dist/
cd examples/blazor-presets
dotnet run                     # then open /ledger.html on the URL it prints
```

Needs the **.NET 10 SDK**. The Freeday assets (`dist/freeday.bundle.css`, `dist/freeday.js` and
`adapters/blazor/freeday-blazor.js`) are copied into `wwwroot/freeday/` at build time by the
`CopyFreedayAssets` target in the `.csproj`; that folder is gitignored.

## Adopting a preset

Copy three things into your app:

- `Pages/<Name>/` (the page and its code-behind),
- `wwwroot/<name>/` (the identity and its small interop scripts),
- the `<head>` lines of `wwwroot/<name>.html`, and its `<html>` attributes, into your
  `wwwroot/index.html`.

Your app keeps its own `@page` route; the `/<name>.html` route only exists so one example app can
host every preset.
