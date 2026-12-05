# Freeday: Board swimlanes and collapsible columns (Design Spec)

- **Status:** Approved 2026-12-01.
- **Kit version at writing:** 3.30.0. Target release: **3.34.0** (minor, additive). Was 3.31.0, 3.32.0 and 3.33.0; each number went to an improvement-note release.
- **Builds on:** `2026-11-27-kanban-board-design.md` §10 (contract outline), `2026-12-01-fdykanban-design.md`.
- **Scope:** board + sortable enhancers, board CSS, `applyBoardMove` / `FdyBoard.ApplyMove`, `FdyKanban` in Vue,
  React, Blazor, types, docs.

## 1. Owner decisions (2026-12-01)
1. Cards with no lane go to a kit-provided **"Unassigned" lane** at the top (shown when it has cards or the app asks).
2. On phones, **one lane at a time** behind a lane picker; the full column × lane grid on wide screens.
3. Collapse state is **app-controlled**; the kit keeps nothing (wrappers hold it in memory when the app does not bind it).

## 2. Markup

```html
<div class="fdy-board fdy-board--lanes" data-fdy-board="servis" data-lane-locked?>
  <div class="fdy-board__lane-picker"></div>                         <!-- kit-owned, render EMPTY -->
  <div class="fdy-board__heads">
    <span class="fdy-board__corner"></span>
    <header class="fdy-board__head" data-column="antre" data-label="Antre" data-collapsed?>
      <span class="fdy-board__title">Antre</span><span class="fdy-board__count"></span>
      <span class="fdy-board__collapse"></span>                     <!-- kit-owned, render EMPTY -->
    </header> …
  </div>
  <div class="fdy-board__lane fdy-board__lane--unassigned">          <!-- no data-lane, no data-label -->
    <div class="fdy-board__lane-head"><span class="fdy-board__title"></span><span class="fdy-board__lane-count"></span></div>
    <div class="fdy-board__slot" data-column="antre">
      <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="servis" data-fdy-sort-whole
          data-key="antre/" data-column="antre">…</ul>
      <div class="fdy-board__add" data-column="antre"></div>
    </div> …
  </div>
  <div class="fdy-board__lane" data-lane="budi" data-label="Budi">
    <div class="fdy-board__lane-head"><span class="fdy-board__title">Budi</span><span class="fdy-board__lane-count"></span></div>
    <div class="fdy-board__slot" data-column="antre">
      <ul class="fdy-board__cell …" data-key="antre/budi" data-column="antre" data-lane="budi">…</ul> …
    </div> …
  </div>
</div>
```

- Cell `data-key` only has to be unique on the page (the wrappers use `JSON.stringify([column, lane])`); events never
  expose it. A lane row's `.fdy-board__slot` holds one column's cell and its optional add region.
- Kit-written text: the unassigned lane's `.fdy-board__title` (string `unassigned`), and a lane cell's `data-label`
  when the app renders none (string `cellLabel`, `{column}, {lane}`). A label the app writes is never touched.
  `{lane}` is the lane's `data-label` when it is not empty, else its `data-lane` key, so a named lane is never
  called by the unassigned text.
- A board without `.fdy-board--lanes` is exactly the 3.29/3.30 board.
- Add regions: one per slot, `.fdy-board__add[data-column][data-lane?]` after the cell. `fdy-board-add` carries
  `lane` (`null` for the unassigned row).
- Layout: the board root is the single horizontal scroller; the heads row and every lane row are grids with the same
  fixed tracks (`grid-template-columns: var(--fdy-board-corner) var(--fdy-board-cols)`), so they line up without
  subgrid. The kit writes `--fdy-board-cols` (one `var(--fdy-board-col)` or `var(--fdy-board-col-collapsed)` per
  column). Below `md` the corner track, `.fdy-board__corner` and the lane heads are not shown.
- Kit-owned, rendered empty: `.fdy-board__lane-picker`, `.fdy-board__collapse`, `.fdy-board__lane-count`
  (plus 3.29's `.fdy-board__count`, `.fdy-board__add`).

## 3. Behaviour

### 3.1 Lanes
- Events: `fdy-board-move` from/to `lane` = the cell's `data-lane`, or `null` for the unassigned lane.
  `fdy-board-open`, `fdy-board-add` likewise.
- Counts: header counts and WIP limits per column, summed across lanes (3.29 already sums cells).
  `.fdy-board__lane-count` shows the lane's card total (no limit).
- `data-lane-locked` on the board refuses a move whose lane changes, with string `laneLocked`
  (`{label} cannot change lane.`), in the board's capture listener **before** the same-column early return
  (a lane change within one column must be checked). Order: transitions → lane lock → strict WIP.

### 3.2 Keyboard (sortable, generic)
When lists carry `data-column` and `data-lane`, lift navigation follows them:
- ←/→ move only among lists with the same `data-lane` value (absent = the unassigned row), in document order.
- ↑ at the top / ↓ at the bottom of a list moves to the list with the same `data-column` in the previous / next
  lane row (document order), landing at its end / start. On a lane-locked board that list shows the refusal, like any
  refused list (sortable stays generic; the lock is the board's `fdy-sort-check`).
- Lists with `data-column` that are not rendered (`getClientRects().length === 0`, e.g. a lane hidden by the phone
  picker) are skipped.
- Lists without these attributes keep 3.28's navigation exactly.

### 3.3 "Move to…" menu with lanes
Columns of the card's current lane as today; then, on a board with two or more lane rows that is not lane-locked, a
separator and a `role="group"` (name: string `menuLanes`) listing every lane row (current marked with `menuCurrent`),
which moves the card to the same column in that lane. Hidden (phone) lanes are listed: the menu is how a phone crosses
lanes. Refusals (WIP, canMove) shown as today.

### 3.4 Phone lane picker
Below the kit's `md` breakpoint (`@media (max-width:959.98px)`, the literal used in `src/components/breakpoints.css`), lanes other than the selected one
are hidden: the kit fills `.fdy-board__lane-picker` with a `<select class="fdy-select">` (label from string
`lanePicker`, `Lane`; the picker itself is hidden at `md` and up) and sets `data-lane-hidden` on the other lane rows; CSS hides those rows only below the
breakpoint. The selection is the kit's view state (in memory); if the selected lane disappears, the first lane is
selected. Option text is the lane's label. Moves between lanes on a phone go through the menu.

### 3.5 Collapse
- State: `data-collapsed` on a column's header (the app's / wrapper's). The kit mirrors it onto that column's cells.
- The kit fills `.fdy-board__collapse` with a button (`aria-expanded`, label `collapse`/`expand`:
  `Collapse {column}` / `Expand {column}`) that dispatches `fdy-board-collapse {column, collapsed}` (cancelable).
  Not cancelled (raw boards), the kit toggles the header attribute itself. Wrappers always cancel and update their
  `collapsed` prop / model.
- A collapsed column is a narrow strip (label vertical, count, expand button); its cards are hidden by CSS.
  The kit mirrors `data-collapsed` onto the column's own `[data-column]` elements (cells, slots, add regions) and onto
  the header's `.fdy-board__col` parent on a board without lanes, and rewrites `--fdy-board-cols`.
- Still a drop target: pointer over a collapsed cell → its end, marked `is-drop-into` on the cell; keyboard lift into
  a collapsed cell → its end; ↑/↓ there cross to the next lane, like any list edge (a closed list is at its top
  and its bottom at once, §3.2); listed in the menu. The cards of a collapsed cell must be hidden with
  `display:none` or `visibility:hidden` (not opacity or clipping), so a pointer over the cell hits no card and
  lands at its end.
- Collapsing a column whose card holds focus moves focus to that column's expand button; collapsing a column that
  contains a lifted card cancels the lift (announced).

### 3.6 `applyBoardMove` / `FdyBoard.ApplyMove`
Optional `laneOf(card): string | null` and `withLane(card, lane | null): T`. With `laneOf`, `to.index` is relative to
the destination **cell** (column and lane); `withLane` is called only when the lane changes. A move whose lane
changes without `withLane` throws `TypeError` (C#: an overload with `laneOf`/`withLane`; the old overload throws
`ArgumentException` on a lane change). Without lanes, behaviour is unchanged.

## 4. Wrappers (`FdyKanban`)
New props, all three stacks: `lanes?: { key, label }[]`, `laneOf?: (card) => string | null`, `laneLocked?: boolean`,
`showUnassigned?: boolean`, `collapsible?: boolean` (renders the collapse regions), `collapsed?: string[]` with `update:collapsed` (Vue `v-model:collapsed`),
`onCollapsedChange` (React), `Collapsed` + `CollapsedChanged` (Blazor `@bind-Collapsed`). `canMove(card, toColumn,
toLane)` (Vue/React). Unknown lane keys from `laneOf` (non-null, not in `lanes`) are reported once and not
rendered; duplicate lane keys: Vue/React report and show the first, Blazor throws `ArgumentException`. Without
`lanes`, the wrapper renders the 3.30 markup.

## 5. Strings (board TEXT)
`unassigned` (`Unassigned`), `laneLocked` (`{label} cannot change lane.`), `collapse` (`Collapse {column}`),
`expand` (`Expand {column}`), `lanePicker` (`Lane`), `menuLanes` (`Move to lane`, the menu group's name),
`cellLabel` (`{column}, {lane}`).
Blazor: `FreedayBlazor.boardOn` takes an optional `collapse` method; without it the kit toggles by itself.

## 6. Tests
Unit (`applyBoardMove` with lanes; xUnit twin). `browser/board.mjs`: lane moves fill `lane`; unassigned = `null`;
lane lock by pointer, keyboard, `move()`, menu; ←/→ stay in the lane, ↑/↓ cross lanes, hidden lanes skipped; counts
summed; collapse event cancelable, strip takes a card at its end (pointer and keyboard), focus moves to the expand
button; phone picker at 390 px shows one lane. `kanbanSuite` (Vue + React): lanes, `v-model:collapsed` /
`onCollapsedChange`, `canMove` with `toLane`. bUnit + one Blazor Server test (lane move via menu, `@bind-Collapsed`).
WebKit: collapse and expand by tap. Every new test red first.

## 7. Out of scope
Collapsible lanes; per-lane WIP limits; drag-to-reorder lanes or columns; persistence.
