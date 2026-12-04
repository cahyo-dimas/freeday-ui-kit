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
      /* One press on a focusable element outside asks twice (outside, then tab on focusout); requests are idempotent. */
      const reported = await json(p, 'window.pop.reported');
      assert.equal(reported[0], true);
      assert.ok(reported.length >= 3, 'open, the Done button, then at least one for the outside press');
      assert.ok(reported.slice(1).every((v) => v === false));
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
      await p.evalJS('window.errors = []; window.addEventListener("error", (e) => window.errors.push(e.message)); window.detRoot = document.querySelector("#wp"); window.pop.unmount(); true');
      /* Checked BEFORE any press: the enhancer's own document listener would also hide a detached panel. */
      assert.equal(await p.evalJS(`window.detRoot.querySelector('.fdy-popover').hidden`), true, 'unmount closed the panel');
      assert.equal(await p.evalJS(`window.detRoot.querySelector('button').getAttribute('aria-expanded')`), 'false');
      await p.clickAt(10, 10);
      assert.deepEqual(await json(p, 'window.errors'), []);
      assert.deepEqual(await json(p, 'window.reports'), []);
      assert.equal(await p.evalJS(`document.querySelector('#wp')`), null);
    });
  });

  test(`${stack}: a popover inside a data-fdy-ignore subtree (a drawer) still opens`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wp-in > button');
      await p.waitFor(`!document.querySelector('#wp-in .fdy-popover').hidden`);
      assert.deepEqual(await json(p, 'window.pop.reportedInside'), [true]);
    });
  });

  test(`${stack}: Escape inside a typed combo closes only its listbox; a second Escape closes the popover`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const btn = '#wp-combo .fdy-combo__button';
      const hidden = `document.querySelector('#wp-combo .fdy-popover').hidden`;
      await p.clickCenter('#wp-combo > button');
      await p.waitFor(`!${hidden}`);
      await p.clickCenter(btn);
      await p.waitFor(`document.querySelector('${btn}').getAttribute('aria-expanded') === 'true'`);
      await p.pressKey('Escape');
      await p.waitFor(`document.querySelector('${btn}').getAttribute('aria-expanded') === 'false'`);
      assert.equal(await p.evalJS(hidden), false, 'the popover stays open');
      assert.deepEqual(await json(p, 'window.pop.reportedCombo'), [true]);
      await p.pressKey('Escape');
      await p.waitFor(hidden);
      assert.deepEqual(await json(p, 'window.pop.reportedCombo'), [true, false]);
    });
  });
}
