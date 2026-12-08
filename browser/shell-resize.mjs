/* Browser regression spec: the resizable sidebar on the raw path (#146 item 4). Run via
 * `npm run test:browser`. Auto-skips without Chrome.
 *
 * Drags, keys and double-clicks are trusted CDP input. The kit writes the width while it moves and
 * reports it when it settles (each key, each reset, the end of a drag), so every assertion on the
 * event reads window.resizes, the list the fixture collects. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-app-shell-resize.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const HANDLE = '#app > .fdy-app__resizer';
const READY = `document.readyState === "complete" && document.getElementById('app').dataset.fdyAppShellReady === '1'`;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const attr = (p, name) => p.evalJS(`document.querySelector('${HANDLE}').getAttribute(${JSON.stringify(name)})`);
const settled = (px) => `window.sidebarWidth() === ${px}`;

const start = async (p) => {
  await p.setViewport(1000, 900);
  await p.waitFor(READY);
  await p.waitFor(settled(248));
};

/* A real double-click: two press/release pairs at one point, clickCount 1 then 2. */
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};

test('data-fdy-app-resizable inserts a labelled separator after the sidebar', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const a = await json(p, `(() => { const r = document.querySelector('${HANDLE}'); const s = document.querySelector('#app > .fdy-app__sidebar');
      return { after: r.previousElementSibling === s, role: r.getAttribute('role'), orientation: r.getAttribute('aria-orientation'),
               tabindex: r.getAttribute('tabindex'), controls: r.getAttribute('aria-controls') === s.id, min: r.getAttribute('aria-valuemin'),
               max: r.getAttribute('aria-valuemax'), now: r.getAttribute('aria-valuenow'), hidden: r.hidden }; })()`);
    assert.deepEqual(a, { after: true, role: 'separator', orientation: 'vertical', tabindex: '0', controls: true,
      min: '192', max: '480', now: '248', hidden: false });
    assert.equal(await p.axName(HANDLE), 'Resize navigation');
  });
});

test('a drag resizes the sidebar live and reports once, on release', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x + 100, y, async () => {
      assert.equal(await p.evalJS(`document.getElementById('app').classList.contains('fdy-app--resizing')`), true);
      assert.equal(await p.evalJS('window.sidebarWidth()'), 348, 'the width follows the pointer with no transition');
      assert.deepEqual(await json(p, 'window.resizes'), [], 'nothing is reported mid-drag');
    });
    assert.deepEqual(await json(p, 'window.resizes'), [348]);
    assert.equal(await p.evalJS('window.inlineWidth()'), '348px');
    assert.equal(await attr(p, 'aria-valuenow'), '348');
    assert.equal(await p.evalJS(`document.getElementById('app').classList.contains('fdy-app--resizing')`), false);
  });
});

test('a drag past the bounds stops at the min and at the max', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    let { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x - 200, y);
    assert.equal(await p.evalJS('window.sidebarWidth()'), 192);
    ({ x, y } = await p.centerXY(HANDLE));
    await p.dragFromTo(x, y, x + 500, y);
    assert.equal(await p.evalJS('window.sidebarWidth()'), 480);
    assert.deepEqual(await json(p, 'window.resizes'), [192, 480]);
  });
});

test('arrow keys step 16px, Home and End go to the bounds, Enter does nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('ArrowRight');
    await p.pressKey('ArrowLeft');
    await p.pressKey('Home');
    await p.pressKey('End');
    await p.pressEnter();
    assert.deepEqual(await json(p, 'window.resizes'), [264, 248, 192, 480]);
    assert.equal(await attr(p, 'aria-valuenow'), '480');
    await p.waitFor(settled(480));
  });
});

test('a double-click resets to the stylesheet default and reports null', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('ArrowRight');
    await p.waitFor(settled(264));
    const { x, y } = await p.centerXY(HANDLE);
    await dblClickAt(p, x, y);
    await p.waitFor(`window.resizes.length === 2`);
    assert.deepEqual(await json(p, 'window.resizes'), [264, null]);
    assert.equal(await p.evalJS('window.inlineWidth()'), '');
    assert.equal(await attr(p, 'aria-valuenow'), '248');
  });
});

test('the handle is hidden while the nav is collapsed and while it floats', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.clickCenter('#toggle');
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
    await p.clickCenter('#toggle');
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === false`);
    await p.setViewport(420, 900);
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
  });
});

test('data-fdy-app-sidebar-min and -max set the bounds', { skip }, async () => {
  await withPage(PAGE + '?min=160&max=320', async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(READY);
    assert.equal(await attr(p, 'aria-valuemin'), '160');
    assert.equal(await attr(p, 'aria-valuemax'), '320');
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('Home');
    await p.pressKey('End');
    assert.deepEqual(await json(p, 'window.resizes'), [160, 320]);
  });
});

test('FreedayAppShell.setWidth applies a stored width, reports only a clamp, and null resets', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`FreedayAppShell.setWidth(document.getElementById('app'), 300)`);
    assert.equal(await p.evalJS('window.inlineWidth()'), '300px');
    assert.deepEqual(await json(p, 'window.resizes'), [], 'a width the host already holds is not reported back');
    await p.evalJS(`FreedayAppShell.setWidth(document.getElementById('app'), 900)`);
    assert.equal(await p.evalJS('window.inlineWidth()'), '480px');
    assert.deepEqual(await json(p, 'window.resizes'), [480], 'the clamp is reported so the host can follow');
    await p.evalJS(`FreedayAppShell.setWidth(document.getElementById('app'), null)`);
    assert.equal(await p.evalJS('window.inlineWidth()'), '');
    assert.equal(await p.evalJS(`(() => { try { FreedayAppShell.setWidth(document.getElementById('app'), '300'); return 'no throw'; } catch (e) { return e.name; } })()`),
      'TypeError');
  });
});

test('data-fdy-text-resize relabels the inserted handle; an authored handle is adopted as written', { skip }, async () => {
  await withPage(PAGE + '?label=Ubah%20lebar%20navigasi', async (p) => {
    await start(p);
    assert.equal(await p.axName(HANDLE), 'Ubah lebar navigasi');
  });
  await withPage(PAGE + '?authored', async (p) => {
    await start(p);
    assert.equal(await p.evalJS(`document.querySelectorAll('#app > .fdy-app__resizer').length`), 1);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').id`), 'authored');
    assert.equal(await p.axName(HANDLE), 'Nav width');
    assert.equal(await attr(p, 'aria-valuenow'), '248', 'the adopted handle gets its values');
  });
});

test('the hairline shows on hover in --color-control-border, in both themes', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const after = `getComputedStyle(document.querySelector('${HANDLE}'), '::after').backgroundColor`;
    assert.equal(await p.evalJS(after), 'rgba(0, 0, 0, 0)', 'no hairline at rest');
    await p.hoverCenter(HANDLE);
    await p.waitFor(`${after} === window.resolved('--color-control-border')`);
    await p.evalJS(`document.documentElement.setAttribute('data-theme', 'dark')`);
    await p.waitFor(`${after} === window.resolved('--color-control-border')`);
  });
});

test('Tab reaches the handle after the nav, and it shows the focus ring', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.getElementById('nav-one').focus()`);
    await p.pressKey('Tab');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${HANDLE}')`), true);
    assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('${HANDLE}'), '::before').outlineStyle`), 'solid');
  });
});
