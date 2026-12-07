/* Browser regression spec, the typed CFL can pick more than one row (#019).
 * Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * The enhancer has offered `data-fdy-cfl-multiple` since it shipped; all three typed wrappers were
 * single-valued at the type level, so an app that started on the enhancer and later adopted the
 * wrapper silently lost a capability. The settlement screen that reported it gathers six or eight
 * approved claims onto one document, and was doing six open→search→click cycles instead of one.
 *
 * Driven by REAL CLICKS, not by calling the component's methods: a typecheck cannot tell you
 * whether a mode ever renders, and the tick/commit split is exactly the kind of thing that
 * type-checks while committing the wrong thing. Both adapters run the same script, so a divergence
 * between them fails here rather than in an app.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage, buildEntries } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

/* Every assertion below that reads RENDERED state has to wait for it.
 *
 * A click on a row dispatches the event synchronously, but Vue and React flush asynchronously:
 * measured right after the two clicks, both report `aria-selected` count 0 and a footer still
 * reading "0 selected", and the real values land 1-2ms later. The reads here sit one CDP
 * round-trip after the click, which is usually 1-5ms, so the test was passing on the margin
 * between two latencies rather than on anything it asserts. That margin is what disappears under
 * `--test-concurrency=3`: this file went red once in a full suite run on 2026-10-27 and green 3
 * of 3 on its own.
 *
 * The earlier note in NEXT-UP.md guessed "a time-based wait" as the cause. Wrong kind: there is no
 * timeout anywhere in this file. The fault is a wait that is MISSING. */
const until = async (p, condition, what) => {
  assert.ok(await p.waitFor(condition), `timed out waiting for ${what}, condition never became true: ${condition}`);
};

for (const stack of ['vue', 'react']) {
  test(`${stack}: FdyCfl multiple ticks rows and commits them together (#019)`, { skip }, async () => {
    await buildEntries();
    await withPage(fixture(`${stack}-cfl-multi.html`), async (p) => {
      await p.waitFor('document.readyState === "complete" && document.querySelector(".fdy-input-group__btn")');

      await p.evalJS('document.querySelector(".fdy-input-group__btn").click()');
      await p.waitFor('document.querySelectorAll(".fdy-cfl__row").length === 3');

      /* The tick has to be the KIT's checkbox, not the browser's (#022).
       *
       * All three adapters shipped `.fdy-check` on this bare input. That class
       * styles a wrapping <label> and its `input` DESCENDANT, on the input
       * itself it applies inline-flex and a cursor and nothing else, so the box
       * rendered as the raw UA control in the middle of a styled dialog.
       * `.fdy-checkbox` is the class for a bare input in a table, and the tell
       * is `appearance:none`: the kit paints its own box, the browser's does not.
       * Every behavioural assertion below passed while it was wrong, which is
       * why this one measures the rendering. */
      assert.equal(
        await p.evalJS('getComputedStyle(document.querySelector(".fdy-cfl__check input")).appearance'),
        'none',
        `${stack}: the row tick must be the kit's checkbox: .fdy-checkbox, not .fdy-check`);

      /* A click must TICK, not commit, the dialog stays open and the caller's value is untouched. */
      await p.evalJS('document.querySelectorAll(".fdy-cfl__row")[0].click()');
      await p.evalJS('document.querySelectorAll(".fdy-cfl__row")[2].click()');
      assert.equal(await p.evalJS('JSON.stringify(window.__val)'), 'null',
        `${stack}: ticking a row must not commit anything, that is the single-select behaviour`);
      assert.equal(await p.evalJS('document.querySelector("dialog.fdy-modal--cfl").open'), true,
        `${stack}: the dialog must stay open while picking`);

      await until(p, 'document.querySelectorAll(\'.fdy-cfl__row[aria-selected="true"]\').length === 2',
        'both ticks to be rendered');
      const ticked = await p.evalJS('document.querySelectorAll(\'.fdy-cfl__row[aria-selected="true"]\').length');
      assert.equal(Number(ticked), 2, `${stack}: two rows ticked must be announced as selected`);
      await until(p, '/2 selected/.test(document.querySelector(".fdy-cfl__count").textContent)',
        'the footer count to catch up');
      assert.match(await p.evalJS('document.querySelector(".fdy-cfl__count").textContent'), /2 selected/,
        `${stack}: the footer must count the ticks`);

      /* Untick, the same click that ticked it. */
      await p.evalJS('document.querySelectorAll(".fdy-cfl__row")[2].click()');
      await until(p, 'document.querySelectorAll(\'.fdy-cfl__row[aria-selected="true"]\').length === 1',
        'the untick to be rendered');
      assert.equal(Number(await p.evalJS('document.querySelectorAll(\'.fdy-cfl__row[aria-selected="true"]\').length')), 1,
        `${stack}: clicking a ticked row again must untick it`);
      await p.evalJS('document.querySelectorAll(".fdy-cfl__row")[2].click()');

      /* Confirm is the only thing that commits, and it hands back an ARRAY. */
      await p.evalJS('[...document.querySelectorAll(".fdy-cfl__actions .fdy-btn")].find(b => /Confirm/.test(b.textContent)).click()');
      assert.equal(await p.evalJS('JSON.stringify(window.__val)'), '["EX-1","EX-3"]',
        `${stack}: Confirm must commit every ticked row, in order`);
      assert.equal(await p.evalJS('document.querySelector("dialog.fdy-modal--cfl").open'), false,
        `${stack}: Confirm closes the dialog`);

      /* The field states how many, because display() names one row and naming one of two would lie. */
      await until(p, '/2 selected/.test(document.querySelector(".fdy-input-group .fdy-input").value)',
        'the field to state the count');
      assert.match(await p.evalJS('document.querySelector(".fdy-input-group .fdy-input").value'), /2 selected/,
        `${stack}: the field must state the count, not one of the rows`);
    });
  });

  test(`${stack}: closing without Confirm discards the ticks (#019)`, { skip }, async () => {
    await buildEntries();
    await withPage(fixture(`${stack}-cfl-multi.html`), async (p) => {
      await p.waitFor('document.readyState === "complete" && document.querySelector(".fdy-input-group__btn")');
      await p.evalJS('document.querySelector(".fdy-input-group__btn").click()');
      await p.waitFor('document.querySelectorAll(".fdy-cfl__row").length === 3');
      await p.evalJS('document.querySelectorAll(".fdy-cfl__row")[1].click()');
      /* Wait for the tick to actually RENDER. Without this the test can discard a tick that was
         never shown and still assert zero afterwards, which is a pass that proves nothing. */
      await until(p, 'document.querySelectorAll(\'.fdy-cfl__row[aria-selected="true"]\').length === 1',
        'the tick to be rendered before it is discarded');

      await p.evalJS('[...document.querySelectorAll(".fdy-cfl__actions .fdy-btn")].find(b => /Close/.test(b.textContent)).click()');
      assert.equal(await p.evalJS('JSON.stringify(window.__val)'), 'null',
        `${stack}: Cancel must leave the caller's value exactly as it was`);

      /* And re-opening must not remember the discarded ticks. */
      await p.evalJS('document.querySelector(".fdy-input-group__btn").click()');
      await p.waitFor('document.querySelectorAll(".fdy-cfl__row").length === 3');
      assert.equal(Number(await p.evalJS('document.querySelectorAll(\'.fdy-cfl__row[aria-selected="true"]\').length')), 0,
        `${stack}: re-opening seeds the ticks from the committed value, not from the discarded ones`);
    });
  });
}

/* CFL rows sit inside a `.fdy-table`, where since 4.0.0 only an `--activatable` row answers the
   pointer. A CFL row is clickable, so cfl.css keeps its own hover; a real mouse move proves the
   engine resolves it, and the selected row must keep its selected colour under the pointer. */
const PROBE = (token) => `(function () {
  var el = document.createElement('div');
  el.style.background = 'var(${token})';
  document.body.appendChild(el);
  var c = getComputedStyle(el).backgroundColor;
  el.remove();
  return c;
})()`;
const settle = () => new Promise((r) => setTimeout(r, 300));
const rowBg = (p, i) => p.evalJS(`getComputedStyle(document.querySelectorAll('.fdy-cfl__row')[${i}]).backgroundColor`);

for (const theme of ['light', 'dark']) {
  test(`vue: a CFL row hovers to surface-2 and a selected one keeps its selected colour (${theme})`, { skip }, async () => {
    await buildEntries();
    await withPage(fixture('vue-cfl-multi.html'), async (p) => {
      await p.waitFor('document.readyState === "complete" && document.querySelector(".fdy-input-group__btn")');
      await p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}')`);
      await p.evalJS('document.querySelector(".fdy-input-group__btn").click()');
      await p.waitFor('document.querySelectorAll(".fdy-cfl__row").length === 3');
      await settle();
      const surface2 = await p.evalJS(PROBE('--color-surface-2'));
      const soft = await p.evalJS(PROBE('--color-primary-soft'));
      const resting = await rowBg(p, 2);
      assert.notEqual(resting, surface2, 'the row rests on something else, or this proves nothing');

      await p.hoverCenter('.fdy-cfl__row:nth-child(3)');
      await settle();
      assert.equal(await rowBg(p, 2), surface2, 'an unselected CFL row hovers to surface-2');

      await p.clickCenter('.fdy-cfl__row:nth-child(1)');
      await until(p, 'document.querySelector(".fdy-cfl__row").getAttribute("aria-selected") === "true"', 'row 1 selected');
      await p.hoverCenter('.fdy-cfl__row:nth-child(3)');
      await p.hoverCenter('.fdy-cfl__row:nth-child(1)');
      await settle();
      assert.equal(await rowBg(p, 0), soft, 'a selected CFL row keeps its selected colour on hover');
    });
  });
}
