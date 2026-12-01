# Board swimlanes and collapsible columns Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Freeday 3.31.0: swimlanes (rows of cells per column, an unassigned lane, a lane lock, a phone lane
picker) and collapsible columns, in the raw board, in `applyBoardMove` / `FdyBoard.ApplyMove`, and in `FdyKanban`
for Vue, React and Blazor.

**Architecture:** Behaviour stays in the two enhancers. `freeday-sortable.js` learns a generic grid walk (lists with
`data-column` / `data-lane`) and a closed list (`data-collapsed`); `freeday-board.js` adds the lane lock, kit-written
lane text, lane counts, the lane section of the menu, the lane picker, and the collapse button/event/mirroring.
Wrappers only render markup from props and translate events, as in 3.30.

**Tech Stack:** vanilla ES5 IIFE enhancers (`src/`, copied to `dist/` by `node tokens/build.mjs`), CSS tokens, Vue 3.4
`<script setup>` + `defineModel`, React 18/19, Blazor net8.0 RCL, node:test + CDP harness (`browser/harness.mjs`),
bUnit/xUnit (`test/blazor`), Playwright WebKit (`webkit/`, CI only).

**Spec:** `docs/superpowers/specs/2026-12-01-board-lanes-collapse-design.md` (read it; it is the contract).

## Global Constraints

- Additive minor release 3.31.0: a board without `.fdy-board--lanes` and without `data-collapsed` behaves exactly as
  3.30.0. `browser/sortable.mjs`, `browser/sortable-group.mjs`, `browser/board.mjs` and `browser/kanban.mjs` stay
  green; edit them only where a task says so.
- Event lane is the cell's `data-lane`, or `null` for the unassigned lane (no `data-lane`).
- Rule order in the board's capture-phase `fdy-sort-check`: transitions → lane lock → strict WIP; `canMove` (wrapper
  bubble listener) last; `refuse()` first wins.
- New strings (board `TEXT`, overridable by `data-fdy-text-<kebab>` on the board root), exact defaults:
  `unassigned: 'Unassigned'`, `laneLocked: '{label} cannot change lane.'`, `collapse: 'Collapse {column}'`,
  `expand: 'Expand {column}'`, `lanePicker: 'Lane'`, `menuLanes: 'Move to lane'`, `cellLabel: '{column}, {lane}'`.
- New event `fdy-board-collapse`, bubbles, cancelable, detail `{ column: string, collapsed: boolean }` (`collapsed` =
  the state asked for). Not cancelled → the kit toggles `data-collapsed` on the header itself.
- Phone breakpoint: `@media (max-width:959.98px)` (lanes other than the picked one hidden, corner and lane heads
  hidden) and `@media (min-width:960px)` (picker hidden). Literal px only inside `@media`; everything else tokens.
- CSS custom properties: `--fdy-board-corner` (10rem), `--fdy-board-col` (`min(18rem,85vw)`),
  `--fdy-board-col-collapsed` (`calc(var(--control-h) + var(--space-3) * 2)`), `--fdy-board-cols` (kit-written).
- New classes (all must be documented in COMPONENTS.md, the class list is closed): `.fdy-board--lanes`,
  `.fdy-board__heads`, `.fdy-board__corner`, `.fdy-board__lane`, `.fdy-board__lane--unassigned`,
  `.fdy-board__lane-head`, `.fdy-board__lane-count`, `.fdy-board__slot`, `.fdy-board__lane-picker`,
  `.fdy-board__collapse`, `.fdy-board__collapse-btn`, `.fdy-board__menu-heading`.
- Kit never persists collapse or lane-picker state. Kit-written text/labels are tracked (WeakMap) and an
  app-written value is never overwritten.
- Wrappers: Vue `v-model:collapsed` (`defineModel`), React `collapsed` + `onCollapsedChange` (uncontrolled when
  `collapsed` is undefined), Blazor `Collapsed` + `CollapsedChanged` (`@bind-Collapsed`), each with an in-memory
  fallback. `canMove(card, toColumn, toLane)` in Vue/React. Unknown lane from `laneOf` → reported once, card not
  shown. Duplicate lane key → Vue/React report once and keep the first; Blazor throws `ArgumentException`.
- Code style: ES5 in `src/*.js` (no arrow functions, `var`), comments English, no raw hex/px in CSS outside `@media`.
  Keep non-ASCII characters in existing code exactly (e.g. `' '`, `…`).
- Every new test must be shown RED first (on the pre-task commit or under a named mutation) and the evidence written
  to the task's report file. Absence assertions need a positive pair.
- Temporary files only in the session scratchpad
  `/private/tmp/claude-501/-Users-cahyo-d-kurnianto-Data-Project-Portofolio-keamanan-cluster/03ad31fb-a263-48c1-84db-c419b69a3bb0/scratchpad/`.
- Rebuild before browser tests: `node tokens/build.mjs` (the harness's `buildEntries()` builds the wrapper entries).

---

### Task 1: `applyBoardMove` and `FdyBoard.ApplyMove` with lanes

**Files:**
- Modify: `adapters/core/board-move.js`, `adapters/core/board-move.d.ts`, `adapters/blazor/FdyBoard.cs`
- Test: `test/board-move.test.mjs`, `test/blazor/FdyBoardApplyMoveTests.cs`

**Interfaces:**
- Produces (JS):
  ```ts
  applyBoardMove<T>(cards: readonly T[],
    move: { key: string; from?: { lane?: string | null }; to: { column: string; index: number; lane?: string | null } },
    opts: { cardKey: (c: T) => string; columnOf: (c: T) => string; withColumn: (c: T, column: string) => T;
            laneOf?: (c: T) => string | null; withLane?: (c: T, lane: string | null) => T }): T[]
  ```
- Produces (C#): new overload
  `ApplyMove<T>(IReadOnlyList<T> cards, FdyBoardMove move, Func<T,string> cardKey, Func<T,string> columnOf, Func<T,string,T> withColumn, Func<T,string?> laneOf, Func<T,string?,T> withLane)`.

Semantics (both languages, case for case):
- Destination cell = the other cards with `columnOf(c) === to.column` and, when `laneOf` is given,
  `laneOf(c) === (to.lane ?? null)`. `to.index` is relative to that cell.
- Lane change: with `laneOf`, `laneOf(card) !== (to.lane ?? null)`; without it, `(move.from?.lane ?? null) !== (to.lane ?? null)`.
- `withColumn` only on a column change; `withLane` only on a lane change (applied after `withColumn`).
- A lane change without `withLane` → JS `TypeError` naming the key and both lanes; C# old overload →
  `ArgumentException` (it never moves lanes). `withLane` without `laneOf` (JS) → `TypeError`.
- Unknown key unchanged (TypeError / ArgumentException). Input never mutated.

- [ ] **Step 1: Write failing JS tests** in `test/board-move.test.mjs` (append; reuse the file's existing helpers):

```js
const L = (key, column, lane) => ({ key, column, lane });
const laneOpts = {
  cardKey: (c) => c.key, columnOf: (c) => c.column,
  withColumn: (c, column) => ({ ...c, column }), laneOf: (c) => c.lane, withLane: (c, lane) => ({ ...c, lane }),
};
const ids = (cards) => cards.map((c) => `${c.key}:${c.column}/${c.lane ?? '-'}`).join(' ');

test('lanes: to.index is relative to the destination cell (column and lane)', () => {
  const cards = [L('a', 'antre', 'budi'), L('b', 'antre', 'sari'), L('c', 'antre', 'budi'), L('d', 'kerja', 'budi')];
  const out = applyBoardMove(cards, { key: 'd', from: { lane: 'budi' }, to: { column: 'antre', lane: 'budi', index: 1 } }, laneOpts);
  assert.equal(ids(out), 'a:antre/budi b:antre/sari d:antre/budi c:antre/budi');
});
test('lanes: a lane change within one column calls withLane only', () => {
  let cols = 0;
  const opts = { ...laneOpts, withColumn: (c, column) => { cols++; return { ...c, column }; } };
  const out = applyBoardMove([L('a', 'antre', 'budi'), L('b', 'antre', 'sari')],
    { key: 'a', from: { lane: 'budi' }, to: { column: 'antre', lane: 'sari', index: 1 } }, opts);
  assert.equal(ids(out), 'b:antre/sari a:antre/sari');
  assert.equal(cols, 0);
});
test('lanes: unassigned is null both ways', () => {
  const out = applyBoardMove([L('a', 'antre', null), L('b', 'antre', 'budi')],
    { key: 'b', from: { lane: 'budi' }, to: { column: 'antre', lane: null, index: 0 } }, laneOpts);
  assert.equal(ids(out), 'b:antre/- a:antre/-');
});
test('lanes: a lane change without withLane throws TypeError naming the key; nothing is mutated', () => {
  const cards = [L('a', 'antre', 'budi')];
  const { withLane, ...noWith } = laneOpts;
  assert.throws(() => applyBoardMove(cards, { key: 'a', from: { lane: 'budi' }, to: { column: 'antre', lane: 'sari', index: 0 } }, noWith),
    (e) => e instanceof TypeError && /"a"/.test(e.message));
  const { laneOf, withLane: w, ...plain } = laneOpts;
  assert.throws(() => applyBoardMove(cards, { key: 'a', from: { lane: 'budi' }, to: { column: 'kerja', lane: 'sari', index: 0 } }, plain), TypeError,
    'without laneOf the event lanes decide');
  assert.throws(() => applyBoardMove(cards, { key: 'a', to: { column: 'kerja', index: 0 } }, { ...plain, withLane: w }), TypeError,
    'withLane without laneOf');
  assert.equal(ids(cards), 'a:antre/budi');
});
test('lanes: a 3.30 call (no lanes anywhere) is unchanged', () => {
  const { laneOf, withLane, ...plain } = laneOpts;
  const out = applyBoardMove([L('a', 'antre'), L('b', 'kerja')], { key: 'a', from: { column: 'antre', lane: null, index: 0 }, to: { column: 'kerja', lane: null, index: 1 } }, plain);
  assert.equal(ids(out), 'b:kerja/- a:kerja/-');
});
```

- [ ] **Step 2: Run** `node --test test/board-move.test.mjs` → the new tests FAIL (lanes ignored / no throw).

- [ ] **Step 3: Implement** in `adapters/core/board-move.js` (keep the header comment; update JSDoc):

```js
export function applyBoardMove(cards, move, opts) {
  if (opts.withLane && !opts.laneOf) throw new TypeError('applyBoardMove: withLane needs laneOf.');
  const at = cards.findIndex((c) => opts.cardKey(c) === move.key);
  if (at === -1) throw new TypeError(`applyBoardMove: no card has the key "${move.key}".`);
  const card = cards[at];
  const toLane = move.to.lane ?? null;
  const fromLane = opts.laneOf ? opts.laneOf(card) : (move.from?.lane ?? null);
  const laneChanges = fromLane !== toLane;
  if (laneChanges && !opts.withLane) {
    throw new TypeError(`applyBoardMove: card "${move.key}" moves from lane ${JSON.stringify(fromLane)} to ${JSON.stringify(toLane)}; pass laneOf and withLane.`);
  }
  const columned = opts.columnOf(card) === move.to.column ? card : opts.withColumn(card, move.to.column);
  const moved = laneChanges ? opts.withLane(columned, toLane) : columned;
  const rest = cards.filter((_, i) => i !== at);
  const inCell = rest.filter((c) => opts.columnOf(c) === move.to.column && (!opts.laneOf || opts.laneOf(c) === toLane));
  // An index past the cell's end (or negative) finds no card, so the card is appended at the end.
  const before = inCell[move.to.index];
  const insertAt = before === undefined ? rest.length : rest.indexOf(before);
  return [...rest.slice(0, insertAt), moved, ...rest.slice(insertAt)];
}
```

Update `board-move.d.ts` to the signature in **Interfaces** (structural `move`, still no framework import).

- [ ] **Step 4: C#.** In `FdyBoard.cs`: make the existing overload throw
  `ArgumentException($"FdyBoard.ApplyMove: card \"{move.Key}\" changes lane; use the overload with laneOf and withLane.", nameof(move))`
  when `move.From.Lane != move.To.Lane`; add the lane overload with the semantics above (track by original index, as
  the existing one does). Add xUnit cases mirroring the five JS tests to `FdyBoardApplyMoveTests.cs`.

- [ ] **Step 5: Run** `node --test test/board-move.test.mjs` and `npm run test:blazor` → PASS. Show RED for each new
  test first (pre-change run output in the report).

- [ ] **Step 6: Commit** `feat(board): applyBoardMove and FdyBoard.ApplyMove with lanes`.

---

### Task 2: Sortable — grid walk across lanes, hidden lanes skipped, closed (collapsed) lists

**Files:**
- Modify: `src/freeday-sortable.js` (functions `landing`, `liftStepWithin`, `liftStepAcross`; new helpers)
- Create: `browser/fixtures/vanilla-board-lanes.html`, `browser/board-lanes.mjs`
- Modify: `package.json` (`test:browser` list: add `browser/board-lanes.mjs` after `browser/board.mjs`)

**Interfaces:**
- Produces: the fixture below (Tasks 3, 4 and 7 extend it) and `browser/board-lanes.mjs` helpers `ready(p)`,
  `grid(p)` (string of every cell: `antre/-:u antre/budi:ab …`).
- Sortable reads only `data-column`, `data-lane`, `data-collapsed` on lists. No new API.

- [ ] **Step 1: Fixture** `browser/fixtures/vanilla-board-lanes.html` — copy the `<head>` of `vanilla-board.html`
  (same CSS/JS paths, same `?nopopover` script). Body:

```html
<div class="fdy-board fdy-board--lanes" id="board" data-fdy-board="servis">
  <div class="fdy-board__lane-picker" id="picker"></div>
  <div class="fdy-board__heads">
    <span class="fdy-board__corner"></span>
    <header class="fdy-board__head" data-column="antre" data-label="Antre"><span class="fdy-board__title">Antre</span><span class="fdy-board__count"></span><span class="fdy-board__collapse"></span></header>
    <header class="fdy-board__head" data-column="kerja" data-label="Kerja" data-limit="3" data-limit-strict><span class="fdy-board__title">Kerja</span><span class="fdy-board__count"></span><span class="fdy-board__collapse"></span></header>
    <header class="fdy-board__head" data-column="selesai" data-label="Selesai"><span class="fdy-board__title">Selesai</span><span class="fdy-board__count"></span><span class="fdy-board__collapse"></span></header>
  </div>
  <!-- CELL(id, column, lane?) = <div class="fdy-board__slot" data-column=column><ul class="fdy-board__cell fdy-sortable" id=id data-fdy-sortable="servis" data-fdy-sort-whole data-key="column/lane" data-column=column [data-lane=lane]>…</ul><div class="fdy-board__add" data-column=column [data-lane=lane]></div></div> -->
  <div class="fdy-board__lane fdy-board__lane--unassigned" id="laneU">
    <div class="fdy-board__lane-head"><span class="fdy-board__title"></span><span class="fdy-board__lane-count"></span></div>
    … CELL(uAntre, antre) with card u "Uniform"; CELL(uKerja, kerja) empty; CELL(uSelesai, selesai) empty
  </div>
  <div class="fdy-board__lane" id="laneB" data-lane="budi" data-label="Budi">
    <div class="fdy-board__lane-head"><span class="fdy-board__title">Budi</span><span class="fdy-board__lane-count"></span></div>
    … CELL(bAntre, antre, budi) with cards a "Alpha", b "Bravo"; CELL(bKerja, kerja, budi) with card d "Delta"; CELL(bSelesai, selesai, budi) empty
  </div>
  <div class="fdy-board__lane" id="laneS" data-lane="sari" data-label="Sari">
    <div class="fdy-board__lane-head"><span class="fdy-board__title">Sari</span><span class="fdy-board__lane-count"></span></div>
    … CELL(sAntre, antre, sari) with card c "Charlie"; CELL(sKerja, kerja, sari) with card e "Echo"; CELL(sSelesai, selesai, sari) empty
  </div>
</div>
```

  Write every CELL and card out in full (no comments-as-markup in the real file). Each card copies the anatomy of
  `vanilla-board.html` (`.fdy-board__open` id `o<X>`, `.fdy-board__actions` with handle id `h<X>` and menu id `u<X>`,
  `data-key`, `data-label`). Script block (same style as `vanilla-board.html`):
  `window.grid()` → `'antre/-:u kerja/-: selesai/-: antre/budi:ab kerja/budi:d selesai/budi: antre/sari:c kerja/sari:e selesai/sari:'`
  (cells in document order, `column/lane-or-dash:keys`), `window.counts()`, `window.live()`, `window.events` for
  `fdy-board-move`, `fdy-board-open`, `fdy-board-add`, `fdy-board-collapse`, `fdy-sort-change`.

- [ ] **Step 2: Failing tests** in `browser/board-lanes.mjs` (header/imports/`fixture`/`skip`/`json`/`at` copied from
  `browser/board.mjs`; `ready` = viewport 1280×800 + wait for `#sSelesai[data-fdy-sortable-ready]`). Keys via
  `p.cmd('Input.dispatchKeyEvent', …)` helpers already used by `board.mjs` (`pressEnter`, and the arrow-key helper
  that file uses — reuse, do not reinvent). Tests:

  1. `lanes: keyboard ←/→ stay in the card's lane` — lift `#hA` (focus + Enter), ArrowRight ×2, Enter →
     `grid()` has `selesai/budi:a`; and the lane rows of the other lanes unchanged. Positive pair: lift `#hC`,
     ArrowRight, Enter → `kerja/sari:ec` or `kerja/sari:ce` per index clamp (assert `c` is in `kerja/sari`).
  2. `lanes: ↓ past the bottom crosses to the same column in the next lane, at its start; ↑ past the top to its end`
     — lift `#hB` (index 1 of `antre/budi`, already its last position), ArrowDown → over `antre/sari` at index 0;
     Enter → `antre/sari:bc`. Then lift `#hC` in `antre/sari` (now index 1), ArrowUp → index 0, ArrowUp → over
     `antre/budi` at its end; Enter → `antre/budi:ac`. Row order is document order: unassigned, budi, sari. Assert the announcement names the
     destination list (`window.live()` contains the cell label of the target).
  3. `lanes: a lane hidden from layout is skipped by ↑/↓` — set `#laneS` `style.display='none'` (the test hides it
     directly; Task 3's picker is not needed). Positive: lift `#hA` (index 0 of `antre/budi`), ArrowUp → mark on
     `#uAntre` or its last child (crossed to the unassigned row). Then ArrowDown (back to budi, index 0), ArrowDown
     (index 1), ArrowDown → no list below (sari hidden): nothing in `#sAntre` carries an `is-drop-*` class at any step,
     and Enter → `antre/budi:ba`.
  4. `collapsed list: pointer drop lands at its end, marked is-drop-into on the list` — set
     `data-collapsed` on `#bKerja` and CSS-hide its cards in the test (`#bKerja > li{display:none}` via a style tag,
     since Task 4 owns the real CSS), drag `#oA`'s card body (use the `.fdy-board__open` center + `p.dragFromTo` with a
     mid-way hover; read how `board.mjs` asserts marks mid-drag, e.g. via `p.cmd('Input.dispatchMouseEvent')` move
     then `evalJS`) over `#bKerja` → `#bKerja.classList.contains('is-drop-into')`; release → `kerja/budi:da`.
  5. `collapsed list: a keyboard lift entering it goes to its end and ↑/↓ inside cross lanes` — `#bKerja`
     collapsed as in 4; lift `#hA`, ArrowRight → mark `is-drop-into` on `#bKerja`; ArrowDown → crosses to
     `kerja/sari` (mark in `#sKerja`); ArrowUp → back to `#bKerja`; Enter → `kerja/budi:da`.
  6. `no lanes: ←/→ order is 3.28's` — positive control already covered by `browser/sortable-group.mjs`; do not add.

- [ ] **Step 3: Run** `node tokens/build.mjs && node --test browser/board-lanes.mjs` → 1–5 FAIL (←/→ wrap across
  lanes; ↓ stops at the end; hidden list visited; collapsed mark lands on a hidden card).

- [ ] **Step 4: Implement** in `src/freeday-sortable.js`. Add near `landing`:

```js
  /* A list on a board grid: it has a column and (or no) lane, and the lift walks it as a grid. */
  function gridded(list) { return list.hasAttribute('data-column'); }
  /* A collapsed board column: its items are hidden, so an arrival lands at its end and is shown on the list. */
  function closed(list) { return list.hasAttribute('data-collapsed'); }
  /* Rendered at all (a lane the phone picker hides is not). */
  function shown(list) { return list.getClientRects().length > 0; }
```

  `landing`: first line becomes
  `if (list.length === 0 || closed(dest)) return { el: dest, cls: 'is-drop-into' };`.

  Replace `liftStepWithin` / `liftStepAcross` with:

```js
  /* Lists the lift may visit: the source, and every reachable list of the group; a grid list only when rendered. */
  function liftLists(g) {
    return groupLists(g.group).filter(function (l) { return (l === g.source || reachable(g, l)) && (!gridded(l) || shown(l)); });
  }
  /* Move the lift to `next`, at slot `to` clamped into what it can take; a closed list takes its end. */
  function liftTo(next, to) {
    var g = lift.g;
    var range = liftRange(g, next);
    lift.list = next;
    lift.to = closed(next) ? range.hi : Math.max(range.lo, Math.min(range.hi, to));
    /* Back home, a position across a fixed item is not one the item can take: return it to its own. */
    if (next === g.source && lift.to !== fromOf(g) && !legal(g, next, liftSlot())) lift.to = fromOf(g);
    showLift();
  }
  /* ↑/↓ past a grid list's edge: the same column in the previous/next lane row, at its end/start. */
  function liftStepLane(dy) {
    var here = lift.list;
    if (!gridded(here)) return;
    var column = here.getAttribute('data-column');
    var lists = liftLists(lift.g).filter(function (l) { return l.getAttribute('data-column') === column; });
    var next = lists[lists.indexOf(here) + dy];
    if (!next) return;
    liftTo(next, dy > 0 ? 0 : Infinity);
  }
  function liftStepWithin(dy) {
    var g = lift.g, list = lift.list;
    var range = liftRange(g, list);
    var to = lift.to + dy;
    if (closed(list) || to < range.lo || to > range.hi) { liftStepLane(dy); return; }
    var home = list === g.source && to === fromOf(g);
    var slot = list === g.source && to > fromOf(g) ? to + 1 : to;
    if (!home && !legal(g, list, slot)) return;
    lift.to = to;
    showLift();
  }
  /* ←/→: document order; on a grid, only the lists of the lift's lane row (no data-lane = the unassigned row). */
  function liftStepAcross(dx) {
    var here = lift.list;
    var lists = liftLists(lift.g);
    if (gridded(here)) {
      var lane = here.getAttribute('data-lane');
      lists = lists.filter(function (l) { return !gridded(l) || l.getAttribute('data-lane') === lane; });
    }
    var next = lists[lists.indexOf(here) + dx];
    if (!next) return;
    liftTo(next, lift.to);
  }
```

  Note `liftStepLane` landing "at its start" with `range.lo` via clamp of `0`, and "at its end" via `Infinity`.
  Keep `liftRange`'s `hi` semantics (final positions). Update the file header comment's keyboard paragraph with one
  sentence on grids and closed lists.

- [ ] **Step 5: Run** `node tokens/build.mjs && node --test browser/board-lanes.mjs browser/sortable.mjs browser/sortable-group.mjs browser/board.mjs`
  → all PASS.

- [ ] **Step 6: Commit** `feat(sortable): walk a board grid by lane and column; closed lists take arrivals at their end`.

---

### Task 3: Board — lanes (lock, kit text, counts, menu lanes, phone picker, layout CSS)

**Files:**
- Modify: `src/freeday-board.js`, `src/components/board.css`
- Test: `browser/board-lanes.mjs` (append), `browser/fixtures/vanilla-board-lanes.html` (add `data-fdy-text-*`
  nothing; add a second, lane-locked copy only if a test needs it — prefer toggling `data-lane-locked` at runtime)

**Interfaces:**
- Consumes: Task 2 fixture and helpers.
- Produces: `TEXT` keys `unassigned`, `laneLocked`, `lanePicker`, `menuLanes`, `cellLabel` (exact defaults in Global
  Constraints); functions `lanesOf(board)` (own `.fdy-board__lane` rows, document order), `laneLabel(board, row)`
  (row `data-label`, else `textOf(board,'unassigned')`), `laneKey(row)` (`data-lane` or `null`).

- [ ] **Step 1: Failing tests** (append to `browser/board-lanes.mjs`):

  1. `lanes: fdy-board-move carries lanes; the unassigned lane is null` — drag `#oU`'s card into `#bKerja`;
     last `fdy-board-move` detail: `from: {column:'antre', lane:null, index:0}`, `to: {column:'kerja', lane:'budi', index:1}`.
     `fdy-board-open` on `#oA` click → `lane:'budi'`. Quick-add in `#bSelesai`'s add region → `fdy-board-add`
     `{column:'selesai', lane:'budi', title:'X'}` (read how `board.mjs` drives quick-add).
  2. `lanes: kit text — the unassigned title, cell labels, lane counts; an app label stays` —
     `#laneU .fdy-board__title` text `Unassigned`; `#uAntre` `data-label` = `Antre, Unassigned`; `#bAntre` =
     `Antre, Budi`; `#laneB .fdy-board__lane-count` = `3` (a, b, d), `#laneU` = `1`; header counts summed across lanes
     (`counts()` → `antre=4 kerja=2 / 3 selesai=0` — use the fixture's count format). Set
     `data-fdy-text-unassigned="Belum ditugaskan"` on `#board` → title updates (positive). Set an app `data-label`
     `"Custom"` on `#sAntre`, then rename lane `#laneS` `data-label` to `Sarah` → `#sAntre` stays `Custom`,
     `#sKerja` becomes `Kerja, Sarah`.
  3. `lane lock: a lane change is refused by pointer, keyboard, move() and the menu; a column change in the same lane is not`
     — set `data-lane-locked` on `#board`. Pointer: drag a's card to `#sAntre` → `grid()` unchanged, pill text
     `Alpha cannot change lane.`. Keyboard: lift `#hB` (the last of `antre/budi`), ArrowDown → `#sAntre` has `is-drop-refused` and the pill reads the lane-lock
     text; Enter → `grid()` unchanged; Escape. `FreedaySortable.move(a, sAntre, 0)`
     → returns/does nothing, `grid()` unchanged. Menu on `#uA`: the lane group is absent
     (`.fdy-board__move-menu [role="group"]` count 0) — paired with test 4 where it is present. Positive: lift `#hA`,
     ArrowRight, Enter → `kerja/budi` has `a`.
  4. `menu: lanes listed under a group, current marked, the move keeps the column` — open `#uA`'s menu: items text
     in order `Antre (current)`, `Kerja`, `Selesai`, then group `aria-label="Move to lane"` with `Unassigned`,
     `Budi (current)`, `Sari`; activate `Sari` → `antre/sari` contains `a`, column unchanged. Strict WIP still shown:
     fill `kerja` to 3 then open a menu in another lane → `Kerja` `aria-disabled` with `Kerja is full (3 of 3).`
  5. `rule order: transitions before the lane lock` — `data-transitions='{"antre":["selesai"]}'` + `data-lane-locked`;
     `FreedaySortable.refusal(a, sKerja)` → `Alpha cannot go from Antre to Kerja.`; `refusal(a, sAntre)` →
     `Alpha cannot change lane.`; `refusal(a, bKerja)` → transitions text.
  6. `phone: one lane at a time behind a picker; the menu still crosses lanes` — viewport 390×800, reload; the
     picker has a `select` whose options are `Unassigned`, `Budi`, `Sari`, selected `Unassigned` (first);
     only `#laneU` rendered (`getClientRects().length`); change select to `Sari` (set value + dispatch `change`) →
     only `#laneS` rendered, `#laneU` has `data-lane-hidden`. Menu on `#uC` → `Budi` → card c now in `antre/budi`
     and still the picker shows Sari. Remove `#laneS` from the DOM → picker falls back to the first lane. At 1280 the
     picker's `getClientRects().length` is 0 and all lanes render.
  7. `layout: heads and cells line up` — at 1280, for each column, `head.getBoundingClientRect().left` equals the
     left of each of its cells (±1px); `--fdy-board-cols` on `#board` equals
     `var(--fdy-board-col) var(--fdy-board-col) var(--fdy-board-col)`.

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Implement** in `src/freeday-board.js`:
  - `TEXT`: add the five keys (exact defaults). Update the header comment: markup contract with lanes, kit-owned
    regions list (`.fdy-board__lane-picker`, the unassigned lane title, `.fdy-board__lane-count`), lane events.
  - Helpers: `LANE = '.fdy-board__lane'`; `lanesOf(board)`, `laneKey(row)`, `laneLabel(board, row)`; a cell's row is
    `cell.closest(LANE)`.
  - `sync(board)`: after the head loop —
    - lane rows: lane count = sum of `children.length` of own cells whose `closest(LANE) === row`, written to
      `.fdy-board__lane-count` as `textOf(board,'count',{count})`; unassigned row (`.fdy-board__lane--unassigned` or
      no `data-lane`): its `.fdy-board__lane-head .fdy-board__title` gets `textOf(board,'unassigned')` when its text is
      empty or equals what the kit last wrote (`kitTexts` WeakMap, same pattern as `kitLabels`).
    - lane cells: `data-label` set to `textOf(board,'cellLabel',{column: columnLabel(head), lane: laneLabel(board,row)})`
      when absent or equal to the kit's last write (`kitCellLabels` WeakMap). Write only on difference.
    - `--fdy-board-cols` on the board when it has `.fdy-board--lanes` (Task 4 makes it collapse-aware): one
      `var(--fdy-board-col)` per header, space-separated; `board.style.setProperty` only when it differs.
    - lane picker: `syncPicker(board)` (below).
  - Observer `attributeFilter`: add `'data-lane'`, `'data-lane-locked'`, `'data-collapsed'`, and
    `'data-fdy-text-unassigned'`, `'data-fdy-text-cell-label'` (renames of kit text must re-sync). Keep "writes only
    what differs" so the observer settles; note in the comment that the kit now writes `data-label` on lane cells and
    that this settles because the second pass finds no difference.
  - `syncPicker(board)`: find the own `.fdy-board__lane-picker`; if none or fewer than 2 lane rows, empty it and
    remove every `data-lane-hidden`, return. Build once (`dataset.fdyBoardPickerReady`): a `<label class="fdy-label">`
    (text `lanePicker`, `for` = a generated id) and `<select class="fdy-select">`; `change` → `board._fdyLane =
    select.value; syncPicker(board)`. Each sync: option list = rows as `{ value: laneKey(row) ?? '', text: laneLabel }`;
    rebuild options only when the joined signature changed (keeps focus and selection); selected = `board._fdyLane`
    if present among values, else the first; set `select.value`; toggle `data-lane-hidden` on every row whose value is
    not the selected one (write only on difference).
  - Capture `fdy-sort-check` listener, restructured (keep comments):

```js
      var column = to.getAttribute('data-column');
      var from = cellByKey(board, e.detail.fromList);
      var sameColumn = from !== null && from.getAttribute('data-column') === column;
      var laneMoves = from !== null && laneOf(from) !== laneOf(to);
      if (from !== null && sameColumn && !laneMoves) return;
      if (!sameColumn) {
        /* transitions (unchanged block), ending in `return` after refusing */
      }
      if (laneMoves && board.hasAttribute('data-lane-locked')) {
        var moving = cardByKey(board, e.detail.key);
        e.detail.refuse(textOf(board, 'laneLocked', { label: moving !== null ? cardLabel(moving) : e.detail.key }));
        return;
      }
      if (sameColumn) return;
      /* strict WIP (unchanged) */
```

    The transitions block stays byte-identical except that it now sits inside `if (!sameColumn)`.
  - Menu (`toggleMenu`): after the column loop, when `lanesOf(board).length >= 2` and the board is not
    `data-lane-locked`: append `<li role="separator" class="fdy-menu__sep">`, then
    `<li role="none"><ul role="group" aria-label=menuLanes>` containing an `aria-hidden` heading
    `<li role="presentation" class="fdy-board__menu-heading">` (text `menuLanes`) and one item per lane row whose cell
    for `current` column exists: current lane → `menuCurrent` with `{column: laneLabel}`, `aria-current`,
    `aria-disabled`; others → label, `sortable.refusal(card, cell)` reason handling identical to columns (reuse: factor
    the item+reason creation into `menuItem(board, label, reason, current)` used by both loops — do not duplicate).
    `targets.push` for lane items too, so the click handler and keyboard nav work unchanged (`menuItems` already
    queries all `[role="menuitem"]` in the panel).
- CSS (`src/components/board.css`), appended after the existing rules:

```css
/* Swimlanes: one scroller; the heads row and every lane row share fixed tracks, so they line up without
 * subgrid. freeday-board.js writes --fdy-board-cols (one track per column, collapsed ones narrow). */
.fdy-board--lanes{--fdy-board-corner:10rem;--fdy-board-col:min(18rem,85vw);flex-direction:column;align-items:flex-start;gap:var(--space-3);scroll-snap-type:none;}
.fdy-board__heads,.fdy-board__lane{display:grid;grid-template-columns:var(--fdy-board-corner) var(--fdy-board-cols,var(--fdy-board-col));grid-auto-flow:column;grid-auto-columns:var(--fdy-board-col);gap:var(--space-4);width:max-content;}
.fdy-board__lane{padding:var(--space-3) 0;border-top:var(--bw) solid var(--color-border-muted);}
.fdy-board__lane-head{display:flex;flex-direction:column;gap:var(--space-1);font-size:var(--text-sm);font-weight:var(--weight-semibold);color:var(--color-text);}
.fdy-board__lane-count{font-weight:var(--weight-medium);color:var(--color-text-muted);font-variant-numeric:tabular-nums;}
.fdy-board__slot{display:flex;flex-direction:column;gap:var(--space-2);padding:var(--space-3);border-radius:var(--radius-lg);background:var(--color-surface-2);}
.fdy-board__lane-picker{display:flex;flex-direction:column;gap:var(--space-1);}
.fdy-board__menu-heading{padding:var(--space-1) var(--space-3);font-size:var(--text-xs);color:var(--color-text-muted);}
@media (max-width:959.98px){
  .fdy-board__heads,.fdy-board__lane{grid-template-columns:var(--fdy-board-cols,var(--fdy-board-col));}
  .fdy-board__corner,.fdy-board__lane-head{display:none;}
  .fdy-board__lane[data-lane-hidden]{display:none;}
}
@media (min-width:960px){.fdy-board__lane-picker{display:none;}}
```

  Check every token used exists (`grep -n -- '--color-border-muted\|--text-xs' dist/freeday.bundle.css`); replace a
  missing one with the nearest existing token and say so in the report. Add the new classes to
  `test/css.test.mjs`'s expectations only if that test requires it (run it).

- [ ] **Step 4: Run** `node tokens/build.mjs && node --test browser/board-lanes.mjs browser/board.mjs browser/sortable-group.mjs && node --test test/`
  → PASS.

- [ ] **Step 5: Commit** `feat(board): swimlanes — lane lock, kit lane text and counts, lanes in the menu, phone lane picker`.

---

### Task 4: Board — collapsible columns

**Files:**
- Modify: `src/freeday-board.js`, `src/components/board.css`, `adapters/blazor/freeday-blazor.js` (`boardOn`)
- Test: `browser/board-lanes.mjs` (append), `browser/board.mjs` (append ONE test for a board without lanes, using
  `vanilla-board.html` with `.fdy-board__collapse` added to its four headers), `browser/board.mjs` Blazor boardOn
  tests (append one)

**Interfaces:**
- Consumes: Task 3's `sync` structure and `--fdy-board-cols` writer.
- Produces: event `fdy-board-collapse` `{column, collapsed}`; `TEXT.collapse`, `TEXT.expand`; button
  `.fdy-board__collapse-btn` inside `.fdy-board__collapse`; `FreedayBlazor.boardOn(board, ref, { move, open, add, collapse? })`
  — when `collapse` names a method, the collapse event is cancelled and `{ column, collapsed }` forwarded to it.

- [ ] **Step 1: Failing tests:**
  1. `collapse: the button asks, and a raw board toggles when nobody cancels` — `#board .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn`
     exists, `aria-expanded="true"`, accessible name `Collapse Kerja`; click → one `fdy-board-collapse`
     `{column:'kerja', collapsed:true}`; header has `data-collapsed`; `#bKerja`, `#sKerja`, `#uKerja` and their
     slots/add regions have `data-collapsed`; button `aria-expanded="false"`, name `Expand Kerja`; cards of `#bKerja`
     not rendered (`getClientRects().length===0` for `#bKerja > li`) while `#bKerja` itself is (drop target);
     `--fdy-board-cols` = `var(--fdy-board-col) var(--fdy-board-col-collapsed) var(--fdy-board-col)`; click again →
     all reversed.
  2. `collapse: a cancelled event changes nothing; the app sets the attribute and the kit follows` — listener
     `preventDefault()` → click → no `data-collapsed` anywhere; then the test sets `data-collapsed` on the header →
     cells mirror it (await a microtask/`waitFor`).
  3. `collapse: focus inside the column moves to its expand button; a lift there is cancelled` — focus `#hD`, lift
     (Enter), then the test sets `data-collapsed` on the kerja header → `document.activeElement` is kerja's
     `.fdy-board__collapse-btn`; `window.live()` ends with the sortable `cancelled` sentence for Delta; `grid()`
     unchanged.
  4. `collapse: a collapsed strip still takes cards — pointer (end, is-drop-into) and the menu` — with real CSS
     (no test style now): collapse kerja; drag a's card body onto `#bKerja` → `kerja/budi:da`; menu on `#uB` →
     `Kerja` item enabled → b lands at the end of `kerja/budi`.
  5. (board.mjs, no lanes) `collapse: a board without lanes collapses its column` — add `.fdy-board__collapse` spans
     to `vanilla-board.html`'s heads (fixture edit), click `qc`'s button → `.fdy-board__col` containing the qc head has
     `data-collapsed`, its bounding width < 100px, the cell is still rendered. Confirm the existing `board.mjs` tests
     still pass with the fixture edit.
  6. (board.mjs Blazor section) `Blazor: boardOn forwards collapse when asked, and leaves it to the kit when not` —
     mirror the existing boardOn tests' fake dotNetRef; with `collapse:'OnCollapse'` → event `defaultPrevented`,
     invoked with `{column, collapsed}`; without → not prevented. `off()` removes the collapse listener too.

- [ ] **Step 2: Run** → FAIL.

- [ ] **Step 3: Implement** in `src/freeday-board.js`:
  - `TEXT.collapse`, `TEXT.expand`.
  - `syncCollapse(board)` called from `sync` (before the `--fdy-board-cols` write, which now emits
    `var(--fdy-board-col-collapsed)` for a header with `data-collapsed`):
    - for each head: `collapsed = head.hasAttribute('data-collapsed')`; region `head.querySelector('.fdy-board__collapse')`
      (own head only): create once a `<button type="button" class="fdy-btn fdy-btn--text fdy-btn--sm fdy-btn--icon fdy-board__collapse-btn">`
      with an inline chevron SVG (`class="fdy-icon"`, `aria-hidden="true"`; copy the SVG idiom from the wrappers' grip);
      set `aria-expanded` = `!collapsed`, `aria-label` = `textOf(collapsed ? 'expand' : 'collapse', {column: columnLabel(head)})`
      (write on difference).
    - mirror: every own element with `[data-column="<col>"]` that is not a header (cells, slots, add regions) and,
      when `head.parentElement` matches `.fdy-board__col`, that parent: set/remove `data-collapsed` on difference.
    - focus: keep `wasCollapsed` per head in a WeakMap; on a false→true transition, if `document.activeElement` is
      inside a mirrored element of that column, or is `document.body` while `board._fdyLastFocus` is inside one
      (record `_fdyLastFocus` from a `focusin` listener on the board), focus that head's collapse button. The
      sortable lift ends through its own blur guard (no sortable API needed) — assert this in test 3.
  - Click handler: a click on `.fdy-board__collapse-btn` inside an own head → dispatch on the head
    `new CustomEvent('fdy-board-collapse', { bubbles: true, cancelable: true, detail: { column, collapsed: !current } })`;
    not prevented → toggle the header's `data-collapsed` (the observer's `sync` mirrors it). Return before the
    menu/open handling.
  - Header comment: document the event and the mirroring.
  - CSS (append):

```css
/* A collapsed column: a narrow strip with its title on end, its count and the expand button. Its cells stay
 * as drop targets (an arrival lands at the end, marked on the cell); their cards are not shown. */
.fdy-board{--fdy-board-col-collapsed:calc(var(--control-h) + var(--space-3) * 2);}
.fdy-board__collapse{display:inline-flex;flex:none;}
.fdy-board__head[data-collapsed]{flex-direction:column;align-items:center;}
.fdy-board__head[data-collapsed] .fdy-board__title{writing-mode:vertical-rl;}
.fdy-board__cell[data-collapsed] > *{display:none;}
.fdy-board__add[data-collapsed]{display:none;}
.fdy-board__col[data-collapsed]{width:var(--fdy-board-col-collapsed);}
.fdy-board__slot[data-collapsed]{padding-left:var(--space-1);padding-right:var(--space-1);}
```

  - `adapters/blazor/freeday-blazor.js` `boardOn`: optional `methods.collapse` (when present must be a non-empty
    string, else the same TypeError style); a listener that `preventDefault()`s and forwards `safeDetail(e.detail)`;
    included in what `off(token)` removes. Update the file's usage comment.

- [ ] **Step 4: Run** `node tokens/build.mjs && node --test browser/board-lanes.mjs browser/board.mjs browser/sortable.mjs browser/sortable-group.mjs browser/kanban.mjs`
  → PASS.

- [ ] **Step 5: Commit** `feat(board): collapsible columns with fdy-board-collapse; boardOn forwards it`.

---

### Task 5: Vue and React `FdyKanban` — lanes and collapse

**Files:**
- Modify: `adapters/vue/components/FdyKanban.vue`, `adapters/react/components/FdyKanban.tsx`,
  `adapters/vue/index.d.ts`, `adapters/react/index.d.ts`
- Create: `browser/entries/vue-kanban-lanes.js`, `browser/entries/react-kanban-lanes.tsx`,
  `browser/fixtures/vue-kanban-lanes.html`, `browser/fixtures/react-kanban-lanes.html`, `browser/kanban-lanes.mjs`
- Modify: `browser/harness.mjs` (`buildEntries` entry list: the two new entries, next to the kanban ones),
  `package.json` (`test:browser`: add `browser/kanban-lanes.mjs` after `browser/kanban.mjs`)

**Interfaces:**
- Consumes: Tasks 1–4 (markup contract, `fdy-board-collapse`, `applyBoardMove` lanes).
- Produces (both stacks):
  ```ts
  export interface FdyKanbanLane { key: string; label: string }
  export interface FdyBoardCollapseDetail { column: string; collapsed: boolean }  // in index.d.ts beside FdyBoardMoveDetail
  // new props: lanes?, laneOf?: (card: T) => string | null, laneLocked?, showUnassigned?, collapsible?,
  // canMove?: (card: T, toColumn: string, toLane: string | null) => string | null
  // Vue: defineModel<string[]>('collapsed', { default: () => [] }) ; React: collapsed?: ReadonlyArray<string>, onCollapsedChange?: (next: string[]) => void
  ```

Rendering rules (both stacks, same DOM):
- Root gets `fdy-board--lanes` class and `data-lane-locked` (when `laneLocked`) only when `lanes` is given.
- Without `lanes`: the 3.30 markup, plus, when `collapsible`, `<span class="fdy-board__collapse"></span>` as the
  header's last child; `data-collapsed` (`''`) on the header, the cell and the add region of each collapsed column.
- With `lanes`: `<div class="fdy-board__lane-picker"></div>`, `.fdy-board__heads` (corner + headers as above), then
  the unassigned row (when `showUnassigned` or any shown card has `laneOf(card) === null` — `laneOf` absent means all
  cards are unassigned) and one row per lane. Row: `.fdy-board__lane` (+ `--unassigned`, no `data-lane`, no
  `data-label`, empty title) or `data-lane` + `data-label`; `.fdy-board__lane-head` with title + empty
  `.fdy-board__lane-count`; per column a `.fdy-board__slot[data-column]` holding the cell
  (`data-key = JSON.stringify([col.key, laneKey])`, `data-column`, `data-lane` when named, NO `data-label` — the kit
  writes it) and, when `addable`, the add region (`data-column`, `data-lane` when named). Collapsed columns put
  `data-collapsed` on header, slot, cell, add region.
- Bad records: unknown lane (non-null `laneOf` not in `lanes`) → `report('lane:' + key, \`card "${key}" is in lane "${lane}", which is not in lanes; it is not shown.\`)`,
  not rendered. Duplicate lane key → `report('lanekey:' + key, \`two lanes share the key "${key}"; only the first is shown.\`)`.
- Collapse: listen `fdy-board-collapse` on the root, `preventDefault()`, next = asked state applied to the current
  list (add the column, or remove it; no duplicates; keep `columns` order not required — append). Vue: assign the
  model (`collapsed.value = next`), which emits `update:collapsed` and falls back to local state when unbound.
  React: if `props.collapsed === undefined` set internal state; always call `onCollapsedChange?.(next)`.
- `canMove`: pass `toLane = target.getAttribute('data-lane')` (null for unassigned).

- [ ] **Step 1: Entries and fixtures.** Copy `browser/entries/vue-kanban.js` / `react-kanban.tsx` and their fixtures,
  root id `vl`. State: columns `antre`, `kerja` (limit 2, strict), `selesai`; lanes `budi` "Budi", `sari` "Sari",
  plus a duplicate `{key:'sari', label:'Sari lagi'}`; cards `u` (lane null, antre), `a`,`b` (budi, antre), `c`
  (sari, antre), `x` (lane `zed`, antre — unknown). `move` handler: `cards = applyBoardMove(cards, d, { cardKey, columnOf, withColumn, laneOf, withLane })`.
  `collapsible`, `addable`; Vue binds `v-model:collapsed="collapsed"` with a `window.kanban.collapsed()` reader;
  React passes `collapsed` + `onCollapsedChange={setCollapsed}`. A second, unbound instance `#vl2` (no `collapsed`
  binding, no lanes, `collapsible`) proves the fallback. `canMove: (card, col, lane) => lane === 'sari' && card.key === 'b' ? 'Bravo stays off Sari.' : null`.
  `window.kanban = { grid(), collapsed(), reports }` and `window.reports` as in the 3.30 fixtures.

- [ ] **Step 2: Failing tests** `browser/kanban-lanes.mjs`, exported `kanbanLanesSuite(stack, file)` run for
  `('Vue','vue-kanban-lanes.html')` and `('React','react-kanban-lanes.html')`:
  1. renders lanes: rows `Unassigned`(kit text), `Budi`, `Sari` (first of the duplicate); grid
     `antre/-:u antre/budi:ab antre/sari:c …`; reports exactly: one `lane "zed"`, one `two lanes share the key "sari"`.
  2. a drag from `budi` to `sari` in another column goes through `applyBoardMove` (lane and column updated in state,
     DOM follows), the kit's own DOM move cancelled (`fdy-sort-change` `defaultPrevented` true, as 3.30's test).
  3. `canMove` with `toLane`: menu on b → `Sari` item `aria-disabled` with `Bravo stays off Sari.`; `Budi`→… ok.
  4. collapse: click kerja's button → `window.kanban.collapsed()` = `['kerja']`, header/cells have `data-collapsed`;
     click again → `[]`. On `#vl2` (unbound) click → its header gets `data-collapsed` (local fallback) and no error.
  5. `laneLocked` (toggle via a fixture button `#lock` that flips state): a lane move by `FreedaySortable.refusal` →
     `Alpha cannot change lane.`; root has `data-lane-locked`.
  Also run `node --test browser/kanban.mjs` unchanged (3.30 markup without lanes must not change: `collapsible`
  absent → no `.fdy-board__collapse`).

- [ ] **Step 3: Run** → FAIL. **Step 4: Implement** both wrappers per the rules above. Keep one `layout` computed
  (Vue) / `useMemo` (React) that now also groups by lane: `byCell: Map<string, T[]>` keyed by the cell key string,
  `lanesShown`, `showUnassigned`. Update the header comments. Types in `index.d.ts` files.
  `npm run typecheck:react` must pass.

- [ ] **Step 5: Run** `node tokens/build.mjs && node --test browser/kanban-lanes.mjs browser/kanban.mjs && npm run typecheck:react` → PASS.

- [ ] **Step 6: Commit** `feat(kanban): lanes and collapse in Vue and React FdyKanban`.

---

### Task 6: Blazor `FdyKanban` — lanes and collapse

**Files:**
- Create: `adapters/blazor/FdyKanbanLane.cs` (`public sealed record FdyKanbanLane(string Key, string Label);`)
- Modify: `adapters/blazor/FdyKanban.razor`, `adapters/blazor/FdyKanban.razor.cs`, `adapters/blazor/FdyBoard.cs`
  (add `public sealed record FdyBoardCollapse(string Column, bool Collapsed);`)
- Test: `test/blazor/FdyKanbanTests.cs`, `browser/blazor-server.mjs` (+ its sample app page; find it via
  `grep -rn "FdyKanban" browser/blazor-server* test/` — extend the existing kanban page there)

**Interfaces:**
- Parameters: `Lanes` (`IReadOnlyList<FdyKanbanLane>?`), `LaneOf` (`Func<TCard,string?>?`), `LaneLocked` (bool),
  `ShowUnassigned` (bool), `Collapsible` (bool), `Collapsed` (`IReadOnlyList<string>?`), `CollapsedChanged`
  (`EventCallback<IReadOnlyList<string>>`). `[JSInvokable] HandleCollapse(FdyBoardCollapse detail)`.
- `boardOn` call passes `collapse = nameof(HandleCollapse)`.

Rules: identical DOM to Task 5. Duplicate lane key → `ArgumentException($"FdyKanban: two lanes share the key \"{key}\".", nameof(Lanes))`.
Unknown lane → `Logger.LogWarning("FdyKanban: card {Key} is in lane {Lane}, which is not in Lanes; it is not shown", key, lane)` once.
Cell key: `JsonSerializer.Serialize(new string?[] { col.Key, laneKey })`. Collapse state: `_collapsed` field
initialised from `Collapsed` in `OnParametersSet` when the parameter is not null; `HandleCollapse` computes next,
sets `_collapsed`, `await CollapsedChanged.InvokeAsync(next)`, `StateHasChanged()`.

- [ ] **Step 1: Failing bUnit tests:** lane markup (rows, unassigned row rules, slot/cell attributes, no cell
  `data-label`), duplicate lane throws, unknown lane logged once, `Collapsible` renders regions, `Collapsed` renders
  `data-collapsed` on header/slot/cell/add, `HandleCollapse` raises `CollapsedChanged` with the next list and
  re-renders (unbound: local fallback). One `FdyBoard.ApplyMove` lane overload smoke test via `OnMove` in a host
  component is NOT needed (Task 1 covers it).
- [ ] **Step 2: Blazor Server test** (`browser/blazor-server.mjs`): on the sample page with lanes + `@bind-Collapsed`,
  (a) the menu moves a card to another lane (state applied via `FdyBoard.ApplyMove` lane overload, DOM follows),
  (b) the collapse button collapses a column and the bound list shows it (render the bound list as text on the page).
- [ ] **Step 3: Run** `npm run test:blazor && npm run test:blazor-server` → FAIL, implement, → PASS.
- [ ] **Step 4: Commit** `feat(kanban): lanes and collapse in Blazor FdyKanban`.

---

### Task 7: Docs and WebKit

**Files:**
- Modify: `COMPONENTS.md` (Kanban board section: lanes markup, unassigned lane, lane lock, picker, collapse, the new
  classes, strings table rows, `fdy-board-collapse`; Sortable section: the grid walk and closed lists; FdyKanban
  section: new props in `### Props — \`<FdyKanban>\``, `v-model:collapsed` / `onCollapsedChange` / `@bind-Collapsed`,
  `canMove` third arg, `applyBoardMove` `laneOf`/`withLane`; `FreedayBlazor.boardOn` `collapse`)
- Modify: `webkit/board.spec.mjs` (append: on `vanilla-board-lanes.html`, tap the collapse button collapses kerja,
  tap again expands — real tap via Playwright `tap()`; read the existing spec for its server/fixture idiom)
- Do NOT edit `docs/agent-onboarding.md` unless the typed-wrapper list changes (it does not: `FdyKanban` is already
  listed). State in the report whether the onboarding block changed (expected: no).

- [ ] **Step 1:** Run `node --test test/docs.test.mjs test/css.test.mjs` first → expect FAIL for undocumented
  classes/props if those tests enforce them (they do for wrapper props); write the docs; re-run → PASS.
- [ ] **Step 2:** WebKit spec cannot run locally (CI only): verify syntax with `node --check webkit/board.spec.mjs`;
  it runs on the branch CI in the release task.
- [ ] **Step 3: Commit** `docs(board): swimlanes and collapsible columns`.

---

### Task 8: Release 3.31.0

Follow NEXT-UP.md §9 runbook exactly (the controller does this task, not a subagent):
gates (`node tokens/build.mjs`, `node --test`, `npm run test:browser`, `npm run typecheck:react`,
`npm run test:blazor`, `npm run test:blazor-server`), push branch and watch CI (test + webkit), version stamps,
Indonesian CHANGELOG/HANDOFF/NEXT-UP entries (humanizer), ff-merge to main, tag `v3.31.0`, watch the publish workflow,
confirm `npm view @cahyo-dimas/freeday version` = 3.31.0 and the Pages site, delete the branch, then report and give
the ronda-session block (onboarding block unchanged).
