# Freeday 4.2.0: menu header, labelled groups, disabled triggers, pane resizer

Status: design agreed with the owner 2026-12-08. Source: consumer note `#149`, raised after both consuming apps moved
to `FdyMenu` in 4.1.0. Every change adds API, so the release is a minor.

## 1. Why

Two apps replaced their own menu composable with `FdyMenu` and three menus moved cleanly. Two gaps kept the rest
back:

- An account menu needs an identity block (name, email, a role badge) above its items, and a scope picker needs a
  small label over its radio list. `FdyMenu` renders only items and separators.
- A company picker disables its trigger while there is nothing to pick. No wrapper can disable its trigger.

## 2. Scope

| # | Change | Stacks |
|---|---|---|
| 1 | `.fdy-menu__header`: a free-content block at the top of a menu, outside the focus order | raw, Vue, React, Blazor |
| 2 | `.fdy-menu__label` over a `role="group"`, and a typed group row in `items` | raw, Vue, React, Blazor |
| 3 | `triggerDisabled` / `TriggerDisabled` on `FdyMenu` | Vue, React, Blazor |
| 4 | `triggerDisabled` / `TriggerDisabled` on `FdyPopover` (owner: keep the two wrappers alike) | Vue, React, Blazor |
| 5 | Resizer look knobs and an accent variant, shared by the shell handle and the new pane resizer (`#150` item 1, §9) | raw CSS |
| 6 | `.fdy-resizer` + `freeday-resizer.js`, a resizer for any pane edge, and a typed `FdyResizer` (`#150` item 2, §9) | raw, Vue, React, Blazor |

Out of scope: a header in `FdyPopover` (it already takes free content), a panel wrapper around `<ul role="menu">`
(owner chose the header inside the menu), changes to `src/freeday-menu.js` or `src/freeday-popover.js` beyond what a
test proves necessary.

## 3. Raw markup and CSS

```html
<div class="fdy-menu-wrap" data-fdy-menu>
  <button class="fdy-btn fdy-btn--ghost" id="acct-t" type="button" aria-haspopup="menu" aria-expanded="false">Account</button>
  <ul class="fdy-menu" role="menu" aria-labelledby="acct-t" aria-describedby="acct-h" hidden>
    <li role="none" class="fdy-menu__header" id="acct-h">…name, email, badge…</li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none">
      <span class="fdy-menu__label" id="scope-l">Customer scope</span>
      <ul role="group" aria-labelledby="scope-l">
        <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="true">All customers</button></li>
        …
      </ul>
    </li>
    <li role="none"><button class="fdy-menu__item" type="button" role="menuitem">Sign out</button></li>
  </ul>
</div>
```

- **Header.** `<li role="none" class="fdy-menu__header">`, the first child of the menu. It holds any content, is not
  an item, so the arrows skip it and a click on it neither selects nor closes. The menu's `aria-describedby` points at
  it, so a screen reader reads the identity once when the menu opens. Interactive content inside the header is not
  supported (a menu's only focus stops are its items); the docs say so.
- **Label.** `<span class="fdy-menu__label">` before a `<ul role="group">` inside the same `<li role="none">`, and the
  group names itself with `aria-labelledby`. The radios of that group form one set, which the enhancer already does.
- **CSS** (`src/components/menu.css`, tokens only):

```css
.fdy-menu__header{display:block;padding:var(--space-2) var(--space-3);font-size:var(--text-sm);color:var(--color-text);white-space:normal;}
.fdy-menu__label{display:block;padding:var(--space-2) var(--space-3) var(--space-1);font-size:var(--text-xs);font-weight:var(--weight-semibold);color:var(--color-text-muted);}
```

  The label's ink pair is `--color-text-muted` over `--color-surface-raised`; the plan confirms it is in
  `test/contrast.test.mjs` (the muted-text loop) and adds it if not.
- **Enhancer.** No change expected: neither element matches `ITEM`. Tests prove the arrows skip both, a click on
  either does nothing, and `menuItems` still counts only items.

## 4. `FdyMenu`

### 4.1 Header slot

| Vue | React | Blazor |
|---|---|---|
| slot `header` | `header?: ReactNode` | `HeaderContent` (`RenderFragment?`) |

- Rendered as `<li role="none" class="fdy-menu__header" :id>` first in the menu, with `aria-describedby` on the
  `<ul role="menu">` pointing at it, only when the slot has content. Vue reuses the "slot renders something" helper
  that `FdyAppShell.vue` already has (`vnodeShows` / `slotShows`), moved to a shared module so both components import
  it. React treats `null`, `undefined`, `false`, `''` and an empty array as no header, as `FdyAppShell` does.
- A separator after the header is the app's choice: it is the first row of `items`.

### 4.2 Group rows

```ts
export interface FdyMenuGroup { group: string; items: FdyMenuEntry[] }
export type FdyMenuRow = FdyMenuItem | FdyMenuGroup;   // `items` is FdyMenuRow[]
```

`FdyMenuItem` keeps its 4.1 meaning. Widening it to include groups would break an app that reads `item.key` after
ruling out separators, which the CHANGELOG type policy (2.1.0) counts as breaking; a new `FdyMenuRow` adds the group
without that.

- Blazor: `FdyMenuItemKind.Group`, an `Items` property (`IReadOnlyList<FdyMenuItem>`), and a factory
  `FdyMenuItem.Group(string label, params FdyMenuItem[] items)`. `Label` holds the group's text.
- Rendered as `<li role="none"><span class="fdy-menu__label" :id>{group}</span><ul role="group" aria-labelledby>…</ul></li>`,
  each entry inside exactly as a top-level entry (role, `aria-checked`, danger, disabled, the item slot).
- Rules, checked when `items` is read, each failure an `Error` (Vue, React) or `ArgumentException` (Blazor) that names
  the group:
  - a group holds only entries: no separator, no nested group;
  - a group's `group` text is not empty;
  - keys are unique across the whole menu, groups included (the 4.1 duplicate-key rule extends into groups).
- The radios of a group form one set; ungrouped radios form another. `select` still reports only the key, and the app
  still owns `checked`.

### 4.3 `triggerDisabled`

| Vue / React | Blazor | Type | Default |
|---|---|---|---|
| `triggerDisabled` | `TriggerDisabled` | boolean | `false` |

- Becomes the trigger button's native `disabled`, so it cannot be clicked, focused by Tab or opened by keys.
- If it turns true while the menu is open, the wrapper closes the menu with `FreedayMenu.close` and reports `false`
  (`update:open` / `onOpenChange` / `OpenChanged`). Without this the menu would stay open behind a trigger that no
  longer works. A disabled button refuses `focus()`, so focus leaves the menu for the body; the tests assert only that
  it has left the menu.
- `COMPONENTS.md` adds one sentence: in Vue, attributes not declared as props fall through to the root
  `.fdy-menu-wrap`, so style the trigger with `triggerClass`, or `:deep()` from a scoped style.

## 5. `FdyPopover`

The same `triggerDisabled` / `TriggerDisabled`, with the same two rules (native `disabled`; turning true while open
closes through `FreedayPopover.close` and reports `false`), and the same `$attrs` sentence.

## 6. Accessibility

- The header is described, not focused: `aria-describedby` on the menu. The label names its group through
  `aria-labelledby`. Neither adds a focus stop or a fake item.
- A disabled trigger is a native disabled button: announced as unavailable, skipped by Tab.
- The label ink is AA text contrast in both themes and under every palette and neutral (contrast gate).
- No new design tokens. No new component tokens.

## 7. Tests

Real Chrome with CDP input, both themes where colour is read.

- **Raw** (`browser/menu-roles.mjs` or a new spec): a menu with a header and a labelled group. ArrowDown from the
  trigger lands on the first item, End on the last, the arrows never stop on the header or label; a click on the
  header or label keeps the menu open and dispatches nothing; the group's accessible name is the label text
  (`axName`); the menu's description is the header text; the radios of the group and the ungrouped radios are
  separate sets; computed label colour equals `--color-text-muted`.
- **Vue and React** (`browser/menu-wrappers.mjs`): header renders and describes the menu; an empty header slot renders
  nothing; a group row renders label plus group with the right roles; keys across groups must be unique (throws);
  a separator or nested group inside a group throws; `triggerDisabled` blocks click and keys; turning it on while
  open closes the menu and reports `false`. The same `triggerDisabled` cases for `FdyPopover`.
- **Blazor**: bUnit for the markup, the rules and the parameters; one `browser/blazor-server.mjs` case for
  `TriggerDisabled` closing an open menu.
- `test/docs.test.mjs` keeps prop parity across stacks and COMPONENTS.

## 8. Docs

- `COMPONENTS.md`: Menu section (header, label, group markup), `FdyMenu` props and items tables, `FdyPopover` props
  table, the `$attrs` sentence on both.
- `docs/index.html`: an account menu demo with a header, and a scope picker with a labelled group. Indonesian
  `doc-desc`, EN entries.
- `CHANGELOG.md` `[Unreleased]` in Indonesian with an "Untuk app" list: drop a hand-written account menu, put the
  scope label back as a group, drop a disabled-button fallback beside `FdyMenu`.
- `NEXT-UP.md`: remove "typed `FdyMenu` cannot make several radio sets" from the 4.1 leftovers row.
- `docs/agent-onboarding.md`: the recent-additions table.

## 9. Resizer look and a pane resizer (`#150`)

Added 2026-12-08, owner decisions: a new primitive with typed wrappers while the shell keeps its own handle code
(refactoring the shell onto the primitive goes to `NEXT-UP.md`), and knobs plus an accent variant.

A chat screen has two drag edges side by side: the shell's sidebar handle and the left edge of a panel on the
right. The app restyled the shell handle through `.fdy-app__resizer::after`, an internal detail, and wrote its own
panel resizer, which looks different and behaves differently (Home resets, End and double-click do nothing).

### 9.1 Look knobs, shared

Three custom properties, read by `.fdy-app__resizer` and `.fdy-resizer` alike, so one setting restyles both:

| Knob | Default | Paints |
|---|---|---|
| `--fdy-resizer-color` | `var(--color-control-border)` | the line (`::after`) |
| `--fdy-resizer-w` | `var(--bw)` | the line's thickness |
| `--fdy-resizer-band` | `transparent` | a band behind the line, the 8px hit area (`::before`) |

- Both are painted on `:hover`, `:focus-visible` and while dragging (`.fdy-app--resizing` for the shell,
  `.fdy-resizer--resizing` for the pane handle), as the shell does today.
- With no knob set, the shell handle renders exactly as in 4.1.0 (a test reads the computed line colour, width and
  offset, and a transparent band).
- `.fdy-resizer--accent` sets `--fdy-resizer-color: var(--color-primary-strong)` and
  `--fdy-resizer-band: var(--color-primary-soft)`. A band of `--color-primary-soft` alone almost vanishes on a white
  surface (about 1.08:1, measured in the note), so the accent keeps a 1px `--color-primary-strong` line in the middle.
  `--color-primary` over the band measures under 3:1 in three light palettes (lime 2.98, amber 3.07, green 3.15);
  `--color-primary-strong` measures 4.79 or more in every palette, neutral and theme. The class only
  sets inherited custom properties, so it works on a handle or on any ancestor: `.fdy-app` for the shell handle, the
  root element for every handle on the page.
- The line is a state indicator (WCAG 1.4.11, 3:1). The plan gates `--color-primary-strong` against the band
  composited on `--color-surface-raised`, in both themes and under every palette and neutral.

### 9.2 Raw markup and enhancer

```html
<div class="chat-split">                    <!-- display:flex; the panel reads var(--art-w, 420px) -->
  <section class="chat">…</section>
  <div class="fdy-resizer" data-fdy-resizer aria-controls="art"
       data-fdy-resizer-edge="left" data-fdy-resizer-var="--art-w"
       data-fdy-resizer-min="320" data-fdy-resizer-max="720"></div>
  <aside id="art" class="art" style="width:var(--art-w, 420px)">…</aside>
</div>
```

- **Where it sits.** A zero-size flex or grid item next to the pane it resizes, with an 8px hit area drawn by
  `::before`, like the shell handle. `data-fdy-resizer-edge` says which edge of the pane it sits on: `left` and `right`
  make a vertical splitter (`col-resize`), `top` and `bottom` a horizontal one (`row-resize`); the CSS keys the
  orientation off this attribute, so it is right before the enhancer runs.
- **What it writes.** The property named in `data-fdy-resizer-var` (it must start with `--`), on the handle's
  **parent** element, in px. The parent is the element both the container's grid template and the pane (by
  inheritance) can read. The pane's CSS supplies the default size as the property's fallback.
- **What it measures.** The current size is the pane's border box (`aria-controls`), width for `left`/`right`, height
  for `top`/`bottom`, rounded.
- **Bounds.** `data-fdy-resizer-min` and `data-fdy-resizer-max` in px, default 192 and 480 (the shell's), read on every
  use so the app can change them without re-init.
- **Input, the shell's rules.** A pointer drag writes the property on every move. The arrow keys of the splitter's axis
  move the handle 16px in the arrow's direction, so the pane grows when the handle moves away from it: for `left`,
  ArrowLeft grows the pane and ArrowRight shrinks it; for `bottom`, ArrowDown grows it. Home goes to the minimum,
  End to the maximum, a double-click removes the property (back to the stylesheet's default). Enter is left alone.
- **Event.** A bubbling `fdy-resize` on the handle, `detail { size }`, when the size settles: each key that changed
  it, the end of a drag that changed it, and `null` after a reset that removed a property. Never per pointer move.
- **ARIA**, set at init: `role="separator"`, `tabindex="0"`, `aria-orientation` (`vertical` for left/right,
  `horizontal` for top/bottom), `aria-valuemin`, `aria-valuemax`, `aria-valuenow` (the size). A handle without
  `aria-label` or `aria-labelledby` gets `Resize panel` from `TEXT`; `data-fdy-text-resize` on the handle changes it.
- **Errors.** `init` throws a `TypeError` naming the handle's attribute when `aria-controls` names no element, the edge
  is not one of the four, or the property name does not start with `--`. A misconfigured handle is a markup bug, and a
  handle that silently does nothing is the failure the note describes. The page-wide scan (`initAll`, the auto-init,
  `useFreeday`, `FreedayBlazor.initAll`) reports each handle's error through `reportError` and goes on with the next
  handle, as `FreedaySortable` does: those helpers run every enhancer in one loop, so a throw there would leave every
  enhancer after it unhydrated. `window.FreedayResizer` is defined before the auto-init runs.
- **API.** `window.FreedayResizer`: `init(root)` for late-mounted markup (every `[data-fdy-resizer]` inside, once each,
  marked `data-fdy-resizer-ready`; throws on the first misconfigured handle), `initAll(root)` (the same scan,
  reporting instead of throwing), and `setSize(handle, px)` with the same rules as `FreedayAppShell.setWidth`
  (a finite number is clamped and written, `null` removes the property, anything else throws `TypeError`; no event).
- **Out of scope:** a collapse button on the handle, Shift for bigger steps, persisting the size (the app stores what
  `fdy-resize` reports), RTL, and hiding the handle with its pane (the handle is the app's markup, so the app hides
  both).

### 9.3 `FdyResizer`

Renders the handle only; the app places it between its panes.

| Vue / React | Blazor | Type | Default |
|---|---|---|---|
| `controls` | `Controls` | string, the pane's id (required) | |
| `edge` | `Edge` | `'left' \| 'right' \| 'top' \| 'bottom'` (Blazor `FdyResizerEdge`) (required) | |
| `property` | `Property` | string starting with `--` (required) | |
| `min` · `max` | `Min` · `Max` | number (`int`) | 192 · 480 |
| `size` | `Size` | number, `undefined` (Blazor `int?` null) is the stylesheet's default | `undefined` |
| `onSizeChange` (React) | `SizeChanged` | `(size: number \| undefined) => void` | |
| `label` | `Label` | string | `Resize panel` |
| `accent` | `Accent` | boolean, adds `fdy-resizer--accent` | `false` |

- Vue binds `v-model:size`, Blazor `@bind-Size`. The same settle rules as the raw event: a key, the end of a drag,
  `undefined` after a double-click reset.
- A `size` outside the bounds is clamped when the wrapper applies it, and the clamped value is reported, as
  `FdyAppShell` does with `sidebarWidth`.
- A missing `controls`, `edge` or `property`, or a `property` without `--`, throws `Error` (Vue, React) or
  `ArgumentException` (Blazor) naming the prop.
- Vue and React drive the handle through a new `adapters/core/resizer.js` (pure helpers plus a `bindPaneResizer`
  binding), the same split as `adapters/core/app-shell.js`; Blazor binds the raw enhancer through
  `adapters/blazor/freeday-blazor.js`, as it does for the menu and popover.
- `FdyAppShell` gets no new prop: the app adds `fdy-resizer--accent` on the shell's root or any ancestor.

### 9.4 Tests

Real Chrome, CDP input.

- **Raw** (`browser/resizer.mjs`): each edge, a real drag grows and shrinks the pane in the right direction and writes
  the property on the parent; the axis arrows, Home, End and a double-click, each reporting once (and not at all when
  nothing changed); the bounds hold and a changed `data-fdy-resizer-max` applies without re-init; the ARIA values
  follow; each `init` error; `setSize`.
- **Look** (same file, both themes): default computed line colour equals `--color-control-border` and the band is
  transparent; `.fdy-resizer--accent` on an ancestor gives line `--color-primary-strong` and band `--color-primary-soft` to
  both the pane handle and the shell handle; a knob on the root element restyles both; the shell handle with no knob
  matches 4.1.0.
- **Vue and React** (`browser/resizer-wrappers.mjs`): `size` round trip, clamp on apply reports the clamped value, a
  reset reports `undefined`, each prop error.
- **Blazor**: bUnit for the markup, the parameters and the errors; one `browser/blazor-server.mjs` case where a drag
  updates `@bind-Size`.
- `test/docs.test.mjs` keeps prop parity across stacks and `COMPONENTS.md`, and the enhancer registry.

### 9.5 Docs

- `COMPONENTS.md`: a Resizer section (markup, attributes, keys, event, knobs, accent, `FdyResizer` props table), and
  the knobs and accent sentence in the shell's "Resizable sidebar" paragraph.
- `docs/index.html`: a pane resizer demo next to the shell one, default and accent. Indonesian `doc-desc`, EN entries.
- `CHANGELOG.md` "Untuk app": drop the `.fdy-app__resizer::after` override for a knob or the accent class, and
  replace a hand-written pane resizer with `.fdy-resizer` or `FdyResizer`.
- `NEXT-UP.md`: a row for moving the shell handle onto the primitive, with its trigger (a third behaviour change that
  would have to land twice), and the WCAG 2.5.8 row now covers both handles.
- `docs/agent-onboarding.md` and `USAGE.md` §7 (which primitive for a resizable pane).

## 10. Chart plot height and count ticks (`#151`)

Added 2026-12-08: the owner folded the note into 4.2.0. A full-width line chart on a wide content column grows taller
than the viewport, and a series of whole counts (0 or 1 documents a day) gets ticks at 0.25, 0.5 and 0.75.

### 10.1 Plot knobs

`src/components/chart.css`, on `.fdy-chart-xy__plot`:

```css
.fdy-chart-xy__plot{width:100%;aspect-ratio:var(--fdy-chart-plot-ratio, 16 / 9);max-height:var(--fdy-chart-plot-max-h, none);min-height:8rem;font-size:var(--fdy-chart-tick-size);}
```

- Read through `var()` fallbacks, so the knobs can be set on the chart or on any ancestor (a page, the root element).
  With neither set, the plot renders exactly as in 4.1.0.
- `max-height` caps the height while the width stays 100%; the renderer already measures the box it gets (the
  `ResizeObserver` and a viewBox equal to the plot), so ticks and labels stay 1:1. `min-height: 8rem` still wins over
  a smaller cap.
- COMPONENTS §Charts lists both knobs beside `--fdy-chart-tick-size`, with `--fdy-chart-plot-max-h: 20rem` as the
  example for a full-width trend, and the "Sizing" bullet points at the knobs instead of a selector override.

### 10.2 `format="count"`

`data-fdy-format="count"` (Vue and React `format: 'count'`, Blazor `Format="count"`) is for whole units:

- **Labels.** Ticks, the tooltip and every other value the renderer writes use `Math.round(v).toLocaleString()`.
- **Axis.** The y range is whole and its step is a whole number:
  1. `base` = `Math.floor(min(0, dataMin))`; `range` = `Math.ceil(dataMax) - base`, at least 1.
  2. `step` = the smallest value in 1, 2, 2.5, 5 × 10^n that is a whole number and at least `range / 4`
     (the usual 4 tick intervals).
  3. `ticks` = `Math.ceil(range / step)`; `top` = `base + step * ticks`. Only `ticks + 1` lines are drawn.
  - Examples: max 1 gives `0, 1`; max 2 gives `0, 1, 2`; max 3 gives `0, 1, 2, 3`; max 5 gives `0, 2, 4, 6`; max 10
    gives `0, 5, 10`; max 100 gives `0, 25, 50, 75, 100`.
- The other formats keep today's axis (`niceCeil` and 4 intervals) byte for byte.
- Types: the format union widens to `'number' | 'percent' | 'currency' | 'count'`. It is an input, so under the
  CHANGELOG type policy (2.1.0) the widening is additive. Blazor's `Format` is a string: its doc comment and
  COMPONENTS list `count`.

### 10.3 Tests and docs

- Browser (`browser/chart-scale.mjs` or a new `browser/chart-count.mjs`): the tick text for the examples above; a
  count chart's tooltip shows whole numbers; `--fdy-chart-plot-max-h: 20rem` on an ancestor caps a 2000px-wide plot
  at 320px while its width stays full, and the ticks stay the declared size; with no knob the plot height equals
  width × 9/16 as before; `--fdy-chart-plot-ratio` changes the ratio.
- One wrapper test per stack (Vue, React) that `format="count"` reaches `data-fdy-format`; bUnit for Blazor.
- `COMPONENTS.md` (§Charts bullets and the `FdyChart` `format` row), `CHANGELOG.md` `[Unreleased]` with an "Untuk app"
  line (drop the `.fdy-chart-xy__plot { max-height }` override for the knob; set `format="count"` on count series),
  `docs/index.html` one count chart in the chart section.

## 11. A flush list for a pane, and grouped rows (`#152`)

Added 2026-12-08, folded into 4.2.0 with the other notes of the day. A mail-style master-detail screen puts a
`.fdy-list` in a column that already has its own edge and scroll. The list's border, radius and surface draw a box
inside the box, and without `.fdy-list` the row dividers disappear. The inbox also groups attachment rows under an
email header, which the divider selectors do not reach.

### 11.1 `.fdy-list--flush`

```css
.fdy-list--flush{background:none;border:0;border-radius:0;overflow:visible;}
```

- The row dividers, hover, focus ring, current-row paint and disabled state are unchanged: they live on the rows.
- `overflow: visible` because the clip only existed for the rounded corners, and a clipping ancestor would make a
  sticky group header stick to the list instead of the scrolling column.
- Denser rows need no modifier: `data-density="compact"` on the list (or any ancestor) already tightens a row's
  padding to 12px × 16px, which is what the note's app wrote by hand. COMPONENTS says so.

### 11.2 Grouped rows

```html
<ul class="fdy-list fdy-list--flush">
  <li class="fdy-list__group">
    <div class="fdy-list__grouphead" id="g-1">Invoice batch, 3 attachments</div>
    <ul class="fdy-list-reset" aria-labelledby="g-1">
      <li><button type="button" class="fdy-list__row fdy-list__row--button">…</button></li>
      <li><button type="button" class="fdy-list__row fdy-list__row--button">…</button></li>
    </ul>
  </li>
  …
</ul>
```

```css
.fdy-list__grouphead{padding:var(--space-2) var(--space-5);font-size:var(--text-sm);font-weight:var(--weight-semibold);color:var(--color-text-muted);}
.fdy-list > * + .fdy-list__group{border-top:var(--bw) solid var(--color-border-muted);}
.fdy-list__group > :is(ul,ol) > * + * > .fdy-list__row{border-top:var(--bw) solid var(--color-border-muted);}
```

- A group is a list item holding a header and a nested list named by it (`aria-labelledby`), so a screen reader
  announces "list, Invoice batch, 2 items". The header is text, not a control.
- Dividers: above a group that follows another top-level item, and between rows inside a group. A plain row
  after a group already gets its line from the existing `.fdy-list > * + * > .fdy-list__row` rule, so the group
  rule does not draw one too (that would double the line).
  No divider between the header and its first row, so the header reads as the group's own label.
- The header ink is `--color-text-muted` on the list surface (`--color-surface`, or the pane behind a flush list):
  that pairing is already in the contrast gate; the plan confirms it for the surfaces a pane uses.
- Works in both the bordered and the flush list.

### 11.3 Tests and docs

- Browser (`browser/list-flush.mjs`, real Chrome, both themes): a flush list computes no border, radius 0, a
  transparent background and `overflow: visible`, while the row dividers still compute `--color-border-muted`; a
  bordered list is unchanged; in a grouped list, every row after the first in a group and every group after the
  first top-level item has a top border, and the first row of a group does not; the nested list's accessible name is
  the header text; the current-row paint and a real-mouse hover still work on a row inside a group;
  `data-density="compact"` on a flush list gives 12px × 16px row padding.
- `COMPONENTS.md` §List: the flush modifier, the group markup, and the density sentence. `docs/index.html`: a flush
  grouped list inside a bordered pane. `CHANGELOG.md` `[Unreleased]` with an "Untuk app" line (drop the wrapper
  workaround and `.mailrow` dividers/padding for `.fdy-list--flush`, groups, and `data-density="compact"`).

## 12. Number field buttons follow a value set by code (`#153`)

Owner decision 2026-12-08: in 4.2.0. A consumer binds `[data-fdy-number]` inputs from framework state (`:value` in
Vue) and refills that state from the server. The step buttons kept their old state: from 0 to 3 the minus button
stayed disabled until the user typed, and from 3 to 0 it stayed enabled.

### 12.1 Cause

`sync()` runs on `input` and `change`, and on attribute changes to `disabled`, `readonly`, `min`, `max`, `step`. Vue,
React and Blazor all write the input's `value` **property** and fire no event, so nothing reaches `sync()`.

### 12.2 Change, `src/freeday-number.js` only

- The enhancer wraps the input's `value` and `valueAsNumber` setters on the element itself: each wrapper calls the
  setter that was in effect before it, then `sync()`. "In effect before" means the element's own property descriptor
  when one exists, else `HTMLInputElement.prototype`'s. React installs its own value tracker as an own property on the
  node at commit, before any enhancer runs; chaining to it keeps React's `onChange` deduplication intact. Overwriting
  it with the prototype setter would silently break that, so the test below guards it.
- Getters pass through unchanged. A code-set value still fires no `input` or `change` event, matching the platform.
- `value` joins the MutationObserver's `attributeFilter`, so `setAttribute('value')` and a `defaultValue` write on a
  field the user has not edited also resync.
- No public `sync()` and no typed number wrapper: the setter covers every stack, so neither is needed for this note.

Known limit, written in the source comment and in `COMPONENTS.md`: if the enhancer claims a server-rendered input
before React hydrates it, React finds an own `value` property and skips its tracker, so `onChange` fires on every
`input` event even when the value is unchanged. Enhancers are initialised after mount in every documented path, so
this needs an app that runs `initAll()` before `hydrateRoot`.

Out of scope: `form.reset()` (changes the value with no setter call and no attribute change). It goes to NEXT-UP with
its trigger.

### 12.3 Tests and docs

- Browser, raw (`browser/number.mjs`): at min with minus disabled, `input.value = '3'` from script enables minus;
  `input.value = '0'` disables it again; `input.valueAsNumber = <max>` disables plus; `setAttribute('value', …)` on an
  untouched field resyncs; a code set fires no `input`/`change`; the getter returns the new value.
- Browser, Vue and React (`browser/number-wrappers.mjs`, entries under `browser/entries/`): a raw
  `[data-fdy-number]` group bound to component state (`:value` / controlled `value` + `onChange`), hydrated through
  the kit's documented path; changing the state from code (a button outside the group) flips the minus button both
  ways. React also proves the tracker survives: after the code set, dispatching an `input` event with the value
  unchanged does **not** call `onChange`, and a real keystroke does once. Mutation: chain to the prototype setter
  instead of the own descriptor and see the React tracker assertion fail.
- Blazor: one case in the Blazor Server harness (`test/blazor-server`, `browser/blazor-server.mjs`) where a button
  sets the bound value and the minus button follows, if the harness can host it; otherwise the implementer reports why
  and the raw property test stands for it (Blazor's renderer writes `element.value`).
- `COMPONENTS.md` §Number field: one bullet that a value set by code (framework binding, script) updates the buttons,
  plus the hydration limit. `CHANGELOG.md` `[Unreleased]` with an "Untuk app" line (drop any manual resync or
  workaround comment for `#153`). NEXT-UP row for `form.reset()`.

## 13. A neutral chart colour (`#154`)

Folded into 4.2.0 with `#153`. A status donut has a slice that is neither good nor bad news (deleted documents).
`color` / `colors` accept only coloured names (`primary`, `accent`, `success`, `warning`, `danger`, `info`,
`chart-1`…`chart-8`), so the consumer pinned it to `chart-7`, which still reads as a category.

### 13.1 Change

- `colorVar('neutral')` in `src/freeday-chart.js` returns `var(--color-text-subtle)`. Every other name keeps its
  current mapping. No new token: `--color-text-subtle` is the grey `.fdy-status` already paints its plain dot with, so
  a "neutral" slice and a plain status dot are the same grey, and the token snapshot does not change.
- Contrast: `--color-text-subtle` on `--color-surface` is 4.69:1 light and 4.88:1 dark, above the 3:1 non-text floor
  (WCAG 1.4.11). `test/contrast.test.mjs` gets an assertion that names this use, in both themes and under the three
  neutral ramps (`slate`, `grey`, `stone`), so a later change to the subtle tier cannot drop a chart mark under 3:1
  without failing a test that says why.
- Wrappers pass names through untouched; only their doc comments (Vue `FdyChart.vue`, React `FdyChart.tsx`, Blazor
  `FdyChart.razor.cs`) list `neutral`.

### 13.2 Tests and docs

- Browser (extend `browser/chart-count.mjs` or the nearest chart test): a donut with
  `data-fdy-colors="success,warning,neutral"` paints the third slice with the computed `--color-text-subtle`, in both
  themes; `data-fdy-color="neutral"` on a bar chart does the same.
- `COMPONENTS.md` §Charts: `neutral` in the `colors` row and the colour bullet, with one sentence on when to use it
  (a category that is neither good nor bad news, the same grey as a plain `.fdy-status` dot). `CHANGELOG.md`
  `[Unreleased]` entry with an "Untuk app" line (replace the `chart-7` stand-in with `neutral`).
