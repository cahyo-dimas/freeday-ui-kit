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
const BARE = 'file://' + join(HERE, 'fixtures', 'vanilla-app-shell-no-resizer.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const HANDLE = '#app > .fdy-app__resizer';
const READY = `document.readyState === "complete" && document.getElementById('app').dataset.fdyAppShellReady === '1'`;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const attr = (p, name) => p.evalJS(`document.querySelector('${HANDLE}').getAttribute(${JSON.stringify(name)})`);
const settled = (px) => `window.sidebarWidth() === ${px}`;
/* The sidebar's width transition has ended. The toggle sits beside the sidebar, so it slides while the
   width runs, and clickCenter only waits for animations on its target and that target's ancestors. */
const SIDEBAR_STILL = `document.querySelector('#app > .fdy-app__sidebar').getAnimations().length === 0`;

const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const lifted = () => `document.querySelector('${HANDLE}').hasAttribute('data-lifted')`;
const resizing = `document.getElementById('app').classList.contains('fdy-app--resizing')`;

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

test('a drag and a double-click that land on a child of an authored handle still resize it', { skip }, async () => {
  await withPage(PAGE + '?authored&grip', async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#grip');
    assert.equal(await p.evalJS(`document.elementFromPoint(${x}, ${y}).id`), 'grip', 'the pointer must land on the child');
    await p.dragFromTo(x, y, x + 100, y, async () => {});
    assert.deepEqual(await json(p, 'window.resizes'), [348]);
    const at = await p.centerXY('#grip');
    await dblClickAt(p, at.x, at.y);
    await p.waitFor(`window.resizes.length === 2`);
    assert.deepEqual(await json(p, 'window.resizes'), [348, null]);
  });
});

test('the handle is hidden while the nav is collapsed and while it floats', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.clickCenter('#toggle');
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === true && ${SIDEBAR_STILL}`);
    await p.clickCenter('#toggle');
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === false && ${SIDEBAR_STILL}`);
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

/* Records the pointerId of the press, so a test can release capture the way a browser would. */
const trackPointer = (p) => p.evalJS(`window.lastPointerId = null;
  document.getElementById('app').addEventListener('pointerdown', (e) => { window.lastPointerId = e.pointerId; }, true)`);

test('a drag that loses pointer capture ends: no stuck resizing class, later moves do not resize, one report', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await trackPointer(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x + 100, y, async () => {
      assert.equal(await p.evalJS('window.sidebarWidth()'), 348);
      await p.evalJS(`document.querySelector('${HANDLE}').releasePointerCapture(window.lastPointerId)`);
      // lostpointercapture is queued and delivered ahead of the next pointer event.
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 40, y, button: 'left', buttons: 1 });
      await p.waitFor(`!document.getElementById('app').classList.contains('fdy-app--resizing')`);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 40, y, button: 'left', buttons: 1 });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 200, y, button: 'left', buttons: 1 });
      assert.equal(await p.evalJS('window.sidebarWidth()'), 348, 'a move after the capture was lost does not resize');
    });
    assert.deepEqual(await json(p, 'window.resizes'), [348], 'one report, from the lost capture, not a second from the release');
  });
});

test('a pointermove from another pointer during a drag does not resize', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x + 100, y, async () => {
      await p.evalJS(`document.getElementById('app').dispatchEvent(new PointerEvent('pointermove',
        { pointerId: 99, clientX: ${x + 300}, clientY: ${y}, bubbles: true }))`);
      assert.equal(await p.evalJS('window.sidebarWidth()'), 348);
    });
    assert.deepEqual(await json(p, 'window.resizes'), [348]);
  });
});

test('a second pointerdown on the handle during a drag is ignored', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await trackPointer(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x + 100, y, async () => {
      /* Same pointer id, sent as if the press repeated at the origin: a restarted drag would measure from here. */
      await p.evalJS(`document.querySelector('${HANDLE}').dispatchEvent(new PointerEvent('pointerdown',
        { pointerId: window.lastPointerId, clientX: ${x}, clientY: ${y}, button: 0, bubbles: true }))`);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 120, y, button: 'left', buttons: 1 });
      assert.equal(await p.evalJS('window.sidebarWidth()'), 368, 'the first drag keeps measuring from its own start');
    });
    assert.deepEqual(await json(p, 'window.resizes'), [368]);
  });
});

test('a drag measures the width once, at the press: no probe per pointer move', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    /* The width probe is a child appended to the root and removed at once; count the appends. */
    await p.evalJS(`window.probes = 0; new MutationObserver((rs) => { for (const r of rs) window.probes += r.addedNodes.length; })
      .observe(document.getElementById('app'), { childList: true })`);
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x + 100, y, async () => {
      assert.equal(await p.evalJS('window.sidebarWidth()'), 348);
      assert.equal(await attr(p, 'aria-valuenow'), '348', 'aria-valuenow follows the pointer');
      assert.equal(await p.evalJS('window.probes'), 1, 'one probe at the press, none for the eight moves');
    });
  });
});

test('a drag that ends where it began reports nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 50, y, button: 'left', buttons: 1 });
    await p.waitFor(settled(298));
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await p.waitFor(`document.getElementById('app').classList.contains('fdy-app--resizing') === false`);
    assert.equal(await p.evalJS('window.sidebarWidth()'), 248);
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('the instance setWidth rejects a non-finite number and a string, and leaves the width alone', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const attempt = (v) => p.evalJS(`(() => { try { document.getElementById('app')._fdyAppShell.setWidth(${v}); return 'no throw'; }
      catch (e) { return e.name; } })()`);
    assert.equal(await attempt('NaN'), 'TypeError');
    assert.equal(await attempt(`'300'`), 'TypeError');
    assert.equal(await attempt('Infinity'), 'TypeError');
    assert.equal(await p.evalJS('window.inlineWidth()'), '');
    assert.equal(await attempt('null'), 'no throw');
  });
});

test('focus on the handle moves to the visible toggle when the handle hides', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.evalJS(`document.getElementById('toggle').click()`);
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
    assert.equal(await p.evalJS(`document.activeElement === document.getElementById('toggle')`), true);
  });
});

test('Home at the minimum and a double-click at the default report nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    await dblClickAt(p, x, y);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('Home');
    await p.pressKey('Home');
    const at = await p.centerXY(HANDLE);
    await p.dragFromTo(at.x, at.y, at.x, at.y);
    assert.deepEqual(await json(p, 'window.resizes'), [192], 'only the first Home moved the width');
  });
});

test('a resizable shell without freeday-resizer.js still syncs its handle, and the first press throws a TypeError naming the file', { skip }, async () => {
  await withPage(BARE, async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(READY);
    assert.equal(await attr(p, 'aria-valuenow'), '248', 'the ARIA sync does not need the resizer');
    const { x, y } = await p.centerXY(HANDLE);
    await p.clickAt(x, y);
    const errs = await json(p, 'window.__errs');
    assert.ok(errs.length > 0, 'the press threw nothing');
    assert.ok(errs.every((m) => m.startsWith('TypeError: ') && m.includes('FreedayAppShell needs freeday-resizer.js for data-fdy-app-resizable: load freeday.js, or freeday-resizer.js.')), errs.join('\n'));
  });
});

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
