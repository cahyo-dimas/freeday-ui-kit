# FdyKanban (3.30.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `FdyKanban<T>` (Vue, React, Blazor) over the 3.29 board, a pure `applyBoardMove` helper (JS + C#), status transitions in the board enhancer, and first-refusal-wins in sortable. Release as Freeday 3.30.0.

**Architecture:** Like `FdyChart`, the wrappers render the 3.29 board markup reactively and let `freeday-board.js` + `freeday-sortable.js` do every gesture. The wrapper cancels `fdy-board-move` and re-emits it; the app replaces `cards` (usually through `applyBoardMove`). Rules: `data-transitions` (enhancer, all stacks) and `canMove` (Vue/React, a bubble `fdy-sort-check` listener).

**Tech Stack:** Vanilla ES5 enhancers, Vue 3.5 SFC (`<script setup generic>`), React 19 TSX, Blazor net8.0 RCL, Node `node:test`, Chrome over CDP (`browser/harness.mjs`), esbuild entries, bUnit/xUnit.

**Spec:** `docs/superpowers/specs/2026-12-01-fdykanban-design.md` — read it before your task.

## Global Constraints

- Kit repo root: `/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT` (spaces: quote it). Branch `feat/fdykanban`; commit there; no push/tag until Task 7.
- Target **3.30.0** (minor). Lists and boards without the new features behave exactly as in 3.29.0; `browser/sortable.mjs`, `browser/sortable-group.mjs` stay green and unedited; `browser/board.mjs` gains tests but its existing ones stay green.
- Enhancers: ES5 (`var`, `function`), `'use strict'`, strings in `TEXT` read with `textOf()` (guarded by `test/docs.test.mjs` "the enhancers ship exactly these strings (#006)"); keep non-ASCII characters in existing code exactly (`' '` in `announce`).
- No hex, no px in `src/components/*.css`. No coloured left accent bar.
- Comments in English; release prose (CHANGELOG, HANDOFF, NEXT-UP) Indonesian via `/humanizer:humanizer`.
- Temp files ONLY in `/private/tmp/claude-501/-Users-cahyo-d-kurnianto-Data-Project-Portofolio-keamanan-cluster/03ad31fb-a263-48c1-84db-c419b69a3bb0/scratchpad/`.
- Every new test is shown red (on the base commit or under a mutation) before it is trusted; absence assertions carry a positive observation.
- `node tokens/build.mjs` before browser tests; a skipped browser test is not a pass. `jq` is absent (use python3); keep the laptop awake for `npm run test:browser`.
- Commit messages end with the session's `Co-Authored-By` line.

## File Map

| File | Change | Task |
|---|---|---|
| `adapters/core/board-move.js`, `.d.ts`, `test/board-move.test.mjs` | create | T1 |
| `adapters/vue/index.js`, `adapters/react/index.js`, both `index.d.ts` | export `applyBoardMove` (T1), `FdyKanban` (T3/T4) | T1, T3, T4 |
| `src/freeday-sortable.js` | first refusal wins, `refused` getter | T2 |
| `src/freeday-board.js` | capture listener, transitions, `transitionRefused` | T2 |
| `test/docs.test.mjs` | TEXT table (`transitionRefused`) | T2 |
| `browser/fixtures/vanilla-board.html`, `browser/board.mjs` | transitions / order tests | T2 |
| `adapters/vue/components/FdyKanban.vue`, `browser/entries/vue-kanban.js`, `browser/fixtures/vue-kanban.html`, `browser/kanban.mjs` | create | T3 |
| `adapters/react/components/FdyKanban.tsx`, `browser/entries/react-kanban.tsx`, `browser/fixtures/react-kanban.html` | create; extend `browser/kanban.mjs` | T4 |
| `browser/harness.mjs` | register the two entries | T3, T4 |
| `package.json` | add `browser/kanban.mjs` to `test:browser` (T3); version (T7) | T3, T7 |
| `adapters/blazor/FdyKanban.razor`, `.razor.cs`, `FdyKanbanColumn.cs`, `FdyBoard.cs` (+ `ApplyMove`), `test/blazor/FdyKanbanTests.cs`, `test/blazor/FdyBoardApplyMoveTests.cs` | T5 | T5 |
| `COMPONENTS.md`, `docs/agent-onboarding.md` | T6 | T6 |

---

### Task 1: `applyBoardMove`

**Files:** create `adapters/core/board-move.js`, `adapters/core/board-move.d.ts`, `test/board-move.test.mjs`; modify `adapters/vue/index.js`, `adapters/react/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.d.ts`.

**Interfaces — Produces:** `applyBoardMove<T>(cards: readonly T[], move: FdyBoardMoveDetail, opts: { cardKey(c: T): string; columnOf(c: T): string; withColumn(c: T, column: string): T }): T[]`, exported from `@cahyo-dimas/freeday/vue` and `/react`.

- [ ] **Step 1: Failing unit test** — `test/board-move.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBoardMove } from '../adapters/core/board-move.js';

const opts = {
  cardKey: (c) => c.id,
  columnOf: (c) => c.col,
  withColumn: (c, col) => ({ ...c, col }),
};
const cards = Object.freeze([
  Object.freeze({ id: 'a', col: 'todo' }), Object.freeze({ id: 'b', col: 'todo' }),
  Object.freeze({ id: 'c', col: 'done' }), Object.freeze({ id: 'd', col: 'todo' }),
]);
const lanes = (list) => ['todo', 'done'].map((k) => k + ':' + list.filter((c) => c.col === k).map((c) => c.id).join('')).join(' ');
const mv = (key, fromCol, fromIdx, toCol, toIdx) => ({ key, from: { column: fromCol, lane: null, index: fromIdx }, to: { column: toCol, lane: null, index: toIdx }, order: [], fromOrder: [] });

test('appends to the end of another column', () => {
  assert.equal(lanes(applyBoardMove(cards, mv('a', 'todo', 0, 'done', 1), opts)), 'todo:bd done:ca');
});
test('inserts at the top of a non-empty column', () => {
  assert.equal(lanes(applyBoardMove(cards, mv('d', 'todo', 2, 'done', 0), opts)), 'todo:ab done:dc');
});
test('moves down and up within one column', () => {
  assert.equal(lanes(applyBoardMove(cards, mv('a', 'todo', 0, 'todo', 2), opts)), 'todo:bda done:c');
  assert.equal(lanes(applyBoardMove(cards, mv('d', 'todo', 2, 'todo', 0), opts)), 'todo:dab done:c');
});
test('into an empty column', () => {
  const two = [{ id: 'a', col: 'todo' }, { id: 'b', col: 'todo' }];
  assert.equal(lanes(applyBoardMove(two, mv('b', 'todo', 1, 'done', 0), opts)), 'todo:a done:b');
});
test('calls withColumn only when the column changes, and never mutates its input', () => {
  let calls = 0;
  const counted = { ...opts, withColumn: (c, col) => { calls++; return { ...c, col }; } };
  const same = applyBoardMove(cards, mv('a', 'todo', 0, 'todo', 1), counted);
  assert.equal(calls, 0);
  assert.equal(same.find((c) => c.id === 'a'), cards[0], 'the same object when only the order changes');
  applyBoardMove(cards, mv('a', 'todo', 0, 'done', 0), counted);
  assert.equal(calls, 1);
  assert.equal(lanes(cards), 'todo:abd done:c', 'input untouched');
});
test('an unknown key is a TypeError that names it', () => {
  assert.throws(() => applyBoardMove(cards, mv('zz', 'todo', 0, 'done', 0), opts), (e) => e instanceof TypeError && /"zz"/.test(e.message));
});
```

- [ ] **Step 2:** `node --test test/board-move.test.mjs` → fails (module not found).

- [ ] **Step 3: Implement** — `adapters/core/board-move.js`:

```js
// Freeday, kanban move as data (pure, zero dependencies).
//
// FdyKanban emits `move` and never changes the cards itself: the app's array is the only truth.
// Turning the event into the next array is easy to get wrong (an index is relative to the
// destination column, not the array), so it is written once, here, and Blazor's
// FdyBoard.ApplyMove mirrors it case for case.

/**
 * The cards after `move`: a new array, the input untouched.
 *
 * @template T
 * @param {readonly T[]} cards the app's cards, in display order
 * @param {{ key: string, to: { column: string, index: number } }} move the `move` event's detail
 * @param {{ cardKey: (c: T) => string, columnOf: (c: T) => string, withColumn: (c: T, column: string) => T }} opts
 * @returns {T[]}
 * @throws {TypeError} when no card has the moved key
 */
export function applyBoardMove(cards, move, opts) {
  const at = cards.findIndex((c) => opts.cardKey(c) === move.key);
  if (at === -1) throw new TypeError(`applyBoardMove: no card has the key "${move.key}".`);
  const card = cards[at];
  const moved = opts.columnOf(card) === move.to.column ? card : opts.withColumn(card, move.to.column);
  const rest = cards.filter((_, i) => i !== at);
  const inColumn = rest.filter((c) => opts.columnOf(c) === move.to.column);
  const before = inColumn[move.to.index];
  const insertAt = before === undefined ? rest.length : rest.indexOf(before);
  return [...rest.slice(0, insertAt), moved, ...rest.slice(insertAt)];
}
```

Note: when appending to a column whose last card is not the array's last element, `rest.length` puts the card at the array end; filtered by column it is still last. That is the contract (order within each column), tested above.

`adapters/core/board-move.d.ts`:

```ts
// Types for the kanban move helper (adapters/core/board-move.js).
import type { FdyBoardMoveDetail } from '../vue/index';

/** The cards after a `move`: a new array, the input untouched. Throws TypeError for an unknown key. */
export declare function applyBoardMove<T>(
  cards: readonly T[],
  move: FdyBoardMoveDetail,
  opts: { cardKey: (card: T) => string; columnOf: (card: T) => string; withColumn: (card: T, column: string) => T },
): T[];
```

If importing the type from `../vue/index` creates a cycle the React typecheck rejects, declare the move parameter structurally instead (`{ key: string; to: { column: string; index: number } }`) and say so.

Exports: add `export { applyBoardMove } from '../core/board-move.js';` to `adapters/vue/index.js` and `adapters/react/index.js` (after `singleRow`), and `export { applyBoardMove } from '../core/board-move';` with a one-line doc comment to both `index.d.ts`.

- [ ] **Step 4:** `node --test test/board-move.test.mjs && node --test && npm run typecheck:react` → pass.
- [ ] **Step 5:** Mutation: make the function always append (`insertAt = rest.length`) → the top-insert and up-move tests fail; restore. Commit `feat(core): applyBoardMove, a kanban move as data`.

---

### Task 2: Enhancer — first refusal wins, capture-phase board rules, status transitions

**Files:** modify `src/freeday-sortable.js`, `src/freeday-board.js`, `test/docs.test.mjs`, `browser/fixtures/vanilla-board.html` (only if a test needs a new fixture element; prefer setting attributes in the test), `browser/board.mjs`.

**Interfaces — Produces:** `fdy-sort-check` detail gains `refused: boolean` (read-only); `refuse()` keeps the first reason. Board reads `data-transitions` on `.fdy-board`; new TEXT key `transitionRefused: '{label} cannot go from {from} to {to}.'`.

- [ ] **Step 1: Failing tests** — append to `browser/board.mjs` (uses the existing fixture: columns antre[a,b,c] → dikerjakan[d] (limit 2 strict) → qc[q] (limit 1) → selesai[]):

```js
test('transitions: a column may send cards only where the board says, by pointer, keyboard, move() and the menu', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.evalJS(`document.getElementById('board').setAttribute('data-transitions', JSON.stringify({ antre: ['dikerjakan'] }))`);
    const a = await at(p, '#mA', 0.5, 0.5);
    const selesai = await at(p, '#selesai', 0.5, 0.5);
    let pill = '';
    await p.dragFromTo(a.x, a.y, selesai.x, selesai.y, async () => { pill = await p.evalJS(`(document.querySelector('.fdy-sortable__refusal:not([hidden])') || {}).textContent || ''`); });
    assert.equal(pill, 'Alpha cannot go from Antre to Selesai.');
    assert.equal(await p.evalJS('window.lanes()'), START);
    assert.equal(await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('qc'), 0)`), false);
    assert.equal(await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 0)`), true, 'the allowed target still works');
    const reorder = await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="c"]'), document.getElementById('antre'), 0)`);
    assert.equal(reorder, true, 'a reorder within a restricted column is always allowed');
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    const items = await json(p, `Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).map(i => [i.textContent, i.getAttribute('aria-disabled')])`);
    assert.deepEqual(items.find(([t]) => t === 'Selesai'), ['Selesai', 'true'], 'the menu lists Selesai as closed');
    await p.pressKey('Escape');
  });
});

test('transitions: invalid JSON is reported once and the board fails closed', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const r = await json(p, `(() => {
      const seen = []; const orig = window.reportError; window.reportError = (e) => seen.push(e.name + ': ' + e.message);
      document.getElementById('board').setAttribute('data-transitions', '{antre: [');
      const first = FreedaySortable.move(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'), 0);
      const second = FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 0);
      window.reportError = orig;
      return { seen, first, second };
    })()`);
    assert.deepEqual([r.first, r.second], [false, false], 'every cross-column move refused');
    assert.equal(r.seen.length, 1, 'reported once');
    assert.match(r.seen[0], /^TypeError: .*data-transitions/);
  });
});

test('rule order: the first refusal wins, and later listeners see refused', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const r = await json(p, `(() => {
      const b = document.getElementById('board');
      const seen = [];
      /* Registered BEFORE nothing else: still runs after the board's capture listener. */
      b.addEventListener('fdy-sort-check', (e) => { seen.push(e.detail.refused); e.detail.refuse('Late rule.'); });
      b.setAttribute('data-transitions', JSON.stringify({ antre: ['dikerjakan'] }));
      const reason = FreedaySortable.refusal(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'));
      const free = FreedaySortable.refusal(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('dikerjakan'));
      return { reason, free, seen };
    })()`);
    assert.equal(r.reason, 'Alpha cannot go from Antre to Selesai.', 'transitions beat a later listener');
    assert.equal(r.free, 'Late rule.', 'where the board allows it, the later rule speaks');
    assert.deepEqual(r.seen, [true, false]);
  });
});
```

Add `'transitionRefused: '{label} cannot go from {from} to {to}.','` to the `'freeday-board.js'` entry of the TEXT table in `test/docs.test.mjs`.

- [ ] **Step 2:** Rebuild, run `node --test browser/board.mjs` → the three new tests fail; `node --test test/docs.test.mjs` fails on the TEXT table.

- [ ] **Step 3: Sortable** — in `verdict()` replace the `refuse` line with a first-wins closure and a `refused` getter:

```js
    var reason = null;
    var detail = {
      key: keyOf(g.item, fromOf(g)),
      fromList: listKey(g.source),
      toList: listKey(dest),
      /* The first refusal stands: rules run in a fixed order (the board's in the capture phase), and
         the reason shown is the first rule's. */
      refuse: function (why) {
        if (reason !== null) return;
        reason = typeof why === 'string' && why !== '' ? why : refusedText(g, dest);
      }
    };
    Object.defineProperty(detail, 'refused', { enumerable: true, get: function () { return reason !== null; } });
    dest.dispatchEvent(new CustomEvent('fdy-sort-check', { bubbles: true, cancelable: false, detail: detail }));
```

(keep the existing lines around it: the attribute read before, `g.verdicts.push` after).

- [ ] **Step 4: Board** — add `transitionRefused: '{label} cannot go from {from} to {to}.'` to `TEXT`. Replace the `fdy-sort-check` listener with a capture-phase one that runs transitions, then the strict limit:

```js
    /* Board rules, in the capture phase so they run before any listener an app or wrapper adds on
       or above the board, whatever order they were added in: transitions first, then the strict
       WIP limit. refuse() keeps the first reason. */
    board.addEventListener('fdy-sort-check', function (e) {
      var to = e.target;
      if (!to.matches || !to.matches(CELL) || to.closest(BOARD) !== board) return;
      var column = to.getAttribute('data-column');
      var from = cellByKey(board, e.detail.fromList);
      if (from === null || from.getAttribute('data-column') === column) return;
      var fromColumn = from.getAttribute('data-column');
      var allowedTo = transitionsOf(board);
      if (allowedTo === BROKEN || (allowedTo !== null && Object.prototype.hasOwnProperty.call(allowedTo, fromColumn) && allowedTo[fromColumn].indexOf(column) === -1)) {
        var fromHead = headOf(board, fromColumn), toHead = headOf(board, column);
        var card = cardOf(board, e.detail.key);
        e.detail.refuse(textOf(board, 'transitionRefused', {
          label: card !== null ? cardLabel(card) : e.detail.key,
          from: fromHead !== null ? columnLabel(fromHead) : fromColumn,
          to: toHead !== null ? columnLabel(toHead) : column
        }));
        return;
      }
      var head = headOf(board, column);
      if (head === null || !head.hasAttribute('data-limit-strict')) return;
      var limit = limitOf(head);
      if (limit === null) return;
      var count = countOf(board, column);
      if (count >= limit) e.detail.refuse(textOf(board, 'full', { column: columnLabel(head), count: String(count), limit: String(limit) }));
    }, true);
```

`cardOf` in this file takes a node, not a key: add a small `cardByKey(board, key)` next to `cellByKey` (a card in any of this board's cells whose `data-key === key`) and use it above instead of `cardOf(board, e.detail.key)`.

Add, near the other module helpers:

```js
  var BROKEN = {};
  /* The board's status map, parsed when the attribute changes: null for none, BROKEN for invalid
     JSON (reported once per value; the board then refuses every cross-column move: a broken
     workflow rule fails closed). */
  function transitionsOf(board) {
    var raw = board.getAttribute('data-transitions');
    if (raw === null || raw === '') return null;
    if (board._fdyTransitionsRaw === raw) return board._fdyTransitions;
    board._fdyTransitionsRaw = raw;
    try {
      var parsed = JSON.parse(raw);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object of column → columns');
      board._fdyTransitions = parsed;
    } catch (err) {
      board._fdyTransitions = BROKEN;
      report(new TypeError('Freeday board "' + board.getAttribute('data-fdy-board') + '": data-transitions is not valid (' + err.message + '); every move between columns is refused until it is.'));
    }
    return board._fdyTransitions;
  }
```

If `freeday-board.js` has no `report()` yet, add the same one sortable uses (`window.reportError` else `setTimeout` throw). Expando properties on the element are acceptable here (the board is the kit's own root); if a reviewer objects, a `WeakMap` is the alternative.

- [ ] **Step 5:** Rebuild; `node --test browser/board.mjs browser/sortable.mjs browser/sortable-group.mjs` and `node --test` → all pass. Mutations: drop `, true` (capture) → the rule-order test fails; make `refuse` last-wins → it fails; restore. Commit `feat(board): status transitions, and the first refusal wins`.

---

### Task 3: Vue `FdyKanban`

**Files:** create `adapters/vue/components/FdyKanban.vue`, `browser/entries/vue-kanban.js`, `browser/fixtures/vue-kanban.html`, `browser/kanban.mjs`; modify `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `browser/harness.mjs` (`buildEntries`), `package.json` (`test:browser`: add `browser/kanban.mjs` after `browser/board.mjs`).

**Interfaces — Consumes:** `applyBoardMove` (T1), `refused` + capture-phase rules (T2), `useFreeday`. **Produces:** `FdyKanban` (default export), `FdyKanbanColumn` type.

- [ ] **Step 1: The component** — `adapters/vue/components/FdyKanban.vue`:

```vue
<script setup lang="ts" generic="T">
import { computed, ref, useId } from 'vue';
import { useFreeday } from '../useFreeday.js';
import type { FdyBoardMoveDetail, FdyBoardOpenDetail, FdyBoardAddDetail } from '../index';

// A Vue wrapper over the kit's board (freeday-board.js on freeday-sortable.js), like FdyChart over
// its renderer: the gestures, menu, counts and limits are the enhancers', reviewed once. This
// renders the board markup from props and cancels every move, so the DOM changes only when the
// app replaces `cards` (applyBoardMove does the arithmetic). Needs `import '@cahyo-dimas/freeday'`
// once at app entry. Give it an aria-label (it falls through to the root).

export interface FdyKanbanColumn { key: string; label: string; limit?: number; strict?: boolean }

const props = defineProps<{
  columns: ReadonlyArray<FdyKanbanColumn>;
  cards: ReadonlyArray<T>;
  cardKey: (card: T) => string;
  columnOf: (card: T) => string;
  label: (card: T) => string;
  transitions?: Readonly<Record<string, ReadonlyArray<string>>>;
  canMove?: (card: T, toColumn: string) => string | null;
  addable?: boolean;
}>();

const emit = defineEmits<{
  move: [detail: FdyBoardMoveDetail];
  open: [detail: FdyBoardOpenDetail];
  add: [detail: FdyBoardAddDetail];
}>();

defineSlots<{ card?: (scope: { card: T }) => unknown }>();

const root = ref<HTMLElement | null>(null);
useFreeday(root);
const group = 'fdy-kanban-' + useId();
const transitionsJson = computed(() => (props.transitions ? JSON.stringify(props.transitions) : undefined));

/* Reported once per key per instance: a computed re-runs on every change, and one bad record must
   not blank the board, so it is neither thrown nor repeated. */
const reported = new Set<string>();
function report(id: string, message: string): void {
  if (reported.has(id)) return;
  reported.add(id);
  const err = new TypeError('FdyKanban: ' + message);
  if (typeof window.reportError === 'function') window.reportError(err);
  else setTimeout(() => { throw err; }, 0);
}

const layout = computed(() => {
  const byColumn = new Map<string, T[]>(props.columns.map((c) => [c.key, [] as T[]]));
  const byKey = new Map<string, T>();
  for (const card of props.cards) {
    const key = props.cardKey(card);
    if (byKey.has(key)) { report('dup:' + key, `two cards share the key "${key}"; only the first is shown.`); continue; }
    const column = byColumn.get(props.columnOf(card));
    if (column === undefined) { report('col:' + key, `card "${key}" is in column "${props.columnOf(card)}", which is not in columns; it is not shown.`); continue; }
    byKey.set(key, card);
    column.push(card);
  }
  return { byColumn, byKey };
});

function onMove(e: Event): void {
  e.preventDefault();
  emit('move', (e as CustomEvent<FdyBoardMoveDetail>).detail);
}
function onOpen(e: Event): void { emit('open', (e as CustomEvent<FdyBoardOpenDetail>).detail); }
function onAdd(e: Event): void { emit('add', (e as CustomEvent<FdyBoardAddDetail>).detail); }
function onCheck(e: Event): void {
  if (!props.canMove) return;
  const detail = (e as CustomEvent<{ key: string; refused: boolean; refuse: (reason: string) => void }>).detail;
  if (detail.refused) return;
  const toColumn = (e.target as HTMLElement).getAttribute('data-column');
  const card = layout.value.byKey.get(detail.key);
  if (toColumn === null || card === undefined) return;
  const reason = props.canMove(card, toColumn);
  if (reason !== null) detail.refuse(reason);
}
</script>

<template>
  <div ref="root" class="fdy-board" role="group" :data-fdy-board="group" :data-transitions="transitionsJson"
       @fdy-board-move="onMove" @fdy-board-open="onOpen" @fdy-board-add="onAdd" @fdy-sort-check="onCheck">
    <div v-for="col in columns" :key="col.key" class="fdy-board__col">
      <header class="fdy-board__head" :data-column="col.key" :data-label="col.label"
              :data-limit="col.limit" :data-limit-strict="col.strict ? '' : undefined">
        <span class="fdy-board__title">{{ col.label }}</span>
        <span class="fdy-board__count"></span>
      </header>
      <ul class="fdy-board__cell fdy-sortable" :data-fdy-sortable="group" data-fdy-sort-whole
          :data-key="col.key" :data-column="col.key" :data-label="col.label">
        <li v-for="card in layout.byColumn.get(col.key)" :key="cardKey(card)" class="fdy-board__card"
            :data-key="cardKey(card)" :data-label="label(card)">
          <button class="fdy-board__open" type="button">{{ label(card) }}</button>
          <slot name="card" :card="card" />
          <span class="fdy-board__actions">
            <button class="fdy-sortable__handle" type="button">
              <svg class="fdy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg>
            </button>
            <button class="fdy-board__menu" type="button">
              <svg class="fdy-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg>
            </button>
          </span>
        </li>
      </ul>
      <div v-if="addable" class="fdy-board__add" :data-column="col.key"></div>
    </div>
  </div>
</template>
```

Check `useId` exists in the repo's Vue (3.5: yes). If the docs test's `vueProps` regex trips on `ReadonlyArray<…>` or function types, adjust the declaration layout (one prop per line, two-space indent), never the test.

Exports: `export { default as FdyKanban } from './components/FdyKanban.vue';` in `adapters/vue/index.js`; in `adapters/vue/index.d.ts` declare the component like `FdyTable` is declared there (read it first and mirror its generic form), plus `export interface FdyKanbanColumn { key: string; label: string; limit?: number; strict?: boolean }`.

- [ ] **Step 2: Entry + fixture** — `browser/entries/vue-kanban.js`:

```js
// A Vue app on FdyKanban: it applies moves with applyBoardMove, refuses one by canMove and one by
// transitions, opens and adds, and carries one bad record (unknown column) and one duplicate key.
import { createApp, h, ref } from 'vue';
import { FdyKanban, applyBoardMove } from '../../adapters/vue/index.js';

const columns = [{ key: 'antre', label: 'Antre' }, { key: 'kerja', label: 'Dikerjakan' }, { key: 'qc', label: 'QC', limit: 1, strict: true }, { key: 'selesai', label: 'Selesai' }];
const cards = ref([
  { id: 'a', title: 'Alpha', status: 'antre', estimated: true },
  { id: 'b', title: 'Bravo', status: 'antre', estimated: false },
  { id: 'c', title: 'Charlie', status: 'kerja', estimated: true },
  { id: 'x', title: 'Ghost', status: 'arsip', estimated: true },
  { id: 'a', title: 'Alpha again', status: 'selesai', estimated: true },
]);
const opts = { cardKey: (c) => c.id, columnOf: (c) => c.status, withColumn: (c, status) => ({ ...c, status }) };
window.kanban = { opened: [], added: [], lanes: () => columns.map((c) => c.key + ':' + cards.value.filter((x) => x.status === c.key && !(x.id === 'a' && x.title === 'Alpha again')).map((x) => x.id).join('')).join(' ') };

createApp({
  setup() {
    return () => h(FdyKanban, {
      'aria-label': 'Servis', id: 'vk', columns, cards: cards.value, cardKey: opts.cardKey, columnOf: opts.columnOf, label: (c) => c.title,
      transitions: { antre: ['kerja'], kerja: ['qc', 'antre'], qc: ['selesai', 'kerja'] },
      canMove: (c, to) => (to === 'qc' && !c.estimated ? `${c.title} has not been estimated.` : null),
      addable: true,
      onMove: (m) => { cards.value = applyBoardMove(cards.value, m, opts); },
      onOpen: (d) => window.kanban.opened.push(d.key),
      onAdd: (d) => window.kanban.added.push(d),
    }, { card: ({ card }) => h('span', { class: 'fdy-board__meta', 'data-test': 'body-' + card.id }, card.estimated ? 'estimated' : 'not estimated') });
  },
}).mount('#app');
```

Note the duplicate `'a'` is the 5th record; `lanes()` excludes it so the assertions read the rendered state of real cards. `browser/fixtures/vue-kanban.html`:

```html
<!doctype html>
<meta charset="utf-8">
<title>fixture: a Vue app on FdyKanban</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<div id="app"></div>
<script>window.reports = []; window.reportError = function (e) { window.reports.push(e.message); };</script>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-kanban.js"></script>
```

Register `join(HERE, 'entries', 'vue-kanban.js'),` in `buildEntries` (after `vue-board.js`).

- [ ] **Step 3: Tests** — `browser/kanban.mjs` (header comment like `browser/board.mjs`; helpers `fixture`, `skip`, `json`, `at`, `before(buildEntries)` copied from it). A `suite(name, file)` helper so Task 4 reuses the same cases for React:

```js
const DOM = (p) => json(p, `['antre','kerja','qc','selesai'].map(k => k + ':' + Array.from(document.querySelectorAll('#vk .fdy-board__cell[data-column="' + k + '"] > li')).map(l => l.dataset.key).join('')).join(' ')`);

export function kanbanSuite(stack, file) {
  const ready = async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('window.kanban && document.querySelector("#vk[data-fdy-board-ready]") && document.querySelector("#vk .fdy-board__cell[data-column=selesai][data-fdy-sortable-ready]")');
  };

  test(`${stack}: renders columns, cards per column, the slot body, a kit-filled add region, and reports each bad record once`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await DOM(p), 'antre:ab kerja:c qc: selesai:', 'the duplicate key and the unknown column are not shown');
      assert.equal(await p.evalJS(`document.querySelector('#vk [data-test="body-b"]').textContent`), 'not estimated');
      assert.equal(await p.axName('#vk li[data-key="a"] .fdy-board__open'), 'Alpha');
      await p.waitFor(`document.querySelector('#vk .fdy-board__add[data-column="antre"] .fdy-board__add-open')`);
      assert.equal(await p.evalJS(`document.getElementById('vk').getAttribute('role')`), 'group');
      assert.equal(await p.evalJS(`document.getElementById('vk').getAttribute('aria-label')`), 'Servis');
      const reports = await json(p, 'window.reports');
      assert.equal(reports.filter((m) => /two cards share the key "a"/.test(m)).length, 1);
      assert.equal(reports.filter((m) => /"x" is in column "arsip"/.test(m)).length, 1);
    });
  });

  test(`${stack}: a drag moves the card through applyBoardMove; the kit moved nothing itself; focus and counts follow`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.prevented = []; document.addEventListener('fdy-sort-change', (e) => window.prevented.push(e.defaultPrevented))`);
      const a = await at(p, '#vk li[data-key="a"] .fdy-board__meta', 0.5, 0.5);
      const kerja = await at(p, '#vk .fdy-board__cell[data-column="kerja"]', 0.5, 0.9);
      await p.dragFromTo(a.x, a.y, kerja.x, kerja.y);
      await p.waitFor(`window.kanban.lanes() === 'antre:b kerja:ca qc: selesai:'`);
      assert.equal(await DOM(p), 'antre:b kerja:ca qc: selesai:');
      assert.deepEqual(await json(p, 'window.prevented'), [true], 'the wrapper cancelled the sort change');
      await p.waitFor(`Array.from(document.querySelectorAll('#vk .fdy-board__count')).map(c => c.textContent).join(',') === '1,2,0 / 1,0'`);

      /* Focus follows the card through a framework re-render: menu-move Bravo to Dikerjakan. */
      await p.evalJS(`window.oldGrip = document.querySelector('#vk li[data-key="b"] .fdy-sortable__handle'); document.querySelector('#vk li[data-key="b"] .fdy-board__menu').focus()`);
      await p.pressEnter();
      await p.pressKey('ArrowDown');
      await p.pressEnter();
      await p.waitFor(`window.kanban.lanes() === 'antre: kerja:cab qc: selesai:'`);
      await p.waitFor(`(() => { const a = document.activeElement; return a && a.matches('#vk li[data-key="b"] .fdy-sortable__handle') && a.isConnected && a !== window.oldGrip; })()`);
    });
  });

  test(`${stack}: canMove and transitions refuse with their reasons; the rule order holds`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const r = await json(p, `(() => {
        const b = document.querySelector('#vk li[data-key="b"]'), c = document.querySelector('#vk li[data-key="c"]');
        const cell = (k) => document.querySelector('#vk .fdy-board__cell[data-column="' + k + '"]');
        return {
          bToSelesai: FreedaySortable.refusal(b, cell('selesai')),
          bToKerja: FreedaySortable.refusal(b, cell('kerja')),
          cToQc: FreedaySortable.refusal(c, cell('qc')),
        };
      })()`);
      assert.equal(r.bToSelesai, 'Bravo cannot go from Antre to Selesai.', 'transitions speak before canMove');
      assert.equal(r.bToKerja, null);
      assert.equal(r.cToQc, null, 'Charlie is estimated');
      await p.evalJS(`FreedaySortable.move(document.querySelector('#vk li[data-key="b"]'), document.querySelector('#vk .fdy-board__cell[data-column="kerja"]'), 0)`);
      await p.waitFor(`window.kanban.lanes() === 'antre:a kerja:bc qc: selesai:'`);
      const reason = await p.evalJS(`FreedaySortable.refusal(document.querySelector('#vk li[data-key="b"]'), document.querySelector('#vk .fdy-board__cell[data-column="qc"]'))`);
      assert.equal(reason, 'Bravo has not been estimated.', 'canMove refuses where the board allows');
    });
  });

  test(`${stack}: open and add are re-emitted with their details`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#vk li[data-key="a"] .fdy-board__open');
      assert.deepEqual(await json(p, 'window.kanban.opened'), ['a']);
      await p.clickCenter('#vk .fdy-board__add[data-column="kerja"] .fdy-board__add-more');
      assert.deepEqual(await json(p, 'window.kanban.added'), [{ column: 'kerja', lane: null, title: null }]);
    });
  });
}

kanbanSuite('Vue', 'vue-kanban.html');
```

The focus check above is weak; replace it with the 3.29 pattern: after a menu move (focus `#vk li[data-key="b"] .fdy-board__menu`, `pressEnter`, choose Dikerjakan with ArrowDown + Enter), `waitFor` that `document.activeElement` is the grip of the re-rendered card `b` and is a different, connected node from the grip captured before the move.

- [ ] **Step 4:** Rebuild; `node --test browser/kanban.mjs` → RED first (before the component exists the entry fails to build: record that), then GREEN. Mutations: drop `e.preventDefault()` in `onMove` → the `prevented` assertion fails; make `onCheck` ignore `canMove`'s result and always `refuse('X')` → the `bToKerja === null` assertion fails; restore. `node --test` (docs: `FdyKanban` needs a Props table → expected to FAIL until Task 6; note it and proceed; Task 6 fixes it). Commit `feat(vue): FdyKanban over the board`.

---

### Task 4: React `FdyKanban`

**Files:** create `adapters/react/components/FdyKanban.tsx`, `browser/entries/react-kanban.tsx`, `browser/fixtures/react-kanban.html`; modify `adapters/react/index.js`, `adapters/react/index.d.ts`, `browser/harness.mjs`, `browser/kanban.mjs` (add `kanbanSuite('React', 'react-kanban.html');`).

**Interfaces — Consumes:** T1–T3 (`kanbanSuite`, same fixture contract: root id `vk`, `window.kanban`, `window.reports`).

- [ ] **Step 1: The component** — `adapters/react/components/FdyKanban.tsx`:

```tsx
import { useEffect, useId, useMemo, useRef, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';
import type { FdyBoardMoveDetail, FdyBoardOpenDetail, FdyBoardAddDetail } from '../index';

// A React wrapper over the kit's board (freeday-board.js on freeday-sortable.js), like FdyChart
// over its renderer. Every move is cancelled: the DOM changes only when the app replaces `cards`
// (applyBoardMove does the arithmetic). Needs `import '@cahyo-dimas/freeday'` once at app entry.

export interface FdyKanbanColumn { key: string; label: string; limit?: number; strict?: boolean }

export interface FdyKanbanProps<T> {
  columns: ReadonlyArray<FdyKanbanColumn>;
  cards: ReadonlyArray<T>;
  cardKey: (card: T) => string;
  columnOf: (card: T) => string;
  label: (card: T) => string;
  renderCard?: (card: T) => ReactNode;
  transitions?: Readonly<Record<string, ReadonlyArray<string>>>;
  canMove?: (card: T, toColumn: string) => string | null;
  addable?: boolean;
  onMove?: (detail: FdyBoardMoveDetail) => void;
  onOpen?: (detail: FdyBoardOpenDetail) => void;
  onAdd?: (detail: FdyBoardAddDetail) => void;
  'aria-label': string;
  id?: string;
}

function reportOnce(seen: Set<string>, id: string, message: string): void {
  if (seen.has(id)) return;
  seen.add(id);
  const err = new TypeError('FdyKanban: ' + message);
  if (typeof window.reportError === 'function') window.reportError(err);
  else setTimeout(() => { throw err; }, 0);
}

export function FdyKanban<T>(props: FdyKanbanProps<T>): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const group = 'fdy-kanban-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reported = useRef(new Set<string>());
  const latest = useRef(props);
  latest.current = props;

  const layout = useMemo(() => {
    const byColumn = new Map<string, T[]>(props.columns.map((c) => [c.key, [] as T[]]));
    const byKey = new Map<string, T>();
    for (const card of props.cards) {
      const key = props.cardKey(card);
      if (byKey.has(key)) { reportOnce(reported.current, 'dup:' + key, `two cards share the key "${key}"; only the first is shown.`); continue; }
      const column = byColumn.get(props.columnOf(card));
      if (column === undefined) { reportOnce(reported.current, 'col:' + key, `card "${key}" is in column "${props.columnOf(card)}", which is not in columns; it is not shown.`); continue; }
      byKey.set(key, card);
      column.push(card);
    }
    return { byColumn, byKey };
  }, [props.columns, props.cards, props.cardKey, props.columnOf]);
  const byKey = useRef(layout.byKey);
  byKey.current = layout.byKey;

  /* Custom DOM events: React has no synthetic handlers for them, so they are native listeners that
     read the latest props through a ref. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onMove = (e: Event): void => { e.preventDefault(); latest.current.onMove?.((e as CustomEvent<FdyBoardMoveDetail>).detail); };
    const onOpen = (e: Event): void => { latest.current.onOpen?.((e as CustomEvent<FdyBoardOpenDetail>).detail); };
    const onAdd = (e: Event): void => { latest.current.onAdd?.((e as CustomEvent<FdyBoardAddDetail>).detail); };
    const onCheck = (e: Event): void => {
      const canMove = latest.current.canMove;
      if (!canMove) return;
      const detail = (e as CustomEvent<{ key: string; refused: boolean; refuse: (reason: string) => void }>).detail;
      if (detail.refused) return;
      const toColumn = (e.target as HTMLElement).getAttribute('data-column');
      const card = byKey.current.get(detail.key);
      if (toColumn === null || card === undefined) return;
      const reason = canMove(card, toColumn);
      if (reason !== null) detail.refuse(reason);
    };
    el.addEventListener('fdy-board-move', onMove);
    el.addEventListener('fdy-board-open', onOpen);
    el.addEventListener('fdy-board-add', onAdd);
    el.addEventListener('fdy-sort-check', onCheck);
    return () => {
      el.removeEventListener('fdy-board-move', onMove);
      el.removeEventListener('fdy-board-open', onOpen);
      el.removeEventListener('fdy-board-add', onAdd);
      el.removeEventListener('fdy-sort-check', onCheck);
    };
  }, []);

  return (
    <div ref={root} id={props.id} className="fdy-board" role="group" aria-label={props['aria-label']} data-fdy-board={group}
         data-transitions={props.transitions ? JSON.stringify(props.transitions) : undefined}>
      {props.columns.map((col) => (
        <div key={col.key} className="fdy-board__col">
          <header className="fdy-board__head" data-column={col.key} data-label={col.label}
                  data-limit={col.limit} data-limit-strict={col.strict ? '' : undefined}>
            <span className="fdy-board__title">{col.label}</span>
            <span className="fdy-board__count" />
          </header>
          <ul className="fdy-board__cell fdy-sortable" data-fdy-sortable={group} data-fdy-sort-whole=""
              data-key={col.key} data-column={col.key} data-label={col.label}>
            {(layout.byColumn.get(col.key) ?? []).map((card) => (
              <li key={props.cardKey(card)} className="fdy-board__card" data-key={props.cardKey(card)} data-label={props.label(card)}>
                <button className="fdy-board__open" type="button">{props.label(card)}</button>
                {props.renderCard ? props.renderCard(card) : null}
                <span className="fdy-board__actions">
                  <button className="fdy-sortable__handle" type="button">
                    <svg className="fdy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg>
                  </button>
                  <button className="fdy-board__menu" type="button">
                    <svg className="fdy-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg>
                  </button>
                </span>
              </li>
            ))}
          </ul>
          {props.addable ? <div className="fdy-board__add" data-column={col.key} /> : null}
        </div>
      ))}
    </div>
  );
}
```

Read `adapters/react/useFreeday.js` and `FdyChart.tsx` first; match how React wrappers pass `data-fdy-text-*` (if FdyChart spreads unknown props, add `...rest` handling the same way; if not, document `data-fdy-text-*` via a `texts?: Record<string, string>` prop ONLY if an existing React wrapper does that — otherwise leave it out and say so). `data-key` and `data-fdy-sort-whole=""` must render as attributes (React passes `data-*` through).

Exports: `export { FdyKanban } from './components/FdyKanban.tsx';` and in `index.d.ts` `export { FdyKanban, type FdyKanbanProps, type FdyKanbanColumn } from './components/FdyKanban';`.

- [ ] **Step 2: Entry + fixture** — `browser/entries/react-kanban.tsx` mirrors `vue-kanban.js` exactly (same columns, cards incl. the bad records, transitions, canMove, addable, `window.kanban`), with `useState` for cards and `renderCard={(card) => <span className="fdy-board__meta" data-test={'body-' + card.id}>{card.estimated ? 'estimated' : 'not estimated'}</span>}`, `id="vk"`, `aria-label="Servis"`. Fixture `browser/fixtures/react-kanban.html` = the Vue one with `react-kanban.js`. Register the entry in `buildEntries`.

- [ ] **Step 3:** Rebuild; `node --test browser/kanban.mjs` (Vue + React suites) green; `npm run typecheck:react` clean. Mutation: drop `e.preventDefault()` in React `onMove` → the React `prevented` assertion fails; restore. Commit `feat(react): FdyKanban over the board`.

---

### Task 5: Blazor `FdyKanban` and `FdyBoard.ApplyMove`

**Files:** create `adapters/blazor/FdyKanban.razor`, `adapters/blazor/FdyKanban.razor.cs`, `adapters/blazor/FdyKanbanColumn.cs`, `test/blazor/FdyKanbanTests.cs`, `test/blazor/FdyBoardApplyMoveTests.cs`; modify `adapters/blazor/FdyBoard.cs` (add the static class).

**Interfaces — Consumes:** `FreedayBlazor.boardOn(board, ref, { move, open, add })` (3.29), records `FdyBoardMove`, `FdyBoardPlace`, `FdyBoardOpen`, `FdyBoardAdd`, `FreedayComponentBase<TSelf>`.

- [ ] **Step 1: ApplyMove, test first** — `test/blazor/FdyBoardApplyMoveTests.cs` with the same six cases as `test/board-move.test.mjs` (a record `Card(string Id, string Col)`; lanes helper; `ArgumentException` naming the key for an unknown key; `withColumn` call count; input list unchanged). Then in `adapters/blazor/FdyBoard.cs`:

```cs
/// <summary>Kanban moves as data, mirroring <c>applyBoardMove</c> in the JS adapters case for case.</summary>
public static class FdyBoard
{
    /// <summary>The cards after <paramref name="move"/>: a new list, the input untouched. The moved card
    /// gets <paramref name="withColumn"/> only when its column changes, and lands at
    /// <c>move.To.Index</c> among the destination column's other cards.</summary>
    /// <exception cref="ArgumentException">No card has <c>move.Key</c>.</exception>
    public static IReadOnlyList<T> ApplyMove<T>(IReadOnlyList<T> cards, FdyBoardMove move,
        Func<T, string> cardKey, Func<T, string> columnOf, Func<T, string, T> withColumn)
    {
        int at = -1;
        for (int i = 0; i < cards.Count; i++) if (cardKey(cards[i]) == move.Key) { at = i; break; }
        if (at == -1) throw new ArgumentException($"FdyBoard.ApplyMove: no card has the key \"{move.Key}\".", nameof(move));
        T card = cards[at];
        T moved = columnOf(card) == move.To.Column ? card : withColumn(card, move.To.Column);
        List<T> rest = cards.Where((_, i) => i != at).ToList();
        List<T> inColumn = rest.Where(c => columnOf(c) == move.To.Column).ToList();
        int insertAt = move.To.Index < inColumn.Count ? rest.IndexOf(inColumn[move.To.Index]) : rest.Count;
        rest.Insert(insertAt, moved);
        return rest;
    }
}
```

`rest.IndexOf` uses `Equals`; for record types with value equality two equal cards could collide — use reference identity: find the index by scanning `rest` with `ReferenceEquals` when `T` is a reference type, or carry indices (`rest` as a list of original indices). Implement it with indices to be safe for any `T`; keep the semantics.

- [ ] **Step 2: Component** — `adapters/blazor/FdyKanbanColumn.cs`:

```cs
namespace Freeday.Blazor;

/// <summary>A board column: its key (what <c>ColumnOf</c> returns), its label, and an optional WIP limit
/// (<see cref="Strict"/> refuses cards over it; otherwise the count only warns).</summary>
public sealed record FdyKanbanColumn(string Key, string Label, int? Limit, bool Strict);
```

No default parameter values (the owner's rule): callers write `new("antre", "Antre", null, false)`.

`adapters/blazor/FdyKanban.razor`:

```razor
@namespace Freeday.Blazor
@typeparam TCard
@inherits FreedayComponentBase<FdyKanban<TCard>>

@* The kit's board (freeday-board.js on freeday-sortable.js) does every gesture. Unlike the other
   Blazor wrappers this one is NOT render-once: the cards are Blazor's, keyed, and the enhancers only
   observe the DOM. Every move is cancelled in JS (FreedayBlazor.boardOn) and raised as OnMove; the
   app replaces Cards (FdyBoard.ApplyMove). *@
<div @ref="Root" class="fdy-board" role="group" aria-label="@AriaLabel" data-fdy-board="@_group"
     data-transitions="@TransitionsJson" @attributes="AdditionalAttributes">
    @foreach (FdyKanbanColumn col in Columns)
    {
        <div @key="col.Key" class="fdy-board__col">
            <header class="fdy-board__head" data-column="@col.Key" data-label="@col.Label"
                    data-limit="@col.Limit" data-limit-strict="@(col.Strict ? "" : null)">
                <span class="fdy-board__title">@col.Label</span>
                <span class="fdy-board__count"></span>
            </header>
            <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="@_group" data-fdy-sort-whole=""
                data-key="@col.Key" data-column="@col.Key" data-label="@col.Label">
                @foreach (TCard card in CardsIn(col.Key))
                {
                    <li @key="CardKey(card)" class="fdy-board__card" data-key="@CardKey(card)" data-label="@Label(card)">
                        <button class="fdy-board__open" type="button">@Label(card)</button>
                        @if (CardTemplate is not null) { @CardTemplate(card) }
                        <span class="fdy-board__actions">
                            <button class="fdy-sortable__handle" type="button"><svg class="fdy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg></button>
                            <button class="fdy-board__menu" type="button"><svg class="fdy-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg></button>
                        </span>
                    </li>
                }
            </ul>
            @if (Addable) { <div class="fdy-board__add" data-column="@col.Key"></div> }
        </div>
    }
</div>
```

`adapters/blazor/FdyKanban.razor.cs`:

```cs
using System.Text.Json;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.Logging;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A kanban board over the kit's board enhancer. Cards are yours: handle <see cref="OnMove"/>
/// and replace <see cref="Cards"/> (usually with <see cref="FdyBoard.ApplyMove"/>).</summary>
public partial class FdyKanban<TCard>
{
    [Parameter, EditorRequired] public IReadOnlyList<FdyKanbanColumn> Columns { get; set; } = Array.Empty<FdyKanbanColumn>();
    [Parameter, EditorRequired] public IReadOnlyList<TCard> Cards { get; set; } = Array.Empty<TCard>();
    [Parameter, EditorRequired] public Func<TCard, string> CardKey { get; set; } = default!;
    [Parameter, EditorRequired] public Func<TCard, string> ColumnOf { get; set; } = default!;
    [Parameter, EditorRequired] public Func<TCard, string> Label { get; set; } = default!;
    [Parameter, EditorRequired] public string AriaLabel { get; set; } = "";
    [Parameter] public RenderFragment<TCard>? CardTemplate { get; set; }
    [Parameter] public IReadOnlyDictionary<string, IReadOnlyList<string>>? Transitions { get; set; }
    [Parameter] public bool Addable { get; set; }
    [Parameter] public EventCallback<FdyBoardMove> OnMove { get; set; }
    [Parameter] public EventCallback<FdyBoardOpen> OnOpen { get; set; }
    [Parameter] public EventCallback<FdyBoardAdd> OnAdd { get; set; }
    [Parameter(CaptureUnmatchedValues = true)] public IReadOnlyDictionary<string, object>? AdditionalAttributes { get; set; }

    [Inject] private ILogger<FdyKanban<TCard>> Logger { get; set; } = default!;

    private readonly string _group = "fdy-kanban-" + Guid.NewGuid().ToString("N");
    private readonly HashSet<string> _reported = new();
    private Dictionary<string, List<TCard>> _byColumn = new();
    private int _token;

    private string? TransitionsJson => Transitions is null ? null : JsonSerializer.Serialize(Transitions);

    protected override void OnParametersSet()
    {
        _byColumn = Columns.ToDictionary(c => c.Key, _ => new List<TCard>());
        HashSet<string> seen = new();
        foreach (TCard card in Cards)
        {
            string key = CardKey(card);
            if (!seen.Add(key)) { WarnOnce("dup:" + key, "two cards share the key {Key}; only the first is shown", key, ""); continue; }
            string column = ColumnOf(card);
            if (!_byColumn.TryGetValue(column, out List<TCard>? list)) { WarnOnce("col:" + key, "card {Key} is in column {Column}, which is not in Columns; it is not shown", key, column); continue; }
            list.Add(card);
        }
    }

    private void WarnOnce(string id, string template, string key, string column)
    {
        if (!_reported.Add(id)) return;
        Logger.LogWarning("FdyKanban: " + template, key, column);
    }

    private IReadOnlyList<TCard> CardsIn(string column) => _byColumn.TryGetValue(column, out List<TCard>? list) ? list : Array.Empty<TCard>();

    protected override async ValueTask OnHydratedAsync()
    {
        _token = await JS.InvokeAsync<int>("FreedayBlazor.boardOn", Root, Self,
            new { move = nameof(HandleMove), open = nameof(HandleOpen), add = nameof(HandleAdd) });
    }

    /// <summary>New columns are new sortable cells: re-run the (idempotent) hydration after every
    /// render, not only the first.</summary>
    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!firstRender) await JS.InvokeVoidAsync("FreedayBlazor.initAll", Root);
    }

    protected override async ValueTask CleanupAsync()
    {
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
    }

    [JSInvokable] public Task HandleMove(FdyBoardMove detail) => OnMove.InvokeAsync(detail);
    [JSInvokable] public Task HandleOpen(FdyBoardOpen detail) => OnOpen.InvokeAsync(detail);
    [JSInvokable] public Task HandleAdd(FdyBoardAdd detail) => OnAdd.InvokeAsync(detail);
}
```

The logging template with an unused `{Column}` placeholder for the dup case is clumsy: use two message templates (two `LogWarning` calls) instead of one generic helper with a dummy argument. Read `FreedayComponentBase.OnAfterRenderAsync` (it is `protected override async Task`); if overriding it is not possible as written, add a protected virtual hook to the base instead and say so.

- [ ] **Step 3: bUnit** — `test/blazor/FdyKanbanTests.cs` (pattern: `test/blazor/FdyValuePushTests.cs`; `JSInterop.Mode = Loose`; register logging with a capturing logger provider, or `Services.AddSingleton<ILoggerFactory>(…)`):
  1. renders one `.fdy-board__col` per column, cards in their column by `ColumnOf` and in `Cards` order, the `CardTemplate` body, `data-transitions` JSON equal to the serialized map, add regions only when `Addable`, `role="group"` and `aria-label`;
  2. an unknown column and a duplicate key: not rendered, each logged once across two re-renders;
  3. `HandleMove`/`HandleOpen`/`HandleAdd` raise `OnMove`/`OnOpen`/`OnAdd` with the same record;
  4. after a parameter change that adds a column, `FreedayBlazor.initAll` was invoked again (JSInterop invocations).

- [ ] **Step 4:** `npm run test:blazor` → green; show the ApplyMove and FdyKanban tests red first (build error before the types exist is acceptable RED for the first; for FdyKanban run once with `OnParametersSet` grouping disabled to see test 1 fail). Commit `feat(blazor): FdyKanban and FdyBoard.ApplyMove`.

---

### Task 6: Docs

**Files:** `COMPONENTS.md`, `docs/agent-onboarding.md`.

- [ ] Add a `## Kanban (typed) — \`FdyKanban\`` section after the board section, containing:
  - what it is (the board, rendered from props; enhancer import required like `FdyChart`);
  - `### Props — \`<FdyKanban>\`` table with the header row `| Prop | Type | What it does |` and one row per prop declared in `FdyKanban.vue` and `FdyKanbanProps` (the docs test compares both directions): `columns`, `cards`, `cardKey`, `columnOf`, `label`, `transitions`, `canMove`, `addable`, `renderCard` (React), `onMove`/`onOpen`/`onAdd` (React), `aria-label`, `id` (React) — whatever the files actually declare;
  - events `move`/`open`/`add` (and their React/Blazor names); the slot / `renderCard` / `CardTemplate`;
  - `applyBoardMove` with a Vue example (move straight away) and an example that saves first; Blazor `FdyBoard.ApplyMove`;
  - the rule order (attribute → transitions → strict WIP → `canMove`), first refusal wins;
  - bad records reported once and not shown; focus after a slow save.
- [ ] In the board section, document `data-transitions` (shape, unrestricted absent columns, reorder always allowed, invalid JSON fails closed and is reported) and the `transitionRefused` string (`data-fdy-text-transition-refused`); in the Sortable section, `refused` and first-wins on `fdy-sort-check`.
- [ ] `docs/agent-onboarding.md`: add `FdyKanban` to the typed-wrapper list (line ~38) and to the `FdyChart` exception sentence (line ~51: both need the enhancer import); add a "Recent additions" row.
- [ ] `node --test` (docs tests green incl. Props) and `npm run typecheck:react`. Commit `docs: FdyKanban, transitions, and applyBoardMove`.

---

### Task 7: Release 3.30.0

Per `NEXT-UP.md` §9: full gates (`node tokens/build.mjs && node --test`, `npm run typecheck:react`, `npm run test:blazor`, `caffeinate -i npm run test:browser`); push the branch and see CI (test + webkit) green; `npm version 3.30.0 --no-git-tag-version` and the stamps (`git grep -n '3\.29\.0' -- . ':!CHANGELOG.md' ':!docs/superpowers'`); CHANGELOG `## [3.30.0]` (Indonesian: Added FdyKanban ×3, applyBoardMove/ApplyMove, data-transitions; Changed: `refuse()` first-wins (one-line note: a single rule behaves as before); Catatan: the onboarding block changed, so apps replace their CLAUDE.md block; tests and their red evidence); HANDOFF paragraph; NEXT-UP (§1 next = 3.31 lanes and collapse; §5 row 1); all via `/humanizer:humanizer`; commit, ff-merge to `main`, tag `v3.30.0`, push with tags, watch `publish.yml`, confirm npm `3.30.0`, delete the branch.
