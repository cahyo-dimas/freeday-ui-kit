# Identity presets

An identity preset is a complete example screen with its own identity: one `identity.css` (the kit's owned
identity tokens only), the brief it answers (`DESIGN.md`), a vanilla page, and the same screen in Vue, React and
Blazor. Copy one into an app; nothing here is imported from the package at runtime.

| Preset | Screen | Primary | Neutral | Density |
|---|---|---|---|---|
| `ledger` | General ledger register with journal detail | violet | slate | compact on a desk, touch on a phone |

A preset shows what USAGE.md §0 asks of an app, filled in: the brief, the identity file it leads to, and a
real screen where that identity does its job. Once copied, the files belong to the app, so a kit release
never changes the app's look behind its back.

## What a preset holds

In this folder, shipped in the npm package:

- `presets/demo-bar.js`: the demo bar, shared by every preset page. It is demo chrome only and is never
  copied into an app.
- `presets/<name>/identity.css`: the owned tokens only (USAGE.md §0). An app copies it as `app.identity.css`.
- `presets/<name>/fonts.css` and `presets/<name>/fonts/`, when the identity names a font: one `@font-face` per
  family with a relative `url()`, the font files and their licence. Loaded before `identity.css`.
- `presets/<name>/DESIGN.md`: the §0 brief template with every line filled in, plus the reason for each
  decision.
- `presets/<name>/index.html`: the vanilla screen at every width, with the demo bar. It links
  `../../dist/freeday.bundle.css`, then `fonts.css` when there is one, then `identity.css` (marked
  `data-identity`), then the screen's own `<style data-screen>` block, then `../demo-bar.js`. At the end of
  `<body>` it loads `data.js`, the inline rules script (the ledger's `LedgerRules`), `../../dist/freeday.js`
  and the page script.
  Those relative paths work in the repo, on GitHub Pages and in `node_modules/@cahyo-dimas/freeday/presets/<name>/`.
  It requests nothing from another origin (a font comes from the preset's own folder), so it also works
  opened straight from disk.
- `presets/<name>/data.js`: the sample data and the functions the screen calls, as a classic script that
  defines one global. This is the file an app replaces with its API.
- `presets/<name>/README.md`: what the screen shows, how to open it, and how to adopt it.

In the repo only, one example app per stack with one host page and one folder per preset:

| Stack | Host page | The preset's own folder |
|---|---|---|
| Vue | `examples/vue-presets/<name>.html` | `examples/vue-presets/src/<name>/` |
| React | `examples/react-presets/<name>.html` | `examples/react-presets/src/<name>/` |
| Blazor | `examples/blazor-presets/wwwroot/<name>.html` | `examples/blazor-presets/Pages/<Name>/` and `examples/blazor-presets/wwwroot/<name>/` |

- A host page does what an app's `index.html` does: it sets the axes on `<html>` and loads only its own
  preset's identity.
- Each preset folder keeps its own copy of `identity.css` (and of `fonts.css` and `fonts/` when the preset has
  them), byte for byte the preset's, and its own data
  module: `data.ts` in Vue and React, `<Name>Data.cs` in Blazor. The rules module is named after the
  preset (`ledger.ts`), and every framework-free `.ts` and `.css` file is the same file in the Vue and
  React apps.
- Vite builds every `*.html` in the app root, so a new preset adds a page and a folder, never config.
  In Blazor, `App.razor` routes each host page to the page whose `@page` is `"/<name>.html"`.

**The demo rule.** Demo code lives only in vanilla pages: the bar from `demo-bar.js`, anything marked
`data-demo`, and at most one line of the page marked `// demo: delete when copying`. The example apps carry
none. The one exception, in every stack, is the data module: it reads `?demo=error|slow|empty` so the demo
bar, the tests and every example reach the same load states the same way. An app deletes that handling
together with the sample data when its API takes over.

## Adopting one

### Vanilla

1. Copy `presets/<name>/index.html` to your page, `identity.css` beside it as `app.identity.css`, and
   `data.js`, with `fonts.css` and `fonts/` when the preset has them. Copy `DESIGN.md` too, and rewrite it
   for your app.
2. Point the two kit links at wherever the kit lives in your app: `../../dist/freeday.bundle.css` and
   `../../dist/freeday.js`. Change the identity link's `href` to `app.identity.css`.
3. Delete the `<script src="../demo-bar.js"></script>` tag and the one line marked
   `// demo: delete when copying`. Nothing else in the page depends on the bar.
4. Keep the attributes on `<html>`: they are the identity's axes (`data-primary`, `data-neutral`,
   `data-density`) and `lang`.
5. Replace `data.js` with calls to your API. Keep each function's name, arguments and result shape, and
   drop the `?demo=` handling with the sample data.

### Vue

1. Copy `examples/vue-presets/src/<name>/` into your app's `src/`.
2. Copy the `<html>` attributes and the favicon line of `examples/vue-presets/<name>.html` into your
   `index.html`.
3. Mount the screen the way `src/<name>/main.ts` does: `import '@cahyo-dimas/freeday/css'`, then
   `import './fonts.css'` when there is one, `import './identity.css'` and the screen's own `./screen.css`, then
   `import '@cahyo-dimas/freeday'` for the enhancers, then the density
   switch from `layout.ts`, once, before the app mounts.
4. Replace `data.ts` with calls to your API, keeping its exported names and types, and drop the `?demo=`
   handling with the sample data. The Vue app has no other demo code.

### React

1. Copy `examples/react-presets/src/<name>/` into your app's `src/`.
2. Copy the `<html>` attributes and the favicon line of `examples/react-presets/<name>.html` into your
   `index.html`.
3. Mount the screen the way `src/<name>/main.tsx` does: the kit's CSS, then `./fonts.css` when there is one,
   `./identity.css` and `./screen.css`, then the
   enhancers, then the density switch from `layout.ts`, once, before the first render.
4. Replace `data.ts` with calls to your API, keeping its exported names and types, and drop the `?demo=`
   handling with the sample data. The React app has no other demo code.

### Blazor

1. Copy `examples/blazor-presets/Pages/<Name>/` into your app's `Pages/`, and change the page's `@page`
   from `"/<name>.html"` to your own route. Keep the folder's namespace (`FreedayBlazorPresets.Pages.<Name>`),
   or change it in every file of the folder: each `.razor` file declares it with `@namespace` and each `.cs`
   file with `namespace`, and a page whose `.razor` and `.razor.cs` disagree no longer builds. The `.razor`
   files take `@using Freeday.Blazor` from your `_Imports.razor`; add it if your app does not have it yet.
   The other usings they rely on (`Microsoft.AspNetCore.Components.Web` for the event handlers) are in a
   new Blazor app's `_Imports.razor` already, and the `.cs` files expect `ImplicitUsings`, which the Blazor
   template turns on.
2. Copy `examples/blazor-presets/wwwroot/<name>/` into your `wwwroot/`: the identity, the font when there is
   one, the screen's own `screen.css` and the small interop scripts the page calls.
3. Copy the `<html>` attributes and the preset's lines of `wwwroot/<name>.html` into your
   `wwwroot/index.html`: the bundle link, then the font, identity and screen links and the density script in
   `<head>`, and
   the preset's interop scripts after `freeday-blazor.js` in `<body>`.
4. Replace `<Name>Data.cs` with calls to your API, keeping its public members, and drop the `?demo=`
   handling with the sample data. The Blazor app has no other demo code.

## Adding a preset

A new preset writes its own identity, screen, data and scenario. It reuses as they are: the three example
apps, `presets/demo-bar.js`, `browser/preset-targets.mjs`, `test/presets.test.mjs` and the CI lines.

1. `presets/<name>/` with `identity.css`, `index.html`, `data.js`, `DESIGN.md` and `README.md`. List each
   file in `package.json` `files`, one by one.
2. In each example app, the host page and the preset's folder from the table above, each folder with its
   copy of `identity.css`, its data module and, in Vue and React, its rules module `<name>.ts`.
3. `browser/preset-<name>.mjs`, the scenario. It takes its targets from `presetTargets(name, stacks)` in
   `browser/preset-targets.mjs`, which builds the apps and serves every page, so the same steps run on
   the vanilla page over HTTP and over `file://`, and on the Vue, React and Blazor pages. Add the file to
   `test:browser` in `package.json`; CI reads its list from there.
4. One row in the table at the top of this file.

`node --test` stays red until each piece is in place. `test/presets.test.mjs` runs every check over each
folder of `presets/`, so a new folder is checked from the moment it exists:

- the identity contract on `identity.css`;
- every app's `identity.css`, `fonts.css` and font files byte for byte the preset's, every app's `screen.css`
  the same rules as the page's `<style data-screen>`, and the shared Vue and React modules identical;
- a font the identity names first is self-hosted by `fonts.css`, with its licence;
- media query literals on the kit's breakpoints;
- every line of the brief in `DESIGN.md` filled in;
- every file under `presets/` listed in `files`;
- no request to another origin from a preset page, a host page or a preset stylesheet;
- demo code only where the demo rule allows it;
- the completeness check: every file of steps 1 to 3 present, the scenario in `test:browser`, the row in
  this table, and no scenario without a preset.

Every preset keeps these rules:

1. Copied, never imported: no `exports` entry.
2. One identity per page, with the axes on `<html>` of the host page.
3. Demo chrome only in vanilla pages, marked `data-demo`, plus at most one marked hook line; the example
   apps carry none.
4. One data module per stack is the only replace point, and it honours `?demo=error|slow|empty`.
5. No external request (a font is a file in the preset, never a font service), zero errors over HTTP and
   over `file://`.
6. Every action changes state; no dead or demo-only action.
7. Copy in Indonesian with `lang="id"`, until a preset needs otherwise and says why.
8. A kit gap found while building a preset goes to `NEXT-UP.md`, never into the preset.

There is no preset generator and no scenario DSL. Domain rules (the ledger's amount format), scenario
steps and data stay in their preset.
