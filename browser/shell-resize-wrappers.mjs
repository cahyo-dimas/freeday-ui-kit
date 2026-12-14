/* Browser regression spec: the resizable sidebar in the Vue and React FdyAppShell (#146 item 4).
 * Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * The same contract browser/shell-resize.mjs holds the raw enhancer to, through the wrappers'
 * binding: the app stores the width, the kit reports it when it settles and applies what the app
 * hands back. Drags, keys and double-clicks are trusted CDP input. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const HANDLE = '.fdy-app > .fdy-app__resizer';
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const inline = (p) => p.evalJS(`document.querySelector('.fdy-app').style.getPropertyValue('--fdy-app-sidebar-w')`);
const width = `Math.round(document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().width)`;
/* The sidebar's width transition has ended. The toggle sits beside the sidebar, so it slides while the
   width runs, and clickCenter only waits for animations on its target and that target's ancestors. */
const SIDEBAR_STILL = `document.querySelector('.fdy-app > .fdy-app__sidebar').getAnimations().length === 0`;
const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const liftedNow = `document.querySelector('${HANDLE}').hasAttribute('data-lifted')`;
const resizingNow = `document.querySelector('.fdy-app').classList.contains('fdy-app--resizing')`;
const start = async (p) => {
  await p.setViewport(1000, 900);
  await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
  await p.waitFor(`${width} === 248`);
};
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};

for (const [stack, file] of [['Vue', 'vue-shell-resize.html'], ['React', 'react-shell-resize.html']]) {
  test(`${stack}: resizable renders a labelled separator after the sidebar with its values`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const a = await json(p, `(() => { const r = document.querySelector('${HANDLE}'); const s = document.querySelector('.fdy-app > .fdy-app__sidebar');
        return { after: r.previousElementSibling === s, role: r.getAttribute('role'), orientation: r.getAttribute('aria-orientation'),
                 controls: r.getAttribute('aria-controls') === s.id, min: r.getAttribute('aria-valuemin'), max: r.getAttribute('aria-valuemax'),
                 now: r.getAttribute('aria-valuenow') }; })()`);
      assert.deepEqual(a, { after: true, role: 'separator', orientation: 'vertical', controls: true, min: '192', max: '480', now: '248' });
      assert.equal(await p.axName(HANDLE), 'Resize navigation');
    });
  });

  test(`${stack}: a drag reports once on release and the bound width follows`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY(HANDLE);
      await p.dragFromTo(x, y, x + 100, y, async () => {
        assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--resizing')`), true);
        assert.equal(await p.evalJS(width), 348);
        assert.deepEqual(await json(p, 'window.shell.reported'), []);
      });
      await p.waitFor('window.shell.width() === 348');
      assert.deepEqual(await json(p, 'window.shell.reported'), [348]);
      assert.equal(await inline(p), '348px');
    });
  });

  test(`${stack}: a drag measures the width once, at the press: no probe per pointer move`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      /* The width probe is a child appended to the root and removed at once; count the appends. */
      await p.evalJS(`window.probes = 0; new MutationObserver((rs) => { for (const r of rs) window.probes += r.addedNodes.length; })
        .observe(document.querySelector('.fdy-app'), { childList: true })`);
      const { x, y } = await p.centerXY(HANDLE);
      await p.dragFromTo(x, y, x + 100, y, async () => {
        assert.equal(await p.evalJS(width), 348);
        assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuenow')`), '348');
        assert.equal(await p.evalJS('window.probes'), 1, 'one probe at the press, none for the eight moves');
      });
    });
  });

  test(`${stack}: keys step and reach the bounds; a double-click resets to undefined`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
      await p.pressKey('ArrowRight');
      await p.pressKey('Home');
      await p.pressKey('End');
      await p.waitFor(`${width} === 480`);
      const { x, y } = await p.centerXY(HANDLE);
      await dblClickAt(p, x, y);
      await p.waitFor(`window.shell.width() === 'default'`);
      assert.deepEqual(await json(p, 'window.shell.reported'), [264, 192, 480, 'default']);
      assert.equal(await inline(p), '');
    });
  });

  test(`${stack}: a stored width is applied and clamped, and only the clamp is reported`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.shell.setWidth(300)');
      await p.waitFor(`document.querySelector('.fdy-app').style.getPropertyValue('--fdy-app-sidebar-w') === '300px'`);
      assert.deepEqual(await json(p, 'window.shell.reported'), []);
      await p.evalJS('window.shell.setWidth(900)');
      await p.waitFor(`document.querySelector('.fdy-app').style.getPropertyValue('--fdy-app-sidebar-w') === '480px'`);
      await p.waitFor('window.shell.width() === 480');
      assert.deepEqual(await json(p, 'window.shell.reported'), [480]);
    });
  });

  test(`${stack}: the handle hides while the nav is collapsed or floating; resizable off removes it and the width, on brings it back`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.shell.setWidth(300)');
      await p.waitFor(`${width} === 300`);
      await p.clickCenter('.fdy-app__navtoggle');
      await p.waitFor(`document.querySelector('${HANDLE}').hidden === true && ${width} === 0 && ${SIDEBAR_STILL}`);
      await p.clickCenter('.fdy-app__navtoggle');
      await p.waitFor(`document.querySelector('${HANDLE}').hidden === false && ${width} === 300 && ${SIDEBAR_STILL}`);
      await p.setViewport(420, 900);
      await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
      await p.setViewport(1000, 900);
      // Widening leaves the nav hidden. Wait for the column to finish collapsing, or the toggle is still sliding when the click lands.
      await p.waitFor(`document.querySelector('.fdy-app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().width === 0 && ${SIDEBAR_STILL}`);
      await p.evalJS('window.shell.setResizable(false)');
      await p.waitFor(`document.querySelector('${HANDLE}') === null`);
      assert.equal(await inline(p), '');
      await p.clickCenter('.fdy-app__navtoggle');
      await p.waitFor(`!document.querySelector('.fdy-app').classList.contains('fdy-app--nav-collapsed')`);
      await p.evalJS('window.shell.setResizable(true)');
      await p.waitFor(`!!document.querySelector('${HANDLE}') && document.querySelector('${HANDLE}').hidden === false`);
    });
  });

  test(`${stack}: a drag that loses pointer capture ends and reports once; another pointer is ignored`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`window.lastPointerId = null;
        document.querySelector('.fdy-app').addEventListener('pointerdown', (e) => { window.lastPointerId = e.pointerId; }, true)`);
      const { x, y } = await p.centerXY(HANDLE);
      await p.dragFromTo(x, y, x + 100, y, async () => {
        await p.evalJS(`document.querySelector('.fdy-app').dispatchEvent(new PointerEvent('pointermove',
          { pointerId: 99, clientX: ${x + 300}, clientY: ${y}, bubbles: true }))`);
        assert.equal(await p.evalJS(width), 348, 'another pointer does not resize');
        await p.evalJS(`document.querySelector('${HANDLE}').releasePointerCapture(window.lastPointerId)`);
        // lostpointercapture is queued and delivered ahead of the next pointer event.
        await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 40, y, button: 'left', buttons: 1 });
        await p.waitFor(`!document.querySelector('.fdy-app').classList.contains('fdy-app--resizing')`);
        await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 200, y, button: 'left', buttons: 1 });
        assert.equal(await p.evalJS(width), 348, 'a move after the capture was lost does not resize');
      });
      await p.waitFor('window.shell.width() === 348');
      assert.deepEqual(await json(p, 'window.shell.reported'), [348]);
    });
  });

  test(`${stack}: Home at the minimum and a double-click at the default report nothing`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY(HANDLE);
      await dblClickAt(p, x, y);
      await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
      await p.pressKey('Home');
      await p.pressKey('Home');
      await p.waitFor(`${width} === 192`);
      assert.deepEqual(await json(p, 'window.shell.reported'), [192]);
    });
  });

  test(`${stack}: focus on the handle moves to the toggle when the handle hides`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
      await p.evalJS(`document.querySelector('.fdy-app__navtoggle').click()`);
      await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
      assert.equal(await p.evalJS(`document.activeElement === document.querySelector('.fdy-app__navtoggle')`), true);
    });
  });

  test(`${stack}: a second pointerdown is ignored and a drag that ends where it began reports nothing`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`window.lastPointerId = null;
        document.querySelector('.fdy-app').addEventListener('pointerdown', (e) => { window.lastPointerId = e.pointerId; }, true)`);
      const { x, y } = await p.centerXY(HANDLE);
      await p.dragFromTo(x, y, x + 100, y, async () => {
        await p.evalJS(`document.querySelector('${HANDLE}').dispatchEvent(new PointerEvent('pointerdown',
          { pointerId: window.lastPointerId, clientX: ${x}, clientY: ${y}, button: 0, bubbles: true }))`);
        await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 120, y, button: 'left', buttons: 1 });
        assert.equal(await p.evalJS(width), 368, 'the first drag keeps measuring from its own start');
      });
      await p.waitFor('window.shell.width() === 368');
      assert.deepEqual(await json(p, 'window.shell.reported'), [368]);
      const at = await p.centerXY(HANDLE);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x + 50, y: at.y, button: 'left', buttons: 1 });
      await p.waitFor(`${width} === 418`);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y, button: 'left', buttons: 1 });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
      await p.waitFor(`document.querySelector('.fdy-app').classList.contains('fdy-app--resizing') === false`);
      assert.equal(await p.evalJS(width), 368);
      assert.deepEqual(await json(p, 'window.shell.reported'), [368]);
    });
  });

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
}
