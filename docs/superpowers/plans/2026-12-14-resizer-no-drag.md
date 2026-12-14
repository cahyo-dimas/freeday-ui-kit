# Resizer without a drag (WCAG 2.5.7) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Both resize handles (`.fdy-resizer` and the shell's `.fdy-app__resizer`) can be resized with single clicks or taps, no drag, on one shared primitive per path (raw and core).

**Architecture:** The pane primitive on each path (`src/freeday-resizer.js`, `adapters/core/resizer.js`) gains two options, `measure()` and `onActive(on)`, and the shell's sidebar handle is rebuilt on it, bound lazily from capture-phase `pointerdown`/`keydown` on the shell root. The primitive then learns a "lifted" state: a click without a move lifts, the next primary press places the edge at the pointer, and a press back inside the handle's lift-time box, Escape, or focus leaving cancels.

**Tech Stack:** ES5 IIFE enhancers (`src/freeday-*.js`, concatenated into `dist/freeday.js` by `node tokens/build.mjs`), ESM core modules with `.d.ts` sidecars (`adapters/core/`), Vue 3 and React wrappers, Blazor RCL over the raw enhancers, browser tests over CDP (`browser/harness.mjs`), `node --test`.

**Spec:** [docs/superpowers/specs/2026-12-14-resizer-no-drag-design.md](../specs/2026-12-14-resizer-no-drag-design.md). Read §2 and §3 before starting.

## Global Constraints

- Default strings, verbatim: `resizeLifted` = `Click where the edge should go, or press Escape to cancel.`, `resizePlaced` = `Size {px} pixels.`, `resizeCancelled` = `Resize cancelled.`. Overrides: `data-fdy-text-resize-lifted`, `-resize-placed`, `-resize-cancelled`, read from ONE element (`textRoot`): the handle for a pane, the `.fdy-app` root for the shell. No ancestor lookup.
- Live region: `div.fdy-visually-hidden[aria-live="polite"][data-fdy-live="resizer"]`, one per host (`closest('dialog[open]')` or `<body>`), created on first use, same sentence twice gets a trailing ` `.
- Missing-script error, verbatim: `FreedayAppShell needs freeday-resizer.js for data-fdy-app-resizable: load freeday.js, or freeday-resizer.js.` (a `TypeError`).
- Click slop: a press that moves no more than 3px on either axis is a click (it lifts); past 3px it is a drag.
- State hook: `data-lifted` (empty value) on the handle while lifted. No CSS change: `onActive(true)` holds through the lift, and the existing `.fdy-resizer--resizing` and `.fdy-app--resizing` rules paint it.
- Bounds 192/480 and step 16 stay. Raw enhancers stay ES5 (no `const`, arrows, template strings).
- Code comments in English. No raw hex/px in component CSS (this plan touches no CSS).
- Every interaction in a browser test is trusted CDP input (`clickAt`, `dragFromTo`, `pressKey`, `Input.dispatchMouseEvent`, `Input.dispatchTouchEvent`), never `.click()` or `dispatchEvent` for the behaviour under test. Every new guard is seen red before it is trusted.
- `dist/` is committed and is what every browser fixture loads: run `npm run build` before browser tests and commit `dist/` with the source.
- Prose in `COMPONENTS.md`, `docs/index.html`, `NEXT-UP.md` and every commit message goes through `/humanizer:humanizer` before commit; no em or en dashes in new prose.
- Never commit `improvement-notes/`. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No release, tag or publish in this plan. CHANGELOG and the version bump belong to the 4.4.0 release step after it.

## File map

| File | Change |
|---|---|
| `adapters/core/resizer.js`, `.d.ts` | Owns the constants and `clampWidth`; `FdyPaneConfig.pane` becomes `measure`; options gain `onActive`, then `textRoot`; lift and place |
| `adapters/core/app-shell.js` | Imports and re-exports the constants; `bindResizer` binds the handle lazily through `bindPaneResizer` |
| `adapters/vue/components/FdyResizer.vue`, `adapters/react/components/FdyResizer.tsx` | New config shape, `onActive`, `textRoot`; React gains `data-fdy-text-*` passthrough |
| `adapters/react/components/FdyAppShell.tsx` | `data-fdy-text-*` passthrough on the root |
| `src/freeday-resizer.js` | `bindHandle(handle, options)` extracted and exposed; lift and place; three TEXT keys |
| `src/freeday-app-shell.js` | Drag, key and double-click code removed; lazy binding through `FreedayResizer.bindHandle` |
| `browser/fixtures/vanilla-resizer.html` | A floated button in the Detail pane, `window.clicks` |
| `browser/fixtures/vanilla-app-shell-no-resizer.html` | New: a resizable shell with only `freeday-app-shell.js` |
| `browser/entries/{vue,react}-resizer.*`, `browser/entries/{vue,react}-shell-resize.*` | One text override each, to prove passthrough |
| `browser/resizer.mjs`, `browser/shell-resize.mjs`, `browser/resizer-wrappers.mjs`, `browser/shell-resize-wrappers.mjs`, `browser/blazor-server.mjs` | New tests |
| `test/docs.test.mjs` | TEXT snapshot gains the three keys |
| `COMPONENTS.md`, `docs/index.html`, `NEXT-UP.md` | Docs |

---

### Task 1: Core, one primitive for both handles (no new behaviour)

**Files:**
- Modify: `adapters/core/resizer.js` (header, imports, constants, `syncPaneResizer`, `bindPaneResizer`)
- Modify: `adapters/core/resizer.d.ts`
- Modify: `adapters/core/app-shell.js` (constants block lines 30-34, `clampWidth` lines 203-212, `bindResizer` lines 254-340)
- Modify: `adapters/vue/components/FdyResizer.vue`, `adapters/react/components/FdyResizer.tsx`
- Test: existing `browser/resizer-wrappers.mjs`, `browser/shell-resize-wrappers.mjs` (must stay green)

**Interfaces:**
- Produces (used by Task 4 and the wrappers):
  - `export const RESIZER_MIN = 192; export const RESIZER_MAX = 480; export const RESIZE_STEP = 16;` and `export function clampWidth(px: number, bounds: FdyWidthBounds): number` in `adapters/core/resizer.js`.
  - `interface FdyPaneConfig { edge: FdyResizerEdge; property: string; bounds: FdyWidthBounds; measure: () => number; }`
  - `interface FdyPaneResizerOptions { config: () => FdyPaneConfig; onChange: (size: number | null) => void; onActive: (on: boolean) => void; }`
  - `bindResizer(root, {bounds, onChange})` in `app-shell.js` keeps its signature and return type (`() => void`).

- [ ] **Step 1: Move the constants and `clampWidth` into `resizer.js`**

In `adapters/core/resizer.js`, BEFORE (lines 1-16):

```js
// Freeday pane resizer behaviour, framework-agnostic (DOM helpers, zero dependencies, #150).
//
// FdyResizer in the Vue and React adapters drives its handle with these; Blazor binds the raw
// enhancer (src/freeday-resizer.js) instead. The rules are the raw enhancer's, and
// browser/resizer-wrappers.mjs holds the wrappers to them. The bounds and the step come from
// app-shell.js, so a pane handle and the shell's handle cannot drift apart.
//
// State stays with the caller: these read and write the DOM and nothing else.

import { RESIZE_STEP, SIDEBAR_MAX, SIDEBAR_MIN, clampWidth } from './app-shell.js';

export { clampWidth };

/** The size range in px when the app sets none: the shell's. */
export const RESIZER_MIN = SIDEBAR_MIN;
export const RESIZER_MAX = SIDEBAR_MAX;
```

AFTER:

```js
// Freeday resize handle behaviour, framework-agnostic (DOM helpers, zero dependencies, #150).
//
// One primitive for both handles: FdyResizer in the Vue and React adapters drives a pane handle with
// it, and bindResizer in app-shell.js drives the shell's sidebar handle with it. Blazor binds the raw
// enhancers (src/freeday-resizer.js, src/freeday-app-shell.js) instead. The rules are the raw
// enhancer's, and browser/resizer-wrappers.mjs and browser/shell-resize-wrappers.mjs hold the
// wrappers to them.
//
// State stays with the caller: these read and write the DOM and nothing else.

/** The size range in px when the app sets none, and how far one arrow key moves a handle. The same
 *  numbers as src/freeday-resizer.js and src/freeday-app-shell.js. */
export const RESIZER_MIN = 192;
export const RESIZER_MAX = 480;
export const RESIZE_STEP = 16;

/**
 * A size clamped to the bounds, in whole px.
 * @param {number} px
 * @param {{min: number, max: number}} bounds
 * @returns {number}
 */
export function clampWidth(px, bounds) {
  return Math.min(bounds.max, Math.max(bounds.min, Math.round(px)));
}
```

In `adapters/core/app-shell.js`, BEFORE (lines 30-34):

```js
/** The sidebar's width range in px when the app sets none, and how far one arrow key moves it.
 *  The same numbers as src/freeday-app-shell.js. */
export const SIDEBAR_MIN = 192;
export const SIDEBAR_MAX = 480;
export const RESIZE_STEP = 16;
```

AFTER:

```js
/** The sidebar's width range in px when the app sets none, and how far one arrow key moves it:
 *  the resizer's, which owns them. */
export const SIDEBAR_MIN = RESIZER_MIN;
export const SIDEBAR_MAX = RESIZER_MAX;
export { RESIZE_STEP, clampWidth };
```

Add to the imports at the top of `adapters/core/app-shell.js`, below the `breakpoints` import:

```js
import { RESIZER_MAX, RESIZER_MIN, RESIZE_STEP, bindPaneResizer, clampWidth } from './resizer.js';
```

Delete the old `clampWidth` from `adapters/core/app-shell.js` (its JSDoc block and the function at lines 203-212). Run `grep -n "clampWidth" adapters/core/app-shell.js` afterwards: only the import and the re-export remain.

- [ ] **Step 2: `measure` and `onActive` in the core primitive**

In `adapters/core/resizer.js`, BEFORE (`syncPaneResizer`):

```js
export function syncPaneResizer(handle, config) {
  handle.setAttribute('aria-valuemin', String(config.bounds.min));
  handle.setAttribute('aria-valuemax', String(config.bounds.max));
  handle.setAttribute('aria-valuenow', String(paneSize(config.pane, config.edge)));
}
```

AFTER:

```js
export function syncPaneResizer(handle, config) {
  handle.setAttribute('aria-valuemin', String(config.bounds.min));
  handle.setAttribute('aria-valuemax', String(config.bounds.max));
  handle.setAttribute('aria-valuenow', String(config.measure()));
}
```

In `bindPaneResizer`, make these four replacements:

BEFORE:
```js
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: paneSize(c.pane, c.edge), moved: false };
    handle.classList.add('fdy-resizer--resizing');
```
AFTER:
```js
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: c.measure(), moved: false };
    options.onActive(true);
```

BEFORE:
```js
    handle.classList.remove('fdy-resizer--resizing');
    if (d === null || !d.moved) return;
    const c = options.config();
    const settled = paneSize(c.pane, c.edge);
```
AFTER:
```js
    if (d !== null) options.onActive(false);
    if (d === null || !d.moved) return;
    const c = options.config();
    const settled = c.measure();
```

BEFORE:
```js
    const before = paneSize(c.pane, c.edge);
```
AFTER:
```js
    const before = c.measure();
```

BEFORE:
```js
    const after = paneSize(c.pane, c.edge);
```
AFTER:
```js
    const after = c.measure();
```

Also update the JSDoc above `bindPaneResizer`: replace "Pointer, keys and double-click on the handle." with "Pointer, keys and double-click on a handle, the pane's or the shell's sidebar's.".

- [ ] **Step 3: The shell's `bindResizer` becomes a lazy call to `bindPaneResizer`**

In `adapters/core/app-shell.js`, replace the whole `bindResizer` (JSDoc and function, lines 254-340) with:

```js
/**
 * The handle's pointer, keys and double-click, through bindPaneResizer. Bound lazily, at the first
 * press or key that reaches the handle, and bound again when the wrapper renders a new handle
 * element. A listener added to the target during the capture phase still runs for that event, so the
 * first press is handled. The width is written while it moves and handed to `onChange` when it
 * settles: each key, the end of a drag, and `null` after a reset.
 * @param {HTMLElement} root
 * @param {{bounds: () => {min: number, max: number}, onChange: (width: number|null) => void}} options
 * @returns {() => void} removes the listeners
 */
export function bindResizer(root, options) {
  /** @type {{handle: HTMLElement, unbind: () => void}|null} */
  let binding = null;
  const ensure = (e) => {
    const { resizer } = shellParts(root);
    if (resizer === null || !(e.target instanceof Node) || !resizer.contains(e.target)) return;
    if (binding !== null && binding.handle === resizer) return;
    if (binding !== null) binding.unbind();
    binding = {
      handle: resizer,
      unbind: bindPaneResizer(resizer, {
        config: () => ({ edge: 'right', property: '--fdy-app-sidebar-w', bounds: options.bounds(), measure: () => sidebarWidth(root) }),
        onChange: options.onChange,
        onActive: (on) => { root.classList.toggle('fdy-app--resizing', on); },
      }),
    };
  };
  root.addEventListener('pointerdown', ensure, true);
  root.addEventListener('keydown', ensure, true);
  return () => {
    root.removeEventListener('pointerdown', ensure, true);
    root.removeEventListener('keydown', ensure, true);
    if (binding !== null) binding.unbind();
  };
}
```

`writeSidebarWidth`, `sidebarWidth` and `syncResizer` stay: the wrappers call them for a stored width.

- [ ] **Step 4: Types**

In `adapters/core/resizer.d.ts`, BEFORE:

```ts
/** What a handle needs on every use, read fresh so a changed prop applies without rebinding. */
export interface FdyPaneConfig {
  pane: HTMLElement;
  edge: FdyResizerEdge;
  property: string;
  bounds: FdyWidthBounds;
}

/** What bindPaneResizer needs: the config, and where a settled size goes (`null` after a reset). */
export interface FdyPaneResizerOptions {
  config: () => FdyPaneConfig;
  onChange: (size: number | null) => void;
}
```

AFTER:

```ts
/** What a handle needs on every use, read fresh so a changed prop applies without rebinding. */
export interface FdyPaneConfig {
  edge: FdyResizerEdge;
  property: string;
  bounds: FdyWidthBounds;
  /** The current size in px: a pane's border box along the axis, or the shell's width probe. */
  measure: () => number;
}

/** What bindPaneResizer needs. */
export interface FdyPaneResizerOptions {
  config: () => FdyPaneConfig;
  /** A settled size, or `null` after a reset. */
  onChange: (size: number | null) => void;
  /** A press on the handle began (`true`), or the drag after it ended (`false`). */
  onActive: (on: boolean) => void;
}
```

Below `export declare const RESIZER_MAX: number;` add:

```ts
export declare const RESIZE_STEP: number;
```

`adapters/core/app-shell.d.ts` keeps its declarations unchanged: the names still exist with the same types.

- [ ] **Step 5: The two `FdyResizer` wrappers**

`adapters/vue/components/FdyResizer.vue`. Imports, BEFORE:

```ts
  orientationOf,
  paneOf,
  syncPaneResizer,
```
AFTER:
```ts
  orientationOf,
  paneOf,
  paneSize,
  syncPaneResizer,
```

`config()`, BEFORE:
```ts
function config(): FdyPaneConfig {
  return { pane: paneOf(props.controls), edge: props.edge, property: props.property, bounds: { min: props.min, max: props.max } };
}
```
AFTER:
```ts
function config(): FdyPaneConfig {
  return {
    edge: props.edge,
    property: props.property,
    bounds: { min: props.min, max: props.max },
    measure: (): number => paneSize(paneOf(props.controls), props.edge),
  };
}
```

`onMounted`, BEFORE:
```ts
  unbind = bindPaneResizer(el, {
    config,
    onChange: (size: number | null): void => emit('update:size', size === null ? undefined : size),
  });
```
AFTER:
```ts
  unbind = bindPaneResizer(el, {
    config,
    onChange: (size: number | null): void => emit('update:size', size === null ? undefined : size),
    onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
  });
```

`adapters/react/components/FdyResizer.tsx`. Imports: add `paneSize,` after `paneOf,`. `config`, BEFORE:
```tsx
    return { pane: paneOf(p.controls), edge: p.edge, property: p.property, bounds: { min: p.min ?? RESIZER_MIN, max: p.max ?? RESIZER_MAX } };
```
AFTER:
```tsx
    return {
      edge: p.edge,
      property: p.property,
      bounds: { min: p.min ?? RESIZER_MIN, max: p.max ?? RESIZER_MAX },
      measure: (): number => paneSize(paneOf(p.controls), p.edge),
    };
```

`bindPaneResizer` call, BEFORE:
```tsx
    return bindPaneResizer(el, {
      config,
      onChange: (size: number | null): void => {
        const report = latest.current.onSizeChange;
        if (report !== undefined) report(size === null ? undefined : size);
      },
    });
```
AFTER:
```tsx
    return bindPaneResizer(el, {
      config,
      onChange: (size: number | null): void => {
        const report = latest.current.onSizeChange;
        if (report !== undefined) report(size === null ? undefined : size);
      },
      onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
    });
```

- [ ] **Step 6: Run the gates**

Run: `npm run typecheck:react && npm run typecheck:vue`
Expected: both exit 0.

Run: `node --test browser/resizer-wrappers.mjs browser/shell-resize-wrappers.mjs browser/adapter.mjs`
Expected: all pass (the probe test "a drag measures the width once" still sees one probe: the lazy bind measures nothing).

Run: `node --test`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add adapters/core/resizer.js adapters/core/resizer.d.ts adapters/core/app-shell.js adapters/vue/components/FdyResizer.vue adapters/react/components/FdyResizer.tsx
git commit -m "refactor(resizer): the core shell handle runs on the pane primitive

measure() and onActive() let one primitive drive both handles. The
shell binds its handle lazily, at the first press or key.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Raw, the shell's handle on `FreedayResizer.bindHandle`

**Files:**
- Modify: `src/freeday-resizer.js` (`initHandle` lines 92-205, the `window.FreedayResizer` object)
- Modify: `src/freeday-app-shell.js` (header lines 28-35, `STEP` line 59, drag/key/dblclick block lines 262-324)
- Create: `browser/fixtures/vanilla-app-shell-no-resizer.html`
- Test: `browser/shell-resize.mjs` (one new test; every existing test stays green), `browser/resizer.mjs` (stays green)

**Interfaces:**
- Produces (used by Task 3):
  - `window.FreedayResizer.bindHandle(handle: HTMLElement, o: {edge: 'left'|'right'|'top'|'bottom', prop: string, bounds: () => {min: number, max: number}, measure: () => number, onActive: (on: boolean) => void, report: (size: number|null) => void, textRoot: HTMLElement}) => {sync: () => void, setSize: (px: number|null) => void, unbind: () => void}`. Internal, undocumented in `COMPONENTS.md`.
  - `growth(edge, dx, dy)` becomes a module-level function in `src/freeday-resizer.js`.

- [ ] **Step 1: The failing test**

Create `browser/fixtures/vanilla-app-shell-no-resizer.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>fixture: a resizable shell loaded file by file, without freeday-resizer.js</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
</head>
<body>
  <div class="fdy-app" id="app" data-fdy-app data-fdy-app-resizable>
    <aside class="fdy-app__sidebar">
      <nav class="fdy-nav"><a class="fdy-nav__item" href="#one"><span class="fdy-nav__label">One</span></a></nav>
    </aside>
    <div class="fdy-app__content">
      <main class="fdy-app__main" id="main" tabindex="-1"><p>Page</p></main>
    </div>
  </div>
<script>
  window.__errs = [];
  window.addEventListener('error', function (e) { window.__errs.push(e.message); });
</script>
<script src="../../dist/freeday-app-shell.js"></script>
</body>
</html>
```

In `browser/shell-resize.mjs`, below the `PAGE` constant add:

```js
const BARE = 'file://' + join(HERE, 'fixtures', 'vanilla-app-shell-no-resizer.html');
```

Append this test at the end of the file:

```js
test('a resizable shell without freeday-resizer.js still syncs its handle, and the first press throws a TypeError naming the file', { skip }, async () => {
  await withPage(BARE, async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(READY);
    assert.equal(await attr(p, 'aria-valuenow'), '248', 'the ARIA sync does not need the resizer');
    const { x, y } = await p.centerXY(HANDLE);
    await p.clickAt(x, y);
    const errs = await json(p, 'window.__errs');
    assert.ok(errs.length > 0, 'the press threw nothing');
    assert.ok(errs.every((m) => m.includes('FreedayAppShell needs freeday-resizer.js for data-fdy-app-resizable: load freeday.js, or freeday-resizer.js.')), errs.join('\n'));
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npm run build && node --test --test-name-pattern="without freeday-resizer.js" browser/shell-resize.mjs`
Expected: FAIL, `the press threw nothing` (today the shell has its own drag code).

- [ ] **Step 3: Extract `bindHandle` in `src/freeday-resizer.js`**

Above `function initHandle(handle) {` insert:

```js
  /* How much the pane grows for a pointer move of (dx, dy): it grows as the handle moves away. */
  function growth(edge, dx, dy) {
    if (edge === 'left') return -dx;
    if (edge === 'right') return dx;
    if (edge === 'top') return -dy;
    return dy;
  }

  /* Pointer, keys and double-click on one handle: the rules the pane handle and the shell's sidebar
     handle share. Internal: freeday-app-shell.js reaches it as FreedayResizer.bindHandle. Every
     option is required:
       edge          'left' | 'right' | 'top' | 'bottom', the pane edge the handle sits on
       prop          the custom property written on the handle's parent
       bounds()      {min, max} in px, read on every use
       measure()     the current size in px
       onActive(on)  a press on the handle began (true), or the drag after it ended (false)
       report(size)  a settled size, or null after a reset
       textRoot      the element the handle's data-fdy-text-* overrides are read from
     Returns {sync, setSize, unbind}. */
  function bindHandle(handle, o) {
    var parent = handle.parentElement;
    var drag = null;

    function clamp(px) {
      var b = o.bounds();
      return Math.min(b.max, Math.max(b.min, Math.round(px)));
    }
    function sync() {
      var b = o.bounds();
      handle.setAttribute('aria-valuemin', String(b.min));
      handle.setAttribute('aria-valuemax', String(b.max));
      handle.setAttribute('aria-valuenow', String(o.measure()));
    }
    function write(px) {
      if (px === null) parent.style.removeProperty(o.prop);
      else parent.style.setProperty(o.prop, px + 'px');
      sync();
    }
    /* Mid-drag only the size and aria-valuenow change, and both are known: no measure. */
    function preview(px) {
      parent.style.setProperty(o.prop, px + 'px');
      handle.setAttribute('aria-valuenow', String(px));
    }

    /* A drag writes the size on every move and reports once, on release, if it changed. */
    function onDown(e) {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      /* The start size is read once here, so a move only does arithmetic. */
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: o.measure(), moved: false };
      o.onActive(true);
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.moved = true;
      preview(clamp(drag.from + growth(o.edge, e.clientX - drag.x, e.clientY - drag.y)));
    }
    /* pointerup, pointercancel, or capture lost without a pointerup: the handle removed or hidden,
       or the browser releasing it. Without the last the handle would stay active. */
    function onEnd(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      o.onActive(false);
      if (!d.moved) return;
      var settled = o.measure();
      handle.setAttribute('aria-valuenow', String(settled));
      if (settled !== d.from) o.report(settled);
    }
    /* WAI-ARIA APG window splitter: the arrows of the axis step, Home and End go to the bounds.
       Enter is left alone. */
    function onKey(e) {
      /* Match the key first: measure() forces a layout, and Tab should not pay for one. */
      var step;
      if (e.key === GROW[o.edge]) step = STEP;
      else if (e.key === SHRINK[o.edge]) step = -STEP;
      else if (e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      var b = o.bounds();
      var before = o.measure();
      var next;
      if (step !== undefined) next = before + step;
      else if (e.key === 'Home') next = b.min;
      else next = b.max;
      write(clamp(next));
      var after = o.measure();
      if (after !== before) o.report(after);
    }
    function onDouble() {
      var overridden = parent.style.getPropertyValue(o.prop) !== '';
      write(null);
      if (overridden) o.report(null);
    }

    handle.addEventListener('pointerdown', onDown);
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
    handle.addEventListener('lostpointercapture', onEnd);
    handle.addEventListener('keydown', onKey);
    handle.addEventListener('dblclick', onDouble);

    return {
      sync: sync,
      /* A stored size: null goes back to the stylesheet's default, a number is clamped. */
      setSize: function (px) { write(px === null ? null : clamp(px)); },
      unbind: function () {
        if (drag) {
          drag = null;
          o.onActive(false);
        }
        handle.removeEventListener('pointerdown', onDown);
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onEnd);
        handle.removeEventListener('pointercancel', onEnd);
        handle.removeEventListener('lostpointercapture', onEnd);
        handle.removeEventListener('keydown', onKey);
        handle.removeEventListener('dblclick', onDouble);
      },
    };
  }
```

Replace the body of `initHandle` from `function bound(name, fallback) {` down to its closing `sync();` (lines 106-204) with:

```js
    function bound(name, fallback) {
      var n = parseInt(handle.getAttribute('data-fdy-resizer-' + name), 10);
      return n > 0 ? n : fallback;
    }
    var ops = bindHandle(handle, {
      edge: c.edge,
      prop: c.prop,
      bounds: function () { return { min: bound('min', SIZE_MIN), max: bound('max', SIZE_MAX) }; },
      measure: function () {
        var r = paneOf(handle).getBoundingClientRect();
        return Math.round(c.vertical ? r.width : r.height);
      },
      onActive: function (on) { handle.classList.toggle('fdy-resizer--resizing', on); },
      report: function (size) {
        handle.dispatchEvent(new CustomEvent('fdy-resize', { bubbles: true, detail: { size: size } }));
      },
      textRoot: handle,
    });

    /* The bounds are read on every use; this keeps their ARIA copy in step when the app changes them. */
    new MutationObserver(ops.sync).observe(handle, { attributes: true, attributeFilter: ['data-fdy-resizer-min', 'data-fdy-resizer-max'] });

    handle._fdyResizer = {
      /* Apply a stored size: null goes back to the stylesheet's default, a number is clamped. */
      setSize: function (px) {
        assertSize(px);
        ops.setSize(px);
      },
    };
    ops.sync();
```

Delete `var parent = handle.parentElement;` from `initHandle` (it now lives in `bindHandle`). In the `window.FreedayResizer` object add, after `initAll: initAll,`:

```js
    /* Internal: the shell's sidebar handle runs on the same rules (freeday-app-shell.js). */
    bindHandle: bindHandle,
```

Update the file header: after the paragraph that starts "A drag writes on every move." add the line
` * The same rules drive the shell's sidebar handle, through the internal FreedayResizer.bindHandle.`

- [ ] **Step 4: The shell drops its copy and binds lazily**

In `src/freeday-app-shell.js`, BEFORE (lines 55-59):

```js
  /* The sidebar's width range in px when the root sets none, and how far one arrow key moves it.
     The adapters' core (adapters/core/app-shell.js) holds the same three numbers. */
  var SIDEBAR_MIN = 192;
  var SIDEBAR_MAX = 480;
  var STEP = 16;
```

AFTER:

```js
  /* The sidebar's width range in px when the root sets none. freeday-resizer.js and the adapters'
     core (adapters/core/resizer.js) hold the same two numbers. */
  var SIDEBAR_MIN = 192;
  var SIDEBAR_MAX = 480;
```

Then replace lines 262-324 (from `/* The handle, delegated like the toggles` to the end of the `dblclick` listener) with:

```js
    /* The handle's pointer, keys and double-click come from freeday-resizer.js. Bound lazily, at the
       first press or key that reaches the handle: freeday.js runs this file before
       freeday-resizer.js, and a framework may replace the handle element (Blazor does when
       Resizable goes off and on), which binds the new one. A listener added to the target during the
       capture phase still runs for that event, so the first press is handled. */
    var binding = null;
    function bindResizer(e) {
      var r = resizer();
      if (!r || !r.contains(e.target) || (binding && binding.handle === r)) return;
      var api = window.FreedayResizer;
      if (!api || typeof api.bindHandle !== 'function') {
        throw new TypeError('FreedayAppShell needs freeday-resizer.js for data-fdy-app-resizable: load freeday.js, or freeday-resizer.js.');
      }
      if (binding) binding.unbind();
      binding = {
        handle: r,
        unbind: api.bindHandle(r, {
          edge: 'right',
          prop: '--fdy-app-sidebar-w',
          bounds: function () { return { min: bound('min', SIDEBAR_MIN), max: bound('max', SIDEBAR_MAX) }; },
          measure: currentWidth,
          onActive: function (on) { app.classList.toggle('fdy-app--resizing', on); },
          report: report,
          textRoot: app,
        }).unbind,
      };
    }
    app.addEventListener('pointerdown', bindResizer, true);
    app.addEventListener('keydown', bindResizer, true);
```

Update the header comment (lines 28-35). BEFORE:

```js
 * data-fdy-app-resizable adds a drag handle on the sidebar's edge (#146): a `.fdy-app__resizer`
 * with role="separator", inserted after the sidebar unless the markup already has one, which is
 * adopted as written. Pointer, ArrowLeft/ArrowRight (16px), Home/End (the bounds) and a
 * double-click (the stylesheet's default) resize the sidebar between data-fdy-app-sidebar-min and
```

AFTER:

```js
 * data-fdy-app-resizable adds a drag handle on the sidebar's edge (#146): a `.fdy-app__resizer`
 * with role="separator", inserted after the sidebar unless the markup already has one, which is
 * adopted as written. Its input comes from freeday-resizer.js (FreedayResizer.bindHandle), which
 * must be loaded too: freeday.js has it. Pointer, ArrowLeft/ArrowRight (16px), Home/End (the
 * bounds) and a double-click (the stylesheet's default) resize the sidebar between data-fdy-app-sidebar-min and
```

- [ ] **Step 5: Run the shell and resizer specs**

Run: `npm run build && node --test browser/shell-resize.mjs browser/resizer.mjs`
Expected: all pass, the new test included. In particular "a drag and a double-click that land on a child of an authored handle", "a drag that loses pointer capture ends", "a pointermove from another pointer", "a second pointerdown on the handle during a drag is ignored", "a drag measures the width once, at the press" and "focus on the handle moves to the visible toggle" stay green: they are the evidence the merge changed no old behaviour.

Run: `node --test browser/app-shell.mjs browser/shell-regions.mjs browser/text-override.mjs browser/vanilla.mjs && node --test`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/freeday-resizer.js src/freeday-app-shell.js dist/ browser/fixtures/vanilla-app-shell-no-resizer.html browser/shell-resize.mjs
git commit -m "refactor(app-shell): the sidebar handle runs on FreedayResizer

The shell drops its own drag, key and double-click code and binds its
handle through the internal FreedayResizer.bindHandle, at the first
press or key. Loaded without freeday-resizer.js, that first press
throws a TypeError naming the file.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Raw, lift and place

**Files:**
- Modify: `src/freeday-resizer.js` (constants, `TEXT`, new `announce` and `swallowClick`, `bindHandle` replaced whole)
- Modify: `browser/fixtures/vanilla-resizer.html` (Detail pane, click counter)
- Modify: `test/docs.test.mjs:553-555` (TEXT snapshot)
- Test: `browser/resizer.mjs`, `browser/shell-resize.mjs`

**Interfaces:**
- Consumes: `bindHandle(handle, o)` and its options from Task 2, unchanged.
- Produces: `data-lifted` on a lifted handle; the live region `[data-fdy-live="resizer"]`; TEXT keys `resizeLifted`, `resizePlaced`, `resizeCancelled`.

- [ ] **Step 1: Fixture**

In `browser/fixtures/vanilla-resizer.html`, BEFORE:

```html
          <div class="pane-main">Detail</div>
```
AFTER:
```html
          <div class="pane-main">Detail <button type="button" id="detail-btn" style="float:right">Open</button></div>
```

BEFORE:
```js
  window.resizes = [];
```
AFTER:
```js
  window.resizes = [];
  /* Clicks that reached the Detail pane's button: a press that places a lifted edge must not count. */
  window.clicks = 0;
  document.getElementById('detail-btn').addEventListener('click', function () { window.clicks += 1; });
```

- [ ] **Step 2: The failing pane tests**

In `browser/resizer.mjs`, below the `json` helper add:

```js
/* The live region the resizer speaks through, or '' before its first sentence. */
const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const LIFTED_TEXT = 'Click where the edge should go, or press Escape to cancel.';
const lifted = (p, sel) => p.evalJS(`document.querySelector('${sel}').hasAttribute('data-lifted')`);
const leftOf = (p, sel) => p.evalJS(`document.querySelector('${sel}').getBoundingClientRect().left`);
/* #p-right is 300px by default, between 200 and 400, and grows with x: the size a pointer at x gives. */
const rightSizeAt = (x, left) => Math.min(400, Math.max(200, Math.round(300 + x - left)));
const move = (p, x, y) => p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
/* A real double-click: two press/release pairs at one point, clickCount 1 then 2. */
const dblClickAt = async (p, x, y) => {
  await move(p, x, y);
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};
const tap = async (p, x, y) => {
  await p.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await p.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.evalJS('new Promise((r) => setTimeout(r, 100))');
};
```

Append these tests at the end of `browser/resizer.mjs`:

```js
test('a click without a move lifts a pane handle: focus, the painted line, data-lifted, and the lift announced', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    await p.clickAt(x, y);
    assert.deepEqual(await json(p, `(() => { const h = document.getElementById('h-right');
      return [h.hasAttribute('data-lifted'), document.activeElement === h, h.classList.contains('fdy-resizer--resizing')]; })()`),
      [true, true, true]);
    assert.equal(await p.evalJS(LIVE), LIFTED_TEXT);
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('a lifted pane handle follows the mouse live, clamped, and reports nothing until it is placed', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    await p.clickAt(x, y);
    await move(p, Math.round(left) + 50, y);
    await p.waitFor(`window.sizeOf('p-right') === ${rightSizeAt(Math.round(left) + 50, left)}`);
    assert.equal(await p.evalJS(`document.getElementById('h-right').getAttribute('aria-valuenow')`), String(rightSizeAt(Math.round(left) + 50, left)));
    await move(p, Math.round(left) + 400, y);
    await p.waitFor(`window.sizeOf('p-right') === 400`);
    assert.deepEqual(await json(p, 'window.resizes'), []);
    assert.equal(await lifted(p, '#h-right'), true);
  });
});

test('a press outside the handle places the edge there, reports once, and swallows the click under it', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    await p.clickAt(x, y);
    await p.clickCenter('#detail-btn');
    await p.waitFor('window.resizes.length === 1');
    /* The button sits past the maximum, so the edge stops at 400 and the press lands on the button. */
    assert.deepEqual(await json(p, 'window.resizes'), [['h-right', 400]]);
    assert.equal(await p.evalJS(`window.sizeOf('p-right')`), 400);
    assert.equal(await p.evalJS('window.clicks'), 0, 'the click under the placing press fired');
    assert.equal(await lifted(p, '#h-right'), false);
    assert.equal(await p.evalJS(`document.getElementById('h-right').classList.contains('fdy-resizer--resizing')`), false);
    assert.equal(await p.evalJS(LIVE), 'Size 400 pixels.');
    await p.clickCenter('#detail-btn');
    assert.equal(await p.evalJS('window.clicks'), 1, 'the next click was eaten as well');
  });
});

for (const [how, cancel] of [
  ['a press back on the handle', async (p, at) => { await p.clickAt(at.x, at.y); }],
  ['Escape', async (p) => { await p.pressKey('Escape'); }],
  ['Tab', async (p) => { await p.pressKey('Tab'); }],
]) {
  test(`${how} cancels a lift: the size returns, nothing reports, and the cancel is announced`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await start(p);
      const at = await p.centerXY('#h-right');
      const left = await leftOf(p, '#h-right');
      await p.clickAt(at.x, at.y);
      await move(p, Math.round(left) + 50, at.y);
      await p.waitFor(`window.sizeOf('p-right') === ${rightSizeAt(Math.round(left) + 50, left)}`);
      await cancel(p, at);
      await p.waitFor(`window.sizeOf('p-right') === 300`);
      assert.equal(await p.evalJS(`document.getElementById('s-right').style.getPropertyValue('--right-w')`), '');
      assert.deepEqual(await json(p, 'window.resizes'), []);
      assert.equal(await lifted(p, '#h-right'), false);
      assert.equal(await p.evalJS(LIVE), 'Resize cancelled.');
    });
  });
}

test('an arrow while lifted steps from the live size, reports against the lift, and ends the lift', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    const live = rightSizeAt(Math.round(left) + 50, left);
    await p.clickAt(x, y);
    await move(p, Math.round(left) + 50, y);
    await p.waitFor(`window.sizeOf('p-right') === ${live}`);
    await p.pressKey('ArrowRight');
    await p.waitFor('window.resizes.length === 1');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-right', Math.min(400, live + 16)]]);
    assert.equal(await lifted(p, '#h-right'), false);
    await move(p, Math.round(left) + 100, y);
    assert.equal(await p.evalJS(`window.sizeOf('p-right')`), Math.min(400, live + 16), 'a move after the key still resized');
  });
});

test('a double-click still resets with one null report, through the lift its first click makes', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.getElementById('h-right').focus()`);
    await p.pressKey('End');
    await p.waitFor(`window.sizeOf('p-right') === 400`);
    const { x, y } = await p.centerXY('#h-right');
    await dblClickAt(p, x, y);
    await p.waitFor(`window.sizeOf('p-right') === 300`);
    assert.deepEqual(await json(p, 'window.resizes'), [['h-right', 400], ['h-right', null]]);
    assert.equal(await lifted(p, '#h-right'), false);
  });
});

test('touch: a tap lifts a pane handle and a second tap places the edge where it lands', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    try {
      await tap(p, x, y);
      assert.equal(await lifted(p, '#h-right'), true, 'the tap did not lift');
      const at = Math.round(left) + 60;
      await tap(p, at, y);
      await p.waitFor('window.resizes.length === 1');
      assert.deepEqual(await json(p, 'window.resizes'), [['h-right', rightSizeAt(at, left)]]);
      assert.equal(await lifted(p, '#h-right'), false);
    } finally {
      await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  });
});

test('a lifted handle that is hidden ends the lift without a word and puts the size back', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    await p.clickAt(x, y);
    await move(p, Math.round(left) + 50, y);
    await p.waitFor(`window.sizeOf('p-right') === ${rightSizeAt(Math.round(left) + 50, left)}`);
    await p.evalJS(`document.getElementById('h-right').hidden = true`);
    await p.waitFor(`window.sizeOf('p-right') === 300`);
    assert.equal(await lifted(p, '#h-right'), false);
    assert.equal(await p.evalJS(`document.getElementById('h-right').classList.contains('fdy-resizer--resizing')`), false);
    assert.equal(await p.evalJS(LIVE), LIFTED_TEXT, 'a hidden handle announced a cancel');
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('a lifted handle that is removed leaves no listener behind: the next click lands', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    await p.clickAt(x, y);
    await p.evalJS(`document.getElementById('h-right').remove()`);
    await p.clickCenter('#detail-btn');
    assert.equal(await p.evalJS('window.clicks'), 1, 'a press after the handle was removed was swallowed');
    assert.equal(await p.evalJS(`window.sizeOf('p-right')`), 300);
    assert.deepEqual(await json(p, 'window.resizes'), []);
    assert.equal(await p.evalJS(LIVE), LIFTED_TEXT, 'a removed handle announced a cancel');
  });
});
```

- [ ] **Step 3: The failing shell tests**

In `browser/shell-resize.mjs`, below `SIDEBAR_STILL` add:

```js
const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const lifted = () => `document.querySelector('${HANDLE}').hasAttribute('data-lifted')`;
const resizing = `document.getElementById('app').classList.contains('fdy-app--resizing')`;
```

Append these tests (before the missing-script test from Task 2 or after it, either is fine):

```js
test('a click lifts the sidebar handle and a press in the page places the edge there, once', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    const left = await p.evalJS(`document.querySelector('${HANDLE}').getBoundingClientRect().left`);
    await p.clickAt(x, y);
    assert.deepEqual([await p.evalJS(lifted()), await p.evalJS(resizing)], [true, true]);
    assert.equal(await p.evalJS(LIVE), 'Click where the edge should go, or press Escape to cancel.');
    const at = Math.round(left) + 100;
    const expected = Math.min(480, Math.round(248 + at - left));
    await p.clickAt(at, y);
    await p.waitFor(settled(expected));
    assert.deepEqual(await json(p, 'window.resizes'), [expected]);
    assert.deepEqual([await p.evalJS(lifted()), await p.evalJS(resizing)], [false, false]);
    assert.equal(await p.evalJS(LIVE), `Size ${expected} pixels.`);
  });
});

test('Escape cancels a lifted sidebar: the width returns and nothing reports', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.clickAt(x, y);
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 100, y });
    await p.waitFor(`window.sidebarWidth() > 300`);
    await p.pressKey('Escape');
    await p.waitFor(settled(248));
    assert.equal(await p.evalJS('window.inlineWidth()'), '');
    assert.deepEqual(await json(p, 'window.resizes'), []);
    assert.equal(await p.evalJS(LIVE), 'Resize cancelled.');
  });
});

test('collapsing the nav while the handle is lifted ends the lift without a word', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.clickAt(x, y);
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 100, y });
    await p.waitFor(`window.sidebarWidth() > 300`);
    await p.evalJS(`FreedayAppShell.setVisible(document.getElementById('app'), false)`);
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
    assert.equal(await p.evalJS(lifted()), false);
    assert.equal(await p.evalJS(resizing), false);
    assert.equal(await p.evalJS('window.inlineWidth()'), '', 'the width the lift wrote stayed');
    assert.equal(await p.evalJS(LIVE), 'Click where the edge should go, or press Escape to cancel.', 'the collapse announced a cancel');
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('data-fdy-text-resize-lifted on the root rewords the lift', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.getElementById('app').setAttribute('data-fdy-text-resize-lifted', 'Klik tempat tepi baru.')`);
    const { x, y } = await p.centerXY(HANDLE);
    await p.clickAt(x, y);
    assert.equal(await p.evalJS(LIVE), 'Klik tempat tepi baru.');
  });
});
```

- [ ] **Step 4: Run them to see them fail**

Run: `npm run build && node --test browser/resizer.mjs browser/shell-resize.mjs`
Expected: the new lift tests FAIL (no `data-lifted`, no live region). Old tests pass.

- [ ] **Step 5: Implement the lift in `src/freeday-resizer.js`**

Below `var STEP = 16;` add:

```js
  /* How far a press may travel and still be a click that lifts, not a drag: a finger jitters. */
  var SLOP = 3;
```

BEFORE (the TEXT table):
```js
  var TEXT = {
    resize: 'Resize panel'
  };
```
AFTER:
```js
  var TEXT = {
    resize: 'Resize panel',
    resizeLifted: 'Click where the edge should go, or press Escape to cancel.',
    resizePlaced: 'Size {px} pixels.',
    resizeCancelled: 'Resize cancelled.'
  };
```

Below `textOf` add:

```js
  /* The live region a handle speaks through: one per host, the open dialog the handle sits in or
     <body>, as freeday-sortable.js does it. */
  function announce(message, near) {
    var host = near.closest('dialog[open]') || document.body;
    var live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="resizer"]');
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('data-fdy-live', 'resizer');
      host.appendChild(live);
    }
    /* The same sentence twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + ' ' : message;
  }

  /* Stop the click that follows a press the lift took, so a link or a button under it does not
     fire. The next press or key clears it, so a press that produced no click eats nothing later.
     A dblclick still fires after a swallowed click. */
  function swallowClick() {
    function done() {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerdown', done, true);
      document.removeEventListener('keydown', done, true);
    }
    function onClick(e) {
      e.preventDefault();
      e.stopPropagation();
      done();
    }
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerdown', done, true);
    document.addEventListener('keydown', done, true);
  }
```

Replace the whole `bindHandle` function from Task 2, and the comment block above it, with:

```js
  /* Pointer, keys, double-click and the lift on one handle: the rules the pane handle and the
     shell's sidebar handle share. Internal: freeday-app-shell.js reaches it as
     FreedayResizer.bindHandle. Every option is required:
       edge          'left' | 'right' | 'top' | 'bottom', the pane edge the handle sits on
       prop          the custom property written on the handle's parent
       bounds()      {min, max} in px, read on every use
       measure()     the current size in px
       onActive(on)  a press on the handle began (true), or the drag or lift after it ended (false)
       report(size)  a settled size, or null after a reset
       textRoot      the element data-fdy-text-resize-lifted, -placed and -cancelled are read from
     WCAG 2.5.7: a click or a tap without a move lifts the handle, and the next primary press places
     the edge at the pointer. A press inside the box the handle had at the lift, Escape, or focus
     leaving cancels. While a mouse is lifted the edge follows it, so the handle is always under the
     pointer: the box is taken once, at the lift, in viewport coordinates.
     Returns {sync, setSize, unbind}. */
  function bindHandle(handle, o) {
    var parent = handle.parentElement;
    var drag = null;
    var lift = null;

    function clamp(px) {
      var b = o.bounds();
      return Math.min(b.max, Math.max(b.min, Math.round(px)));
    }
    function sync() {
      var b = o.bounds();
      handle.setAttribute('aria-valuemin', String(b.min));
      handle.setAttribute('aria-valuemax', String(b.max));
      handle.setAttribute('aria-valuenow', String(o.measure()));
    }
    function write(px) {
      if (px === null) parent.style.removeProperty(o.prop);
      else parent.style.setProperty(o.prop, px + 'px');
      sync();
    }
    /* Mid-drag and mid-lift only the size and aria-valuenow change, and both are known: no measure. */
    function preview(px) {
      parent.style.setProperty(o.prop, px + 'px');
      handle.setAttribute('aria-valuenow', String(px));
    }
    function say(key) {
      announce(textOf(o.textRoot, key), handle);
    }

    /* Ends the lift and keeps the size written now; returns the lift that ended. */
    function endLift() {
      var l = lift;
      lift = null;
      handle.removeAttribute('data-lifted');
      document.removeEventListener('pointerdown', onLiftedPress, true);
      document.removeEventListener('pointermove', onLiftedMove, true);
      handle.removeEventListener('focusout', onLiftedBlur);
      o.onActive(false);
      return l;
    }
    /* The value the property had at the lift, back on the parent. */
    function restore(l) {
      if (l.prior === '') parent.style.removeProperty(o.prop);
      else parent.style.setProperty(o.prop, l.prior);
    }
    /* The reader cancelled: the size goes back and nothing is reported. */
    function cancelLift() {
      restore(endLift());
      sync();
      say('resizeCancelled');
    }
    /* The handle was hidden or removed, which is the page going away, not the reader: the lift
       ends without a word. */
    function abandonLift() {
      restore(endLift());
    }
    /* Tab, a click elsewhere the lift did not take, or the handle going away. Chrome blurs a focused
       handle that is hidden or removed, and the lift keeps it focused, so this is also how a hidden
       or removed handle ends the lift. A removal fires focusout while the handle is still connected:
       look once the removal is done. */
    function onLiftedBlur() {
      if (!lift) return;
      if (handle.hidden) {
        abandonLift();
        return;
      }
      setTimeout(function () {
        if (!lift) return;
        if (handle.isConnected) cancelLift();
        else abandonLift();
      }, 0);
    }
    /* A mouse or a pen that hovers: the edge follows it, as a drag would. A finger has no hover. */
    function onLiftedMove(e) {
      if (!lift) return;
      if (e.pointerType === 'touch' || e.buttons !== 0) return;
      preview(clamp(lift.from + growth(o.edge, e.clientX - lift.x, e.clientY - lift.y)));
    }
    function onLiftedPress(e) {
      if (!lift || e.button !== 0) return;
      /* The press belongs to the lift: nothing under it, the handle's own drag included, sees it. */
      e.stopPropagation();
      swallowClick();
      var b = lift.box;
      if (e.clientX >= b.left && e.clientX < b.right && e.clientY >= b.top && e.clientY < b.bottom) {
        cancelLift();
        return;
      }
      e.preventDefault();
      var l = endLift();
      write(clamp(l.from + growth(o.edge, e.clientX - l.x, e.clientY - l.y)));
      var settled = o.measure();
      if (settled !== l.from) o.report(settled);
      announce(textOf(o.textRoot, 'resizePlaced').replace('{px}', String(settled)), handle);
    }
    function startLift(from) {
      var box = handle.getBoundingClientRect();
      lift = { from: from, prior: parent.style.getPropertyValue(o.prop), x: box.left, y: box.top, box: box };
      handle.setAttribute('data-lifted', '');
      handle.focus({ preventScroll: true });
      document.addEventListener('pointerdown', onLiftedPress, true);
      document.addEventListener('pointermove', onLiftedMove, true);
      handle.addEventListener('focusout', onLiftedBlur);
      say('resizeLifted');
    }

    /* A press that moves past SLOP is a drag: it writes the size on every move and reports once, on
       release, if it changed. A press released before that is a click, and lifts. */
    function onDown(e) {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      /* The start size is read once here, so a move only does arithmetic. */
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: o.measure(), moved: false };
      o.onActive(true);
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      var dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) <= SLOP && Math.abs(dy) <= SLOP) return;
      drag.moved = true;
      preview(clamp(drag.from + growth(o.edge, dx, dy)));
    }
    function settle(d) {
      o.onActive(false);
      var settled = o.measure();
      handle.setAttribute('aria-valuenow', String(settled));
      if (settled !== d.from) o.report(settled);
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      if (d.moved) settle(d);
      else startLift(d.from);
    }
    /* pointercancel, or capture lost without a pointerup: the handle removed or hidden, or the
       browser releasing it. A drag still settles; a press that never moved lifts nothing. */
    function onLost(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      if (d.moved) settle(d);
      else o.onActive(false);
    }
    /* WAI-ARIA APG window splitter: the arrows of the axis step, Home and End go to the bounds.
       Enter is left alone. While lifted, Escape cancels, and a step ends the lift at the new size. */
    function onKey(e) {
      if (lift && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancelLift();
        return;
      }
      /* Match the key first: measure() forces a layout, and Tab should not pay for one. */
      var step;
      if (e.key === GROW[o.edge]) step = STEP;
      else if (e.key === SHRINK[o.edge]) step = -STEP;
      else if (e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      var b = o.bounds();
      var now = o.measure();
      /* A step while lifted starts from the live size and is reported against the size at the lift. */
      var before = lift ? lift.from : now;
      var next;
      if (step !== undefined) next = now + step;
      else if (e.key === 'Home') next = b.min;
      else next = b.max;
      if (lift) endLift();
      write(clamp(next));
      var after = o.measure();
      if (after !== before) o.report(after);
    }
    function onDouble() {
      var overridden = parent.style.getPropertyValue(o.prop) !== '';
      write(null);
      if (overridden) o.report(null);
    }

    handle.addEventListener('pointerdown', onDown);
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onLost);
    handle.addEventListener('lostpointercapture', onLost);
    handle.addEventListener('keydown', onKey);
    handle.addEventListener('dblclick', onDouble);

    return {
      sync: sync,
      /* A stored size: null goes back to the stylesheet's default, a number is clamped. */
      setSize: function (px) { write(px === null ? null : clamp(px)); },
      unbind: function () {
        if (lift) abandonLift();
        if (drag) {
          drag = null;
          o.onActive(false);
        }
        handle.removeEventListener('pointerdown', onDown);
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onLost);
        handle.removeEventListener('lostpointercapture', onLost);
        handle.removeEventListener('keydown', onKey);
        handle.removeEventListener('dblclick', onDouble);
      },
    };
  }
```

In the file header, after the "A drag writes on every move." paragraph, add:

```
 * WCAG 2.5.7: a click or a tap without a move (3px or less) lifts the handle (data-lifted, focus,
 * announced in a polite live region), and the next primary press places the edge at the pointer;
 * the press is swallowed and its click stopped. A press back on the handle, Escape, or focus leaving
 * cancels. A mouse moves the edge live while lifted. The three sentences are data-fdy-text-resize-lifted,
 * -resize-placed ({px}) and -resize-cancelled on the handle.
```

- [ ] **Step 6: The TEXT snapshot**

In `test/docs.test.mjs`, BEFORE:

```js
    'freeday-resizer.js': {
      resize: 'Resize panel',
    },
```
AFTER:
```js
    'freeday-resizer.js': {
      resize: 'Resize panel',
      resizeLifted: 'Click where the edge should go, or press Escape to cancel.',
      resizePlaced: 'Size {px} pixels.',
      resizeCancelled: 'Resize cancelled.',
    },
```

- [ ] **Step 7: Run the specs**

Run: `npm run build && node --test browser/resizer.mjs browser/shell-resize.mjs`
Expected: all pass, old and new.

- [ ] **Step 8: Prove four guards red by mutation, then restore**

Do each mutation alone in `src/freeday-resizer.js`, run `npm run build && node --test browser/resizer.mjs`, see the named test fail, then undo it (`git diff src/freeday-resizer.js` shows only the intended Task 3 change again):

1. Delete the line `swallowClick();` in `onLiftedPress`. Expected red: "a press outside the handle places the edge there…" (`the click under the placing press fired`) and "a press back on the handle cancels…" stays green.
2. Replace the box test with `if (false) {`. Expected red: "a press back on the handle cancels a lift…".
3. In `onLiftedBlur`, delete the `if (handle.hidden) { … }` block. Expected red: "a lifted handle that is hidden ends the lift…" (`a hidden handle announced a cancel`). Then, separately, replace the `setTimeout(…, 0)` block with `cancelLift();`. Expected red: "a lifted handle that is removed…" (`a removed handle announced a cancel`).
4. Replace `if (!drag.moved && Math.abs(dx) <= SLOP && Math.abs(dy) <= SLOP) return;` with nothing, and in `onUp` change `else startLift(d.from);` to `else o.onActive(false);`. Expected red: every lift test.

Record which test went red for each in the task report.

- [ ] **Step 9: The rest of the gate**

Run: `node --test && node --test browser/app-shell.mjs browser/shell-regions.mjs browser/text-override.mjs browser/vanilla.mjs browser/sortable.mjs`
Expected: all pass.

- [ ] **Step 10: Commit**

```bash
git add src/freeday-resizer.js dist/ test/docs.test.mjs browser/fixtures/vanilla-resizer.html browser/resizer.mjs browser/shell-resize.mjs
git commit -m "feat(resizer): resize without a drag, on both raw handles (WCAG 2.5.7)

A click or a tap without a move lifts the handle and the next press
places the edge there. A press back on the handle, Escape or Tab
cancels. Three new strings, overridable with data-fdy-text-*.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Core, lift and place, and text passthrough

**Files:**
- Modify: `adapters/core/resizer.js` (new `TEXT`, `textOf`, `announce`, `swallowClick`, `SLOP`; `bindPaneResizer` replaced whole)
- Modify: `adapters/core/resizer.d.ts` (`textRoot`)
- Modify: `adapters/core/app-shell.js` (`bindResizer` passes `textRoot: root`)
- Modify: `adapters/vue/components/FdyResizer.vue`, `adapters/react/components/FdyResizer.tsx`, `adapters/react/components/FdyAppShell.tsx`
- Modify: `browser/entries/vue-resizer.js`, `browser/entries/react-resizer.tsx`, `browser/entries/vue-shell-resize.js`, `browser/entries/react-shell-resize.tsx`
- Test: `browser/resizer-wrappers.mjs`, `browser/shell-resize-wrappers.mjs`

**Interfaces:**
- Consumes: `FdyPaneConfig` and `FdyPaneResizerOptions` from Task 1.
- Produces: `FdyPaneResizerOptions.textRoot: HTMLElement`; `FdyResizerProps` and `FdyAppShellProps` (React) gain `` [text: `data-fdy-text-${string}`]: string | undefined ``.

- [ ] **Step 1: Text overrides in the entries**

`browser/entries/vue-resizer.js`: in the `h(FdyResizer, {` call for `id: 'rz'` (line 29), add the prop `'data-fdy-text-resize-placed': 'Width {px}.',` after `accent: true,`.

`browser/entries/react-resizer.tsx`, BEFORE:
```tsx
        <FdyResizer id="rz" controls="rz-pane" edge="left" property="--rz-w" min={200} max={max} size={size} accent={true}
```
AFTER:
```tsx
        <FdyResizer id="rz" controls="rz-pane" edge="left" property="--rz-w" min={200} max={max} size={size} accent={true}
                    data-fdy-text-resize-placed="Width {px}."
```

`browser/entries/vue-shell-resize.js`, BEFORE:
```js
      title: 'Orders',
      resizable: resizable.value,
```
AFTER:
```js
      title: 'Orders',
      'data-fdy-text-resize-cancelled': 'Batal.',
      resizable: resizable.value,
```

`browser/entries/react-shell-resize.tsx`, BEFORE:
```tsx
      title="Orders"
      resizable={resizable}
```
AFTER:
```tsx
      title="Orders"
      data-fdy-text-resize-cancelled="Batal."
      resizable={resizable}
```

- [ ] **Step 2: The failing wrapper tests**

In `browser/resizer-wrappers.mjs`, below `pause` add:

```js
const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const lifted = (p) => p.evalJS(`document.getElementById('rz').hasAttribute('data-lifted')`);
```

Inside the `for (const [stack, file] …)` loop, at its end, add:

```js
  test(`${stack}: a click lifts, a press in the page places the edge there once, and swallows the click under it`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`window.__clicks = 0; document.addEventListener('click', () => { window.__clicks += 1; }); true`);
      const { x, y } = await p.centerXY('#rz');
      const left = await p.evalJS(`document.getElementById('rz').getBoundingClientRect().left`);
      await p.clickAt(x, y);
      assert.equal(await lifted(p), true);
      assert.equal(await p.evalJS(LIVE), 'Click where the edge should go, or press Escape to cancel.');
      /* A left-edge pane grows as the pointer goes left of the line. */
      const at = Math.round(left) - 60;
      const expected = Math.min(400, Math.max(200, Math.round(300 + left - at)));
      await p.clickAt(at, y);
      await p.waitFor('window.rz.reported.length === 1');
      assert.deepEqual(await json(p, 'window.rz.reported'), [expected]);
      assert.deepEqual([await paneWidth(p), await attr(p, 'aria-valuenow')], [expected, String(expected)]);
      assert.equal(await lifted(p), false);
      assert.equal(await p.evalJS('window.__clicks'), 1, 'only the lifting click reached the document');
      assert.equal(await p.evalJS(LIVE), `Width ${expected}.`, 'data-fdy-text-resize-placed did not reach the handle');
    });
  });

  test(`${stack}: Escape cancels a lift that moved the edge: the size returns and nothing reports`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY('#rz');
      const left = await p.evalJS(`document.getElementById('rz').getBoundingClientRect().left`);
      await p.clickAt(x, y);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(left) - 60, y });
      await p.waitFor(`Math.round(document.getElementById('rz-pane').getBoundingClientRect().width) > 340`);
      await p.pressKey('Escape');
      await p.waitFor(`Math.round(document.getElementById('rz-pane').getBoundingClientRect().width) === 300`);
      assert.equal(await written(p), '');
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
      assert.equal(await lifted(p), false);
      assert.equal(await p.evalJS(LIVE), 'Resize cancelled.');
    });
  });
```

In `browser/shell-resize-wrappers.mjs`, below `SIDEBAR_STILL` add:

```js
const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const liftedNow = `document.querySelector('${HANDLE}').hasAttribute('data-lifted')`;
const resizingNow = `document.querySelector('.fdy-app').classList.contains('fdy-app--resizing')`;
```

Inside its `for` loop, at the end, add:

```js
  test(`${stack}: a click lifts the sidebar handle, a press places it once, and Escape on a second lift cancels`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY(HANDLE);
      const left = await p.evalJS(`document.querySelector('${HANDLE}').getBoundingClientRect().left`);
      await p.clickAt(x, y);
      assert.deepEqual([await p.evalJS(liftedNow), await p.evalJS(resizingNow)], [true, true]);
      const at = Math.round(left) + 100;
      const expected = Math.min(480, Math.round(248 + at - left));
      await p.clickAt(at, y);
      await p.waitFor(`window.shell.width() === ${expected}`);
      assert.deepEqual(await json(p, 'window.shell.reported'), [expected]);
      assert.deepEqual([await p.evalJS(liftedNow), await p.evalJS(resizingNow)], [false, false]);
      const again = await p.centerXY(HANDLE);
      await p.clickAt(again.x, again.y);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: again.x + 60, y: again.y });
      await p.waitFor(`${width} > ${expected}`);
      await p.pressKey('Escape');
      await p.waitFor(`${width} === ${expected}`);
      assert.deepEqual(await json(p, 'window.shell.reported'), [expected]);
      assert.equal(await p.evalJS(LIVE), 'Batal.', 'data-fdy-text-resize-cancelled did not reach the root');
    });
  });
```

- [ ] **Step 3: Run them to see them fail**

Run: `npm run build && node --test browser/resizer-wrappers.mjs browser/shell-resize-wrappers.mjs`
Expected: the new tests FAIL (no `data-lifted`). React `typecheck` may also fail on `data-fdy-text-*` in the entries; that is part of the red.

- [ ] **Step 4: Implement the lift in `adapters/core/resizer.js`**

Below the `KEYS` constant add:

```js
/** How far a press may travel and still be a click that lifts, not a drag: a finger jitters. */
const SLOP = 3;

/* The lift's sentences, English by default, overridable with data-fdy-text-<kebab key> on the
   options' textRoot, as on the raw path. */
const TEXT = {
  resizeLifted: 'Click where the edge should go, or press Escape to cancel.',
  resizePlaced: 'Size {px} pixels.',
  resizeCancelled: 'Resize cancelled.',
};

/**
 * @param {HTMLElement} root
 * @param {'resizeLifted'|'resizePlaced'|'resizeCancelled'} key
 * @returns {string}
 */
function textOf(root, key) {
  const custom = root.getAttribute(`data-fdy-text-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`);
  return custom !== null && custom !== '' ? custom : TEXT[key];
}

/**
 * Say `message` in the polite live region of the handle's host, the open dialog it sits in or
 * <body>. One region per host, the one the raw enhancer uses too.
 * @param {string} message
 * @param {HTMLElement} near
 */
function announce(message, near) {
  const host = near.closest('dialog[open]') ?? document.body;
  let live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="resizer"]');
  if (live === null) {
    live = document.createElement('div');
    live.className = 'fdy-visually-hidden';
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('data-fdy-live', 'resizer');
    host.appendChild(live);
  }
  /* The same sentence twice in a row is no change, and a live region announces changes. */
  live.textContent = live.textContent === message ? `${message} ` : message;
}

/* Stop the click that follows a press the lift took, so a link or a button under it does not fire.
   The next press or key clears it, so a press that produced no click eats nothing later. A dblclick
   still fires after a swallowed click. */
function swallowClick() {
  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  const done = () => {
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('pointerdown', done, true);
    document.removeEventListener('keydown', done, true);
  };
  document.addEventListener('click', onClick, true);
  document.addEventListener('pointerdown', done, true);
  document.addEventListener('keydown', done, true);
}
```

Replace the whole `bindPaneResizer` (JSDoc and function) with:

```js
/**
 * Pointer, keys, double-click and the lift on a handle, the pane's or the shell's sidebar's.
 * `config()` is read on every use, so a changed prop applies without rebinding. The size is written
 * while it moves and handed to `onChange` when it settles: each key that changed it, the end of a
 * drag that changed it, a placed lift that changed it, and `null` after a reset that removed a
 * property.
 *
 * WCAG 2.5.7: a click or a tap without a move lifts the handle, and the next primary press places
 * the edge at the pointer. A press inside the box the handle had at the lift, Escape, or focus
 * leaving cancels. While a mouse is lifted the edge follows it, so the handle is always under the
 * pointer: the box is taken once, at the lift, in viewport coordinates.
 * @param {HTMLElement} handle
 * @param {import('./resizer.js').FdyPaneResizerOptions} options
 * @returns {() => void} ends a lift and removes the listeners
 */
export function bindPaneResizer(handle, options) {
  /** @type {{id: number, x: number, y: number, from: number, moved: boolean}|null} */
  let drag = null;
  /** @type {{from: number, prior: string, x: number, y: number, box: DOMRect}|null} */
  let lift = null;

  /* Mid-drag and mid-lift only the size and aria-valuenow change, and both are known: no measure. */
  const preview = (c, px) => {
    writeSize(handle, c.property, px);
    handle.setAttribute('aria-valuenow', String(px));
  };
  const say = (key) => announce(textOf(options.textRoot, key), handle);

  /* Ends the lift and keeps the size written now; returns the lift that ended. */
  const endLift = () => {
    const l = lift;
    lift = null;
    handle.removeAttribute('data-lifted');
    document.removeEventListener('pointerdown', onLiftedPress, true);
    document.removeEventListener('pointermove', onLiftedMove, true);
    handle.removeEventListener('focusout', onLiftedBlur);
    options.onActive(false);
    return l;
  };
  /* The value the property had at the lift, back on the parent. */
  const restore = (l) => {
    const c = options.config();
    if (l.prior === '') writeSize(handle, c.property, null);
    else if (handle.parentElement !== null) handle.parentElement.style.setProperty(c.property, l.prior);
  };
  /* The reader cancelled: the size goes back and nothing is reported. */
  const cancelLift = () => {
    restore(endLift());
    syncPaneResizer(handle, options.config());
    say('resizeCancelled');
  };
  /* The handle was hidden or removed, which is the page going away, not the reader: the lift ends
     without a word. */
  const abandonLift = () => {
    restore(endLift());
  };
  /* The handle can no longer be the target of a lift: removed, or not rendered (its own hidden, an
     ancestor's display:none, a media query). Checked on every lifted event, not only on focusout:
     Firefox fires no focusout for a removed element. */
  const gone = () => !handle.isConnected || handle.getClientRects().length === 0;
  /* Tab, a click elsewhere the lift did not take, or the handle going away. */
  const onLiftedBlur = () => {
    if (lift === null) return;
    if (gone()) {
      abandonLift();
      return;
    }
    /* A removal fires focusout (in Chrome) while the handle is still connected: look again once the
       removal is done. */
    queueMicrotask(() => {
      if (lift === null) return;
      if (gone()) abandonLift();
      else cancelLift();
    });
  };
  /* A mouse or a pen that hovers: the edge follows it, as a drag would. A finger has no hover. */
  const onLiftedMove = (e) => {
    if (lift === null) return;
    if (gone()) {
      abandonLift();
      return;
    }
    if (e.pointerType === 'touch' || e.buttons !== 0) return;
    const c = options.config();
    preview(c, clampWidth(lift.from + growth(c.edge, e.clientX - lift.x, e.clientY - lift.y), c.bounds));
  };
  const onLiftedPress = (e) => {
    if (lift === null) return;
    if (gone()) {
      abandonLift();
      return;
    }
    if (e.button !== 0) return;
    /* The press belongs to the lift: nothing under it, the handle's own drag included, sees it. */
    e.stopPropagation();
    swallowClick();
    const b = lift.box;
    if (e.clientX >= b.left && e.clientX < b.right && e.clientY >= b.top && e.clientY < b.bottom) {
      cancelLift();
      return;
    }
    e.preventDefault();
    const c = options.config();
    const l = endLift();
    writeSize(handle, c.property, clampWidth(l.from + growth(c.edge, e.clientX - l.x, e.clientY - l.y), c.bounds));
    syncPaneResizer(handle, c);
    const settled = c.measure();
    if (settled !== l.from) options.onChange(settled);
    announce(textOf(options.textRoot, 'resizePlaced').replace('{px}', String(settled)), handle);
  };
  const startLift = (from) => {
    const box = handle.getBoundingClientRect();
    const parent = handle.parentElement;
    lift = { from, prior: parent === null ? '' : parent.style.getPropertyValue(options.config().property), x: box.left, y: box.top, box };
    handle.setAttribute('data-lifted', '');
    handle.focus({ preventScroll: true });
    document.addEventListener('pointerdown', onLiftedPress, true);
    document.addEventListener('pointermove', onLiftedMove, true);
    handle.addEventListener('focusout', onLiftedBlur);
    say('resizeLifted');
  };

  /* A press that moves past SLOP is a drag: it writes the size on every move and reports once, on
     release, if it changed. A press released before that is a click, and lifts. */
  const onDown = (e) => {
    if (drag !== null || e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    /* The start size is read once here, so a move only does arithmetic. */
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: options.config().measure(), moved: false };
    options.onActive(true);
  };
  const onMove = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) <= SLOP && Math.abs(dy) <= SLOP) return;
    drag.moved = true;
    const c = options.config();
    preview(c, clampWidth(drag.from + growth(c.edge, dx, dy), c.bounds));
  };
  const settle = (d) => {
    options.onActive(false);
    const settled = options.config().measure();
    handle.setAttribute('aria-valuenow', String(settled));
    if (settled !== d.from) options.onChange(settled);
  };
  const onUp = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) settle(d);
    else startLift(d.from);
  };
  /* pointercancel, or capture lost without a pointerup (handle removed or hidden, browser release).
     A drag still settles; a press that never moved lifts nothing. */
  const onLost = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) settle(d);
    else options.onActive(false);
  };
  const onKey = (e) => {
    if (lift !== null && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelLift();
      return;
    }
    /* Match the key first, as the raw enhancer does: config() looks the pane up and measure forces a
       layout, and Tab should pay for neither. The axis is known only from config(). */
    if (!KEYS.has(e.key)) return;
    const c = options.config();
    let step = 0;
    if (e.key === GROW[c.edge]) step = RESIZE_STEP;
    else if (e.key === SHRINK[c.edge]) step = -RESIZE_STEP;
    else if (e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const now = c.measure();
    /* A step while lifted starts from the live size and is reported against the size at the lift. */
    const before = lift !== null ? lift.from : now;
    let next;
    if (step !== 0) next = now + step;
    else if (e.key === 'Home') next = c.bounds.min;
    else next = c.bounds.max;
    if (lift !== null) endLift();
    writeSize(handle, c.property, clampWidth(next, c.bounds));
    syncPaneResizer(handle, c);
    const after = c.measure();
    if (after !== before) options.onChange(after);
  };
  const onDouble = () => {
    const c = options.config();
    const parent = handle.parentElement;
    const overridden = parent !== null && parent.style.getPropertyValue(c.property) !== '';
    writeSize(handle, c.property, null);
    syncPaneResizer(handle, c);
    if (overridden) options.onChange(null);
  };
  handle.addEventListener('pointerdown', onDown);
  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', onUp);
  handle.addEventListener('pointercancel', onLost);
  handle.addEventListener('lostpointercapture', onLost);
  handle.addEventListener('keydown', onKey);
  handle.addEventListener('dblclick', onDouble);
  return () => {
    if (lift !== null) abandonLift();
    if (drag !== null) {
      drag = null;
      options.onActive(false);
    }
    handle.removeEventListener('pointerdown', onDown);
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', onUp);
    handle.removeEventListener('pointercancel', onLost);
    handle.removeEventListener('lostpointercapture', onLost);
    handle.removeEventListener('keydown', onKey);
    handle.removeEventListener('dblclick', onDouble);
  };
}
```

- [ ] **Step 5: `textRoot` in the types and the callers**

`adapters/core/resizer.d.ts`, in `FdyPaneResizerOptions` below `onActive`:

```ts
  /** The element data-fdy-text-resize-lifted, -placed and -cancelled are read from: the handle for
   *  a pane, the shell root for the sidebar handle. */
  textRoot: HTMLElement;
```

Update the `onActive` doc line to: `/** A press on the handle began (`true`), or the drag or lift after it ended (`false`). */`

`adapters/core/app-shell.js`, in `bindResizer`, BEFORE:
```js
        onActive: (on) => { root.classList.toggle('fdy-app--resizing', on); },
      }),
```
AFTER:
```js
        onActive: (on) => { root.classList.toggle('fdy-app--resizing', on); },
        textRoot: root,
      }),
```

`adapters/vue/components/FdyResizer.vue`, BEFORE:
```ts
    onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
  });
```
AFTER:
```ts
    onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
    textRoot: el,
  });
```
The handle is the component's root element, so `data-fdy-text-*` attributes fall through to it already.

`adapters/react/components/FdyResizer.tsx`: in `FdyResizerProps`, after `id?: string;` add:

```tsx
  /** Text overrides for the lift (e.g. `data-fdy-text-resize-placed`); they land on the handle. */
  [text: `data-fdy-text-${string}`]: string | undefined;
```

In the `bindPaneResizer` call, BEFORE:
```tsx
      onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
    });
```
AFTER:
```tsx
      onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
      textRoot: el,
    });
```

Below `const max: number = …;` add:

```tsx
  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));
```

BEFORE (render):
```tsx
    <div ref={handle} id={props.id} className={props.accent === true ? 'fdy-resizer fdy-resizer--accent' : 'fdy-resizer'}
```
AFTER:
```tsx
    <div ref={handle} {...texts} id={props.id} className={props.accent === true ? 'fdy-resizer fdy-resizer--accent' : 'fdy-resizer'}
```

`adapters/react/components/FdyAppShell.tsx`: in `FdyAppShellProps` (ends at line 69), add as its last member:

```tsx
  /** Text overrides (e.g. `data-fdy-text-resize`, `data-fdy-text-resize-lifted`); they land on the root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
```

In `FdyAppShell`, above `return (` add:

```tsx
  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));
```

BEFORE (render):
```tsx
    <div
      ref={rootRef}
      className={shellClass}
```
AFTER:
```tsx
    <div
      ref={rootRef}
      {...texts}
      className={shellClass}
```

If `typecheck:react` reports that an existing member of `FdyAppShellProps` is not assignable to the index signature, it is a member whose name starts with `data-fdy-text-`; there is none today, so this should not happen. If it does, stop and report it rather than widening the signature.

- [ ] **Step 6: Run the gates**

Run: `npm run typecheck:react && npm run typecheck:vue`
Expected: both exit 0.

Run: `npm run build && node --test browser/resizer-wrappers.mjs browser/shell-resize-wrappers.mjs browser/adapter.mjs browser/calendar-wrappers.mjs`
Expected: all pass, old and new.

- [ ] **Step 7: Prove the passthrough guards red**

Remove `{...texts}` from `FdyResizer.tsx` alone, rebuild, run `node --test browser/resizer-wrappers.mjs`: the React place test fails on `data-fdy-text-resize-placed did not reach the handle`. Restore. Do the same with `{...texts}` in `FdyAppShell.tsx` and `browser/shell-resize-wrappers.mjs`: the React lift test fails on `data-fdy-text-resize-cancelled did not reach the root`. Restore.

- [ ] **Step 8: Commit**

```bash
git add adapters/ browser/entries/ browser/resizer-wrappers.mjs browser/shell-resize-wrappers.mjs dist/
git commit -m "feat(resizer): resize without a drag in the Vue and React wrappers

The core primitive lifts on a click and places on the next press, as
the raw path does. React FdyResizer and FdyAppShell pass
data-fdy-text-* through to the handle and the root.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(`dist/` is in the list only in case the build touched it; if `git status` shows no change there, drop it.)

---

### Task 5: Blazor, lift and place on a re-rendered handle

**Files:**
- Test: `browser/blazor-server.mjs` (one new test after the "toggling Resizable off and on" test)

**Interfaces:**
- Consumes: the raw lazy binding (Task 2) and the lift (Task 3). No C# change.

- [ ] **Step 1: The test**

Add after the test 'toggling Resizable off and on brings the handle back visible…':

```js
test('a resizable FdyAppShell lifts and places its edge with two clicks, on a handle a re-render replaced (WCAG 2.5.7)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const HANDLE = '[data-fdy-app] > .fdy-app__resizer';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
    /* Bind the first handle with a key, so the shell holds a binding to an element that then goes. */
    await p.evalJS(`window.__first = document.querySelector('${HANDLE}'); window.__first.focus()`);
    await p.pressKey('ArrowRight');
    await p.waitFor(`document.getElementById('sidebar-width').textContent === '264'`);
    await p.clickCenter('#flip-resizable');
    await p.waitFor(`!document.querySelector('${HANDLE}')`);
    await p.clickCenter('#flip-resizable');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}') !== window.__first`), true, 'premise: Blazor rendered a new handle');
    const from = Number(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuenow')`));
    const { x, y } = await p.centerXY(HANDLE);
    const left = await p.evalJS(`document.querySelector('${HANDLE}').getBoundingClientRect().left`);
    await p.clickAt(x, y);
    await p.waitFor(`document.querySelector('${HANDLE}').hasAttribute('data-lifted')`);
    const at = Math.round(left) + 60;
    const expected = Math.min(480, Math.round(from + at - left));
    await p.clickAt(at, y);
    await p.waitFor(`document.getElementById('sidebar-width').textContent === '${expected}'`);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').hasAttribute('data-lifted')`), false);
  });
});
```

- [ ] **Step 2: Run it**

Run: `npm run build && npm run test:blazor-server`
Expected: all pass. If the Blazor host is not available on this machine, the spec auto-skips: say so in the task report, do not mark the test as verified.

Red check: temporarily change `(binding && binding.handle === r)` in `src/freeday-app-shell.js` to `binding`, rebuild, rerun: the new test fails (the new handle never binds, so the click does not lift). Restore.

Also run `npm run test:blazor` (bUnit). Expected: all pass, no C# changed.

- [ ] **Step 3: Commit**

```bash
git add browser/blazor-server.mjs
git commit -m "test(blazor): a re-rendered shell handle lifts and places

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Docs and the full gate

**Files:**
- Modify: `COMPONENTS.md` (App shell "Resizable sidebar" paragraph near line 320, the `resizable?` row near line 186, Pane resizer "Input." and "ARIA." bullets near lines 372-385, typed wrapper paragraph near line 417)
- Modify: `docs/index.html:2395` (Indonesian) and `docs/index.html:2790` (English i18n entry)
- Modify: `NEXT-UP.md` (rows at lines 48 and 50)

**Interfaces:** none.

Every prose block below is a draft: run it through `/humanizer:humanizer` (embedded mode) before writing it, keep inline code untouched, and use no em or en dashes.

- [ ] **Step 1: COMPONENTS.md, Pane resizer**

Replace the "Input." bullet with:

```markdown
- **Input.** A drag writes the size on every move. A click or a tap that moves 3px or less lifts the handle
  instead: it takes focus and carries `data-lifted`, and the edge follows a mouse or a pen until the next
  primary press, which places the edge at that point. That press is swallowed, so a link or a button under it
  does not fire. A press back where the handle was at the lift, Escape, or focus leaving the handle cancels and
  puts the size back. A finger has no hover, so a tap lifts and the next tap places. This is the single-pointer
  way to resize that WCAG 2.5.7 asks for. The arrow keys of the splitter's axis move the handle 16px, and the
  pane grows when the handle moves away from it: on a `left` handle ArrowLeft grows the pane, on a `bottom`
  handle ArrowDown does. Home goes to the minimum, End to the maximum, and an arrow, Home or End during a lift
  ends it at the new size. A double-click removes the property, which gives the stylesheet's default back.
  Enter does nothing.
```

In the "Event." bullet, change "a key that changed it, the end of a drag that changed it, or a reset" to "a key that changed it, the end of a drag or a placed lift that changed it, or a reset".

After the "ARIA." bullet add:

```markdown
- **Text.** A lift speaks in a polite live region: `Click where the edge should go, or press Escape to
  cancel.`, then `Size {px} pixels.` or `Resize cancelled.`. Change them with
  `data-fdy-text-resize-lifted`, `data-fdy-text-resize-placed` and `data-fdy-text-resize-cancelled` on the
  handle. A handle that is hidden or removed during a lift ends it without a word.
```

In the typed wrapper paragraph ("The size is reported when it settles: a key, the end of a drag, and `undefined`…"), change "a key, the end of a drag," to "a key, the end of a drag, a placed lift,", and add after that sentence: "The `data-fdy-text-resize-*` attributes reach the handle: as attributes in Vue, as props in React, and through `AdditionalAttributes` in Blazor."

Before writing the Blazor half of that sentence, check `adapters/blazor/FdyResizer.razor` for `AdditionalAttributes` (`grep -n AdditionalAttributes adapters/blazor/FdyResizer.razor*`). If it has none, write "as attributes in Vue and as props in React" and leave Blazor out.

- [ ] **Step 2: COMPONENTS.md, App shell**

In the "Resizable sidebar." paragraph, after "resize the sidebar." add:

```markdown
A click or a tap on the handle lifts it and the next press places the edge, with the pane resizer's rules
(see Pane resizer, Input and Text); the three lift sentences are read from the root. The handle's input comes
from `freeday-resizer.js`. `freeday.js` includes it; a page that loads the enhancers one by one must load it
too, or the first press on the handle throws a `TypeError` that names the file.
```

In the `resizable?` table row, change "Pointer, ArrowLeft and ArrowRight (16px)" to "A drag, a click then a press where the edge goes, ArrowLeft and ArrowRight (16px)".

- [ ] **Step 3: docs/index.html**

At line 2395, after "klik ganda kembali ke ukuran bawaan." insert: "Tanpa menyeret: klik pegangan, lalu klik tempat tepinya harus berada (WCAG 2.5.7)."

At line 2790, after "a double-click back to the default size." insert: "To resize without dragging, click the handle, then click where the edge should go (WCAG 2.5.7)."

Run: `node --test test/docs.test.mjs`
Expected: pass.

- [ ] **Step 4: NEXT-UP.md**

Delete the row that starts "| Pegangan sidebar shell belum memakai primitif `.fdy-resizer`" (line 50).

In the row at line 48, BEFORE:

```markdown
| Handle resize sidebar (4.1.0) dan `.fdy-resizer` (4.2.0): belum ada cara tanpa seret untuk WCAG 2.5.7 (papan ketik tidak dihitung, dan klik ganda hanya kembali ke bawaan), belum ada `aria-valuetext`; mengubah `sidebarMin`/`Max` atau `min`/`max` tidak meng-clamp ulang ukuran yang tersimpan | app pertama yang dipakai dengan sentuhan atau pembaca layar di layar itu |
```
AFTER:
```markdown
| Handle resize sidebar (4.1.0) dan `.fdy-resizer` (4.2.0): belum ada `aria-valuetext`; mengubah `sidebarMin`/`Max` atau `min`/`max` tidak meng-clamp ulang ukuran yang tersimpan | app pertama yang dipakai dengan pembaca layar di layar itu |
```

Leave the row "Uji tampilan resizer yang belum ada…" (line 56) as it is: the owner decides whether this work counts as its trigger.

- [ ] **Step 5: The full gate**

Run, in order, and paste the summary lines into the task report:

```bash
npm run build
node --test
npm run typecheck:react
npm run typecheck:vue
npm run test:browser
npm run test:blazor
npm pack --dry-run 2>&1 | tail -5
git status --short
```

Expected: every suite passes with zero failures; `npm pack --dry-run` lists no `improvement-notes/`, `browser/` or `docs/superpowers/` path; `git status` shows only the files of this task.

- [ ] **Step 6: Commit**

```bash
git add COMPONENTS.md docs/index.html NEXT-UP.md
git commit -m "docs(resizer): resizing without a drag, and the freeday-resizer.js dependency

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(Run the commit message through `/humanizer:humanizer` first, as every message in this plan.)

---

## After this plan

Release 4.4.0 (minor) is a separate step with the owner's go-ahead: CHANGELOG with an "Untuk app" note that a page loading `freeday-app-shell.js` file by file with `data-fdy-app-resizable` must load `freeday-resizer.js` too, the version stamps, HANDOFF, the tag. Not part of this plan.
