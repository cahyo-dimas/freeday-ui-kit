# Freeday: `.fdy-frame` and `.fdy-appbar--framed` (Design Spec)

**Status:** Approved 2026-12-04 (option B) · **Note:** `#132` (consumer app) · **Branch:** `fix/notes-127-133`

## 1. Problem

A top-nav app (a standalone `.fdy-appbar`, no `.fdy-app` shell) that caps its content at a maximum
width and centres it cannot line the app bar up with that content. `.fdy-appbar` pads its children by a
fixed `--space-4` from the window edge, so the brand sits 8px left of the content at 1440px and hundreds
of pixels left of it at 1920px, where the content is centred and the app bar is not. The kit has no
content-width token and no primitive that centres content, so every app writes its own wrapper.
A consumer app shipped `.shell > .fdy-appbar { padding-inline: 0; }` plus a `.frame` wrapper around both
the app bar's children and the page.

## 2. Design

Two classes, one rule for the content box, both in `src/components/frame.css` so the defaults are
written once.

```css
/* The kit never declares the public tokens; it reads them with a fallback into private ones, the
   pattern of --_fdy-rail-top (composition.css) and --_fdy-row-rest (table.css). */
.fdy-frame,
.fdy-appbar.fdy-appbar--framed {
  --_fdy-frame-max: var(--fdy-frame-max, 90rem);
  --_fdy-frame-gutter: var(--fdy-frame-gutter, var(--space-8));
}
@media (max-width:720px) {
  .fdy-frame,
  .fdy-appbar.fdy-appbar--framed { --_fdy-frame-gutter: var(--fdy-frame-gutter, var(--space-5)); }
}
.fdy-frame {
  box-sizing: border-box; width: 100%;
  max-width: calc(var(--_fdy-frame-max) + 2 * var(--_fdy-frame-gutter));
  padding-inline: var(--_fdy-frame-gutter);
  margin-inline: auto;
}
.fdy-appbar.fdy-appbar--framed {
  padding-inline: max(var(--_fdy-frame-gutter), calc((100% - var(--_fdy-frame-max)) / 2));
}
```

- Both content boxes are `min(W - 2 × gutter, max)` wide and centred, where `W` is the width of the
  shared containing block (the viewport for a page-level app bar and page). The brand's left edge equals
  the content's left edge at every width because the arithmetic is the same, not because two numbers
  happen to agree. Checked by hand: at 1440px both start at 32px, at 1920px both at 240px.
- The app bar stays full bleed: its background, border and blur run edge to edge. Its markup gains no
  element; the modifier only changes its inline padding.
- `90rem` (1440px) is wide enough for data-dense screens. The gutter defaults to `.fdy-app__main`'s
  padding (`--space-8`, and `--space-5` at 720px and below, the shell's own breakpoint), so a top-nav
  app is spaced like a shell app.
- Overriding: an app sets `--fdy-frame-max` or `--fdy-frame-gutter` on `:root` or on any ancestor
  shared by the app bar and the content. A set gutter applies at every width, phones included; an app
  that wants a different phone gutter sets it in its own media query. Because the kit never declares
  the public tokens, an app's override can never lose to a kit rule by stylesheet order.
- `.fdy-appbar.fdy-appbar--framed` is (0,2,0) on purpose: the rule lives in `frame.css`, and the
  padding it replaces is `.fdy-appbar`'s (0,1,0) in `appbar.css`. Winning by specificity keeps it
  independent of the order the build concatenates files in.

### Markup

```html
<header class="fdy-appbar fdy-appbar--framed">
  <a class="fdy-appbar__brand" href="/">Acme</a>
  <span class="fdy-appbar__spacer"></span>
  <div class="fdy-appbar__actions"><!-- avatar --></div>
</header>
<main class="fdy-frame">
  <div class="fdy-page"><!-- the screen --></div>
</main>
```

## 3. Scope and limits

- For apps without the `.fdy-app` shell. Inside `.fdy-app__main` the frame is inset by main's own
  padding; that case is documented, not solved, until an app asks for it.
- `100%` in the app bar's padding is its containing block's width. An app bar inside a narrower parent
  frames against that parent, and so must the content it lines up with.
- No ARIA and no JavaScript. Vue, React and Blazor use the same markup; no typed wrapper changes.
- `max()` and `calc()` are inside the support floor (`test/baseline.test.mjs`).

## 4. Files

- Create `src/components/frame.css` holding both rules. `appbar.css` is not touched. `tokens/build.mjs`
  reads `src/components/` itself, so nothing is registered. The stylesheet count in `CLAUDE.md` is a counted number and is recounted at release.
- `COMPONENTS.md`: a `.fdy-frame` section and a line under App bar. `USAGE.md` §6 top-nav bullet: point
  to the pair. `CHANGELOG.md` `[Unreleased]` under Added, citing `#132`, and its intro sentence, which today says
  the content-width note is still open.
- `docs/index.html`: a framed app bar over a framed content block inside the app bar demo, so the
  live reference shows the pair (and shows that the containing block, not the viewport, is what counts).
- The note file `improvement-notes/…-132-…`: status line.
- Browser test `browser/frame.mjs` + `browser/fixtures/vanilla-frame.html`, registered in
  `package.json` `test:browser`.

## 5. Tests

- At 390, 1440 and 1920px: brand left edge = first content child's left edge, and the actions' right
  edge = content's right edge, within 0.5px.
- At 1920px the app bar's background still spans the viewport (its box is 0 to the layout width).
- With `--fdy-frame-max: 92rem` set on `:root`, the alignment still holds at 1920px and the content box
  is 92rem wide.
- At 390px both gutters are `--space-5` (20px).
- `--fdy-frame-gutter: 24px` on `:root` gives 24px at 1440px and at 390px: an override applies at every
  width.
- An app rule `.fdy-appbar { padding: 0 16px }` loaded after the kit (a `<style>` in the fixture) does
  not undo the frame: the (0,2,0) selector wins whatever the order.
