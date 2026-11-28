# Freeday: Kanban board (Design Spec)

- **Status:** Draft 2026-11-27, awaiting owner review.
- **Date:** 2026-11-27
- **Owner:** Cahyo D. Kurnianto (Inti Data Utama)
- **Kit version at writing:** 3.28.0.
- **Feature 1 of the owner's four (NEXT-UP §5),** built on the sortable-groups contract
  (`2026-11-27-sortable-groups-design.md`, shipped 3.28.0).
- **Three releases, designed together so none breaks the one before:**
  - **3.29.0, the board** (this spec in full): markup + CSS + `freeday-board.js`, whole-card drag,
    the "Move to…" menu, WIP limits, add card, a Blazor bridge.
  - **3.30.0, `FdyKanban`** typed wrappers in Vue, React and Blazor (§9, contract fixed here).
  - **3.31.0, swimlanes and collapsible columns** (§10, contract fixed here).
- **No consuming app yet** (owner, 2026-11-27). Every choice below that a real app could want
  differently is an attribute, not a fork.

---

## 1. Problem

3.28.0 lets items move between lists, and the docs demo shows a raw kanban built from it. What
an app still writes by hand: the board layout, column headers with counts and limits, cards that
open on click AND drag from anywhere, a keyboard/screen-reader "Move to…" path that says why a
column is closed, and an add-card affordance. Each is easy to get subtly wrong (a click that
fires after a drag, a long-press that fights page scroll, a count a framework re-render erases).

## 2. Owner decisions (2026-11-27)

1. Scope: the full board, including swimlanes and collapsible columns, in three releases.
2. **Whole card drags.** Press-and-move past a threshold drags, a click without travel opens.
   Touch: press-and-hold starts the drag. Keyboard/AT: a grip lifts, a ⋮ menu moves.
3. **WIP limits: the app chooses per column.** `data-limit` warns; `data-limit-strict` refuses.
4. **Add card: both.** An inline quick-add for a title, and "More…" that asks the app for its form.
5. **A collapsed column still takes cards,** at its end.
6. **Moving between swimlanes: the app chooses.** Allowed by default; `data-lane-locked` locks it.

## 3. Markup contract (3.29.0)

Identity lives on the **cell** (`data-column`, and `data-lane` from 3.31). The column's
definition lives on its **header**. Layout wrappers carry nothing, so the same attributes work
when 3.31 arranges cells into lanes.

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

- **Board:** `data-fdy-board` names it; its value is also the sortable group of its cells.
- **Header:** one per column, `data-column` (unique in the board), `data-label` (announced, and
  listed in the menu), optional `data-limit` (integer ≥ 1) and `data-limit-strict`.
- **Cell:** a sortable list in the board's group with `data-fdy-sort-whole` (§4.1), its own unique
  `data-key` (sortable requires one; any string), `data-column` naming its header, and `data-label`,
  the name sortable announces (the column's label; with lanes, e.g. "Dikerjakan, Budi").
- **Card:** a sortable item. `.fdy-board__open` is the card's primary button (its title); the grip
  is the 3.28 handle; `.fdy-board__menu` opens "Move to…". Other content is the app's.
- **Kit-owned regions:** `.fdy-board__count` and `.fdy-board__add` are rendered empty by the app
  and filled by the kit. A framework never puts children in them, so a re-render cannot erase what
  the kit wrote. The menu and its popover live in `<body>`, never inside the app's DOM.
- The add region sits **outside** the `<ul>`: every child of a cell is a card. It carries the
  `data-column` (and from 3.31 `data-lane`) it adds to.
- **Dependencies:** `freeday-sortable.js` and `freeday-popover.js` (both in `freeday.js`). The board
  looks them up when it needs them, not at load: in the bundle, `freeday-board.js` runs first.

## 4. Behaviour

### 4.1 Whole-card drag (a sortable extension, opt-in by `data-fdy-sort-whole`)

`freeday-sortable.js` gains the mode; the board does not reimplement dragging.

- **Mouse/pen:** `pointerdown` anywhere on the card except an interactive descendant other than
  `.fdy-board__open` and the grip (`a[href]`, `input`, `select`, `textarea`, `[contenteditable]`,
  any other `button`). The drag starts once the pointer travels more than a small threshold
  (6 CSS px); below it, nothing has happened and the click goes through.
- **Touch:** press-and-hold (≈ 250 ms, without travelling past the threshold) lifts the card:
  `is-dragging` and a vibration where `navigator.vibrate` exists. Travel before the hold completes
  is a scroll: the press is abandoned and the page scrolls. Once lifted, a **non-passive
  `touchmove`** listener calls `preventDefault()` for the rest of the gesture, which keeps the
  browser from starting a pan (and so from sending `pointercancel`). Cards carry
  `-webkit-touch-callout: none` and `user-select: none`, and `contextmenu` is suppressed during a
  press, so Android's long-press menu and iOS's callout do not appear.
- **The grip** keeps its 3.28 behaviour, including an immediate drag on touch (`touch-action: none`).
- **The click after a drag is swallowed:** one capture-phase `click` listener on the cell drops the
  first click following a drag that travelled, so dropping a card on its own title never opens it.
- Everything after the drag starts is the 3.28 drag: landing marks, refusal, auto-scroll, Escape.

### 4.2 Events

| Event | On | Detail | Notes |
|---|---|---|---|
| `fdy-board-move` | destination cell, bubbles | `{key, from: {column, lane, index}, to: {column, lane, index}, order, fromOrder}` | **Cancelable.** Dispatched by the board from inside its `fdy-sort-change` listener; cancelling it cancels the sort change in the same turn. `lane` is `null` until 3.31. |
| `fdy-board-open` | the card, bubbles | `{key, column, lane}` | A click (or Enter/Space) on `.fdy-board__open`, not following a drag. |
| `fdy-board-add` | the add region, bubbles | `{column, lane, title}` | `title` is the quick-add text, trimmed and non-empty, or **`null`** for "More…" (the app opens its full form). |

The board ignores `fdy-sort-change` from lists that are not its cells. An app may still listen
to `fdy-sort-change`; `fdy-board-move` is the one the docs teach.

### 4.3 Counts and WIP limits

- The board keeps each header's `.fdy-board__count` current: `3`, or `2 / 3` with a limit. It
  observes its whole subtree (cards added or removed, a header re-rendered), so a framework that
  replaces DOM never leaves a stale count.
- A column's count is the total of its cells (one cell per column until 3.31).
- **`data-limit` (soft):** above the limit, the header gets `is-over-limit` (warning colour) and the
  count reads `4 / 3, over the limit` in text, so the state is never colour-only. Cards still enter.
- **`data-limit-strict` (hard):** at the limit, the column refuses arriving cards with the `full`
  string (`{column} is full ({count} of {limit}).`). Enforced by the board's own `fdy-sort-check`
  listener, so it reaches pointer, keyboard lift, `move()` and the menu alike, and works under
  Blazor. It never writes `data-fdy-sort-refuse`, which stays the app's.

### 4.4 "Move to…" menu

- `.fdy-board__menu` gets `aria-haspopup="menu"`, `aria-expanded`, and (unless the app gave one) the
  label `Move {label} to…`.
- Activating it opens **one shared menu** the board keeps in `<body>` (or in the open `<dialog>` that
  contains the trigger: a modal makes everything outside it inert): `.fdy-menu` with one
  `.fdy-menu__item` `role="menuitem"` per column, in header order, positioned by
  `FreedayPopover.place` against the trigger.
- Keyboard follows the kit's menu enhancer (APG menu button): ↓/Enter/Space open on the first
  item, ↑ on the last; ↑/↓/Home/End move; Esc and Tab close; focus returns to the trigger.
- The card's own column is marked current (`aria-current="true"`, text `menuCurrent`), not offered.
- A column that would refuse is listed with **`aria-disabled="true"`** (still focusable, so its
  reason is heard). The reason is shown under the item (`.fdy-board__menu-reason`) and is its
  `aria-describedby`; activating it re-announces the reason.
  The answer comes from the new `FreedaySortable.refusal()` (§5), so the menu and a drag refuse
  for the same reasons. Opening the menu asks `fdy-sort-check` once per column.
- Choosing a column calls `FreedaySortable.move(card, cell, end)`: same event, announcement and
  focus as any other move.

### 4.5 Add card

The kit fills `.fdy-board__add` with:
- a `+ Add card` button (`add`), which swaps to an input (placeholder `addPlaceholder`) with Enter
  to add (emits `fdy-board-add` with the trimmed title; empty does nothing; the input stays open
  for the next card) and Esc to close (focus returns to the button);
- a `More…` button (`addMore`) that emits `fdy-board-add` with `title: null`.

The kit never creates a card: the app adds it to its state, and its render puts it in the cell.

### 4.6 Accessibility

- Columns are regions named by their header; cells are native lists, so a screen reader hears
  "list, 3 items". No `role="grid"`: it would claim arrow-key navigation across the board, which
  collides with lift-and-carry.
- Three named buttons per card (open, grip, ⋮). The grip and lift-and-carry are exactly 3.28's.
- Announcements reuse sortable's live region and its `movedTo` string ("{label} moved to {list},
  position {n} of {total}"), with the cell's `data-label` as `{list}`.

## 5. Sortable additions (in 3.29.0)

- `data-fdy-sort-whole` on a list: §4.1.
- `FreedaySortable.refusal(item, toList): string | null`. The reason `toList` would refuse `item`
  (its refuse attribute, the app's `fdy-sort-check`, the kit's own `refused` string for a list
  that cannot take it at all), or `null` when it would take it. A fresh gesture per call. Never
  moves anything.

## 6. Styles (`src/components/board.css`)

- `.fdy-board`: a horizontal row of columns, `overflow-x: auto`, `scroll-snap-type: x proximity`;
  columns `min(18rem, 85vw)` wide so a phone shows one column and a sliver of the next.
- `.fdy-board__head` (title, count; `is-over-limit` in `--color-warning-*` tokens with the text),
  `.fdy-board__cell` (the drop area, a minimum height, `is-drop-*` from sortable),
  `.fdy-board__card` (surface, border, radius, shadow on `is-dragging`, `touch-callout`/
  `user-select` rules), `.fdy-board__open` (a text button that fills the title line, focus ring),
  `.fdy-board__actions`, `.fdy-board__add`.
- Tokens only, semantic tier, AA contrast in light and dark; no px, no hex. No left accent bar on
  any state.

## 7. Strings (`data-fdy-text-*` on the board)

| Key | Default |
|---|---|
| `count` | {count} |
| `countLimit` | {count} / {limit} |
| `overLimit` | {count} / {limit}, over the limit |
| `full` | {column} is full ({count} of {limit}). |
| `moveTo` | Move {label} to… |
| `menuCurrent` | {column} (current) |
| `add` | Add card |
| `addMore` | More… |
| `addPlaceholder` | Card title |

## 8. Blazor (3.29.0)

`FreedayBlazor.boardOn(board, dotNetRef, methods)`: subscribes `fdy-board-move` (cancelled in the
same turn, then forwarded), `fdy-board-open` and `fdy-board-add`, to the named `[JSInvokable]`
methods, with C# records `FdyBoardMove`, `FdyBoardPlace`, `FdyBoardOpen`, `FdyBoardAdd`. Returns a
token for `off()`. Render cards with `@key`.

## 9. 3.30.0 `FdyKanban` (contract fixed now, built later)

- Props: `columns: { key, label, limit?, strict? }[]`, `cards: T[]`, `cardKey: (c) => string`,
  `columnOf: (c) => string`, `laneOf?: (c) => string` (3.31), `lanes?` (3.31),
  `label: (c) => string`; a `card` slot / render prop for the card body.
- Events: `move` (`FdyBoardMove`; the wrapper cancels the DOM event and the app updates `cards`),
  `open`, `add`.
- It renders the §3 markup and keeps the kit-owned regions empty. It holds no card state of its
  own: the app's `cards` is the only truth.

## 10. 3.31.0 swimlanes and collapsible columns (contract fixed now)

- **Lanes:** `.fdy-board--lanes` arranges a header row and `.fdy-board__lane` rows
  (`data-lane`, `data-label`), each holding one cell per column. Cells gain `data-lane`; events
  fill `lane`. Counts and limits stay per column, across lanes.
- `data-lane-locked` on the board refuses moves that change lane (`laneLocked` string), through the
  board's `fdy-sort-check` listener. Lift-and-carry gains ↑/↓ past a cell's end to the lane
  above/below when unlocked.
- **Collapse:** a toggle in the header (`aria-expanded`), `is-collapsed` on the column's cells and
  header; a collapsed column is a narrow strip with its label and count, still a drop target, where
  a card lands at the end. `fdy-board-collapse {column, collapsed}` (cancelable) lets an app persist
  or control it.

## 11. Tests (3.29.0)

`browser/board.mjs` on a plain-HTML fixture (each case shown red first):
1. A whole-card mouse drag moves the card; `fdy-board-move` carries `from`/`to` columns, indexes,
   `lane: null`; cancelling it leaves the DOM as it was.
2. A click without travel emits `fdy-board-open`; a drag that ends on the title does not.
3. A press on a link, checkbox or input inside the card does not start a drag.
4. Menu, by keyboard: opens on ⋮, lists columns with the current one marked, a strict-full column
   is `aria-disabled` with its reason, choosing a column moves the card and focus follows it.
5. Soft limit: over the limit the header has `is-over-limit` and the text says so. Strict limit:
   refused by drag, keyboard lift, `move()` and the menu, with the `full` reason.
6. Counts stay right after the app replaces cells and headers (a framework-style re-render).
7. Quick-add: Enter emits the title and keeps the input open, empty Enter emits nothing, Esc closes
   and returns focus; "More…" emits `title: null`.
8. `FreedaySortable.refusal()` answers for attribute, check, and unreachable lists, moving nothing.
9. Vue: a consumer that cancels `fdy-board-move` and moves state; focus follows the card.
10. Blazor: `boardOn` with a stub reference cancels the move and forwards all three events.

Touch is tested in Chrome through CDP touch input (`Input.dispatchTouchEvent` with touch emulation,
which runs the engine's real touch-action and scrolling): press-and-hold then drag moves a card;
a quick swipe scrolls the board and moves nothing. Playwright's WebKit has no real touch-drag
input (its synthetic touch events produce neither pointer events nor scrolling), so
`webkit/board.spec.mjs` (iPhone 7) covers a mouse whole-card drag and a tap that opens a card, and
the release checklist adds a manual press-and-hold drag on a real iPhone.

The docs demo in `#sec-sortable` moves to a new `#sec-board` section built on these classes.

## 12. Out of scope

- Virtualisation: a column of hundreds of cards is not a 3.29 target; the docs say so.
- Drag between two boards; card selection and multi-card drag; undo.
- A card component with fixed anatomy (avatar, tags, due date): the card body is the app's.
