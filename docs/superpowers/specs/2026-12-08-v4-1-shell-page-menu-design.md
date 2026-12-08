# Freeday 4.1.0: shell regions, page header, menu roles

Status: design agreed with the owner 2026-12-08. Sources: consumer notes `#146`, `#147` and `#148`, which the owner
asked to ship together after 4.0.0. Every change adds API or fixes a default that was wrong for everyone, so the
release is a minor.

## 1. Why

Two consuming apps still write their own `.fdy-app` shell, page header and menu. They lose behaviour the kit already
owns: Escape, focus trap, `inert`, focus restore, and menu keyboard support. The three notes list exactly what
blocked the switch:

- `#146` reports four shell regions that `FdyAppShell` cannot express.
- `#147` reports two layout faults in `.fdy-page__header`.
- `#148` reports that the menu enhancer ignores `menuitemradio` and `menuitemcheckbox` and has no typed wrapper.

## 2. Scope

| # | Change | Note | Stacks |
|---|---|---|---|
| 1 | `<h1 class="fdy-app__title">` renders only when there is a title | `#146` item 1 | Vue, React, Blazor |
| 2 | `topbar` prop and `data-fdy-app-toggle`, so a shell can run without a topbar | `#146` item 2 | all four |
| 3 | `banner` slot before `<main>`, and `mainFlush` | `#146` item 3 | all four |
| 4 | Kit-owned resizable sidebar | `#146` item 4 | all four |
| 5 | `.fdy-page__header` wraps on a threshold, and actions align to the field baseline | `#147` | CSS |
| 6 | The menu enhancer accepts all three item roles, with a controlled API | `#148` item 1 | raw |
| 7 | Typed `FdyMenu` | `#148` item 2 | Vue, React, Blazor |
| 8 | Scrim knobs for modal and drawer, default look unchanged (§10) | owner request 2026-12-08 | CSS |

Out of scope: the menu-button split button (`.fdy-btn-split`), whose behaviour does not change; any change to how
the overlay nav looks.

## 3. Shell (`#146`)

The behaviour stays where it lives today. `adapters/core/app-shell.js` serves the Vue and React wrappers and the
Blazor bridge, and `src/freeday-app-shell.js` serves the raw path. Both get the same rules below.

### 3.1 Optional title

The wrappers render `<h1 class="fdy-app__title">` only when `title` is a non-empty string or the `title` slot
(Blazor: `TitleContent`) has content. Without one, the topbar holds the toggle and the `topbar` slot only.

`COMPONENTS.md` states that a breadcrumb (`<nav class="fdy-breadcrumb">`) in the `topbar` slot is a valid way to show
location, and that the page then owns its `<h1>` (`.fdy-title-page`). An empty `<h1>` was never valid, so this is a
fix.

### 3.2 No topbar, app-owned toggle

- **`topbar` prop.** Vue and React `topbar`, Blazor `Topbar`, default `true`. With `false` the `<header
  class="fdy-app__topbar">` and its `.fdy-app__navtoggle` are not rendered.
- **`data-fdy-app-toggle` attribute.** It marks any button inside the shell, for example one in a chat header, as a
  nav toggle. The kit treats every such button exactly as it treats `.fdy-app__navtoggle`:
  - a click toggles visibility, through the same path as the built-in toggle;
  - the kit keeps `aria-expanded` and `aria-controls` (the sidebar's id) on it in sync.

  The attribute works on all four stacks. In the wrappers a delegated click on the root handles it, so an app does
  not have to bind `navOpen`.
- **Raw enhancer.** It no longer returns early when `.fdy-app__navtoggle` is missing. It needs only `__sidebar`. The
  toggles are `.fdy-app__navtoggle` plus every `[data-fdy-app-toggle]`.
- **Focus.** Focus already returns to whatever had it when the panel opened (`restoreTo`, `focusPanel`). When that
  element is gone, the fallback changes from "the toggle" to the first toggle that exists, then `#main`.

### 3.3 Banner and flush main

The page itself scrolls; the topbar stays because it is `position:sticky`. A banner has to do the same to stay in
view.

- **`banner` slot.** Vue and React `banner`, Blazor `Banner`.
  - When the slot has content, the wrapper renders it in `<div class="fdy-app__banner">` inside `__content`, between
    the topbar and `<main>`. It is never replaced by the view.
  - `.fdy-app__banner` is `position:sticky` with `top:var(--fdy-app-topbar-h, var(--space-16))`, the topbar's height,
    and `z-index` one below the topbar's.
  - `.fdy-app--no-topbar .fdy-app__banner` and `.fdy-app--static .fdy-app__banner` use `top:0` and `position:static`
    respectively. The wrappers add `.fdy-app--no-topbar` when `topbar` is false.
  - The component token `--fdy-app-topbar-h` exists for an app whose topbar is taller than the default.
- **`mainFlush`.** Vue and React `mainFlush`, Blazor `MainFlush`, default `false`. It adds `.fdy-app__main--flush` to
  `<main>` for a screen that runs its own scroll (a chat):
  - `.fdy-app__main--flush` is `padding:0;min-height:0;overflow:hidden;display:flex;flex-direction:column;`.
  - `.fdy-app__content:has(> .fdy-app__main--flush)` gets `height:100vh;height:100dvh;`, so `<main>` is bounded,
    the page stops scrolling, and the topbar and banner stay where they are without sticking.
  - The screen puts its scroller inside (`flex:1;min-height:0;overflow:auto`). `COMPONENTS.md` shows it.
- **Raw path.** The same classes: `.fdy-app__banner` placed by hand before `<main>`, `.fdy-app--no-topbar` on a shell
  without a topbar, and `.fdy-app__main--flush`.

### 3.4 Resizable sidebar

**Markup.** The kit adds one element, a sibling between `__sidebar` and `__content`, so the sidebar's
`overflow:hidden` does not clip it:

```html
<div class="fdy-app__resizer" role="separator" aria-orientation="vertical" tabindex="0"
     aria-label="Resize navigation" aria-controls="<sidebar id>"
     aria-valuenow="248" aria-valuemin="192" aria-valuemax="480"></div>
```

- It has zero layout width. Its hit area reaches `--space-1` into each side. It shows a hairline in
  `--color-border-strong` on hover and focus, and the standard focus ring on `:focus-visible`.
- `cursor:col-resize`.

**Behaviour**, following the WAI-ARIA APG window-splitter pattern:

| Input | Result |
|---|---|
| Pointer drag (pointer capture) | width follows the pointer, clamped to min and max |
| ← / → | 16px narrower or wider |
| Home / End | min / max (APG) |
| Double-click | back to the initial width (the CSS default, `15.5rem`) |

APG gives Enter a different job, collapsing the pane, and the shell's toggle already collapses it, so Enter does
nothing on the handle.

- **Writing the width.** The kit writes `--fdy-app-sidebar-w: <n>px` on the shell root and moves `aria-valuenow`
  with it. A reset removes the inline value, so the stylesheet default applies again.
- **During a drag**, the root carries `.fdy-app--resizing`. That class turns off the sidebar's width transition and
  sets `user-select:none` on the shell, so the width tracks the pointer without lag and the drag does not select text.
- **When the handle hides.** It carries `hidden` while the nav is collapsed, while the shell is in overlay mode
  (`--nav-overlay` or below the breakpoint), and while the nav is not visible.
- **Sizes and labels.** Defaults are min 192 and max 480, in px. The label is overridable (`resizeLabel`).

**API**

| Stack | Turn on | Bounds | Width | Label |
|---|---|---|---|---|
| Vue | `resizable` | `sidebarMin`, `sidebarMax` | `v-model:sidebarWidth` (`number \| undefined`) | `resizeLabel` |
| React | `resizable` | `sidebarMin`, `sidebarMax` | `sidebarWidth` + `onSidebarWidthChange` | `resizeLabel` |
| Blazor | `Resizable` | `SidebarMin`, `SidebarMax` | `@bind-SidebarWidth` (`int?`) | `ResizeLabel` |
| Raw | `data-fdy-app-resizable` | `data-fdy-app-sidebar-min`, `-max` | event `fdy-app-resize` (detail `{width}`), `FreedayAppShell.setWidth(root, px)` | `aria-label` in markup |

- `undefined` / `null` means "the stylesheet default". A reset reports it, so an app that saves the width can forget
  the saved value.
- The kit never stores the width. The app decides whether to keep it (owner decision 2026-12-08).
- A width the app passes in is clamped before it is written. The clamped value is not reported back unless it
  differs from the value passed in.

## 4. Page header (`#147`)

```css
.fdy-page__header{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;row-gap:var(--space-3);column-gap:var(--space-6);}
.fdy-page__heading{display:flex;flex-direction:column;gap:var(--space-2);min-width:0;flex:1 1 var(--fdy-page-heading-min,16rem);}
.fdy-page__actions{display:flex;align-items:flex-end;gap:var(--space-2);flex-wrap:wrap;flex:0 1 auto;min-width:0;}
```

- **The heading's basis is the wrap threshold.** The actions drop to their own line only when the text would be
  narrower than 16rem. Before, the threshold was the text's full width, up to `62ch`. The token
  `--fdy-page-heading-min` changes it per page.
- **Actions use `flex:0 1 auto`, not the note's `flex:none`.** Line breaking still uses the actions' full width, so
  they move to the next line before shrinking. On that line they can still shrink and wrap their own items instead of
  overflowing a narrow screen.
- **`align-items:flex-end`** matches `.fdy-filterbar`. A labelled `.fdy-field` now sits level with the button beside
  it. A row of bare buttons looks the same as before, because they share a height.
- **Gaps.** The column gap is wider than the row gap: side by side, the two blocks need room; stacked, a large
  vertical gap only pulls the actions away from their title.

## 5. Menu enhancer (`#148` item 1)

- **One item selector.** `[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]` is used for the
  item list, `tabindex`, and the click handler.
- **`tabindex="-1"` is applied on every open**, as well as at init, so items rendered after init (query results) are
  reached.
- **A cancelable request runs before any change.** These events bubble from the menu root (`[data-fdy-menu]`), in the
  same pattern as the popover enhancer:
  - `fdy-menu-open` and `fdy-menu-close`, with `detail.reason` (`trigger`, `key`, `escape`, `outside`, `tab`,
    `select`);
  - `fdy-menu-select`, with `detail {item, role}`.
- **Selection, when not cancelled:**
  - `menuitem`: the menu closes and focus returns to the trigger, as today.
  - `menuitemradio`: `aria-checked="true"` moves to the chosen item. Only items in the same `role="group"` are
    affected, or the whole menu when the item has no group. Then the menu closes and focus returns to the trigger.
  - `menuitemcheckbox`: `aria-checked` flips, and the menu stays open with focus on the item (APG: several checks in
    one visit).
- **Cancelled select.** When `fdy-menu-select` is cancelled, the enhancer changes no `aria-checked`. The host owns the
  state and the close.
- **API.** `FreedayMenu.open(root)` and `FreedayMenu.close(root)` apply a host's answer, as `FreedayPopover` does.
- **CSS.**
  - A menu that contains a checkable item gives every item a leading `1rem` column, so labels stay aligned.
  - `[aria-checked="true"]` draws a check mark in it with CSS borders in `currentColor`, with no icon file. Its
    size and offsets are rem literals, as the item's own icon column is; no raw hex or px.
  - `menuitemradio` and `menuitemcheckbox` share the mark. The role, not the glyph, tells assistive tech which is
    which.
- **Docs.** `COMPONENTS.md` gains a `menuitemradio` example.

## 6. `FdyMenu` (`#148` item 2)

A wrapper over the enhancer, in the same pattern as `FdyPopover`:

- It renders the markup and binds explicitly with `FreedayMenu.init`.
- It cancels every request except a close for `tab`, which the enhancer applies so focus leaves naturally, and
  reports each one through `v-model:open` / `onOpenChange` / `@bind-Open` (`false` for the Tab close).
- It applies the answer with `FreedayMenu.open` / `close`.
- Placement goes through `FreedayPopover`, as the enhancer's own top-layer path does.

**Props**

| Vue / React | Blazor | Type | Notes |
|---|---|---|---|
| `open` | `Open` | boolean | controlled |
| `triggerLabel` | `TriggerLabel` | string | trigger `aria-label` when the trigger shows only an icon or avatar |
| `items` | `Items` | `FdyMenuItem[]` | below |
| `align` | `Align` | `'start' \| 'end'` | `end` adds `.fdy-menu--end` |
| `triggerClass` | `TriggerClass` | string | default `fdy-btn fdy-btn--ghost` |
| `select` event / `onSelect` | `OnSelect` | key | fires for every kind |

**Items**

```ts
type FdyMenuItem =
  | { key: string; label: string; kind?: 'action' | 'radio' | 'checkbox'; checked?: boolean; disabled?: boolean; danger?: boolean }
  | { separator: true };
```

- In Blazor, `FdyMenuItem` is a record with a `Kind` enum (`Action`, `Radio`, `Checkbox`, `Separator`).
- The wrapper renders the role from `kind`, `aria-checked` from `checked`, `.fdy-menu__item--danger` from `danger`,
  and `<li role="none"><hr class="fdy-menu__sep"></li>` for a separator.
- Radio and checkbox state is the app's: `select` reports the key and the app updates `items`.
- After a `radio` or `action` select the wrapper requests close. After a `checkbox` select the menu stays open, as on
  the raw path.

**Slots**

- `trigger`: the trigger's content.
- Item content: Vue `#item="{ item }"`, React `renderItem(item)`, Blazor `ItemTemplate` (`RenderFragment<FdyMenuItem>`).
  It replaces only what is inside the item button. The role, `aria-checked`, `tabindex` and the check column stay the
  wrapper's, so a custom item cannot drop them. Without the slot the item shows `label`.

## 7. Accessibility

- Every new interactive part follows the APG pattern it names (window splitter, menu button with
  `menuitemradio`/`menuitemcheckbox`). Focus is always visible (`--focus-ring`).
- The resizer is hidden from the tab order while it cannot act. It is never the only way to reach anything.
- The resizer hairline is `--color-border-strong` over `--color-surface-raised` and `--color-surface-2`. The plan
  checks `test/contrast.test.mjs` for those pairs at the non-text minimum and adds any that are missing. The check
  mark is `currentColor`, so it inherits the item's tested text contrast.
- New component tokens only, no new design tokens: `--fdy-page-heading-min` and `--fdy-app-topbar-h`.

## 8. Tests

All behaviour tests run in real Chrome with CDP input (pointer drag, keys, hover), in both themes where colour is
read.

- **Shell.**
  - No `<h1>` without a title.
  - `topbar:false` renders no header.
  - A `[data-fdy-app-toggle]` button opens and closes the nav and gets `aria-expanded`, with focus restored to it, on
    the raw path, Vue and React. Blazor is covered in bUnit plus `browser/blazor-server.mjs`.
  - The banner sits before `<main>` and stays under the topbar while the page scrolls, and at the top when there is
    no topbar.
  - With `mainFlush`, `<main>` has zero padding, the page does not scroll, and an inner scroller does.
  - Resizer: drag, arrows, Home/End, double-click reset, the clamp, the hidden states, `aria-value*`, the event or
    v-model value, and no transition lag during a drag.
- **Page header.** At a pane width of 800px, a two-sentence description keeps the actions on the same line. A
  labelled field and a button in `__actions` share a bottom edge. A narrow screen wraps without overflow.
- **Menu.**
  - The note's measured failures, all-radio menu `escCloses`, `arrowOpensOnFirst` and `endReachesLast`, become
    passing tests on the raw path.
  - Checkbox stays open, radio moves the check, a cancelled select changes nothing, and items added after init are
    reachable.
  - `FdyMenu` on Vue and React has the same cases, and `docs.test.mjs` checks prop parity. Blazor `FdyMenu` gets
    bUnit tests plus a Blazor Server browser case.

## 9. Docs

- **`COMPONENTS.md`:**
  - shell (title, topbar, toggle attribute, banner, flush, resizer);
  - page header (threshold token, alignment);
  - menu (roles, events, API, `FdyMenu` props table).
- **`USAGE.md`:** when to use a breadcrumb instead of a title in the topbar, and when the sidebar should be
  resizable (long lists in the nav).
- **`docs/index.html`:** a resizable shell demo, an all-radio menu demo and a page header with a labelled field. The
  `doc-desc` texts are Indonesian, with EN entries.
- **`CHANGELOG.md` `[Unreleased]`** in Indonesian, with an "Untuk app" list: replace a hand-written shell, page header
  or `useMenu` with the kit's.
- **`docs/agent-onboarding.md`:** the recent-additions table.

## 10. Scrim knobs (owner request 2026-12-08)

The modal and drawer scrims are fixed today: `rgba(10,12,25,.5)` with a `2px` blur, written as literals in
`.fdy-modal::backdrop` (`src/components/modal.css:8`) and `.fdy-drawer::backdrop` (`src/components/drawer.css:11`).
An app that wants a lighter scrim has to override the pseudo-element itself. Both rules now read two component
tokens, each with today's literal as its fallback:

```css
background:var(--fdy-modal-scrim, rgba(10,12,25,.5));
-webkit-backdrop-filter:blur(var(--fdy-modal-scrim-blur, 2px));
backdrop-filter:blur(var(--fdy-modal-scrim-blur, 2px));
```

- **Fallback line.** The existing literal declarations stay, first, and the `var()` line follows them. An engine
  that drops the `var()` line keeps today's look.
- **Default unchanged.** With neither token set, the computed scrim is exactly today's in both rules. An engine
  where `::backdrop` does not inherit custom properties resolves the fallback, so nothing breaks there either.
- **Setting it.** An app sets the tokens on `:root`, or on one dialog element, for example
  `--fdy-modal-scrim: rgba(0,0,0,.2); --fdy-modal-scrim-blur: 8px;`.
- **One pair for both.** The drawer is a modal `<dialog>` too, opened with `showModal()`, so its scrim is the
  modal scrim; one pair keeps the two overlays in agreement and an app cannot lighten one and forget the other.
- **Tokens.** `--fdy-modal-scrim` and `--fdy-modal-scrim-blur` are component tokens (Tier 3), read with a fallback
  and never defined by the kit, so there is no new design token. `tokens/tokens.json` and
  `test/token-snapshot.test.mjs` do not change. The `$comment` on `color.scrim` stays accurate as it is: the
  `::backdrop` rules still state the literal, now as the fallback.
- **Docs.** `COMPONENTS.md` (the Modal and Drawer sections), `USAGE.md` (one paragraph: lighten the scrim only while
  the dialog's own surface keeps its text readable, since the dialog sits on its own raised surface and the scrim
  only sets how much of the page shows through), and one `CHANGELOG.md` line.
- **Tests.** A browser spec reads `getComputedStyle(dialog, '::backdrop')` on an open modal and an open drawer in
  real Chrome: the default equals today's values, and an override on `:root` and on the element applies.
