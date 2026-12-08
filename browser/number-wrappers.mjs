/* Browser regression spec: a raw [data-fdy-number] group bound to Vue and React state (#153). The frameworks write the
 * input's value property and fire no event, so the step buttons have to follow the setter. React also keeps a
 * value tracker on the node; chaining to it is what keeps onChange from firing for an unchanged value.
 * Run via `npm run test:browser`. Auto-skips without Chrome. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const buttons = async (p) => JSON.parse(await p.evalJS(`JSON.stringify((() => {
  const [down, up] = document.querySelectorAll('#grp [data-fdy-number-step]');
  return { down: down.disabled, up: up.disabled, value: document.getElementById('num').value };
})())`));
const ready = (p) => p.waitFor(`!!document.querySelector('#grp[data-fdy-number-ready]')`);
const press = async (p, id) => { await p.clickCenter(`#${id}`); };

for (const [stack, file] of [['Vue', 'vue-number.html'], ['React', 'react-number.html']]) {
  test(`${stack}: state set from code flips the minus and plus buttons both ways (#153)`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal((await buttons(p)).down, true, 'bound to 0, minus starts disabled');

      await press(p, 'set3');
      await p.waitFor(`document.getElementById('num').value === '3'`);
      let s = await buttons(p);
      assert.equal(s.down, false, 'state 0 to 3 enables minus');
      assert.equal(s.up, false);

      await press(p, 'set0');
      await p.waitFor(`document.getElementById('num').value === '0'`);
      assert.equal((await buttons(p)).down, true, 'state 3 to 0 disables minus again');

      await press(p, 'set10');
      await p.waitFor(`document.getElementById('num').value === '10'`);
      s = await buttons(p);
      assert.equal(s.up, true, 'state at max disables plus');
      assert.equal(s.down, false);
    });
  });
}

test('React: the value tracker survives, so an unchanged input event does not call onChange and a keystroke does once (#153)', { skip }, async () => {
  await withPage(fixture('react-number.html'), async (p) => {
    await ready(p);
    await press(p, 'set3');
    await p.waitFor(`document.getElementById('num').value === '3'`);
    assert.equal(await p.evalJS('window.changes.length'), 0, 'a state change by code never calls onChange');

    await p.evalJS(`document.getElementById('num').dispatchEvent(new Event('input', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(await p.evalJS('window.changes.length'), 0,
      'an input event with the value unchanged must not reach onChange: the enhancer chained past React\'s tracker');

    await p.evalJS(`(() => { const i = document.getElementById('num'); i.focus(); i.select(); })()`);
    await p.insertText('7');
    await p.waitFor(`window.changes.length === 1`);
    assert.deepEqual(JSON.parse(await p.evalJS('JSON.stringify(window.changes)')), ['7'], 'a real keystroke calls onChange once');
    assert.equal((await buttons(p)).down, false, 'and the buttons stay in step with the typed value');
  });
});
