# Freeday — Component reference

The complete public class surface, in one flat file. Written to be read start-to-finish by a
person **or an AI coding agent** that has to produce correct Freeday markup without opening the
live docs.

- **Which class exists** and what its modifiers are → here.
- **Which class to reach for, and when** → [`USAGE.md`](USAGE.md) (the doctrine: type roles,
  spacing rhythm, elevation, one primary per screen).
- **How to install / import per stack** → [`docs/getting-started.md`](docs/getting-started.md).
- **A whole screen assembled** → [`docs/reference-screen.html`](docs/reference-screen.html).

## Hard rules (these are not style preferences)

1. **Prefix is `fdy-`, pattern is compact BEM**: block `fdy-card`, element `fdy-card__title`,
   modifier `fdy-card--elevated`. A modifier is **always** written alongside its block class:
   `class="fdy-btn fdy-btn--ghost"`, never `fdy-btn--ghost` alone.
   **Two documented exceptions.** `.fdy-input-group__addon--icon` is **standalone**. It is a
   borderless leading glyph that carries its own display, alignment and padding, so it needs no base
   class. Written `class="fdy-input-group__addon--icon"`, alone. `.fdy-resizer--accent` is the other:
   it only sets inherited knobs, so it works on any ancestor (see Pane resizer). Everywhere else the
   rule holds.
2. **Never invent a class.** If it is not in this file, it does not exist. Freeday has no
   `fdy-grid`, no `fdy-flex`, no `fdy-mt-4`, no `fdy-primary`.
3. **Never write a raw hex or px value** in app CSS. Use the tokens: `var(--color-primary)`,
   `var(--space-4)`, `var(--radius-md)`, `var(--shadow-1)`, `var(--dur-base)`. Spacing is a 4px scale
   (`--space-0`…`--space-24`); a loose value breaks density switching.
4. **Freeday owns components + tokens, not layout.** The only layout it ships is the shell
   (`.fdy-app`, and `.fdy-standalone` for screens outside it), the composition primitives below, and `.fdy-hidden`/`.fdy-visually-hidden`.
   Grids, stacks and one-off gaps come from your own layout layer (a utility framework run
   **utilities-only, preflight off**, with its theme defined in terms of `var(--space-N)`).
5. **`aria-invalid="true"` is the canonical error state** on form controls. It drives the visual
   state *and* the screen-reader state. Pair it with `aria-describedby` → the `id` of a
   `.fdy-help.fdy-help--error`. The `--error` class modifiers exist only for the case where the
   invalid state does not belong to the control itself.
   **`--error` names a field's validation state, `--danger` names a tone** (button, alert, badge,
   toast, menu item). `.fdy-help` is the one block that takes both, `--danger` being the same
   colour, because help text is where either reading is natural: a sentence that warns without
   any field being invalid.
6. **Interactive components need their enhancer script.** Static ones (button, card, badge, table,
   alert, breadcrumb, timeline, accordion, tree-without-cascade…) are CSS-only.
7. **On Vue, React or Blazor, these components have a typed wrapper. Use it.** `FdyCombo` ·
   `FdyDatepicker` · `FdyMonthpicker` · `FdyDateRange` · `FdyTimepicker` · `FdyAutocomplete` ·
   `FdyCascade` · `FdyCfl` ·
   `FdyChart` · `FdyKanban` · `FdyCalendar` · `FdyTimeline` · `FdyTable` · `FdyModal` · `FdyDrawer` · `FdyPopover` · `FdyMenu` · `FdyResizer` · `FdyAppShell`, from `@cahyo-dimas/freeday/vue`, `/react`, or the
   `Freeday.Blazor` RCL. Each is flagged at its own section below. Hand-writing their raw markup in
   those stacks *looks* right at first, because the enhancer initialises once and the first render is
    correct. Then
   breaks quietly: later-rendered DOM is never hydrated and the widget's state sits in the DOM
   instead of your framework's. Everything else is the same markup everywhere; hydrate the other
   interactive components with `useFreeday` (Vue/React) or `FreedayBlazor.initAll` (Blazor).
   **Markup no `initAll` reached says so.** The first click, focus or submit inside a hook the kit
   never enhanced logs one `console.warn` naming it, with the element attached. The usual cause is
   a `useFreeday()` ref on a wrapper that does not contain it. `freeday-unhydrated.js` does this,
   and it ships in the root import.
   **`useFreeday` also reaches DOM a child component mounts later**, such as a form a child renders
  behind its own `v-if` or condition. It watches its subtree for added elements and rehydrates in
  the same microtask, before the browser paints, so one call in a page component covers the dialogs
  and panels its children open. Before 3.23.0 it ran only when the calling component itself
  re-rendered, and a child's form went unvalidated without a sound.
  **A `useFreeday(ref)` whose ref is still null at mount says so too.** That is a ref left off the
   template, or one on an element behind `v-if` / a condition, and the call falls back to the whole
   document: everything works, wider than asked, and other markup on the page can come to rely on
   that scan unnoticed. It logs one `console.warn` per component. Put the ref on an element that is
   always rendered, or write `useFreeday()` with no argument when the document is what you mean.
   **A `.fdy-btn--stretch` whose overlay escaped its host says so too.** On the first click it
   receives, it logs one `console.warn` if the overlay covers the whole page (no positioned
   ancestor below `<body>`), or if another stretched target sits inside the area it covers. Both
   render correctly and take taps meant for something else, so the press that lands on the wrong
   button is the one that reports it.
   **`data-fdy-ignore` says "not yours".** On an element or any ancestor, every enhancer skips that
   subtree, even under an explicit `initAll(document)`, and the warning above stays quiet. Use it
   where the app drives kit-styled markup itself, such as a chip matrix with its own removal flow.
   The Vue and React `FdyDrawer` carry it already, so a page-wide `useFreeday()` cannot hand the
   drawer enhancer a second backdrop handler.

### Containment — why the kit's containers are `position:relative`

`.fdy-visually-hidden` is `position:absolute`, and `clip` hides **painting**, not **layout**. An
absolutely positioned box resolves against its nearest *positioned* ancestor, and `overflow` clips
only what is contained that way, so in an unpositioned scroller, a hidden label parks at its static
position (possibly thousands of px to the right) and drags the **whole document** sideways. It is
invisible in the DOM and immune to `overflow-x: hidden` on every wrapper.

Every kit container that clips or scrolls therefore declares `position: relative`:
`.fdy-table-scroll`, `.fdy-table-wrap`, `.fdy-list`, `.fdy-card`, `.fdy-tabs__list`,
`.fdy-carousel__viewport`, `.fdy-accordion` (the rest are already inside a positioned ancestor).
Two consequences for you:

- **Do the same in your own scrollers.** A container with `overflow` that holds arbitrary markup
  needs `position: relative`, or the hidden labels *you* write will escape it.
- **Diagnose it correctly.** `document.documentElement.scrollWidth` sees the escaped box;
  `document.body.scrollWidth` does not. The honest check is `window.scrollTo(9999, 0)` then reading
  `window.scrollX`.

## Enhancers — hook, script, global, events

Every enhancer is zero-dependency, auto-initialises once on `DOMContentLoaded`, and is idempotent:
re-hydrate SPA-rendered DOM with `window.Freeday<X>.initAll(root)`. **`root` may be the widget
itself or an ancestor of it**. Both work, so a framework ref placed directly on the enhanced
element is fine. Events are bubbling
`CustomEvent`s; the payload is in `event.detail`.

| Markup hook | Script | Global | Emits |
|---|---|---|---|
| `data-fdy-combo` | `freeday-select.js` | `FreedayCombo` | `fdy-change` |
| `data-fdy-autocomplete` | `freeday-autocomplete.js` | `FreedayAutocomplete` | `fdy-autocomplete-select` |
| `data-fdy-cascade` | `freeday-cascade.js` | `FreedayCascade` | `fdy-cascade-change` |
| `data-fdy-cfl` | `freeday-cfl.js` | `FreedayCfl` | `fdy-cfl-select` |
| `data-fdy-datepicker`, `data-fdy-daterange` | `freeday-datepicker.js` | `FreedayDatepicker` | `fdy-datepicker-change`, `fdy-daterange-settled` |
| `data-fdy-timepicker` | `freeday-timepicker.js` | `FreedayTimepicker` | `fdy-time-select` |
| `data-fdy-datetimepicker` | `freeday-datetime.js` | `FreedayDatetime` | `fdy-datetime-change` |
| `data-fdy-table` | `freeday-table.js` | `FreedayTable` | `fdy-table-change` |
| `data-fdy-dropzone` | `freeday-upload.js` | `FreedayUpload` | `fdy-upload-add`, `fdy-upload-remove` |
| `data-fdy-validate` | `freeday-form.js` | `FreedayForm` | `fdy-form-valid`, `fdy-form-invalid` |
| `data-fdy-mask`, `data-fdy-password` | `freeday-mask.js` | `FreedayMask` | `fdy-mask` |
| `data-fdy-chips` | `freeday-chip.js` | `FreedayChip` | `fdy-chip-change`, `fdy-chip-remove` |
| `data-fdy-stepper` | `freeday-stepper.js` | `FreedayStepper` | `fdy-step-change`, `fdy-step-finish` |
| `data-fdy-carousel` | `freeday-carousel.js` | `FreedayCarousel` | `fdy-carousel-change` |
| `data-fdy-menu` | `freeday-menu.js` | `FreedayMenu` | `fdy-menu-open`, `fdy-menu-close`, `fdy-menu-select` |
| `data-fdy-app` | `freeday-app-shell.js` (plus `freeday-resizer.js` when resizable) | `FreedayAppShell` | `fdy-app-nav`, `fdy-app-resize` |
| `data-fdy-tabs` | `freeday-tabs.js` | `FreedayTabs` | — |
| `data-fdy-tree` | `freeday-tree.js` | `FreedayTree` | — |
| `data-fdy-rating` | `freeday-rating.js` | `FreedayRating` | — (native `change`) |
| `data-fdy-slider` | `freeday-slider.js` | `FreedaySlider` | — (native `input`) |
| `data-fdy-sortable` | `freeday-sortable.js` | `FreedaySortable` | `fdy-sort-change`, `fdy-sort-check` |
| `data-fdy-board` | `freeday-board.js` | `FreedayBoard` | `fdy-board-move`, `fdy-board-open`, `fdy-board-add`, `fdy-board-collapse` |
| `data-fdy-number` | `freeday-number.js` | `FreedayNumber` | — (native `input`, `change`) |
| `data-fdy-search` | `freeday-search.js` | `FreedaySearch` | `fdy-search` (+ native `input` on clear) |
| `data-fdy-copy="value"` (delegated, no hydration) | `freeday-copy.js` | `FreedayCopy` | `fdy-copy` |
| `data-fdy-drawer="id"` | `freeday-drawer.js` | `FreedayDrawer` | — |
| `data-fdy-chart="type"` | `freeday-chart.js` | `FreedayChart` | — (`.update(el)` to repaint) |
| — (imperative) | `freeday-toast.js` | `Freeday.toast()` / `Freeday.dismiss()` | — |
| — (imperative, returns `Promise<boolean>`) | `freeday-confirm.js` | `Freeday.confirm()` | — |
| — (stamps `<html data-breakpoint>`) | `freeday-breakpoint.js` | `FreedayBreakpoint` | `fdy-breakpoint-change` |
| — (internal positioning) | `freeday-popover.js` | `FreedayPopover` | — |
| — (theme preference, see below) | `freeday-theme.js` | `FreedayTheme` | `fdy-theme-change` (on `document`) |

**Shared conventions across the select-type widgets** (combo, cascade, datepicker, daterange,
timepicker, autocomplete, cfl): `data-value` seeds the value, `data-placeholder` the empty text,
`data-label` the accessible name, `data-fdy-disabled` / `data-fdy-readonly` / `data-fdy-invalid`
the states, `data-fdy-no-icon` drops the trailing icon, and a `<template data-fdy-icon>` child
replaces it. `readonly` is **not** `disabled`: full contrast, still focusable and copyable, opening
is a no-op.

**A host that renders its markup once sets the value through the enhancer**, silently: no change
event, so the binding that set it does not hear it back as a pick. `FreedayCombo.setValue(root, v)`,
`FreedayDatepicker.setValue(root, v)` (`YYYY-MM-DD`, `YYYY-MM` in month mode, `"start/end"` on a
single-field range), `FreedayDatepicker.setRange(root, from, to)` on a two-picker
`data-fdy-daterange` root (it relinks the end's minimum as a pick would), `FreedayTimepicker.setValue`,
`FreedayCascade.setValue` with `FreedayCascade.setNodes(root, tree)` (`[{ value, label, children }]`,
read as the seed `<ul>` is: an empty value falls back to the label, no children means a leaf), and
`FreedayAutocomplete.setValue(root, text)` with `FreedayAutocomplete.setOptions(root, labels)`. An
empty string clears. The Blazor wrappers call these when a bound `Value`, `From`, `To`, `Options` or
`Nodes` changes after the first render, comparing lists and trees by content; before 3.25.0 only
`FdyCombo` did, and the others kept showing their first value. The autocomplete also reads its
options from the list each time it uses them, so options an app renders later are filtered like the
rest.

**State classes** the enhancers set (read them, don't hand-author them): `is-active`,
`is-complete`, `is-open`, `is-selected`, `is-highlighted`, `is-filled`, `is-today`, `is-dragover`,
`is-leaving`, `is-error`, `is-disabled`, `is-hidden`, `is-visible`, `is-outside`.

---

# Shell & composition

## App shell — `.fdy-app`
> **Typed wrapper: `<FdyAppShell>`**. Vue (`v-model:navOpen`) · React (`navOpen`/`onNavOpenChange`) · Blazor (`@bind-NavOpen`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

### Props — `<FdyAppShell>`

Vue and React names, `?` marking optional. Vue takes the regions as **slots** of the same names,
which is why React's list is longer while offering the same thing.

| Prop | Type | What it does |
|---|---|---|
| `navOpen?` | `boolean` | Whether the nav is visible. Optional because the default is the **viewport's**, and a caller cannot state that in one initial value. Vue binds `v-model:navOpen`. |
| `onNavOpenChange?` | `(open: boolean) => void` | React. Visibility changed: the toggle, Escape, the backdrop, or a followed nav item. Vue emits `update:navOpen`. |
| `navMode?` | `'push' \| 'overlay'` | How a **visible** nav sits on a **wide** viewport: `push` (default) is the column that displaces the content, `overlay` floats it over the page with a backdrop. Below the nav breakpoint it is ignored — the nav is off-canvas there by definition, so there is nothing to choose. Blazor takes the enum `FdyNavMode`. |
| `title?` | `string` (Vue) · `ReactNode` | Leave it empty and no `<h1>` renders, for a topbar that carries a breadcrumb. Otherwise the topbar title, rendered as the document's `<h1>`: the name of the **current page**, not the product. The product's name goes in the sidebar brand (Vue slot `brand`, React `brand`, Blazor `BrandContent`), and the page's own `.fdy-title-page` steps down to `<h2>`. |
| `toggleLabel?` | `string` | Accessible name for the nav toggle button. |
| `showTopbar?` | `boolean` | Default `true`. `false` renders no topbar and adds `fdy-app--no-topbar`; put a button with `data-fdy-app-toggle` in the page instead (a chat header), and the shell handles it like the built-in toggle. Blazor `ShowTopbar`. |
| `banner?` | `ReactNode` | React. A notice between the topbar and `<main>`, sticky under the topbar. Vue: the `banner` slot. Blazor `BannerContent`. |
| `bottomnav?` | `ReactNode` | React. An optional phone navigation, your own `<nav class="fdy-bottomnav">`, rendered as the shell root's last child; the root then gains `fdy-app--has-bottomnav`, which keeps the last row of `<main>` clear of the bar. Leave it out for any other phone navigation: with nothing passed the shell renders exactly what it did before. Vue: the `bottomnav` slot. Blazor `BottomNavContent`. |
| `mainFlush?` | `boolean` | `<main>` with no padding and no share of the page scroll, for a screen that scrolls inside itself. Blazor `MainFlush`. |
| `resizable?` | `boolean` | A drag handle on the sidebar's edge (`role="separator"`). A drag, a click then a press where the edge goes, ArrowLeft and ArrowRight (16px), Home and End (the bounds), and a double-click back to the stylesheet's default. Hidden while the nav is collapsed or floating. Blazor `Resizable`. |
| `sidebarMin?` · `sidebarMax?` | `number` | The handle's bounds in px. Default 192 and 480. Blazor `SidebarMin`, `SidebarMax`. |
| `sidebarWidth?` | `number` | The width in px; `undefined` is the stylesheet's default. The app stores it and hands it back; the kit reports a width when it settles. It clamps a width outside the bounds when it applies one, so changing `sidebarMin` or `sidebarMax` later leaves a stored width where it is. Vue binds `v-model:sidebarWidth`, Blazor `@bind-SidebarWidth` (`int?`). |
| `onSidebarWidthChange?` | `(width: number \| undefined) => void` | React. A drag ended, a lift was placed, a key moved the width, a double-click reset it (`undefined`), or a stored width was clamped. Vue emits `update:sidebarWidth`. |
| `resizeLabel?` | `string` | The handle's accessible name. Default `Resize navigation`. Blazor `ResizeLabel`. |
| `toggleIcon?` | `ReactNode` | React. Replaces the default hamburger; Vue uses the slot of that name. |
| `skip?` | `ReactNode` | React. Skip link, rendered first in the tab order. |
| `brand?` · `nav?` · `topbar?` | `ReactNode` | React. Sidebar brand, sidebar nav, topbar contents. |
| `children?` | `ReactNode` | React. The page itself; Vue's default slot. |

Blazor takes the regions as `RenderFragment`s (`BrandContent`, `NavContent`, `TopbarContent`,
`SkipContent`, `TitleContent`, `BannerContent`, `BottomNavContent`, `ChildContent`), takes `ShowTopbar`, `MainFlush`,
`Resizable`, `SidebarMin`, `SidebarMax`, `ResizeLabel`, `LiftedText`, `PlacedText` and `CancelledText` as parameters, and binds with
`@bind-NavOpen` and `@bind-SidebarWidth`. Omit `BannerContent` or `BottomNavContent` (leave it null) when there is
none: a fragment that renders nothing still gets an empty banner box, or the bottom nav class.

The Vue and React shells must not also carry `data-fdy-app`: the raw enhancer would then handle the
toggles a second time.

The frame every application lives in. Do not hand-roll one from flexbox: the responsive sidebar,
off-canvas drawer and backdrop are built in.

- Parts: `__sidebar` `__brand` (`__brand-mark` `__brand-text` `__brand-title` `__brand-subtitle`)
  `__content` `__topbar` `__navtoggle` `__title` `__banner` `__main` (`--flush`) `__backdrop` `__resizer`
- Sidebar width: `--fdy-app-sidebar-w` on `.fdy-app` (default `15.5rem`). Set it rather than
  overriding `width` on `.fdy-app__sidebar`, whose value also feeds the collapse transition.
- Modifiers: `--nav-open` (drawer open) · `--nav-collapsed` (collapse to zero width, ≥721px) ·
  `--nav-overlay` (≥721px: float the nav over the content instead of displacing it) · `--static`
  (for a shell embedded in a bounded box: the sidebar, topbar and banner stop being sticky; the shell
  keeps `min-height:100vh`, so give it your own) · `--navtoggle-end` (move the nav
  toggle to the far side of the topbar) · `--has-bottomnav` (reserve room for `.fdy-bottomnav`) ·
  `--no-topbar` (the shell has no `__topbar`) · `--resizing` (set by the enhancer during a resize drag)
- **`--navtoggle-end`** is ergonomics, not taste: on a large phone held in one hand the top-LEFT
  corner is the hardest place on the screen for a right thumb to reach, and the toggle is the
  control pressed there most. Opt-in, because a desktop shell that also puts an avatar on the right
  has the opposite problem.
- The backdrop carries `cursor:pointer`. That is **not** for the mouse: Safari on iOS only
  synthesises a `click` from a tap on elements it treats as interactive, and the cursor is one of
  the signals it uses. Without it, tapping outside the drawer on an iPhone does nothing at all —
  the drawer stays open, the scrim stays dark, and reloading is the only way out.

**`--nav-overlay` is a layout choice, not a second behaviour.** With it the nav floats at *every*
width, so the drawer's whole code path — backdrop, Escape, close-on-follow, focus into the panel and
back, `inert` on the content, the Tab trap — is reused rather than re-implemented; only the
positioning rules differ, and only above the breakpoint. The floating panel is `16rem` wide, as on a
narrow screen, whatever `--fdy-app-sidebar-w` or the resize handle set for the column. It also changes which state class means
"visible": `--nav-open` instead of the absence of `--nav-collapsed`, exactly as on a narrow screen.
On the raw path, if you add or remove the class yourself, call
**`FreedayAppShell.refresh(root)`** afterwards — the shell has to re-read the DOM, or `inert` and
`aria-expanded` keep describing the arrangement you just left.
- Also: `.fdy-skip`, the skip-to-content link, first child of the shell. Its target is
  `__main`, which carries `id="main"` **and `tabindex="-1"`** — without the latter a fragment
  link scrolls the page without moving focus, so the next Tab resumes from where the reader
  was, not from where they were sent. The typed wrappers render both.
- **Behaviour: `freeday-app-shell.js`.** Opt in with `data-fdy-app` on the root. The markup below
  is unchanged. It owns the toggle in both modes plus everything an overlay needs that hand-rolling
  reliably forgets: Escape, backdrop click, closing when a `.fdy-nav__item` is followed, focus moved
  into the panel on open and returned to `__navtoggle` on close, `inert` on `__content` while the
  overlay is up, and a Tab trap inside the panel. `aria-expanded` on `__navtoggle` answers "is the
  nav showing?" in both modes, so you never read the state classes yourself.
- **A hidden nav is not a tabbable nav.** `__sidebar` is `inert` whenever the nav is not visible:
  collapsed at ≥721px (`width:0`) or off-canvas at ≤720px (`translateX(-100%)`). Both hide it from
  the eye; neither hides it from the keyboard, so without this a nav nobody can see still swallows
  Tab on the way to the page.
- **Crossing the breakpoint is part of the contract**: open the overlay, then widen the window, and
  `--nav-open` is dropped and `inert` removed. Leaving them set is how a page becomes permanently
  unreachable.
- **`navOpen` is one idea, in both modes.** The typed wrappers expose "is the nav visible?" and the
  kit maps it: above the breakpoint a hidden nav is `--nav-collapsed`, below it a visible nav is
  `--nav-open`. Leave the prop unbound (`undefined` in Vue/React, `null` in Blazor) and the shell
  starts from the viewport: a column on a wide screen, hidden on a narrow one. That default is why
  the prop is optional: a caller cannot express it as a single initial value before it knows the
  viewport.
- **Binding your own state to the vanilla shell:** it emits a bubbling `fdy-app-nav` CustomEvent
  (`detail {visible}`) on every real change, including the ones a viewport change causes, since a
  bound value that stayed `true` while the nav went off-canvas would be describing a panel nobody
  can see. Drive it with `FreedayAppShell.setVisible(root, visible)` rather than the class names;
  setting what is already set announces nothing, so a bound host cannot loop on its own echo.
  `FreedayAppShell.isVisible(root)` reads it back.
- Skip the enhancer and nothing breaks: the classes still mean what they always meant and the
  behaviour is yours to write. `FreedayAppShell.init(root)` for markup mounted later. Hand it the
  shell root itself, which is what the Blazor bridge does after its first render.

**The nesting is fixed, not free-form:** `.fdy-app` is a flex **row** of `[__sidebar | __content]`,
and `__content` is the column holding `__topbar` + `__main`, which exists to give the sticky topbar a
tall containing block. The brand goes in the **sidebar** (sized to match the topbar height), and
`__main` already carries the page padding, so don't wrap your screen in another padded box.

```html
<div class="fdy-app">
  <a class="fdy-skip" href="#main">Skip to content</a>

  <aside class="fdy-app__sidebar">
    <a class="fdy-app__brand" href="/">
      <span class="fdy-app__brand-mark"><!--logo--></span>
      <span class="fdy-app__brand-text"><span class="fdy-app__brand-title">Acme</span></span>
    </a>
    <nav class="fdy-nav"><!--nav items--></nav>
  </aside>

  <div class="fdy-app__content">
    <header class="fdy-app__topbar">
      <button class="fdy-app__navtoggle" type="button" aria-label="Toggle navigation"><!--svg--></button>
      <h1 class="fdy-app__title">Invoices</h1><!-- auto-spacer: pushes what follows right -->
      <!-- topbar actions -->
    </header>
    <main class="fdy-app__main" id="main" tabindex="-1"><!-- .fdy-page goes here --></main>
  </div>

  <div class="fdy-app__backdrop"></div>
</div>
```

### Regions: title, topbar, banner, flush main, resizable sidebar (`#146`)

- **Title.** `__title` renders only when there is one (`title`, the `title` slot, `TitleContent`), so the topbar
  can hold a breadcrumb instead. Nothing then pushes the topbar's content to the end: put a
  `.fdy-toolbar__spacer` where the gap belongs.
- **No topbar.** `showTopbar={false}` (Blazor `ShowTopbar="false"`) renders no `__topbar` and sets
  `--no-topbar`; on the raw path, leave the `__topbar` out and add the class yourself. Any button with
  `data-fdy-app-toggle` inside the shell is then a nav toggle, on every path: it collapses or opens the nav,
  carries `aria-expanded` and `aria-controls`, and gets focus back when the overlay closes. A toggle rendered
  later, such as a routed chat header, gets its state on arrival. A toggle belongs to its nearest `.fdy-app`,
  so a shell nested in another leaves the outer one alone. When the toggle that opened the overlay is gone,
  focus goes to the first visible toggle, then to `#main`. `#main` takes focus only with `tabindex="-1"`,
  which the typed wrappers render and a raw shell has to write.
- **Banner.** `.fdy-app__banner` (the `banner` slot, Blazor `BannerContent`) sits between the topbar and
  `__main` and sticks under the topbar while the page scrolls: at the top with `--no-topbar`, and it scrolls
  away in a `--static` shell. It sticks at `--fdy-app-topbar-h` (default `var(--space-16)`); set that if
  your topbar is taller.
- **Flush main.** `.fdy-app__main--flush` (`mainFlush`, Blazor `MainFlush`) drops the page padding and
  bounds the content to the viewport, so the page does not scroll and a scroller inside it can: a chat
  thread, a map, a board. `<main>` becomes a flex column with `overflow:hidden`; give the scroller
  `flex:1; min-height:0; overflow:auto`, or it grows to fit its content and gets clipped.
- **Resizable sidebar.** `data-fdy-app-resizable` on the root (`resizable`, Blazor `Resizable`) adds
  `.fdy-app__resizer`, a `role="separator"` handle on the sidebar's edge. A drag, ArrowLeft and ArrowRight
  (16px), Home and End (the bounds) and a double-click (back to the stylesheet's default) resize the
  sidebar. A click or tap on the handle lifts it and the next press places the edge, with the pane resizer's
  rules (see Pane resizer, Input and Text); the three lift sentences are read from the root. The shell's `data-fdy-text-resize-*` go on the root: as attributes on Vue's `FdyAppShell`, as props on React's, and as `LiftedText`, `PlacedText` and `CancelledText` in Blazor. The handle's input
  comes from `freeday-resizer.js`. `freeday.js` includes it; a page that loads the enhancers one by one must
  load it too, or the first press or key on the handle throws a `TypeError` that names the file.
  The bounds are `data-fdy-app-sidebar-min` and `data-fdy-app-sidebar-max` in px, default 192 and
  480 (`sidebarMin`, `sidebarMax`). The handle is hidden while the nav is collapsed or floating. The width is
  written as `--fdy-app-sidebar-w` on the root. A bubbling `fdy-app-resize` event (`detail {width}`, `null`
  after a reset) reports a change once it settles: a key press, a reset, a placed lift, or the end of a drag, and a drag or
  a placed lift only if the width changed. Home at the minimum, or a double-click while no width is set on the root, report
  nothing. The kit stores nothing: keep the width and hand it back with `FreedayAppShell.setWidth(root, px)`
  (`null` resets), or bind `sidebarWidth`. `setWidth` throws a `TypeError` for a string or a number that is
  not finite, and clamps a number outside the bounds, reporting the clamped value. The handle is named
  `Resize navigation`; `data-fdy-text-resize` on the root changes it (`resizeLabel`, Blazor `ResizeLabel`). A
  handle you write inside the root yourself is used as written, and it may hold children such as a grip
  icon. The kit inserts a handle only at init, so set `data-fdy-app-resizable` before then, or write the
  handle in the markup; setting the attribute later adds none. Restyle the handle with the resizer look
  knobs or `.fdy-resizer--accent` (see Pane resizer), never by reaching into `.fdy-app__resizer::after`.

## Pane resizer: `.fdy-resizer` (`#150`)

A drag handle on any edge of a pane: a list beside a detail, an artifact panel beside a chat, a console
under an editor. It sits as a flex or grid item next to the pane it resizes and takes no room. The hit area
is `--target-min` (24px) wide and covers only the start of the item after the handle, so a scrollbar on the
pane before it stays clickable. Controls in that item need at least 24px of padding from the edge, or the
handle takes their clicks there.

```html
<div class="chat-split">                    <!-- display:flex; the panel reads var(--art-w, 420px) -->
  <section class="chat">…</section>
  <div class="fdy-resizer" data-fdy-resizer aria-controls="art"
       data-fdy-resizer-edge="left" data-fdy-resizer-var="--art-w"
       data-fdy-resizer-min="320" data-fdy-resizer-max="720"></div>
  <aside id="art" class="art" aria-label="Artifact" style="width:var(--art-w, 420px)">…</aside>
</div>
```

- **Edge.** `data-fdy-resizer-edge` names the pane edge the handle sits on. `left` and `right` make a
  vertical splitter (`col-resize`), `top` and `bottom` a horizontal one (`row-resize`). The stylesheet reads
  it, so the axis is right before any script runs.
- **Look.** Four knobs, read by `.fdy-resizer` and the shell's `.fdy-app__resizer` alike, so one setting
  restyles both: `--fdy-resizer-color` (the line, default `--color-control-border`), `--fdy-resizer-w` (its
  thickness, default `--bw`), `--fdy-resizer-band` (a band behind the line, default `transparent`) and
  `--fdy-resizer-ring` (the focus ring, default `--focus-ring`). Line and band are painted on hover, on focus
  and while a drag runs (`.fdy-resizer--resizing`). An app that sets its own band owns the contrast of the
  line and the ring against it.
- **Accent.** `.fdy-resizer--accent` paints the line and the focus ring in `--color-primary-strong` over a
  `--color-primary-soft` band; the plain focus ring would fall to 2.98:1 over the lime band. It only sets the
  knobs, which inherit, so put it on a handle, on `.fdy-app` for the shell handle, or on the root element for
  every handle on the page.
- **Size.** `freeday-resizer.js` writes the custom property named in `data-fdy-resizer-var` (it must start
  with `--`) on the handle's parent, in px. The parent is the element both the container and the pane can
  read; give the default size as the property's fallback in the pane's CSS. The current size is the border
  box of the pane `aria-controls` names: its width for `left` and `right`, its height for `top` and
  `bottom`.
- **Bounds.** `data-fdy-resizer-min` and `data-fdy-resizer-max` in px, default 192 and 480. They are read on
  every use, so change them whenever you like; the ARIA values follow.
- **Input.** A drag writes the size on every move. A click or tap that moves 3px or less lifts the handle
  instead: it takes focus and carries `data-lifted`, and the edge follows a mouse or pen until the next primary
  press, which places the edge at that point. That press is swallowed, so a link or button under it does not
  fire. A press back where the handle was at the lift, Escape, or focus leaving the handle cancels the lift and
  restores the size. A press within the handle's own 24px counts as that press back, so growing toward the
  handle's side by less than that takes a key or a second step. A press with a button other than the primary
  one is not placed, and one that moves focus away cancels like any blur. A finger has no hover, so a tap lifts and the next tap places. A lifted handle paints the band, the line and the focus ring on every input, whether or not the browser shows `:focus-visible` after the tap or click that lifted it. This is the single-pointer
  way to resize that WCAG 2.5.7 asks for. The arrow keys of the splitter's axis move the handle 16px, and the
  pane grows when the handle moves away from it: on a `left` handle ArrowLeft grows the pane, on a `bottom`
  handle ArrowDown does. Home goes to the minimum, End to the maximum, and an arrow, Home or End during a lift
  ends it at the new size. A double-click removes the property, which gives the stylesheet's default back.
  Enter does nothing.
- **Event.** A bubbling `fdy-resize` on the handle, `detail {size}` (`null` after a reset), reports a size
  once it settles: a key that changed it, the end of a drag or a placed lift that changed it, or a reset that removed a
  property. It never fires per pointer move. The kit stores nothing: keep the size and hand it back with
  `FreedayResizer.setSize(handle, px)`, which clamps a number, removes the property for `null`, throws a
  `TypeError` for anything else, and reports nothing.
- **ARIA.** The enhancer sets `role="separator"`, `tabindex="0"`, `aria-orientation`, `aria-valuemin`,
  `aria-valuemax` and `aria-valuenow`. A handle without `aria-label` or `aria-labelledby` is named
  `Resize panel`; `data-fdy-text-resize` on the handle changes that.
- **Text.** A lift speaks in a polite live region: `Click where the edge should go, or press Escape to
  cancel.`, then `Size {px} pixels.` or `Resize cancelled.`. Change them with
  `data-fdy-text-resize-lifted`, `data-fdy-text-resize-placed` and `data-fdy-text-resize-cancelled` on the
  handle. A handle that is hidden or removed during a lift ends it without a word.
- **Errors.** A handle throws a `TypeError` naming the attribute when `aria-controls` names no element, the edge
  is not one of the four, or the property does not start with `--`. The pane is looked up by its id on every
  use, so a pane your framework replaces under the same id keeps working, and a key, a drag or `setSize` after
  the pane is gone throws the same `TypeError`.
- **Late markup.** `FreedayResizer.init(root)` and `FreedayResizer.initAll(root)` run the same scan: every
  `[data-fdy-resizer]` inside `root` (and `root` itself), bound once, each marked `data-fdy-resizer-ready`.
  `init` throws on the first misconfigured handle. `initAll` reports each bad handle through `reportError` and
  goes on, so one bad handle does not stop the page-wide scan.

### Typed wrapper: `<FdyResizer>`

Renders the handle only; place it between your panes, and give the pane its default size as the property's
fallback. Vue (`v-model:size`) and React (`size` + `onSizeChange`) render the handle without the raw hook and
drive it through `adapters/core/resizer.js` with the enhancer's rules, so they need no enhancer import. Blazor
(`@bind-Size`) renders the raw hook above and binds `freeday-resizer.js`.

```vue
<FdyResizer controls="art" edge="left" property="--art-w" :min="320" :max="720" v-model:size="artWidth" />
```

```tsx
<FdyResizer controls="art" edge="left" property="--art-w" min={320} max={720} size={artWidth} onSizeChange={setArtWidth} />
```

```razor
<div class="chat-split">
    <section class="chat">…</section>
    <FdyResizer Controls="art" Edge="FdyResizerEdge.Left" Property="--art-w" Min="320" Max="720" @bind-Size="_artWidth" />
    <aside id="art" class="art" aria-label="Artifact">…</aside>
</div>
```

The size is reported when it settles: a key, the end of a drag, a placed lift, and `undefined` (Blazor `null`) after a
double-click reset. A size outside the bounds is clamped when it is applied, and the clamped value is reported
back. A changed `min` or `max` updates the ARIA values and leaves a stored size as it is. The `data-fdy-text-resize-*` attributes reach the handle: as attributes in Vue, as props in React, and as `LiftedText`, `PlacedText` and `CancelledText` in Blazor. An empty `controls`, an
unknown or unset `edge`, or a `property` without `--` throws an `Error` in Vue and React and an
`ArgumentException` in Blazor, naming it.

### Props — `<FdyResizer>`

Vue (`v-model:size`) · React (`size` + `onSizeChange`).

| Prop | Type | What it does |
|---|---|---|
| `controls` | `string` | The id of the pane the handle resizes. Required. |
| `edge` | `'left' \| 'right' \| 'top' \| 'bottom'` | The pane edge the handle sits on. Required. |
| `property` | `string` | The custom property the size is written to, on the handle's parent. Starts with `--`. Required. |
| `min?` | `number` | The smallest size in px. Default 192. |
| `max?` | `number` | The largest size in px. Default 480. |
| `size?` | `number` | The size in px; `undefined` is the stylesheet's default. Vue: `v-model:size`. |
| `onSizeChange?` | `(size: number \| undefined) => void` | React. The size settled. Vue emits `update:size`. |
| `label?` | `string` | The handle's accessible name. Default `Resize panel`. |
| `accent?` | `boolean` | Adds `fdy-resizer--accent`. |
| `id?` | `string` | React. Lands on the handle. |

### Parameters — `<FdyResizer>` (Blazor)

| Parameter | Type | What it does |
|---|---|---|
| `Controls` | `string` (`[EditorRequired]`) | The id of the pane the handle resizes. |
| `Edge` | `FdyResizerEdge` (`[EditorRequired]`) | `Left`, `Right`, `Top` or `Bottom`: the pane edge the handle sits on. |
| `Property` | `string` (`[EditorRequired]`) | The custom property the size is written to, on the handle's parent. Starts with `--`. |
| `Min` | `int` | The smallest size in px. Default 192. |
| `Max` | `int` | The largest size in px. Default 480. |
| `Size` | `int?` | The size in px; `null` is the stylesheet's default. Bind with `@bind-Size`. |
| `SizeChanged` | `EventCallback<int?>` | The size settled. |
| `Label` | `string` | The handle's accessible name. Default `Resize panel`. |
| `Accent` | `bool` | Adds `fdy-resizer--accent`. |
| `LiftedText` | `string?` | The sentence a lift says (`data-fdy-text-resize-lifted`). `null` keeps the English default. |
| `PlacedText` | `string?` | The sentence a placed edge says (`data-fdy-text-resize-placed`); `{px}` is the size. `null` keeps the English default. |
| `CancelledText` | `string?` | The sentence a cancelled lift says (`data-fdy-text-resize-cancelled`). `null` keeps the English default. |

## Standalone frame — `.fdy-standalone`
The frame for a screen that lives outside the app shell: sign in, sign up, a password reset or its
expired link, maintenance, a 404 for someone not signed in. One `.fdy-standalone__panel`, centred on
the shell's ground, at most `26rem` wide, with the page gutter around it on a phone.

```html
<main class="fdy-standalone">
  <div class="fdy-standalone__panel">
    <form class="fdy-card" data-fdy-validate>
      <div class="fdy-card__body">…</div>
    </form>
  </div>
</main>
```

- The panel holds whatever the screen is: a `.fdy-card` with a form, or a `.fdy-state` for an error
  page. Brand marks above it are yours.
- A panel taller than the screen makes the frame grow, so the panel starts at the top and the page
  scrolls. A phone with its keyboard up needs exactly that. A frame with a fixed height would
  centre the panel past the top edge, where no scroll can reach its first field.
- Its height is `100dvh` after a `100vh` fallback, so the iOS toolbar does not cover the bottom and
  an engine without `dvh` still gets a full-height frame.
- [`docs/screen-states.md`](docs/screen-states.md) lists which screens need it and what each one
  must tell the user.

## Page composition — `.fdy-page`
Vertical section rhythm (`--space-8` between children). Assemble every screen from these; they
carry the doctrine in markup.

- `.fdy-page` is the screen body
- `.fdy-page__header` holds `.fdy-page__heading` (eyebrow + page title + `.fdy-page__desc`) on the
  left, `.fdy-page__actions` (**one** primary button) on the right. The actions stay beside the heading
  while the heading keeps at least `--fdy-page-heading-min` (default `16rem`), and drop to a line of their
  own below that. They sit on the bottom edge, so a labelled `.fdy-field` among them lines its control up
  with the button beside it (`#147`).
- `.fdy-page-section` is a region: `.fdy-page-section__head` + body, `--space-4` rhythm
- `.fdy-toolbar` is a horizontal control row; `__spacer` (flex filler), `__search` (capped width).
  It is `align-items:center`, so it is for **bare** controls. A `.fdy-field` with a *visible* label
  sits half a label-height low in it, so labelled fields belong in `.fdy-filterbar`
  (`align-items:flex-end`). In a toolbar, hide the label with `.fdy-visually-hidden`.
- `.fdy-stats` is a KPI grid of `.fdy-stat` (`__label` `__value` `__meta` `__status` `__meter`). Deliberately **not**
  cards. `.fdy-stats--boxed` for one shared surface with dividers; `.fdy-stats--inline` for a strip
  that **hugs its numbers** instead of spanning the row, which is what a page header wants.
  `__meta` is a line of text and wraps like one, so it may mix plain text, `<span>`s, a badge and an
  inline `.fdy-icon`.
  `__status` is a status line (usually a `.fdy-status`); in `.fdy-stats--boxed` it sits on the tile's
  floor so a row's status lines line up. `__meter` goes on a `.fdy-meter` (see Level) and spaces it from
  the lines above.
- **The value's size is one token, `--fdy-stat-value-size`** (default `--text-3xl`). Set it on `.fdy-stats`
  or any ancestor, for a page where a heading above the stats must stay the largest text. In the default
  grid it is the largest the fluid value grows to (the value still shrinks in a narrow tile); on a
  standalone `.fdy-stat` it is the size. A size below `--text-xl` is honoured too. Overriding
  `.fdy-stat__value` directly loses to the fluid rule's selector, so use the token.
- **A `.fdy-stat` in the default grid is size-contained, and that constrains what you may override.**
  It carries `container-type:inline-size` — that is what gives `__value` its fluid type — and
  inline-size containment means the tile contributes **no intrinsic width**. Two consequences, and
  re-tracking the grid hits both at once:
  - Content-based track sizing cannot work: `auto`, `max-content`, `min-content` and `minmax(0, …)`
    all resolve to a **zero** track. The default `minmax(11rem, 1fr)` floor is not a style choice,
    it is the only thing giving these tracks a size, so **any `grid-template-columns` override needs
    an explicit floor of its own**.
  - `justify-items` must stay `stretch`. A non-stretched grid item is sized to its (zero)
    contribution, so `start` collapses the tile to nothing **even when the track is correctly wide**.

  Use `--inline` rather than working around either: it drops the container, so its tiles size to
  their own content, and its `__value` keeps the flat `--text-3xl`. A hugging track is never the
  narrow track the fluid type exists for.

```html
<div class="fdy-page">
  <header class="fdy-page__header">
    <div class="fdy-page__heading">
      <p class="fdy-eyebrow">Sales</p>
      <h1 class="fdy-title-page">Invoices</h1><!-- <h2> inside .fdy-app: the topbar title is the <h1> -->
      <p class="fdy-page__desc">Every invoice issued this period.</p>
    </div>
    <div class="fdy-page__actions"><button class="fdy-btn">New invoice</button></div>
  </header>

  <section class="fdy-page-section">
    <div class="fdy-stats">
      <div class="fdy-stat">
        <span class="fdy-stat__label">Outstanding</span>
        <span class="fdy-stat__value">1,240<small> M</small></span>
        <span class="fdy-stat__meta">12 invoices</span>
      </div>
    </div>
  </section>

  <section class="fdy-page-section">
    <div class="fdy-page-section__head">
      <h2 class="fdy-title-section">All invoices</h2>
      <div class="fdy-toolbar"><!-- filters, actions --></div>
    </div>
    <!-- component: table, cards, chart… -->
  </section>
</div>
```

### Document columns — `.fdy-page__columns`

A record or form page with side rails: `__lead` on the left for the record's identity (avatar,
number, status), `__main` for the sections, `__aside` on the right for the summary (totals, what
happens next). The column widths follow which rails are **present**, so no screen picks them:

| Children | From `md` | From `lg` |
|---|---|---|
| `__main` | one column | one column |
| `__main` + `__aside` | 8 / 4 | 8 / 4 |
| `__lead` + `__main` | 3 / 9 | 3 / 9 |
| `__lead` + `__main` + `__aside` | rails stacked on the left, main on the right | 3 / 6 / 3 |

- A rail hidden by one of the kit's display utilities (`.fdy-hide-below-lg`, `.fdy-hide-above-md`,
  `.fdy-hidden` and the rest) is **not present** at the widths where it is hidden, so `__main` takes
  its track. A master-detail screen can keep its detail pane in the page with `.fdy-hide-below-lg`
  and get a full-width register between `md` and `lg`. A rail hidden any other way still counts.
- Below `md` everything stacks, and **the summary rail comes first**. Last, it would sit under
  every section, and the button in it with it.
- From `md` each rail is **sticky and scrolls on its own**: the total and the status stay in view
  while `__main` scrolls with the page, and a rail taller than the screen scrolls inside itself
  instead of hanging its end off the bottom. The exception is both rails sharing the left column
  (between `md` and `lg`): two sticky rails in one column would slide over each other, so there they
  scroll with the page.
- Inside `.fdy-app` the rails stick below the topbar. Set `--fdy-page-sticky-top` on the columns or
  an ancestor if your header is taller.
- A rail's box starts `--space-1` early on every side, room for a focus ring that a scrolling box
  would otherwise clip. Its content still lines up with `__main`.
- Put `.fdy-dl--grid` in a rail as is: it measures the rail, not the window, so it stays one column.

```html
<div class="fdy-page__columns">
  <aside class="fdy-page__lead" aria-label="Record">…</aside>
  <div class="fdy-page__main">…sections…</div>
  <aside class="fdy-page__aside" aria-label="Summary">…</aside>
</div>
```

### Record actions — a form's `.fdy-page__actions`

A document or master form carries more than one button: its own actions (Print, Send, Cancel
document, Copy from…) and Save. Without a rule the row grows with every module, reflows at tablet
width and pushes Save off the end, and two screens with the same actions order them differently.
The kit's rule, in this fixed order:

1. **Find | New** as one `.fdy-btn-group`, ghost. Hide New on the create screen itself: a button
   that navigates to the screen you are on appears to do nothing.
2. **At most two** of the form's own actions inline, ghost, in the order they are declared.
3. **More**: an `.fdy-menu` holding every other action, in the **same declared order**. A
   destructive item keeps `.fdy-menu__item--danger`: an action that loses its colour on the way
   into a menu is one the reader no longer recognises. Keep each action's test hook the same
   whether it is inline or in the menu.
4. **Save**, last, the **only** solid button on the row. Never green: green says something already
   succeeded.

```html
<div class="fdy-page__actions">
  <div class="fdy-btn-group" role="group" aria-label="Records">
    <a class="fdy-btn fdy-btn--ghost" href="/orders">Find</a>
    <a class="fdy-btn fdy-btn--ghost" href="/orders/new">New</a>
  </div>
  <button class="fdy-btn fdy-btn--ghost" type="button">Print</button>
  <button class="fdy-btn fdy-btn--ghost" type="button">Send</button>
  <div class="fdy-menu-wrap" data-fdy-menu>
    <button class="fdy-btn fdy-btn--ghost" type="button" aria-haspopup="menu" aria-expanded="false">More</button>
    <ul class="fdy-menu fdy-menu--end" role="menu" hidden>
      <li role="none"><button class="fdy-menu__item" role="menuitem">Copy from quotation</button></li>
      <li role="none"><button class="fdy-menu__item fdy-menu__item--danger" role="menuitem">Cancel document</button></li>
    </ul>
  </div>
  <button class="fdy-btn" type="submit" form="order-form">Save</button>
</div>
```

Ask before a destructive action with `Freeday.confirm({ tone: 'danger', … })`.

## Type roles & text
One role per level of hierarchy. Never re-use a card title for a page title.

| Class | Element | Use |
|---|---|---|
| `.fdy-eyebrow` | `<p>` | Small uppercase label above a title. Optional. |
| `.fdy-title-page` | `<h1>` · `<h2>` in a shell | One `<h1>` per screen. Standalone page: `<h1>`. Inside `.fdy-app`, the topbar's `.fdy-app__title` is already that `<h1>`, so the page title steps down to `<h2>` — as `docs/reference-screen.html` does. |
| `.fdy-title-section` | `<h2>` | A region inside the page. |
| `.fdy-title-card` | `<h3>` | A title inside a card or row (`.fdy-card__title` is equivalent). |
| `.fdy-text-muted` · `.fdy-text-subtle` | any | Secondary / tertiary text colour. |
| `.fdy-text-caption` | `<p>` | Small muted text: timestamps, help. |
| `.fdy-text-success` · `.fdy-text-warning` · `.fdy-text-danger` | any | Inline text that carries **state** — a sentence, not a status. Use when a badge is wrong (it is prose) and an alert is wrong (it is one line inside a row): "Amount changed from X to Y", "No approver assigned". **Do not stack two colour roles** (`.fdy-help.fdy-text-warning`): both are single classes, so the one that happens to come later in the stylesheet wins — put the state class on its own element, and use `.fdy-help--error` for help text. |
| `.fdy-icon` | `<svg>` or a wrapper | Icon box: `1em` square, `flex:none`, so the glyph tracks the text beside it at every scale. As a wrapper it centres its svg, so an icon that sizes itself stays in the middle. The kit ships no paths — bring your own, use the box. |
| `.fdy-mono` | any | Tabular/monospace data (codes, amounts, ids). |
| `.fdy-link` · `.fdy-link--muted` | `<a>` (a router's link component renders one), or a `<button>` for a control that changes app state and has no URL, such as "Back" in a narrow master-detail (the button box is reset, so it sits flush with the text around it) | A text link, in a sentence or a table cell. A bare `<a>` already looks like `.fdy-link`; the class sets the underline the same way in every browser. `--muted` is for a column of names that each open their own record (accounts in a balance sheet, each linking to its ledger): text ink with a muted underline, primary on hover. Both keep the underline at rest, so a link is never told apart by colour alone. |

**A link goes somewhere; a button does something.** If activating it changes the URL, or would make
sense opened in a new tab, it is an `<a>` with `.fdy-link`, or a whole row as
`<a class="fdy-list__row">`. If it saves, deletes, opens a dialog or toggles a state, it is a
`<button>`, and `.fdy-btn--text` is the one that looks like text.

## Utilities
`.fdy-hidden` · `.fdy-visually-hidden` (screen-reader-only) · `.fdy-list-reset` (strip native
bullets/indent from a semantic list, needed when your utility framework's preflight is off) ·
`.fdy-divider` (+`--vertical`) · `.fdy-kbd`.

**The `hidden` attribute hides any kit element**, including a `.fdy-btn`, an alert or a flex row.
The browser's own `display:none` for `[hidden]` loses to any class that sets `display`, so the base
layer restates it with `!important`. `hidden="until-found"` is left to the browser, which keeps it
findable with find-in-page.

Responsive display: `.fdy-hide-below-sm|md|lg` · `.fdy-hide-above-sm|md|lg`. These are `display:none`, so
what they hide leaves the accessibility tree as well. Never put one on a heading: a page whose `<h1>`
is hidden below a width has no `<h1>` there. A title that must not be painted takes
`.fdy-visually-hidden`, which a screen reader still reads.
Breakpoints (min-width): `sm` 600 · `md` 960 · `lg` 1280 · `xl` 1920, importable as
`import { breakpoints } from '@cahyo-dimas/freeday/breakpoints'`.

**Two widths in that object are not ramp steps**, and each is the one to use when your rule has to
fire with a kit rule. Aligning either to the nearest ramp step leaves a band of broken widths, in
which the kit has already switched and your app has not:

| | px | Governs | Aligning to the ramp instead breaks |
|---|---|---|---|
| `breakpoints.nav` | 721 | `.fdy-app` switches the sidebar from off-canvas drawer to static column — and `.fdy-app__main`'s padding step and `.fdy-bottomnav` ride the same width | 721–959px, if you use `md`: sidebar already static while your script still treats it as an overlay |
| `breakpoints.filterbar` | 640 | `.fdy-filterbar` stacks every field full-width | 600–640px, if you use `sm`: fields already stacked while your rule still caps the `--w-grow` one, so it sits visibly narrower than the fields under it |

**In CSS, import the breakpoints instead of retyping them.** `@media` cannot read a custom property,
so there is no `--breakpoint-*` token and never will be; `@cahyo-dimas/freeday/media` answers it the
only way CSS can, as a `@custom-media` sheet:

```css
@import '@cahyo-dimas/freeday/media';           /* once, above the rules that use it */

@media (--fdy-filterbar-stacked) { .page-filters > .fdy-field--w-grow { max-width: none } }
@media (--fdy-nav-drawer)        { .page-banner { padding-inline: var(--space-5) } }
```

Declared: `--fdy-below-sm|md|lg|xl` and `--fdy-from-sm|md|lg|xl` (the ramp, matching the utilities
above), plus `--fdy-nav-drawer` / `--fdy-nav-static` and `--fdy-filterbar-stacked` for the two
widths in the table. It is **opt-in**: `@custom-media` is a PostCSS transform
(`postcss-custom-media`, included in `postcss-preset-env`), so an app that runs PostCSS — anything on
Vite already does — gets it, and an app that does not keeps writing literals exactly as before. The
sheet carries no rules, so importing it costs nothing at runtime, and it is deliberately not part of
`freeday.css` or `freeday.bundle.css`.

**Visual style: `data-style="soft | glass"`.** `soft` is the default and the look the kit has always
had; `glass` frosts the **raised** surfaces — card, modal, drawer, menu, appbar, the app shell's
sidebar and topbar. Set it wherever `data-theme` goes, and `[data-style="soft"]` is a real rule, so a
region can opt back **out** of a glass root.

```html
<html data-style="glass">
<section data-style="soft"><!-- this region stays flat --></section>
```

It frosts `--color-surface-raised`, **never `--color-surface`** — that token is also the fill of
inputs, chips, table cells and frozen columns, and a translucent frozen column shows the rows
scrolling underneath it. Components carry no `[data-style]` selector of their own; they read three
knobs that are no-ops under `soft`: `--color-surface-raised`, `--surface-filter` (the
`backdrop-filter` value) and `--surface-inset` (a hairline top edge, chained onto the panel's
shadow). A component that cannot follow the axis through those is reporting a **missing token**, not
asking for a rule.

**How transparent glass may be is decided by the contrast gate, not by taste.** Below `.82` in light
and `.90` in dark, muted text and `primary-strong` stop clearing 4.5:1 once the panel is composited
over an arbitrary ground — measured, and asserted against the two extremes (over black and over
white) rather than against the kit's own page colour, which is close enough to the panel's own
lightness that a panel four times more transparent still passed. So glass here is a **subtle** frost:
the effect people actually see comes from the blur, not from the alpha. Put a photo or a gradient
behind a panel and the promise still holds; that is what "over any ground" buys.

**Theme preference: `FreedayTheme` / `useTheme()`.** The light/dark switch, ready made. One choice
per device, `'light'`, `'dark'` or `'system'`, stored in `localStorage` and applied to `<html>`.
`'system'` removes `data-theme`, so the tokens follow the OS and an OS switch repaints the page
without a reload.

| | Vue / React | Blazor | Anything else |
|---|---|---|---|
| read | `useTheme()` → `theme`, `resolved` | `FreedayBlazor.getTheme()`, `getResolvedTheme()` | `FreedayTheme.get()`, `.resolved()` |
| change | `setTheme(t)`, `toggleTheme()` | `FreedayBlazor.setTheme(t)`, `toggleTheme()` | `FreedayTheme.set(t)`, `.toggle()` |

- **Label the button from `resolved`, not `theme`.** `resolved` is what is on screen; `theme` is
  `'system'` until someone chooses. `toggle` flips what is on screen, so the first press always
  changes it.
- **Every caller shares one preference.** Two toggles in two shells stay in step, through
  `fdy-theme-change` (detail `{ theme, resolved }`).
- **A region with its own `data-theme` in markup keeps it**, because a subtree's attribute beats the
  document's. To hand it to the preference, pass its ref (`useTheme(regionRef)`) or call
  `FreedayTheme.attach(el)`, which returns a detacher. Under `'system'` that removes the fixed value.
- `useTheme()` loads the core itself; no `import '@cahyo-dimas/freeday'` is needed for it.
- **Apply the stored choice before first paint** with this line as the first script in `<head>`.
  Without it the kit still applies the choice once it loads, but the page shows the default for a
  moment first:

```html
<script>try{var t=localStorage.getItem('fdy-theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>
```

**Neutral: `data-neutral`.** Three options for every grey in the kit (surfaces, borders, text
inks, the chart grid, and the `noir` palette): `slate` (the default, and what you get with no
attribute), `grey` (no hue) and `stone` (warm). Each shade keeps the lightness of the slate shade
with the same number, and every option is contrast-gated in both themes and under all 18 palettes.
Set it on `<html>`; on a region, only together with `data-theme`, because a bare wrapper takes the ink but not the surfaces (`USAGE.md` §5b).

```html
<html data-neutral="stone" data-primary="noir">
```

**Primary palette: `data-primary`.** 18 options — `azure` (the default, and what you get with no
attribute) · `sky` `blue` `indigo` `violet` `purple` `fuchsia` `pink` `rose` · `orange` `amber`
`yellow` `lime` `green` `emerald` `teal` `cyan` · `noir`. Set it on `<html>`. To re-brand one
region, put it on that region together with `data-theme`: the palette only reaches the semantic
tokens where `data-theme` re-declares them. On a bare wrapper it half-applies: the label ink
moves but the fill does not, so never do that. An inverted island (`data-theme` on a region) in an
app with a non-default look repeats `data-primary` and `data-neutral` beside its `data-theme`.

```html
<html data-primary="emerald" data-theme="dark">
```

A palette redefines an eight-shade **alias ramp**, never the semantic tokens. Which shade is the
fill, which is hover, which is the soft wash is stated once in the token source, so a palette cannot
disagree with the others about what "primary" means — and `--color-primary`, `--color-primary-hover`,
`--color-primary-soft`, `--color-primary-border`, `--color-primary-strong` and `--focus-ring` all
follow, in both themes, with nothing to wire.

**Every palette is contrast-gated, and two carry an exception the gate forced.** All 18 are asserted
in both themes for the label on a primary fill (AA 4.5), the fill against the surface and the focus
ring (1.4.11, 3:1), and `primary-strong` on its soft wash over all three surfaces. Three results
worth knowing, because they look like mistakes otherwise: `yellow` uses a **darker** fill in light
than the other palettes (at its natural shade it is 2.94:1 on white — below the floor for a UI
fill), and takes a **white** label there while every other warm palette takes a dark one; `indigo`
and `violet` shift one step lighter in dark, because at their mid shade neither white nor near-black
reaches 4.5:1. `noir` is not a hue at all — it re-points the alias ramp at the neutral ramp, so
"primary" becomes near-black in light and near-white in dark.

**Deep fill: `data-primary-fill="deep"`.** For a white label on a darker fill, in the light theme
only. The fill, hover, active and strong ink move one shade down the palette's ramp (fill 700,
hover/active/strong 800, focus ring 700), and the label becomes the palette's measured `onDeep` ink,
which is white for all 18 palettes (lowest: lime, 4.99:1). The soft wash does not change, and the
dark theme keeps its normal values. Set it beside `data-primary`, on `<html>` or on a region, and on
a region only together with `data-theme` and `data-primary` on the same element. A bare wrapper
applies deep's light values in every theme, so under any dark theme (an ancestor's or the OS's) its fill
and strong ink are wrong. Noir is the odd one: its deep fill (neutral-800) is lighter than its standard
fill (neutral-900).

Density: `data-density="compact"` works on `<html>` **or any wrapper**, because the selector is a bare
`[data-density="compact"]` over inheriting custom properties, so one screen can be dense while the
rest of the app is not. `data-density="comfortable"` is a real rule too, so the reverse also works:
a compact root with one region opted back out (shared chrome that must match a sibling product).
`data-density="touch"` is the third value: 2.75rem (44px) controls, for an app used standing up or on
the move. It sets only the control height, so a touch region inside a compact one keeps compact
spacing; put `touch` on a comfortable ancestor to avoid that. `comfortable` resets it too.

---

# Actions

## Button — `.fdy-btn`
**The base class is already the primary action.** Use it once per screen. `--primary` means
something only with `--ghost`: `fdy-btn--ghost fdy-btn--primary` is the accent ghost: primary ink
on the neutral edge, with a primary-soft fill and a primary border on hover. On the solid
button it changes nothing.

- Modifiers: `--ghost` `--primary` (with `--ghost` only) `--danger` `--success` `--neutral` `--text` `--icon` (square, icon-only) `--sm` `--lg`
- **Ghost is neutral.** `--ghost` inks with `--color-text` on `--color-surface`, edged with
  `--color-border-strong`, and hovers to `--color-surface-2`, so the accent stays on the one primary
  action. Pressed (`aria-pressed="true"`) keeps the accent. `fdy-btn--ghost fdy-btn--primary` is the
  accent ghost of 3.x, for the place an accent ghost is meant. Combining `--primary` with
  `--danger` or `--success` is not supported.
- Parts: `.fdy-btn__icon` (wraps the `<svg>`) · `.fdy-btn-group` (segmented row, `role="group"` +
  `aria-label`)
- **Stacked group:** `.fdy-btn-group--stack` turns the group into a full-width column with the same
  joined borders. Use it for picking one of a few options with a thumb on a phone (a payment method,
  which item was delivered), where a row of three names clips at 375px, a `.fdy-chip--choice` is too
  small to hit standing up, and a combo costs two taps for three options. Pair it with `--lg`
  buttons and `aria-pressed`, and keep exactly one pressed; the app owns which one.
- **Toggle / segmented:** `aria-pressed="true"` gives a real pressed state (soft primary fill on
  `--ghost`/`--text`, an inset-sunk gradient on the solid button). No extra class: `aria-pressed`
  is already the right attribute, and it is what turns `.fdy-btn-group` from a joined row into a
  complete segmented control.
- A11y: `--icon` **requires** `aria-label`. Use `<button type="button">` unless it submits.

```html
<button class="fdy-btn"><span class="fdy-btn__icon"><!--svg--></span>Save</button>
<button class="fdy-btn fdy-btn--ghost">Export</button>
<button class="fdy-btn fdy-btn--ghost fdy-btn--icon" type="button" aria-label="Settings">
  <span class="fdy-btn__icon"><!--svg--></span>
</button>

<div class="fdy-btn-group fdy-btn-group--stack" role="group" aria-label="Payment method">
  <button class="fdy-btn fdy-btn--ghost fdy-btn--lg" type="button" aria-pressed="true">Bank transfer</button>
  <button class="fdy-btn fdy-btn--ghost fdy-btn--lg" type="button" aria-pressed="false">Cash</button>
</div>
```

**Quiet destructive:** combine `--danger` with `--ghost` or `--text`. The ground stays quiet: red ink, and on
`--ghost` a faint red edge with no shadow. Hover adds a soft red wash. `.fdy-menu__item--danger` has always worked this way. Use it whenever Delete
shares a screen with the one primary action; a solid Delete beside Save is a second primary in all
but name.

**Cancel in a dialog is `--neutral`.** A grey fill (`--color-surface-3`) with the text colour, no edge,
no shadow, and no primary token anywhere, so it looks the same under every `data-primary`. Use it for
the answer that changes nothing (Cancel, Keep, Close) beside the dialog's action, and anywhere a
quiet button sits next to a red or green one. `--text` carries primary ink: beside Reject it reads as
a third colour, and under `amber` it turns brown-gold. `--ghost` is neutral but keeps an edge and a
shadow, so `--neutral` stays the quieter partner in a dialog footer. `Freeday.confirm()` renders its
reject button with `--neutral`.

**Approve is `--success`**, the twin of `--danger`: solid on its own, quiet with `--ghost` or
`--text`. The solid button presses green through `aria-pressed`; a quiet one takes the primary toggle
look every pressed ghost has, so a pressed state that must stay green needs the solid button. It exists because the base button follows the palette, and
an Approve that turns orange under `amber` reads as a warning. The label is `--color-on-success` on
`--color-success-btn` (green 700 in both themes, 5.02:1), both in the contrast gate.

```html
<div class="fdy-modal__footer">
  <button class="fdy-btn fdy-btn--neutral" type="button">Cancel</button>
  <button class="fdy-btn fdy-btn--ghost fdy-btn--danger" type="button">Reject</button>
  <button class="fdy-btn fdy-btn--success" type="button">Approve</button>
</div>
```

## FAB — `.fdy-fab`
Floating circular action. Modifiers: `--sm` `--accent` `--danger` `--extended` (pill with a label).
Always `aria-label` unless `--extended` carries visible text.

## Menu & split button — `.fdy-menu`
WAI-ARIA APG menu-button. Keyboard ↑/↓/Home/End/Esc handled by the enhancer.

- Wrapper: `.fdy-menu-wrap` (or `.fdy-btn-split` for a split button, with
  `.fdy-btn-split__toggle` as the second button) + `data-fdy-menu`
- List: `.fdy-menu` (`--end` puts the panel's **right edge on the trigger's right edge**, which is
  what a control parked in a page gutter needs; on a screen too narrow for that the panel slides
  back inside the viewport instead of hanging off the left edge), items `.fdy-menu__item`
  (`--danger`), separator `<hr class="fdy-menu__sep">`
- A11y: trigger gets `aria-haspopup="menu"` + `aria-expanded="false"`; `<ul role="menu" hidden>`;
  each `<li role="none">` wraps a `<button>` with `role="menuitem"`, `role="menuitemradio"` or
  `role="menuitemcheckbox"` (`#148`), the last two with `aria-checked`.
- Radios: a `<ul role="group" aria-label="…">` inside the menu holds one set, and outside any group the
  menu's radios are one set. Choosing a radio checks it, unchecks the rest of its set and closes the menu.
  A checkbox flips and keeps the menu open with focus on it. A menu that holds either gives every item a
  1rem check column, so the labels line up; the check is drawn in the item's own colour.
- Header (`#149`): `<li role="none" class="fdy-menu__header">` as the menu's first child holds free content,
  such as a name, an email and a role badge. It is not an item: the arrows skip it, and a click on it neither
  selects nor closes. Point the menu's `aria-describedby` at it, so a screen reader reads it once when the menu
  opens. Put no controls in it, because a menu's only focus stops are its items.
- Label (`#149`): `<span class="fdy-menu__label">` before a `<ul role="group">` in the same `<li role="none">`
  names the group through `aria-labelledby`. Its radios form one set, apart from the menu's other radios.
- Events, on the root, bubbling and cancelable, before anything changes: `fdy-menu-open` and
  `fdy-menu-close` (`detail.reason`: `trigger`, `key`, `escape`, `tab`, `outside`, `select`) and
  `fdy-menu-select` (`detail {item, role}`). Cancel one to refuse it. `FreedayMenu.open(root)` and
  `FreedayMenu.close(root)` apply a state and dispatch nothing; `FreedayMenu.init(root)` binds one root,
  also inside `data-fdy-ignore`, stamps `data-fdy-menu-ready` only outside one, and returns whether it found
  a trigger and a list. Items rendered after init work without another init.
- Tab hides the menu without moving focus: Shift+Tab lands on the trigger and Tab on what follows it. An
  item with `aria-disabled="true"` stays focusable and does nothing. A `[data-fdy-menu]` nested inside an
  item handles its own clicks and keys, and the outer menu ignores them.

```html
<div class="fdy-menu-wrap" data-fdy-menu>
  <button class="fdy-btn fdy-btn--ghost" aria-haspopup="menu" aria-expanded="false">Actions</button>
  <ul class="fdy-menu" role="menu" hidden>
    <li role="none"><button class="fdy-menu__item" role="menuitem">Edit</button></li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none"><button class="fdy-menu__item fdy-menu__item--danger" role="menuitem">Delete</button></li>
  </ul>
</div>
```

`.fdy-menu--end` is honoured on both of the paths an open menu can take. The stylesheet handles the
one where the panel stays in the flow, and the enhancer handles the other: it lifts the panel into
the top layer so it escapes any ancestor overflow clip, and positions it there with coordinates of
its own, so the modifier has to be read by `freeday-popover.js` too. An app reported what happens
when it is not. An account menu beside its avatar in a 24px gutter opened 20px further right than
the avatar and stopped 4px off the screen edge, and the app's own `translate` patch for it was keyed
to a constant inside the kit. For a control the kit does not ship, the same option is
`FreedayPopover.attach(panel, trigger, { align: 'end' })`.

A view menu with a radio group and a checkbox:

```html
<div class="fdy-menu-wrap" data-fdy-menu>
  <button class="fdy-btn fdy-btn--ghost" id="view-t" type="button" aria-haspopup="menu" aria-expanded="false">View</button>
  <ul class="fdy-menu" role="menu" aria-labelledby="view-t" hidden>
    <li role="none"><ul role="group" aria-label="Density">
      <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="true">Comfortable</button></li>
      <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="false">Compact</button></li>
    </ul></li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none"><button class="fdy-menu__item" type="button" role="menuitemcheckbox" aria-checked="false">Show warehouse</button></li>
  </ul>
</div>
```

An account menu with a header and a labelled group:

```html
<div class="fdy-menu-wrap" data-fdy-menu>
  <button class="fdy-btn fdy-btn--ghost" id="acct-t" type="button" aria-haspopup="menu" aria-expanded="false">Account</button>
  <ul class="fdy-menu" role="menu" aria-labelledby="acct-t" aria-describedby="acct-h" hidden>
    <li role="none" class="fdy-menu__header" id="acct-h"><strong>Ani Wijaya</strong> <span class="fdy-badge">Admin</span>
      <div class="fdy-text-muted">ani@example.com</div></li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none">
      <span class="fdy-menu__label" id="scope-l">Customer scope</span>
      <ul role="group" aria-labelledby="scope-l">
        <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="true">All customers</button></li>
        <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="false">My customers</button></li>
      </ul>
    </li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none"><button class="fdy-menu__item" type="button" role="menuitem">Sign out</button></li>
  </ul>
</div>
```

### Typed wrapper: `<FdyMenu>`
Vue (`v-model:open`, `@select`) · React (`open` + `onOpenChange`, `onSelect`) · Blazor (`@bind-Open`, `OnSelect`).
Each renders the markup above from `items`, with generated ids, a static `hidden` and `aria-checked` from the
items, and calls `FreedayMenu.init`, `open` and `close`. Vue and React render over the enhancer, so they need
`import '@cahyo-dimas/freeday'` once at app entry.

```vue
<FdyMenu v-model:open="sortOpen" :items="sortItems" @select="pickSort">
  <template #trigger>Sort</template>
</FdyMenu>
```

```tsx
<FdyMenu open={sortOpen} onOpenChange={setSortOpen} items={sortItems} onSelect={pickSort} trigger="Sort" />
```

```razor
<FdyMenu @bind-Open="_sortOpen" Items="SortItems" OnSelect="PickSort">
    <TriggerContent>Sort</TriggerContent>
</FdyMenu>
```

The app owns `checked`. A select reports the item's key; right after it, a radio or an action asks to close
through `open` / `onOpenChange` / `OpenChanged` whatever the app does with `items`, and a checkbox keeps the menu
open with focus on it. Leaving `open` unchanged refuses a request. A request for the value the app already holds
(a trigger click asking for `true` while `open` is still `true`, after the menu was hidden behind the app's back)
is applied directly, so the menu does not stay stuck. Tab closes the menu without being refused: the menu hides
where focus sits, Shift+Tab lands on the trigger and Tab on whatever follows the menu, and the app still hears
`false`. A typed item's `disabled` renders the native `disabled` attribute, which the arrows skip; raw markup may
use `aria-disabled="true"` instead, which keeps the item focusable and inert. A key appears once in the whole
menu, groups included: a repeated key, a separator or a group inside a group, or a group without a label throws an
`Error` in Vue and React and an `ArgumentException` in Blazor, naming the key or the group. Vue and React throw a
`TypeError` naming the missing import
when `window.FreedayMenu` is not loaded. Blazor throws an `InvalidOperationException` when `FreedayMenu.init`
returns `false` or a reported key matches no item, and an `ArgumentException` for an `Align` other than `"start"`
or `"end"`.

A header and a labelled group, typed (`#149`). The header is the `header` slot (Vue), the `header` prop (React) or
`HeaderContent` (Blazor). A group is a row `{ group, items }` (Blazor `FdyMenuItem.Group(label, items…)`), and its
radios form one set. Vue and React render the header only when the slot or node shows something; Blazor renders it
whenever `HeaderContent` is set.

```vue
<FdyMenu v-model:open="acctOpen" :items="acctItems" @select="pick">
  <template #trigger>Account</template>
  <template #header><strong>{{ user.name }}</strong> <span class="fdy-badge">{{ user.role }}</span></template>
</FdyMenu>
```

```tsx
const acctItems: FdyMenuRow[] = [{ group: 'Customer scope', items: scopeItems }, { separator: true }, { key: 'out', label: 'Sign out' }];

<FdyMenu open={acctOpen} onOpenChange={setAcctOpen} items={acctItems} onSelect={pick} trigger="Account"
         header={<><strong>{user.name}</strong> <span className="fdy-badge">{user.role}</span></>} />
```

```razor
<FdyMenu @bind-Open="_acctOpen" Items="AcctItems" OnSelect="Pick">
    <TriggerContent>Account</TriggerContent>
    <HeaderContent><strong>@_user.Name</strong> <span class="fdy-badge">@_user.Role</span></HeaderContent>
</FdyMenu>

@code {
    private IReadOnlyList<FdyMenuItem> AcctItems => new[]
    {
        FdyMenuItem.Group("Customer scope", ScopeItems),
        FdyMenuItem.Separator(),
        new FdyMenuItem("out", "Sign out"),
    };
}
```

`triggerDisabled` (Blazor `TriggerDisabled`) renders the trigger as a native disabled button: no click, no Tab stop,
no keys. When it turns on while the menu is open, the wrapper closes the menu and reports `false`. The menu would
otherwise stay open behind a dead trigger, and focus would leave the menu for the body. A menu the app opens behind a
trigger that is already disabled stays open. In Vue, attributes that are not props fall through to the root
`.fdy-menu-wrap`, so style the trigger with `triggerClass`, or with `:deep()` from a scoped style.

### Props — `<FdyMenu>`

Vue (`v-model:open`, `@select`) · React (`open` + `onOpenChange`, `onSelect`). The wrapper cancels every request except a close for `tab`, which the enhancer applies so focus leaves naturally, and applies the app's answer to the rest. It still reports `false` for that close.

| Prop | Type | What it does |
|---|---|---|
| `open` | `boolean` | Controlled: whether the menu is shown. |
| `items` | `FdyMenuRow[]` | The rows: an item `{ key, label, kind?, checked?, disabled?, danger? }` (`FdyMenuEntry`), a separator `{ separator: true }`, or a group `{ group, items }` (`FdyMenuGroup`, `#149`) whose `items` are items shown under the label `group`. `kind` is `'action'` (default), `'radio'` or `'checkbox'`. The ungrouped radios form one set and each group's radios form another. |
| `onOpenChange` | `(open: boolean) => void` | React. Vue emits `update:open`. |
| `onSelect?` | `(key: string) => void` | React. An item was chosen. Vue emits `select`. |
| `trigger` | `ReactNode` | React. Vue: the `trigger` slot. |
| `header?` | `ReactNode` | React. Free content at the top of the menu (a name, an email, a role badge), rendered only when it holds something; the menu's `aria-describedby` points at it. Vue: the `header` slot. It is not a focus stop, so it holds no controls. |
| `triggerLabel?` | `string` | Accessible name for the trigger button; needed when it shows only an icon. |
| `triggerClass?` | `string` | Classes for the trigger button. Default `fdy-btn fdy-btn--ghost`. |
| `align?` | `'start' \| 'end'` | Which edge of the trigger the menu lines up with. Default `'start'`. |
| `triggerDisabled?` | `boolean` | The trigger's native `disabled`: no click, no Tab stop, no keys. Turning it on while the menu is open closes the menu and reports `false`. Default `false`. |
| `renderItem?` | `(item: FdyMenuEntry) => ReactNode` | React. What sits inside an item button. Vue: the `item` slot (`{ item }`). Role, `aria-checked`, `tabindex` and the check column stay the wrapper's. |
| `id?` | `string` | React. Lands on the root element. |

### Parameters — `<FdyMenu>` (Blazor)

| Parameter | Type | What it does |
|---|---|---|
| `Open` | `bool` | Whether the menu is open. Bind with `@bind-Open`. |
| `OpenChanged` | `EventCallback<bool>` | The kit asks to open (`true`) or close (`false`). Leave `Open` as it is to refuse. |
| `Items` | `IReadOnlyList<FdyMenuItem>` (`[EditorRequired]`) | `new FdyMenuItem(key, label) { Kind, Checked, Disabled, Danger }`, `FdyMenuItem.Separator()`, and `FdyMenuItem.Group(label, items…)` (`#149`), whose items show under the label. `Kind` is `FdyMenuItemKind.Action` (default), `Radio` or `Checkbox`. A key appears once in the whole menu. |
| `OnSelect` | `EventCallback<string>` | An item was chosen, by its key. |
| `TriggerContent` | `RenderFragment?` | The trigger's content. |
| `TriggerLabel` | `string?` | Accessible name for the trigger; needed when `TriggerContent` is only an icon. |
| `TriggerClass` | `string` | Classes for the trigger button. Default `fdy-btn fdy-btn--ghost`. |
| `Align` | `string` | `"start"` (default) or `"end"`. |
| `TriggerDisabled` | `bool` | The trigger's native `disabled`. Turning it on while the menu is open closes the menu and raises `OpenChanged(false)`. |
| `ItemTemplate` | `RenderFragment<FdyMenuItem>?` | What sits inside an item button. |
| `HeaderContent` | `RenderFragment?` | Free content at the top of the menu, rendered whenever it is set; the menu's `aria-describedby` points at it. |

---

# Forms

## Field, label, input — `.fdy-field`
The field wrapper owns the vertical rhythm; `<label class="fdy-field">` when it wraps a single
native control, otherwise a `<div>` + explicitly associated label.

- `.fdy-field` (+ `--full`, which releases the width cap **wherever the field is**, and inside
  `.fdy-form-grid` also spans the row; widths `--w-sm` `--w-lg` `--w-xl` `--w-2xl` `--w-grow`
  inside `.fdy-filterbar`)
- **The field owns the width; the control in it follows.** `.fdy-field` caps at `22rem` so a lone
  field does not run the width of the page. `.fdy-form-grid` and `.fdy-filterbar` lift that cap,
  `.fdy-field--full` lifts it on one field anywhere, and so does any width you state yourself — and in every one of those cases the control (`.fdy-input`,
  `.fdy-input-group`, `.fdy-combo`, `.fdy-autocomplete`, `.fdy-cascade`, and the pickers) spans the
  field. So **size the field, never the control**: styling the control instead leaves the field
  wider than what is in it, and that dead space is invisible in the DOM — it reads on screen as a
  gap you did not write.
- **A single-column form is not a grid.** `.fdy-form-grid` pairs fields up the moment there is room,
  which is right for a document header and wrong for a settings pane, a login card, or a dialog at
  420px. Those are a plain flex column, and the way one says *"these fields fill me"* is
  `.fdy-field--full` on the fields — **not** a `max-width` override on the container. Both of this
  kit's own consoles wrote that override, once per form, before this modifier reached outside the
  grid.
- `.fdy-label` (+`--required`) · `.fdy-input` (+`--error`) · `.fdy-textarea` · `.fdy-help` (+`--error`, or its alias `--danger`)

**Grouped controls are a `<fieldset>`, not a new block.** Put `.fdy-field` on the fieldset and
`.fdy-label` on the legend. The kit already resets the UA border/padding and supplies the spacing:

```html
<fieldset class="fdy-field">
  <legend class="fdy-label">Working week</legend>
  <label class="fdy-check"><input type="checkbox"> Monday</label>
  <label class="fdy-check"><input type="checkbox"> Tuesday</label>
</fieldset>
```

**`.fdy-label--required` marks the label, not the accessibility tree.** The control already carries
`required`; the asterisk is painted through `::after` with CSS alt text, so a screen reader never
reads "star" after the label, which a `<span>` you have to remember to mark `aria-hidden`
cannot guarantee.
- `[readonly]` is styled on input/textarea: full contrast, focusable, copyable.

```html
<label class="fdy-field">
  <span class="fdy-label">Customer</span>
  <input class="fdy-input" aria-describedby="cust-help">
  <span class="fdy-help" id="cust-help">As printed on the document.</span>
</label>

<label class="fdy-field">
  <span class="fdy-label">Email</span>
  <input class="fdy-input" aria-invalid="true" aria-describedby="email-err">
  <span class="fdy-help fdy-help--error" id="email-err">Not a valid email address.</span>
</label>
```

**Which `type` does `.fdy-input` cover?** Every text-like type (`text` `email` `password` `tel`
`url` `search` `number`) themes identically. Two carry a native widget the kit does *not* override:

| Type | What the UA still draws | What to do |
|---|---|---|
| `search` | WebKit's clear (×) button, in OS colours | **Left alone on purpose** — it is the only way to empty the field. Want it themed, and want clearing to search again? Use [`data-fdy-search`](#search-box--data-fdy-search), which is `type="text"` with a clear button of its own. |
| `date` `time` `datetime-local` | the picker indicator glyph, and the whole native picker | Use `.fdy-datepicker` / `.fdy-timepicker` / `.fdy-datetimepicker` instead — the kit ships its own. |

`number` used to be a third: the UA spin buttons are unthemeable, so `.fdy-input[type="number"]`
now hides them and `[data-fdy-number]` below gives the affordance back.

## Input group — `.fdy-input-group`
Prefix/suffix addons around an input: text (`Rp`, `%`), a decorative icon
(`__addon--icon`), or an action button (`__btn`).

- `.fdy-input-group` · `__addon` (+`--icon`) · `__btn`

```html
<div class="fdy-input-group">
  <span class="fdy-input-group__addon">Rp</span>
  <input class="fdy-input" inputmode="numeric" aria-label="Amount">
</div>
```

## Number field — `[data-fdy-number]`
A number input with its increment/decrement affordance back, after `.fdy-input` removed the
browser's own. **Not a new block.** It is an `.fdy-input-group` with two `__btn`s, so it inherits
the shared border, focus ring and error promotion. Needs `freeday-number.js`.

```html
<div class="fdy-input-group" data-fdy-number>
  <button type="button" class="fdy-input-group__btn" data-fdy-number-step="-1"
          tabindex="-1" aria-label="Kurangi">−</button>
  <input class="fdy-input" type="number" min="0" max="10" step="1" value="1" aria-label="Konfirmasi">
  <button type="button" class="fdy-input-group__btn" data-fdy-number-step="1"
          tabindex="-1" aria-label="Tambah">+</button>
</div>
```

- **No custom event.** Stepping fires native bubbling `input` + `change` on the input, so `v-model`,
  `onChange` and `@bind` work with no adapter, because the input stays the source of truth.
- `min` / `max` / `step` live on the **input**; the buttons never do the arithmetic themselves
  (`stepUp()`/`stepDown()` clamp for free) and go `disabled` at a bound, on a `disabled`/`readonly`
  field, and when `step="any"` (a stepper cannot express "no defined increment").
- The buttons are **not tab stops** (`tabindex="-1"`): the input is already focusable and ↑/↓
  already step it, so extra stops would cost every keyboard user and buy nothing. Keep the
  `aria-label`, so pointer and browse-mode users still get a named control.
- **A value set by code moves the buttons.** A framework binding (`:value`, a controlled `value`, Blazor
  `value="@x"`) or a script writing `input.value` or `input.valueAsNumber` re-enables or disables the buttons at once,
  and fires no `input` or `change`, as on the platform. `setAttribute('value')` on a field the user has not edited
  resyncs too. `form.reset()` does not. Initialise after mount, which every documented path does: if the enhancer
  claims a server-rendered input before React hydrates it, React skips its value tracker and `onChange` fires on
  every `input` event even when the value is unchanged.
- `type="button"` is required. Inside a `<form>`, a bare `<button>` submits it.

## Search box — `[data-fdy-search]`
The search box above a list: it searches when the reader pauses typing, at once on Enter, and has a
clear button that brings every row back. **Not a new block.** It is an `.fdy-input-group`, like the
number field. Needs `freeday-search.js`.

```html
<div class="fdy-input-group" data-fdy-search>
  <span class="fdy-input-group__addon fdy-input-group__addon--icon"><!-- search svg --></span>
  <input class="fdy-input" type="text" aria-label="Search orders">
  <button type="button" class="fdy-input-group__btn" data-fdy-search-clear aria-label="Clear search">&times;</button>
</div>
```

- **One event for all three paths.** The group emits bubbling `fdy-search` with `detail.term`
  (trimmed) after the pause, on Enter, and on clear. `""` means "show everything again". Listen to
  that and nothing else.
- The pause is `data-fdy-search-delay` in ms on the group, default `400`. A new keystroke restarts
  it; Enter and clear send at once and cancel what was pending.
- `type="text"`, not `search`: WebKit's own × is unthemed, and emptying a field with it never
  searched again on a list that only listened for Enter.
- The clear button is yours, and so is its `aria-label`. The enhancer hides it while the box is
  empty. Clearing writes through the native value setter and fires a native `input`, so `v-model`,
  a React `onChange` and Blazor `@bind` see the empty value, then puts focus back in the box.
- Enter is `preventDefault`ed, so a search box inside a `<form>` does not submit it.

## Checkbox · radio · switch
Native inputs, styled. `.fdy-check` · `.fdy-radio` · `.fdy-switch` on the wrapping `<label>`;
`.fdy-checkbox` on a bare `<input type="checkbox">` used inside tables/trees.

```html
<label class="fdy-check"><input type="checkbox" checked> Email me a copy</label>
<label class="fdy-switch"><input type="checkbox"> Enable notifications</label>
```

**A state hint** says what the switch's **current** state means, for a label that does not explain
"on" by itself ("Approval" on a notification rule). Two lines in one `.fdy-help`, and the kit
shows the one that matches. Point `aria-describedby` at the **wrapper**, not at the two lines: a
hidden child of a referenced element is skipped, so a screen reader hears only the line on screen,
while each line referenced directly would be read even when hidden. Zero JS; works for
`.fdy-check` too. Needs a `.fdy-field` around both.

```html
<div class="fdy-field">
  <label class="fdy-switch"><input type="checkbox" aria-describedby="appr-hint"> Approval</label>
  <div class="fdy-help" id="appr-hint">
    <span data-fdy-when="on">Each change waits for a supervisor.</span>
    <span data-fdy-when="off">Changes apply at once; nobody reviews them.</span>
  </div>
</div>
```

## Select / combobox — `.fdy-combo`
> **Typed wrapper: `<FdyCombo>`**. Vue (`v-model`) · React (`value`/`onChange`) · Blazor (`@bind-Value`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

### Props — `<FdyCombo>`

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `T extends string` | The selected value: `v-model` in Vue, `value` in React. |
| `onChange` | `(value: T) => void` | React. A selection was committed. Vue emits `update:modelValue` and `change`. |
| `options` | `ReadonlyArray<{ value: T; label: string }>` | The list. React exports the row type as `FdyComboOption<T>`. |
| `id?` | `string` | Explicit id for the combobox button; otherwise one is generated. |
| `ariaLabelledby?` | `string` | Id of the element that labels the combobox. |
| `placeholder?` | `string` | Shown when no option matches the current value. |
| `disabled?` | `boolean` | Greyed and out of the tab order, the native `disabled` semantics. |
| `required?` | `boolean` | Lets a [`data-fdy-validate`](#form-validation--data-fdy-validate) form demand this control be filled. Renders `data-fdy-required` on the root. Needed because the trigger is a `<button>`, whose `willValidate` is false, so a plain `required` on it has never meant anything. Blazor: `Required`. |
| `readonly?` | `boolean` | Locked/view mode: keeps focus and tab order and shows its value, but cannot be opened or changed. Unlike `disabled` it is not greyed. |
| `invalid?` | `boolean` | Sets `aria-invalid`; pair it with `describedby` pointing at the error text. |
| `describedby?` | `string` | Id of the help or error text (`aria-describedby`). |

Blazor: the same names in `PascalCase`, bound with `@bind-Value` (`Value` / `ValueChanged`).
`FreedayCombo.setState(root, { disabled, readonly, invalid, required })` pushes a state change onto
a combo whose host has stopped re-rendering. `invalid` is written only when it changes, so a host
that pushes every state on every re-render does not erase the mark a
[`data-fdy-validate`](#form-validation--data-fdy-validate) form painted; the same holds for every
`setState` below.

Fully styleable dropdown, APG combobox+listbox. Needs `freeday-select.js`.

- `.fdy-combo` (+`--error`, `--no-icon`) · `__button` `__value` (+`--placeholder`) `__listbox`
  `__option` `__check` `__icon` (custom trailing icon, with `--no-icon`)

```html
<div class="fdy-field">
  <span class="fdy-label" id="st-l">Status</span>
  <div class="fdy-combo" data-fdy-combo data-value="pending">
    <button type="button" class="fdy-combo__button" role="combobox" aria-haspopup="listbox"
            aria-expanded="false" aria-labelledby="st-l st-v">
      <span class="fdy-combo__value" id="st-v">Pending</span>
    </button>
    <ul class="fdy-combo__listbox" role="listbox" aria-labelledby="st-l" hidden>
      <li class="fdy-combo__option" role="option" data-value="paid" aria-selected="false"><span class="fdy-combo__check"></span>Paid</li>
      <li class="fdy-combo__option" role="option" data-value="pending" aria-selected="true"><span class="fdy-combo__check"></span>Pending</li>
    </ul>
  </div>
</div>
```

**The selected tick is CSS.** `.fdy-combo__check` is an empty box in the markup; the glyph is painted
by the stylesheet on `[aria-selected="true"]` with alt text, so it never enters the accessibility
tree. That keeps an option's accessible name **identical whether or not it is selected**. The state
is carried by `aria-selected` alone, announced once, and `getByRole('option', { name: 'August' })`
keeps matching after selection. Do not put a glyph in that span.

## Autocomplete — `.fdy-autocomplete`
> **Typed wrapper: `<FdyAutocomplete>`**. Vue (`v-model`) · React (`value`/`onChange`) · Blazor (`@bind-Value`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

### Props — `<FdyAutocomplete>`

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `string` | The typed text. Free text: the list suggests, it does not constrain. |
| `onChange` · `onSelect` | `(value: string) => void` | React. `onChange` on every keystroke, `onSelect` only when a suggestion is taken. Vue emits `update:modelValue` and `select`. |
| `options` | `ReadonlyArray<string>` | The suggestions to filter. |
| `emptyText?` | `string` | Shown when nothing matches. |
| `placeholder?` | `string` | |
| `id?` · `ariaLabel?` · `ariaLabelledby?` · `describedby?` | `string` | Input id; its accessible name as text or as a reference; the help/error text it points at. |
| `disabled?` · `readonly?` · `invalid?` | `boolean` | `readonly` keeps focus and tab order and shows its value, but the input is not editable and the list will not open. Unlike `disabled` it is not greyed. |
| `required?` | `boolean` | The native `required`, on the input itself. The input is editable, so constraint validation applies to it as to any `<input>`, and a [`data-fdy-validate`](#form-validation--data-fdy-validate) form refuses it empty. Free text counts as filled: the list suggests, it does not constrain. Blazor: `Required`. |

Blazor carries all of these. The states live on the input natively, and
`FreedayAutocomplete.setState(root, { disabled, readonly, invalid, required })` changes them after the first
render. A `readonly` input no longer opens its suggestion list, which it used to do over a field
nobody could edit.

**Anything the table does not name lands on the `<input>`** — `maxlength` (`maxLength` in React),
`inputmode`, `name`, a per-control `data-fdy-msg-required`, an event listener. `class` and `style`
stay on the root, which is what sizes the control. What the combobox contract depends on (`role`,
`type`, `autocomplete`, the ARIA wiring) is set by the component and cannot be overridden.

Editable combobox: **the list opens whole, and typing narrows it.** A value already in the field (a
default, a saved record) is not a query, so opening shows every option; filtering starts on the first
keystroke and is forgotten when the list closes. Needs `freeday-autocomplete.js`.

- `.fdy-autocomplete` · `__listbox` `__option` `__empty`
- The `<input>` carries `role="combobox"`, `aria-expanded`, `aria-autocomplete="list"`,
  `aria-controls` → the listbox `id`, `autocomplete="off"`.

## Cascade select — `.fdy-cascade`
> **Typed wrapper: `<FdyCascade>`**. Vue (`v-model`) · React (`value`/`onChange`) · Blazor (`@bind-Value`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

### Props — `<FdyCascade>`

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `string` | The selected **leaf** value; `''` means nothing selected. |
| `onChange` | `(value: string, labels: string[]) => void` | React. Vue emits `update:modelValue` and `change`. `labels` is the whole path, root → leaf. |
| `options` | `ReadonlyArray<CascadeNode>` | The tree. `CascadeNode` = `{ label, value, children? }`; a node **with** children is a branch, one without is selectable. |
| `separator?` | `string` | What joins the path in the display. Default `" / "`, matching the enhancer. |
| `backLabel?` | `string` | Accessible name for the up-one-level button. Default `Back one level`. |
| `label?` | `string` | Accessible name for the trigger and its listbox. |
| `placeholder?` | `string` | |
| `id?` · `ariaLabelledby?` · `describedby?` | `string` | Trigger id; the element that labels it; the help/error text it points at. |
| `disabled?` · `readonly?` · `invalid?` | `boolean` | As on `<FdyCombo>`. |
| `required?` | `boolean` | Lets a [`data-fdy-validate`](#form-validation--data-fdy-validate) form demand this control be filled. Renders `data-fdy-required` on the root. Needed because the trigger is a `<button>`, whose `willValidate` is false, so a plain `required` on it has never meant anything. Blazor: `Required`. |

Raw path: `data-disabled` / `data-readonly` / `data-invalid`, `data-id`, `data-describedby`, and
`FreedayCascade.setState(root, { disabled, readonly, invalid, required })` for a host that rendered once.
Blazor calls the tree `Nodes`, adds `SubmenuLabel`, and carries everything else except
`ariaLabelledby` — the trigger it builds is named by `Label`.

Hierarchical drill-down. The data model is a **nested `<ul>`** inside the wrapper: an `<li>` with a
child `<ul>` is a branch, one without is a leaf. Needs `freeday-cascade.js`.

- `.fdy-cascade` (+`--error`) · `__trigger` `__value` (+`--placeholder`) `__panel` `__head`
  `__back` `__crumb` `__list` `__opt` `__opt-label` `__opt-arrow`
- Author only the wrapper + nested list; the enhancer builds the trigger and panel.

```html
<div data-fdy-cascade data-label="Category" data-placeholder="Pick a category">
  <ul>
    <li data-value="electronics">Electronics
      <ul><li data-value="phones">Phones</li><li data-value="laptops">Laptops</li></ul>
    </li>
    <li data-value="other">Other</li>
  </ul>
</div>
```

## Choose-from-list (CFL) — `data-fdy-cfl`
> **Typed wrapper: `<FdyCfl>`**. Vue (`v-model`) · React (`value`/`onChange`) · Blazor (`@bind-Value`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

> **Narrow: the results stack, and there is no prop for it** (`#053`). Under a `.fdy-cfl__results`
> narrower than **30rem** — a docked add-on panel, a phone — the rows lay out as list items instead
> of table cells: the first column becomes the title, the remaining columns become one detail line
> under it, and `<thead>` is dropped. It is a **container** query, so what decides is the dialog's
> width and not the viewport's; the same component is a table on a desktop page and a list inside a
> 420px panel, with no flag to pass and nothing to keep in sync. Your data contract does not change:
> `columns`, `display` and `rowKey` already say which column is the identity. If a screen genuinely
> needs columns at that width, override the `@container` block — do not widen the dialog.

### Props — `<FdyCfl>`

Four of these are required and carry the whole component: `fetchPage`, `columns`, `display`,
`rowKey`. The rest are copy and state.

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `Row \| Row[] \| null` | The picked row. An array is reachable only under `multiple`, `null` only under `clearable`; narrow it with `singleRow()` (see the bullet below the raw-path hooks). |
| `onChange` | `(value: Row \| Row[] \| null) => void` | React. Vue emits `update:modelValue` and `change`. |
| `fetchPage` | `(query: string, page: number) => Promise<CflPage<Row>>` | The only data source — `{ rows, hasMore }`. Called on open, on search, and on Load more. Server state, never a global store. |
| `columns` | `ReadonlyArray<CflColumn<Row>>` | `{ key, label }` per dialog column. |
| `display` | `(row: Row) => string` | What the closed field shows once a row is picked. |
| `rowKey` | `(row: Row) => string` | Row identity: ticks in multi mode, and seeding them when the dialog re-opens. |
| `pageSize?` | `number` | Advisory only. Your `fetchPage` owns paging; this documents the intent. |
| `title?` | `string` | The dialog's heading. Default `Choose data`. |
| `searchPlaceholder?` | `string` | Placeholder **and** accessible name of the search box. Default `Search…`. |
| `loadingText?` · `emptyText?` · `retryText?` · `moreText?` | `string` | Dialog states. Defaults `Loading…`, `No results.`, `Try again`, `Load more`. |
| `closeLabel?` · `openLabel?` | `string` | Accessible names for the dialog's × and the field's open button. Defaults `Close`, `Open search`. |
| `multiple?` | `boolean` | Tick rows and commit them together on Confirm instead of committing the clicked row, and widen the value to an array. |
| `selectedText?` · `confirmText?` · `hintText?` | `string` | Footer copy. Defaults `{n} selected` (with `{n}` substituted), `Confirm`, `Click a row to choose it`. |
| `placeholder?` | `string` | Field placeholder while nothing is picked. |
| `clearable?` | `boolean` | A clear button, so an **optional** foreign key can be unset. Without it the value type admits a `null` the component can never produce. |
| `clearLabel?` | `string` | Accessible name for that button. Default `Clear selection`. |
| `disabled?` · `readonly?` · `invalid?` | `boolean` | `readonly` keeps the picked value visible, focusable and copyable, but the dialog cannot be opened. |
| `required?` | `boolean` | Lets a [`data-fdy-validate`](#form-validation--data-fdy-validate) form demand a row be picked. Renders `data-fdy-required` on the field group, which mirrors the picked keys (`rowKey`, comma-joined under `multiple`) in `data-value`; the refusal marks and focuses the open button. **Not** a native `required`: the field's input is readonly, and a readonly input is barred from constraint validation, so `required` on it never refuses anything. Ignored with `dialogOnly`. Blazor: `Required`. |
| `id?` · `ariaLabelledby?` · `describedby?` | `string` | Field id; the element that labels it; the help/error text it points at. |
| `dialogOnly?` | `boolean` | Render the **dialog and no field**, for a caller whose trigger is already its own. See below. |

**Opening it yourself.** The field is one way in, not the only one. A ref gives you `open()` and
`close()` — Vue `defineExpose`, React a `FdyCflHandle` through `ref`, Blazor `OpenAsync()` /
`CloseAsync()` on the `@ref` — and `dialogOnly` drops the field entirely so the picker can be
triggered by a chip, a table cell, a menu item, or anything else that is not a 22rem readonly input.
This is what the raw path has always had in `[data-fdy-cfl-open]`; before 3.3.0 the typed wrappers
were a field *plus* a dialog with no door, and a screen that could not spend a field per trigger had
to hand-roll the whole picker. With `dialogOnly` the component's host generates no box
(`.fdy-cfl__host` is `display:contents`), so it can be rendered anywhere — Blazor renders only the
`<dialog>` and needs no host. `placeholder`, `clearable`, `id` and the field's aria props have
nothing to name in that mode and are ignored; `disabled` and `readonly` still refuse to open, so a
programmatic `open()` cannot bypass them.

```vue
<script setup lang="ts">
const picker = ref<InstanceType<typeof FdyCfl> | null>(null);
</script>

<template>
  <button class="fdy-chip" type="button" @click="picker?.open()">Cost centre</button>
  <FdyCfl ref="picker" dialog-only v-model="costCentre" :fetch-page="fetchPage"
          :columns="columns" :display="d" :row-key="k" />
</template>
```

Blazor carries the same surface in `PascalCase` with three differences: multi-select is a second
pair (`Values` / `ValuesChanged`) rather than a widened single binding, the fetch delegate is
called `LoadPage`, and it has two parameters the JS adapters do not — `ErrorText` and
`SearchDebounceMs`.

A read-only field backed by master data: the button opens a searchable dialog, the picked row fills
the field. The value is always **chosen, never typed**. Needs `freeday-cfl.js`.

- Field: `.fdy-input-group` + `data-fdy-cfl="<dialog id>"`, `data-fdy-cfl-display="code"`,
  `data-fdy-cfl-summary="{n} selected"` (multi). On pick the group mirrors the row's `data-value`
  (else its display key; comma-joined in multi) into its own `data-value`, so `data-fdy-required`
  on the group lets a `data-fdy-validate` form require it. Give the trigger `aria-haspopup="dialog"`:
  that is the element the refusal marks and focuses.
- Dialog: `<dialog class="fdy-modal fdy-modal--cfl">` + `data-fdy-cfl-multiple` for multi-select
- Inside: `.fdy-cfl__search` `__results` `__row` `__check` `__empty` `__count` `__actions`
- Hooks: `data-fdy-cfl-search` (the search input), `data-fdy-cfl-empty`, `data-fdy-cfl-count`,
  `data-fdy-cfl-confirm` (multi only), `data-fdy-cfl-trigger`, `data-fdy-cfl-open`
- Rows are server state. In a real app, drive them from a controlled fetch rather than a global store.
- **Multi-select in the typed wrappers** (Vue · React · Blazor): `multiple` ticks rows and commits
  them together on **Confirm** instead of committing the row that was clicked. Vue and React widen
  their model to an array (`Row[] | null`); Blazor takes a second pair, `Values` /
  `ValuesChanged`, because a nullable union is not a C# shape. Closing without Confirm leaves the
  bound value untouched, and re-opening seeds the ticks from it. The field states `{n} selected`
  rather than one row's `display()`. Strings: `selectedText`, `confirmText`, `hintText`.
- **A single-select in Vue or React needs one narrowing, and the kit ships it.** The emitted value
  is typed `Row | Row[] | null` whatever the props are, so a single-select handler cannot take it
  as `Row`: the array is reachable only under `multiple`, the null only under `clearable`, and the
  type cannot say which. Import the guard instead of writing one per app:
  `import { singleRow } from '@cahyo-dimas/freeday/vue'` (or `/react`). It returns `Row | null`,
  and throws if a `multiple` field's array ever reaches it, rather than silently keeping the first
  row. Blazor is unaffected: multi-select there is a separate `Values` / `ValuesChanged` pair.

```html
<div class="fdy-field">
  <span class="fdy-label" id="c-l">Customer code</span>
  <div class="fdy-input-group" data-fdy-cfl="dlg-cust" data-fdy-cfl-display="code">
    <input class="fdy-input" aria-labelledby="c-l" placeholder="Pick a customer…" readonly>
    <button class="fdy-input-group__btn" type="button" aria-haspopup="dialog" aria-label="Pick a customer"><!--svg--></button>
  </div>
</div>

<dialog class="fdy-modal fdy-modal--cfl" id="dlg-cust" aria-labelledby="dlg-cust-t">
  <div class="fdy-modal__header">
    <h3 class="fdy-modal__title" id="dlg-cust-t">Pick a customer</h3>
    <button class="fdy-modal__close" aria-label="Close" data-close>&times;</button>
  </div>
  <div class="fdy-modal__body">
    <div class="fdy-cfl__search">
      <div class="fdy-input-group">
        <span class="fdy-input-group__addon fdy-input-group__addon--icon"><!--svg--></span>
        <input class="fdy-input" type="search" aria-label="Search customers" data-fdy-cfl-search>
      </div>
    </div>
    <div class="fdy-cfl__results">
      <table class="fdy-table">
        <thead><tr><th scope="col">Code</th><th scope="col">Name</th></tr></thead>
        <tbody>
          <tr class="fdy-cfl__row" data-code="C-1001" data-name="Acme Ltd"><td>C-1001</td><td>Acme Ltd</td></tr>
        </tbody>
      </table>
      <p class="fdy-cfl__empty" data-fdy-cfl-empty hidden>No match.</p>
    </div>
  </div>
  <div class="fdy-modal__footer">
    <span class="fdy-cfl__count">Click a row to pick</span>
    <div class="fdy-cfl__actions"><button class="fdy-btn fdy-btn--ghost" type="button" data-close>Close</button></div>
  </div>
</dialog>
```

**`clearable` makes the value removable.** Without it a choose-from-list can be set but never unset,
which breaks every *optional* foreign key. The value type already allows null; only the component
could not produce it. With it, a clear button appears beside the trigger whenever a row is picked
and the field is editable; it emits `null` (Vue `update:modelValue`/`change`, React `onChange`,
Blazor `ValueChanged`) and returns focus to the trigger. It is a second `.fdy-input-group__btn`, not
a new class.

## Date picker — `data-fdy-datepicker`
> **Typed wrapper: `<FdyDatepicker>`**. Vue (`v-model`) · React (`value`/`onChange`) · Blazor (`@bind-Value`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

### Props — `<FdyDatepicker>`

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `string \| null` | ISO `YYYY-MM-DD`. `''`/`null` for empty. For a month use `<FdyMonthpicker>`. |
| `onChange` | `(value: string) => void` | React. Vue emits `update:modelValue` and `change`. Clearing sends `''`. |
| `min?` · `max?` | `string` | ISO bounds; days outside them cannot be picked. |
| `locale?` | `string` | BCP-47 tag deciding month and weekday names. Defaults to the page's `<html lang>`, then `en`. |
| `placeholder?` | `string` | |
| `id?` · `ariaLabelledby?` · `describedby?` | `string` | Trigger id; the element that labels it; the help/error text it points at. |
| `disabled?` · `readonly?` · `invalid?` | `boolean` | `readonly` keeps focus and tab order and shows its date, but it cannot be opened, cleared or changed. |
| `required?` | `boolean` | Lets a [`data-fdy-validate`](#form-validation--data-fdy-validate) form demand this control be filled. Renders `data-fdy-required` on the root. Needed because the trigger is a `<button>`, whose `willValidate` is false, so a plain `required` on it has never meant anything. Blazor: `Required`. |
| `clearable?` | `boolean` | Show a × in the trigger once a date is set, so an optional date can be unset. Sends `''`. Off by default. |
| `clearLabel?` | `string` | Accessible name for that ×. Default `Clear date`. |
| `prevMonthLabel?` · `nextMonthLabel?` | `string` | The month arrows. Defaults `Previous month` / `Next month`. |
| `chooseMonthLabel?` · `chooseYearLabel?` | `string` | The title buttons that drill into the month and year grids. Defaults `Choose month` / `Choose year`. |
| `prevYearLabel?` · `nextYearLabel?` | `string` | Year arrows, shown in the month grid. Defaults `Previous year` / `Next year`. |
| `prevYearsLabel?` · `nextYearsLabel?` | `string` | Page arrows, shown in the year grid. Defaults `Previous years` / `Next years`. |

The ten label props exist because month and weekday names follow `locale` while the buttons around
them do not: without these, a Spanish calendar would be navigated by English arrows.

On the **raw path** these all have hooks now: `data-disabled` / `data-readonly` / `data-invalid`,
`data-id`, `data-describedby`, and one `data-fdy-text-<key>` per label above
(`data-fdy-text-prev-month`, …). A host that renders its markup once and cannot re-render it can
change the states afterwards with `FreedayDatepicker.setState(root, { disabled, readonly,
invalid, required })`.

Blazor carries the same surface bar four: `locale` (the enhancer formats through `Intl` from the
nearest `lang`), `clearable` and `clearLabel` (this path builds no clear button), and
`ariaLabelledby` (the trigger it builds is named by `Label`).

### Props — `<FdyMonthpicker>`

> Vue (`v-model`) · React (`value`/`onChange`) · Blazor (`@bind-Value`). It renders the same trigger
> and panel as the date picker, over the same classes, and shares its month and year grids.

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `string \| null` | The chosen month, ISO `YYYY-MM`. `''`/`null` for empty. One format, always: nothing on this component can change it. |
| `onChange` | `(value: string) => void` | React. Vue emits `update:modelValue` and `change`. Clearing sends `''`. |
| `min?` · `max?` | `string` | ISO `YYYY-MM` bounds (a full `YYYY-MM-DD` is read too, as its own month). A bound that falls inside a month leaves that month pickable. |
| `locale?` | `string` | BCP-47 tag deciding the month names. Defaults to the page's `<html lang>`, then `en`. |
| `placeholder?` | `string` | Shown while nothing is picked. Default `Select month`. |
| `id?` · `ariaLabelledby?` · `describedby?` | `string` | Trigger id; the element that labels it; the help/error text it points at. |
| `disabled?` · `readonly?` · `invalid?` | `boolean` | `readonly` keeps focus and tab order and shows its month, but it cannot be opened, cleared or changed. |
| `required?` | `boolean` | Lets a [`data-fdy-validate`](#form-validation--data-fdy-validate) form demand this control be filled. Renders `data-fdy-required` on the root. Needed because the trigger is a `<button>`, whose `willValidate` is false, so a plain `required` on it has never meant anything. Blazor: `Required`. |
| `clearable?` | `boolean` | Show a × in the trigger once a month is set, so an optional month can be unset. Sends `''`. Off by default. |
| `clearLabel?` | `string` | Accessible name for that ×. Default `Clear month`. |
| `prevYearLabel?` · `nextYearLabel?` | `string` | The arrows beside the month grid, which step a year. Defaults `Previous year` / `Next year`. |
| `chooseYearLabel?` | `string` | The title button that drills into the year grid. Default `Choose year`. |
| `prevYearsLabel?` · `nextYearsLabel?` | `string` | Page arrows, shown in the year grid. Defaults `Previous years` / `Next years`. |

There is no `prevMonthLabel` or `nextMonthLabel` here. The arrows sit beside a month grid, so they
step a year, and the day grid they would have belonged to does not exist on this component. Blazor
carries the same surface bar three: `locale` (the enhancer formats through `Intl` from the nearest
`lang`), `clearable` and `clearLabel` (that path builds no clear button) and
`ariaLabelledby` (the trigger it builds is named by `Label`). It adds `BackToMonthsLabel`, the year
grid's own title.

### Props — `<FdyDateRange>`

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `DateRangeValue` = `{ start, end }`, each `string \| null` | Both ends at once, so the pair can never be half-applied. |
| `layout?` | `'split' \| 'single'` | `split` (default) is two pickers side by side. `single` is one field holding both dates, with one calendar in which the first day picked is the start and the second is the end. The value changes only once the range is whole, so `change` and `settled` arrive together, and Escape or a click outside drops a start that has no end yet. Blazor takes the enum `FdyDateRangeLayout`. |
| `placeholder?` | `string` | The empty field's text under `layout="single"`. Default `Select dates`. |
| `rangeStartLabel?` · `rangeEndLabel?` | `string` | Under `layout="single"`, appended to the accessible name of the range's first and last day, so the ends are not told apart by colour alone. Defaults `range start` / `range end`. |
| `onChange` | `(value: DateRangeValue) => void` | React. Vue emits `update:modelValue` and `change`. Fires on **each** end, which is right for a binding and wrong for a reload. |
| `onSettled?` | `(value: DateRangeValue) => void` | React. Vue emits `settled`, Blazor `Settled` (`SettledRange(From, To)`), the raw path `fdy-daterange-settled` `{ from, to }` on the group. Fires only when **both ends are chosen or both are empty**, so a list that reloads on it never filters on half a range. |
| `min?` · `max?` | `string` | ISO bounds for both ends. The end can never precede the start. |
| `locale?` | `string` | As on the single picker. |
| `startPlaceholder?` · `endPlaceholder?` | `string` | One per field, under `layout="split"`. |
| `ariaLabel?` · `ariaLabelledby?` · `describedby?` | `string` | Names the group (`role="group"`), or points at the text that does. |
| `disabled?` · `readonly?` · `invalid?` | `boolean` | Applied to both pickers together. |
| `required?` | `boolean` | Both ends must be filled for a [`data-fdy-validate`](#form-validation--data-fdy-validate) form to submit. Each picker refuses on its own, and the two share the field's one message slot, which stays up while either end is still empty. Blazor: `Required`. |
| `prevMonthLabel?` · `nextMonthLabel?` · `prevYearLabel?` · `nextYearLabel?` · `prevYearsLabel?` · `nextYearsLabel?` · `chooseMonthLabel?` · `chooseYearLabel?` | `string` | Forwarded verbatim to **both** pickers. Until 3.11.0 this was the one picker in the kit whose calendar nav could not be named in the page's own language: the single picker took these, the range dropped them. Blazor adds `BackToMonthsLabel`, since the raw seed both pickers are built from has that button. |

Blazor splits the value into two scalars, `From` / `FromChanged` and `To` / `ToChanged`, because a
C# binding cannot express one object bound in two places, and it adds `Separator`. Under
`Layout="FdyDateRangeLayout.Single"` both scalars change in the same call, followed by `Settled`, and
it takes `Placeholder`, `RangeStartLabel` and `RangeEndLabel`.

**When to pick `single`.** It takes one field's width instead of two, and the whole range is visible
in the calendar while it is being picked. In a `.fdy-filterbar`, give its field `.fdy-field--w-xl`.
The widest pair runs from the 1st of one month to the same day a year later: November in `id`,
September in `en-GB`, May in `en-US`. Measured in Chrome on macOS with IBM Plex Sans, it needs
14.28rem in `id`, 14.78rem in `en-GB` and 14.91rem in `en-US`. The bar's default 12rem cuts the
second date short, and `--w-lg` (15rem) leaves under 0.1rem in `en-US`, too thin a margin to count
on across platforms. Keep
`split` where each end is its own decision, such as a start date filled in long before the end is
known.

Input-styled trigger + calendar popover. Needs `freeday-datepicker.js`. **Author an empty `<div>`**
The enhancer builds everything.

- `.fdy-datepicker` (+`--error`) · `__trigger` `__value` (+`--placeholder`) `__icon` `__clear`
  `__panel`; calendar internals `.fdy-cal__head` `__nav` `__title` `__grid` (+`--months` `--years`)
  `__dow` `__day` `__month` `__year`
- Range: wrap two pickers in `.fdy-daterange` + `data-fdy-daterange` (`role="group"`), children
  get `data-role="from"` / `"to"`; separator `.fdy-daterange__sep`. The end can't precede the start:
  a start picked past the end clears the end, and that clear fires `fdy-datepicker-change` with
  `value: ''` like a pick. Reload on `fdy-daterange-settled`, not on each change.
  **Typed wrapper: `<FdyDateRange>`** (Vue/React/Blazor). Use it in those stacks.
- Range in one field: an **empty** `<div data-fdy-daterange data-layout="single">`, with no class
  and no children. The enhancer builds one `.fdy-datepicker.fdy-datepicker--range`. `data-value`
  holds `"start/end"` (the ISO 8601 interval form) or `""`; the root mirrors it live, so
  `data-fdy-required` works as on any kit control, and half a range reads as empty. `data-label` or
  `aria-label` names the trigger. `data-min`, `data-max` and `data-placeholder` work as on one
  picker. It emits only `fdy-daterange-settled` `{ from, to }`, once per whole range. The ends of
  the band carry `.is-range-start` / `.is-range-end`, the days between `.in-range`, and the two
  extra strings are `data-fdy-text-range-start` / `data-fdy-text-range-end` (defaults `range start`
  / `range end`), beside `data-fdy-text-label-range` and `data-fdy-text-placeholder-range`.
**Getting to a distant date.** The title is a **button**, and it drills up one level each press:
day grid → 12-cell month grid (`.fdy-cal__grid--months` of `.fdy-cal__month`) → 12-cell year grid
(`.fdy-cal__grid--years` of `.fdy-cal__year`). The arrows follow the level shown: months, then
years, then pages of twelve years. Picking a year drops to that year's months, picking a month
drops to its days: every level above the day grid is **navigation**, so nothing is committed until a
day is selected. From the year grid the title steps back down to months.

Year pages are **aligned**, not centred on the year in view (2016–2027, then 2028–2039), so the
pages tile and a given year always sits in the same place. From August 2026 to March 2022 that is 7
clicks; walking month by month is 53. To 1998 it is 8; walking is 336.

Keyboard, in the day grid: arrows move a day, `Home`/`End` the week, `PageUp`/`PageDown` a month,
and **`Shift`+`PageUp`/`PageDown` a year** (WAI-ARIA APG). The month grid mirrors it: arrows ±1/±3
months, `Home`/`End` January/December, `PageUp`/`PageDown` a year, `Enter`/`Space` to choose. The
year grid likewise: arrows ±1/±3 years, `Home`/`End` the ends of the page, `PageUp`/`PageDown` a
page of twelve.

**Picking a month, not a day.** `<FdyMonthpicker>` answers with `YYYY-MM`. The panel opens on the
12-cell month grid, a click or `Enter` commits from it, and there is no day grid to fall into. The
title still steps up to the year grid and back down, because a year is navigation and never an
answer. On the raw path the same thing is `data-mode="month"` on a `data-fdy-datepicker` div.

This exists because `<input type="month">` names the month in the **browser's** language, which an
Indonesian page read on an English phone cannot override. The month cells, the cell's accessible
name and the value in the trigger all go through `Intl` with the nearest `lang`, the same
route the day grid's month names have always taken, so `lang="id"` reads `Oktober 2026` with nothing
configured. Keyboard in the month grid: arrows move one and three months, `Home`/`End` jump to
January and December, `PageUp`/`PageDown` step a year, and `Enter`/`Space` commits. The cell keeps
its name when it becomes selected and carries the state in `aria-selected`, as the day cells do.

**`<FdyDatepicker>` answers with a day.** Its month mode (`mode="month"`, and `Mode` with
`FdyDatepickerMode` in Blazor) was removed in 4.0.0. That prop left `modelValue` / `value`, `min`
and `max` each carrying `YYYY-MM-DD` or `YYYY-MM` while a *different* prop decided which, a shape
neither `defineProps<{...}>` nor an exported `FdyDatepickerProps` can hold. `<FdyMonthpicker>`
states it in one line per prop.

**The raw path keeps `data-mode="month"`.** `data-mode` is a string attribute with no type to be
wrong about: a reader of the markup sees `data-mode` and `data-value` side by side and can tell what
the value holds. The typed signatures were what could not say it, so the removal was theirs. A
second attribute would leave two spellings of one feature on the one path that never had the
problem. A picker with no `data-mode` is the day picker, down to the `YYYY-MM-DD` it reports.

- Attributes: `data-value="YYYY-MM-DD"`, `data-mode="month"`, `data-placeholder`, `data-label`,
  `data-fdy-no-icon`

```html
<div class="fdy-field">
  <span class="fdy-label">Invoice date</span>
  <div data-fdy-datepicker data-value="2026-07-21" data-label="Invoice date"></div>
</div>

<div class="fdy-field">
  <span class="fdy-label">Reporting month</span>
  <!-- Typed stacks: <FdyMonthpicker>, see its props above. -->
  <div data-fdy-datepicker data-mode="month" data-value="2026-10"></div>
</div>

<div class="fdy-daterange" data-fdy-daterange role="group" aria-label="Reporting period">
  <div data-fdy-datepicker data-role="from" data-placeholder="From" data-label="Start date"></div>
  <span class="fdy-daterange__sep" aria-hidden="true">–</span>
  <div data-fdy-datepicker data-role="to" data-placeholder="To" data-label="End date"></div>
</div>

<!-- The same range in one field. Typed stacks: <FdyDateRange layout="single">. -->
<div class="fdy-field">
  <span class="fdy-label">Reporting period</span>
  <div data-fdy-daterange data-layout="single" data-value="2026-11-01/2026-11-30"
       data-label="Reporting period"></div>
</div>
```

## Time picker — `data-fdy-timepicker`
> **Typed wrapper: `<FdyTimepicker>`**. Vue (`v-model`) · React (`value`/`onChange`) · Blazor (`@bind-Value`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

24-hour `HH:MM` listbox. **Author an empty `<div>`** — the enhancer builds everything. Needs
`freeday-timepicker.js`. Classes: `.fdy-timepicker` (+`--error`) · `__trigger` `__value`
(+`--placeholder`) `__icon` `__panel` `__opt`.

Seed attributes: `data-step` (minutes, default 30), `data-min` (default `00:00`), `data-max`
(default `23:59`), `data-value`, `data-label`, `data-placeholder` (default `--:--`), `data-id`,
`data-describedby`, `data-disabled`, `data-readonly`, `data-invalid`. Emits a bubbling
`fdy-time-select` (`detail {value}`). `FreedayTimepicker.setState(root, { disabled, readonly,
invalid, required })` changes the states afterwards, which is what a host that renders its seed once
and never again (Blazor) needs.

**Use this instead of `<input type="time">`**, and not for theming alone: the native picker is
drawn by the *operating system*, so iOS shows a scroll wheel, Android a clock dial and desktop a
stepper, each with its own width and value format, and no CSS reaches any of them. A phone and a
browser at the same width therefore disagree about a screen that is otherwise identical.

```html
<div data-fdy-timepicker data-step="15" data-min="06:00" data-max="22:00"
     data-value="07:00" data-label="Jam mulai"></div>
```

### Props — `<FdyTimepicker>`

| Prop | Type | What it does |
|---|---|---|
| `modelValue` · `value` | `string \| null` | `HH:MM`, 24-hour. `''`/`null` for empty. A loose `H:MM` is normalised for matching. Blazor: `Value` / `@bind-Value`. |
| `onChange` | `(value: string) => void` | React. Vue emits `update:modelValue` and `change`, Blazor `ValueChanged`. |
| `step?` | `number` | Minutes between options. Default 30. |
| `min?` · `max?` | `string` | `HH:MM` bounds, inclusive. Default `00:00` to `23:59`. |
| `placeholder?` | `string` | Shown when there is no value. Default `--:--`. |
| `ariaLabel?` · `ariaLabelledby?` · `describedby?` | `string` | Names the trigger, or points at the text that does. Blazor: `Label` / `Describedby`. |
| `id?` | `string` | Id for the trigger. It is a `<button>`, which is **not** a labelable element, so a `<label for>` will not activate it — name it with `ariaLabel`/`ariaLabelledby`. |
| `disabled?` · `readonly?` · `invalid?` | `boolean` | `readonly` keeps tab order and shows the time but will not open. |
| `required?` | `boolean` | Lets a [`data-fdy-validate`](#form-validation--data-fdy-validate) form demand this control be filled. Renders `data-fdy-required` on the root. Needed because the trigger is a `<button>`, whose `willValidate` is false, so a plain `required` on it has never meant anything. Blazor: `Required`. |

Keyboard: `ArrowDown`/`ArrowUp` move one option, `Home`/`End` jump to the ends, `Enter`/`Space`
pick, `Escape` closes. The highlight is **clamped, not cyclic** — `ArrowUp` at `00:00` stays there,
because wrapping to `23:30` reads as a glitch in a list this long — and it is scrolled into view,
since the panel is `max-height:15rem` and a highlight nobody can see is no highlight.

**Deliberate difference between the two paths.** The wrappers keep focus on the **trigger** with
`aria-activedescendant` on it, which is what `FdyCombo`, `FdyDatepicker` and `FdyAutocomplete` do;
the raw enhancer moves focus **into the panel**. Both are valid APG listbox patterns, and the Vue
and React adapters follow their own family rather than the enhancer.

## Datetime picker — `data-fdy-datetimepicker`
A **composition** of the two above, not a monolith: nest one datepicker and one timepicker inside
the wrapper. `freeday-datetime.js` joins them and emits one `fdy-datetime-change` with
`YYYY-MM-DDTHH:MM`. Class `.fdy-datetimepicker`.

## File upload — `.fdy-dropzone`
Click/Enter opens the file dialog; drop works too. Needs `freeday-upload.js`.

- `.fdy-dropzone` (+`--row`) · `__icon` `__text` `__title` `__hint`; contains a hidden
  `<input type="file">`
- List: `.fdy-filelist` (+`--grid`) of `.fdy-file` (+`--success`, `--error`) · `__icon` `__meta`
  `__name` `__sub` `__progress` `__remove`
- Attributes: `data-max-size` (bytes), `data-filelist="#id"`, `data-fdy-upload-simulate` (demo only
  the kit fakes a transfer to `done()`; never set it in an app)
- A11y: the dropzone is `role="button" tabindex="0"` + `aria-label`.

**Both events fire on the dropzone**: `fdy-upload-add` *and* `fdy-upload-remove`. One listener, one
element. (The file list may be anywhere in the document; nothing is dispatched on the row, because a
row in a sibling list would never bubble through the zone.)

**The row is yours to drive.** `fdy-upload-add` carries `detail.row`, a small state machine over the
rendered `.fdy-file`. A dropped file **rests**, showing its size and nothing else, until you say a
transfer started; the kit never claims one it is not performing.

| `detail.row` | State it renders |
|---|---|
| *(initial)* | **rest** — chosen, not sent. Size only, no progress bar. |
| `.uploading()` | in flight — adds the progress bar |
| `.setProgress(pct)` | moves the bar (0–100) |
| `.waiting(label)` | **sent, waiting on the server** — indeterminate bar, no `aria-valuenow`; `label` is yours (default *Menunggu server…*) |
| `.done()` | success — drops the bar, `.fdy-file--success` |
| `.fail(msg)` | error — drops the bar, `.fdy-file--error`, `msg` replaces the sub-line |
| `.ready()` | back to **rest** (e.g. after a failed attempt the user will retry) |
| `.el` | the row element |

**If your request outlives the transfer, drive `waiting()`.** Server-side work after the last byte (OCR,
extraction, virus scanning, transcoding) is not uploading, and `setProgress(100)` left standing
is read as a hang. `waiting()` is the state for it: the label says what the server is doing, and the
bar stops claiming a percentage it no longer has.

```js
zone.addEventListener('fdy-upload-add', (e) => {
  if (e.detail.rejected) return;              // the kit already rendered the reason
  const { file, row } = e.detail;             // row is at rest; nothing is in flight yet
  submitBtn.onclick = async () => {
    row.uploading();
    await send(file, (pct) => row.setProgress(pct));
    row.waiting('Membaca dokumen…');            // bytes gone, server still working
    await serverFinished();
    row.done();
  };
});
zone.addEventListener('fdy-upload-remove', (e) => forget(e.detail.file));   // same element
```

`fdy-upload-remove` is **cancelable** too: `preventDefault()` keeps the row, for a file the server
already holds and the user should confirm losing. Remove it yourself afterwards with `row.el.remove()`.

**Bring your own row:** omit the file list entirely (no `data-filelist`, and no `.fdy-filelist`
sibling) and the enhancer renders nothing while still dispatching `fdy-upload-add`, where `detail.row`
still works, its element simply isn't attached. Note the fallback when `data-filelist` is absent is
`parentNode.querySelector('.fdy-filelist')`, so a bare dropzone will adopt a list that happens to
share its parent; give the dropzone its own container if you mean "no list".

## Form validation — `data-fdy-validate`
Native Constraint Validation wired to accessible inline errors: `aria-invalid` +
`aria-describedby`, focus to the first invalid field on submit, live re-validation on
blur/input. Needs `freeday-form.js`.

- Per-control messages: `data-fdy-msg-required`, `-type`, `-minlength`, `-min`, `-mismatch`, …
- Cross-field: `data-fdy-match="#otherFieldId"`
- Emits `fdy-form-valid` / `fdy-form-invalid`.
- **A kit control can be required too** — `data-fdy-required` on its root. Combo, datepicker,
  monthpicker, timepicker and cascade build a `<button>` trigger, and a button's `willValidate` is
  false, so `form.elements` never offered one and `required` on it meant nothing. A
  choose-from-list is in the same position for a different reason: its `<input>` is `readonly`,
  and a readonly input is barred from constraint validation. The enhancer collects these roots
  alongside the native controls: empty `data-value` refuses the submit, the message lands in the
  same `.fdy-field` slot, and the focus goes to the trigger. It names no component — the value is
  read from `data-value` and the trigger is found by `aria-haspopup`. In the typed stacks pass
  `required` / `Required` instead of writing the attribute; every value-bearing wrapper has it.
  **An autocomplete is the one that takes the native `required`**, on its input: the input is
  editable, so constraint validation already covers it, and routing it through the kit path would
  give one field two sources of truth.
  Re-validation watches `data-value` and `data-fdy-required` with a `MutationObserver`, so no
  control has to announce itself, and lifting the requirement clears an error already on screen.
- **Two controls in one `.fdy-field` share its message slot** — a date range's two ends, or two
  native inputs side by side. The message stays up while any control pointing at it is still
  invalid, so filling one end does not erase the message the other end still needs. The message override is per-control (`data-fdy-msg-required` on the root) wherever
  attributes reach the root — the raw path, and Vue, where an unknown attribute falls through. In
  React and Blazor they do not, so use the form-level `data-fdy-text-required`, which reads the
  same in every stack. `FdyAutocomplete` is the exception: it is validated on its input, and
  forwards the attribute there in all three.
- **`data-value` on a control's root is the live value**, not just the seed it used to be on the
  datepicker, timepicker and cascade (the combo always kept it current). That is what makes the
  rule above possible, and it is also the handle a test or a CSS empty-state rule can read.
- **A refused field is revealed before it is focused**, because `focus()` on a control that is not
  rendered does nothing. A closed `<details>` around it (accordion, tree, nav group) is opened, an
  unselected tab is selected by clicking it, and a `.fdy-step-panel` left behind is returned to by
  clicking its step. A step **not yet reached** is never jumped to, since that would skip its
  `fdy-step-before-change` guard: put the submit where every refusable field is already reachable,
  or mark the step `is-error` from `fdy-form-invalid`. Anything else hiding the field (your own
  `hidden`, a closed drawer) stays as you left it.

## Password & mask
`data-fdy-password` on `<input type="password">` adds a reveal toggle (reusing the input-group
button chrome). `data-fdy-mask="####-####"` formats while typing: `#` digit, `A` letter, `*`
alphanumeric, anything else is a literal. Needs `freeday-mask.js`.

## Form grid — `.fdy-form-grid`
Responsive document header: fields fill as many 14rem columns as the container fits and drop to one
when it is narrow. Children are `.fdy-field`; `.fdy-field--full` spans the whole row. For a form that
must stay **one** column, do not reach for this grid: it pairs fields up as soon as the container is
wide enough. Use a flex column and mark the fields `--full`.

**Only a `.fdy-field` is a column.** Every other direct child (a heading, a `.fdy-help` line, a
toolbar, your own row of controls, a `.fdy-card__footer`) spans the whole row. A cell that should
sit in a column without being an input, such as a lone `.fdy-check`, goes in a
`<div class="fdy-field">`. Put the grid **inside** `.fdy-card__body`, not on the card: on a
`<form class="fdy-form-grid fdy-card">` the body and the footer are the grid's children, and the
fields inside the body are no longer in it.

```html
<div class="fdy-form-grid">
  <h3 class="fdy-title-card">Customer</h3>                       <!-- spans the row -->
  <label class="fdy-field"><span class="fdy-label">Name</span><input class="fdy-input"></label>
  <label class="fdy-field"><span class="fdy-label">Code</span><input class="fdy-input"></label>
  <div class="fdy-field"><label class="fdy-check"><input type="checkbox"> Active</label></div>
  <div class="fdy-help">The code appears on every invoice.</div> <!-- spans the row -->
</div>
```

## Filter bar — `.fdy-filterbar`
A consistent filter row of `.fdy-field`s with a width rhythm (`--w-sm` · default · `--w-lg` ·
`--w-xl` · `--w-2xl`), one `--w-grow` field (usually search) absorbing the slack, and
`.fdy-filterbar__actions` pinned at the end. A control with **no label of its own** (a
`.fdy-check`, `.fdy-switch`, `.fdy-radio`, or a lone `.fdy-btn`) is given `--control-h` so it
centres on the input line instead of hanging below it. The bar aligns `flex-end` to line up
labelled fields, which would otherwise drop a 20px checkbox below a 32px input's centre.
`--actions-inline` places the actions right after the
last field instead of pinning them to the far end. It does not change where the bar wraps. Zero JS. Composes with `.fdy-table-toolbar` on a shared baseline.

## Slider — `.fdy-slider`
Native `<input type="range">` themed via `accent-color`; `freeday-slider.js` only mirrors the value
into an `<output>`. Modifiers `--accent` `--danger`. Wrapper `.fdy-slider-field` + `__head`,
value `.fdy-slider__value` (`data-fdy-prefix` / `data-fdy-suffix`), scale `.fdy-slider__scale`.

## Rating — `.fdy-rating`
A native radio group (arrow keys, form-associated). Filled vs empty differ by **fill, not colour
alone**. Modifiers `--sm` `--readonly` `--disabled` `--error`; star `.fdy-rating__star`. Read-only
variant is `role="img"` + `aria-label`; each interactive star needs a `.fdy-visually-hidden` label.

## Stepper / wizard — `.fdy-stepper`
Linear multi-step flow: marker → check, one panel at a time, back/next. Needs
`freeday-stepper.js`.

- `.fdy-stepper` (`<ol>`) of `.fdy-step` (`is-active` / `is-complete` set by JS, `is-error` set by
  **you**) · `.fdy-step__btn` `__marker` `__badge` `__label`
- `.fdy-step-panels` wrapping one `.fdy-step-panel` per step (`hidden` on the inactive ones)
- `.fdy-step-nav` with `data-fdy-step-prev` / `data-fdy-step-next` buttons

**A step with problems: `is-error` + `__badge`.** The marker turns danger and the label with it,
but colour is never the carrier — put the count in `.fdy-step__badge` and name it in text, because
a red ring says "something" and a reader who cannot see red is told nothing at all. The badge is a
**sibling** of the marker, not a child: the enhancer rewrites the marker's contents on every render,
so a badge inside it would vanish the first time the reader moved a step.

```html
<li class="fdy-step is-error">
  <span class="fdy-step__marker">2</span>
  <span class="fdy-step__badge" aria-hidden="true">3</span>
  <span class="fdy-step__label">Lines <span class="fdy-visually-hidden">— 3 problems</span></span>
</li>
```

**Leaving a step is refusable.** Next, and a forward jump to an already-reached step, both fire a
cancelable `fdy-step-before-change` (`detail: { from, to, waitFor }`). Going *back* never asks —
nothing is being committed.

```js
el.addEventListener('fdy-step-before-change', (e) => {
  e.preventDefault();                    // refuse now, when the answer is already known
  e.detail.waitFor = validate(e.detail.from);  // …or defer: a promise resolving false refuses
});
```

The enhancer disables both nav buttons and sets `aria-busy` on the `.fdy-stepper` while a promise is
outstanding, so a second click has nothing to aim at. Resolving to anything but `false` advances —
a handler that forgets to return is not read as a rejection — and a guard that **throws** advances
nothing, since it decided nothing. **How validity is decided stays with you**: the kit takes no
opinion on form libraries, and this event is the line that keeps it that way.

---

# Data

**`__btn` is optional.** For a **read-only indicator** put `__marker` + `__label` straight in the
`<li>`; for a **navigable** stepper wrap them in `<button class="fdy-step__btn">` (add `disabled`
for a step that is not reachable yet). Both draw the connector correctly: the marker carries its own lift
over the connector line, so omitting `__btn` cannot make the connector draw through the numbers. The
`__btn` version adds a `--space-2` gap between marker and label and `--space-2` padding on each side.

```html
<ol class="fdy-stepper">
  <li class="fdy-step is-complete"><span class="fdy-step__marker">1</span><span class="fdy-step__label">Email</span></li>
  <li class="fdy-step is-active"><span class="fdy-step__marker">2</span><span class="fdy-step__label">Verify</span></li>
</ol>
```

## Table — `.fdy-table`
Semantic static table. Wrap in `.fdy-table-wrap` (bordered surface) or `.fdy-table-scroll`
(horizontal scroll). Always a `<caption>` (use `.fdy-visually-hidden` if it shouldn't show) and
`<th scope="col">`. Numeric body cells get `.fdy-table__num` (right-aligned, tabular figures, data
font).

**`.fdy-table__num` aligns a `<td>`, not a `<th>`.** The class is specificity `(0,1,0)` and
`.fdy-table th` is `(0,1,1)`, so on a header cell the data font and the tabular figures arrive but
`text-align:left` from the header rule wins: the label stays left while the numbers under it go
right. Put the class on the header anyway for the font, then add `style="text-align:right"` to move
the label with them. That inline value is exactly what the typed `FdyTable` writes for a column with
`align: 'right'`, and it is the only thing no ancestor rule can outrank. The class is deliberately
left at its own weight: raising it would shift every numeric heading already shipped.

**`--striped`** zebras the even body rows. The tint is deliberately *half* a surface step, not the
full one hover uses, so hover still reads on a striped row instead of matching it — and stripe,
hover and selection are ordered so the later state always wins. Override the colour through the
Tier-3 token **`--fdy-table-stripe`** (set it on any ancestor; the rule reads it as a `var()`
fallback, so your value wins without a specificity fight). Frozen columns stay striped.

**Hover marks a target.** Only a row that does something answers the pointer: a row with
`.fdy-table__row--activatable`, which the typed wrappers put on every row when `rowActivatable` is
on. Every other row gets no tint. That includes the usual table, where row click is off
(`rowActivatable` is off by default) and the only actions are buttons inside the row: the row stays
still and each button keeps its own hover. A tinted row with no click handler promises a target that
is not there: people click it, nothing happens, and the button they needed was elsewhere in the row.
Striping keeps the eye on a line. A selected row keeps its selected colour either way. An inert row
hovers back to its own resting colour, stripe included, and a frozen cell to its opaque surface.

A row with `aria-current="true"` (any value but `false` and empty) is the **current** row: the one whose detail
is open beside the table. It gets the current list row's paint, the primary-soft wash and a 2px bar, here on the
row's first cell, and keeps it under the pointer.

**`.fdy-table__nowrap`** keeps a cell on one line: a date, or a document number such as
`JV-2026-0009-R`, which a narrow column otherwise breaks at its hyphens into three lines. The table
grows instead and its scroller takes the overflow. Put it on the header and on every cell of the
column. The typed tables do that for a column with `nowrap: true`.

**`--hover-all`** (`hoverAll`, Blazor `HoverAll`) tints every body row again, frozen cells included,
as every table did in 3.x. Use it when a tint helps reading rows that are not clickable, for example
a wide table read across many columns. `--hover-actionable` is gone in 4.0.0; a table that still
carries it gets the default, which behaves the same.

```html
<div class="fdy-table-wrap">
  <table class="fdy-table">
    <caption>Recent invoices</caption>
    <thead><tr><th scope="col">Invoice</th><th scope="col" class="fdy-table__num" style="text-align:right">Amount</th></tr></thead>
    <tbody>
      <tr><td>INV-1042</td><td class="fdy-table__num">1,240,000</td></tr>
    </tbody>
  </table>
</div>
```

**Frozen axes, `.fdy-table--sticky`.** For a grid read against two axes at once (a rate
matrix, a timetable) or a wide one whose identity columns must stay visible. `.fdy-table--sticky`
is the enabler: it separates the borders, because a collapsed border belongs to the table rather
than the cell and scrolls out from under whatever you froze. Then ask for the axes you have:

- **Header row:** add `.fdy-table--sticky-head`, and put `.fdy-table-scroll--frozen` on the
  wrapper (it scrolls both ways and is the scrollport the freeze resolves against; size it with
  `--fdy-table-frozen-h`, default `30rem`). It is a separate modifier because a table that only
  freezes columns scrolls with the **page**, and `top:0` against the page sticks the header under
  the viewport edge, over the app's own top bar.
- **Columns:** put `.fdy-table__freeze` on **every cell of the column, header included**, and give
  each frozen column its own `--fdy-freeze-left`: `0` for the first, then the summed widths of the
  frozen columns to its left. Mark the last one `.fdy-table__freeze--edge` so the reader can see
  where the frozen block ends. One frozen column needs no variable at all.

On raw markup the offsets are the caller's job because they depend on rendered column widths, which
CSS cannot sum, so measure them once after render (and on resize) and set the variable. The typed
tables do it for you: give a leading run of columns `freeze: true` (Blazor `Freeze = true`) and the
table adds the classes, measures the frozen header cells and sets each offset, again whenever one of
them resizes.

A frozen cell paints its own opaque surface, so on the current row (`aria-current`) and on a selected
row it paints the row's wash over that surface itself.

```html
<div class="fdy-table-scroll fdy-table-scroll--frozen" style="--fdy-table-frozen-h:26rem">
  <table class="fdy-table fdy-table--sticky fdy-table--sticky-head">
    <caption class="fdy-visually-hidden">Exchange rates, August 2026</caption>
    <thead><tr>
      <th scope="col" class="fdy-table__freeze fdy-table__freeze--edge">Date</th>
      <th scope="col" class="fdy-table__num" style="text-align:right">USD</th>
    </tr></thead>
    <tbody>
      <tr>
        <th scope="row" class="fdy-table__freeze fdy-table__freeze--edge">1 Aug</th>
        <td class="fdy-table__num">16,240</td>
      </tr>
    </tbody>
  </table>
</div>
```

## Data table — `.fdy-datatable`
> **Typed wrapper: `<FdyTable>`**. controlled: `columns` + `rows`, with sort/filter/page events (`update:pageIndex` · `onPageIndexChange` · `PageIndexChanged`) and `process` for driving a card list off the same processed set. The markup below is the raw enhancer path.

### Columns — the typed `FdyTableColumn<T>`

On Vue, React and Blazor, `columns` **is** the table: it is what those stacks write instead of the
markup hooks further down. `key` and `label` are required, every other field is optional. The
authored doc comments live on the type itself (`adapters/core/table-model.d.ts`, re-declared for
Blazor in `adapters/blazor/TableTypes.cs`); the list below is the discoverable copy, and `npm test`
fails if the two ever disagree.

| Field | Type | What it does |
|---|---|---|
| `key` | `string` | Row property key; the sort/filter identity and, unless `value` is set, the cell accessor. |
| `label` | `string` | Header label. |
| `labelHidden` | `boolean` | Render the label for assistive tech only; the header cell looks empty. |
| `sortable` | `boolean` | Show a sort toggle in the header. |
| `filter` | `'text' \| 'enum' \| 'number' \| 'date'` | Offer a column filter of this type (the funnel popover). The panel is several times wider than the funnel, so it hangs from the funnel's RIGHT edge and the rightmost column keeps the page's gutter; near the left edge of a narrow screen it slides right instead of off it. |
| `align` | `'left' \| 'right' \| 'center'` | Cell alignment. Default `left`. |
| `mono` | `boolean` | Render cells in the monospace data font (`.fdy-mono`). |
| `nowrap` | `boolean` | Keep the header and the cells on one line (`.fdy-table__nowrap`), for a date or a document number that a narrow column would break at its hyphens. The table grows and scrolls instead. |
| `freeze` | `boolean` | Freeze the column at the left edge while the table scrolls sideways (`.fdy-table--sticky`, `.fdy-table__freeze`, `--edge` on the last). Valid only on a leading run of columns: a frozen column after a plain one throws, naming it. The table measures the frozen header cells and sets each `--fdy-freeze-left`, again whenever one resizes. The selection checkbox column (`selectable`) is not frozen, so with both options the checkbox scrolls away under the frozen columns. |
| `sortType` | `'text' \| 'number' \| 'date'` | Override the comparator; defaults to one derived from `filter`, else `text`. |
| `value` | `(row: T) => unknown` | Custom accessor; defaults to `row[key]`. Feeds sort, filter and the default cell text. |
| `options` | `readonly string[]` | Explicit enum-filter options; they default to the distinct values in the rows on screen, so pass them in server-paged mode, where those are one page. |

Blazor spells the same fields `PascalCase` (`LabelHidden`, `SortType`), makes `Key`/`Label`
`required`, and adds one field with no TS twin: `Cell`, a `RenderFragment<TRow>` where Vue and React
use a slot.

A column of row controls is worth stating outright, because the obvious move is the wrong one:

```ts
const columns: FdyTableColumn<User>[] = [
  { key: 'email', label: 'Email', sortable: true, filter: 'text' },
  { key: 'total', label: 'Total', align: 'right', mono: true, sortType: 'number' },
  // Not `label: ''`. A <th> with no text announces as nothing, and the label also names this
  // column's sort button and filter popover, so it has to stay meaningful.
  { key: 'actions', label: 'Actions', labelHidden: true },
];
```

### Props — `<FdyTable>`

Controlled by default: hand it `columns` + `rows` and it filters, sorts and paginates internally;
provide the state prop for a concern and you own that concern instead. React names the callbacks
`onXChange`, Vue emits `update:x`, Blazor exposes `XChanged`.

| Prop | Type | What it does |
|---|---|---|
| `columns` | `ReadonlyArray<FdyTableColumn<Row>>` | The column contract documented above. |
| `rows` | `ReadonlyArray<Row>` | The current page's rows in server mode, the whole set in client mode. |
| `rowKey` | `(row: Row) => string \| number` | Row identity: keys, expansion, activation. |
| `sort?` · `onSortChange?` | `FdySortState \| null` · `(sort) => void` | Pass `sort`, **even as `null`**, to own sorting; omit it for the internal sort. |
| `filters?` · `onFiltersChange?` | `FdyFilterMap` · `(filters) => void` | The same, for filtering. |
| `page?` · `onPageChange?` | `FdyPageState` · `(page) => void` | Its **presence switches the table into server mode**: you own paging and get `{ index, size, total }` back. |
| `pageSize?` | `number` | Client mode: rows per page. Absent or 0 renders every row with no pager. |
| `pageIndex?` · `onPageIndexChange?` | `number` · `(index) => void` | Client mode: own the 0-based index while the table keeps filtering, sorting and paginating — this is what lets one external pager drive both a table and a card list. |
| `pageSizes?` · `onPageSizeChange?` | `readonly number[]` · `(size) => void` | Offer a rows-per-page control. Server mode reports the pick through the page event (read its `size`); client mode applies it itself and reports it too, so it works with nothing wired. |
| `pager?` | `boolean` | Default true. Turn it off to withhold the table's own footer when the screen renders one. |
| `loading?` · `loadingText?` | `boolean` · `string` | Show the in-table loading row, and the word in it. Default `Loading…`, the same name and the same default as Blazor's `LoadingText`, so a screen in another language translates the loading row the way it already translates the empty one instead of finding that only one of the two neighbouring states has a prop. |
| `emptyText?` · `empty?` | `string` · `ReactNode \| (ctx) => ReactNode` | The empty state as text, or as markup (React `empty`, Vue's `empty` slot). As a React function or through the Vue slot's props it receives `{ filtered, clearFilters }`: whether an active column filter is what emptied the table, and how to clear every filter (through `onFiltersChange` / `update:filters` when they are controlled). "No rows match" wants a Clear button, "nothing here yet" a Create one. |
| `ariaLabel?` | `string` | Names the table for assistive tech. |
| `rowActivatable?` · `onRowActivate?` | `boolean` · `(row) => void` | Rows become focusable and activate on click, Enter or Space. |
| `currentKey?` | `string \| number` | The row whose detail is open beside the table, in a master-detail screen (USAGE.md §7b): the row whose `rowKey` equals it renders `aria-current="true"`, and no other row carries the attribute. The kit paints it the way it paints the current list row, a primary-soft wash and a bar on the first cell. Use `aria-current`, not selection: `aria-selected` is the checkbox column's. Blazor `CurrentKey` (`object?`). |
| `rowClass?` | `(row: Row) => string \| undefined` | Per-row class hook, e.g. marking the selected row. |
| `expandedKeys?` · `renderRowDetail?` | `ReadonlyArray<string \| number>` · `(row) => ReactNode` | Controlled expansion: these keys get a full-width detail row. Vue uses the `row-detail` slot. |
| `striped?` | `boolean` | Zebra-stripe the body rows (`.fdy-table--striped`). |
| `hoverAll?` | `boolean` | Tint every body row on hover again, `.fdy-table--hover-all`, as every table did in 3.x. Without it only an activatable row (`rowActivatable`) answers the pointer. That includes the usual table where row click is off and the only actions are buttons inside the row: such a row gets no tint, and each button keeps its own hover. Turn it on when a tint helps reading rows that are not clickable, for example a wide table. Off by default. Blazor: `HoverAll`. |
| `selectable?` | `boolean` | Render the checkbox column and the bulk bar. |
| `selectedKeys?` · `onSelectedKeysChange?` | `ReadonlyArray<string \| number>` · `(keys) => void` | Controlled selection, as `rowKey` values — the same identity `expandedKeys` uses, because a key survives the re-fetch that replaces every row object. Omit `selectedKeys` and the column still works, keeping the selection internally. The callback fires in **both** modes, so a screen can watch the selection without owning it. Vue emits `update:selectedKeys`; Blazor binds `@bind-SelectedKeys`. |
| `bulkActions?` | `ReactNode` | React. Content in the bulk bar beside the count; Vue uses the `bulk-actions` slot (scoped: `keys`, `clear`), Blazor `BulkContent`. |
| `selectedText?` · `clearSelectionText?` | `string` | Bulk-bar copy. Defaults `{n} selected` (with `{n}` substituted) and `Clear`. |
| `selectAllLabel?` · `selectRowLabel?` · `bulkLabel?` | `string` | Accessible names for the header checkbox, each row checkbox, and the bulk-bar region. Defaults `Select all rows on this page`, `Select row`, `Bulk actions`. |
| `infoText?` · `pageSizeLabel?` | `string` | The footer this table draws itself: its range line (`{from}`, `{to}`, `{total}` substituted, every occurrence) and the visible word beside its rows-per-page control. Same names, same substitution and the same English defaults as `<FdyTableFooter>` below, `Showing {from}–{to} of {total}` and `Rows`, so a screen that moves between the table's footer and its own moves a prop instead of rewriting it. |
| `paginationLabel?` · `prevLabel?` · `nextLabel?` · `pageLabel?` | `string` | The accessible names inside that footer: the pager landmark, both arrows, and a numbered page button (`{n}` substituted). Defaults `Pagination`, `Previous page`, `Next page`, `Go to page {n}`. |
| `renderCell?` | `(column, row, value) => ReactNode` | React. Custom cell rendering; Vue uses the `cell` slot. |
| `toolbar?` | `ReactNode` | React. Content above the table; Vue uses the `toolbar` slot. |
| `onProcess?` | `(result: { rows, total }) => void` | React. The processed page after filter/sort/paginate, in **both** modes. Vue emits `process`, Blazor calls it `Process`. Render the same set elsewhere — a card list, a summary, a CSV export — without re-deriving the pipeline. |

Blazor matches this surface (`EmptyContent` in place of `empty`, `Toolbar` and `RowDetail` as
`RenderFragment`s) and is the one adapter that also exposes `FiltersChanged`. Its filter-aware
empty state is `EmptyTemplate`, a `RenderFragment<FdyTableEmptyContext>` (`Filtered`,
`ClearFilters`) that wins over `EmptyContent`.

**Select-all ticks the current page, not the whole result set.** A header checkbox that silently
selects rows the reader cannot see is how a bulk delete goes wrong, so it acts on the rows on
screen — and it is `indeterminate` while only some of them are ticked. Keys picked on *other* pages
are kept rather than dropped, so paging away and back does not lose them; the bulk bar's count is
the true total across pages, which is why it can read higher than the rows in view. `Clear` empties
the whole selection. A row checkbox stops its own click, so ticking a row in a `rowActivatable`
table selects it instead of navigating away from it.

The interactive table: global search, sort, per-column filters, row selection + bulk bar,
pagination. Needs `freeday-table.js`. Wrap the whole thing in `.fdy-datatable` + `data-fdy-table`
(`data-page-size="N"`).

- Toolbar: `.fdy-table-toolbar` · `__search` `__spacer` `__count` (hooks `data-fdy-table-search`,
  `data-fdy-table-count`)
- Bulk bar: `.fdy-table-bulkbar` · `__count` `__spacer` `__actions` (hooks `data-fdy-table-bulk`,
  `data-fdy-table-bulk-count`, `data-fdy-table-bulk-clear`)
- Header cells: `<button class="fdy-table__sortbtn" data-fdy-sort>` (`data-fdy-sort="number"` for
  numeric); `data-fdy-filter="text|enum|number"` on the `<th>` adds the funnel
  (`.fdy-table__filterbtn` / `__filterwrap` → panel `.fdy-filter` · `__title` `__list` `__check`
  `__range` `__foot`)
- Selection: `.fdy-table__selcol` cells with `data-fdy-select-all` / `data-fdy-row-select`
- Rows: `.fdy-table__row--activatable` (clickable rows), `.fdy-table__detailrow` (expandable
  detail), `.fdy-table__state` (in-table empty/loading row)
- Footer: `.fdy-table-footer` · `__info` (`data-fdy-table-info`) + optional `__size` (a label and a
  rows-per-page control) + `<nav class="fdy-pagination" data-fdy-table-pagination>`. The typed
  wrappers render `FdyCombo` there, **never a native `<select>`**, whose open list is an OS menu no
  stylesheet reaches. In the raw path the control is app-authored markup (its options *are* the
  offer) carrying `data-fdy-table-page-size`; the enhancer only wires it, and listens for both
  `change` and the `fdy-change` a `.fdy-combo` emits, so either kind works.
- Sort values: put the raw value in `data-sort-value` when the cell text is formatted.
- **Language: English throughout, on every path.** The vanilla enhancers wrote Indonesian until
  2.0.0 while the typed wrappers wrote English, which meant an app mixing the two paths read as
  two products. A Blazor app mixes them by construction, since `FreedayBlazor.initAll` runs the
  enhancers. The defaults are now English everywhere, and the suite enforces it rather than
  stating it.
  **Dates are the exception, and deliberately so:** the datepicker formats through `Intl` using the
  nearest `lang` (usually `<html lang>`), falling back to `en`. An Indonesian app writes `lang="id"` and gets
  Indonesian month and weekday names with no configuration at all, which is a better hatch than anything
  the kit could invent, because it is the platform's.
- **Overriding an enhancer's strings.** This is also the migration path for an Indonesian app
  upgrading past 2.0.0. Each enhancer keeps its strings in one `TEXT` table and
  reads them through `textOf()`, so any of them can be replaced per element with
  **`data-fdy-text-<key>`**, the key kebab-cased. No forking, and no rendering the nodes yourself.
  (HTML lowercases attribute names, so a camelCase key like `filterText` is written
  `data-fdy-text-filter-text`; the run-together spelling still resolves.):

  ```html
  <div data-fdy-table
       data-fdy-text-info="Showing {from}–{to} of {total}"
       data-fdy-text-selected="{n} selected"
       data-fdy-text-filter="Column filter">…</div>
  ```

  `{n}`, `{from}`, `{to}`, `{total}`, `{name}`, `{max}` and `{label}` are substituted where the
  string supports them. Validation messages take the same shape on the `<form>`
  (`data-fdy-text-required`, `data-fdy-text-type`, …), narrower than the per-field
  `data-fdy-msg-<alias>` that still wins. `Freeday.toast()` takes `closeLabel` in its options
  object. `npm test` asserts no enhancer string is written outside its `TEXT` table, so a new one
  arrives overridable or not at all — a claim that was only half true until **2.2.0**, when the
  guard stopped looking for the line that writes to the DOM and started reading every literal in
  the file. The old shape could not see a string handed to a helper, which is how ten datepicker
  labels, the timepicker's, the cascade's two defaults, the table's `Min`/`Maks` filter
  placeholders and the chart's `Seri 1` all sat outside it.

**Where a filter panel opens, on both paths.** `.fdy-filter` is lifted into the top layer and
anchored to its funnel by `freeday-popover.js` on the raw path and by `usePopover` on the typed one,
so the raw path needs that file loaded beside `freeday-table.js` (`dist/freeday.js` has both). Four
things follow, and the raw path moved to meet the typed one in 3.9.0 rather than the other way
round. The panel's RIGHT edge lines up with the funnel's, because a 24px icon in a column header is
no guide to where a 14rem form should hang, and the rightmost column is where that used to push the
panel off the page; it is clamped to stay on screen either way, so the leftmost column slides right
instead of hanging off. It sits 4px below the funnel, the kit's one gap, where the raw path used to
keep 4px below and 8px from the viewport edge. It flips above the funnel when there is no room
below, which the raw path never did. And it keeps the `min-width:14rem` the stylesheet asks for,
which the typed path used to lose to an inline floor taken from the funnel's own 24px. The panel is
a child of its own `<th>` on both paths: the top layer is what escapes a card's `overflow:hidden`
now, and a panel parked on `<body>` is outside any open modal `<dialog>`, which makes it inert, so a
filter in a table inside a modal painted a form that refused every click.

**Testing note:** a column's filter button and the dialog it opens deliberately share one
accessible name (`Filter <column>`), since a dialog named after its trigger is the normal pattern. In a
Playwright/Testing-Library suite that means `getByLabel('Filter Name')` resolves to two elements;
reach for `getByRole('button', { name: 'Filter Name' })` instead.

**Rows per page.** Pass `pageSizes` (Vue/React `:page-sizes="[10, 20, 50]"`, Blazor
`PageSizes="…"`) and the footer grows a rows-per-page control between the range and the pager.
Omit it for none, which is the unchanged default. Picking a size keeps the reader on the row they were looking
at rather than dropping them on page 1.

- **server mode:** reported through `update:page` / `onPageChange` / `PageChanged`, the same event
  as a page click, carrying the new `size`. Read `size` to tell the two apart.
- **client mode:** the table applies it itself, so the control works with nothing wired, and also
  emits `update:pageSize` / `onPageSizeChange` / `PageSizeChanged` for a caller that wants to
  persist the choice. Changing the `pageSize` prop wins back.

A footer with a size control stays visible on a single page. Otherwise picking "100" on a
ninety-row list would remove the only way back to twenty.

**Typed wrapper: `<FdyTableFooter>`.** The footer alone (`page` in, `update:page` /
`onPageChange` / `PageChanged` out), for the one shape that cannot use the table's own: a
**responsive** list, where a `.fdy-datatable` at `lg` and a `.fdy-list` below it are two renderings
of one page of rows. A footer inside the table is inside the half a phone hides, so those screens
render it once, outside both, with `pager={false}` on the table.

### Props — `<FdyTableFooter>`

| Prop | Type | What it does |
|---|---|---|
| `page` | `FdyPageState` = `{ index, size, total }` | The page being shown. `size` drives both the range text and the rows-per-page control's value. |
| `onPageChange?` | `(page: FdyPageState) => void` | React. A page click or a size change. Vue emits `update:page`; Blazor `PageChanged`. |
| `pageSizes?` | `readonly number[]` | Offer a rows-per-page control. Omit it and the footer is range + pager only. Picking a size reports the new `size` together with the index that still holds the row the reader was looking at. |
| `infoText?` | `string` | The range line, with `{from}`, `{to}` and `{total}` substituted. Default `Showing {from}–{to} of {total}`, the enhancer's `info` string. |
| `pageSizeLabel?` | `string` | The word beside the rows-per-page control, which also names that control for a screen reader. Default `Rows`. |
| `paginationLabel?` | `string` | Accessible name of the pager landmark. Default `Pagination`. |
| `prevLabel?` | `string` | Accessible name of the previous-page arrow. Default `Previous page`. |
| `nextLabel?` | `string` | Accessible name of the next-page arrow. Default `Next page`. |
| `pageLabel?` | `string` | Accessible name of a numbered page button, with `{n}` substituted. Default `Go to page {n}`. |

**Saying it in another language.** The raw path has had `data-fdy-text-<key>` since 1.39.0 and this
one had nothing, so a Vue, React or Blazor app that does not speak English could only rewrite the
band by hand. One did: eighty one lines of its own markup, to change five words. The six string
props above are the hatch that was missing. Where the enhancer already keys a string the prop
carries that key's name, `infoText` for `info`, `prevLabel` for `prev`, `nextLabel` for `next`,
and the same `{from}` `{to}` `{total}` `{n}` substitution, every occurrence replaced, so an app on
both paths writes one wording once. The other three have no enhancer twin because on the raw path
that markup is the app's own: the word beside the rows-per-page control, the pager landmark's name,
and the name of a numbered page button. It is `pageSizeLabel` and not `rows`, since the enhancer's
`rows` key is the table's `{n} rows` count, a different string.

Omit a prop and you get the English above, so nothing already shipped moves. `FdyTable` takes all
six under the same names and hands them to the footer it draws itself, so a table keeps its own
footer and still speaks the app's language. For one version it did not, and the only way out was to
switch the footer off: a hatch that opened only if you stopped using the table.

`pager={false}` plus your own `<FdyTableFooter>` is still the route for a **responsive** list, where
one band has to serve a table at `lg` and a card list below it, and that is now the only reason to
reach for it. Wording alone is not one.

**Who draws the pager.** The table renders its own footer (range + pager) whenever there is more
than one page. Two ways to take it over:

- **client mode:** pass `pageIndex` (with `pageSize`, without `page`) and drive it yourself;
- **either mode:** pass `pager={false}` (Vue `:pager="false"`, Blazor `Pager="false"`) and render
  your own control. In server mode this is the only way: the app already owns the page there, and
  was still being handed a second control. The typical shape is a responsive list (a table at `lg`,
  `.fdy-list` below it) where one pager has to serve both views so they cannot disagree.

Do not hide the footer with CSS. `display:none` works, but it reaches into a component's internals
and breaks the moment the class changes.

## Pagination — `.fdy-pagination`
The block class on the `<nav>` is a **structural hook only**. It carries no rule of its own; the
`__list` / `__link` / `__ellipsis` elements do all the styling, and the data table targets
`data-fdy-table-pagination`. Keep it on the wrapper anyway, for consistency with the rest of the kit
— and the kit keeps it too: the enhancer sets it on the element it finds, and all three typed
footers render it, so a selector or an e2e assertion on the block matches either path.

`<nav class="fdy-pagination" aria-label="Pagination">` → `<ul class="fdy-pagination__list">`;
each item is a `.fdy-pagination__link` (`<button>` when navigable, `<span aria-current="page">`
for the current page, `<span aria-disabled="true">` for a dead arrow) and
`.fdy-pagination__ellipsis` for the gap.

## States — `.fdy-state`
Empty / error placeholder for a data area. `--danger` for failures. Parts: `__icon`
(`aria-hidden="true"`) `__title` `__text` `__actions`. Put it inside the card or table area it
replaces.

`--compact` is the same state inside a small card or dashboard widget: icon and text on one line,
`__actions` pushed to the end. Omit `__title`. Give a failed load its own `--compact --danger` line
rather than rendering zero: a widget that shows 0 for a request that failed reads as "nothing to
do", the opposite of what happened.

**Which state to render: `useLoad`** (Vue and React, from the same import path). One data load as
one value, so a screen cannot be loading and failed at once, show its empty state beside its error,
or show a form filled with defaults after the load meant to fill it failed:

| `state.status` | Also holds | Render |
|---|---|---|
| `'idle'` | nothing | nothing yet |
| `'loading'` | `previous`: the last good data, or `null` | skeleton or `FdyTable`'s `loading` |
| `'error'` | `error`, `previous` | `.fdy-state--danger` with Try again. Never the empty state. |
| `'ready'` | `data` | the data, or one of the three empty states when it has none |

```js
const { state, load } = useLoad((signal) => fetchInvoices(month.value, signal));
onMounted(load);
watch(month, load);
```

- `load()` aborts the request before it (the fetcher receives an `AbortSignal`) and discards any
  answer that arrives after a newer load started, so a quick change of filter never leaves the
  older result on screen. Unmounting aborts what is in flight.
- It returns a promise that settles when that load does and never rejects; the error is in `state`.
- Data from an earlier load is reachable only as `previous`, so showing stale rows while reloading,
  or beside an error, is a decision visible in the template. A form that edits loaded data renders
  only under `'ready'`.
- In React `load` is stable and calls the latest fetcher, so `useEffect(() => { void load(); },
  [month, load])` is enough.

## Charts — `data-fdy-chart`
> **Typed wrapper: `<FdyChart>`**. data props in all three (`type` + `values` / `series`); it repaints on data change, so `FreedayChart.update(el)` is only for the raw path below. It paints through the enhancer: on Vue and React it needs `import '@cahyo-dimas/freeday'` once at app entry, which only `FdyKanban` shares with it. Without it the slot content stays and no chart is drawn.

### Props — `<FdyChart>`

| Prop | Type | What it does |
|---|---|---|
| `type` | `'line' \| 'area' \| 'bar' \| 'sparkline' \| 'donut'` | Which chart to draw. |
| `values?` | `ReadonlyArray<number>` | One series. |
| `series?` | `ReadonlyArray<FdyChartSeries>` | Several: each `{ label, values }`. Use one or the other, not both. |
| `labels?` | `ReadonlyArray<string>` | Category labels: the x axis, or the donut's slices. |
| `format?` | `'number' \| 'percent' \| 'currency' \| 'count'` | How values are written in labels and the donut centre. `count` is for whole units and keeps the y ticks whole numbers. |
| `stacked?` | `boolean` | Bar charts: stack the series instead of grouping them side by side. |
| `legend?` | `'auto' \| 'always' \| 'none'` | `auto` shows one when there is more than one series. |
| `colors?` | `ReadonlyArray<string>` | Per-series override. Each entry is a semantic token name (`primary`, `accent`, `success`, `warning`, `danger`, `info`), `neutral` for a category that is neither good nor bad news, or a categorical slot `chart-1`…`chart-8`. Omit for the default fixed-order palette. |
| `color?` | `string` | The same, for a single-series chart (sparkline, simple bar or line). |
| `center?` | `string \| number` | Donut only: what to print in the middle. |
| `aria-label?` | `string` | React. The chart's accessible name, and in practice the **whole** text alternative: a named chart's painted subtree is `aria-hidden`, see the a11y note in this section. Vue and Blazor set it as a plain attribute (Blazor's parameter is `AriaLabel`). |
| `children?` | `ReactNode` | React. Content inside the element before the chart paints. The renderer replaces it, so it is a pre-paint placeholder, not a text alternative. |

Blazor adds `ChildContent` for the same placeholder role.

Pure SVG/CSS, no dependency, re-colours with the theme. Needs `freeday-chart.js`; call
`FreedayChart.update(el)` after changing data (or use `FdyChart` in Vue/React/Blazor).

- Types: `sparkline` `bar` `line` `area` `donut`
- Roots: `.fdy-sparkline` · `.fdy-bars` · `.fdy-donut` · `.fdy-chart-xy` (built for line/area/bar)
- Data: `data-values="1,2,3"` (single series) or `data-series='[{"label":"A","values":[…]}]'`
  (multi), `data-labels="Jan,Feb"`, `data-fdy-stacked`, `data-fdy-center` (donut)
- Colour: `data-fdy-color="primary"` or `data-fdy-colors="success,warning,danger"` for semantic token
  names **or** `chart-1`…`chart-8` slots to pin a category's colour. `neutral` is for a category that is
  neither good nor bad news, such as deleted documents in a status donut; it is the same grey as a plain
  `.fdy-status` dot. Multi-series defaults to the
  validated categorical palette `--chart-1`…`--chart-8`.
- **Its two strings are overridable**, and until 2.2.0 neither was: a series with no `label` fell
  back to `Seri 1` — Indonesian, three months after 2.0.0 turned the enhancers English — and the
  donut's centre caption was hard-coded. Both take the usual hook now:
  `data-fdy-text-series="Series {n}"` and `data-fdy-text-total="Total"`.
- Format: `data-fdy-format="number|percent|currency|count"`. `count` writes every value as a whole number and
  puts the y ticks on whole steps (a series of 0 and 1 gets `0, 1`, not `0.25, 0.5, 0.75`); the other formats keep
  four tick intervals. Legend: `data-fdy-legend` (`none` to drop);
  axes `data-fdy-axes`
- Sizing is already set by the kit. Never put a `height` on the chart root (a root height fights
  `aspect-ratio` instead of setting it). `.fdy-chart-xy__plot` is `width:100%` + `aspect-ratio` +
  `min-height:8rem`, and the plot reads two knobs, set on the chart or on any ancestor:
  `--fdy-chart-plot-ratio` (default `16 / 9`) and `--fdy-chart-plot-max-h` (default `none`). A full-width
  trend on a wide column takes `--fdy-chart-plot-max-h: 20rem`: the height is capped, the width stays
  100%, and ticks and labels keep their size. `min-height` still wins over a smaller cap. `.fdy-bars` is
  a fixed `height:9rem`; `.fdy-sparkline` is an inline-block `8rem × 2.25rem`.
- Axis type: `--fdy-chart-tick-size` (default `var(--text-xs)`) sets the y-tick and x-label size on
  `.fdy-chart-xy`. It is a real CSS size: a cartesian chart's `viewBox` is measured to its plot, so
  one user unit is one pixel, and the renderer reads it back to size the y-gutter and to decide how
  many x-labels fit. Set the token rather than `font-size` on `__tick`/`__xlabel`, or the gutter and
  the autoskip will still be computed from the old size.
- A11y: every chart is `role="img"` + an **author-supplied** `aria-label`, and that label is the
  *entire* text alternative, so write one that carries the numbers rather than just the shape. The renderer
  marks everything it draws `aria-hidden="true"` (legend, bar values and labels, donut centre, the
  SVG), so nothing inside the chart competes with your label or repeats it. `role="img"` alone would
  **not** have done that: it is Children Presentational per ARIA, but browsers keep the subtree in
  the accessibility tree anyway, so the kit hides it rather than relying on the spec. That hiding
  needs a name to work from: a chart with **no** `aria-label`/`aria-labelledby` keeps its contents
  exposed, because an image with neither a name nor any text is worse than one that leaks its
  legend. Any `<table>`/text placed inside the element is **pre-render only** and is replaced on
  render. Good: `aria-label="Monthly posting trend: Posted 62% → 88%, Draft 24% → 16%"`.
- Internal parts (set by JS, useful for overrides): `.fdy-chart__legend` (+`--row`) `__swatch`
  `__tip`; `.fdy-bars__col` `__bar` `__track` `__label` `__val`; `.fdy-chart-xy__plot` `__grid`
  `__tick` `__xlabel` `__line` `__area` `__bar` `__dot` `__band`; `.fdy-donut__ring` `__seg`
  `__center` `__hit`; `.fdy-sparkline__line` `__area` `__dot`.

## Tree view — `.fdy-tree`
Native `<details>` hierarchy, with zero JS for expand/collapse. `.fdy-tree__branch` on `<details>`,
`.fdy-tree__leaf` on a leaf `<li>`, plus `__chevron` and `__icon` svgs inside `<summary>`.
`.fdy-tree--checkbox` + `data-fdy-tree` (needs `freeday-tree.js`) adds cascading selection:
`.fdy-tree__check` on each `<input class="fdy-checkbox">`; checking a branch checks its children,
a partial set makes the branch indeterminate. Checking never toggles expansion.

## List (flat rows) — `.fdy-list`
The **flat** row container: one bordered surface, hairline dividers, **no shadow**. This is what a
responsive `.fdy-datatable` should become below `md`, rather than a stack of `.fdy-card`s, which carries
`--shadow-lift` and turns ten rows into ten floating objects.

- `.fdy-list` on a `<ul>`/`<ol>` (list-style is reset for you) or a `<div>`
- `.fdy-list__row` is one row; `--interactive` for hover feedback, `--button` when the row **is** the
  control (render it as a real `<button>`/`<a>`; the UA box is reset without losing the list surface)
- **Current row:** in a list beside a detail panel (master-detail), mark the row whose detail is open
  with `aria-current="true"`. The kit paints it with `--color-primary-soft` and a 2px bar on its left
  edge, drawn in `--color-primary-strong`. Put `aria-current` on the `.fdy-list__row` element itself (the `<button>`/`<a>` in the `--button` form), because that is the element the paint targets. Use `aria-current`, not `aria-selected`, which belongs to listbox and grid; move
  it when the detail changes, and remove it (or set `"false"`) on the row you leave.
- Row internals: `.fdy-list__main` (truncating stack) → `.fdy-list__title` + `.fdy-list__meta`, and
  `.fdy-list__aside` pinned right
- **Disabled:** `disabled` on the `<button>` (or `aria-disabled="true"` when the row is an `<a>`/
  `<div>`) dims the row and withdraws the hover tint and the pointer cursor, same as every other
  control in the kit. Do not hand-roll it: an undimmed row that still lights up under the pointer
  reads as clickable while it is refusing input.
- **Flush:** `.fdy-list--flush` drops the list's border, radius, surface and clip, for a list that fills a pane
  which already has its own edge and scroll. Row dividers, hover, focus ring, current-row paint and the
  disabled state live on the rows and stay. `overflow` is `visible`, so if the app makes the group header
  sticky, it sticks to the scrolling column instead of the list. Denser rows need no modifier: `data-density="compact"` on the list or
  any ancestor tightens a row to 12px by 16px padding.
- **Groups:** `.fdy-list__group` is a list item holding a `.fdy-list__grouphead` (text, not a control) and a
  nested list named by it with `aria-labelledby`, so a screen reader announces "list, Invoice batch, 2 items".
  A line sits above a group that follows another top-level item and between the rows inside a group, none
  between the header and its first row. Works in the bordered and the flush list.
- Not `.fdy-list-reset`, which only strips UA bullets/indent from a semantic list.
- Not for three bullet points in a dialog either. **A plain bulleted list is a plain `<ul>`/`<ol>`,
  no class**, and that is supported: `base.css` deliberately leaves lists alone, so native bullets
  and indent survive (a test keeps it that way). The exception is a utility framework run with its
  preflight on, which strips them.

```html
<ul class="fdy-list">
  <li>
    <button type="button" class="fdy-list__row fdy-list__row--button">
      <span class="fdy-list__main">
        <span class="fdy-list__title">Northwind Trading</span>
        <span class="fdy-list__meta">INV-2042 · due 12 Jul <span class="fdy-badge fdy-badge--warning">Overdue</span></span>
      </span>
      <span class="fdy-list__aside fdy-mono">290,000</span>
    </button>
  </li>
</ul>
```

Flush list with a group, inside a pane:

```html
<ul class="fdy-list fdy-list--flush">
  <li class="fdy-list__group">
    <div class="fdy-list__grouphead" id="g-1">Invoice batch, 2 attachments</div>
    <ul class="fdy-list-reset" aria-labelledby="g-1">
      <li><button type="button" class="fdy-list__row fdy-list__row--button">…</button></li>
      <li><button type="button" class="fdy-list__row fdy-list__row--button">…</button></li>
    </ul>
  </li>
</ul>
```

## Description list — `.fdy-dl`
Key–value detail view: `<dl class="fdy-dl">` with `<dt>`/`<dd>` pairs, each label beside its value.
`--rows` stacks each label above its value in one column. Every `dd` wraps a long unbreakable value
(an email, an order code, a 13-digit phone) inside its column instead of printing over the next one.

**`--grid` is the facts panel:** caption above value, each pair wrapped in a `<div>` (valid inside
`<dl>`), in as many columns as the list's **own** width holds, never more than three. It is sized
by the element, not the window, so the same markup is three columns in a wide main column and one
column in a narrow side rail, with no modifier. `--fdy-dl-col-min` (default `14rem`) is the
narrowest a column may get.

```html
<dl class="fdy-dl fdy-dl--grid">
  <div><dt>Customer</dt><dd>PT Sumber Makmur</dd></div>
  <div><dt>Email</dt><dd>procurement@sumbermakmur.co.id</dd></div>
  <div><dt>Phone</dt><dd class="fdy-mono">0812345678901</dd></div>
</dl>
```

A fact is not a field: use this for read-only values, `.fdy-form-grid` only where something can be
typed.

---

# Feedback

## Copy a value — `[data-fdy-copy]`
A button that copies a value the reader takes somewhere else: an external document number, an
event ID. Needs `freeday-copy.js`; uses `Freeday.toast()` for its feedback.

```html
<dd>
  <span class="fdy-mono">INV-2026-00042</span>
  <button type="button" class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-btn--sm"
          data-fdy-copy="INV-2026-00042" aria-label="Copy invoice number"><!-- copy svg --></button>
</dd>
```

- **The value is the attribute.** Write it from the same variable as the visible text; a table row
  needs no ids to find its own cell. An empty value copies nothing, so render the button only when
  there is something to copy.
- One delegated listener on the document: a button rendered later needs no hydration.
- The toast says `Copied.` on success. Without a Clipboard API (plain `http`, an old browser) or
  when the write is refused, a sticky danger toast tells the reader to copy by hand. A copy that
  silently does nothing is the one outcome it never produces. Override both strings per button
  with `data-fdy-text-copied` / `data-fdy-text-failed`.
- Emits bubbling `fdy-copy` with `detail.value` and `detail.ok`.
- Name the button for its value (`Copy invoice number`); an icon alone has no name.
- Inside a clickable table row the click still reaches the row's handler. Stop it there if copying
  should not also open the row.

## Alert — `.fdy-alert`
Inline message. Modifiers `--info` `--success` `--warning` `--danger`. Parts `__icon` `__body`
`__title` `__text` `__close`. The danger variant takes `role="alert"`.

```html
<div class="fdy-alert fdy-alert--danger" role="alert">
  <div class="fdy-alert__body">
    <span class="fdy-alert__title">Failed</span>
    <span class="fdy-alert__text">Connection to the server was lost.</span>
  </div>
  <button class="fdy-alert__close" type="button" aria-label="Dismiss">&times;</button>
</div>
```

## Toast — `Freeday.toast()`
Transient notification in a live region. Imperative only:

```js
const node = Freeday.toast({ variant: 'success', title: 'Saved', message: 'INV-1042 saved.' })
Freeday.toast({ variant: 'danger', title: 'Failed', message: '…', key: 'net-fail' }) // same key replaces
Freeday.toast({ message: 'Still uploading…', timeout: 0 })   // 0 = stays until dismissed
Freeday.dismiss('net-fail')  // or Freeday.dismiss(node)
```
Every field is optional; it returns the toast element. **`timeout`** is ms before it auto-dismisses,
default `4000`, and `0` makes it stick — the enhancer has honoured it since it was written, but this
line did not exist until 3.0.0, so every app that needed a sticky error toast hand-rolled one.
Classes (rendered for you):
`.fdy-toast-region`, `.fdy-toast` (+`--info` `--success` `--warning` `--danger`) · `__accent`
`__body` `__title` `__text` `__close`.

**Above modals, and not by z-index.** The region is a `popover` and re-enters the **top layer** as
each toast lands, because `.fdy-modal` is a native `<dialog>`. See the note under Modal below. If
a toast of yours is hidden behind something, a bigger `z-index` is not the fix; check whether that
something is in the top layer too. Where the Popover API is unavailable (before Chrome 114 /
Safari 17 / Firefox 125) the region falls back to a fixed block at `z-index: 200`, which cannot
clear an open modal, the message is still announced to a screen reader.

## Confirm — `Freeday.confirm()`
A yes/no question before an action that cannot be taken back. Imperative, like the toast. Needs
`freeday-confirm.js`; renders a `.fdy-modal--sm`.

```js
const yes = await Freeday.confirm({
  title: 'Delete order?',
  message: 'Order SO-1042 will be deleted permanently.',
  details: ['2 payments are deleted with it'],   // optional, shown as a list
  acceptText: 'Delete order', rejectText: 'Keep', // name the action
  tone: 'danger',                                 // 'primary' (default) | 'danger'
})
```

- Resolves `true` on accept, `false` on reject, **Escape, or a click on the backdrop**. One dialog
  gives one answer.
- `details` is for a confirm that has to name its findings. Five findings folded into `message`
  read as one long sentence.
- Focus starts on the reject button, so an Enter that was meant for the page behind cannot
  confirm. Focus returns to the opener when it closes, and the dialog leaves the DOM.
- Text is set as text, never parsed as HTML, so a record name can go into `message` as is.
- The buttons carry `data-fdy-confirm-accept` / `data-fdy-confirm-reject`. A test needs them: an
  accept labelled "Delete" shares its accessible name with every row's own Delete button.
- Defaults are `Confirm` / `Cancel`; pass `acceptText` / `rejectText` instead of relying on them.
- Vue and React call it as is. Blazor awaits it through interop:
  `await JS.InvokeAsync<bool>("Freeday.confirm", new { title = "Delete order?", tone = "danger" })`.
- An "unsaved changes" guard is three lines on top of it, in your router's leave hook:
  `return isDirty() ? Freeday.confirm({ … }) : true`.

## Tooltip — `.fdy-tooltip`
Hover/focus only, never the sole carrier of information. Wrap in `.fdy-tooltip-wrap`; the trigger
gets `aria-describedby` → the `.fdy-tooltip[role="tooltip"]` `id`.

## Progress & spinner
`.fdy-progress` + `.fdy-progress__bar` (set `style="width:N%"`); `--indeterminate` for unknown
duration. `role="progressbar"` with `aria-valuenow/min/max` (omit `valuenow` when indeterminate).
`.fdy-spinner` (+`--sm` `--lg`) with `role="status"` + `aria-label`.

## Busy overlay — `Freeday.busy()`
Blocks the screen while an operation runs — a save that must not be double-submitted, a report the
server is still building. Imperative only, and that is the design, not a shortcut:

```js
Freeday.busy({ caption: 'Posting invoice…' })   // returns the element
Freeday.idle()                                  // releases it
```

- `caption?` — what is happening. Announced politely (`role="status"`). Omitted, it falls back to
  the kit's default, overridable page-wide with `data-fdy-text-caption` on `<html>`.
- `delay?` — ms before it appears, default `120`, `0` shows immediately. An operation that finishes
  in 80ms should never flash a scrim; that reads as a glitch rather than as progress. `idle()`
  cancels a still-pending show, so a fast operation leaves nothing behind.
- `mark?` — an `Element` to use instead of the spinner. **Element only, never an HTML string** — a
  string here would be an injection point in every app that passed user text through it. Brand marks
  are yours; the kit ships the box and one spinner.

Classes (rendered for you): `.fdy-busy` (+`.is-open`) · `__panel` `__mark` `__caption`.

**One overlay, always.** A second `busy()` while one is up replaces the caption instead of stacking
a second scrim. That is the whole reason there is no component API and no markup to hand-write: two
of these on screen, with two captions, from two components that each thought they owned it, is the
bug this prevents.

**It is not a dialog.** Nothing asks a question and nothing can be dismissed, so there is no focus
trap and no Escape. Interaction is removed with `inert` on every other child of `<body>` — and only
on the ones the kit set it on, so an app's own `inert` is never cleared. Focus is parked on the panel
and handed back to the element that had it once `idle()` runs, because by then that element's
ancestor is inert and the browser would otherwise have dropped focus to `<body>`.

**Above modals, and not by z-index.** Like the toast region it is a `popover`, so it enters the top
layer over an open `<dialog>`. Where the Popover API is missing it falls back to a fixed layer at
`z-index: 190`, which cannot clear an open modal — the same trade the toast region documents.

## Skeleton — `.fdy-skeleton`
Size-matched placeholders so nothing shifts when data lands: `--title` `--text` `--circle`
`--avatar` (+`--avatar-sm` `--avatar-lg`, exactly `.fdy-avatar`'s box).

---

# Navigation

## Bottom navigation — `.fdy-bottomnav`
The bar a **phone** application puts its three-to-five most-used destinations on, where a thumb
reaches them. Shown only at `max-width:720px`; on a desktop the sidebar already carries the same
links, and a second copy would be duplication.

Not part of `.fdy-app`'s markup: it is `position:fixed`, so it works from anywhere inside the
shell, and an application that does not want one pays nothing. Put **`.fdy-app--has-bottomnav`** on
the shell to reserve room for it — without that, the last row of every list ends underneath the bar,
and a row nobody can scroll to is a row nobody knows is there. The typed shells do this for you: pass the bar through `bottomnav` (Vue slot, React prop) or `BottomNavContent` (Blazor).

- Items are `<a class="fdy-bottomnav__item">` with `__icon` / `__label`; the current one gets
  `aria-current="page"` — the same contract `.fdy-nav__item` uses, so "you are here" has one
  meaning in this kit, not two.
- Targets are at least 44px tall. Under that a tap becomes a retry, and this bar is pressed more
  than any other control in a phone application.
- Labels are **not** optional. An icon-only bar asks every user to have already learned what each
  glyph means. Long labels ellipsis rather than wrap, so the bar keeps one height.
- Bottom padding includes `env(safe-area-inset-bottom)`, so labels do not sit under the home
  indicator on a notched phone.
- **`--fdy-bottomnav-h`** is the bar's stated height (a 44px item, the vertical padding and the top
  hairline), declared on `.fdy-app--has-bottomnav`. The bar is drawn at that height, and
  `.fdy-actionbar` reads it to rest on top of the bar. The trade-off: a taller app font overflows
  into the bar's padding instead of making the bar taller.

```html
<nav class="fdy-bottomnav" aria-label="Main">
  <a class="fdy-bottomnav__item" href="/dashboard" aria-current="page">
    <span class="fdy-bottomnav__icon"><!--svg--></span>
    <span class="fdy-bottomnav__label">Dashboard</span>
  </a>
  <a class="fdy-bottomnav__item" href="/schedule">
    <span class="fdy-bottomnav__icon"><!--svg--></span>
    <span class="fdy-bottomnav__label">Schedule</span>
  </a>
</nav>
```

## Action bar — `.fdy-actionbar`
One to three actions pinned to the bottom of the screen, where a thumb reaches them on a phone: the
sign-in button, approve and reject on a document, save at the end of a long form. Put it as the last
child of the page content (`.fdy-app__main`), or of one page wrapper such as `.fdy-page` inside it. The
wrapper must be the last in-flow content of main and have no bottom padding, border or margin of its own;
the fixed bottom nav and closed dialogs may follow it. A bar inside a modal or drawer is not offset.
Nested deeper than one wrapper (inside a form, say), the bar still rests on the nav while scrolling but stops short of it at the end of the page. An in-flow block after the wrapper is overlapped at the end of the page.
It holds `.fdy-btn` elements. They share the width, and
the primary action goes last, nearest the thumb.

- It is `position: sticky`, so it keeps its place in the flow and never covers the last row above it.
- In a shell with `.fdy-app--has-bottomnav`, below 720px it rests on top of the bottom nav, using
  `--fdy-bottomnav-h` (declared on that shell). Elsewhere it clears the home indicator with
  `env(safe-area-inset-bottom)`.
- Below 720px it runs edge to edge, like the bottom nav, by cancelling main's side padding. The
  wrapper rule holds here too: a wrapper between main and the bar adds no side padding, border or
  margin. The bar's own side padding clears a landscape notch.
- No ARIA of its own: it is a row of buttons, and each keeps its own name.
- CSS only. Vue, React and Blazor use the same markup.

```html
<main class="fdy-app__main">
  <!-- the screen -->
  <div class="fdy-actionbar">
    <button class="fdy-btn fdy-btn--ghost" type="button">Reject</button>
    <button class="fdy-btn" type="button">Approve</button>
  </div>
</main>
```

## Nav (menu) — `.fdy-nav`
Navigation links, **vertical by default** (the app shell sidebar), horizontal with `--horizontal`. Items are `<a class="fdy-nav__item">` with
`__icon` / `__label` / `__badge`; the current one gets `aria-current="page"`. `__icon` is a box that
centres what it holds, so an icon component that sizes its own svg sits level with the label.
Nested groups are native `<details>`:

- `.fdy-nav__tree` + `<summary class="fdy-nav__item">` + `.fdy-nav__caret` → children in
  `.fdy-nav__sub`
- `.fdy-nav__group` + `<summary class="fdy-nav__grouplabel">` → a collapsible section
- **`--flat` on the `<nav>` is the static variant**: group labels that never collapse. It drops the
  disclosure caret, returns the label to `cursor: default`, and removes the divider between groups,
  so `.fdy-nav__grouplabel` can be a plain `<p>`/`<div>` heading ("OVERVIEW", "ADMINISTRATION")
  outside any `<details>`. Reach for it instead of undoing those three rules per app — which is what
  two consoles did for four months, because this line used to claim `--flat` "drops the surface",
  and it never did: `.fdy-nav` paints no surface to drop.
- **`--fit`** is a nav that is only a list of links: as tall as its links and never a scroller.
  `.fdy-nav` is also the sidebar's scrolling region (`flex:1`, `overflow-y`), so in a sidebar with a
  short nav above a long one, Saved over a chat history, the short one gets `--fit` and the long one
  stays plain and scrolls. Their items line up.

  ```html
  <aside class="fdy-app__sidebar">
    <div class="fdy-app__brand">…</div>
    <nav class="fdy-nav fdy-nav--fit" aria-label="Library">
      <a class="fdy-nav__item" href="/saved">Saved</a>
    </nav>
    <nav class="fdy-nav" aria-label="Chats"><!-- the long, scrolling list --></nav>
  </aside>
  ```
- **`--horizontal`** lays the same links out as a row, for a **top-nav application** (primary
  navigation in `.fdy-appbar` or `.fdy-app__topbar`, no sidebar). Same item, same states, same
  `aria-current="page"`; the row scrolls if it runs out of width. On `.fdy-appbar--primary` the
  links go on-colour automatically.

```html
<header class="fdy-appbar">
  <a class="fdy-appbar__brand" href="/">Acme</a>
  <nav class="fdy-nav fdy-nav--horizontal" aria-label="Main">
    <a class="fdy-nav__item" href="/invoices" aria-current="page">Invoices</a>
    <a class="fdy-nav__item" href="/customers">Customers</a>
  </nav>
  <span class="fdy-appbar__spacer"></span>
  <div class="fdy-appbar__actions"><!-- buttons --></div>
</header>
```

> **Which one for navigation?** A nav link is a link marked `aria-current="page"`, never
> `aria-selected` (invalid ARIA on an anchor) and never `role="tab"`. Use `.fdy-nav--horizontal`
> for an application's **primary** navigation. For **routed sub-navigation** that should look like
> tabs (`/settings/profile` · `/settings/billing`), put `.fdy-tabs__list` / `.fdy-tabs__tab` on
> plain `<a>`s, since those classes honour `aria-current="page"` too, and do **not** add the tab roles
> or `freeday-tabs.js`, which promise a keyboard contract routes do not have.

## App bar — `.fdy-appbar`
Standalone top bar (distinct from the shell's `.fdy-app__topbar`). Modifiers `--sticky`
`--elevated` `--dense` `--primary` (a primary fill; `.fdy-btn--ghost` buttons
and `.fdy-nav__item` links in it go on-colour, other controls keep their own colours), and `--framed`, which lines the bar's
contents up with a `.fdy-frame` below it (see Frame). Parts `__brand` `__spacer` `__actions`.
A mark in `__brand` is an `<svg>` (1.5rem square) or an `<img>` (1.5rem tall at its own width, so a
logo that is not square keeps its shape). The shell's `.fdy-app__brand-mark` sizes an `<img>` inside it the
same way, and the box takes the image's width.
It ships **no link class of its own**. Put `<nav class="fdy-nav fdy-nav--horizontal">` in it
for primary navigation (see Nav above).

## Frame — `.fdy-frame`
A centred content column with a maximum width and a gutter on each side, for an app without the
`.fdy-app` shell: a standalone `.fdy-appbar` over the page. Put `.fdy-appbar--framed` on the bar and
`.fdy-frame` around the page. Both read the same two tokens and compute the same content box, so the
brand lines up with the content's left edge and the bar's actions with its right edge at every width,
while the bar's background still runs edge to edge.

- `--fdy-frame-max` (default `90rem`) is the content width, without the gutters. `--fdy-frame-gutter`
  (default `--space-8`, and `--space-5` at 720px and below, the same as `.fdy-app__main`'s padding) is
  the space on each side. Moving from a `box-sizing:border-box` wrapper whose `max-width` included its
  padding, subtract both gutters: a 92rem wrapper with 1.5rem gutters is `--fdy-frame-max: 89rem`.
- Set either on `:root` or on an ancestor that holds both the bar and the frame. A gutter you set
  applies at every width, phones included; for a different phone gutter, set it in your own media query.
- Both measure against their parent's width, so the bar and the frame must share one (normally the page).
- Inside `.fdy-app__main` the frame is inset by main's own padding. It is meant for apps without the shell.
- CSS only. Vue, React and Blazor use the same markup.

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

## Popover — `.fdy-popover`
A small non-modal dialog opened from a button. It stays open while the user changes several choices, such
as language and then theme from an avatar. For one action and done, use `.fdy-menu`. The behaviour comes
from `freeday-popover.js`, written once for every stack.

```html
<div data-fdy-popover>
  <button class="fdy-btn fdy-btn--text fdy-btn--icon" type="button"
          aria-haspopup="dialog" aria-expanded="false" aria-controls="prefs" aria-label="Preferences">
    <span class="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span>
  </button>
  <div class="fdy-popover fdy-popover--end" id="prefs" role="dialog" aria-labelledby="prefs-title" hidden>
    <div class="fdy-popover__header"><h2 class="fdy-popover__title" id="prefs-title">Preferences</h2></div>
    <div class="fdy-popover__section"><!-- .fdy-btn-group, aria-pressed --></div>
    <div class="fdy-popover__section"><!-- .fdy-btn-group, aria-pressed --></div>
  </div>
</div>
```

- The root `[data-fdy-popover]` holds exactly one trigger (`[aria-haspopup="dialog"]`, a `<button>`) and one `.fdy-popover` panel.
- Classes: `__header`, `__title`, `__section` (a section that follows the header or another section gets a top border), and `--end`, which
  lines the panel's right edge up with the trigger's. The width is `--fdy-popover-w`, default `20rem`, clamped to the viewport.

**Accessibility contract.** The trigger is a `<button>` with `aria-haspopup="dialog"`; the kit sets
`aria-expanded` and `aria-controls`. The panel has `role="dialog"` (no `aria-modal`, no focus trap) and a
name from `aria-labelledby` (its title) or `aria-label`. The kit gives the panel an `id` (`fdy-popover-<n>`)
when it has none. An icon-only trigger needs `aria-label`.

| Action | Result |
|---|---|
| Click, Enter or Space on the trigger (closed) | Request open (reason `trigger`). If not cancelled: panel shown in the top layer, `aria-expanded="true"`, focus to the first focusable control in the panel, or to the panel itself (`tabindex="-1"`) if it has none. |
| Click on the trigger (open) | Request close (reason `trigger`). |
| Change a choice inside the panel | Nothing: the panel stays open. The app applies and persists the choice. |
| Activate an element with `data-fdy-popover-close` inside the panel | Request close (reason `close-button`). |
| Escape while focus is in the panel or on the trigger | Request close (reason `escape`). It is decided on the document after the page's own handlers, so an inner control (including React's typed controls) that handles Escape keeps it. When it closes the popover it calls `preventDefault`, so an enclosing modal `<dialog>` stays open. |
| Pointer press outside the panel and the trigger | Request close (reason `outside`). The trigger and the panel are excluded, so a click on the trigger toggles once. Focus is not moved on the vanilla path; under a typed wrapper the close is applied after the app answers, which can be before the browser moves focus, so focus may return to the trigger when the press itself takes no focus. |
| Focus leaves the root (trigger and panel together), e.g. Tab past the last control or Shift+Tab past the trigger | Request close (reason `tab`). Focus continues where it went; there is no trap. Moving between the panel and the trigger is not leaving. A `focusout` with no `relatedTarget` is ignored: pointer presses are handled by the outside rule, and Safari on macOS does not focus a clicked button. |
| Another popover opens with no press or focus leaving this one (from code, or through a wrapper) | Request close of this one (reason `other-opened`). Only one popover is open at a time unless the app cancels. A press on another popover's trigger is a press outside this one, so that case closes it with reason `outside`. |
| Scroll or resize while open | The panel repositions, and flips above when there is no room below. |
| Trigger `disabled` | Nothing happens. |
| Root removed from the DOM while open | Document-level listeners are removed (checked on the next pointer press and on `close`). |

**Focus on close, one rule.** When the panel closes, if focus is inside it, focus moves to the trigger;
otherwise focus stays where it is. That covers Escape, the close button and a close the app starts, and
the outside press and Tab cases where focus has already moved.

**Events.** Both bubble from the root, are cancelable, and fire before anything changes:
`fdy-popover-open` (`detail.reason` is `trigger`) and `fdy-popover-close` (`detail.reason` is one of
`trigger`, `close-button`, `escape`, `outside`, `tab`, `other-opened`). If nobody cancels, the kit applies the
change. If a handler calls `preventDefault`, nothing changes, and the app decides.

One gesture can produce more than one request. A press on a focusable element outside asks to close as
`outside` and then, as focus moves there, as `tab`, when the first request was cancelled or the close is
deferred (always the case under a wrapper). Requests are idempotent: answer each the same way.

**API.** `FreedayPopover.open(root)` and `FreedayPopover.close(root)` apply the state and dispatch nothing;
they are the app's decision. `open` moves focus into the panel as in the table. `FreedayPopover.init(root)`
binds one root explicitly and returns a boolean (whether it found a trigger and a panel). `open(root)` binds
first and throws a `TypeError` when the root has no trigger or panel. `[data-fdy-ignore]` stops automatic
hydration only: `init` still binds inside an ignored subtree, and stamps `data-fdy-popover-ready` only
outside one. The typed wrappers call `init` themselves, so a `FdyPopover` works inside the Vue/React `FdyDrawer`.

**Without the Popover API** (iOS 15) the panel toggles `[hidden]` over its own `position:absolute` CSS
(under `:where([data-fdy-popover])`, which makes the root `position:relative; display:inline-block`, and an app
can override it). An ancestor with `overflow` can clip the panel there.

### Typed wrapper: `<FdyPopover>`
Vue (`v-model:open`) · React (`open` + `onOpenChange`) · Blazor (`@bind-Open`). Each renders the markup above
with generated ids and a static `hidden`, and calls `FreedayPopover.init`, `open` and `close`. Vue and React
render over the enhancer, so they need `import '@cahyo-dimas/freeday'` once at app entry.

Pick the trigger's class for what it holds. The default `fdy-btn fdy-btn--ghost` suits a text or icon trigger
that should look like a button. An avatar already has its own circle, so give it `fdy-btn fdy-btn--text
fdy-btn--icon`: no frame at rest, a wash on hover.

```vue
<FdyPopover v-model:open="prefsOpen" title="Preferences" trigger-label="Preferences" align="end"
            trigger-class="fdy-btn fdy-btn--text fdy-btn--icon">
  <template #trigger><span class="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span></template>
  <div class="fdy-popover__section"><!-- language buttons, aria-pressed --></div>
</FdyPopover>
```

```tsx
<FdyPopover open={prefsOpen} onOpenChange={setPrefsOpen} title="Preferences" triggerLabel="Preferences" align="end"
            triggerClass="fdy-btn fdy-btn--text fdy-btn--icon"
            trigger={<span className="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span>}>
  <div className="fdy-popover__section">{/* language buttons, aria-pressed */}</div>
</FdyPopover>
```

```razor
<FdyPopover @bind-Open="_prefsOpen" Title="Preferences" TriggerLabel="Preferences" Align="end"
            TriggerClass="fdy-btn fdy-btn--text fdy-btn--icon">
    <TriggerContent><span class="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span></TriggerContent>
    <ChildContent><div class="fdy-popover__section">@* language buttons, aria-pressed *@</div></ChildContent>
</FdyPopover>
```

The wrappers report only the boolean; `reason` stays on the DOM event. Leaving `open` unchanged refuses a request. Any element
inside the content with `data-fdy-popover-close` closes it. Vue and React throw a `TypeError` naming the missing import
when `window.FreedayPopover` is not loaded. Blazor calls `FreedayPopover.init` through JS interop, so a missing global
surfaces as a `JSException`, and an `init` that returns `false` throws an `InvalidOperationException` (the popover root has
no trigger or panel). Blazor `Align` is `"start"` or `"end"`; any other value throws `ArgumentException`.

`triggerDisabled` (Blazor `TriggerDisabled`, `#149`) renders the trigger as a native disabled button: no click, no
Tab stop, no keys. When it turns on while the panel is open, the wrapper closes the panel and reports `false`. A
panel the app opens behind a trigger that is already disabled stays open. In Vue, attributes that are not props fall
through to the root `[data-fdy-popover]` element, so style the trigger with `triggerClass`, or with `:deep()` from a
scoped style.

### Props — `<FdyPopover>`

Vue (`v-model:open`) · React (`open` + `onOpenChange`). The wrapper cancels every request and applies the app's answer.

| Prop | Type | What it does |
|---|---|---|
| `open` | `boolean` | Controlled: whether the panel is shown. |
| `title` | `string` (Vue) · `ReactNode` | Names the panel (`aria-labelledby`). |
| `onOpenChange` | `(open: boolean) => void` | React. Vue emits `update:open`. |
| `trigger` | `ReactNode` | React. Vue: the `trigger` slot. |
| `triggerLabel?` | `string` | Accessible name for the trigger button. |
| `triggerClass?` | `string` | Classes for the trigger button. Default `fdy-btn fdy-btn--ghost`. |
| `align?` | `'start' \| 'end'` | Which edge of the trigger the panel lines up with. Default `'start'` (Blazor `Align`: `"start"`). |
| `triggerDisabled?` | `boolean` | The trigger's native `disabled`: no click, no Tab stop, no keys. Turning it on while the panel is open closes the panel and reports `false`. Default `false`. |
| `id?` | `string` | React. Lands on the root element. |
| `children?` | `ReactNode` | React. The panel body. Vue: the default slot. |

### Parameters — `<FdyPopover>` (Blazor)

| Parameter | Type | What it does |
|---|---|---|
| `Open` | `bool` | Whether the panel is open. Bind with `@bind-Open`. |
| `OpenChanged` | `EventCallback<bool>` | The kit asks to open (`true`) or close (`false`). Leave `Open` as it is to refuse. |
| `Title` | `string` (`[EditorRequired]`) | Names the panel (`aria-labelledby`). |
| `TriggerContent` | `RenderFragment?` | The trigger's content (an avatar, an icon, text). |
| `TriggerLabel` | `string?` | Accessible name for the trigger; needed when `TriggerContent` is not text. |
| `TriggerClass` | `string` | Classes for the trigger button. Default `fdy-btn fdy-btn--ghost`. |
| `Align` | `string` | `"start"` (default) or `"end"`: which trigger edge the panel lines up with. |
| `TriggerDisabled` | `bool` | The trigger's native `disabled`. Turning it on while the panel is open closes the panel and raises `OpenChanged(false)`. |
| `ChildContent` | `RenderFragment?` | The panel body, usually one or more `.fdy-popover__section`. |

## Breadcrumb — `.fdy-breadcrumb`
`<nav class="fdy-breadcrumb" aria-label="Breadcrumb">` → `<ol class="fdy-breadcrumb__list">` with
`.fdy-breadcrumb__item` (last one `aria-current="page"`, no link), `.fdy-breadcrumb__link`, and
`.fdy-breadcrumb__sep` marked `aria-hidden="true"`.

`aria-current="page"` belongs to the crumb that **is** this page, not to whichever crumb is last. A
trail that stops at the parent (a record form whose last crumb is its list) keeps that crumb a
link with no `aria-current`; otherwise the reader is told they are on the list while looking at a
record. A crumb for a menu group that has no page of its own is plain text in the item, not a link
to nowhere.

## Tabs — `.fdy-tabs`
APG tabs: arrows, Home/End, roving tabindex. Needs `freeday-tabs.js`.
`.fdy-tabs__tab` marks its active state from **`aria-selected="true"` or `aria-current="page"`**,
so the same look serves routed sub-navigation built from plain links. See the note under Nav.

**Which arrows move the selection** comes from the tablist's `aria-orientation`: Left and Right by
default, Up and Down when it says `vertical`. One axis per tablist, the way APG maps it. The other
pair stays unmapped, so Left and Right over a column of tabs still reach whatever else on the page
wants them. Home and End answer either way.

> **The strip's line is an inset `box-shadow`, not a `border-bottom`** (`#052`; through 3.1.0 it
> was a border, so an app upgrading past that release changes the override with it). To
> remove it — a strip inside a header that draws its own rule — override `box-shadow:none`;
> `border-bottom:0` no longer reaches it. The swap is not cosmetic: `.fdy-tabs__list` scrolls
> horizontally, a scroll container clips its descendants to the padding box, and the tab's
> `margin-bottom:-1px` (which lifted its 2px underline onto that border) therefore pushed the
> underline's lower half into the clip — the underline painted 1px, and the strip carried 1px of
> vertical scroll that ate trackpad gestures. A shadow paints on the box, not on the scrolled
> content, so the line needs no overhang to sit under. Guarded in `browser/tabs-strip.mjs`.

```html
<div class="fdy-tabs" data-fdy-tabs>
  <div class="fdy-tabs__list" role="tablist" aria-label="Invoice detail">
    <button class="fdy-tabs__tab" role="tab" id="t-1" aria-controls="p-1" aria-selected="true">Summary</button>
    <button class="fdy-tabs__tab" role="tab" id="t-2" aria-controls="p-2" aria-selected="false" tabindex="-1">Items</button>
  </div>
  <div class="fdy-tabs__panel" role="tabpanel" id="p-1" aria-labelledby="t-1" tabindex="0">…</div>
  <div class="fdy-tabs__panel" role="tabpanel" id="p-2" aria-labelledby="t-2" tabindex="0" hidden>…</div>
</div>
```

### Vertical — `.fdy-tabs--vertical`

The same tabs turned down the page: the list on the leading side, the panel beside it. For a
settings screen whose sections are a list, not a strip.

```html
<div class="fdy-tabs fdy-tabs--vertical" data-fdy-tabs style="--fdy-tabs-list-w:16rem">
  <div class="fdy-tabs__list" role="tablist" aria-orientation="vertical" aria-label="Settings">
    <button class="fdy-tabs__tab" role="tab" id="s-1" aria-controls="sp-1" aria-selected="true">Identity</button>
    <button class="fdy-tabs__tab" role="tab" id="s-2" aria-controls="sp-2" aria-selected="false" tabindex="-1">Posts</button>
  </div>
  <div class="fdy-tabs__panel" role="tabpanel" id="sp-1" aria-labelledby="s-1" tabindex="0">…</div>
  <div class="fdy-tabs__panel" role="tabpanel" id="sp-2" aria-labelledby="s-2" tabindex="0" hidden>…</div>
</div>
```

- **Two markers, and they are not the same marker.** `.fdy-tabs--vertical` decides the look,
  because the two-column box belongs to `.fdy-tabs` and a stylesheet cannot reach a parent from a
  child. `aria-orientation="vertical"` on the tablist decides the keyboard, because that is what an
  assistive technology announces and APG asks for it on a vertical tablist regardless. Write
  **either** one: `freeday-tabs.js` fills in the attribute when it finds the class without it, so
  the ARIA can never drift from the layout. An `aria-orientation` you wrote always wins, including
  when you write `horizontal` on a widget that carries the class.
- **Selection is a soft fill.** A bar down the leading edge would be the wrong translation:
  sideways the marker is an underline beneath the tab it belongs to, and turned ninety degrees that
  line lands between two tabs and points at the wrong one. So the vertical variant spends
  `--color-primary-soft` behind `--color-primary-strong`, the same pair
  `.fdy-nav__item[aria-current="page"]` and the picker options already use for “this is where you
  are” in a vertical list. The strip's own line (`box-shadow`) is dropped with the underline.
- **Column width:** `--fdy-tabs-list-w` on `.fdy-tabs` (default `auto`, so the column hugs the
  longest label). Set the token rather than a `width` on `.fdy-tabs__list`: the variant sets the list's
  `width` from the token at higher specificity than a one-class rule, so a plain
  `.fdy-tabs__list{width:…}` is silently overridden.
- **It does not collapse on a narrow screen**, and the breakpoint is yours because the kit cannot
  know whether these tabs span the viewport or sit in a 20rem drawer. Going back to a row takes three
  rules, since the variant turns both boxes. The row keeps the vertical look (a soft-filled selection,
  no strip line, no underline); for the strip itself, also restore the list's `box-shadow` and the
  tabs' `border-bottom`, `white-space:nowrap` and selected background:

  ```css
  @media (max-width: 63.9375rem) {
    .settings-tabs.fdy-tabs--vertical { display: block; }
    .settings-tabs .fdy-tabs__list { flex-direction: row; width: auto; overflow-x: auto; }
    .settings-tabs .fdy-tabs__panel { padding: var(--space-4) 0 0; }
  }
  ```

  The keyboard stays on Up and Down across that switch, because `aria-orientation` is an attribute
  and a media query cannot reach it. A list of sections is still a list of sections at 320px, which
  is why the axis is read from the attribute and never from the painted layout.
- Measured in `browser/tabs-vertical.mjs`, which also holds the line that a strip with no
  `aria-orientation` behaves and paints exactly as it did before the variant existed.
- **A picker in a narrow container: `.fdy-tabs--picker-narrow`**, opt-in, on the strip or the
  vertical variant. When the tabs' own width is 40rem or less, a `.fdy-tabs__picker` (a wrapper
  holding one combo of the same sections) replaces the list. It is a container query, so tabs in a
  20rem drawer on a desktop switch too. Below Safari 16 the same rule applies by viewport width, which
  covers phones and leaves a narrow drawer on a wide screen with its list.
  - **Raw path:** add the class. `freeday-tabs.js` builds the picker first in the root, names it
    after the tablist's `aria-labelledby` or `aria-label` (else `data-fdy-text-picker`, default
    `Section`), and keeps tab and picker in step both ways. It needs `freeday-select.js`, which
    `dist/freeday.js` carries.
  - **Vue, React, Blazor:** tabs whose state lives in your framework render the picker themselves:
    a `FdyCombo` bound to the same value as the tabs, inside `<div class="fdy-tabs__picker">`, placed
    **before** `.fdy-tabs__list`.
  - The list is hidden only when a picker precedes it, so the class on tabs with no picker changes
    nothing, and no width can leave a screen without a way between its sections.
  - Use it when the labels are long or there are more than about four tabs. A strip of three short
    labels fits a phone as it is.

  ```html
  <div class="fdy-tabs fdy-tabs--vertical fdy-tabs--picker-narrow" data-fdy-tabs>
    <div class="fdy-tabs__list" role="tablist" aria-label="Settings sections">…</div>
    <div class="fdy-tabs__panel" role="tabpanel" …>…</div>
  </div>

  <!-- Vue: the picker is yours, bound to the state the tabs already read. One label names both:
       FdyCombo takes ariaLabelledby, and an aria-label on it would land on its root, not its button. -->
  <span id="sections" class="fdy-visually-hidden">Settings sections</span>
  <div class="fdy-tabs fdy-tabs--vertical fdy-tabs--picker-narrow">
    <div class="fdy-tabs__picker">
      <FdyCombo v-model="tab" :options="sections" aria-labelledby="sections" />
    </div>
    <div class="fdy-tabs__list" role="tablist" aria-orientation="vertical" aria-labelledby="sections">…</div>
    …
  </div>
  ```

---

# Overlays

## Modal — `.fdy-modal`
> **Typed wrapper: `<FdyModal>`**. Vue (`:open` + `@close`) · React (`open` + `onClose`) · Blazor (`@bind-Open`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

### Props — `<FdyModal>`

| Prop | Type | What it does |
|---|---|---|
| `open` | `boolean` | Controlled: your state decides. The wrapper cancels the native `cancel` event so the DOM can never disagree with it. |
| `title` | `string` (Vue) · `ReactNode` | Names the dialog through `aria-labelledby`. Vue also offers a `title` slot when the heading needs markup. |
| `onClose` | `() => void` | React. Vue emits `close`. Fires from Escape, a backdrop click and the ×, all three of which exist only under `dismissible`. |
| `size?` | `'sm' \| 'md' \| 'lg' \| 'wide' \| 'cfl'` | Dialog width. `cfl` is the choose-from-list layout: 46rem wide, with an unpadded flex-column body that does not scroll (the list inside it does) and a `space-between` footer. `FdyCfl` applies it itself; an ordinary dialog that only needs the width should not use it. |
| `dismissible?` | `boolean` | Whether Escape, the backdrop and the × can close it. Off means the reader has to take a footer action, which is the point of a blocking confirm. |
| `closeLabel?` | `string` | Accessible name for the × button. Default `Close`. |
| `footer?` | `ReactNode` | React. Vue: the `footer` slot. |
| `children?` | `ReactNode` | React. The body. Vue: the default slot. |

Blazor binds `@bind-Open` and takes `TitleContent` / `ChildContent` / `FooterContent`, plus
`OnClose`. `CloseLabel` used to be Blazor-only, which left the × in Vue and React fixed at `Close`;
all three stacks carry it now.

A dismissible modal reports every Escape as a close request and stays open while the app keeps `open` true, so a form can ask "discard the change?" as often as the key is pressed.

Native `<dialog>`: the browser gives the focus trap and the backdrop. Escape goes through the wrapper.
When a choose-from-list or popover inside the modal uses the key, the wrapper leaves it to that widget,
so the first press closes the widget and the next one reaches the modal. Sizes `--sm` `--md` `--lg`
`--wide`; `--cfl` for the choose-from-list dialog.

**Scrim.** The backdrop is `rgba(10,12,25,.5)` with a 2px blur. Two component tokens change it:
`--fdy-modal-scrim` takes a colour and `--fdy-modal-scrim-blur` takes a length (`0` for none). Set them on
`:root` for the whole app, on any ancestor of the dialog for one region, on the `<dialog>` for that one, or at
runtime with `element.style.setProperty`. The nearest one wins. The drawer reads the same pair, so the two
overlays agree. With neither set, the scrim is the one above, and an engine whose `::backdrop` does not inherit
custom properties keeps it.

```css
:root { --fdy-modal-scrim: rgba(0,0,0,.2); --fdy-modal-scrim-blur: 8px; }
```

```js
dialog.style.setProperty('--fdy-modal-scrim-blur', '0');
```

**It is in the TOP LAYER.** `showModal()` paints the dialog above every stacking context on the
page, so no `z-index` anywhere can put anything over it. Only another top-layer element (a
`popover`, or another modal) can. It also makes the rest of the document inert, which means
`elementFromPoint` outside the dialog returns the dialog: do not use a hit test to check what is
painted on top of a modal, because it will tell you the dialog is, even when it visibly is not. Parts `__header` `__title` `__body` `__footer`
`__close`. The body scrolls (under `--cfl` the list inside it does); the footer never clips. `aria-labelledby` → the title's `id`;
`data-close` on any button that should close it.

**Stacking two overlays is supported.** Modal and drawer are both `<dialog>` opened with
`showModal()`, so both enter the top layer and paint in the order they were opened. A confirm
modal opened from inside an open drawer paints **above** it, and neither needs a `z-index` for
that. Escape closes the topmost first, so cancelling returns to the still-open drawer; a second
Escape then closes the drawer. Closing them out of order is fine too: closing the drawer while the
modal is up leaves the modal open, painted and dismissible.

One caveat, and it is the browser's rather than the kit's: **the second overlay's Escape can only
be refused if both were opened by a real gesture.** A `showModal()` that runs from script (a timer,
or after an `await` that outlived the click) still closes only the topmost, but its `cancel` event
arrives **non-cancelable**, so `preventDefault()` on it is ignored and an "unsaved changes, stay
open" guard silently stops working. Routing Escape through app state instead, which is what the
typed wrappers do, is unaffected: the dialog closes and your state follows it.

*Correction to 1.51.1, which said such a dialog has its close watcher grouped with the one below so
that a single Escape closes both.* That happens only on a page that has received **no user input at
all**: a test harness, never an app. Six seconds after one click the overlays are still
independent. Open overlays with real clicks in a test, or a stacking assertion fails for a reason
that is not the kit. Both rules measured on Chromium 133 and 151, and pinned as a matrix in
`browser/overlay-stack.mjs`.

## Drawer — `.fdy-drawer`
> **Typed wrapper: `<FdyDrawer>`**. Vue (`:open` + `@close`) · React (`open` + `onClose`) · Blazor (`@bind-Open`). In those stacks use the wrapper; the markup below is for stacks without an adapter (and is what the wrapper renders).

### Props — `<FdyDrawer>`

The modal's props with `side` in place of `size`; the behaviour notes there apply here too.

| Prop | Type | What it does |
|---|---|---|
| `open` | `boolean` | Controlled, as with the modal. |
| `title` | `string` (Vue) · `ReactNode` | Names the drawer (`aria-labelledby`). |
| `onClose` | `() => void` | React. Vue emits `close`. |
| `side?` | `'left' \| 'right'` | Which edge it slides from. |
| `dismissible?` | `boolean` | Escape, backdrop and × on or off. |
| `closeLabel?` | `string` | Accessible name for the × button. Default `Close`. |
| `footer?` | `ReactNode` | React. Vue: the `footer` slot. |
| `children?` | `ReactNode` | React. The body. Vue: the default slot. |

Blazor: `@bind-Open`, `TitleContent` / `ChildContent` / `FooterContent`, `OnClose`, `CloseLabel`.

Temporary side panel on native `<dialog>`, left by default, `--right` to flip. Parts `__header`
`__title` `__body` `__footer` `__close`. Open it from any
`<button data-fdy-drawer="<dialog id>">`. Needs `freeday-drawer.js`.

Opened with `showModal()`, so it is in the **top layer** on the same terms as the modal, including
opening a modal over an open drawer, which is supported and described under
[Modal → *Stacking two overlays*](#modal--fdy-modal). It slides in on `transform` and never animates
opacity: wait on its position, not on `opacity`, if you need to know when it has arrived.

Its scrim reads the modal's knobs, `--fdy-modal-scrim` and `--fdy-modal-scrim-blur` (see Modal → *Scrim*).

## Accordion — `.fdy-accordion`
Native `<details>`, zero JS: `.fdy-accordion__item` on each `<details>`, content in
`.fdy-accordion__panel`, the trigger is the `<summary>`.

## Carousel — `.fdy-carousel`
Scroll-snap slides + arrows + dots; optional `data-fdy-autoplay` (pauses on hover/focus). Needs
`freeday-carousel.js`. Parts `__viewport` `__slide` `__arrow` (+`--prev` `--next`) `__dot` `__dots`.
Root is `role="region" aria-roledescription="carousel"` + `aria-label` + `tabindex="0"`; each slide
is `role="group" aria-roledescription="slide"`.

`data-fdy-autoplay="<ms>"` pauses while the pointer is over the carousel or focus is in it, and
resumes only when neither holds. Under `prefers-reduced-motion: reduce` it never runs, and the arrows,
dots and arrow keys scroll without animation. Quick repeated presses each move one slide, counted
from the slide the last press was heading to.

---

# Display

## Card — `.fdy-card`
Parts `__head` `__body` `__title` `__desc` `__action` `__footer`. Modifiers:

- `--elevated` raises it (use sparingly; most surfaces are flat)
- `--interactive` gives cursor + hover-lift to a card that *has* a click handler. **Presentational
  only:** it is the one affordance in the kit whose correctness lives outside it, because the CSS cannot
  know whether a handler exists, so the modifier without a control (a card that looks clickable and
  swallows every click) and a control without the modifier both fail silently. Pair it with a real
  control, normally the stretched target below.
- `--button` is for a card that **is** the control: render it as `<button>` and add this to reset
  the UA button box **without** losing the card surface/border
- `.fdy-card--button` never replaces keyboard semantics. A clickable card must be a real
  `<button>` or `<a>`.
- **Disabled:** on `--button` or `--interactive`, `disabled` (or `aria-disabled="true"`) dims the
  card and withdraws the pointer cursor and the `--interactive` hover-lift. A card with neither
  modifier has no disabled style.
- The card is `position:relative`, so a badge or ribbon you absolutely position inside it anchors
  to the card. That is also what keeps hidden labels inside it from escaping. See *Containment*.

**Header band: `__head`.** A mark, the title and the card's way out on one row, with a rule under
it from edge to edge. The action sits beside the title so it is in the same place on every card;
under the content it moved each time the content grew. The title truncates rather than wrapping
under the action. The mark is an `.fdy-avatar --sm --square --tone-N`, so its tints are the ones
the contrast gate already covers; pick the tone for what the card is **about** and keep it fixed.

```html
<article class="fdy-card">
  <header class="fdy-card__head">
    <span class="fdy-avatar fdy-avatar--sm fdy-avatar--square fdy-avatar--tone-3" aria-hidden="true"><!-- icon --></span>
    <h3 class="fdy-card__title">Due today</h3>
    <div class="fdy-card__action"><a class="fdy-btn fdy-btn--text fdy-btn--sm" href="/queue">View all</a></div>
  </header>
  <div class="fdy-card__body">…</div>
</article>
```

A collapsible section whose band is a `<button>` cannot hold the action inside it (a button in a
button is invalid and is read as one control): put `__action` beside the button, not in it.

### One card, one primary action, one escape hatch

A card with **two** actions cannot be `--button`: interactive content nested in a `<button>` is
invalid HTML. Give the primary control `.fdy-btn--stretch`: its hit area covers the whole card,
while it stays a real `<button>`/`<a>` with real keyboard semantics.

```html
<article class="fdy-card fdy-card--interactive">
  <div class="fdy-card__body">
    <h3 class="fdy-card__title">Workspace Alpha</h3>
    <p class="fdy-card__desc">12 members · 4 boards</p>
  </div>
  <div class="fdy-card__footer">
    <button class="fdy-btn fdy-btn--text" type="button">Details</button>   <!-- escape hatch -->
    <button class="fdy-btn fdy-btn--stretch" type="button">Open workspace Alpha</button>
  </div>
</article>
```

- **The escape hatch needs nothing.** Every focusable element in a card that holds a stretched
  target is raised above the overlay automatically. Forgetting a `z-index` here fails silently, and
  a silent failure is what this pattern exists to remove. The `position` that raising needs is only a
  **default** (zero-specificity), so a control you pin yourself (a corner dismiss, a favourite star)
  keeps its own `position:absolute` and is raised anyway.
- **Name the stretched button for what the whole card does** ("Open workspace Alpha", not "Open").
  Its label is the accessible name of the entire hit area.
- **Do not add `.fdy-btn--stretch` to more than one control per card.** The last one wins the
  overlap, and which one that is depends on source order.
- Text under the overlay is no longer selectable; that is the cost of the pattern, not a bug.
- **Cards and list rows.** The overlay anchors to the nearest *positioned* ancestor, and both hosts
  supply one: `.fdy-card` always, `.fdy-list__row` when it contains a stretched target. Everything
  above applies to a row unchanged: same markup, same automatic raise. In any *other* container,
  make the element `position:relative` yourself, or the overlay resolves against whatever is
  positioned further up (in a list that used to be `.fdy-list` itself, so every row's target covered
  the whole list and the last one in the DOM won, so a click on row one opened row two).
  Outside a card or row with no positioned ancestor at all, the overlay covers the **whole page**:
  every tap on every link lands on this one button, and nothing looks wrong. The first click it
  receives logs a warning (hard rule 7), as does an overlay with a second stretched target inside it.
  A row whose *whole* surface is one control is still better as `.fdy-list__row--button`.
- `.fdy-btn` nudges itself on `:hover`/`:active`, and a transformed element becomes the containing
  block for its own absolutely positioned descendants, so a hand-rolled `::after{inset:0}` overlay
  **re-anchors to the button mid-gesture** and the click never lands. `--stretch` neutralises those
  transforms and moves the press feedback to the card. This is why the pattern is shipped rather
  than documented.

## Badge — `.fdy-badge`
Inline status pill. With no modifier it is neutral: `--color-text` on `--color-surface-3`, with a
transparent 1px edge, so it has the same box as a level badge beside it. Modifiers: `--primary` (the
accent tint, the bare badge of 3.x) `--success` `--warning` `--danger` `--info` `--outline`. Never
colour-only: the text carries the meaning.

`--tone-1`…`--tone-8` for a status vocabulary larger than the semantic palette. Semantics first: a state that IS good, bad or waiting takes `--success` / `--danger` / `--warning`; these are for
the rest, so two states a workflow distinguishes never share a look. Map each status to a FIXED
tone, never to a hash of the string: a status is a closed set, and a hash reassigns colours the
moment the set grows.

**Neutral status is the bare badge.** A status that means nothing in particular ("Not scheduled",
"Holiday", "Read 0 of 3") takes no modifier. Its body is one surface step: under the default `slate`
neutral it measures 1.14:1 against `--color-surface` and 1.07:1 against the light app ground, so the
text carries the badge, as it does for every status. `--outline` is the lighter variant: no fill, a
`--color-border-strong` edge, and `--color-text-muted` ink at 7.46:1 on the light surface, 7.28:1 on
the dark one. Use `--primary` only where a badge is meant to draw the eye.

**Notification badge is the overlay variant**, not a separate component: wrap anything in
`.fdy-badge-wrap` and add `.fdy-badge-ov` (`--primary` `--danger` `--accent` `--info` `--success`
`--warning`, `--dot` for a bare dot, `--top-left` / `--bottom-right` / `--bottom-left` to move it).
Put the count in the wrapper's `aria-label` and mark the overlay `aria-hidden="true"`.

## Level: status, icon chip, meter — `.fdy-status` · `.fdy-icon-chip` · `.fdy-meter` · `.fdy-meter-wrap` · `.fdy-meter__mark`
Three ways to show a level (blocks, needs attention, supports) with one vocabulary: the badge's modifier
names `--success`, `--warning`, `--danger`, `--info`, and no modifier for neutral. Map your level to one of
those words once and use it as the suffix everywhere: `fdy-status--${level}`, `fdy-icon-chip--${level}`,
`fdy-meter__part--${level}`. CSS only; Vue, React and Blazor use the same markup.

- **`.fdy-status`** is a dot and text: `<span class="fdy-status fdy-status--danger">Blocks release (R1)</span>`.
  The text keeps its parent's colour and always says the state; the dot repeats it in colour.
- **`.fdy-icon-chip`** is a glyph in a soft circle, 24px, `--sm` 20px, `--lg` 32px, from the spacing
  scale; the default and `--sm` follow `data-density` (compact redefines `--space-5` and `--space-6`), `--lg`
  stays 32px. `--fdy-icon-chip-size` sets the default size. Use a glyph that differs
  by shape per level (✕ ! ✓). Mark it `aria-hidden="true"` when text beside it names the level, as the
  visually hidden "Blocks: " does below; otherwise give it `role="img"` and an `aria-label`.
- **`.fdy-icon-chip--tone-1` to `--tone-8`** colour a chip by kind, not by level: the items of a summary, the
  categories of a list. They read the same `--tone-N-bg` and `--tone-N-ink` as the avatar, chip and badge
  tones, so the contrast gate covers them in both themes. A tone says nothing about success, warning or
  danger; for a level, use the level modifiers above.
- **`.fdy-meter`** is a thin stacked bar of `.fdy-meter__part`, each sized inline with `--fdy-meter-part`
  (a percentage); parts should sum to at most 100%, the rest shows the track and anything past 100% is
  clipped. `--fdy-meter-h` sets the height (default `--space-1`). Give the meter `role="img"` and an
  `aria-label` that states every part, and show the same values as text near it: the parts differ only by
  colour. The 2-hairline gaps between parts come out of the track, so parts that sum to exactly 100% lose a
  few pixels at the end of the last part.
- **`.fdy-meter-wrap`** and **`.fdy-meter__mark`** put a limit, target or threshold on the meter. The meter clips
  its overflow, so a line inside it would be cut to the bar's height; the wrap holds the meter and the mark as
  siblings instead. `--fdy-meter-mark` is the mark's position as a percentage of the meter's width, measured from the
  inline start (it mirrors in RTL), and the mark is centred on it. It reaches `--space-1` above and below the bar and
  is never clipped. It carries a one-hairline ring of the surface colour so it stays visible over every level part
  in both themes. Mark it `aria-hidden="true"`: the meter stays the image, and its `aria-label` names the limit in
  words, as should the text near it. In a stat, put `fdy-stat__meter` on the wrap when there is one, on the meter
  otherwise.

```html
<span class="fdy-icon-chip fdy-icon-chip--danger" aria-hidden="true"><svg …></svg></span><span class="fdy-visually-hidden">Blocks: </span> Missing PO

<div class="fdy-stats fdy-stats--boxed">
  <div class="fdy-stat">
    <span class="fdy-stat__label">Exposure</span>
    <span class="fdy-stat__value">189.6 M</span>
    <span class="fdy-stat__meta">16% within the 30 M limit, 84% over</span>
    <div class="fdy-meter-wrap fdy-stat__meter">
      <div class="fdy-meter" role="img" aria-label="Within limit 16%, over limit 84%; limit at 16%">
        <span class="fdy-meter__part" style="--fdy-meter-part:16%"></span>
        <span class="fdy-meter__part fdy-meter__part--danger" style="--fdy-meter-part:84%"></span>
      </div>
      <span class="fdy-meter__mark" style="--fdy-meter-mark:16%" aria-hidden="true"></span>
    </div>
    <p class="fdy-stat__status"><span class="fdy-status fdy-status--danger">Blocks release (R1)</span></p>
  </div>
</div>
```

## Event calendar — `.fdy-calendar`
A month grid and an agenda list for dated work: leave, bookings, deliveries, deadlines. A multi-day event is one bar
that breaks at the week's edge, a crowded day collapses into "+N more", and a day panel lists everything on a date.
There are two entry points. `FreedayCalendar.render(el, events, opts)` draws the whole thing from an array of events
(raw HTML and any stack without a wrapper). `FreedayCalendar.init(el)` adds behaviour to markup another stack already
drew, which is what the typed wrappers use. The kit never changes your events: when the month changes it dispatches
`fdy-calendar-navigate`, and the app renders again with the data it wants. Needs `freeday-calendar.js`,
`freeday-calendar-layout.js` (for `render`) and `freeday-popover.js`; all three are in `freeday.js`. The layout core is
also importable as `@cahyo-dimas/freeday/calendar-layout`, and `FdyCalendarLayout` in `adapters/blazor/` is its C# mirror.

> **Typed wrapper: `<FdyCalendar>`**, documented in the next section. On Vue, React and Blazor use it instead of
> `render` or hand-written markup plus `init`.

```html
<div id="leave"></div>
<script>
  FreedayCalendar.render(document.getElementById('leave'), [
    { key: 'cuti-ani', title: 'Ani on leave', start: '2026-12-03', end: '2026-12-05', level: 'warning' },
    { key: 'servis-1', title: 'Service B 1234 CD', start: '2026-12-07T09:00', end: '2026-12-07T11:30' },
  ], { month: '2026-12' });
  document.getElementById('leave').addEventListener('fdy-calendar-open', (e) => openDetail(e.detail.key));
</script>
```

**Events you pass to `render`:** `{ key, title, start, end?, allDay?, level?, locked? }`.
- `key` is unique in the array. `title` is written as text.
- Dates are wall-clock strings with no time zone. An all-day event uses `YYYY-MM-DD` and its `end` is **inclusive**:
  leave from the 3rd to the 5th is `start: '2026-12-03', end: '2026-12-05'`. A timed event uses `YYYY-MM-DDTHH:mm`
  (`:ss` and a fraction are kept as written) and its `end` is **exclusive**. Without `end` an event covers one date.
  A timed event ending at 00:00 covers only the dates before it; one ending at 02:00 the next morning covers two.
- `allDay` defaults to whether `start` has no time. `level` is `success`, `warning`, `danger` or `info` (the badge
  vocabulary; none is neutral). `locked` sets `data-locked`: a locked event never moves (see "Rescheduling").
- A value with `Z` or an offset, a time on an all-day event, a date-only value on a timed one, an `end` before the
  `start` and a duplicate `key` each throw a `TypeError` that names the event. Nothing is dropped silently. Convert
  zones at your app's edge: see `USAGE.md`, "Dates and time".
- `renderEvent(event, el)` fills an event's label instead of `title`. It runs **once per place the event appears**
  (the cell row, the day panel, the agenda), so the content must not carry an `id`.

**`opts`:** `month` (`'YYYY-MM'`, required), `view` (`'month'`, the default, or `'agenda'`), `weekStart`
(`'monday'`, the default, or `'sunday'`), `maxPerDay` (an integer of at least 2, default 3), `today` (`'YYYY-MM-DD'`,
default the browser's local date, recomputed on every render when you leave it out) and `renderEvent`. A bad value
throws a `RangeError`. `FreedayCalendar.initAll(ctx)` inits every `[data-fdy-calendar]`.

**Markup.** The raw renderer and the wrappers write the same markup. Every kit-owned element is rendered **empty** and
filled by the enhancer, so a framework re-render cannot erase what the kit wrote.

```html
<div class="fdy-calendar" data-fdy-calendar data-month="2026-12" data-view="month" data-today="2026-12-05">
  <div class="fdy-calendar__toolbar">
    <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button"></button>        <!-- kit-owned: render it EMPTY -->
    <button class="fdy-btn fdy-calendar__today" type="button"></button>
    <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button"></button>
    <h2 class="fdy-calendar__title"></h2>                               <!-- kit-owned: "December 2026" -->
    <div class="fdy-btn-group fdy-calendar__views" role="group">
      <button class="fdy-btn" type="button" data-view="month" aria-pressed="true"></button>
      <button class="fdy-btn" type="button" data-view="agenda" aria-pressed="false"></button>
    </div>
  </div>

  <div class="fdy-calendar__month" role="grid">
    <div class="fdy-calendar__weekdays" role="row">
      <div class="fdy-calendar__weekday" role="columnheader" data-weekday="1"></div>                  <!-- x7, ISO 1 = Monday to 7 = Sunday -->
    </div>
    <div class="fdy-calendar__week" role="row">
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-03">   <!-- data-outside, data-today -->
        <button class="fdy-calendar__date" type="button" tabindex="-1" data-count="4">3</button>
        <ul class="fdy-calendar__rows">
          <li class="fdy-calendar__event fdy-calendar__event--warning" data-key="cuti-ani"
              data-all-day data-span="3" data-continues-after>
            <button class="fdy-calendar__open" type="button" tabindex="-1"><span class="fdy-calendar__label">Ani on leave</span></button>  <!-- app content -->
          </li>
          <li class="fdy-calendar__spacer" aria-hidden="true"></li>
        </ul>
        <button class="fdy-calendar__more" type="button" tabindex="-1" data-count="2"></button>
        <span class="fdy-calendar__dots" aria-hidden="true"></span>      <!-- kit-owned: render it EMPTY -->
        <div class="fdy-popover fdy-calendar__panel" role="dialog" hidden>
          <h3 class="fdy-calendar__panel-title"></h3>                    <!-- kit-owned: the full date -->
          <ul class="fdy-calendar__list">
            <li class="fdy-calendar__event fdy-calendar__event--warning" data-key="cuti-ani">
              <button class="fdy-calendar__open" type="button"><span class="fdy-calendar__label">Ani on leave</span></button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>

  <!-- Agenda view: this body replaces the __month body above; only one view is in the DOM. -->
  <div class="fdy-calendar__agenda">
    <section class="fdy-calendar__agenda-day" data-date="2026-12-03">
      <h3 class="fdy-calendar__agenda-date"></h3>                        <!-- kit-owned: the full date -->
      <ul class="fdy-calendar__list">
        <li class="fdy-calendar__event fdy-calendar__event--warning" data-key="cuti-ani" data-part="1" data-parts="3">
          <button class="fdy-calendar__open" type="button"><span class="fdy-calendar__label">Ani on leave</span><span class="fdy-calendar__part"></span></button>
        </li>
      </ul>
    </section>
  </div>
</div>
```

- Only the rendered view's body is in the DOM; the other is absent. A month with no events in Agenda renders
  `<div class="fdy-state fdy-calendar__empty"><p class="fdy-state__title"></p></div>` inside `.fdy-calendar__agenda`;
  the kit fills the title.
- **Kit-owned, rendered empty:** `__prev`, `__today`, `__next`, `__title`, the two view buttons, each weekday header,
  `__more`, `__dots`, `__panel-title`, `__agenda-date`, the `__part` span, and each timed event's
  `<time class="fdy-calendar__time" datetime="09:00"></time>` (the time is filled from `datetime`). The date button's
  text is the day number and your markup supplies it; the kit adds its `aria-label`.
- Level is the modifier `fdy-calendar__event--success|warning|danger|info`, none for neutral. All-day events and bars are
  a soft fill with strong text; a timed event inside one day is a dot, the time and the title.
- `data-span` on a bar carries its width in cells. The kit sets `--fdy-calendar-span` from it, so a wrapper renders
  only `data-span`. `data-continues-before` and `data-continues-after` cut the bar's end at a week edge, a hidden
  stretch or the month's edge.
- A day with events carries its own panel, rendered hidden. A day with none renders no panel. The kit shows, positions
  and dismisses the panel and never clones a node, so its content stays yours.
- Every `id` the kit needs (title, panel labels) is generated per calendar. Keep ids out of event content.
- **Painting is part of the contract.** Day cells are `position: relative` and create no stacking context; a bar
  wider than one cell is raised with `z-index: 1`; rows run edge to edge with no column gap; nothing in the calendar
  clips (`overflow` stays visible), so a bar can cross into the next cell and the fallback panel stays visible.
- Strings the kit writes also change in `data-month`, `data-count`, `data-today` and `data-span` on markup a wrapper
  re-renders: the enhancer watches its subtree and refills them.

**Interaction.**
- Toolbar: Previous, Today and Next change the month; Month and Agenda switch the view (`aria-pressed`). A polite live
  region announces the new month's title after a navigation that changes the month (a view switch stays silent),
  and, on markup another stack drew, when that stack redraws with a new `data-month` after a cancelled navigate. The region is shared per page,
  like the board's: a child of `<body>`, or of the open modal `<dialog>` that holds the calendar, created on first use
  (`data-fdy-live="calendar"`). Nothing is added inside the calendar's own markup.
- Month view is a `role="grid"` labelled by the title, with a roving `tabindex` on the date buttons. Events in cells
  take `tabindex="-1"`: the keyboard reaches an event through the day panel, so Tab never walks dozens of them.
- A day click opens the day panel. On desktop it is a click on `.fdy-calendar__date` or `.fdy-calendar__more`, or
  Enter or Space on the date. Below 600px a tap anywhere in the cell is a day click, and the cell shows its date and up
  to three dots (the levels of that day's events). Clicking the date of the day whose panel is open does nothing more.
- The day panel is a `role="dialog"` labelled by its title and placed with `FreedayPopover`. Focus moves to the first
  event. Escape, a press outside, or Tab past its last control closes it and returns focus to the date. Escape stops
  propagating, so a modal around the calendar stays open. One panel is open at a time.
- A day with no events renders no panel. `fdy-calendar-day` still fires for it and its default does nothing.
- Agenda view lists the month's dates that have events, each a `section` with an `h3` date. Its events are buttons in
  the Tab order, and a multi-day event reads "Day 2 of 3".
- After any render the kit puts focus back by identity, when focus was inside the calendar: the event by `data-key`,
  else the date by `data-date`, else the toolbar control that had focus (so repeated Next keeps focus on Next), else
  the first date. A keyboard step past the visible weeks changes the month and focuses the date it reached.

| Key | Where | Does |
|---|---|---|
| ←, → | a date | previous or next day |
| ↑, ↓ | a date | previous or next week |
| Home, End | a date | first or last day of the week |
| PageUp, PageDown | a date | previous or next month, same day where it exists |
| Enter, Space | a date | day click: opens the panel |
| Escape | the panel | closes it, focus returns to the date |
| Tab | the panel's last control | closes it, focus returns to the date |

Arrow, Home, End and Page keys held with Ctrl, Alt or Meta are left to the browser.

**Events**, all bubbling from the calendar root:

| Event | `detail` | Cancelable | Default |
|---|---|---|---|
| `fdy-calendar-navigate` | `{ month, view, reason }`; `reason` is `prev`, `next`, `today`, `view`, `keyboard` or `drag` | yes | on a calendar `render` drew, it renders again with the last events; on markup another stack drew, nothing (that stack renders) |
| `fdy-calendar-day` | `{ date }` | yes | opens the day panel |
| `fdy-calendar-open` | `{ key }` | no | none: open your detail |
| `fdy-calendar-lift` | `{ key, from, targets, wait(promise) }`; `targets` is `{ date, to: { start, end } }[]`, one per drawn day | no | none |
| `fdy-calendar-move-check` | `{ key, from, to, date, refuse(reason) }` | no | none |
| `fdy-calendar-move` | `{ key, days, from: { start, end }, to: { start, end } }` | yes | none: apply it and render; cancelling it refuses the drop |

- A cancelled `fdy-calendar-navigate` leaves the month as it was. An app that loads per month listens for it and calls
  `render` again with the new month's events.
- `FreedayCalendar.openDay(root, iso)` opens a day's panel and returns `false` for a day with no events, `true` when
  it opened or was already open. `FreedayCalendar.closeDay(root)` closes it. Cancel `fdy-calendar-day` to open your
  own form instead.
- `FreedayPopover` is looked up when it is used (`render`, `openDay`), so `init` and script order never fail. When it
  is missing, `render` and `openDay` throw a `TypeError` naming `freeday-popover.js`.

**Rescheduling.** Put `data-fdy-calendar-move` on the calendar root (before `render`, which keeps it; a wrapper's
`movable`) and an event can be moved to another date with the pointer or the keyboard. Only the date changes: start
and end shift by whole days, and times, `allDay` and a null `end` stay as written. The kit changes no data. It reports
the move, you apply it with `applyCalendarMove` and render again.

- Every event then carries `data-start` and, unless its end is null, `data-end`, in your own string forms. Each
  event in the day panel and the agenda gets a Move button after its `__open`, rendered empty; the kit writes "Move"
  and the name "Move Ani on leave". A `data-locked` event gets no button and never starts a drag.

  ```html
  <li class="fdy-calendar__event" data-key="cuti-ani" data-all-day data-start="2026-12-03" data-end="2026-12-05">
    <button class="fdy-calendar__open" type="button"><span class="fdy-calendar__label">Ani on leave</span></button>
    <button class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>  <!-- kit-owned: render it EMPTY -->
  </li>
  ```
- **Drag** (Month view, 600px and wider): press an event in a day cell and move it past 6px, or hold it for 250ms on
  touch. A click without travel still opens the event. A bar is held by the date under the pointer: grabbed on the
  4th and dropped on the 10th, a bar from the 3rd to the 5th becomes the 9th to the 11th. The day cell under the
  pointer is the target, outside days included, and a ghost (`.fdy-calendar__ghost`) follows the pointer. A release
  anywhere else cancels. Resting on Previous or Next for 700ms changes the month (`fdy-calendar-navigate`, reason
  `drag`) and the drag carries on. A drag skips the lift announcement and says each target as the pointer reaches it
  ("To Monday, December 7, 2026").
- **Lift** (the keyboard, and touch on a phone, where the grid shows dots): the Move button closes the day panel and
  lifts the event onto its start date. From Agenda it switches to Month first (`fdy-calendar-navigate`, reason
  `view`); an app that keeps Agenda gets "Move cancelled". Arrows, Home, End and the Page keys pick the target as they
  move focus, a tap on a date picks it, and Enter, Space or a second tap on the same date drops. Escape or Tab
  cancels, as does moving focus anywhere but the dates and the toolbar. The root carries `data-lifted` while a lift
  or a drag is on.
- **Veto.** `fdy-calendar-move-check` asks on every target except the event's own date: call
  `detail.refuse(reason)` for a rule you can answer at once. `fdy-calendar-lift` fires when a gesture starts and whenever the drawn month changes during it, with every
  drawn date and the dates the event would get there. For a rule that lives on a server, call
  `detail.wait(promise)` inside the listener with a promise of `{ 'YYYY-MM-DD': reason }` (a date left out is
  allowed). Until it settles the cells are `is-drop-checking` and a drop waits. A rejected promise, or one that
  resolves to anything else, cancels the gesture, says "Could not check where Ani on leave can go" and reports the
  cause through `reportError`. Called after the listener returned, `wait` throws a `TypeError`.
- A refused target is `is-drop-refused`; its reason shows in a pill (`.fdy-calendar__refusal`) and in the live
  region. A drop there does nothing and the gesture stays on, so the user can pick another date. A drag released on a
  refused date stays lifted on it. Cancelling `fdy-calendar-move` refuses the drop the same way, with no reason shown.
- The ghost and the pill live in `<body>`, or in the open modal `<dialog>`, so they do not inherit `data-theme`,
  `data-primary` or any other theme attribute set on a region around the calendar. They follow the attributes of the
  page's `<html>`.
- **Result.** After an allowed drop focus goes to the origin date (the panel's date, the start date from Agenda, the
  grabbed date for a drag) and the kit watches your next render for 2 seconds. Drawn with its new `data-start`, the
  event takes focus and the region says "Ani on leave moved to Monday, December 7, 2026". When the first render
  after the drop draws the event afresh (new DOM nodes) with the old dates, as it does for an app that saves first
  and the save fails, the region says "Ani on leave was not moved". With no render, focus stays on the origin date.
  A render that patches the existing nodes in place, as the Vue, React and Blazor wrappers do, gets no "not moved".
  The same holds when you apply the move first and render the old list after a failed save: that first render
  already settled the check, so the calendar says nothing and focus stays with the event (on the raw path it follows
  the event's key back to its old place).
- Under `prefers-reduced-motion` the target marks do not animate; the ghost never does.
- `FreedayCalendarLayout.shiftCalendarDates(dates, days)` and `applyCalendarMove(events, move, { eventKey, withDates })`
  (also `@cahyo-dimas/freeday/calendar-layout`) do the date arithmetic. `applyCalendarMove` returns a new array with
  the moved event replaced in place by `withDates(event, to.start, to.end)`, and throws a `TypeError` for a key no
  event has or a `to` that is not `from` moved by `days`.

```js
const opts = { weekStart: 'sunday', maxPerDay: 4 }; // your options, kept for every render
FreedayCalendar.render(cal, events, { ...opts, month: '2026-12' });

cal.addEventListener('fdy-calendar-move', (e) => {
  events = FreedayCalendarLayout.applyCalendarMove(events, e.detail, {
    eventKey: (x) => x.key,
    withDates: (x, start, end) => ({ ...x, start, end }),
  });
  // The month and view on screen now, which the user may have changed since the first render.
  FreedayCalendar.render(cal, events, { ...opts, month: cal.getAttribute('data-month'), view: cal.getAttribute('data-view') });
});
```

**Text.** Every string lives in the enhancer's `TEXT` table and is replaced with `data-fdy-text-<key>` on the root:
`previous`, `next`, `today`, `views`, `month`, `agenda`, `more` (`+{count} more`), `date-one` (`{date}, 1 event`),
`date-many` (`{date}, {count} events`), `part` (`Day {part} of {parts}`), `empty`, and for rescheduling `move`,
`move-label` (`Move {event}`), `lifted`, `target` (`To {date}`), `target-refused` (`To {date}: {reason}`),
`checking`, `moved` (`{event} moved to {date}`), `not-moved`, `cancelled` and `check-failed`. Month and weekday names come
from `Intl` in the nearest `lang`. When a `lang` changes, every calendar is painted again, so a language switch needs
no reload.

**Tokens:** `--fdy-calendar-row-h` (one event row, default `--space-5`), `--fdy-calendar-day-h` (a day cell's minimum
height) and `--fdy-calendar-panel-w` (the day panel's width, default 18rem).

**Blazor.** `FreedayBlazor.calendarOn(root, dotNetRef, { navigate, open, day?, lift?, move? })` forwards the events to
named `[JSInvokable]` methods and returns a token that `FreedayBlazor.off(token)` releases (there is no `calendarOff`).
`lift` hands the promise of the method's answer (refused date to reason) to `wait`, since .NET cannot answer a drag in
the same turn; `move` forwards the drop and never cancels it.
`navigate` and `day` are cancelled in the same turn, because the markup is Blazor's: .NET answers by rendering the
month it accepts, and opens a panel with `FreedayCalendar.openDay`. Without `day`, the kit opens the panel itself.
`FreedayBlazor.today()` returns the browser's local date; use it instead of `DateTime.Today`, which on Blazor Server is
the server's date. The C# layout mirror throws `ArgumentException` where the JS throws `TypeError` and
`ArgumentOutOfRangeException` where the JS throws `RangeError`. On Vue, React and Blazor use `FdyCalendar`, below.

## Event calendar (typed) — `FdyCalendar`
The event calendar above, rendered from props. Hand it `events`, a few accessors and `month`, and it draws the month
grid or the agenda; the enhancer fills every kit string and runs the keyboard grid, the day panel and focus. It never
changes your events, the month or the view by itself. A navigation is cancelled and reported, you pass the new value
back, and the calendar renders it.

> **Typed wrapper: `<FdyCalendar>`**. Like `FdyChart` and `FdyKanban`, it runs on the enhancers: on Vue and React it
> needs `import '@cahyo-dimas/freeday'` once at app entry, and on Blazor the enhancer scripts (`FreedayBlazor`).
> Without them the markup renders with every kit string empty and nothing responds. In those stacks, use it instead of
> writing the raw calendar markup yourself.

### Props — `<FdyCalendar>`

| Prop | Type | What it does |
|---|---|---|
| `events` | `ReadonlyArray<T>` | Every event to show, in any shape: the accessors below read it. Replace the array to change what is shown. Blazor: `Events` (`IReadOnlyList<TEvent>`). |
| `eventKey` | `(event: T) => string` | The event's unique key: what `open` reports, and the `data-key` focus follows across re-renders. A repeated key throws. |
| `startOf` | `(event: T) => string` | The start, wall-clock: `YYYY-MM-DD` for an all-day event, `YYYY-MM-DDTHH:mm` (`:ss` and a fraction allowed) for a timed one. A `Z` or an offset throws; convert at your app's edge (`USAGE.md`, "Dates and time"). |
| `endOf?` | `(event: T) => string \| null` | The end, in the same forms: **inclusive** for an all-day event, **exclusive** for a timed one. `null`, or no `endOf`, is one day or a point in time. |
| `allDayOf?` | `(event: T) => boolean` | Whether the event is all-day. Default: whether `startOf` has no time. |
| `levelOf?` | `(event: T) => FdyCalendarLevel \| null` | `'success'`, `'warning'`, `'danger'` or `'info'`, the badge vocabulary; `null` is neutral. Any other value throws a `TypeError` naming the event. Blazor: `FdyCalendarLevel?`. |
| `lockedOf?` | `(event: T) => boolean` | Marks the event `data-locked`: with `movable` it gets no Move button and never starts a drag. |
| `month` | `string` | The month shown, `'YYYY-MM'`; required and always controlled. Vue: `v-model:month`. React: with `onMonthChange`. Blazor: `@bind-Month`. |
| `onMonthChange?` | `(month: string) => void` | React only: a month was asked for. Vue emits `update:month`, Blazor raises `MonthChanged`. |
| `view?` | `FdyCalendarView` | `'month'` (the default) or `'agenda'`. React: controlled when given (without `onViewChange` it stays put), kept by the wrapper when left out. Vue: `v-model:view` makes the parent own it; `:view` without a listener sets the view, the wrapper keeps the view buttons' choice locally, and a later change of `:view` replaces it (Vue's `defineModel` rule). Blazor: `View` with `ViewChanged` (`@bind-View`); without `ViewChanged` the component keeps the view, starting from `View`, and ignores a later change of `View`. |
| `onViewChange?` | `(view: FdyCalendarView) => void` | React only: a view was asked for. Vue emits `update:view`, Blazor raises `ViewChanged`. |
| `weekStart?` | `'monday' \| 'sunday'` | The grid's first column. Default `'monday'`. Blazor: `FdyWeekStart`. |
| `maxPerDay?` | `number` | Rows a day shows before "+N more", an integer of at least 2. Default 3. |
| `today?` | `string` | `'YYYY-MM-DD'`: the day marked, and where Today goes. Default: the browser's local date, see "Today" below. |
| `movable?` | `boolean` | Turns rescheduling on: drag in the Month view, a Move button in the day panel and the agenda. Default off, which renders the markup of a calendar without rescheduling. Blazor: `Movable`. |
| `canMove?` | `(event: T, to: FdyCalendarDates) => string \| null` | The veto for each date a gesture reaches: `null` allows, a string refuses with that reason. In Vue and React a rule that throws refuses that date and is reported once. Blazor: `CanMove` (`Func<TEvent, FdyCalendarDates, string?>`), run in .NET once per gesture and again for each month it reaches, for every date the grid shows; a `CanMove` that throws cancels the whole gesture with the "Could not check" text and reports the error each time. |
| `onMove?` | `(move: FdyCalendarMove) => void` | React only: an allowed drop, `{ key, days, from, to }`. Vue emits `move`, Blazor raises `OnMove` (`EventCallback<FdyCalendarMove>`). The wrapper never cancels it. |
| `renderEvent?` | `(event: T) => ReactNode` | React only: the event's content. Vue uses the `event` slot, Blazor `EventContent`. Default: the key. |
| `onOpen?` | `(key: string) => void` | React only: an event was activated. Vue emits `open`, Blazor raises `OnOpen` (`EventCallback<string>`). |
| `onDay?` | `(request: FdyCalendarDayRequest) => void` | React only: a day click, with `request.date`; `request.preventDefault()` keeps the kit's day panel shut. Vue emits `day`, Blazor raises `OnDay`. |
| `id?` | `string` | React only: the calendar root's `id`. |

- **Month and view are controlled.** Previous, Next, Today, a keyboard step past the visible weeks and the view
  buttons only ask. The wrapper cancels `fdy-calendar-navigate` and reports the value asked for: Vue
  `v-model:month` and `v-model:view`, React `onMonthChange` and `onViewChange`, Blazor `@bind-Month` and
  `@bind-View`. Pass the new value back and the calendar renders it. Keep the old one and nothing changes, which is
  how an app refuses a month it cannot load yet. `month` is always yours. `view` is kept by the wrapper when you do
  not bind it (Vue without `v-model:view`, React without `view`, Blazor without `ViewChanged`).
- **Loading per month.** Watch the month you hold, fetch that month's events, and replace `events` when they
  arrive. A keyboard step into another month puts focus on the date it reached once your render shows that month.
- **Event content.** The Vue `#event="{ event }"` slot, React `renderEvent(event)` or Blazor `EventContent`
  (`RenderFragment<TEvent>`); the default is the key. It renders in three places, the row in the day cell, the day
  panel and the agenda, so it must not carry an `id`. It sits inside the event's button: keep it to text and inline
  elements, with no control of its own. A timed event's time is drawn before it by the kit.
- **Day clicks.** `day` (Vue), `onDay` (React) and `OnDay` (Blazor) receive `{ date, preventDefault }`. Left alone,
  the kit opens the day panel; call `preventDefault()` to open your own form instead. On Vue and React,
  `preventDefault()` works only when called synchronously inside the handler, before any `await`, because the DOM
  event has already finished by then. Blazor cannot cancel a DOM event from .NET, so with `OnDay` bound the bridge
  cancels the click in JS and the component opens the panel itself with `FreedayCalendar.openDay` once your handler
  returns, unless the handler called `PreventDefault()`. `OnDay` is wired when the component first renders; binding
  it later has no effect.
- **Opening an event.** `open` (Vue), `onOpen` (React) and `OnOpen` (Blazor) receive the event's key. The kit has no
  default action.
- **Rescheduling.** With `movable` (Blazor `Movable`) an event can be dragged to another date or lifted with its Move
  button, as the raw section above describes. `canMove(event, to)` refuses a date with a reason. Blazor's `CanMove`
  is asked from .NET once per gesture and again for each month it reaches, for every date the grid shows, since
  .NET cannot answer a drag in the same turn; until it answers, the cells show they are being checked. The drop arrives as `move` (Vue), `onMove` (React) or
  `OnMove` (Blazor) with `{ key, days, from, to }`. Nothing changes until you apply it with `applyCalendarMove`
  (re-exported from the Vue and React entries) or `FdyCalendarLayout.ApplyMove` and pass the new events back; focus
  then goes to the moved event. `Movable` can be turned on or off at any time; Blazor's `CanMove` is wired when the
  component first renders, like `OnDay`, so bind it from the start.
- **A key the layout no longer has.** If the events change under a gesture and `canMove` is asked about a key that
  is gone, Vue and React refuse the move with no reason shown, and Blazor's `HandleLift` throws an
  `ArgumentException`, which cancels the gesture and reports the error.
- **A failed save.** The first render after the drop, within 2 seconds, is the one the kit checks. When you apply
  the move first and render the old list after a failed save, the calendar announces nothing on any stack. Report
  the failure yourself, for example with a toast, and move focus if your app wants it somewhere else.
- **Today.** Leave `today` out and Vue and React use the browser's local date, read again each time the layout is
  computed. Blazor reads `FreedayBlazor.today()` after the first render, so the server's `DateTime.Today` never
  reaches the calendar; until it arrives no date is marked.
- **Strings.** Any `data-fdy-text-*` attribute on `FdyCalendar` reaches the calendar root: Vue passes it through,
  React types it (`data-fdy-text-${string}`), Blazor takes it as an unmatched attribute. `id` lands on the root too.
  In Vue and Blazor `class` merges with `fdy-calendar`; React's props have no `className`.
- **Bad data throws.** A date that does not parse, a zone, a repeated key, an `end` before its `start` or an unknown
  level throws a `TypeError` naming the event (Blazor: an `ArgumentException`), as `render` does. A malformed `month`,
  `weekStart`, `maxPerDay` or `today` throws a `RangeError` (Blazor: an `ArgumentOutOfRangeException`). `FdyKanban` hides a
  bad card and reports it; an event without a readable date has nowhere to be drawn, and hiding it would hide work.
  In Vue the error reaches `app.config.errorHandler`, in React the nearest error boundary, in Blazor the renderer.
- **Blazor is not render-once.** The markup is Blazor's, each week, day and event rendered with `@key`, and the
  enhancer only observes it. Re-render freely. The types are `FdyCalendarView` (`Month`, `Agenda`),
  `FdyCalendarLevel` (`Success`, `Warning`, `Danger`, `Info`), `FdyWeekStart` and `FdyCalendarDayRequest` (`Date`,
  `PreventDefault()`, `DefaultPrevented`), `FdyCalendarDates` (`Start`, `End`) and `FdyCalendarMove` (`Key`, `Days`,
  `From`, `To`). `FdyCalendarNavigate`, `FdyCalendarOpen`, `FdyCalendarDayClick`, `FdyCalendarTarget` and
  `FdyCalendarLift` carry the bridge's payloads to the component's `[JSInvokable]` methods; an app does not need them.

```vue
<script setup lang="ts">
import { ref, watch } from 'vue';
import { FdyCalendar, type FdyCalendarView } from '@cahyo-dimas/freeday/vue';
import '@cahyo-dimas/freeday';

interface Leave { id: string; who: string; from: string; to: string; approved: boolean }
const month = ref('2026-12');
const view = ref<FdyCalendarView>('month');
const leave = ref<Leave[]>([]);
watch(month, async (m) => { leave.value = await api.leave(m); }, { immediate: true });
function openLeave(key: string): void { /* show the request */ }
</script>

<template>
  <FdyCalendar v-model:month="month" v-model:view="view" :events="leave" :event-key="(l) => l.id"
               :start-of="(l) => l.from" :end-of="(l) => l.to"
               :level-of="(l) => (l.approved ? 'success' : 'warning')" @open="openLeave">
    <template #event="{ event }">{{ event.who }}</template>
  </FdyCalendar>
</template>
```

```tsx
const [month, setMonth] = useState('2026-12');
<FdyCalendar<Leave> month={month} onMonthChange={setMonth} events={leave} eventKey={(l) => l.id}
                    startOf={(l) => l.from} endOf={(l) => l.to} renderEvent={(l) => l.who} onOpen={openLeave} />
```

```razor
<FdyCalendar TEvent="Leave" Events="_leave" EventKey="l => l.Id" StartOf="l => l.From" EndOf="l => l.To"
             LevelOf="l => l.Approved ? FdyCalendarLevel.Success : FdyCalendarLevel.Warning"
             @bind-Month="_month" @bind-Month:after="LoadMonth" OnOpen="OpenLeave">
    <EventContent Context="leave">@leave.Who</EventContent>
</FdyCalendar>

@code {
    private string _month = "2026-12";
    private IReadOnlyList<Leave> _leave = Array.Empty<Leave>();

    protected override Task OnInitializedAsync() => LoadMonth();

    private async Task LoadMonth() => _leave = await Api.LeaveAsync(_month);
}
```

A movable calendar, the move applied and passed back:

```vue
<script setup lang="ts">
import { applyCalendarMove, type FdyCalendarMove } from '@cahyo-dimas/freeday/vue';

function onMove(m: FdyCalendarMove): void {
  leave.value = applyCalendarMove(leave.value, m, { eventKey: (l) => l.id, withDates: (l, from, to) => ({ ...l, from, to: to ?? from }) });
}
</script>

<template>
  <FdyCalendar v-model:month="month" :events="leave" :event-key="(l) => l.id" :start-of="(l) => l.from" :end-of="(l) => l.to"
               movable :can-move="(l, to) => (l.approved ? 'Approved leave cannot move' : null)" @move="onMove" />
</template>
```

```tsx
<FdyCalendar<Leave> month={month} onMonthChange={setMonth} events={leave} eventKey={(l) => l.id}
                    startOf={(l) => l.from} endOf={(l) => l.to} movable
                    canMove={(l, to) => (l.approved ? 'Approved leave cannot move' : null)}
                    onMove={(m) => setLeave((prev) => applyCalendarMove(prev, m, {
                      eventKey: (l) => l.id, withDates: (l, from, to) => ({ ...l, from, to: to ?? from }) }))} />
```

```razor
<FdyCalendar TEvent="Leave" Events="_leave" EventKey="l => l.Id" StartOf="l => l.From" EndOf="l => l.To"
             @bind-Month="_month" Movable="true" CanMove="RefuseApproved" OnMove="ApplyMove">
    <EventContent Context="leave">@leave.Who</EventContent>
</FdyCalendar>

@code {
    private static string? RefuseApproved(Leave leave, FdyCalendarDates to) => leave.Approved ? "Approved leave cannot move" : null;

    private void ApplyMove(FdyCalendarMove move) => _leave = FdyCalendarLayout.ApplyMove(_leave, move, l => l.Id,
        (l, from, to) => l with { From = from, To = to ?? from });
}
```

## Avatar — `.fdy-avatar`
Initials or image, on a neutral `--color-surface-3` disc with `--color-text` initials; `--primary`
gives it the accent tint (the bare avatar of 3.x). Sizes `--sm` / default / `--lg`; `.fdy-avatar-group` stacks them (label the
group). `--tone-1`…`--tone-8` are decorative tints (WCAG AA in both themes) to distinguish
same-initial avatars. Hash the index off the **full** name, not the initials.

`--square` for a mark that is not a person: a company logo, a card's icon chip.

Sizes: `--xs` 1.5rem · *(base)* 2.5rem · `--sm` 2rem · `--lg` 3.5rem. Use **`--xs` inside a control**
because `.fdy-btn--sm` is itself 2rem tall, so an `--sm` avatar fills a small button edge to edge and the
ghost border cuts across the circle.

## Chip — `.fdy-chip`
Three roles inside a `.fdy-chips` row:

- **static / removable:** `<span class="fdy-chip">`, `--primary` for an active filter, with
  `.fdy-chip__remove` (`aria-label` says what it removes)
- **choice:** `<button class="fdy-chip fdy-chip--choice" aria-pressed>` toggle
- **filter:** `--filter`, same but with a `.fdy-chip__check` mark

Interactive chips are managed by `freeday-chip.js`: wrap the row in `data-fdy-chips` (+
`data-single` for pick-one, `data-label` for the group name), give each `data-value`.
A chip with `aria-disabled="true"` stays focusable and ignores a press: no `aria-pressed` change, no `fdy-chip-change`.

**Removal is cancelable.** Pressing `.fdy-chip__remove` fires `fdy-chip-remove` (`detail.value`) on
the chip, then removes the chip only if no listener called `preventDefault()`. Cancel it whenever
the removal is the app's call: a confirm step, or chips rendered from framework state, which
should leave the DOM when the state changes and not before. Without that, Cancel in your own
confirm dialog leaves the data intact and the chip gone.

```js
row.addEventListener('fdy-chip-remove', async (e) => {
  e.preventDefault();                                   // the kit leaves the chip alone
  if (await Freeday.confirm({ title: `Remove ${e.detail.value}?`, tone: 'danger' })) {
    removeFromState(e.detail.value);                    // your render takes it out
  }
});
```
`--tone-1`…`--tone-8` for non-semantic category colours.

## Sortable list — `data-fdy-sortable`
Reorder a list by dragging a handle or from the keyboard, and move items between lists that share a
group. Needs `freeday-sortable.js`. The kit draws the handle and the drag states; the list keeps
whatever look it already had (`.fdy-list`, a table body, plain rows).

- Container: `.fdy-sortable` + `data-fdy-sortable` on a `<ul>`/`<ol>`, a `<tbody>` or a `<div>`.
  Its element children are the items, so an empty-state message goes **outside** it.
- Item: `data-key` (the id the event reports, **required** when a framework renders the list),
  `data-label` (the name read out, the item's text otherwise), and `data-fdy-sort-fixed` for an item
  that never moves and that nothing can pass, such as a system row pinned to one end.
- Handle: `<button class="fdy-sortable__handle" type="button">` inside the item, icon inside. With no
  `aria-label` of your own it gets *Move {label}. Drag, or press the up and down arrow keys.* (in a
  group: *Move {label}. Drag, or press Space to lift it.*). That name follows a rename (a changed
  `data-label`, or the item's text): the kit rewrites only a name it wrote itself, so an `aria-label`
  you set, or later change, is never touched.
- `data-disabled` on the container switches it off, and the handles follow through `aria-disabled`.
  Set it while the list is searched or filtered, where a row's visible position is not its stored one.
- States, set by the enhancer: `is-sorting` on the container, `is-dragging` / `is-lifted` on the
  item, `is-drop-before` / `is-drop-after` on the item it will land against, `is-drop-into` on an
  empty list, `is-drop-refused` on a list that will not take it. Nothing moves until the drop, and
  Escape cancels.
- Event: `fdy-sort-change` on the **destination** list, bubbling, **cancelable**, `detail {key, from,
  to, order, fromList, toList, fromOrder}` (`FdySortChangeDetail`). Left alone, the kit moves the
  element. Under Vue, React or Blazor, cancel it and move your state, because the DOM is the
  framework's. Either way the kit announces the move, and after a keyboard step or `move()` it puts
  focus on the moved item's handle, found by `data-key` once your render has put it there (it waits
  up to 2 seconds, and never takes focus from a user who has moved on).
- While a pointer drag is held near the edge of a scroll container or the window, that container
  scrolls.
- Nested lists are not supported: a sortable list or a board inside a sortable item.

**Whole-item drag.** `data-fdy-sort-whole` on the container makes the item itself the drag surface,
not only its handle: past 6 px of mouse or pen travel, or after a touch held for about 250 ms. A
press without travel stays a click. Links, inputs, selects, textareas, editable elements, buttons,
labels, `summary` and the ARIA roles `button`, `checkbox`, `switch`, `link` and `tab` keep their own
press; mark a button `data-fdy-sort-grab` to make it a drag surface too. The click that ends a drag
is dropped. The Kanban board below is built on it and describes it in full.

**Groups.** Give lists the same value, `data-fdy-sortable="board"`, and items move between them. The
group is page-wide; two boards on one page need two names.

- Each grouped list needs `data-key` (its name in events; without it the list is not initialised and
  a TypeError is reported) and is called by `data-label` or `aria-label`.
- Keyboard: Space or Enter on a handle **lifts** the item (and puts focus on the handle, so the
  arrows and Escape reach it); ↑/↓ move the landing mark, ←/→ go to the previous/next list of the
  group (mirrored right to left; disabled lists are skipped); Space or Enter **drops** it, firing
  one event; Escape, or focus leaving the handle, puts it back. Ungrouped lists keep ↑/↓ moving one
  step at once.
- Fixed items keep their end across lists: they never leave, and nothing lands above the fixed run at
  a list's start or below the one at its end.
- **Grids.** A list with `data-column` is a cell of a board grid and may carry `data-lane`. During a
  lift, ←/→ then stay within the lane row of the list the item is in (no `data-lane` is a row of its
  own), and ↑/↓ past the first or last position of a cell go to the same column in the next rendered
  lane, landing at its start or end. A cell that is not rendered is skipped: a lane the phone picker
  hides, and also a cell set to `display:none` on a board without lanes. Lists of the group without
  `data-column` stay reachable with ←/→ as before.
- **Closed lists.** A list with `data-collapsed` takes an arriving item at its end and shows the
  landing mark on the list itself, since its items are hidden. It is at its top and at its bottom at
  once, so ↑/↓ on it cross to the next lane. Hiding the items is the app's job; the board's
  stylesheet does it for its cells.
- Refusing a destination, before the drop: `data-fdy-sort-refuse="Done is full (5 of 5)."` on a list
  refuses every arriving item (any stack; bind it to your state). An empty value,
  `data-fdy-sort-refuse=""`, refuses too, in the kit's `refused` words. For per-item rules, listen
  for `fdy-sort-check` (`FdySortCheckDetail {key, fromList, toList, refused, refuse(reason)}`), dispatched
  once per list per gesture, and call `refuse()`; it must answer synchronously, so it is not
  available to Blazor. The **first refusal wins**: `refuse()` called after a reason is set keeps
  the first one, and `detail.refused` (a read-only boolean) tells a later listener whether one
  already stands, so it can skip its own work. A list's own `data-fdy-sort-refuse` always speaks
  first, then the listeners in the order they ran. A refused list shows the reason in a `.fdy-sortable__refusal` pill and
  announces it. A list with no slot an arriving item could take (it holds only fixed items) counts
  as refused during a keyboard lift, and a keyboard drop that becomes illegal mid-lift (list
  disabled) is announced with the same `refused` string instead of failing silently.
- `FreedaySortable.move(item, toList, index)` is the drag-free path (WCAG 2.5.7): build your "Move
  to…" menu or "Move up" buttons on it. `index` is the item's final position in `toList`. It returns
  `true` when a change was dispatched (even if your listener then cancels it) and `false` when the
  move is not allowed or is refused (a refusal's reason is announced), or when the kit has not
  initialised the list yet. It throws a `TypeError` for
  an item outside a sortable list, a `toList` that is not one, or an index that is not an integer.
- `FreedaySortable.refusal(item, toList)` asks the same question a drag asks, and moves nothing: the
  reason `toList` would refuse `item` (its `data-fdy-sort-refuse`, your `fdy-sort-check`, or the
  kit's `refused` string for a list that cannot take it at all), or `null` when it would take it.
  A "Move to…" menu uses it to say why a list is closed before anything is chosen. It throws the
  same `TypeError`s as `move()`.

Strings: `data-fdy-text-handle`, `-handle-group`, `-lifted`, `-over`, `-moved`, `-moved-to`,
`-cancelled`, `-refused` on the container (read from the item's source list). A list inside a
`.fdy-board` that has none of its own reads the board root's, so a board is translated in one
place; the list's own attribute still wins.

```vue
<div ref="root" @fdy-sort-change.prevent="(e) => moveCard(e.detail)">
  <ul v-for="col in columns" :key="col.id" class="fdy-list fdy-sortable"
      data-fdy-sortable="board" :data-key="col.id" :data-label="col.name"
      :data-fdy-sort-refuse="col.cards.length >= col.limit ? `${col.name} is full.` : undefined">
    <li v-for="c in col.cards" :key="c.id" class="fdy-list__row" :data-key="c.id" :data-label="c.title">
      <button class="fdy-sortable__handle" type="button"><IconGrip class="fdy-icon" aria-hidden="true" /></button>
      {{ c.title }}
    </li>
  </ul>
</div>
<!-- moveCard({fromList, fromOrder, toList, order}) rebuilds both columns from the key arrays.
     useFreeday(root) in <script setup>: the ref holds every list, so a column added later is hydrated. -->
```

Blazor: hydrate with `FreedayBlazor.initAll`, then subscribe with
`FreedayBlazor.sortOn(listRef, dotNetRef, "OnSortChange")`, which cancels the event in the same turn
and hands `FdySortChangeDetail` to your `[JSInvokable]` method. `FreedayBlazor.on` cannot do this:
.NET answers after the kit has already moved the element. Render each item with `@key` (its
`data-key`), so Blazor moves the row's element instead of rewriting rows in place, and focus follows
the moved row.

## Kanban board — `.fdy-board`
Columns of cards that move between columns by drag, by keyboard and by a "Move to…" menu, with a
count and an optional work-in-progress limit per column and an add-card control. It can also lay
the cards out in swimlanes (rows) and let a column collapse to a strip. Built on Sortable
groups: the board's cells are sortable lists in one group, so dragging, lift-and-carry, refusal,
`FreedaySortable.move()`, auto-scroll and focus all come from `freeday-sortable.js`. Needs
`freeday-board.js`, `freeday-sortable.js` and `freeday-popover.js` (all three are in `freeday.js`).
The kit draws the layout and the states; **the card body is yours** and the kit never creates a
card.

```html
<div class="fdy-board" data-fdy-board="servis">
  <div class="fdy-board__col">
    <header class="fdy-board__head" data-column="dikerjakan" data-label="Dikerjakan"
            data-limit="3" data-limit-strict>
      <span class="fdy-board__title">Dikerjakan</span>
      <span class="fdy-board__count"></span>                 <!-- kit-owned: render it EMPTY -->
    </header>
    <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="servis" data-fdy-sort-whole
        data-key="dikerjakan" data-column="dikerjakan" data-label="Dikerjakan">
      <li class="fdy-board__card" data-key="rem" data-label="Servis rem">
        <button class="fdy-board__open" type="button">Servis rem</button>
        <span class="fdy-board__meta">D 5678 AB</span>          <!-- any app content -->
        <span class="fdy-board__actions">
          <button class="fdy-sortable__handle" type="button">…grip…</button>
          <button class="fdy-board__menu" type="button">…⋮…</button>
        </span>
      </li>
    </ul>
    <div class="fdy-board__add" data-column="dikerjakan"></div>  <!-- kit-owned: render it EMPTY -->
  </div>
</div>
```

- Board: `data-fdy-board="name"`. The value is also the sortable group of its cells, and a group is
  page-wide, so two boards on one page need two names. `.fdy-board__col` wraps one column and sets
  its width (`min(18rem, 85vw)`: a phone shows one column and a sliver of the next); the board
  scrolls sideways and snaps.
- Header: one per column. `data-column` (unique in the board), `data-label` (read out, and listed
  in the menu), optional `data-limit` (an integer of at least 1) and `data-limit-strict`.
  `.fdy-board__title` and `.fdy-board__count` are its two parts.
- Cell: a sortable list in the board's group with `data-fdy-sort-whole`, its own unique `data-key`
  (sortable requires one; any string), `data-column` naming its header and `data-label`, the name
  sortable announces ("Servis rem moved to Dikerjakan, position 2 of 3"). Its element children are
  the cards, so the add region sits **outside** the list, as above.
- Card: `data-key` and `data-label`, as for any sortable item. Three controls, each with its own
  name for a screen reader: the open button (the title), the grip (`.fdy-sortable__handle`, icon
  inside, same label as in Sortable) and the menu button `.fdy-board__menu` (an icon; with no
  `aria-label` of your own it gets *Move {label} to…*, and the kit sets `aria-haspopup="menu"` and
  `aria-expanded` on it). Everything else in the card is yours; `.fdy-board__meta` is the muted
  line and `.fdy-board__actions` right-aligns the grip and the menu button. **Put the grip and the
  menu button last in the card, grip first**, so a screen reader and a keyboard meet the title
  first.
- **Kit-owned regions.** `.fdy-board__count`, `.fdy-board__add`, `.fdy-board__collapse` and, in a board
  with lanes, `.fdy-board__lane-picker` and `.fdy-board__lane-count` are rendered **empty** by you and
  filled by the kit (so is the title of the unassigned lane). Never put children in them, so a framework re-render cannot erase what the kit
  wrote. Everything else the kit writes on your elements is an attribute or a class: `aria-label`
  on the menu button (only if absent), `aria-haspopup` and `aria-expanded` on it,
  `data-fdy-sort-grab` on the open button, `is-over-limit` on a header, `data-fdy-board-ready` on
  the board and `data-fdy-board-add-ready` on an add region, `data-fdy-board-picker-ready` on the lane
  picker, `data-lane-hidden` on a lane row the phone picker hides, `data-label` on a lane cell that has
  none, `data-collapsed` on the parts of a collapsed column, and `--fdy-board-cols` on a board with
  lanes (plus Sortable's own marks and its handle label). The "Move to…" menu, the announcements (a visually hidden live region; Board and
  Sortable each keep their own) and the refusal reason (the pill shown while dragging) go in
  `<body>`, or in the open modal `<dialog>` around the board, since a modal makes everything outside
  it inert. Never inside the board's own markup.
- The board looks `FreedaySortable` and `FreedayPopover` up when it needs them, not at load, so the
  bundle's script order does not matter. It is **not virtualised**: keep a column to what one screen
  of scrolling shows. A column of hundreds of cards is not what it is built for.

**Whole-card drag.** `data-fdy-sort-whole` (a Sortable option, on the cell) makes the card itself
the drag surface, not only the grip. The kit never calls `preventDefault()` on a press that does not
travel, so a click keeps its focus and its `click`.
- Mouse and pen: the drag starts once the pointer has travelled **more than 6 px**. Below that,
  nothing happened, and the click goes through.
- Touch: **press and hold for about 250 ms** without travelling past those 6 px, and the card lifts
  (a short vibration where the device has one). Travel before the hold completes is a scroll: the
  press is abandoned and the board or page scrolls. Once lifted, the gesture is the drag's.
- Controls inside a card keep their own press: a link, an input, a select, a textarea, an editable
  element, a button, a label, a `summary`, or an element with the role `button`, `checkbox`,
  `switch`, `link` or `tab` does **not** start a drag, with two exceptions that do:
  the card's open button and the grip. Mark another button `data-fdy-sort-grab` to make it a drag
  surface too. Images in a card do not start the browser's own image drag.
- The click that ends a drag is dropped, so dropping a card on its own title never opens it. Only
  one pointer drags at a time: a second finger is ignored.
- While a drag auto-scrolls a container, the kit suspends that container's `scroll-snap-type` and
  puts the exact inline value back at the end, so a snapping board still scrolls to a column that is
  off screen.
- The grip keeps its Sortable behaviour: an immediate drag, lift-and-carry from the keyboard.
  Keyboard and screen-reader users lift with the grip (Space or Enter, ←/→ between columns, ↑/↓
  within one, and past a cell's edge into the next lane) or use the menu; neither needs a pointer.

**Events**, all bubbling:

| Event | On | `detail` | Notes |
|---|---|---|---|
| `fdy-board-move` | the destination cell | `FdyBoardMoveDetail {key, from, to, order, fromOrder}`; `from` and `to` are `FdyBoardPlace {column, lane, index}` | **Cancelable.** Cancel it and move the card in your state. `lane` is the cell's `data-lane`, or `null` for the unassigned lane and on a board without lanes. |
| `fdy-board-collapse` | the column header | `FdyBoardCollapseDetail {column, collapsed}` | **Cancelable.** `collapsed` is the state asked for. Not cancelled, the kit toggles `data-collapsed` on the header. See "Collapsible columns". |
| `fdy-board-open` | the card | `FdyBoardOpenDetail {key, column, lane}` | The open button was clicked or activated with Enter or Space. Never after a drag. |
| `fdy-board-add` | the add region | `FdyBoardAddDetail {column, lane, title}` | `title` is the trimmed, non-empty quick-add text, or **`null`** for "More…": open your form. `lane` is the region's `data-lane`, or `null`. |

- `fdy-board-move` is dispatched from inside the board's own `fdy-sort-change` listener, so
  cancelling it cancels the sort change in the same turn: the kit does not move the element, you
  move your state. It is **not sent** for a sort change an app listener already cancelled. Left
  alone it behaves as `fdy-sort-change` does, so a static page needs no handler at all.
- `to.index` is the card's final position in the destination column; `order` and `fromOrder` are
  the destination's and the source's keys after the move (the same array for a move within one
  column). A move within a column has `from.column === to.column`.
- Turning the detail into your next array: `import { applyBoardMove } from
  '@cahyo-dimas/freeday/board-move'` in raw HTML, Svelte or any stack without a wrapper (Vue and
  React re-export it). It is described under "Moving a card: `applyBoardMove`" below.
- The board ignores `fdy-sort-change` from lists that are not its cells. An app may still listen
  to `fdy-sort-change`; `fdy-board-move` is the one to teach.

**Counts and limits.** The board writes each header's count: `3`, or `2 / 3` with a limit, summed
over the column's cells. It watches its whole subtree, so a framework that adds, removes or replaces
cards, cells or headers never leaves a stale count.
- `data-limit` (soft): above the limit the header gets `is-over-limit` and the count reads `4 / 3,
  over the limit` in words, so the state is never colour alone. Cards still enter.
- `data-limit-strict` (hard): a column that already holds `data-limit` cards refuses an arriving
  card with *{column} is full ({count} of {limit}).*, shown in the refusal pill and announced.
  A card that is only reordered inside its own column is never refused. It goes through the board's
  own `fdy-sort-check` listener, so a pointer drag, a keyboard lift, `FreedaySortable.move()` and
  the menu all meet it, and it works under Blazor. It never writes `data-fdy-sort-refuse`, which
  stays yours (that attribute and your own `fdy-sort-check` listener still refuse as in Sortable).

**Allowed moves.** `data-transitions` on `.fdy-board` is a JSON object from a column key to the
column keys a card may go to: `data-transitions='{"antre":["dikerjakan"],"dikerjakan":["selesai","antre"],"selesai":[]}'`.
- A column **absent** from the object is unrestricted; `"selesai": []` is a column nothing leaves.
  Reordering inside a column is always allowed, and a key that names no column of the board is
  ignored.
- The rule goes through the board's own `fdy-sort-check` listener, so a pointer drag, a keyboard
  lift, `FreedaySortable.move()` and the menu all meet it. The menu keeps a refused column in the
  list, disabled, with the reason as its description.
- **Invalid JSON, or a value that is not an object of string arrays, fails closed**: it is reported
  once per change of the attribute (`reportError`, a `TypeError` naming the board), and every move
  between columns is refused until the attribute is valid again. A broken workflow rule never
  quietly allows everything.
- Refusal text: `data-fdy-text-transition-refused`, default `{label} cannot go from {from} to
  {to}.`
- **Order.** The board's rules run before any listener an app adds on the board or inside it,
  whatever order the listeners were added in (a capture listener on an ancestor of the board still
  runs first): your `data-fdy-sort-refuse`, then transitions, then the lane lock, then the strict
  limit, then your own `fdy-sort-check` listeners. The first reason is the one shown.

**"Move to…" menu.** The menu button opens one `.fdy-menu` (one menu at a time) with one `.fdy-menu__item` per
column, in header order, placed against the button. It is the drag-free way to move a card
(WCAG 2.5.7). On a board with two or more lane rows that is not `data-lane-locked`, a separator and a
*Move to lane* group follow, with one item per lane in the card's own column. The columns are the
card's own lane's cells; each group marks the card's current place.
- Keyboard: ↓, Enter or Space on the button opens it on the first item, ↑ on the last; ↑/↓/Home/End
  move; Esc closes it and returns to the button; Tab or Shift+Tab closes it and carries on from
  the button, in the page's own order.
- The card's own column is marked current (`aria-current="true"`, *{column} (current)*) and is not
  a choice. A column that would refuse (a full strict column, your `data-fdy-sort-refuse`, your
  `fdy-sort-check`) stays in the list with `aria-disabled="true"` and **stays focusable**, so a
  screen reader reads why; the reason is shown under the item and read as its description, and activating
  the item says it again. The menu asks the same question a drag asks
  (`FreedaySortable.refusal(item, toList)`: the reason a list would refuse an item, or `null`), so
  the two never disagree.
- Choosing a column is `FreedaySortable.move(card, cell, end)`: the same `fdy-board-move`, the same
  announcement. After a move, focus goes to the moved card's grip, found once your render has put
  the card in its new column. If the move does not happen (refused, or you cancelled and did
  nothing), focus stays on the menu button. If your render replaces the card while the menu is open,
  the menu closes by itself.

**Add card.** The kit fills each `.fdy-board__add` once with a button *Add card*, an input and a
button *More…*.
- *Add card* swaps to the input (placeholder *Card title*). **Enter** emits `fdy-board-add` with the
  trimmed title and keeps the input open for the next card; an empty Enter does nothing; an Enter
  that confirms an IME candidate is not a submit. **Esc** closes the input and puts focus back on
  the button. The input also closes by itself, but only when focus leaves the add region while the
  input is empty.
- *More…* emits `fdy-board-add` with `title: null`: open your full form.
- The kit never makes a card. Add it to your state; your render puts it in the cell, and the count
  follows.

**Swimlanes.** Add `fdy-board--lanes` to the board and lay it out as a grid: a row of headers, then one
row per lane, with a slot for every column in every row. The headers are not repeated per lane, and
`.fdy-board__col` is not used.

```html
<div class="fdy-board fdy-board--lanes" data-fdy-board="servis">
  <div class="fdy-board__lane-picker"></div>                  <!-- kit-owned: render it EMPTY -->
  <div class="fdy-board__heads">
    <span class="fdy-board__corner"></span>
    <header class="fdy-board__head" data-column="antre" data-label="Antre">
      <span class="fdy-board__title">Antre</span><span class="fdy-board__count"></span>
      <span class="fdy-board__collapse"></span>               <!-- optional, kit-owned: render it EMPTY -->
    </header>
    <!-- one header per column -->
  </div>
  <div class="fdy-board__lane fdy-board__lane--unassigned">    <!-- no data-lane: the unassigned lane -->
    <div class="fdy-board__lane-head">
      <span class="fdy-board__title"></span><span class="fdy-board__lane-count"></span>
    </div>
    <div class="fdy-board__slot" data-column="antre">
      <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="servis" data-fdy-sort-whole
          data-key="antre/-" data-column="antre">…cards…</ul>
      <div class="fdy-board__add" data-column="antre"></div>
    </div>
    <!-- one slot per column -->
  </div>
  <div class="fdy-board__lane" data-lane="budi" data-label="Budi">
    <div class="fdy-board__lane-head">
      <span class="fdy-board__title">Budi</span><span class="fdy-board__lane-count"></span>
    </div>
    <div class="fdy-board__slot" data-column="antre">
      <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="servis" data-fdy-sort-whole
          data-key="antre/budi" data-column="antre" data-lane="budi">…cards…</ul>
      <div class="fdy-board__add" data-column="antre" data-lane="budi"></div>
    </div>
  </div>
</div>
```

- Lane row: `.fdy-board__lane` with `data-lane` (the lane's key, unique in the board) and `data-label`. A
  row without `data-lane` is the unassigned lane, found by the missing attribute.
  `fdy-board__lane--unassigned` is a naming hook the wrappers render, with no kit styling. Its head holds
  `.fdy-board__title` and `.fdy-board__lane-count`.
- A lane's name, in the cell labels, the picker and the menu, is its `data-label` when that is not
  empty, else its `data-lane` key, and for the unassigned row the kit's `unassigned` text.
- Cell: as before, plus `data-lane` (the same key as its row; none in the unassigned row). Every cell
  needs its own `data-key`, so build it from column and lane. The add region carries `data-lane` too.
  `fdy-board-move`, `-open` and `-add` report that lane, or `null` for the unassigned row. A cell
  that has no `data-label` gets *{column}, {lane}* from the kit (the `cellLabel` string); one you
  wrote is never overwritten.
- Counts: a header's count and limit sum over all its cells in every lane. `.fdy-board__lane-count`
  is the number of cards in that row. The kit fills both.
- Layout: one scroller. The headers row and every lane row share the same column tracks, so they line
  up. The kit writes `--fdy-board-cols` on the board (a track per column; a collapsed one is
  `--fdy-board-col-collapsed` wide): do not set it. You can set `--fdy-board-corner` (the lane-name
  column, `10rem`) and `--fdy-board-col` (a column, `min(18rem, 85vw)`) on the board.
- **Lane lock.** `data-lane-locked` on the board refuses every move that changes lane, with
  `{label} cannot change lane.` (the `laneLocked` string). A column change inside a lane still works,
  and the menu leaves out its lane group. The rule goes through `fdy-sort-check`, like the others.
- Keyboard, during a lift: ←/→ stay in the card's lane. ↑/↓ past the top or bottom of a cell go to the
  same column in the next lane that is shown, at its start or end; a collapsed cell counts as top and
  bottom at once, so ↑/↓ there cross lanes. A lane the phone picker hides is skipped, and so is a
  cell set to `display:none`, with or without lanes (this also changes ←/→ on a board without lanes).
- **Phone (below 960px).** The lane heads and the corner are hidden and the lane picker, a labelled
  select (the `lanePicker` string), shows one lane at a time; the kit marks the other rows
  `data-lane-hidden`. It lists the lanes in document order and the first is shown until the user
  picks. With fewer than two lane rows the picker stays empty and every row shows. From 960px up the
  picker is hidden and every row shows. The kit keeps the choice in memory for the life of the page and never persists it; if the chosen lane disappears it falls back to the first lane. A menu move into a lane
  the picker hides leaves the button in a hidden row, so focus goes to the picker and the kit
  announces the cell it landed in (*{column}, {lane}*). Under the typed wrappers the move is cancelled
  and the card arrives on your next render; the kit then does the same, but only if focus is still on
  the page or inside the board when the card arrives, and within about 1.5 seconds. Any other press or
  key in the board cancels it.

**Collapsible columns.** Put an empty `<span class="fdy-board__collapse"></span>` in a header and the
kit fills it with a button (`.fdy-board__collapse-btn`, a chevron, `aria-expanded`), named *Collapse
{column}* or *Expand {column}*.
- A press dispatches `fdy-board-collapse` on the header with `{column, collapsed}`, where `collapsed`
  is the state asked for. It is cancelable. Not cancelled, the kit toggles `data-collapsed` on the
  header. Cancel it and set the attribute yourself to own the state: the wrappers do.
- `data-collapsed` belongs on the **header**. The kit mirrors it onto that column's cells, slots and
  add regions, and onto `.fdy-board__col`. A collapsed column is a narrow strip with its title on end,
  its count and the button. Its cards are hidden and its add region is gone, but its cells stay
  drop targets: an arriving card lands at the end and the landing mark shows on the cell.
- A `data-collapsed` an app writes on a cell itself is the app's (it is Sortable's closed list), and
  the kit leaves it. The kit removes only the marks it added: a mirror that was already rendered with
  `data-collapsed` is not cleared when the header expands, so keep a mirror you render in step with
  the header.
- Focus. Collapsing a column whose card holds focus moves focus to that column's collapse button; a
  card lifted in it is cancelled and announced, as when focus leaves any lifted card. After a keyboard
  drop or a menu move into a collapsed column, the card's controls are gone, so focus goes to that
  column's button, but only when focus fell to the page. Known limit: a collapse made from script
  after the user has left the board can still move focus to the button once.
- The kit never persists which columns are collapsed. Keep the list yourself.

**Strings**, as `data-fdy-text-*` on the board (kebab-case; `{…}` is filled in):

| Attribute | Default |
|---|---|
| `data-fdy-text-count` | `{count}` |
| `data-fdy-text-count-limit` | `{count} / {limit}` |
| `data-fdy-text-over-limit` | `{count} / {limit}, over the limit` |
| `data-fdy-text-full` | `{column} is full ({count} of {limit}).` |
| `data-fdy-text-move-to` | `Move {label} to…` |
| `data-fdy-text-menu-current` | `{column} (current)` |
| `data-fdy-text-add` | `Add card` |
| `data-fdy-text-add-more` | `More…` |
| `data-fdy-text-add-placeholder` | `Card title` |
| `data-fdy-text-transition-refused` | `{label} cannot go from {from} to {to}.` |
| `data-fdy-text-unassigned` | `Unassigned` |
| `data-fdy-text-lane-locked` | `{label} cannot change lane.` |
| `data-fdy-text-collapse` | `Collapse {column}` |
| `data-fdy-text-expand` | `Expand {column}` |
| `data-fdy-text-lane-picker` | `Lane` |
| `data-fdy-text-menu-lanes` | `Move to lane` |
| `data-fdy-text-cell-label` | `{column}, {lane}` |

The messages of a drag (*lifted*, *moved to*, *refused*…) are Sortable's, set on the cell or, for the whole board at once, on the board root.

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { useFreeday, type FdyBoardMoveDetail } from '@cahyo-dimas/freeday/vue';
import '@cahyo-dimas/freeday';

interface Card { id: string; title: string; column: string }
const columns: { id: string; name: string }[] = [
  { id: 'antre', name: 'Antre' }, { id: 'dikerjakan', name: 'Dikerjakan' },
  { id: 'selesai', name: 'Selesai' },
];
const cards = ref<Card[]>([/* … */]);
const root = ref<HTMLElement | null>(null);
useFreeday(root);

const inColumn = (id: string): Card[] => cards.value.filter((c) => c.column === id);

/* The event is cancelled in the template (.prevent), so the kit does not move the element:
   rebuild the card list from the detail, and Vue renders the move. */
function onMove(d: FdyBoardMoveDetail): void {
  const moved = cards.value.find((c) => c.id === d.key);
  if (!moved) return;
  const rest = cards.value.filter((c) => c.id !== d.key);
  const target = rest.filter((c) => c.column === d.to.column);
  const before = target[d.to.index];            // the card the moved one lands in front of
  const at = before ? rest.indexOf(before) : rest.length;
  cards.value = [...rest.slice(0, at), { ...moved, column: d.to.column }, ...rest.slice(at)];
}
</script>

<template>
  <div ref="root" class="fdy-board" data-fdy-board="servis"
       @fdy-board-move.prevent="(e: CustomEvent<FdyBoardMoveDetail>) => onMove(e.detail)">
    <div v-for="col in columns" :key="col.id" class="fdy-board__col">
      <header class="fdy-board__head" :data-column="col.id" :data-label="col.name">
        <span class="fdy-board__title">{{ col.name }}</span><span class="fdy-board__count"></span>
      </header>
      <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="servis" data-fdy-sort-whole
          :data-key="col.id" :data-column="col.id" :data-label="col.name">
        <li v-for="c in inColumn(col.id)" :key="c.id" class="fdy-board__card"
            :data-key="c.id" :data-label="c.title">
          <button class="fdy-board__open" type="button">{{ c.title }}</button>
          <span class="fdy-board__actions">
            <button class="fdy-sortable__handle" type="button"><!-- grip icon --></button>
            <button class="fdy-board__menu" type="button"><!-- ⋮ icon --></button>
          </span>
        </li>
      </ul>
      <div class="fdy-board__add" :data-column="col.id"></div>
    </div>
  </div>
</template>
```

Give every card a `:key` (its `data-key`): the card must be the same element after a move, or focus
cannot follow it. Blazor: hydrate with `FreedayBlazor.initAll`, then
`var b = await JS.InvokeAsync<int>("FreedayBlazor.boardOn", boardRef, dotNetRef, new { move =
"OnMove", open = "OnOpen", add = "OnAdd" })`, and `FreedayBlazor.off(b)` on dispose. It cancels
`fdy-board-move` in the same turn (the answer from .NET would come too late) and hands your
`[JSInvokable]` methods the records `FdyBoardMove`, `FdyBoardOpen` and `FdyBoardAdd` (with
`FdyBoardPlace`). A name missing from the object throws a `TypeError` naming it (`methods.move`,
`methods.open` or `methods.add`). Add `collapse = "OnCollapse"` to cancel `fdy-board-collapse` the
same way and receive `FdyBoardCollapse(Column, Collapsed)`: then you set `data-collapsed` through your
render. Leave `collapse` out, or pass `null`, and the kit toggles the column itself; a `collapse` that
is not a non-empty string throws a `TypeError` naming `methods.collapse`. Render cards with `@key`.

## Kanban (typed) — `FdyKanban`
The board above, rendered from props: hand it `columns` and `cards` and it draws the columns, the
cards, the counts, the limits, the "Move to…" menu and the quick-add, with every gesture from the
enhancers. It never changes your cards. A move is cancelled and reported; you replace `cards`, and
the board renders the result. Your array is the only truth.

> **Typed wrapper: `<FdyKanban>`**. Like `FdyChart`, it runs on the enhancers: on Vue and React it
> needs `import '@cahyo-dimas/freeday'` once at app entry, and on Blazor the enhancer scripts
> (`FreedayBlazor`). Without them the markup renders and nothing moves. In those stacks never
> hand-write the raw board above to get the same thing.

### Props — `<FdyKanban>`

| Prop | Type | What it does |
|---|---|---|
| `columns` | `ReadonlyArray<FdyKanbanColumn>` | The columns, left to right: `{ key, label, limit?, strict? }`. `limit` is the WIP limit (an integer of at least 1) and `strict` makes it hard. Keys must be unique: Vue and React report a repeated key once (`reportError`, naming it) and show only its first occurrence. Blazor: `FdyKanbanColumn(Key, Label, Limit, Strict)`, no defaults, and a repeated key throws an `ArgumentException` naming it, instead. |
| `cards` | `ReadonlyArray<T>` | Every card, in display order. Replace it to move a card. |
| `cardKey` | `(card: T) => string` | The card's unique key. It is the `key` in every event and the anchor that focus follows. |
| `columnOf` | `(card: T) => string` | The key of the column the card is in. |
| `label` | `(card: T) => string` | The card's title: the text of its open button, and the name read out when it moves. |
| `transitions?` | `Readonly<Record<string, ReadonlyArray<string>>>` | Allowed moves between columns, written as `data-transitions` on the board. Shape and rules are under "Allowed moves" in the board section above. |
| `canMove?` | `(card: T, toColumn: string, toLane: string \| null) => string \| null` | A per-card rule: return the reason to refuse, or `null` to allow. `toLane` is `null` for the unassigned lane and on a board without lanes. A rule that throws fails closed: the move is refused with the kit's `refused` text and the error is reported once per instance (`reportError`). Vue and React only; it must answer synchronously, so Blazor has none. |
| `addable?` | `boolean` | Draw the quick-add under each column. |
| `lanes?` | `ReadonlyArray<FdyKanbanLane>` | Swimlane rows, top to bottom: `{ key, label }`. Giving it turns on the lane grid (`fdy-board--lanes`), an empty list too: then the board has only the unassigned row, when that row is shown (see `showUnassigned`). A lane with an empty `label` is called by its key. A repeated key is reported once and only its first lane is shown. Blazor: `Lanes` (`FdyKanbanLane(Key, Label)`), `null` for no lanes; a repeated key throws an `ArgumentException` naming it. |
| `laneOf?` | `(card: T) => string \| null` | Pass it, and `withLane` in `applyBoardMove`, only while the board renders lanes (`lanes` given): with no lanes every move calls `withLane(card, null)` and clears the card's lane. The key of the card's lane; `null`, or no `laneOf`, is the unassigned lane, which the kit names *Unassigned* (`data-fdy-text-unassigned`). A key not in `lanes` is reported once and the card is not shown (Blazor: a logged warning). |
| `laneLocked?` | `boolean` | Refuse any lane change (`data-lane-locked` on the board); a column change inside a lane still works. |
| `showUnassigned?` | `boolean` | Show the unassigned row even when no card is in it. Otherwise it appears when a shown card has no lane; it is the first row. |
| `collapsible?` | `boolean` | Give each column header a collapse button. It only draws the button: a column whose key is in the collapsed list is collapsed either way. Vue: `v-model:collapsed` holds the list of collapsed column keys. React: `collapsed` and `onCollapsedChange`; leave `collapsed` out to let the wrapper keep the state. Blazor: `Collapsible`, `Collapsed` and `CollapsedChanged`. |
| `collapsed?` | `ReadonlyArray<string>` | React only: the collapsed column keys. Vue uses `v-model:collapsed`, Blazor `@bind-Collapsed` (`IReadOnlyList<string>?`). |
| `onCollapsedChange?` | `(next: string[]) => void` | React only: the toggle was asked for; `next` is the new list. |
| `renderCard?` | `(card: T) => ReactNode` | React only: extra content in each card, after the title. Vue uses the `card` slot, Blazor `CardTemplate`. |
| `onMove?` | `(detail: FdyBoardMoveDetail) => void` | React only: a move was asked for. Vue emits `move`, Blazor has `OnMove` (`FdyBoardMove`). |
| `onOpen?` | `(detail: FdyBoardOpenDetail) => void` | React only: a title was activated. Vue emits `open`, Blazor has `OnOpen`. |
| `onAdd?` | `(detail: FdyBoardAddDetail) => void` | React only: the quick-add was submitted; `title` is `null` for "More…". Vue emits `add`, Blazor has `OnAdd`. |
| `aria-label` | `string` | The board's accessible name; required. Vue takes it as an attribute that falls through to the root. Blazor: `AriaLabel`. |
| `id?` | `string` | React only: the board root's `id`. |

- **Swimlanes.** With `lanes` the wrapper draws the lane grid above, with the picker, the heads row, a
  row per lane and a slot per column. Cards are placed by `laneOf`, and the kit names the unassigned row
  and every cell. `move`, `open` and `add` carry the lane (`null` for the unassigned row), and
  `canMove` gets it as `toLane`. Turn a move into your array with `applyBoardMove` and `laneOf` plus
  `withLane`, below.
- **Collapsing.** The wrapper cancels `fdy-board-collapse` and reports the list the user asked for
  (the next list of collapsed keys): Vue `v-model:collapsed`, React `onCollapsedChange(next)` with
  `collapsed`, Blazor `@bind-Collapsed` and `CollapsedChanged`. It writes `data-collapsed` from the
  list it holds. *Controlled* (Vue bound, React `collapsed` given, Blazor `Collapsed` not null): the
  board follows the value you pass back, so a parent that does not update it refuses the change, and
  the next toggle starts from that value, not from the refused one. Two toggles fired from script in
  the same task both start from the last rendered value. *Uncontrolled* (Vue not bound, React
  `collapsed` undefined, Blazor `Collapsed` null): the wrapper keeps its own list, starting empty, and
  still reports each change. The kit never stores the list for you.
- **Strings.** Any `data-fdy-text-*` attribute on `FdyKanban` reaches the board root: Vue passes
  it through, React types it (`data-fdy-text-${string}`), Blazor takes it as an unmatched
  attribute. One place translates everything, the board's own strings and Sortable's (the grip
  name, the lift and move announcements): a list inside a board that has no such attribute of its
  own reads the board's, and so does a plain sortable list nested in a card. The list's own
  attribute still wins. Other attributes: `class` merges with `fdy-board` on Blazor, and the
  component's `role`, `aria-label` and `data-fdy-board` win over yours.
- **Card content.** The open button shows `label`; add more with the Vue `#card="{ card }"` slot,
  React `renderCard` or Blazor `CardTemplate`. The grip, the menu button and every kit-owned region
  are drawn for you, in the order the board section requires.
- **Blazor is not render-once.** The cards are Blazor's, each rendered with `@key`, and the
  enhancers only observe the DOM. Re-render freely.
- **Two apps on one page.** Vue and React name each board's sortable group from `useId()`, which
  counts per app. Two Vue apps, or two React roots, that each render an `FdyKanban` on the same page
  need distinct prefixes (`app.config.idPrefix` in Vue, `createRoot(el, { identifierPrefix })` in
  React), or their boards share one group and cards cross between them.

### Moving a card: `applyBoardMove`
`move` carries `to.index`, the card's final position **among the destination column's cards**,
not in your array. `applyBoardMove(cards, move, { cardKey, columnOf, withColumn })`, from
`@cahyo-dimas/freeday/vue` or `/react` (or `/board-move` without a wrapper), does the arithmetic. It returns a **new** array and leaves
yours untouched. `withColumn(card, column)` is called only when the column changes and returns the
card in its new column. The card lands before the card that is at `to.index` among the other cards
of the column, or at the end of the array when the index is past the column's end. It throws a
`TypeError` when no card has `move.key`.

**With swimlanes** also pass `laneOf(card)` and `withLane(card, lane)` (`null` is the unassigned
lane). `to.index` is then the position among the cards of the destination **cell** (column and lane),
and the card's own lane, from `laneOf`, decides whether the lane changes. `withLane` is called only on
a lane change, after `withColumn`. It throws a `TypeError` when the lane changes and `withLane` is
missing (the message names the card and both lanes), and when `withLane` is given without `laneOf`.
So a call written for 3.30 on a board with lanes throws on the first move. Without `laneOf` it throws
a `TypeError` (naming the card) for any move whose `from.lane` or `to.lane` is not `null`, because the
cell-relative index could not be placed; a board without lanes sends `null` lanes and is unaffected.
Pass `laneOf` and `withLane` only while the board renders lanes: with them but no `lanes` prop, every
move calls `withLane(card, null)` and clears the card's lane.

```ts
jobs.value = applyBoardMove(jobs.value, move, {
  cardKey: (j) => j.id,
  columnOf: (j) => j.status,
  withColumn: (j, status) => ({ ...j, status }),
  laneOf: (j) => j.owner,
  withLane: (j, owner) => ({ ...j, owner }),
});
```

Move now (the card moves as soon as it is dropped):

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { FdyKanban, applyBoardMove, type FdyBoardMoveDetail } from '@cahyo-dimas/freeday/vue';
import '@cahyo-dimas/freeday';

interface Job { id: string; title: string; status: string; plate: string }
const columns = [
  { key: 'antre', label: 'Antre' },
  { key: 'dikerjakan', label: 'Dikerjakan', limit: 3, strict: true },
  { key: 'selesai', label: 'Selesai' },
];
const jobs = ref<Job[]>([/* … */]);
function openJob(key: string): void { /* show the job's form */ }

function onMove(move: FdyBoardMoveDetail): void {
  jobs.value = applyBoardMove(jobs.value, move, {
    cardKey: (j) => j.id,
    columnOf: (j) => j.status,
    withColumn: (j, status) => ({ ...j, status }),
  });
}
</script>

<template>
  <FdyKanban :columns="columns" :cards="jobs" :card-key="(j) => j.id" :column-of="(j) => j.status"
             :label="(j) => j.title" aria-label="Service jobs" addable
             :transitions="{ selesai: [] }" @move="onMove" @open="(d) => openJob(d.key)">
    <template #card="{ card }"><span class="fdy-board__meta">{{ card.plate }}</span></template>
  </FdyKanban>
</template>
```

Save first, then apply (the server decides; the card stays where it was until it agrees):

```ts
async function onMove(move: FdyBoardMoveDetail): Promise<void> {
  await api.moveJob(move.key, move.to.column, move.to.index); // throws: the card does not move
  jobs.value = applyBoardMove(jobs.value, move, { /* as above */ });
}
```

While the save runs the card stays put. When your render finally moves it, focus returns to its
grip: the board waits up to 2 seconds for that render, and never takes focus from a user who has
moved on. The kit announces *{label} moved to {list}…* when the move is dispatched, that is before
your save finishes; when the save fails, say so yourself (an alert, a toast), because the move has
already been announced.

Blazor: `FdyBoard.ApplyMove(cards, move, cardKey, columnOf, withColumn)` is the same function, and
an unknown key throws an `ArgumentException`. For a board with lanes use the overload that adds
`laneOf` and `withLane` at the end (`Func<T, string?>` and `Func<T, string?, T>`); the overload
without them throws an `ArgumentException` when `From.Lane` or `To.Lane` is not null.

```razor
<FdyKanban TCard="Job" Columns="_columns" Cards="_jobs" CardKey="j => j.Id" ColumnOf="j => j.Status"
           Label="j => j.Title" AriaLabel="Service jobs" Addable="true" OnMove="Move" />

@code {
    private static readonly IReadOnlyList<FdyKanbanColumn> _columns = new[]
    {
        new FdyKanbanColumn("antre", "Antre", null, false),
        new FdyKanbanColumn("dikerjakan", "Dikerjakan", 3, true),
        new FdyKanbanColumn("selesai", "Selesai", null, false),
    };
    private IReadOnlyList<Job> _jobs = Array.Empty<Job>();

    private void Move(FdyBoardMove move) =>
        _jobs = FdyBoard.ApplyMove(_jobs, move, j => j.Id, j => j.Status, (j, status) => j with { Status = status });
}
```

### Which rule refuses first
A move can meet five rules. They are asked in this order, and the first reason wins:

1. your `data-fdy-sort-refuse` on a cell (raw markup only);
2. `transitions`;
3. the lane lock (`laneLocked`);
4. a strict WIP limit;
5. `canMove` (Vue and React).

The pointer drag, the keyboard lift, `FreedaySortable.move()` and the "Move to…" menu all ask the
same question, so none of them can disagree. One rule alone behaves exactly as before.

### Bad records
A card whose column is not in `columns`, or whose key repeats, is **not rendered** and is reported
once per key per instance: Vue and React call `reportError`, Blazor logs an `ILogger` warning
(under Blazor prerender the instance exists twice, so expect it twice per page load). The first
record with a key is the one that counts, as in `applyBoardMove`: when it is in an unknown column,
neither it nor a later record with the same key is shown. Duplicate keys are invalid data: after a
move a duplicate may take the moved card's place, so fix the data rather than rely on which one
shows.

## Timeline — `.fdy-timeline`
Vertical event feed, pure CSS. `<ol class="fdy-timeline">` of `.fdy-timeline__item` (`--muted`
`--success` `--warning` `--danger`) with `__marker` `__time` `__title` `__text`. Status is carried
by the accompanying text, not the marker colour alone.

## Activity timeline: `.fdy-timeline-feed`
A record's history or an activity feed built from `.fdy-timeline`: one list per day, newest day and newest event
first, with an event-type filter and "Load more". It needs `freeday-timeline.js`, `freeday-timeline-layout.js` (for
`render`) and `freeday-chip.js` (for the filter row); all three are in `freeday.js`. The layout core is also
importable as `@cahyo-dimas/freeday/timeline-layout` (`groupByDay`).

```html
<div class="fdy-timeline-feed" data-fdy-timeline data-filter="local" data-today="2026-12-15">
  <div class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips>
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="payment" aria-pressed="true">Payment</button>
  </div>
  <section class="fdy-timeline-feed__day" data-date="2026-12-15">
    <h3 class="fdy-timeline-feed__date"></h3>
    <ol class="fdy-timeline">
      <li class="fdy-timeline__item fdy-timeline__item--success" data-key="ev-9" data-type="payment">
        <span class="fdy-timeline__marker"></span>
        <time class="fdy-timeline__time" datetime="2026-12-15T09:12"></time>
        <p class="fdy-timeline__title">Payment received</p>
        <details class="fdy-timeline__details">
          <summary class="fdy-timeline__summary"></summary>
          <!-- app content -->
        </details>
      </li>
    </ol>
  </section>
  <p class="fdy-timeline-feed__empty" hidden></p>
  <div class="fdy-timeline-feed__more">
    <p class="fdy-timeline-feed__error" hidden></p>
    <button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button>
  </div>
</div>
```

- **Render these empty:** the day heading, each `<time>`, each `<summary>`, `__empty`, `__error` and the load
  button. The kit fills them, and fills them again after a framework re-render.
- **Day heading:** `Today`, `Yesterday`, or the date from `Intl` in the nearest `lang`, painted again when a `lang`
  changes. The app sets its level
  (`data-heading-level` / `headingLevel`, 2 to 6, default 3). A day is a plain `<section>`, not a landmark, so a
  long feed does not flood the landmark list, and heading navigation still reaches every day. To make the whole feed
  one landmark, wrap it in your own named region.
- **Root attributes:** `data-filter` is `local` (default) or `remote`; `data-today` is YYYY-MM-DD (default the
  viewer's date); `data-has-more`; `data-auto-load`. `data-type` on each item is required when the feed has chips.
- **Times** are wall-clock `YYYY-MM-DDTHH:mm` with no zone, as in the calendar (USAGE.md, Dates and time).
- **Status** is the item modifier plus the title and text; the marker colour is never the only signal.

**JavaScript.**
- `FreedayTimeline.render(el, events, opts)` draws the feed and returns `{ destroy }`. An event is
  `{ key, at, type, title, text?, level? }`; `title` and `text` are written as text. Options: `types`
  (`[{ value, label }]`, the filter row), `filter`, `selected`, `hasMore`, `loadMore()`, `onFilter(types, signal)`,
  `autoLoad`, `headingLevel`, `today`, `renderItem(event, li)`, `renderDetails(event, details)`, `hasDetails(event)`.
  `hasDetails` needs `renderDetails`.
- `loadMore()` and `onFilter(types, signal)` return a promise of `{ events, hasMore }`. The kit appends the events
  `loadMore` brings and replaces the feed with the ones `onFilter` brings.
- `FreedayTimeline.init(el, { loadMore, onFilter })` adds the behaviour to markup another stack drew and returns
  `{ destroy }`, or `null` under `data-fdy-ignore`. There the app draws the answer itself, so the promise only has to
  settle once the app's state holds it.
  `FreedayTimeline.initAll()` takes every feed that needs no callback (no `data-has-more`, not `remote`).

**Behaviour.**
- While a promise is pending the feed carries `aria-busy="true"`, the button reads `Loading…` with
  `aria-disabled="true"`, and another press sends nothing. After a press on the button, focus moves to the first new
  event the filter shows (`tabindex="-1"`), else the button, else the last event. An automatic load moves focus only
  to rescue it: when it was inside the feed and the load left it on the page body.
- While `loadMore()` is pending every chip in the filter row carries `aria-disabled="true"`, so a press changes
  nothing; the kit removes it when the promise settles. The chips keep their focus. In a feed the kit owns each chip's
  `aria-disabled`.
- A remote change aborts the `signal` of the call it overtakes, and `destroy()` aborts the pending one. When a call the
  kit aborted rejects with an `AbortError`, the kit drops it without error text, announcement or rethrow. Any
  other rejection is shown when current and always thrown again.
- A failure shows `Could not load more activity.` or `Could not apply the filter.`, says it in the live region,
  turns the button into `Try again`, and throws the error again. A failed remote filter puts the chips back. After
  one failed automatic load, only the button loads.
- `local` hides the types not selected and any day left empty. `remote` calls `onFilter`, and the latest change
  wins. Both dispatch `fdy-timeline-filter` (`detail.types`) once a selection is applied.
- The live region says `{n} more events loaded.`, `All activity loaded.` and `{n} events shown.`. When the same
  sentence comes twice in a row, the kit appends a no-break space so screen readers say it again.

**Text** (`data-fdy-text-<key>` on the root, `{n}` is the count): `timeline-today`, `timeline-yesterday`,
`timeline-filter` (the chip row's name), `timeline-details`, `timeline-more`, `timeline-loading`, `timeline-retry`,
`timeline-more-failed`, `timeline-filter-failed`, `timeline-loaded-one`, `timeline-loaded`, `timeline-all-loaded`,
`timeline-shown-one`, `timeline-shown`, `timeline-empty`, `timeline-no-match`.

**Errors**, thrown before the page changes: `TypeError` for a duplicate `key`, an `at` that is not wall-clock time,
an item type no chip shows, `remote` without `onFilter`, and `hasMore` without `loadMore`; `RangeError` for a
`headingLevel` outside 2 to 6, a `filter` other than `local` or `remote`, and a `level` outside the four modifiers.

## Activity timeline (typed): `FdyTimeline`

The activity timeline above, drawn from props. Hand it `events`, and optionally `types` for the filter row; the
enhancer fills every kit string and runs the filter, load more, the busy state and focus. Your events are never
changed by the component: `loadMore` and `filter` change them in your own state, and the promise you return resolves
once they are in it. The wrapper resolves the kit's promise only after the framework has drawn your answer, so the kit
counts the new events, announces them and moves focus on the final page.

> **Typed wrapper: `<FdyTimeline>`**. Like `FdyCalendar`, it runs on the enhancers: on Vue and React it needs
> `import '@cahyo-dimas/freeday'` once at app entry, and on Blazor the enhancer scripts (`FreedayBlazor`). Without them
> the markup renders with every kit string empty and nothing responds. In those stacks, use it instead of writing the
> raw feed markup yourself.

```vue
<FdyTimeline :events="events" :types="types" v-model:selected="selected" :has-more="hasMore" :load-more="loadMore">
  <template #details="{ event }">{{ event.text }}</template>
</FdyTimeline>
```

```tsx
<FdyTimeline events={events} types={types} selected={selected} onSelectedChange={setSelected}
  hasMore={hasMore} loadMore={loadMore} renderDetails={(e) => e.text} />
```

### Props — `<FdyTimeline>`

| Prop | Type | What it does |
|---|---|---|
| `events` | `ReadonlyArray<T>` | Every event to show, `T extends FdyTimelineEvent` (`{ key, at, type, title, text?, level? }`), so extra fields reach your templates. A bad event throws what `groupByDay` throws. Blazor: `Events`. |
| `types?` | `ReadonlyArray<{ value: string; label: string }>` | The filter row, one chip per type. Every event's `type` must be one of them. Left out, there is no row. |
| `selected?` | `ReadonlyArray<string>` | The chips pressed; default every type. It changes only when a selection is applied, so after a failed remote filter it still holds the old one. A value you pass that no type has throws; when the wrapper keeps the selection and you drop a type, its chip simply goes away. React: with `onSelectedChange`, the parent owns it; left out, the wrapper keeps it. Vue: `v-model:selected`. Blazor: `@bind-Selected`. |
| `onSelectedChange?` | `(types: string[]) => void` | React only: a selection was applied. Vue emits `update:selected`, Blazor raises `SelectedChanged`. |
| `filterMode?` | `'local' \| 'remote'` | `'local'` (default) hides the types not pressed. `'remote'` calls `filter`, and the latest change wins. |
| `hasMore?` | `boolean` | Shows the load button. Needs `loadMore`. |
| `loadMore?` | `() => Promise<void>` | Add the next events to your own array, then resolve. While it is pending the chips are off. A rejection shows the error, turns the button into `Try again`, and is thrown again. |
| `filter?` | `(types: string[], signal: AbortSignal) => Promise<void>` | Remote mode: replace your events with what the server returns for `types`, then resolve. A later change aborts `signal`; reject with an `AbortError` then and nothing is shown. |
| `autoLoad?` | `boolean` | Loads when the load area comes into view. |
| `headingLevel?` | `2 \| 3 \| 4 \| 5 \| 6` | The day heading level. Default 3. |
| `today?` | `string` | `'YYYY-MM-DD'`, for the `Today` and `Yesterday` labels. Default: the browser's local date. |
| `renderItem?` | `(event: T) => ReactNode` | React only: replaces the title and text. Vue uses the `item` slot, Blazor `ItemTemplate`. |
| `renderDetails?` | `(event: T) => ReactNode` | React only: fills the event's `<details>`. Vue uses the `details` slot, Blazor `DetailsTemplate`. |
| `hasDetails?` | `(event: T) => boolean` | Which events get `<details>`; default every event, when details content is given. Needs a `details` slot (Vue) or `renderDetails` (React). |
| `id?` | `string` | React only: the feed root's `id`. |

- **Text overrides** (`data-fdy-text-timeline-*`) pass through to the feed root in every stack.
- **The layout core** is exported too: `groupByDay` from `@cahyo-dimas/freeday/vue` and `/react`, for a server page or a
  test that wants the same grouping.

```razor
<FdyTimeline TEvent="FdyTimelineEvent" Events="_events" Types="_types" @bind-Selected="_selected"
             HasMore="_hasMore" LoadMore="LoadMore">
    <DetailsTemplate Context="ev">@ev.Text</DetailsTemplate>
</FdyTimeline>
```

### Parameters — `<FdyTimeline>` (Blazor)

| Parameter | Type | What it does |
|---|---|---|
| `Events` | `IReadOnlyList<TEvent>` (`[EditorRequired]`), `TEvent : FdyTimelineEvent` | `FdyTimelineEvent(Key, At, Type, Title)` with init-only `Text` and `Level` (`FdyTimelineLevel?`). It is not sealed, so your own record can inherit it. |
| `Types` | `IReadOnlyList<FdyTimelineType>?` | `FdyTimelineType(Value, Label)`, the filter row. |
| `Selected`, `SelectedChanged` | `IReadOnlyList<string>?`, `EventCallback<IReadOnlyList<string>>` | `@bind-Selected`; `null` is every type. Unbound, the component keeps the selection. |
| `FilterMode` | `FdyTimelineFilterMode` | `Local` (default) or `Remote`. |
| `HasMore` | `bool` | Shows the load button. Needs `LoadMore`. |
| `LoadMore` | `EventCallback` | Add the next events to your list. It re-renders your component before it completes, so the kit sees them. Rethrow a cancellation of your own (a timeout) as a different exception type, because a `TaskCanceledException` from an HttpClient timeout is an `OperationCanceledException` and the feed takes that as an answer. |
| `Filter` | `EventCallback<FdyTimelineFilterRequest>` | Remote mode. `FdyTimelineFilterRequest(Types, Cancellation)`: the token is cancelled when a later change overtakes the call or the component goes away. Rethrow a cancellation that does not come from that token (a timeout) as a different exception type, because a `TaskCanceledException` from an HttpClient timeout is an `OperationCanceledException` and the feed takes that as an answer. |
| `AutoLoad` | `bool` | Loads when the load area comes into view. |
| `HeadingLevel` | `int` | 2 to 6, default 3. |
| `Today` | `string?` | `YYYY-MM-DD`; null reads the browser's date. |
| `ItemTemplate`, `DetailsTemplate` | `RenderFragment<TEvent>?` | The item content, and the `<details>` content. |
| `HasDetails` | `Func<TEvent, bool>?` | Which events get `<details>`. Needs `DetailsTemplate`. |
| `AdditionalAttributes` | captured | Lands on the root (`data-fdy-text-*`, `id`); `class` is merged. |

`FdyTimelineLayout.GroupByDay` is the C# mirror of `groupByDay`, held to the same fixtures. Bad parameters throw
`ArgumentException` or `ArgumentOutOfRangeException` when the component renders.

---

*Anything not listed here is not part of the public surface. If a screen needs a primitive that
isn't in this file, it probably belongs in the kit. Open an issue instead of re-inventing it
locally.*
