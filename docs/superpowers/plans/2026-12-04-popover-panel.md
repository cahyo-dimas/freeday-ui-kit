# `.fdy-popover` panel and `FdyPopover` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A non-modal panel opened from a button that stays open while choices change (note `#129`), as a vanilla enhancer plus `FdyPopover` in Vue, React and Blazor.

**Architecture:** `src/freeday-popover.js` keeps `attach/place` and gains the panel behaviour (auto-init of `[data-fdy-popover]`, `init`, `initAll`, `open`, `close`, cancelable `fdy-popover-open` / `fdy-popover-close` events). `src/components/popover.css` paints the surface. The three wrappers render the markup with a static `hidden`, cancel every request, report the requested boolean, and call `FreedayPopover.open/close` when their `open` changes. Blazor gets `FreedayBlazor.popoverOn` because .NET answers too late to cancel an event.

**Tech Stack:** plain JS (IIFE), CSS, Vue 3 SFC + TS, React + TSX, Blazor RCL (net8.0, bUnit), `node --test`, CDP harness `browser/harness.mjs`, Blazor Server harness `test/blazor-server`.

**Spec:** `docs/superpowers/specs/2026-12-04-popover-panel-design.md`

## Global Constraints

- Branch `feat/popover-panel`. One commit per task (fixes may add commits). Never push, tag or publish.
- `src/freeday-*.js` is authored; `npm run build` copies it byte-identically to `dist/` and rebuilds `dist/freeday.js`, `dist/freeday.css`, `dist/freeday.bundle.css`. Commit the regenerated `dist/` files.
- Components touch Tier 2/3 tokens only; no raw hex; spacing from `--space-*`; class prefix `fdy-`. No `:has()` (support floor includes iOS 15, `test/baseline.test.mjs`).
- Event names: `fdy-popover-open`, `fdy-popover-close`; `bubbles: true, cancelable: true`; `detail.reason` one of `trigger`, `close-button`, `escape`, `outside`, `tab`, `other-opened`.
- `FreedayPopover.open(root)` / `close(root)` dispatch nothing.
- Focus on close: if focus is inside the panel when it closes, it moves to the trigger; otherwise it is left alone.
- Wrappers expose `open` as a boolean only (Vue `v-model:open`, React `open` + `onOpenChange(open)`, Blazor `@bind-Open`). They render the panel with a static `hidden` and never bind it.
- Errors are explicit: a wrapper that cannot find `window.FreedayPopover` throws a `TypeError` naming the missing import; no silent no-op.
- Blazor: code-behind in `.razor.cs`, typed `[Parameter]`s, `FreedayComponentBase<T>` like the other wrappers.
- All new prose (docs, CHANGELOG, comments that are prose, commit messages) without em or en dashes and without "not X but Y" staging (CLAUDE.md humanizer rule). Indonesian in CHANGELOG, English elsewhere.
- `improvement-notes/` and `test/token-snapshot.test.mjs` are never edited by agents.
- Browser tests: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)"`. A run that reports `skipped` is not a pass. The repo path contains `&` and spaces: quote it.

---

### Task 1: Panel CSS, enhancer, and its browser test

**Files:**
- Create: `src/components/popover.css`
- Modify: `src/freeday-popover.js` (append the panel behaviour; keep `attach`/`place` unchanged)
- Modify: `src/freeday-unhydrated.js` (`HOOKS`: add the popover hook)
- Create: `browser/fixtures/vanilla-popover.html`, `browser/popover.mjs`
- Modify: `package.json` (`scripts["test:browser"]`: add `browser/popover.mjs` after `browser/frame.mjs`)
- Regenerated: `dist/freeday-popover.js`, `dist/freeday-unhydrated.js`, `dist/freeday.js`, `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Produces: `window.FreedayPopover.{attach, place, supported, init, initAll, open, close}`; the events above; ready flag `data-fdy-popover-ready` (dataset `fdyPopoverReady`); classes `.fdy-popover`, `--end`, `__header`, `__title`, `__section`.

- [ ] **Step 1: Write the fixture** `browser/fixtures/vanilla-popover.html`

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday: popover panel</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body{padding:24px}.row{display:flex;gap:12px;align-items:center}</style>
</head>
<body>
  <div class="row">
    <button type="button" id="before">Before</button>
    <div data-fdy-popover id="pop">
      <button class="fdy-btn fdy-btn--ghost" type="button" id="trig" aria-haspopup="dialog" aria-label="Preferences">CD</button>
      <div class="fdy-popover fdy-popover--end" role="dialog" aria-labelledby="pop-title" id="panel" hidden>
        <div class="fdy-popover__header"><h2 class="fdy-popover__title" id="pop-title">Preferences</h2></div>
        <div class="fdy-popover__section">
          <div class="fdy-btn-group" role="group" aria-label="Language">
            <button class="fdy-btn fdy-btn--ghost" type="button" id="en" aria-pressed="true">English</button>
            <button class="fdy-btn fdy-btn--ghost" type="button" id="id" aria-pressed="false">Indonesia</button>
          </div>
        </div>
        <div class="fdy-popover__section">
          <button class="fdy-btn" type="button" id="done" data-fdy-popover-close>Done</button>
        </div>
      </div>
    </div>
    <div data-fdy-popover id="pop2">
      <button class="fdy-btn fdy-btn--ghost" type="button" id="trig2" aria-haspopup="dialog">Second</button>
      <div class="fdy-popover" aria-label="Second panel" role="dialog" hidden><p id="plain">No controls here.</p></div>
    </div>
    <div data-fdy-popover id="pop3">
      <button class="fdy-btn" type="button" id="trig3" aria-haspopup="dialog" disabled>Disabled</button>
      <div class="fdy-popover" role="dialog" aria-label="Never" hidden><button type="button">x</button></div>
    </div>
    <button type="button" id="after">After</button>
  </div>
  <p id="outside" style="margin-top:480px">Outside text</p>
  <dialog id="modal"><div data-fdy-popover id="pop4">
    <button class="fdy-btn" type="button" id="trig4" aria-haspopup="dialog">In modal</button>
    <div class="fdy-popover" role="dialog" aria-label="Modal panel" hidden><button type="button" id="inner4">Inner</button></div>
  </div></dialog>
<script>
  window.events = [];
  ['fdy-popover-open', 'fdy-popover-close'].forEach(function (t) {
    document.addEventListener(t, function (e) { window.events.push(e.target.id + ':' + t.slice(12) + ':' + e.detail.reason); });
  });
  window.veto = false;
  document.addEventListener('fdy-popover-close', function (e) { if (window.veto) e.preventDefault(); });
</script>
<script src="../../dist/freeday.js"></script>
</body>
</html>
```

- [ ] **Step 2: Write the failing test** `browser/popover.mjs`

```js
/* Browser regression spec, the popover panel (#129, spec docs/superpowers/specs/2026-12-04-popover-panel-design.md).
 * Run via `npm run test:browser`. A non-modal dialog opened from a button that stays open while the
 * user changes several choices; every row of the spec's behaviour table, with real keyboard and
 * pointer input. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-popover.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement && document.activeElement.id');
const shown = (p, id) => p.evalJS(`!document.getElementById('${id}').hidden`);
const ready = (p) => p.waitFor('document.querySelector("#pop[data-fdy-popover-ready]")');
const events = (p) => json(p, 'window.events.splice(0)');

test('click opens, wires ARIA, moves focus to the first control, and a choice keeps it open', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    assert.equal(await p.evalJS(`document.getElementById('trig').getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.evalJS(`document.getElementById('trig').getAttribute('aria-controls')`), 'panel');
    await p.clickCenter('#trig');
    assert.equal(await shown(p, 'panel'), true);
    assert.equal(await p.evalJS(`document.getElementById('trig').getAttribute('aria-expanded')`), 'true');
    assert.equal(await active(p), 'en', 'focus moves to the first control');
    await p.clickCenter('#id');
    assert.equal(await shown(p, 'panel'), true, 'changing a choice does not close the panel');
    assert.deepEqual(await events(p), ['pop:open:trigger']);
  });
});

test('a panel without an id gets one, and a panel without controls takes focus itself', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    const id = await p.evalJS(`document.querySelector('#pop2 .fdy-popover').id`);
    assert.match(id, /^fdy-popover-\d+$/);
    assert.equal(await p.evalJS(`document.getElementById('trig2').getAttribute('aria-controls')`), id);
    await p.clickCenter('#trig2');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#pop2 .fdy-popover')`), true);
    assert.equal(await p.evalJS(`document.querySelector('#pop2 .fdy-popover').getAttribute('tabindex')`), '-1');
  });
});

test('Escape closes and returns focus to the trigger; the trigger toggles it closed too', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.pressKey('Escape');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig');
    await p.clickCenter('#trig');
    await p.clickCenter('#trig');
    assert.equal(await shown(p, 'panel'), false, 'a second click on the trigger closes it once, it does not reopen');
    assert.deepEqual(await events(p), ['pop:open:trigger', 'pop:close:escape', 'pop:open:trigger', 'pop:close:trigger']);
  });
});

test('data-fdy-popover-close closes and returns focus to the trigger', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#done');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig');
    assert.deepEqual((await events(p)).slice(-1), ['pop:close:close-button']);
  });
});

test('a press outside closes it and leaves focus where it went', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#after');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'after');
    assert.deepEqual((await events(p)).slice(-1), ['pop:close:outside']);
  });
});

test('Tab past the last control closes it; moving between trigger and panel does not', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.pressKey('Tab', { shift: true });
    assert.equal(await active(p), 'trig', 'Shift+Tab from the first control lands on the trigger');
    assert.equal(await shown(p, 'panel'), true, 'the trigger is part of the popover');
    await p.pressKey('Tab'); await p.pressKey('Tab'); await p.pressKey('Tab'); await p.pressKey('Tab');
    assert.equal(await shown(p, 'panel'), false, 'focus left the root');
    assert.equal(await active(p), 'trig2', 'focus continues to the next element; nothing is trapped');
    assert.deepEqual((await events(p)).slice(-1), ['pop:close:tab']);
  });
});

test('opening another popover closes this one', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.clickCenter('#trig2');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await p.evalJS(`!document.querySelector('#pop2 .fdy-popover').hidden`), true);
    assert.ok((await events(p)).includes('pop:close:other-opened'));
  });
});

test('a cancelled fdy-popover-close leaves the panel open', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.clickCenter('#trig');
    await p.evalJS('window.veto = true');
    await p.pressKey('Escape');
    await p.clickCenter('#outside');
    assert.equal(await shown(p, 'panel'), true);
  });
});

test('a disabled trigger does nothing', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('trig3').click()`);
    assert.equal(await p.evalJS(`document.querySelector('#pop3 .fdy-popover').hidden`), true);
  });
});

test('FreedayPopover.open/close apply the state, move focus, and dispatch nothing', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS(`FreedayPopover.open(document.getElementById('pop'))`);
    assert.equal(await shown(p, 'panel'), true);
    assert.equal(await active(p), 'en');
    await p.evalJS(`FreedayPopover.close(document.getElementById('pop'))`);
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig', 'focus was inside, so it returns to the trigger');
    assert.deepEqual(await events(p), []);
  });
});

test('Escape handled by a control inside is left alone, and Escape on a popover in a modal keeps the modal', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('en').addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); })`);
    await p.clickCenter('#trig');
    await p.pressKey('Escape');
    assert.equal(await shown(p, 'panel'), true, 'the inner control consumed Escape');
    await p.evalJS(`document.getElementById('modal').showModal()`);
    await p.clickCenter('#trig4');
    assert.equal(await p.evalJS(`!document.querySelector('#pop4 .fdy-popover').hidden`), true);
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.querySelector('#pop4 .fdy-popover').hidden`), true, 'the popover closed');
    assert.equal(await p.evalJS(`document.getElementById('modal').open`), true, 'the modal stayed open');
  });
});

test('without the Popover API it still opens, closes and returns focus through [hidden]', { skip }, async () => {
  await withPage(fixture, async (p) => {
    /* Reload with showPopover removed before the kit runs. */
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'delete HTMLElement.prototype.showPopover; delete HTMLElement.prototype.hidePopover;' });
    await p.evalJS('location.reload(), true');
    await p.waitFor('document.readyState === "complete" && document.querySelector("#pop[data-fdy-popover-ready]")');
    assert.equal(await p.evalJS('FreedayPopover.supported'), false);
    await p.clickCenter('#trig');
    assert.equal(await shown(p, 'panel'), true);
    assert.equal(await active(p), 'en');
    await p.pressKey('Escape');
    assert.equal(await shown(p, 'panel'), false);
    assert.equal(await active(p), 'trig');
  });
});
```

Note for the implementer: if `p.cmd('Page.addScriptToEvaluateOnNewDocument', …)` needs the `Page` domain enabled, call `await p.cmd('Page.enable')` first. The intent is that the kit loads into a page where `showPopover` does not exist.

- [ ] **Step 3: Register and run it to see it fail**

In `package.json` `scripts["test:browser"]`, replace `browser/frame.mjs` with `browser/frame.mjs browser/popover.mjs`.
Run: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/popover.mjs`
Expected: FAIL (`data-fdy-popover-ready` never appears, `waitFor` times out). `# skipped 0`.

- [ ] **Step 4: Write `src/components/popover.css`**

```css
/* Freeday. Popover panel (#129): a small non-modal dialog opened from a button, which stays open
 * while the user changes several choices (language and theme from an avatar, a filter, an account
 * panel). freeday-popover.js opens, closes, positions and returns focus; this paints the surface.
 * With the Popover API the panel is in the top layer at fixed coordinates; without it (iOS 15) it is
 * absolutely positioned under its trigger and can be clipped by an overflow ancestor. */
:where([data-fdy-popover]){position:relative;display:inline-block;}
.fdy-popover{
  position:absolute;top:calc(100% + var(--space-1));left:0;z-index:60;
  box-sizing:border-box;width:min(var(--fdy-popover-w,20rem),calc(100vw - 2 * var(--space-4)));
  background:var(--color-surface-raised);
  backdrop-filter:var(--surface-filter);-webkit-backdrop-filter:var(--surface-filter);
  border:var(--bw) solid var(--color-border);border-radius:var(--radius-lg);
  box-shadow:var(--shadow-3),var(--surface-inset);
  color:var(--color-text);
}
.fdy-popover--end{left:auto;right:0;}
.fdy-popover:focus-visible{outline:2px solid var(--focus-ring);outline-offset:2px;}
.fdy-popover__header,.fdy-popover__section{padding:var(--space-4) var(--space-5);}
.fdy-popover__header + .fdy-popover__section,
.fdy-popover__section + .fdy-popover__section{border-top:var(--bw) solid var(--color-border-muted);}
.fdy-popover__title{margin:0;font-size:var(--text-base);font-weight:var(--weight-semibold);}
@media (prefers-reduced-motion:no-preference){
  .fdy-popover:not([hidden]){animation:fdy-popover-in var(--dur-fast) var(--ease-standard);}
}
@keyframes fdy-popover-in{from{opacity:0;}to{opacity:1;}}
```

Check before writing: `--shadow-3`, `--surface-inset`, `--focus-ring`, `--dur-fast`, `--ease-standard`, `--color-border-muted` exist in `dist/freeday.tokens.css` (grep each). If one does not, stop and report it.

- [ ] **Step 5: Append the panel behaviour to `src/freeday-popover.js`**

Replace the last line `  window.FreedayPopover = { attach: attach, place: place, supported: supported };` with:

```js
  /* --- The popover panel (#129) -------------------------------------------------------------
   * A non-modal dialog opened from a button: `[data-fdy-popover]` holds one trigger
   * (`[aria-haspopup="dialog"]`) and one `.fdy-popover` panel. The panel stays open while the user
   * changes choices inside it. Every request to open or close is a cancelable event dispatched on
   * the root BEFORE anything changes (`fdy-popover-open`, `fdy-popover-close`, detail.reason), the
   * kit's app-owns-the-state pattern; the typed wrappers cancel them all and apply the app's answer
   * through open()/close(), which dispatch nothing. Focus on close has one rule: if it is inside the
   * panel, it goes back to the trigger; otherwise it is left where the user put it. */
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var openRoot = null;
  var panelSeq = 0;

  function request(root, type, reason) {
    return root.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail: { reason: reason } }));
  }

  function closePanel(root) {
    var s = root._fdyPopover;
    if (!s || s.panel.hidden) return;
    var hadFocus = s.panel.contains(document.activeElement);
    s.ctl.hide();
    s.trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', s.onDocDown, true);
    if (openRoot === root) openRoot = null;
    if (hadFocus) s.trigger.focus();
  }

  function openPanel(root) {
    var s = root._fdyPopover;
    if (!s || !s.panel.hidden) return;
    if (openRoot !== null && openRoot !== root) {
      var other = openRoot;
      if (!document.documentElement.contains(other)) openRoot = null;
      else if (request(other, 'fdy-popover-close', 'other-opened')) closePanel(other);
    }
    s.ctl.show();
    s.trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', s.onDocDown, true);
    openRoot = root;
    var first = s.panel.querySelector(FOCUSABLE);
    if (first) { first.focus(); return; }
    s.panel.setAttribute('tabindex', '-1');
    s.panel.focus();
  }

  function initPanel(root) {
    if (root.dataset.fdyPopoverReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    var trigger = root.querySelector('[aria-haspopup="dialog"]');
    var panel = root.querySelector('.fdy-popover');
    if (!trigger || !panel) return;
    root.dataset.fdyPopoverReady = '1';
    if (!panel.id) panel.id = 'fdy-popover-' + (++panelSeq);
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    var s = {
      trigger: trigger,
      panel: panel,
      ctl: attach(panel, trigger, { matchWidth: false, align: panel.classList.contains('fdy-popover--end') ? 'end' : 'start' })
    };
    /* A press outside the root (trigger and panel together, the panel is a DOM child even in the top
       layer). A root that left the DOM while open drops its own listener on the next press. */
    s.onDocDown = function (e) {
      if (!document.documentElement.contains(root)) {
        document.removeEventListener('pointerdown', s.onDocDown, true);
        if (openRoot === root) openRoot = null;
        return;
      }
      if (root.contains(e.target)) return;
      if (request(root, 'fdy-popover-close', 'outside')) closePanel(root);
    };
    root._fdyPopover = s;

    trigger.addEventListener('click', function () {
      if (panel.hidden) { if (request(root, 'fdy-popover-open', 'trigger')) openPanel(root); }
      else if (request(root, 'fdy-popover-close', 'trigger')) closePanel(root);
    });
    /* Escape aimed at an open popover is consumed here, so an enclosing modal <dialog> stays open; an
       Escape a control inside already handled (an open combo, datepicker or menu) is left alone. */
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented || panel.hidden) return;
      e.preventDefault();
      if (request(root, 'fdy-popover-close', 'escape')) closePanel(root);
    });
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fdy-popover-close]');
      if (!b || !panel.contains(b)) return;
      if (request(root, 'fdy-popover-close', 'close-button')) closePanel(root);
    });
    /* Focus leaving the root. No relatedTarget is ignored: a pointer press is the outside rule's,
       and Safari on macOS does not focus a clicked button, so treating it as leaving would close the
       panel and let the same click reopen it. */
    root.addEventListener('focusout', function (e) {
      if (panel.hidden) return;
      var to = e.relatedTarget;
      if (to === null || root.contains(to)) return;
      if (request(root, 'fdy-popover-close', 'tab')) closePanel(root);
    });
  }

  function initAll(ctx) {
    var root = ctx || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches('[data-fdy-popover]')) initPanel(root);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fdy-popover]'), initPanel);
  }

  function open(root) { initPanel(root); openPanel(root); }
  function close(root) { closePanel(root); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayPopover = {
    attach: attach, place: place, supported: supported,
    init: initPanel, initAll: initAll, open: open, close: close
  };
```

Also update the file's header comment: after the paragraph describing `attach`, add one paragraph: "It also drives the popover panel: `[data-fdy-popover]` (see below and COMPONENTS.md, Popover)."

- [ ] **Step 6: Register the ready flag** in `src/freeday-unhydrated.js` `HOOKS`, in alphabetical position by hook name:

```js
    ['[data-fdy-popover]', 'fdyPopoverReady', 'FreedayPopover'],
```

- [ ] **Step 7: Build and run the test to see it pass**

Run: `npm run build && CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/popover.mjs`
Expected: `# pass 12`, `# fail 0`, `# skipped 0`. If a test fails because of the harness (not the behaviour), report it rather than weakening the assertion.

- [ ] **Step 8: Run both suites**

Run: `npm test` and `CHROME_BIN=… npm run test:browser`.
Expected: `npm test` fails only `test/docs.test.mjs` "COMPONENTS.md covers every component stylesheet" (`popover` missing; Task 4 documents it). Everything else passes; browser `# fail 0`, `# skipped 0`. The existing menu, combo, datepicker, timepicker, cascade and autocomplete tests must stay green: `attach` is unchanged.

To keep every commit green, add this minimal entry to `COMPONENTS.md` now, directly before `## Breadcrumb` (Task 4 replaces it with the full section):

```markdown
## Popover — `.fdy-popover`
A small non-modal dialog opened from a button (`[data-fdy-popover]`), driven by `freeday-popover.js`.
The full contract is documented with the typed wrappers.

```

Then `npm test` must pass fully.

- [ ] **Step 9: Commit**

```bash
git add src/components/popover.css src/freeday-popover.js src/freeday-unhydrated.js browser/popover.mjs browser/fixtures/vanilla-popover.html package.json COMPONENTS.md dist/
git commit -m "feat(popover): the popover panel and its enhancer (#129)"
```
(end the message with a `Co-Authored-By:` trailer naming the model you are)

---

### Task 2: `FdyPopover` for Vue and React

**Files:**
- Create: `adapters/vue/components/FdyPopover.vue`, `adapters/react/components/FdyPopover.tsx`
- Modify: `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.js`, `adapters/react/index.d.ts` (export next to `FdyDrawer`)
- Create: `browser/entries/vue-popover.js`, `browser/entries/react-popover.tsx`, `browser/fixtures/vue-popover.html`, `browser/fixtures/react-popover.html`, `browser/popover-wrappers.mjs`
- Modify: `browser/harness.mjs` (`buildEntries` entryPoints: add the two entries next to the kanban ones), `package.json` (`test:browser`: add `browser/popover-wrappers.mjs` after `browser/popover.mjs`)

**Interfaces:**
- Consumes: `window.FreedayPopover.open(root)` / `close(root)`; events `fdy-popover-open` / `fdy-popover-close` (Task 1).
- Produces: Vue `FdyPopover` (props `open: boolean`, `title: string`, `triggerLabel?: string`, `triggerClass?: string`, `align?: 'start' | 'end'`; emit `update:open: [open: boolean]`; slots `trigger`, `default`). React `FdyPopover` + `FdyPopoverProps` (`open: boolean`, `onOpenChange: (open: boolean) => void`, `title: ReactNode`, `trigger: ReactNode`, `triggerLabel?: string`, `triggerClass?: string`, `align?: 'start' | 'end'`, `children?: ReactNode`).

- [ ] **Step 1: Write the fixtures and entries**

`browser/entries/vue-popover.js`:

```js
// A Vue app on FdyPopover: a preferences panel whose language choice keeps it open, a "Done" button,
// and an app-side veto (window.pop.lock) that keeps the panel open while "saving".
import { createApp, h, ref } from 'vue';
import { FdyPopover } from '../../adapters/vue/index.js';

const open = ref(false);
const lang = ref('en');
window.pop = { lock: false, reported: [], setOpen: (v) => { open.value = v; }, unmount: null };
const app = createApp({
  setup() {
    return () => h('div', null, [
      h(FdyPopover, {
        id: 'wp', title: 'Preferences', triggerLabel: 'Preferences', align: 'end', open: open.value,
        'onUpdate:open': (v) => { window.pop.reported.push(v); if (!(window.pop.lock && v === false)) open.value = v; },
      }, {
        trigger: () => h('span', { class: 'fdy-avatar fdy-avatar--sm', 'aria-hidden': 'true' }, 'CD'),
        default: () => [
          h('div', { class: 'fdy-popover__section' }, [
            h('button', { id: 'en', type: 'button', class: 'fdy-btn fdy-btn--ghost', 'aria-pressed': String(lang.value === 'en'), onClick: () => { lang.value = 'en'; } }, 'English'),
            h('button', { id: 'id', type: 'button', class: 'fdy-btn fdy-btn--ghost', 'aria-pressed': String(lang.value === 'id'), onClick: () => { lang.value = 'id'; } }, 'Indonesia'),
          ]),
          h('div', { class: 'fdy-popover__section' }, [h('button', { id: 'done', type: 'button', class: 'fdy-btn', 'data-fdy-popover-close': '' }, 'Done')]),
        ],
      }),
      h('button', { id: 'after', type: 'button' }, 'After'),
    ]);
  },
});
app.mount('#app');
window.pop.unmount = () => app.unmount();
```

`browser/entries/react-popover.tsx` mirrors it with `createRoot`, `useState` for `open` and `lang`, `onOpenChange={(v) => { window.pop.reported.push(v); if (!(window.pop.lock && !v)) setOpen(v); }}`, `trigger={<span className="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span>}`, the same buttons and ids, `window.pop.setOpen` bound to `setOpen` (assign it inside the component on every render), and `window.pop.unmount = () => root.unmount()`. Pass `id="wp"` through: the React component spreads nothing, so give it an `id?: string` prop that lands on the root (as `FdyKanban` does) and the same in Vue via attribute fallthrough.

Fixtures `browser/fixtures/vue-popover.html` and `react-popover.html` follow `browser/fixtures/vue-kanban.html`: bundle CSS, `<div id="app"></div>`, `dist/freeday.js`, then `../.build/vue-popover.js` (or `react-popover.js`).

- [ ] **Step 2: Write the failing suite** `browser/popover-wrappers.mjs`

```js
/* Browser regression spec, FdyPopover for Vue and React (#129). The wrapper renders the markup,
 * cancels every request, reports the boolean, and applies the app's answer through
 * FreedayPopover.open/close. Run via `npm run test:browser`. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const panelShown = (p) => p.evalJS(`!document.querySelector('#wp .fdy-popover').hidden`);
const active = (p) => p.evalJS('document.activeElement && document.activeElement.id');
const ready = (p) => p.waitFor('document.querySelector("#wp[data-fdy-popover-ready]")');

for (const [stack, file] of [['Vue', 'vue-popover.html'], ['React', 'react-popover.html']]) {
  test(`${stack}: renders the dialog contract with a named trigger`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const a = await json(p, `(() => { const t = document.querySelector('#wp > button'); const d = document.querySelector('#wp .fdy-popover');
        return { popup: t.getAttribute('aria-haspopup'), controls: t.getAttribute('aria-controls') === d.id, role: d.getAttribute('role'),
                 labelled: document.getElementById(d.getAttribute('aria-labelledby')).textContent, end: d.classList.contains('fdy-popover--end'), hidden: d.hidden }; })()`);
      assert.deepEqual(a, { popup: 'dialog', controls: true, role: 'dialog', labelled: 'Preferences', end: true, hidden: true });
      assert.equal(await p.axName('#wp > button'), 'Preferences');
    });
  });

  test(`${stack}: the trigger reports true, the app opens it, and a choice keeps it open`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wp > button');
      await p.waitFor(`!document.querySelector('#wp .fdy-popover').hidden`);
      assert.equal(await active(p), 'en');
      await p.clickCenter('#id');
      assert.equal(await panelShown(p), true);
      assert.deepEqual(await json(p, 'window.pop.reported'), [true]);
    });
  });

  test(`${stack}: Escape reports false; once the app accepts, focus returns to the trigger`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wp > button');
      await p.waitFor(`!document.querySelector('#wp .fdy-popover').hidden`);
      await p.pressKey('Escape');
      await p.waitFor(`document.querySelector('#wp .fdy-popover').hidden`);
      assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#wp > button')`), true);
      assert.deepEqual(await json(p, 'window.pop.reported'), [true, false]);
    });
  });

  test(`${stack}: an app that refuses keeps the panel open`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wp > button');
      await p.waitFor(`!document.querySelector('#wp .fdy-popover').hidden`);
      await p.evalJS('window.pop.lock = true');
      await p.clickCenter('#done');
      await p.clickCenter('#after');
      assert.equal(await panelShown(p), true, 'the DOM followed the app, which said no');
      assert.deepEqual((await json(p, 'window.pop.reported')).slice(1), [false, false]);
    });
  });

  test(`${stack}: setting open from code opens and closes it`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS('window.pop.setOpen(true)');
      await p.waitFor(`!document.querySelector('#wp .fdy-popover').hidden`);
      await p.evalJS('window.pop.setOpen(false)');
      await p.waitFor(`document.querySelector('#wp .fdy-popover').hidden`);
      assert.deepEqual(await json(p, 'window.pop.reported'), [], 'applying the app\'s own state reports nothing');
    });
  });

  test(`${stack}: unmounting while open leaves no document listener behind`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS('window.pop.setOpen(true)');
      await p.waitFor(`!document.querySelector('#wp .fdy-popover').hidden`);
      await p.evalJS('window.errors = []; window.addEventListener("error", (e) => window.errors.push(e.message)); window.pop.unmount(); true');
      await p.clickAt(10, 10);
      assert.deepEqual(await json(p, 'window.errors'), []);
      assert.equal(await p.evalJS(`document.querySelector('#wp')`), null);
    });
  });
}
```

- [ ] **Step 3: Register and see it fail**

Add the two entries to `buildEntries` in `browser/harness.mjs` (next to `vue-kanban.js` / `react-kanban.tsx`) and `browser/popover-wrappers.mjs` to `test:browser`. Run `node --test browser/popover-wrappers.mjs` with CHROME_BIN. Expected: FAIL at build time (the component files do not exist) or on `ready`.

- [ ] **Step 4: Write `adapters/vue/components/FdyPopover.vue`**

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch, type Ref } from 'vue';
import { useFreeday } from '../useFreeday.js';

// A Vue wrapper over the kit's popover panel (freeday-popover.js, #129). The enhancer owns the
// behaviour (focus, Escape, outside press, Tab out); this renders its markup, cancels every request
// and reports the boolean through v-model:open, then applies the app's answer with
// FreedayPopover.open/close. Needs `import '@cahyo-dimas/freeday'` once at app entry.

interface FreedayPopoverApi { open(root: HTMLElement): void; close(root: HTMLElement): void }

const props = withDefaults(defineProps<{
  open: boolean;
  title: string;
  /** aria-label for the trigger; required in practice when the trigger shows an avatar or an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
}>(), { triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start' });

const emit = defineEmits<{ 'update:open': [open: boolean] }>();
defineSlots<{ trigger?: () => unknown; default?: () => unknown }>();

const root: Ref<HTMLElement | null> = ref(null);
useFreeday(root);
const panelId: string = `fdy-popover-${useId()}`;
const titleId: string = `${panelId}-title`;

function kit(): FreedayPopoverApi {
  const found = (window as unknown as { FreedayPopover?: Partial<FreedayPopoverApi> }).FreedayPopover;
  if (found === undefined || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyPopover: window.FreedayPopover.open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayPopoverApi;
}
function apply(open: boolean): void {
  const el = root.value;
  if (el === null) return;
  if (open) kit().open(el); else kit().close(el);
}
function onOpenRequest(e: Event): void { e.preventDefault(); emit('update:open', true); }
function onCloseRequest(e: Event): void { e.preventDefault(); emit('update:open', false); }

onMounted((): void => { if (props.open) apply(true); });
watch((): boolean => props.open, apply, { flush: 'post' });
onBeforeUnmount((): void => apply(false));
</script>

<template>
  <div ref="root" data-fdy-popover @fdy-popover-open="onOpenRequest" @fdy-popover-close="onCloseRequest">
    <button :class="triggerClass" type="button" aria-haspopup="dialog" aria-expanded="false"
            :aria-controls="panelId" :aria-label="triggerLabel"><slot name="trigger" /></button>
    <div :class="align === 'end' ? 'fdy-popover fdy-popover--end' : 'fdy-popover'" :id="panelId"
         role="dialog" :aria-labelledby="titleId" hidden>
      <div class="fdy-popover__header"><h2 class="fdy-popover__title" :id="titleId">{{ title }}</h2></div>
      <slot />
    </div>
  </div>
</template>
```

Vue renders the static `hidden` once and does not patch it again (it is not bound), so the enhancer owns it. Verify this holds in the test: if Vue re-applies `hidden` on re-render (the "a choice keeps it open" test would fail when `lang` changes), switch the panel to `v-once`-free rendering by moving `hidden` out of the template and setting it in `onMounted` before `apply`, and report which was needed.

- [ ] **Step 5: Write `adapters/react/components/FdyPopover.tsx`**

```tsx
import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';

// A React wrapper over the kit's popover panel (freeday-popover.js, #129). The enhancer owns the
// behaviour; this renders its markup, cancels every request and reports the boolean through
// onOpenChange, then applies the app's answer with FreedayPopover.open/close. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

export interface FdyPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  trigger: ReactNode;
  /** aria-label for the trigger; required in practice when the trigger shows an avatar or an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
  id?: string;
  children?: ReactNode;
}

interface FreedayPopoverApi { open(root: HTMLElement): void; close(root: HTMLElement): void }

function kit(): FreedayPopoverApi {
  const found = (window as unknown as { FreedayPopover?: Partial<FreedayPopoverApi> }).FreedayPopover;
  if (found === undefined || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyPopover: window.FreedayPopover.open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayPopoverApi;
}

export function FdyPopover(props: FdyPopoverProps): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const panelId: string = 'fdy-popover-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const titleId: string = `${panelId}-title`;
  const latest = useRef(props);
  latest.current = props;

  /* Custom DOM events: native listeners reading the latest props through a ref. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onOpen = (e: Event): void => { e.preventDefault(); latest.current.onOpenChange(true); };
    const onClose = (e: Event): void => { e.preventDefault(); latest.current.onOpenChange(false); };
    el.addEventListener('fdy-popover-open', onOpen);
    el.addEventListener('fdy-popover-close', onClose);
    return () => {
      el.removeEventListener('fdy-popover-open', onOpen);
      el.removeEventListener('fdy-popover-close', onClose);
      kit().close(el);
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    if (props.open) kit().open(el); else kit().close(el);
  }, [props.open]);

  return (
    <div ref={root} id={props.id} data-fdy-popover="">
      <button className={props.triggerClass ?? 'fdy-btn fdy-btn--ghost'} type="button" aria-haspopup="dialog"
              aria-expanded="false" aria-controls={panelId} aria-label={props.triggerLabel}>{props.trigger}</button>
      <div className={props.align === 'end' ? 'fdy-popover fdy-popover--end' : 'fdy-popover'} id={panelId}
           role="dialog" aria-labelledby={titleId} hidden>
        <div className="fdy-popover__header"><h2 className="fdy-popover__title" id={titleId}>{props.title}</h2></div>
        {props.children}
      </div>
    </div>
  );
}
```

React re-applies `hidden` and `aria-expanded` only when their rendered value changes, and they never change here, so the enhancer owns them. If the test shows otherwise, report it.

- [ ] **Step 6: Export**

`adapters/vue/index.js`: `export { default as FdyPopover } from './components/FdyPopover.vue';` after the `FdyDrawer` line. `adapters/vue/index.d.ts`: `export { default as FdyPopover } from './components/FdyPopover.vue';` after `FdyDrawer`. `adapters/react/index.js`: `export { FdyPopover } from './components/FdyPopover.tsx';` after `FdyDrawer`. `adapters/react/index.d.ts`: `export { FdyPopover, type FdyPopoverProps } from './components/FdyPopover';` after `FdyDrawer`.

- [ ] **Step 7: Run the suite, then everything**

Run `node --test browser/popover-wrappers.mjs` (expect `# pass 12`, `# skipped 0`), then `npm test`, `npm run typecheck:react` if it exists in `package.json`, and the full browser suite. All green.

- [ ] **Step 8: Commit**

`git add` the files above; message `feat(popover): FdyPopover for Vue and React (#129)` with your `Co-Authored-By:` trailer.

---

### Task 3: `FdyPopover` for Blazor

**Files:**
- Modify: `adapters/blazor/freeday-blazor.js` (add `popoverOn`, export it)
- Create: `adapters/blazor/FdyPopover.razor`, `adapters/blazor/FdyPopover.razor.cs`
- Create: `test/blazor/FdyPopoverTests.cs`
- Modify: `test/blazor-server/Components/Pages/Harness.razor` (add one popover), `browser/blazor-server.mjs` (one test)

**Interfaces:**
- Consumes: Task 1 events and `FreedayPopover.open/close`.
- Produces: `FreedayBlazor.popoverOn(root, dotNetRef, methodName) -> token` (off with `FreedayBlazor.off(token)`); `FdyPopover` with `Open` / `OpenChanged`, `Title`, `TriggerContent`, `TriggerLabel`, `TriggerClass`, `Align`, `ChildContent`.

- [ ] **Step 1: Write the bUnit test** `test/blazor/FdyPopoverTests.cs` (mirror `FdyKanbanTests` setup: `BunitContext`, `JSInterop.Mode = JSRuntimeMode.Loose`):

```csharp
using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using Xunit;

namespace Freeday.Blazor.Tests;

public class FdyPopoverTests : BunitContext
{
    public FdyPopoverTests() { JSInterop.Mode = JSRuntimeMode.Loose; }

    private IRenderedComponent<FdyPopover> RenderPopover(bool open) => Render<FdyPopover>(p => p
        .Add(x => x.Title, "Preferences")
        .Add(x => x.TriggerLabel, "Preferences")
        .Add(x => x.Align, "end")
        .Add(x => x.Open, open)
        .Add(x => x.TriggerContent, (RenderFragment)(b => b.AddMarkupContent(0, "<span class=\"fdy-avatar\">CD</span>")))
        .Add(x => x.ChildContent, (RenderFragment)(b => b.AddMarkupContent(0, "<div class=\"fdy-popover__section\"><button id=\"en\">English</button></div>"))));

    [Fact]
    public void Renders_the_dialog_contract_with_a_static_hidden()
    {
        var cut = RenderPopover(false);
        var trigger = cut.Find("[data-fdy-popover] > button");
        var panel = cut.Find(".fdy-popover");
        Assert.Equal("dialog", trigger.GetAttribute("aria-haspopup"));
        Assert.Equal("false", trigger.GetAttribute("aria-expanded"));
        Assert.Equal("Preferences", trigger.GetAttribute("aria-label"));
        Assert.Equal(panel.Id, trigger.GetAttribute("aria-controls"));
        Assert.Equal("dialog", panel.GetAttribute("role"));
        Assert.True(panel.HasAttribute("hidden"));
        Assert.Contains("fdy-popover--end", panel.ClassList);
        Assert.Equal("Preferences", cut.Find("#" + panel.GetAttribute("aria-labelledby")).TextContent);
        Assert.Equal("fdy-btn fdy-btn--ghost", trigger.GetAttribute("class"));
    }

    [Fact]
    public void Hidden_stays_static_when_Open_is_true_and_JS_is_asked_to_open()
    {
        var cut = RenderPopover(true);
        Assert.True(cut.Find(".fdy-popover").HasAttribute("hidden"), "visibility belongs to the enhancer");
        Assert.Contains(JSInterop.Invocations, i => i.Identifier == "FreedayPopover.open");
    }

    [Fact]
    public void Two_instances_get_distinct_ids()
    {
        var a = RenderPopover(false).Find(".fdy-popover").Id;
        var b = RenderPopover(false).Find(".fdy-popover").Id;
        Assert.NotEqual(a, b);
    }
}
```

Adjust the bUnit API names to the version the existing tests use (`Render<T>` vs `RenderComponent<T>`, `p.Add`): read `FdyKanbanTests.cs` first and match it exactly. The open-invocation assertion depends on the base class hydrating under bUnit's loose interop; if `FreedayComponentBase` hydration never runs in bUnit, assert on `FreedayBlazor.popoverOn` / `FreedayPopover.open` the way `FdyKanbanTests` asserts on `FreedayBlazor.boardOn`, and say so in the report.

Run `npm run test:blazor`: FAIL (type `FdyPopover` does not exist).

- [ ] **Step 2: Add `popoverOn` to `adapters/blazor/freeday-blazor.js`** (after `boardOn`) and to the exported object:

```js
  // A popover's open/close requests to .NET. Both are CANCELLED in the same turn (.NET answers too
  // late to cancel), and .NET applies its answer through FreedayPopover.open/close. methodName is a
  // [JSInvokable] method taking the requested bool. Returns one token for off().
  function popoverOn(root, dotNetRef, methodName) {
    if (typeof methodName !== 'string' || methodName === '') {
      throw new TypeError('FreedayBlazor.popoverOn: methodName must name a [JSInvokable] method');
    }
    var onOpen = function (e) { e.preventDefault(); dotNetRef.invokeMethodAsync(methodName, true); };
    var onClose = function (e) { e.preventDefault(); dotNetRef.invokeMethodAsync(methodName, false); };
    root.addEventListener('fdy-popover-open', onOpen);
    root.addEventListener('fdy-popover-close', onClose);
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-popover-open', fn: onOpen, extra: [['fdy-popover-close', onClose]] };
    return token;
  }
```

`off(token)` already removes `s.type`/`s.fn` and every `[type, fn]` pair in `s.extra`, the shape `boardOn` uses, so no change to `off` is needed.

- [ ] **Step 3: Write `adapters/blazor/FdyPopover.razor`**

```razor
@namespace Freeday.Blazor
@inherits FreedayComponentBase<FdyPopover>

@* The kit's popover panel (freeday-popover.js, #129). The enhancer owns focus, Escape, outside press
   and Tab out, and the panel's visibility: `hidden` and `aria-expanded` are rendered once and never
   bound. Every request is cancelled in JS (FreedayBlazor.popoverOn) and raised as OpenChanged; the
   app's Open is applied through FreedayPopover.open/close after render. *@
<div @ref="Root" data-fdy-popover="">
    <button class="@TriggerClass" type="button" aria-haspopup="dialog" aria-expanded="false"
            aria-controls="@_panelId" aria-label="@TriggerLabel">@TriggerContent</button>
    <div class="@PanelClass" id="@_panelId" role="dialog" aria-labelledby="@_titleId" hidden>
        <div class="fdy-popover__header"><h2 class="fdy-popover__title" id="@_titleId">@Title</h2></div>
        @ChildContent
    </div>
</div>
```

- [ ] **Step 4: Write `adapters/blazor/FdyPopover.razor.cs`**

```csharp
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A small non-modal dialog opened from a button that stays open while the user changes
/// choices (#129). Bind <see cref="Open"/>; the kit asks through <see cref="OpenChanged"/> and the
/// panel follows your answer.</summary>
public partial class FdyPopover
{
    /// <summary>Whether the panel is open. Bind it with <c>@bind-Open</c>.</summary>
    [Parameter] public bool Open { get; set; }
    /// <summary>The kit asks to open (<c>true</c>) or close (<c>false</c>). Leave <see cref="Open"/> as it is to refuse.</summary>
    [Parameter] public EventCallback<bool> OpenChanged { get; set; }
    /// <summary>The panel's title; it names the dialog.</summary>
    [Parameter, EditorRequired] public string Title { get; set; } = "";
    /// <summary>The trigger's content (an avatar, an icon, text).</summary>
    [Parameter] public RenderFragment? TriggerContent { get; set; }
    /// <summary>The trigger's accessible name; needed when <see cref="TriggerContent"/> is not text.</summary>
    [Parameter] public string? TriggerLabel { get; set; }
    /// <summary>The trigger's class. Default <c>fdy-btn fdy-btn--ghost</c>.</summary>
    [Parameter] public string TriggerClass { get; set; } = "fdy-btn fdy-btn--ghost";
    /// <summary><c>"start"</c> (default) or <c>"end"</c>: which trigger edge the panel lines up with.</summary>
    [Parameter] public string Align { get; set; } = "start";
    /// <summary>The panel's body, usually one or more <c>.fdy-popover__section</c>.</summary>
    [Parameter] public RenderFragment? ChildContent { get; set; }

    private readonly string _panelId = "fdy-popover-" + Guid.NewGuid().ToString("N");
    private string _titleId => _panelId + "-title";
    private string PanelClass => Align == "end" ? "fdy-popover fdy-popover--end" : "fdy-popover";
    private int _token;
    private bool _applied;
    private bool _disposed;

    protected override void OnParametersSet()
    {
        if (Align != "start" && Align != "end")
            throw new ArgumentException($"FdyPopover: Align must be \"start\" or \"end\", got \"{Align}\".", nameof(Align));
    }

    protected override async ValueTask OnHydratedAsync()
    {
        int token = await JS.InvokeAsync<int>("FreedayBlazor.popoverOn", Root, Self, nameof(HandleRequest));
        if (!_disposed) { _token = token; return; }
        try { await JS.InvokeVoidAsync("FreedayBlazor.off", token); }
        catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!Hydrated || Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayPopover.open" : "FreedayPopover.close", Root);
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
        if (_applied) await JS.InvokeVoidAsync("FreedayPopover.close", Root);
    }

    /// <summary>Called from JS with the requested state; raises <see cref="OpenChanged"/>.</summary>
    [JSInvokable] public Task HandleRequest(bool open) => OpenChanged.InvokeAsync(open);
}
```

Read `FreedayComponentBase.cs` before writing: match how `Hydrated`, `OnHydratedAsync`, `CleanupAsync` and `Self` are actually declared, and keep the same `JSDisconnectedException` handling the base class uses in `CleanupAsync` if it wraps calls there. The `_applied` comparison must run after hydration on the first render, so an `Open="true"` initial value opens.

- [ ] **Step 5: Run bUnit**

`npm run test:blazor`: all pass, including the three new tests.

- [ ] **Step 6: Blazor Server harness**

In `test/blazor-server/Components/Pages/Harness.razor` add, inside the page content:

```razor
<div id="bp">
    <FdyPopover @bind-Open="_popOpen" Title="Preferences" TriggerLabel="Preferences" Align="end">
        <TriggerContent><span class="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span></TriggerContent>
        <ChildContent><div class="fdy-popover__section"><button class="fdy-btn fdy-btn--ghost" type="button" id="bp-en">English</button></div></ChildContent>
    </FdyPopover>
</div>
<span id="bp-state">@(_popOpen ? "open" : "closed")</span>
```
and `private bool _popOpen;` in its `@code` block. In `browser/blazor-server.mjs` add:

```js
test('FdyPopover on the real runtime: the trigger opens through OpenChanged, Escape closes it', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('document.querySelector("#bp [data-fdy-popover-ready]") || document.querySelector("#bp [data-fdy-popover][data-fdy-popover-ready]")', { timeout: 15000 });
    await p.clickCenter('#bp [data-fdy-popover] > button');
    await p.waitFor(`document.getElementById('bp-state').textContent === 'open' && !document.querySelector('#bp .fdy-popover').hidden`);
    assert.equal(await p.evalJS('document.activeElement && document.activeElement.id'), 'bp-en');
    await p.pressKey('Escape');
    await p.waitFor(`document.getElementById('bp-state').textContent === 'closed' && document.querySelector('#bp .fdy-popover').hidden`);
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#bp [data-fdy-popover] > button')`), true);
  });
});
```
Match how the existing tests in that file wait for the circuit (copy their readiness wait instead of the selector above if they use a different signal).

- [ ] **Step 7: Run** `npm run test:blazor-server` (with CHROME_BIN), `npm test`, and the full browser suite. All green, nothing skipped.

- [ ] **Step 8: Commit** `feat(popover): FdyPopover for Blazor (#129)` with your trailer.

---

### Task 4: Docs and CHANGELOG

**Files:**
- Modify: `COMPONENTS.md` (replace the Task 1 stub with the full Popover section)
- Modify: `USAGE.md` (overlay chooser paragraph)
- Modify: `docs/superpowers/specs/2026-07-21-freeday-ui-kit-design.md` §11.3 (one row)
- Modify: `docs/integrations.md` (FdyPopover per stack, next to FdyDrawer)
- Modify: `docs/index.html` (preferences demo + English entry)
- Modify: `CHANGELOG.md` `[Unreleased]`
- Modify, not committed: `improvement-notes/…-129-…` status line

- [ ] **Step 1: COMPONENTS.md.** Replace the Task 1 stub (`## Popover — \`.fdy-popover\`` and its two lines) with a section that states, in this order: what it is (a small non-modal dialog opened from a button that stays open while choices change; for one action and done use `.fdy-menu`); the markup from spec §3; the classes (`__header`, `__title`, `__section`, `--end`, `--fdy-popover-w` default `20rem`); the a11y contract (trigger `<button>` with `aria-haspopup="dialog"`, `aria-expanded` and `aria-controls` set by the kit, the panel `role="dialog"` named by `aria-labelledby` or `aria-label`, an `id` generated when missing); the behaviour table from spec §4 (copy it); the focus-on-close rule; the events, their `reason` values and the cancel contract; `FreedayPopover.open/close`; the `[hidden]` fallback without the Popover API and its overflow clipping; then the three wrappers with a minimal example each:

```vue
<FdyPopover v-model:open="prefsOpen" title="Preferences" trigger-label="Preferences" align="end">
  <template #trigger><span class="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span></template>
  <div class="fdy-popover__section"><!-- language buttons, aria-pressed --></div>
</FdyPopover>
```

```tsx
<FdyPopover open={prefsOpen} onOpenChange={setPrefsOpen} title="Preferences" triggerLabel="Preferences" align="end"
            trigger={<span className="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span>}>
  <div className="fdy-popover__section">{/* language buttons, aria-pressed */}</div>
</FdyPopover>
```

```razor
<FdyPopover @bind-Open="_prefsOpen" Title="Preferences" TriggerLabel="Preferences" Align="end">
    <TriggerContent><span class="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span></TriggerContent>
    <ChildContent><div class="fdy-popover__section">@* language buttons, aria-pressed *@</div></ChildContent>
</FdyPopover>
```

State that the wrappers report only the boolean, that leaving `open` unchanged refuses a request, and that `data-fdy-popover-close` on any element inside closes it.

- [ ] **Step 2: USAGE.md.** In the section that discusses overlays or menus (find where `.fdy-menu`, `.fdy-drawer` or `.fdy-modal` are compared; if there is none, add it to the components-choice section), add: "Which overlay: choices the user changes several times in a row go in a popover (`.fdy-popover`); one action and done is a menu (`.fdy-menu`); navigation or a long form is a drawer; a decision that must block the page is a modal."

- [ ] **Step 3: Spec §11.3.** Add a row after the Menu row (or at the end of the table if there is no Menu row): `| Popover | `<button aria-haspopup="dialog">` + panel `role="dialog"` (non-modal) | `aria-expanded`, `aria-controls`; panel named by `aria-labelledby`/`aria-label` | Enter/Space open, focus to the first control; Esc closes and returns focus; Tab out closes; no trap | 3.x |` (use the column order of that table).

- [ ] **Step 4: docs/integrations.md.** Next to the FdyDrawer usage, add FdyPopover for each stack with the examples from Step 1.

- [ ] **Step 5: docs/index.html.** Add a section `sec-popover` near the menu section, following the structure of a neighbouring section (an `<h2>`, one `.doc-desc`, one `.doc-demo`), with a `data-fdy-popover` preferences demo: avatar trigger with `aria-label="Preferensi"`, title "Preferensi", two sections with `.fdy-btn-group` (Bahasa: English / Indonesia; Tema: Terang / Gelap, `aria-pressed`, and a tiny inline script in the demo that flips `aria-pressed` within each group on click), and a "Selesai" button with `data-fdy-popover-close`. Indonesian copy. Add the matching `SEC['sec-popover']` entry (`h2`, `desc` in English) and a `NAV['#sec-popover']` entry if neighbouring sections have one, and add the nav link where the menu's nav link is. Check the inline scripts still parse (`node --check` on the extracted script) and that the demo opens, keeps open on a choice, and closes on Escape in a browser.

- [ ] **Step 6: CHANGELOG.md.** In `[Unreleased]`: replace the intro's last sentence "Panel preferensi dari avatar masih terbuka dan tidak dicatat di sini." with "Semua tujuh catatan kini dijawab." Under `### Added` add:

```markdown
- **Panel popover: `.fdy-popover` dan `FdyPopover`** (`#129`): dialog non-modal kecil yang dibuka dari
  tombol dan tetap terbuka selama pengguna mengubah beberapa pilihan, misalnya bahasa dan tema dari
  avatar. `freeday-popover.js` mengurus fokus (ke kontrol pertama saat dibuka, kembali ke tombol saat
  ditutup bila fokus masih di dalam), Escape, tekan di luar, dan Tab keluar. Setiap permintaan buka atau
  tutup adalah event yang bisa dibatalkan (`fdy-popover-open`, `fdy-popover-close`, dengan
  `detail.reason`), jadi app yang memegang state. Wrapper Vue (`v-model:open`), React (`open` +
  `onOpenChange`), dan Blazor (`@bind-Open`) merender markup-nya dan mengikuti jawaban app. Menu tetap
  untuk satu aksi lalu selesai.
```

Under `### Untuk app` add: "- Panel `role=\"dialog\"` buatan sendiri di approval-web (dua `.fdy-btn-group` di bawah avatar, diposisikan dengan CSS) bisa diganti `FdyPopover` dengan `Align=\"end\"`; permukaan, posisi, Escape, klik di luar, dan pengembalian fokus kini dari kit."

Run the note map: `awk '/^## \[/{v=$2} match($0,/#[01][0-9][0-9]([^0-9a-fA-F]|$)/){print substr($0,RSTART,4)" -> "v}' CHANGELOG.md | sort -u | grep -E "#1(2[7-9]|3[0-3])"`. Expected: `#127` to `#133` all `-> [Unreleased]`.

- [ ] **Step 7: Note status (not committed).** In `improvement-notes/freeday-kit-improvements-129-20261204-IDU_AI_APPROVAL_ARINVOICE_INSIGHT-preferences-panel.md` replace `status: open` with `status: fixed, branch feat/popover-panel, belum dirilis`.

- [ ] **Step 8: Run** `npm test` and the full browser suite: `# fail 0`, `# skipped 0`.

- [ ] **Step 9: Commit** `docs(popover): COMPONENTS, USAGE, a11y contract, demo and CHANGELOG for #129` with your trailer (stage only the committed files; never `improvement-notes/`).
