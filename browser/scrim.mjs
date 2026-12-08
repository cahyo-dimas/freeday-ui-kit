/* Browser regression spec: the modal and drawer scrim knobs (spec §10, owner request 2026-12-08).
 * Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * `--fdy-modal-scrim` and `--fdy-modal-scrim-blur` reach ::backdrop only if the engine lets the
 * pseudo-element inherit from its dialog, so the values are read from the open dialog's ::backdrop
 * in a real engine. The dialogs open by a trusted click. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILE = 'file://' + join(HERE, 'fixtures', 'vanilla-scrim.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const TODAY = { background: 'rgba(10, 12, 25, 0.5)', filter: 'blur(2px)' };
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const setKnobs = (p, target, colour, blur) => p.evalJS(`(() => { const el = ${target};
  el.style.setProperty('--fdy-modal-scrim', '${colour}'); el.style.setProperty('--fdy-modal-scrim-blur', '${blur}'); })()`);
const openAndRead = async (p, id) => {
  await p.clickCenter(`#open-${id}`);
  await p.waitFor(`document.getElementById('${id}').open`);
  return json(p, `window.scrim('${id}')`);
};

for (const id of ['modal', 'drawer']) {
  test(`${id}: with no knob set, the scrim is today's`, { skip }, async () => {
    await withPage(FILE, async (p) => {
      assert.deepEqual(await openAndRead(p, id), TODAY);
    });
  });

  test(`${id}: knobs set on :root reach the scrim`, { skip }, async () => {
    await withPage(FILE, async (p) => {
      await setKnobs(p, 'document.documentElement', 'rgba(0,0,0,.2)', '8px');
      assert.deepEqual(await openAndRead(p, id), { background: 'rgba(0, 0, 0, 0.2)', filter: 'blur(8px)' });
    });
  });

  test(`${id}: knobs set on the dialog win over :root`, { skip }, async () => {
    await withPage(FILE, async (p) => {
      await setKnobs(p, 'document.documentElement', 'rgba(0,0,0,.2)', '8px');
      await setKnobs(p, `document.getElementById('${id}')`, 'rgba(0,0,0,.3)', '4px');
      assert.deepEqual(await openAndRead(p, id), { background: 'rgba(0, 0, 0, 0.3)', filter: 'blur(4px)' });
    });
  });
}

test('knobs set on an ancestor region reach the scrim of both dialogs', { skip }, async () => {
  for (const id of ['modal', 'drawer']) {
    await withPage(FILE, async (p) => {
      await setKnobs(p, "document.getElementById('region')", 'rgba(0,0,0,.2)', '8px');
      assert.deepEqual(await openAndRead(p, id), { background: 'rgba(0, 0, 0, 0.2)', filter: 'blur(8px)' });
    });
  }
});
