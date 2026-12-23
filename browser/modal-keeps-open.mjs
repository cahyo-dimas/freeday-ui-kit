/* Browser regression specs: a dismissible modal reports every Escape and stays open while the app says so.
 * Run via `npm run test:browser`; auto-skips without Chrome.
 *
 * The wrappers turned Escape into a close request through the dialog's `cancel` event. Chrome honours
 * a prevented `cancel` once per user activation, so with an app that answers "keep it open" (a form
 * asking whether to discard a change) the second Escape closed the <dialog> natively, and since the
 * app's open never changed, nothing showed it again. Escape is now handled on `keydown`, which a
 * cancelled keydown never turns into a close request.
 */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

before(async () => {
  if (skip === false) await buildEntries();
});

const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const settle = () => new Promise((r) => setTimeout(r, 150));

for (const stack of ['vue', 'react']) {
  test(`${stack}: three Escapes on a dismissible modal the app keeps open all reach the app, and the dialog stays open`, { skip }, async () => {
    await withPage(fixture(`${stack}-modal-keeps-open.html`), async (p) => {
      await p.waitFor('typeof window.__show === "function"');
      await p.evalJS('window.__show(), true');
      await p.waitFor('document.querySelector("dialog").open === true');
      for (let i = 0; i < 3; i += 1) {
        await p.pressKey('Escape');
        await settle();
      }
      assert.equal(await p.evalJS('document.querySelector("dialog").open'), true, 'the dialog is still open');
      assert.equal(await p.evalJS('window.__appOpen()'), true, 'and the app still says open');
      assert.equal(await p.evalJS('window.__closes'), 3, 'one close request per Escape');
      assert.deepEqual(p.errors, []);
    });
  });
}

test('Blazor bridge: three Escapes on a dismissible dialog all reach .NET, and a non-dismissible one reports none', { skip }, async () => {
  await withPage(fixture('blazor-modal-keeps-open.html'), async (p) => {
    await p.waitFor('window.ready === true');
    await p.evalJS(`window.token = FreedayBlazor.dialogInit(document.getElementById('dlg'), window.ref, 'OnDismiss', true)`);
    await p.evalJS(`FreedayBlazor.dialogShow(document.getElementById('dlg')), true`);
    for (let i = 0; i < 3; i += 1) {
      await p.pressKey('Escape');
      await settle();
    }
    assert.equal(await p.evalJS(`document.getElementById('dlg').open`), true, 'the dialog is still open');
    assert.deepEqual(await p.evalJS('JSON.stringify(window.calls)'), JSON.stringify(['OnDismiss', 'OnDismiss', 'OnDismiss']), 'one dismiss per Escape');
    await p.evalJS('FreedayBlazor.dialogDispose(window.token)');
    await p.evalJS(`window.calls.length = 0; window.token = FreedayBlazor.dialogInit(document.getElementById('dlg'), window.ref, 'OnDismiss', false)`);
    for (let i = 0; i < 3; i += 1) {
      await p.pressKey('Escape');
      await settle();
    }
    assert.equal(await p.evalJS(`document.getElementById('dlg').open`), true, 'a locked dialog stays open too');
    assert.equal(await p.evalJS('window.calls.length'), 0, 'and reports nothing');
    assert.deepEqual(p.errors, []);
  });
});
