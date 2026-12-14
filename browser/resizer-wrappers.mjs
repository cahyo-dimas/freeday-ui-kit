/* Browser regression spec: FdyResizer for Vue and React (#150). The wrapper renders the handle without
 * the raw hook and drives it through adapters/core/resizer.js, with the raw enhancer's rules: a
 * size is written as the property on the handle's parent and reported once it settles. Run via
 * `npm run test:browser`. Auto-skips without Chrome. */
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
const ready = (p) => p.waitFor(`!!document.getElementById('rz') && document.getElementById('rz').getAttribute('aria-valuenow') === '300'`);
const paneWidth = (p) => p.evalJS(`Math.round(document.getElementById('rz-pane').getBoundingClientRect().width)`);
const written = (p) => p.evalJS(`document.getElementById('rz-split').style.getPropertyValue('--rz-w')`);
const attr = (p, name) => p.evalJS(`document.getElementById('rz').getAttribute('${name}')`);
const pause = (p) => p.evalJS('new Promise((r) => setTimeout(r, 200))');
const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const lifted = (p) => p.evalJS(`document.getElementById('rz').hasAttribute('data-lifted')`);
/* A real double-click: two press/release pairs at one point, clickCount 1 then 2. */
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};
const start = async (p) => {
  await p.setViewport(1000, 800);
  await ready(p);
};

for (const [stack, file] of [['Vue', 'vue-resizer.html'], ['React', 'react-resizer.html']]) {
  test(`${stack}: renders a labelled separator with no raw hook, the accent class and ARIA from the props`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const a = await json(p, `['rz', 'rz-bad'].map((id) => { const h = document.getElementById(id);
        return [h.getAttribute('role'), h.getAttribute('tabindex'), h.getAttribute('aria-orientation'), h.getAttribute('aria-controls'),
                h.getAttribute('aria-label'), h.getAttribute('aria-valuemin'), h.getAttribute('aria-valuemax'),
                h.classList.contains('fdy-resizer--accent'), h.hasAttribute('data-fdy-resizer')]; })`);
      assert.deepEqual(a, [
        ['separator', '0', 'vertical', 'rz-pane', 'Resize panel', '200', '400', true, false],
        ['separator', '0', 'horizontal', 'rz-bad-pane', 'Resize panel', '192', '480', false, false],
      ]);
      assert.equal(await p.axName('#rz'), 'Resize panel');
    });
  });

  test(`${stack}: a drag reports the settled size once and writes it on the parent`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY('#rz');
      await p.dragFromTo(x, y, x - 50, y, async () => {
        assert.equal(await p.evalJS(`document.getElementById('rz').classList.contains('fdy-resizer--resizing')`), true);
      });
      await p.waitFor('window.rz.reported.length === 1');
      assert.deepEqual(await json(p, 'window.rz.reported'), [350]);
      assert.deepEqual([await paneWidth(p), await written(p), await attr(p, 'aria-valuenow')], [350, '350px', '350']);
    });
  });

  test(`${stack}: the arrows step 16px, Home and End go to the bounds, and only a change reports`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`document.getElementById('rz').focus()`);
      for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Home', 'Home', 'End']) await p.pressKey(key);
      await pause(p);
      assert.deepEqual(await json(p, 'window.rz.reported'), [316, 300, 200, 400]);
      assert.equal(await paneWidth(p), 400);
    });
  });

  test(`${stack}: a key that is not the handle's measures nothing`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      /* Every read of the pane's box is counted. The raw enhancer matches the key before it measures. */
      await p.evalJS(`(() => { const pane = document.getElementById('rz-pane'); window.measured = 0;
        pane.getBoundingClientRect = function () { window.measured++; return Element.prototype.getBoundingClientRect.call(this); };
        return true; })()`);
      await p.evalJS(`document.getElementById('rz').focus()`);
      for (const key of ['Enter', 'ArrowDown', 'ArrowUp', 'Tab']) await p.pressKey(key);
      await pause(p);
      assert.equal(await p.evalJS('window.measured'), 0);
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
    });
  });

  test(`${stack}: a double-click resets to the stylesheet's default and reports undefined, and a second reset reports nothing`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      let { x, y } = await p.centerXY('#rz');
      await p.dragFromTo(x, y, x - 50, y);
      ({ x, y } = await p.centerXY('#rz'));
      await dblClickAt(p, x, y);
      await p.waitFor('window.rz.reported.length === 2');
      assert.deepEqual(await json(p, 'window.rz.reported'), [350, 'undefined']);
      assert.deepEqual([await paneWidth(p), await written(p)], [300, '']);
      ({ x, y } = await p.centerXY('#rz'));
      await dblClickAt(p, x, y);
      await pause(p);
      assert.deepEqual(await json(p, 'window.rz.reported'), [350, 'undefined']);
    });
  });

  test(`${stack}: the app's size is applied and its echo is not reported back`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.rz.setSize(250)');
      await p.waitFor(`document.getElementById('rz').getAttribute('aria-valuenow') === '250'`);
      await pause(p);
      assert.deepEqual([await paneWidth(p), await written(p)], [250, '250px']);
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
    });
  });

  test(`${stack}: a size outside the bounds is clamped and the clamped value reported`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.rz.setSize(999)');
      await p.waitFor('window.rz.reported.length === 1');
      assert.deepEqual(await json(p, 'window.rz.reported'), [400]);
      assert.equal(await paneWidth(p), 400);
    });
  });

  test(`${stack}: a changed max re-syncs aria-valuemax without clamping the stored size`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.rz.setSize(380)');
      await p.waitFor(`document.getElementById('rz').getAttribute('aria-valuenow') === '380'`);
      await p.evalJS('window.rz.setMax(320)');
      await p.waitFor(`document.getElementById('rz').getAttribute('aria-valuemax') === '320'`);
      await pause(p);
      assert.equal(await paneWidth(p), 380);
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
      await p.evalJS(`document.getElementById('rz').focus()`);
      await p.pressKey('End');
      await p.waitFor('window.rz.reported.length === 1');
      assert.deepEqual(await json(p, 'window.rz.reported'), [320]);
    });
  });

  test(`${stack}: a missing controls or an unknown edge throws an Error naming the prop`, { skip }, async () => {
    for (const [setting, pattern] of [['controls', /^FdyResizer: controls /], ['edge', /^FdyResizer: edge .*"middle"/]]) {
      await withPage(fixture(file), async (p) => {
        await start(p);
        await p.evalJS(`window.rz.setBad('${setting}')`);
        await p.waitFor('window.rz.errors.length > 0');
        assert.match(await p.evalJS('window.rz.errors[0]'), pattern);
      });
    }
  });

  test(`${stack}: a property without -- throws an Error naming the prop`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`window.rz.setBad('property')`);
      await p.waitFor('window.rz.errors.length > 0');
      assert.match(await p.evalJS('window.rz.errors[0]'), /^FdyResizer: property .*"bad-h"/);
    });
  });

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

  test(`${stack}: Tab cancels a lift that moved the edge: the size returns and nothing reports`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY('#rz');
      const left = await p.evalJS(`document.getElementById('rz').getBoundingClientRect().left`);
      await p.clickAt(x, y);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(left) - 60, y });
      await p.waitFor(`Math.round(document.getElementById('rz-pane').getBoundingClientRect().width) > 340`);
      await p.pressKey('Tab');
      await p.waitFor(`Math.round(document.getElementById('rz-pane').getBoundingClientRect().width) === 300`);
      assert.equal(await written(p), '');
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
      assert.equal(await lifted(p), false);
      assert.equal(await p.evalJS(LIVE), 'Resize cancelled.');
      assert.equal(await p.evalJS(`document.getElementById('rz').classList.contains('fdy-resizer--resizing')`), false);
    });
  });

  test(`${stack}: a handle unmounted while lifted leaves nothing behind: the next press is not swallowed and nothing throws`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(e.message)); true`);
      const { x, y } = await p.centerXY('#rz');
      await p.clickAt(x, y);
      assert.equal(await lifted(p), true);
      await p.evalJS('window.rz.setShown(false)');
      await p.waitFor(`document.getElementById('rz') === null`);
      const probe = await p.centerXY('#rz-probe');
      await p.clickAt(probe.x, probe.y);
      await p.waitFor('window.rz.clicks === 1');
      assert.deepEqual(await json(p, 'window.__errs'), []);
      assert.deepEqual(await json(p, 'window.rz.errors'), []);
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
    });
  });

  test(`${stack}: the run-together data-fdy-text spelling resolves on the lift text`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`document.getElementById('rz').setAttribute('data-fdy-text-resizeLifted', 'Pilih tepi.'); true`);
      const { x, y } = await p.centerXY('#rz');
      await p.clickAt(x, y);
      assert.equal(await p.evalJS(LIVE), 'Pilih tepi.');
    });
  });
}
