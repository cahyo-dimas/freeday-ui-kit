# Kanban Board (3.29.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a kanban board layer (`.fdy-board`, `freeday-board.js`) on top of the 3.28 sortable-groups contract: whole-card drag (mouse and touch), one `fdy-board-move` event in columns, WIP limits, a "Move to…" menu, add-card, a Blazor bridge. Release as Freeday 3.29.0.

**Architecture:** Every board cell is a 3.28 sortable list in the board's group, so dragging, lifting, refusal, `move()`, auto-scroll and focus are reused. `freeday-sortable.js` gains an opt-in whole-card mode (`data-fdy-sort-whole`) and a public `refusal()`. A new vanilla enhancer `freeday-board.js` adds counts, limits, the event bridge, the menu and the add region; it never creates cards and never writes inside app-rendered DOM except the two kit-owned regions.

**Tech Stack:** Vanilla ES5 IIFE enhancers, token CSS, Node `node:test` + Chrome over CDP (`browser/harness.mjs`), Playwright WebKit (`webkit/`), Vue 3 via esbuild entries, .NET 8 xUnit.

**Spec:** `docs/superpowers/specs/2026-11-27-kanban-board-design.md` (read §3–§8 and §11 before Task 1). Background: `docs/superpowers/specs/2026-11-27-sortable-groups-design.md`.

## Global Constraints

- Kit repo root: `/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT` (spaces: quote it). Paths below are relative to it.
- Work on branch `feat/kanban-board`; commit there; no push, no tag until Task 10.
- Target **3.29.0** (minor, additive). Ungrouped and grouped sortable lists without `data-fdy-sort-whole` behave exactly as in 3.28.0; `browser/sortable.mjs` and `browser/sortable-group.mjs` stay green and unedited.
- Enhancers: ES5 (`var`, `function`, no arrows/`let`/`const`), `'use strict'`, every user-facing string in the file's `TEXT` table read with `textOf()` (guarded by `test/docs.test.mjs` "the enhancers ship exactly these strings (#006)"). Strings default to English.
- CSS: tokens only (semantic tier `--color-*`), no hex, no `px` in `src/components/*.css`; AA contrast light and dark; **no coloured left accent bar** on any state. JS may set `style.x = n + 'px'`.
- The kit never writes inside app-rendered DOM except `.fdy-board__count` and `.fdy-board__add` (kit-owned, rendered empty by the app) and attributes on app elements (`aria-*`, `data-fdy-sort-grab`), the same precedent as sortable's handle `aria-label`. Menus and live regions live in `<body>`.
- Keep every non-ASCII character in existing code exactly as is (`announce()` in sortable must keep `' '`). Do not retype lines you are not changing.
- `node tokens/build.mjs` writes `dist/` (committed). Run before browser tests. A "skipped" browser test is not a pass.
- `jq` is not installed (use `python3`). macOS has no `timeout`. Keep the laptop awake for `npm run test:browser`.
- Comments in English; docs prose (CHANGELOG, HANDOFF, NEXT-UP) in Indonesian through `/humanizer:humanizer`.
- Commit messages end with the session's `Co-Authored-By` line.

## File Map

| File | Change | Responsibility |
|---|---|---|
| `src/freeday-sortable.js` | extend (T1, T2) | whole-card drag, touch long-press, click swallow, `refusal()` |
| `src/components/sortable.css` | extend (T1) | whole-card user-select / touch-callout |
| `browser/harness.mjs` | add `touchDrag` (T2), register Vue entry (T6) | test driver |
| `src/freeday-board.js` | create (T3), extend (T4, T5) | the board enhancer |
| `src/components/board.css` | create (T3), extend (T4, T5) | board layout and states |
| `src/freeday-unhydrated.js` | add board row (T3) | first-interaction warning table |
| `browser/fixtures/vanilla-board.html` | create (T1), extend (T3–T5) | plain-HTML board |
| `browser/board.mjs` | create (T1), extend (T2–T5, T6, T7) | CDP spec |
| `browser/entries/vue-board.js`, `browser/fixtures/vue-board.html` | create (T6) | Vue consumer |
| `adapters/blazor/freeday-blazor.js`, `adapters/blazor/FdyBoard.cs`, `test/blazor/FdyBoardTests.cs`, `browser/fixtures/blazor-board.html` | T7 | Blazor bridge |
| `webkit/board.spec.mjs` | create (T8) | WebKit mouse drag + tap |
| `adapters/vue/index.d.ts`, `adapters/react/index.d.ts`, `COMPONENTS.md`, `docs/index.html`, `test/docs.test.mjs` | T3 (TEXT table), T9 | types, contract, demo |
| `package.json`, `CHANGELOG.md`, `HANDOFF.md`, `NEXT-UP.md`, version stamps | T10 | release |

---

### Task 1: Sortable whole-card drag (mouse) and `refusal()`

**Files:**
- Modify: `src/freeday-sortable.js`
- Modify: `src/components/sortable.css` (append)
- Create: `browser/fixtures/vanilla-board.html`
- Create: `browser/board.mjs`
- Modify: `package.json` (`test:browser` list: add `browser/board.mjs` after `browser/sortable-group.mjs`)

**Interfaces:**
- Produces in `freeday-sortable.js`: `data-fdy-sort-whole` mode; `data-fdy-sort-grab` marks a button inside an item that may start a whole-card drag; module `var press` (pending press), closure `beginWholeDrag(x, y)`; `drag.whole: boolean`; public `FreedaySortable.refusal(item: Element, toList: Element): string | null`.
- Produces fixture globals (used by every later task): `window.lanes()`, `window.events` (array of `{type, detail}` for `fdy-board-move`, `fdy-board-open`, `fdy-board-add`, `fdy-sort-change`), `window.live()` (all live regions' text joined by ` | `), `window.counts()`.

- [ ] **Step 1: Create the fixture**

`browser/fixtures/vanilla-board.html` — the board markup of spec §3, four columns. In Task 1 there is no `freeday-board.js` yet; the cells already carry `data-fdy-sort-whole` and the open buttons already carry `data-fdy-sort-grab` (Task 3 makes the board add that attribute itself).

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday — kanban board, raw path</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<script src="../../dist/freeday.js" defer></script>
</head>
<body>
<div class="fdy-board" id="board" data-fdy-board="servis">
  <div class="fdy-board__col">
    <header class="fdy-board__head" data-column="antre" data-label="Antre"><span class="fdy-board__title">Antre</span><span class="fdy-board__count"></span></header>
    <ul class="fdy-board__cell fdy-sortable" id="antre" data-fdy-sortable="servis" data-fdy-sort-whole data-key="antre" data-column="antre" data-label="Antre">
      <li class="fdy-board__card" data-key="a" data-label="Alpha"><button class="fdy-board__open" type="button" id="oA" data-fdy-sort-grab>Alpha</button><span class="fdy-board__meta" id="mA">B 1111 AA</span><span class="fdy-board__actions"><button class="fdy-sortable__handle" type="button" id="hA">≡</button><button class="fdy-board__menu" type="button" id="uA">⋮</button></span></li>
      <li class="fdy-board__card" data-key="b" data-label="Bravo"><button class="fdy-board__open" type="button" id="oB" data-fdy-sort-grab>Bravo</button><span class="fdy-board__meta" id="mB">D 2222 BB</span><label class="fdy-board__meta"><input type="checkbox" id="xB"> urgent</label><span class="fdy-board__actions"><button class="fdy-sortable__handle" type="button" id="hB">≡</button><button class="fdy-board__menu" type="button" id="uB">⋮</button></span></li>
      <li class="fdy-board__card" data-key="c" data-label="Charlie"><button class="fdy-board__open" type="button" id="oC" data-fdy-sort-grab>Charlie</button><span class="fdy-board__meta" id="mC">F 3333 CC</span><a class="fdy-board__meta" id="lC" href="#c">invoice</a><span class="fdy-board__actions"><button class="fdy-sortable__handle" type="button" id="hC">≡</button><button class="fdy-board__menu" type="button" id="uC">⋮</button></span></li>
    </ul>
    <div class="fdy-board__add" id="addAntre" data-column="antre"></div>
  </div>
  <div class="fdy-board__col">
    <header class="fdy-board__head" data-column="dikerjakan" data-label="Dikerjakan" data-limit="2" data-limit-strict><span class="fdy-board__title">Dikerjakan</span><span class="fdy-board__count"></span></header>
    <ul class="fdy-board__cell fdy-sortable" id="dikerjakan" data-fdy-sortable="servis" data-fdy-sort-whole data-key="dikerjakan" data-column="dikerjakan" data-label="Dikerjakan">
      <li class="fdy-board__card" data-key="d" data-label="Delta"><button class="fdy-board__open" type="button" id="oD" data-fdy-sort-grab>Delta</button><span class="fdy-board__actions"><button class="fdy-sortable__handle" type="button" id="hD">≡</button><button class="fdy-board__menu" type="button" id="uD">⋮</button></span></li>
    </ul>
    <div class="fdy-board__add" data-column="dikerjakan"></div>
  </div>
  <div class="fdy-board__col">
    <header class="fdy-board__head" data-column="qc" data-label="QC" data-limit="1"><span class="fdy-board__title">QC</span><span class="fdy-board__count"></span></header>
    <ul class="fdy-board__cell fdy-sortable" id="qc" data-fdy-sortable="servis" data-fdy-sort-whole data-key="qc" data-column="qc" data-label="QC">
      <li class="fdy-board__card" data-key="q" data-label="Quebec"><button class="fdy-board__open" type="button" id="oQ" data-fdy-sort-grab>Quebec</button><span class="fdy-board__actions"><button class="fdy-sortable__handle" type="button" id="hQ">≡</button><button class="fdy-board__menu" type="button" id="uQ">⋮</button></span></li>
    </ul>
    <div class="fdy-board__add" data-column="qc"></div>
  </div>
  <div class="fdy-board__col">
    <header class="fdy-board__head" data-column="selesai" data-label="Selesai"><span class="fdy-board__title">Selesai</span><span class="fdy-board__count"></span></header>
    <ul class="fdy-board__cell fdy-sortable" id="selesai" data-fdy-sortable="servis" data-fdy-sort-whole data-key="selesai" data-column="selesai" data-label="Selesai"></ul>
    <div class="fdy-board__add" data-column="selesai"></div>
  </div>
</div>
<script>
  var LANES = ['antre', 'dikerjakan', 'qc', 'selesai'];
  window.lanes = function () {
    return LANES.map(function (id) { return id + ':' + Array.from(document.getElementById(id).children).map(function (li) { return li.dataset.key; }).join(''); }).join(' ');
  };
  window.counts = function () {
    return Array.from(document.querySelectorAll('#board .fdy-board__head')).map(function (h) { return h.dataset.column + '=' + h.querySelector('.fdy-board__count').textContent; }).join(' ');
  };
  window.live = function () {
    return Array.from(document.querySelectorAll('body > .fdy-visually-hidden[aria-live]')).map(function (r) { return r.textContent.trim(); }).filter(Boolean).join(' | ');
  };
  window.events = [];
  ['fdy-board-move', 'fdy-board-open', 'fdy-board-add', 'fdy-sort-change'].forEach(function (type) {
    document.addEventListener(type, function (e) { window.events.push({ type: type, detail: JSON.parse(JSON.stringify(e.detail)) }); });
  });
</script>
</body>
</html>
```

- [ ] **Step 2: Write the failing spec (Task 1 cases)**

`browser/board.mjs`:

```js
/* Browser regression spec, the kanban board (spec docs/superpowers/specs/2026-11-27-kanban-board-design.md).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 * Mouse drags and touches are real CDP input: a whole-card drag lives or dies on the engine's own
 * click, focus and touch-action behaviour, which synthetic events skip. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
before(async () => {
  if (skip === false) await buildEntries();
});

/* A point inside `sel` at fractions of its box. */
const at = async (p, sel, fx, fy) => json(p, `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
  return { x: Math.round(r.x + r.width * ${fx}), y: Math.round(r.y + r.height * ${fy}) }; })()`);
const board = async (p) => {
  await p.setViewport(1280, 800);
  await p.waitFor('document.readyState === "complete" && window.FreedaySortable && document.querySelector("#antre[data-fdy-sortable-ready]")');
};
const START = 'antre:abc dikerjakan:d qc:q selesai:';
const ofType = (p, type) => json(p, `window.events.filter(e => e.type === ${JSON.stringify(type)}).map(e => e.detail)`);

test('whole card: a mouse drag from the card surface moves it; a press without travel moves nothing', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await at(p, '#selesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:d qc:q selesai:a', 'dragged by its body, not its grip');
    await p.clickCenter('#mB');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:d qc:q selesai:a', 'a click on the card surface is not a move');
  });
});

test('whole card: a drag can start on the title button, and the click that ends it is swallowed', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.evalJS(`window.clicks = 0; document.getElementById('board').addEventListener('click', e => { if (e.target.closest('.fdy-board__open')) window.clicks++; })`);
    const from = await p.centerXY('#oA');
    const to = await at(p, '#antre > li[data-key="c"]', 0.5, 0.8);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bca dikerjakan:d qc:q selesai:');
    assert.equal(await p.evalJS('window.clicks'), 0, 'the click after a drag never reaches the title');
    await p.clickCenter('#oB');
    assert.equal(await p.evalJS('window.clicks'), 1, 'a plain click on the title still goes through');
  });
});

test('whole card: a press on a checkbox, a link, or the menu button does not start a drag', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const to = await at(p, '#selesai', 0.5, 0.5);
    for (const sel of ['#xB', '#lC', '#uA']) {
      const from = await p.centerXY(sel);
      await p.dragFromTo(from.x, from.y, to.x, to.y);
    }
    assert.equal(await p.evalJS('window.lanes()'), START);
  });
});

test('refusal() answers for a refusing attribute, a check listener, and an unreachable list, moving nothing', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const r = await json(p, `(() => {
      const a = document.querySelector('#antre > li[data-key="a"]');
      document.getElementById('qc').setAttribute('data-fdy-sort-refuse', 'QC is closed.');
      const h = (e) => { if (e.detail.toList === 'selesai') e.detail.refuse('Not yet.'); };
      document.addEventListener('fdy-sort-check', h);
      const solo = document.createElement('ul'); solo.setAttribute('data-fdy-sortable', ''); document.body.appendChild(solo); FreedaySortable.initAll(solo);
      const out = [FreedaySortable.refusal(a, document.getElementById('dikerjakan')), FreedaySortable.refusal(a, document.getElementById('qc')),
        FreedaySortable.refusal(a, document.getElementById('selesai')), FreedaySortable.refusal(a, solo), FreedaySortable.refusal(a, document.getElementById('antre'))];
      document.removeEventListener('fdy-sort-check', h);
      return out;
    })()`);
    assert.deepEqual([r[0], r[1], r[2], r[4]], [null, 'QC is closed.', 'Not yet.', null]);
    assert.match(r[3], /does not take Alpha\.$/, 'an unreachable list answers with the kit’s refused string');
    assert.equal(await p.evalJS('window.lanes()'), START, 'asking moved nothing');
    const bad = await p.evalJS(`(() => { try { FreedaySortable.refusal(document.body, document.getElementById('qc')); return 'no error'; } catch (e) { return e.name; } })()`);
    assert.equal(bad, 'TypeError');
  });
});
```

The solo list has no `data-label`, so the kit's `refused` string reads `" does not take Alpha."` with
an empty list name; the regex checks the part that matters.

Add `browser/board.mjs` to `test:browser` in `package.json`.

- [ ] **Step 3: Run, confirm red**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs`
Expected: 4 failing (no drag from the card body; `FreedaySortable.refusal is not a function`).

- [ ] **Step 4: Implement whole-card drag (mouse) and `refusal()`**

In `src/freeday-sortable.js`:

(a) Add near the other constants:

```js
  var WHOLE = 'data-fdy-sort-whole';
  var GRAB = 'data-fdy-sort-grab';
  var SLOP_PX = 6;
  /* Controls inside an item keep their own press: only these, or a button marked data-fdy-sort-grab,
     can begin a whole-item drag when they are the thing pressed. */
  var OWN_PRESS = 'a[href],input,select,textarea,[contenteditable]:not([contenteditable="false"]),button,[role="button"]';
```

(b) Add before `move()`:

```js
  /* The guard move() and refusal() share: both take an item of a sortable list and a sortable list. */
  function sortableArgs(item, toList, who) {
    var source = item && item.parentElement;
    if (!source || !source.matches || !source.matches(LIST)) throw new TypeError('FreedaySortable.' + who + ': the item is not a child of a [data-fdy-sortable] list.');
    if (!toList || !toList.matches || !toList.matches(LIST)) throw new TypeError('FreedaySortable.' + who + ': toList is not a [data-fdy-sortable] list.');
  }

  /* Why `toList` would refuse `item`, or null when it would take it: its refuse attribute, the app's
     fdy-sort-check, or the kit's `refused` string for a list that cannot take the item at all. A
     fresh gesture each call; nothing moves. A "Move to…" menu asks this to say, before anything is
     chosen, why a column is closed. */
  function refusal(item, toList) {
    sortableArgs(item, toList, 'refusal');
    var g = gestureFor(item);
    if (toList === g.source) return null;
    if (!reachable(g, toList)) return refusedText(g, toList);
    var range = arrivalRange(toList);
    if (range.lo > range.hi) return refusedText(g, toList);
    return verdict(g, toList);
  }
```

and in `move()` replace its two `throw` lines with `sortableArgs(item, toList, 'move');` (keep the index check and everything else). Export: `window.FreedaySortable = { init: initSortable, initAll: initAll, move: move, refusal: refusal };`, and add `refusal(item, toList)` to the header comment's `Exposes` line.

(c) Inside `initSortable`, after `var drag = null;`, add the pending press and the whole-drag start:

```js
    /* A press on an item of a whole-item list, not yet a drag: it becomes one past SLOP_PX of travel. */
    var press = null;

    function beginWholeDrag(x, y) {
      var p = press;
      press = null;
      p.item.setPointerCapture(p.id);
      drag = { g: gestureFor(p.item), started: true, list: null, slot: null, x: x, y: y, raf: 0, told: [], whole: true };
      p.item.classList.add('is-dragging');
      root.classList.add('is-sorting');
      document.addEventListener('keydown', onEscape, true);
      track();
    }
    /* A drag that travelled ends with a click on whatever it was released over, often the card's own
       title: drop that one click, before it reaches the app. */
    function swallowNextClick() {
      var drop = function (e) { e.stopPropagation(); e.preventDefault(); root.removeEventListener('click', drop, true); };
      root.addEventListener('click', drop, true);
      setTimeout(function () { root.removeEventListener('click', drop, true); }, 0);
    }
```

In `end(apply)`, after `root.classList.remove('is-sorting');` add:

```js
      if (d.whole) swallowNextClick();
```

(d) Replace the `pointerdown` listener with:

```js
    root.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || disabled(root)) return;
      var handle = e.target.closest ? e.target.closest(HANDLE) : null;
      if (handle && root.contains(handle)) {
        var item = itemOf(root, handle);
        if (!item) return;
        if (lift !== null) cancelLift();
        e.preventDefault();
        handle.focus();
        handle.setPointerCapture(e.pointerId);
        drag = { g: gestureFor(item), started: false, list: null, slot: null, x: e.clientX, y: e.clientY, raf: 0, told: [], whole: false };
        document.addEventListener('keydown', onEscape, true);
        return;
      }
      if (!root.hasAttribute(WHOLE)) return;
      var card = itemOf(root, e.target);
      if (card === null || card.hasAttribute('data-fdy-sort-fixed')) return;
      var control = e.target.closest(OWN_PRESS);
      if (control !== null && card.contains(control) && !control.hasAttribute(GRAB)) return;
      if (lift !== null) cancelLift();
      /* No preventDefault: a press that never travels is a click, and it keeps the click and focus
         the engine would give it. */
      press = { item: card, id: e.pointerId, x: e.clientX, y: e.clientY };
    });
```

(e) Replace the `pointermove` listener with:

```js
    root.addEventListener('pointermove', function (e) {
      if (press !== null && e.pointerId === press.id) {
        if (Math.abs(e.clientX - press.x) <= SLOP_PX && Math.abs(e.clientY - press.y) <= SLOP_PX) return;
        beginWholeDrag(e.clientX, e.clientY);
        autoScroll();
        return;
      }
      if (drag === null) return;
      /* No travel threshold for the handle: a press that never leaves its own row resolves to
         to === from, which allowed() refuses, so a click on the handle cannot reorder anything. */
      if (!drag.started) {
        drag.started = true;
        drag.g.item.classList.add('is-dragging');
        root.classList.add('is-sorting');
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      track();
      autoScroll();
    });
```

(f) Replace the `pointerup` / `pointercancel` listeners with:

```js
    root.addEventListener('pointerup', function () { press = null; end(true); });
    root.addEventListener('pointercancel', function () { press = null; end(false); });
```

(g) In the `click` (lift) listener the guard `drag !== null` stays as is.

- [ ] **Step 5: CSS**

Append to `src/components/sortable.css`:

```css
/* Whole-item drag: pressing an item must not start a text selection or, on iOS, the long-press
 * callout. The item's own controls keep their behaviour. */
.fdy-sortable[data-fdy-sort-whole] > *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}
.fdy-sortable[data-fdy-sort-whole] > :not([data-fdy-sort-fixed]){cursor:grab;}
.fdy-sortable[data-fdy-sort-whole].is-sorting > *{cursor:grabbing;}
```

- [ ] **Step 6: Run, confirm green**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs browser/sortable.mjs browser/sortable-group.mjs && node --test`
Expected: board 4/4, sortable 5/5, sortable-group 17/17, unit all pass.

- [ ] **Step 7: Commit**

```bash
git add src/freeday-sortable.js src/components/sortable.css dist browser/fixtures/vanilla-board.html browser/board.mjs package.json
git commit -m "feat(sortable): drag a whole item, and ask refusal() before moving"
```

---

### Task 2: Touch press-and-hold

**Files:**
- Modify: `src/freeday-sortable.js`
- Modify: `browser/harness.mjs` (add `touchDrag`)
- Modify: `browser/board.mjs` (append)

**Interfaces:**
- Consumes: `press`, `beginWholeDrag`, `end` (Task 1).
- Produces: harness `p.touchDrag(x1, y1, x2, y2, holdMs)`; sortable `HOLD_MS = 250`.

- [ ] **Step 1: Harness helper**

In `browser/harness.mjs`, next to `dragFromTo`, add and export through the `fn({ ... })` object:

```js
    /* A finger: press at (x1,y1), hold `holdMs`, slide to (x2,y2) in steps, lift. Real touch input
       through CDP with touch emulation on, so the engine applies touch-action and scrolls the page
       for a swipe exactly as it would for a finger, which synthetic TouchEvents never do. */
    const touchDrag = async (x1, y1, x2, y2, holdMs) => {
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
      await sleep(holdMs);
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const x = Math.round(x1 + ((x2 - x1) * i) / steps), y = Math.round(y1 + ((y2 - y1) * i) / steps);
        await cmd('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
        await sleep(16);
      }
      await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(80);
    };
```

Before relying on it, verify in a scratch probe (not committed) that on a page with a `pointerdown` logger, `touchDrag` reports `pointerType === 'touch'`, and that a quick `touchDrag` with `holdMs` 0 over a horizontally scrollable element changes its `scrollLeft`. If CDP touch does not scroll, record that in the report and keep only the assertions that do not depend on scrolling (the "moves nothing" half of the swipe test still holds).

- [ ] **Step 2: Write the failing tests**

Append to `browser/board.mjs`:

```js
test('touch: press-and-hold then drag moves a card; a quick swipe moves nothing', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await p.setViewport(390, 800);
    await p.waitFor('document.readyState === "complete" && document.querySelector("#antre[data-fdy-sortable-ready]")');
    /* A phone-width board scrolls sideways; Antre's last card and Dikerjakan's top are both on screen. */
    const from = await at(p, '#mA', 0.5, 0.5);
    const swipeTo = { x: from.x - 200, y: from.y + 4 };
    const before = await p.evalJS(`document.getElementById('board').scrollLeft`);
    await p.touchDrag(from.x, from.y, swipeTo.x, swipeTo.y, 0);
    assert.equal(await p.evalJS('window.lanes()'), START, 'a swipe is a scroll, never a drag');
    const after = await p.evalJS(`document.getElementById('board').scrollLeft`);
    assert.ok(after > before, `the board scrolled under the swipe (scrollLeft ${before} → ${after})`);

    await p.evalJS(`document.getElementById('board').scrollLeft = 0`);
    const a = await at(p, '#mA', 0.5, 0.5);
    const below = await at(p, '#antre > li[data-key="c"]', 0.5, 0.85);
    await p.touchDrag(a.x, a.y, below.x, below.y, 400);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bca dikerjakan:d qc:q selesai:', 'held, then dragged: the card moved');
  });
});
```

- [ ] **Step 3: Run, confirm red**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs`
Expected: the new test fails (the held drag moves nothing, or the swipe is treated as a drag).

- [ ] **Step 4: Implement**

In `src/freeday-sortable.js`, add the constant `var HOLD_MS = 250;` next to `SLOP_PX`, and a module-level scroll blocker:

```js
  /* Once a held touch has become a drag, every touchmove of that gesture is cancelled, so the engine
     never starts a pan and never sends pointercancel. Non-passive by necessity. */
  function blockScroll(e) {
    if (e.cancelable) e.preventDefault();
  }
```

In `initSortable`:

- In the `pointerdown` whole-card branch, replace the `press = {...};` line with:

```js
      press = { item: card, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', timer: 0 };
      if (press.touch) {
        var held = press;
        held.timer = setTimeout(function () {
          if (press !== held) return;
          beginWholeDrag(held.x, held.y);
          document.addEventListener('touchmove', blockScroll, { passive: false });
          if (navigator.vibrate) navigator.vibrate(10);
        }, HOLD_MS);
      }
```

- In `pointermove`, inside the `press !== null` branch, before `beginWholeDrag`, add the touch rule:

```js
        if (press.touch) {
          /* Travel before the hold completes is a scroll: let the engine have it. */
          clearTimeout(press.timer);
          press = null;
          return;
        }
```

- In `end(apply)`, after `drag = null;` add `document.removeEventListener('touchmove', blockScroll, { passive: false });`.
- In `pointerup` / `pointercancel`, clear a pending touch timer before nulling: replace `press = null;` in both with `if (press !== null) { clearTimeout(press.timer); press = null; }`.
- Suppress the long-press menu while pressing or dragging a whole item:

```js
    root.addEventListener('contextmenu', function (e) {
      if (press !== null || (drag !== null && drag.whole)) e.preventDefault();
    });
```

- [ ] **Step 5: Run, confirm green (3 runs)**

Run: `node tokens/build.mjs >/dev/null && for i in 1 2 3; do node --test browser/board.mjs 2>&1 | grep -E "^# (pass|fail)"; done && node --test browser/sortable.mjs browser/sortable-group.mjs`
Expected: all pass each run.

- [ ] **Step 6: Commit**

```bash
git add src/freeday-sortable.js dist browser/harness.mjs browser/board.mjs
git commit -m "feat(sortable): press and hold to drag a whole item on touch"
```

---

### Task 3: Board enhancer core: counts, limits, `fdy-board-move`, `fdy-board-open`

**Files:**
- Create: `src/freeday-board.js`
- Create: `src/components/board.css`
- Modify: `src/freeday-unhydrated.js` (table row)
- Modify: `test/docs.test.mjs` (TEXT table: add `'freeday-board.js'`)
- Modify: `browser/fixtures/vanilla-board.html` (remove the hand-written `data-fdy-sort-grab` from every open button: the board now adds it)
- Modify: `COMPONENTS.md` (enhancer table row)
- Modify: `browser/board.mjs` (append)

**Interfaces:**
- Consumes: sortable `fdy-sort-change` / `fdy-sort-check` events and their details (3.28), `FreedaySortable.move` (T1 unchanged API).
- Produces in `freeday-board.js` (module-private, used by T4/T5): `TEXT`, `textOf(board, key, vars)`, `heads(board)`, `cells(board)`, `cellsOf(board, column)`, `headOf(board, column)`, `countOf(board, column)`, `limitOf(head): number | null`, `laneOf(el): string | null`, `columnLabel(head)`, `cardLabel(card)`, `cardOf(board, node)`, `announce(message)`, `need(name)`, `sync(board)`. Public `window.FreedayBoard = { init, initAll }`. Ready flag `data-fdy-board-ready`.

- [ ] **Step 1: Write the failing tests**

Append to `browser/board.mjs`:

```js
test('board: one fdy-board-move in columns; cancelling it leaves the DOM as it was', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await at(p, '#selesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.deepEqual(await ofType(p, 'fdy-board-move'), [{
      key: 'a', from: { column: 'antre', lane: null, index: 0 }, to: { column: 'selesai', lane: null, index: 0 },
      order: ['a'], fromOrder: ['b', 'c'],
    }]);
    await p.evalJS(`document.getElementById('board').addEventListener('fdy-board-move', e => e.preventDefault())`);
    const b = await at(p, '#mB', 0.5, 0.5);
    await p.dragFromTo(b.x, b.y, to.x, to.y);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:d qc:q selesai:a', 'cancelled: the kit moved nothing');
  });
});

test('board: a click on the title opens the card; a drag that ends on it does not', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.clickCenter('#oB');
    assert.deepEqual(await ofType(p, 'fdy-board-open'), [{ key: 'b', column: 'antre', lane: null }]);
    await p.evalJS(`document.getElementById('oC').focus()`);
    await p.pressEnter();
    assert.equal((await ofType(p, 'fdy-board-open')).length, 2, 'Enter on the title opens too');
    const from = await p.centerXY('#oA');
    const to = await at(p, '#antre > li[data-key="c"]', 0.5, 0.8);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal((await ofType(p, 'fdy-board-open')).length, 2, 'a drag released on a title opens nothing');
  });
});

test('board: counts, a soft limit in text, and a strict limit that refuses with its reason', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    assert.equal(await p.evalJS('window.counts()'), 'antre=3 dikerjakan=1 / 2 qc=1 / 1 selesai=0');

    const b = await at(p, '#mB', 0.5, 0.5);
    const qc = await at(p, '#qc', 0.5, 0.5);
    await p.dragFromTo(b.x, b.y, qc.x, qc.y);
    assert.equal(await p.evalJS('window.counts()'), 'antre=2 dikerjakan=1 / 2 qc=2 / 1, over the limit selesai=0', 'a soft limit lets it in and says so');
    assert.equal(await p.evalJS(`document.querySelector('.fdy-board__head[data-column="qc"]').classList.contains('is-over-limit')`), true);

    const a = await at(p, '#mA', 0.5, 0.5);
    const dk = await at(p, '#dikerjakan', 0.5, 0.5);
    await p.dragFromTo(a.x, a.y, dk.x, dk.y);
    assert.equal(await p.evalJS('window.counts()'), 'antre=1 dikerjakan=2 / 2 qc=2 / 1, over the limit selesai=0');
    const c = await at(p, '#mC', 0.5, 0.5);
    let pill = '';
    await p.dragFromTo(c.x, c.y, dk.x, dk.y, async () => { pill = await p.evalJS(`(document.querySelector('body > .fdy-sortable__refusal:not([hidden])') || {}).textContent || ''`); });
    assert.equal(pill, 'Dikerjakan is full (2 of 2).', 'a strict limit refuses while the card is held');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:c dikerjakan:da qc:qb selesai:');

    const moved = await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="c"]'), document.getElementById('dikerjakan'), 0)`);
    assert.equal(moved, false, 'move() meets the same limit');
  });
});

test('board: counts stay right after the app replaces cells and headers', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.evalJS(`(() => {
      const head = document.querySelector('.fdy-board__head[data-column="selesai"]');
      head.replaceWith(head.cloneNode(false));
      const fresh = document.querySelector('.fdy-board__head[data-column="selesai"]');
      fresh.innerHTML = '<span class="fdy-board__title">Selesai</span><span class="fdy-board__count"></span>';
      const cell = document.getElementById('selesai');
      cell.innerHTML = document.getElementById('antre').innerHTML;
      document.getElementById('antre').innerHTML = '';
    })()`);
    await p.waitFor(`window.counts() === 'antre=0 dikerjakan=1 / 2 qc=1 / 1 selesai=3'`);
  });
});
```

- [ ] **Step 2: Run, confirm red**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs`
Expected: the four new tests fail (`#board[data-fdy-board-ready]` never appears).

- [ ] **Step 3: Write the enhancer**

`src/freeday-board.js`:

```js
/* Freeday, kanban board enhancer (optional, zero-dependency beyond the kit).
 * A board of columns whose cells are sortable lists in one group (freeday-sortable.js): dragging,
 * lift-and-carry, refusal, move(), auto-scroll and focus all come from sortable. The board adds
 * counts and WIP limits, one fdy-board-move event in columns, fdy-board-open, a "Move to…" menu and
 * an add-card region. It never creates a card and never writes inside app DOM except the two
 * kit-owned regions (.fdy-board__count, .fdy-board__add), which the app renders empty.
 *
 * Markup contract (spec docs/superpowers/specs/2026-11-27-kanban-board-design.md §3):
 *  <div class="fdy-board" data-fdy-board="servis">
 *    <header class="fdy-board__head" data-column="dikerjakan" data-label="Dikerjakan" data-limit="3" data-limit-strict>
 *      <span class="fdy-board__title">Dikerjakan</span><span class="fdy-board__count"></span></header>
 *    <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="servis" data-fdy-sort-whole
 *        data-key="dikerjakan" data-column="dikerjakan" data-label="Dikerjakan">
 *      <li class="fdy-board__card" data-key="rem" data-label="Servis rem">
 *        <button class="fdy-board__open" type="button">Servis rem</button> …
 *        <button class="fdy-sortable__handle" type="button">…</button>
 *        <button class="fdy-board__menu" type="button">…</button></li></ul>
 *    <div class="fdy-board__add" data-column="dikerjakan"></div></div>
 *
 * Events: fdy-board-move (cancelable; cancelling it cancels the sort change), fdy-board-open,
 * fdy-board-add. Needs freeday-sortable.js and freeday-popover.js, looked up when used: in the
 * bundle this file runs before both. Exposes window.FreedayBoard { init, initAll }.
 */
(function () {
  'use strict';

  var TEXT = {
    count: '{count}',
    countLimit: '{count} / {limit}',
    overLimit: '{count} / {limit}, over the limit',
    full: '{column} is full ({count} of {limit}).',
    moveTo: 'Move {label} to…',
    menuCurrent: '{column} (current)',
    add: 'Add card',
    addMore: 'More…',
    addPlaceholder: 'Card title'
  };
  /* Kebab-cased for the lookup, see the note in freeday-upload.js. */
  function textAttr(root, key) {
    if (!root || !root.getAttribute) return null;
    var kebab = root.getAttribute('data-fdy-text-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    return kebab != null && kebab !== '' ? kebab : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key, vars) {
    var custom = textAttr(root, key);
    var s = custom != null && custom !== '' ? custom : TEXT[key];
    for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  var BOARD = '[data-fdy-board]';
  var HEAD = '.fdy-board__head[data-column]';
  var CELL = '.fdy-board__cell[data-column]';
  var OPEN = '.fdy-board__open';
  var MENU_BUTTON = '.fdy-board__menu';

  var live = null;
  function announce(message) {
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      document.body.appendChild(live);
    }
    /* The same sentence twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + ' ' : message;
  }

  /* A kit module this one needs, looked up when used. */
  function need(name) {
    var api = window[name];
    if (!api) throw new TypeError('FreedayBoard needs ' + name + ': load freeday.js, or freeday-sortable.js and freeday-popover.js.');
    return api;
  }

  function slice(list) { return Array.prototype.slice.call(list); }
  function own(board) { return function (el) { return el.closest(BOARD) === board; }; }
  function heads(board) { return slice(board.querySelectorAll(HEAD)).filter(own(board)); }
  function cells(board) { return slice(board.querySelectorAll(CELL)).filter(own(board)); }
  function cellsOf(board, column) { return cells(board).filter(function (c) { return c.getAttribute('data-column') === column; }); }
  function headOf(board, column) { return heads(board).filter(function (h) { return h.getAttribute('data-column') === column; })[0] || null; }
  function cellByKey(board, key) { return cells(board).filter(function (c) { return c.getAttribute('data-key') === key; })[0] || null; }
  function countOf(board, column) { return cellsOf(board, column).reduce(function (n, c) { return n + c.children.length; }, 0); }
  function limitOf(head) {
    var n = parseInt(head.getAttribute('data-limit'), 10);
    return n >= 1 ? n : null;
  }
  function laneOf(el) { return el.getAttribute('data-lane'); }
  function columnLabel(head) { return head.getAttribute('data-label') || head.getAttribute('data-column'); }
  function cardLabel(card) {
    var label = card.getAttribute('data-label');
    return label !== null ? label : (card.textContent || '').replace(/\s+/g, ' ').trim();
  }
  /* The card `node` is in, when that card sits in one of this board's cells. */
  function cardOf(board, node) {
    for (var n = node; n && n !== board; n = n.parentElement) {
      var parent = n.parentElement;
      if (parent && parent.matches(CELL) && parent.closest(BOARD) === board) return n;
    }
    return null;
  }

  /* Counts, limits, and the attributes the kit puts on app elements. Writes only what differs, so
     its own writes settle the observer that called it. */
  function sync(board) {
    heads(board).forEach(function (head) {
      var column = head.getAttribute('data-column');
      var count = countOf(board, column);
      var limit = limitOf(head);
      var over = limit !== null && count > limit;
      var text = limit === null
        ? textOf(board, 'count', { count: String(count) })
        : textOf(board, over ? 'overLimit' : 'countLimit', { count: String(count), limit: String(limit) });
      var slot = head.querySelector('.fdy-board__count');
      if (slot !== null && slot.textContent !== text) slot.textContent = text;
      if (head.classList.contains('is-over-limit') !== over) head.classList.toggle('is-over-limit', over);
    });
    cells(board).forEach(function (cell) {
      slice(cell.children).forEach(function (card) {
        var open = card.querySelector(OPEN);
        if (open !== null && !open.hasAttribute('data-fdy-sort-grab')) open.setAttribute('data-fdy-sort-grab', '');
        var menu = card.querySelector(MENU_BUTTON);
        if (menu !== null) {
          if (menu.getAttribute('aria-haspopup') !== 'menu') menu.setAttribute('aria-haspopup', 'menu');
          if (!menu.hasAttribute('aria-expanded')) menu.setAttribute('aria-expanded', 'false');
          if (!menu.hasAttribute('aria-label')) menu.setAttribute('aria-label', textOf(board, 'moveTo', { label: cardLabel(card) }));
        }
      });
    });
  }

  function initBoard(board) {
    if (board.dataset.fdyBoardReady === '1') return;
    if (board.closest('[data-fdy-ignore]')) return;
    board.dataset.fdyBoardReady = '1';
    sync(board);
    new MutationObserver(function () { sync(board); }).observe(board, { childList: true, subtree: true });

    /* One event in columns. Dispatched from inside sortable's, so cancelling it cancels the move in
       the same turn. */
    board.addEventListener('fdy-sort-change', function (e) {
      var to = e.target;
      if (!to.matches || !to.matches(CELL) || to.closest(BOARD) !== board) return;
      var d = e.detail;
      var from = cellByKey(board, d.fromList);
      if (from === null) return;
      var ev = new CustomEvent('fdy-board-move', {
        bubbles: true,
        cancelable: true,
        detail: {
          key: d.key,
          from: { column: from.getAttribute('data-column'), lane: laneOf(from), index: d.from },
          to: { column: to.getAttribute('data-column'), lane: laneOf(to), index: d.to },
          order: d.order,
          fromOrder: d.fromOrder
        }
      });
      to.dispatchEvent(ev);
      if (ev.defaultPrevented) e.preventDefault();
    });

    /* A strict limit, through sortable's own question, so pointer, keyboard, move() and the menu all
       meet it, and it never touches data-fdy-sort-refuse, which stays the app's. */
    board.addEventListener('fdy-sort-check', function (e) {
      var to = e.target;
      if (!to.matches || !to.matches(CELL) || to.closest(BOARD) !== board) return;
      var column = to.getAttribute('data-column');
      var from = cellByKey(board, e.detail.fromList);
      if (from !== null && from.getAttribute('data-column') === column) return;
      var head = headOf(board, column);
      if (head === null || !head.hasAttribute('data-limit-strict')) return;
      var limit = limitOf(head);
      if (limit === null) return;
      var count = countOf(board, column);
      if (count >= limit) e.detail.refuse(textOf(board, 'full', { column: columnLabel(head), count: String(count), limit: String(limit) }));
    });

    board.addEventListener('click', function (e) {
      var open = e.target.closest ? e.target.closest(OPEN) : null;
      var card = open !== null ? cardOf(board, open) : null;
      if (card === null) return;
      var cell = card.parentElement;
      card.dispatchEvent(new CustomEvent('fdy-board-open', {
        bubbles: true,
        detail: { key: card.getAttribute('data-key'), column: cell.getAttribute('data-column'), lane: laneOf(cell) }
      }));
    });
  }

  function initAll(context) {
    var root = context || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches(BOARD)) initBoard(root);
    Array.prototype.forEach.call(root.querySelectorAll(BOARD), initBoard);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayBoard = { init: initBoard, initAll: initAll };
})();
```

(`need`, `announce` and `columnLabel`'s menu use arrive in Task 4; keep them now — they are part of this module's interface.)

- [ ] **Step 4: Styles**

`src/components/board.css`:

```css
/* Freeday. Kanban board (freeday-board.js, on freeday-sortable.js). Columns in a row that scrolls
 * sideways and snaps; a phone shows one column and a sliver of the next. The board owns the
 * layout of its own parts; the card body is the app's. */
.fdy-board{display:flex;align-items:stretch;gap:var(--space-4);overflow-x:auto;scroll-snap-type:x proximity;padding-bottom:var(--space-2);}
.fdy-board__col{display:flex;flex:none;flex-direction:column;gap:var(--space-2);width:min(18rem,85vw);scroll-snap-align:start;padding:var(--space-3);border-radius:var(--radius-lg);background:var(--color-surface-2);}
.fdy-board__head{display:flex;align-items:baseline;justify-content:space-between;gap:var(--space-2);margin:0;padding:0 var(--space-1);font-size:var(--text-sm);font-weight:var(--weight-semibold);color:var(--color-text);}
.fdy-board__title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.fdy-board__count{flex:none;font-weight:var(--weight-medium);color:var(--color-text-muted);font-variant-numeric:tabular-nums;}
/* Over a soft limit: the count says so in words (overLimit); the colour only repeats it. */
.fdy-board__head.is-over-limit .fdy-board__count{color:var(--color-warning-strong);}
.fdy-board__cell{display:flex;flex:1;flex-direction:column;gap:var(--space-2);min-height:calc(var(--control-h) * 2);margin:0;padding:0;list-style:none;border-radius:var(--radius-md);}
.fdy-board__card{display:flex;flex-direction:column;gap:var(--space-1);padding:var(--space-3);border:var(--bw) solid var(--color-border);border-radius:var(--radius-md);background:var(--color-surface);box-shadow:var(--shadow-1);}
.fdy-board__card.is-dragging,.fdy-board__card.is-lifted{box-shadow:var(--shadow-3);}
.fdy-board__open{display:block;width:100%;margin:0;padding:0;border:0;background:transparent;font:inherit;font-weight:var(--weight-semibold);text-align:left;color:var(--color-text);cursor:inherit;border-radius:var(--radius-sm);}
.fdy-board__open:focus-visible{outline:var(--focus-ring-width) solid var(--color-focus);outline-offset:var(--focus-ring-offset);}
.fdy-board__meta{font-size:var(--text-sm);color:var(--color-text-muted);}
.fdy-board__actions{display:flex;justify-content:flex-end;gap:var(--space-1);}
.fdy-board__add{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2);}
```

Before writing these, check each token exists in `dist/freeday.tokens.css` (`--color-focus`, `--focus-ring-offset`, `--shadow-1`, `--shadow-3`, `--color-warning-strong`, `--radius-sm`, `--weight-medium`); replace any that do not with the token the kit's other components use for the same job (search `src/components/*.css`). Then run `node --test test/contrast.test.mjs test/css.test.mjs` — if the warning count colour fails AA on `--color-surface-2`, use the token the contrast test suggests.

- [ ] **Step 5: Wire the rest**

- `src/freeday-unhydrated.js`: add `['[data-fdy-board]', 'fdyBoardReady', 'FreedayBoard'],` in the table (alphabetical by enhancer is not required; put it before the `[data-fdy-combo]` row).
- `test/docs.test.mjs` TEXT table: add, in alphabetical file order (before `'freeday-busy.js'`):

```js
    'freeday-board.js': {
      count: '{count}',
      countLimit: '{count} / {limit}',
      overLimit: '{count} / {limit}, over the limit',
      full: '{column} is full ({count} of {limit}).',
      moveTo: 'Move {label} to…',
      menuCurrent: '{column} (current)',
      add: 'Add card',
      addMore: 'More…',
      addPlaceholder: 'Card title',
    },
```

- `browser/fixtures/vanilla-board.html`: remove the `data-fdy-sort-grab` attribute from every `.fdy-board__open` (the board now adds it; Task 1's title-drag test must still pass, proving it does).

- [ ] **Step 6: Run, confirm green**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs browser/sortable.mjs browser/sortable-group.mjs && node --test`
Expected: all pass. `node --test` covers the TEXT table, the unhydrated table, and "COMPONENTS.md
covers every component stylesheet", which looks for `fdy-board` in COMPONENTS.md. Add the enhancer
table row now, after the `data-fdy-sortable` row (Task 9 writes the section):

```
| `data-fdy-board` | `freeday-board.js` | `FreedayBoard` | `fdy-board-move`, `fdy-board-open`, `fdy-board-add` |
```

- [ ] **Step 7: Commit**

```bash
git add src/freeday-board.js src/components/board.css src/freeday-unhydrated.js test/docs.test.mjs dist browser/fixtures/vanilla-board.html browser/board.mjs COMPONENTS.md
git commit -m "feat(board): columns, counts, WIP limits, one move event in columns"
```

---

### Task 4: "Move to…" menu

**Files:**
- Modify: `src/freeday-board.js`
- Modify: `src/components/board.css` (append)
- Modify: `browser/board.mjs` (append)

**Interfaces:**
- Consumes: `heads`, `cellsOf`, `columnLabel`, `cardLabel`, `cardOf`, `laneOf`, `announce`, `need`, `textOf` (T3); `FreedaySortable.refusal`, `FreedaySortable.move` (T1); `FreedayPopover.attach(panel, trigger, { matchWidth: false, align: 'end' })` → `{ show(), hide() }`.
- Produces: module `var openMenu = null` (`{ panel, pop, board, card, trigger, targets }`), `toggleMenu(board, card, trigger)`, `closeMenu(refocus: boolean)`.

- [ ] **Step 1: Write the failing test**

```js
test('menu: Move to… by keyboard, the current column marked, a full column disabled with its reason', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    /* Fill Dikerjakan to its strict limit of 2 first. */
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 1)`);
    assert.equal(await p.axName('#uA'), 'Move Alpha to…');
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    const menu = await json(p, `(() => { const m = document.querySelector('body > .fdy-board__move-menu');
      return m && !m.hidden ? Array.from(m.querySelectorAll('[role="menuitem"]')).map(i => [i.textContent, i.getAttribute('aria-disabled'), i.getAttribute('aria-current'),
        i.getAttribute('aria-describedby') ? document.getElementById(i.getAttribute('aria-describedby')).textContent : null]) : null; })()`);
    assert.deepEqual(menu, [
      ['Antre (current)', 'true', 'true', null],
      ['Dikerjakan', 'true', null, 'Dikerjakan is full (2 of 2).'],
      ['QC', null, null, null],
      ['Selesai', null, null, null],
    ]);
    assert.equal(await p.evalJS(`document.activeElement.textContent`), 'Antre (current)', 'opens on the first item');
    assert.equal(await p.evalJS(`document.getElementById('uA').getAttribute('aria-expanded')`), 'true');

    await p.pressKey('ArrowDown');
    await p.pressEnter();
    assert.equal(await p.evalJS('window.live()').then((s) => s.includes('Dikerjakan is full (2 of 2).')), true, 'choosing a closed column re-announces why');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:ac dikerjakan:db qc:q selesai:', 'and moves nothing');

    await p.pressKey('End');
    await p.pressEnter();
    assert.equal(await p.evalJS('window.lanes()'), 'antre:c dikerjakan:db qc:q selesai:a');
    assert.equal(await p.evalJS(`document.querySelector('body > .fdy-board__move-menu')`), null, 'the menu is gone');
    await p.waitFor(`document.activeElement === document.getElementById('hA')`);

    await p.evalJS(`document.getElementById('uC').focus()`);
    await p.pressEnter();
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.activeElement.id`), 'uC', 'Escape returns focus to the trigger');
    assert.equal(await p.evalJS(`document.getElementById('uC').getAttribute('aria-expanded')`), 'false');
  });
});
```

- [ ] **Step 2: Run, confirm red**

Run: `node --test browser/board.mjs`
Expected: the new test fails (no `.fdy-board__move-menu`).

- [ ] **Step 3: Implement**

Add to `src/freeday-board.js`, before `initBoard`:

```js
  /* ---- "Move to…": one menu at a time, kit-owned, in <body> ---- */

  var openMenu = null;
  var menuSeq = 0;

  function menuItems(panel) {
    return slice(panel.querySelectorAll('[role="menuitem"]'));
  }
  function closeMenu(refocus) {
    var m = openMenu;
    if (m === null) return;
    openMenu = null;
    document.removeEventListener('pointerdown', onOutside, true);
    if (m.pop !== null) m.pop.hide();
    m.panel.remove();
    m.trigger.setAttribute('aria-expanded', 'false');
    if (refocus) m.trigger.focus();
  }
  function onOutside(e) {
    if (openMenu !== null && !openMenu.panel.contains(e.target) && !openMenu.trigger.contains(e.target)) closeMenu(false);
  }

  /* The menu lists every column in header order, in the card's own lane. The card's column is marked
     current; a column that would refuse stays focusable with aria-disabled, so its reason is heard,
     and the reason is shown under it. The answer is FreedaySortable.refusal(): the menu refuses for
     exactly the reasons a drag would. */
  function toggleMenu(board, card, trigger) {
    if (openMenu !== null && openMenu.trigger === trigger) {
      closeMenu(true);
      return;
    }
    closeMenu(false);
    var sortable = need('FreedaySortable');
    var popover = need('FreedayPopover');
    var source = card.parentElement;
    var current = source.getAttribute('data-column');
    var lane = laneOf(source);
    var panel = document.createElement('ul');
    panel.className = 'fdy-menu fdy-board__move-menu';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', trigger.getAttribute('aria-label') || textOf(board, 'moveTo', { label: cardLabel(card) }));
    panel.hidden = true;
    var targets = [];
    heads(board).forEach(function (head) {
      var column = head.getAttribute('data-column');
      var cell = cellsOf(board, column).filter(function (c) { return laneOf(c) === lane; })[0];
      if (!cell) return;
      var li = document.createElement('li');
      li.setAttribute('role', 'none');
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'fdy-menu__item';
      item.setAttribute('role', 'menuitem');
      item.tabIndex = -1;
      var reason = null;
      if (column === current) {
        item.textContent = textOf(board, 'menuCurrent', { column: columnLabel(head) });
        item.setAttribute('aria-current', 'true');
        item.setAttribute('aria-disabled', 'true');
      } else {
        item.textContent = columnLabel(head);
        reason = sortable.refusal(card, cell);
        if (reason !== null) item.setAttribute('aria-disabled', 'true');
      }
      li.appendChild(item);
      if (reason !== null) {
        var why = document.createElement('span');
        why.className = 'fdy-board__menu-reason';
        why.id = 'fdy-board-reason-' + (++menuSeq);
        why.textContent = reason;
        item.setAttribute('aria-describedby', why.id);
        li.appendChild(why);
      }
      panel.appendChild(li);
      targets.push({ item: item, cell: cell, reason: reason });
    });
    document.body.appendChild(panel);
    var pop = popover.attach(panel, trigger, { matchWidth: false, align: 'end' });
    pop.show();
    trigger.setAttribute('aria-expanded', 'true');
    openMenu = { panel: panel, pop: pop, board: board, card: card, trigger: trigger, targets: targets };
    document.addEventListener('pointerdown', onOutside, true);

    panel.addEventListener('keydown', function (e) {
      var its = menuItems(panel);
      var i = its.indexOf(document.activeElement);
      var next = null;
      if (e.key === 'ArrowDown') next = its[(i + 1) % its.length];
      else if (e.key === 'ArrowUp') next = its[(i - 1 + its.length) % its.length];
      else if (e.key === 'Home') next = its[0];
      else if (e.key === 'End') next = its[its.length - 1];
      else if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); return; }
      else if (e.key === 'Tab') { closeMenu(false); return; }
      if (next) { e.preventDefault(); next.focus(); }
    });
    panel.addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('[role="menuitem"]') : null;
      var m = openMenu;
      if (item === null || m === null) return;
      var target = m.targets.filter(function (t) { return t.item === item; })[0];
      if (item.getAttribute('aria-disabled') === 'true') {
        if (target.reason !== null) announce(target.reason);
        return;
      }
      closeMenu(false);
      sortable.move(m.card, target.cell, target.cell.children.length);
    });

    var first = menuItems(panel)[0];
    if (first) first.focus();
  }
```

In `initBoard`'s `click` listener, before the open handling, add the menu trigger:

```js
      var trigger = e.target.closest ? e.target.closest(MENU_BUTTON) : null;
      var owner = trigger !== null ? cardOf(board, trigger) : null;
      if (owner !== null) {
        e.preventDefault();
        toggleMenu(board, owner, trigger);
        return;
      }
```

- [ ] **Step 4: CSS**

Append to `src/components/board.css`:

```css
/* "Move to…": the kit's .fdy-menu, placed by freeday-popover.js. A column that would refuse keeps
 * its item focusable (aria-disabled) and shows the reason under it. */
.fdy-board__move-menu{min-width:12rem;}
.fdy-board__move-menu [aria-disabled="true"]{color:var(--color-text-muted);cursor:not-allowed;}
.fdy-board__menu-reason{display:block;padding:0 var(--space-3) var(--space-2);font-size:var(--text-xs);color:var(--color-text-muted);}
```

Check `src/components/menu.css` for the item's horizontal padding token and use the same one in `.fdy-board__menu-reason` instead of `--space-3` if it differs.

- [ ] **Step 5: Run, confirm green; commit**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs && node --test`
Expected: all pass.

```bash
git add src/freeday-board.js src/components/board.css dist browser/board.mjs
git commit -m "feat(board): a Move to… menu that says why a column is closed"
```

---

### Task 5: Add card

**Files:**
- Modify: `src/freeday-board.js`
- Modify: `src/components/board.css` (append)
- Modify: `browser/board.mjs` (append)

**Interfaces:**
- Consumes: `textOf`, `laneOf`, `sync` (T3).
- Produces: `renderAdd(board, region)`; add regions carry `data-fdy-board-add-ready="1"` once filled.

- [ ] **Step 1: Write the failing test**

```js
test('add: quick-add emits trimmed titles and stays open, empty Enter emits nothing, Esc closes, More… asks for the form', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#addAntre[data-fdy-board-add-ready]")');
    assert.deepEqual(await json(p, `Array.from(document.querySelectorAll('#addAntre button')).map(b => b.textContent)`), ['Add card', 'More…']);
    await p.clickCenter('#addAntre .fdy-board__add-open');
    assert.equal(await p.evalJS(`document.activeElement.matches('#addAntre input')`), true);
    await p.insertText('  Spooring  ');
    await p.pressEnter();
    await p.pressEnter();
    await p.insertText('Balancing');
    await p.pressEnter();
    assert.deepEqual(await ofType(p, 'fdy-board-add'), [
      { column: 'antre', lane: null, title: 'Spooring' },
      { column: 'antre', lane: null, title: 'Balancing' },
    ]);
    assert.equal(await p.evalJS(`document.activeElement.matches('#addAntre input')`), true, 'the input stays open for the next card');
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.activeElement.matches('#addAntre .fdy-board__add-open')`), true, 'Esc closes and returns focus');
    await p.clickCenter('#addAntre .fdy-board__add-more');
    assert.deepEqual((await ofType(p, 'fdy-board-add')).at(-1), { column: 'antre', lane: null, title: null });
    assert.equal(await p.evalJS('window.lanes()'), START, 'the kit never makes a card');
  });
});
```

- [ ] **Step 2: Run, confirm red**

Run: `node --test browser/board.mjs` — Expected: the new test fails (`data-fdy-board-add-ready` never set).

- [ ] **Step 3: Implement**

Add before `initBoard`:

```js
  /* ---- Add card ----
     The region is the app's element, rendered empty; the kit fills it once. A title the user types
     goes out in fdy-board-add; "More…" sends title null, the app's cue to open its full form. The
     kit never makes a card: the app adds one to its state and its render puts it in the cell. */
  function renderAdd(board, region) {
    region.dataset.fdyBoardAddReady = '1';
    var openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'fdy-btn fdy-btn--text fdy-btn--sm fdy-board__add-open';
    openBtn.textContent = textOf(board, 'add', {});
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'fdy-input fdy-board__add-input';
    input.placeholder = textOf(board, 'addPlaceholder', {});
    input.setAttribute('aria-label', textOf(board, 'add', {}));
    input.hidden = true;
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'fdy-btn fdy-btn--text fdy-btn--sm fdy-board__add-more';
    more.textContent = textOf(board, 'addMore', {});
    region.appendChild(openBtn);
    region.appendChild(input);
    region.appendChild(more);

    function emit(title) {
      region.dispatchEvent(new CustomEvent('fdy-board-add', {
        bubbles: true,
        detail: { column: region.getAttribute('data-column'), lane: laneOf(region), title: title }
      }));
    }
    function close(refocus) {
      input.value = '';
      input.hidden = true;
      openBtn.hidden = false;
      if (refocus) openBtn.focus();
    }
    openBtn.addEventListener('click', function () {
      openBtn.hidden = true;
      input.hidden = false;
      input.focus();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var title = input.value.trim();
        if (title === '') return;
        input.value = '';
        emit(title);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      }
    });
    input.addEventListener('blur', function () {
      if (input.value.trim() === '') close(false);
    });
    more.addEventListener('click', function () { emit(null); });
  }
```

At the end of `sync(board)`, add:

```js
    slice(board.querySelectorAll('.fdy-board__add[data-column]')).filter(own(board)).forEach(function (region) {
      if (region.dataset.fdyBoardAddReady !== '1') renderAdd(board, region);
    });
```

Append to `src/components/board.css`:

```css
/* The quick-add input takes the row; its buttons wrap under it on a narrow column. */
.fdy-board__add-input{flex:1 1 100%;min-width:0;}
```

`.fdy-board__add-open` and `.fdy-board__add-more` carry no rules of their own (they are `.fdy-btn--text`); they are hooks for the board and the tests. `.fdy-input` and `.fdy-btn--text`/`--sm` exist in 3.28 `dist/freeday.css`; if `.fdy-input` needs a size modifier to sit with `--sm` buttons, use the kit's existing one, never a new size.

- [ ] **Step 4: Run, confirm green; commit**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs && node --test`

```bash
git add src/freeday-board.js src/components/board.css dist browser/board.mjs
git commit -m "feat(board): add a card by title, or ask the app for its form"
```

---

### Task 6: Vue consumer

**Files:**
- Create: `browser/entries/vue-board.js`, `browser/fixtures/vue-board.html`
- Modify: `browser/harness.mjs` (`buildEntries` list: add `join(HERE, 'entries', 'vue-board.js'),` after `vue-sortable-group.js`)
- Modify: `browser/board.mjs` (append)

- [ ] **Step 1: Entry and fixture**

`browser/entries/vue-board.js`:

```js
// A Vue board: columns and cards are state; the app cancels fdy-board-move and moves the card in
// its own array by column, which is all a real board needs from the kit's event.
import { createApp, h, ref } from 'vue';
import { useFreeday } from '../../adapters/vue/index.js';

const COLUMNS = [{ key: 'antre', label: 'Antre' }, { key: 'selesai', label: 'Selesai' }];
const cards = ref([{ id: 'a', title: 'Alpha', column: 'antre' }, { id: 'b', title: 'Bravo', column: 'antre' }]);
window.vueLanes = () => COLUMNS.map((c) => c.key + ':' + cards.value.filter((x) => x.column === c.key).map((x) => x.id).join('')).join(' ');
window.opened = [];

createApp({
  setup() {
    const root = ref(null);
    useFreeday(root);
    const onMove = (e) => {
      e.preventDefault();
      const d = e.detail;
      const moved = { ...cards.value.find((x) => x.id === d.key), column: d.to.column };
      const rest = cards.value.filter((x) => x.id !== d.key);
      const inTarget = rest.filter((x) => x.column === d.to.column);
      const before = inTarget[d.to.index];
      const at = before ? rest.indexOf(before) : rest.length;
      cards.value = [...rest.slice(0, at), moved, ...rest.slice(at)];
    };
    return () => h('div', { ref: root, class: 'fdy-board', id: 'vboard', 'data-fdy-board': 'vb', onFdyBoardMove: onMove, onFdyBoardOpen: (e) => window.opened.push(e.detail.key) },
      COLUMNS.map((col) => h('div', { key: col.key, class: 'fdy-board__col' }, [
        h('header', { class: 'fdy-board__head', 'data-column': col.key, 'data-label': col.label }, [h('span', { class: 'fdy-board__title' }, col.label), h('span', { class: 'fdy-board__count' })]),
        h('ul', { class: 'fdy-board__cell fdy-sortable', id: 'v' + col.key, 'data-fdy-sortable': 'vb', 'data-fdy-sort-whole': '', 'data-key': col.key, 'data-column': col.key, 'data-label': col.label },
          cards.value.filter((c) => c.column === col.key).map((c) => h('li', { key: c.id, class: 'fdy-board__card', 'data-key': c.id, 'data-label': c.title }, [
            h('button', { class: 'fdy-board__open', type: 'button', id: 'vo' + c.id }, c.title),
            h('span', { class: 'fdy-board__actions' }, [
              h('button', { class: 'fdy-sortable__handle', type: 'button', id: 'vh' + c.id }, '≡'),
              h('button', { class: 'fdy-board__menu', type: 'button', id: 'vu' + c.id }, '⋮'),
            ]),
          ]))),
      ])));
  },
}).mount('#app');
```

`browser/fixtures/vue-board.html`:

```html
<!doctype html>
<meta charset="utf-8">
<title>fixture: a Vue board that cancels fdy-board-move and moves state</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<div id="app"></div>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-board.js"></script>
```

- [ ] **Step 2: Test**

```js
test('Vue: a cancelled fdy-board-move moves state by column; counts follow; the menu moves too', { skip }, async () => {
  await withPage(fixture('vue-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('typeof window.vueLanes === "function" && document.querySelector("#vboard[data-fdy-board-ready]") && document.querySelector("#vselesai[data-fdy-sortable-ready]")');
    const from = await p.centerXY('#voa');
    const to = await at(p, '#vselesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    await p.waitFor(`window.vueLanes() === 'antre:b selesai:a'`);
    await p.waitFor(`Array.from(document.querySelectorAll('#vboard .fdy-board__count')).map(c => c.textContent).join(',') === '1,1'`);
    assert.deepEqual(await json(p, 'window.opened'), [], 'the drag opened nothing');

    await p.evalJS(`document.getElementById('vub').focus()`);
    await p.pressEnter();
    await p.pressKey('End');
    await p.pressEnter();
    await p.waitFor(`window.vueLanes() === 'antre: selesai:ab'`);
    await p.waitFor(`document.activeElement === document.getElementById('vhb')`);
  });
});
```

- [ ] **Step 3: Run; prove it can fail; commit**

Run: `node tokens/build.mjs >/dev/null && node --test browser/board.mjs`. Then temporarily make `initBoard`'s `fdy-sort-change` listener return immediately, rebuild, run, see this test fail, revert, rebuild, confirm `git diff src dist` is empty. Record both outputs in the report.

```bash
git add browser/entries/vue-board.js browser/fixtures/vue-board.html browser/harness.mjs browser/board.mjs
git commit -m "test(board): a Vue board that moves its own state"
```

---

### Task 7: Blazor bridge

**Files:**
- Modify: `adapters/blazor/freeday-blazor.js`
- Create: `adapters/blazor/FdyBoard.cs`, `test/blazor/FdyBoardTests.cs`, `browser/fixtures/blazor-board.html`
- Modify: `browser/board.mjs` (append)

**Interfaces:**
- Produces: `FreedayBlazor.boardOn(board: Element, dotNetRef, methods: { move: string, open: string, add: string }): number`; C# `FdyBoardPlace(string Column, string? Lane, int Index)`, `FdyBoardMove(string Key, FdyBoardPlace From, FdyBoardPlace To, IReadOnlyList<string> Order, IReadOnlyList<string> FromOrder)`, `FdyBoardOpen(string Key, string Column, string? Lane)`, `FdyBoardAdd(string Column, string? Lane, string? Title)`.

- [ ] **Step 1: Fixture + failing browser test**

`browser/fixtures/blazor-board.html`: copy the `#board` markup of `vanilla-board.html` (columns `antre` with cards a, b and `selesai` empty, each with its add region), then:

```html
<script src="../../dist/freeday.js"></script>
<script src="../../adapters/blazor/freeday-blazor.js"></script>
<script>
  window.calls = [];
  var ref = { invokeMethodAsync: function (method, detail) { window.calls.push({ method: method, detail: detail }); return Promise.resolve(); } };
  window.token = FreedayBlazor.boardOn(document.getElementById('board'), ref, { move: 'OnMove', open: 'OnOpen', add: 'OnAdd' });
  window.lanes = function () { return ['antre', 'selesai'].map(function (id) { return id + ':' + Array.from(document.getElementById(id).children).map(function (li) { return li.dataset.key; }).join(''); }).join(' '); };
</script>
```

Test:

```js
test('Blazor: boardOn cancels the move in the same turn and forwards move, open and add', { skip }, async () => {
  await withPage(fixture('blazor-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete" && typeof window.token === "number" && document.querySelector("#board [data-fdy-board-add-ready]")');
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'), 0)`);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:ab selesai:', 'the DOM is Blazor’s: the kit moved nothing');
    await p.clickCenter('#oB');
    await p.clickCenter('#board .fdy-board__add[data-column="selesai"] .fdy-board__add-more');
    assert.deepEqual(await json(p, 'window.calls'), [
      { method: 'OnMove', detail: { key: 'a', from: { column: 'antre', lane: null, index: 0 }, to: { column: 'selesai', lane: null, index: 0 }, order: ['a'], fromOrder: ['b'] } },
      { method: 'OnOpen', detail: { key: 'b', column: 'antre', lane: null } },
      { method: 'OnAdd', detail: { column: 'selesai', lane: null, title: null } },
    ]);
  });
});
```

- [ ] **Step 2: Implement `boardOn`**

In `adapters/blazor/freeday-blazor.js`, after `sortOn`:

```js
  // A board's three events to .NET. fdy-board-move is CANCELLED in the same turn (Blazor answers too
  // late to cancel it, and the DOM is Blazor's); open and add are forwarded as they are. `methods`
  // names the [JSInvokable] method for each: { move, open, add }. Returns one token for off().
  function boardOn(board, dotNetRef, methods) {
    var forward = function (method) {
      return function (e) { dotNetRef.invokeMethodAsync(method, safeDetail(e.detail)); };
    };
    var onMove = function (e) {
      e.preventDefault();
      dotNetRef.invokeMethodAsync(methods.move, safeDetail(e.detail));
    };
    var onOpen = forward(methods.open);
    var onAdd = forward(methods.add);
    board.addEventListener('fdy-board-move', onMove);
    board.addEventListener('fdy-board-open', onOpen);
    board.addEventListener('fdy-board-add', onAdd);
    var token = ++seq;
    subs[token] = { el: board, type: 'fdy-board-move', fn: onMove, extra: [['fdy-board-open', onOpen], ['fdy-board-add', onAdd]] };
    return token;
  }
```

Then make `off()` remove the `extra` listeners too: read `off()` first; add, inside it, before deleting the entry:

```js
    if (s.extra) s.extra.forEach(function (pair) { s.el.removeEventListener(pair[0], pair[1]); });
```

Export `boardOn: boardOn,` in `window.FreedayBlazor`, and add a header usage line.

- [ ] **Step 3: C# records, test first**

`test/blazor/FdyBoardTests.cs`:

```cs
using System.Text.Json;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>The board's event details as FreedayBlazor.boardOn forwards them, bound with Blazor's web defaults.</summary>
public class FdyBoardTests
{
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    [Fact]
    public void Binds_a_move()
    {
        const string json = """{"key":"a","from":{"column":"antre","lane":null,"index":0},"to":{"column":"selesai","lane":null,"index":0},"order":["a"],"fromOrder":["b"]}""";
        var move = JsonSerializer.Deserialize<FdyBoardMove>(json, Web)!;
        Assert.Equal("a", move.Key);
        Assert.Equal("antre", move.From.Column);
        Assert.Null(move.To.Lane);
        Assert.Equal(new[] { "b" }, move.FromOrder);
    }

    [Fact]
    public void Binds_open_and_add_with_a_null_title()
    {
        var open = JsonSerializer.Deserialize<FdyBoardOpen>("""{"key":"b","column":"antre","lane":null}""", Web)!;
        var add = JsonSerializer.Deserialize<FdyBoardAdd>("""{"column":"selesai","lane":null,"title":null}""", Web)!;
        Assert.Equal("b", open.Key);
        Assert.Null(add.Title);
    }
}
```

Run `npm run test:blazor` (expect a build error), then `adapters/blazor/FdyBoard.cs`:

```cs
namespace Freeday.Blazor;

/// <summary>Where a card is: its column, its lane (null on a board without swimlanes), its index in the cell.</summary>
public sealed record FdyBoardPlace(string Column, string? Lane, int Index);

/// <summary><c>fdy-board-move</c>, cancelled by <c>FreedayBlazor.boardOn</c> before it reaches .NET: move the card in your state.</summary>
public sealed record FdyBoardMove(string Key, FdyBoardPlace From, FdyBoardPlace To, IReadOnlyList<string> Order, IReadOnlyList<string> FromOrder);

/// <summary><c>fdy-board-open</c>: the card's title was activated.</summary>
public sealed record FdyBoardOpen(string Key, string Column, string? Lane);

/// <summary><c>fdy-board-add</c>: <see cref="Title"/> is the quick-add text, or null for "More…" (open your form).</summary>
public sealed record FdyBoardAdd(string Column, string? Lane, string? Title);
```

Run `npm run test:blazor` — expect all pass.

- [ ] **Step 4: Run browser test; commit**

Run: `node --test browser/board.mjs` — all pass.

```bash
git add adapters/blazor/freeday-blazor.js adapters/blazor/FdyBoard.cs test/blazor/FdyBoardTests.cs browser/fixtures/blazor-board.html browser/board.mjs
git commit -m "feat(blazor): boardOn, with typed board events"
```

---

### Task 8: WebKit spec

**Files:**
- Create: `webkit/board.spec.mjs`

- [ ] **Step 1: Write**

```js
/* Freeday. The kanban board on WebKit (iPhone 7 descriptor): a mouse whole-card drag, and a tap on a
 * card's title that opens it without moving it. Press-and-hold on touch is not testable here:
 * Playwright's WebKit has no real touch-drag input, its synthetic TouchEvents produce neither pointer
 * events nor scrolling. That path is covered by CDP touch in browser/board.mjs and by the manual
 * check in the release checklist. Runs only in CI's WebKit job. */
import { test, expect } from '@playwright/test';

const BOARD = '/browser/fixtures/vanilla-board.html';

async function ready(page) {
  await page.goto(BOARD);
  await page.waitForFunction(() => document.readyState === 'complete' && document.querySelector('#board[data-fdy-board-ready]'));
}

test('a mouse drag from a card body moves it to another column', async ({ page }) => {
  await ready(page);
  const from = await page.locator('#mA').boundingBox();
  await page.locator('#dikerjakan').scrollIntoViewIfNeeded();
  const to = await page.locator('#dikerjakan').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.lanes())).toBe('antre:bc dikerjakan:da qc:q selesai:');
});

test('a tap on a title opens the card and moves nothing', async ({ page }) => {
  await ready(page);
  await page.locator('#oB').tap();
  await expect.poll(() => page.evaluate(() => window.events.filter((e) => e.type === 'fdy-board-open').map((e) => e.detail.key))).toEqual(['b']);
  expect(await page.evaluate(() => window.lanes())).toBe('antre:abc dikerjakan:d qc:q selesai:');
});
```

Check: on a 375px viewport `#mA` and `#dikerjakan` must both be inside the viewport for the mouse drag; the board scrolls sideways at `min(18rem, 85vw)` per column, so Dikerjakan may start off-screen. If so, drag to the sliver of Dikerjakan that is visible (`to.x + 8`) and let auto-scroll carry it; adjust the target and keep the assertion. Verify locally only with `npx playwright test webkit/board.spec.mjs --list` (WebKit cannot launch on this mac14-arm64 laptop); CI runs it.

- [ ] **Step 2: Commit**

```bash
git add webkit/board.spec.mjs
git commit -m "test(webkit): a board card dragged by mouse, and opened by a tap"
```

---

### Task 9: Types, COMPONENTS.md, docs demo

**Files:**
- Modify: `adapters/vue/index.d.ts`, `adapters/react/index.d.ts`
- Modify: `COMPONENTS.md` (enhancer table row, new "Kanban board — `.fdy-board`" section after "Sortable list"; replace any Task 3 stub)
- Modify: `docs/index.html` (new `#sec-board` section and nav entry after `#sec-sortable`; move the 3.28 board demo there, rebuilt on board classes; script tag for `freeday-board.js`; EN map entry)

- [ ] **Step 1: Types** (both `.d.ts`, after `FdySortCheckDetail`):

```ts
/** A card's place on a board: `lane` is null on a board without swimlanes. */
export interface FdyBoardPlace { column: string; lane: string | null; index: number }
/** `fdy-board-move`, cancelable, on the destination cell. Cancel it and move the card in your state. */
export interface FdyBoardMoveDetail { key: string; from: FdyBoardPlace; to: FdyBoardPlace; order: string[]; fromOrder: string[] }
/** `fdy-board-open`: the card's title was activated (never after a drag). */
export interface FdyBoardOpenDetail { key: string; column: string; lane: string | null }
/** `fdy-board-add`: `title` is the quick-add text, or null for "More…" (open your form). */
export interface FdyBoardAddDetail { column: string; lane: string | null; title: string | null }
```

Run `npm run typecheck:react` → 0 errors.

- [ ] **Step 2: COMPONENTS.md**

Enhancer table row (after the sortable row):

```
| `data-fdy-board` | `freeday-board.js` | `FreedayBoard` | `fdy-board-move`, `fdy-board-open`, `fdy-board-add` |
```

Section (write it from spec §3–§8; it must state, in this order): the markup skeleton of spec §3 verbatim; what each attribute does; the kit-owned regions rule; whole-card drag (mouse threshold, touch hold, controls inside a card keep their press, `data-fdy-sort-grab`); the three events with their details; counts and `data-limit` / `data-limit-strict`; the "Move to…" menu; add card; the nine strings as `data-fdy-text-*` on the board; Blazor `FreedayBlazor.boardOn` with `@key`; "no virtualisation: keep a column to what one screen of scrolling shows"; one Vue example (cancel `fdy-board-move`, move the card by `to.column` / `to.index`). Every `.fdy-board*` class it names must exist in `board.css` (`test/docs.test.mjs` checks). Wrap at ~100 columns.

- [ ] **Step 3: Docs page**

In `docs/index.html`:
- add `<script src="../dist/freeday-board.js"></script>` before `freeday-sortable.js`'s tag;
- add a nav item `<a class="fdy-nav__item" href="#sec-board">Papan kanban</a>` after the sortable one, and `'#sec-board': 'Kanban board'` in the `NAV` map, and a `'sec-board': { h2: 'Kanban board', desc: '…' }` entry in the EN map;
- move the 3.28 "Grup: pindah antar-daftar" demo out of `#sec-sortable` into a new `<section class="doc-section" id="sec-board">` right after it, rebuilt on board markup (spec §3): columns Antre / Dikerjakan (`data-limit="2" data-limit-strict`) / QC (`data-limit="1"`) / Selesai, cards with `.fdy-board__open`, meta, grip and ⋮, add regions; its script listens for `fdy-board-move` (logs `from.column → to.column`), `fdy-board-open` (logs "buka <key>") and `fdy-board-add` (appends a card to the cell for a title; logs "buka form" for null), and keeps the `fdy-sort-check` refusal of "Ganti oli" into Dikerjakan;
- drop the old `.doc-board*` helper rules from the page `<style>` that the kit's board classes now replace.

Verify in Chrome with a scratch CDP probe (as in 3.28's demo): drag, refusal pill, strict limit, menu, quick-add, open — all on the docs page, after `scrollIntoView({behavior:'instant'})` and a settle wait (the page uses smooth scrolling).

- [ ] **Step 4: Gates; commit**

Run: `node tokens/build.mjs >/dev/null && node --test && npm run typecheck:react`

```bash
git add adapters/vue/index.d.ts adapters/react/index.d.ts COMPONENTS.md docs/index.html
git commit -m "docs(board): the board contract, types, and a demo on the docs page"
```

---

### Task 10: Release 3.29.0

Follow `NEXT-UP.md` §9.

- [ ] **Step 1:** Full local gates: `node tokens/build.mjs && node --test`, `npm run typecheck:react`, `npm run test:blazor`, `caffeinate -i npm run test:browser`. Record counts.
- [ ] **Step 2:** Push the branch; watch CI (`test` + `webkit`) green on it before tagging.
- [ ] **Step 3:** Manual check on a real iPhone (or the owner's): docs page `#sec-board`, press-and-hold a card, drag it to another column, and a quick swipe scrolls the board. Record the result in the CHANGELOG `### Catatan`, or say plainly that it was not done.
- [ ] **Step 4:** `npm version 3.29.0 --no-git-tag-version`; `git grep -n '3\.28\.0' -- . ':!CHANGELOG.md' ':!docs/superpowers'`; update README badges, `docs/index.html`, `docs/getting-started.md`.
- [ ] **Step 5:** CHANGELOG `## [3.29.0]` (Indonesian: Added board, whole-card drag, `refusal()`, `boardOn`; Changed none expected for ungrouped/grouped lists without `data-fdy-sort-whole`; Catatan: tests and their red evidence, the WebKit limit on touch); HANDOFF paragraph; NEXT-UP §5 row 1 "3.29 terkirim, 3.30 wrapper berikutnya", §1; all via `/humanizer:humanizer`.
- [ ] **Step 6:** Commit, ff-merge to `main`, `git tag -a v3.29.0 -m "3.29.0: kanban board"`, `git push origin main --follow-tags`, watch `publish.yml`, confirm `npm view @cahyo-dimas/freeday version --prefer-online` = 3.29.0 (allow 1–3 minutes), delete the branch.
