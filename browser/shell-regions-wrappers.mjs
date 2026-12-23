/* Browser regression spec: the #146 shell regions in the Vue and React FdyAppShell. Run via
 * `npm run test:browser`. Auto-skips without Chrome.
 *
 * The same contract browser/shell-regions.mjs holds the raw enhancer to, asserted on the wrappers,
 * which keep their own behaviour in adapters/core/app-shell.js. Every click and key is trusted CDP
 * input; every viewport is real, because the media query decides overlay mode. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const WIDE = [1000, 900];
const NARROW = [420, 900];
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null');
const attr = (p, selector, name) => p.evalJS(`document.querySelector(${JSON.stringify(selector)}).getAttribute(${JSON.stringify(name)})`);
const sidebarId = (p) => p.evalJS(`document.querySelector('.fdy-app > .fdy-app__sidebar').id`);

const COLLAPSED = `document.querySelector('.fdy-app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().width === 0`;
const EXPANDED = `!document.querySelector('.fdy-app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().width > 100`;
const OPEN = `document.querySelector('.fdy-app').classList.contains('fdy-app--nav-open') && document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().left === 0`;
const SHUT = `!document.querySelector('.fdy-app').classList.contains('fdy-app--nav-open') && getComputedStyle(document.querySelector('.fdy-app__backdrop')).visibility === 'hidden'`;

const start = async (p, [w, h]) => {
  await p.setViewport(w, h);
  await p.waitFor(`!!document.querySelector('.fdy-app > .fdy-app__sidebar')`);
  await p.waitFor(`window.matchMedia('(min-width: 721px)').matches === ${w >= 721}`);
};
const wheel = async (p, x, y, dy) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy });
};

for (const [stack, file] of [['Vue', 'vue-shell-regions.html'], ['React', 'react-shell-regions.html']]) {
  test(`${stack}: no title renders no <h1>, and the topbar keeps its toggle`, { skip }, async () => {
    await withPage(fixture(file) + '?notitle', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__title') === null`), true);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__topbar > .fdy-app__navtoggle') !== null`), true);
    });
  });

  test(`${stack}: showTopbar false renders no header, marks the root, and the app toggle points at the sidebar`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__topbar') === null`), true);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--no-topbar')`), true);
      const id = await sidebarId(p);
      assert.match(id, /^fdy-app-sidebar-/);
      assert.equal(await attr(p, '#app-toggle', 'aria-controls'), id);
      assert.equal(await attr(p, '#app-toggle', 'aria-expanded'), 'true');
    });
  });

  test(`${stack}: wide, the app toggle collapses and restores the column`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, WIDE);
      await p.clickCenter('#app-toggle');
      await p.waitFor(COLLAPSED);
      assert.equal(await attr(p, '#app-toggle', 'aria-expanded'), 'false');
      await p.clickCenter('#app-toggle');
      await p.waitFor(EXPANDED);
      assert.equal(await attr(p, '#app-toggle', 'aria-expanded'), 'true');
    });
  });

  test(`${stack}: narrow, the app toggle opens the overlay; Escape closes it and focus returns to the app toggle`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, NARROW);
      await p.clickCenter('#app-toggle');
      await p.waitFor(OPEN);
      assert.equal(await active(p), 'brand');
      await p.pressKey('Escape');
      await p.waitFor(SHUT);
      assert.equal(await active(p), 'app-toggle');
    });
  });

  test(`${stack}: with the opener gone and no topbar, focus falls back to #main`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, NARROW);
      await p.clickCenter('#app-toggle');
      await p.waitFor(OPEN);
      await p.evalJS('window.shell.dropToggle()');
      await p.waitFor(`document.getElementById('app-toggle') === null`);
      await p.pressKey('Escape');
      await p.waitFor(SHUT);
      assert.equal(await active(p), 'main');
    });
  });

  test(`${stack}: a toggle mounted after the shell gets its ARIA state on arrival and works`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p, WIDE);
      await p.evalJS('window.shell.addToggle()');
      await p.waitFor(`!!document.getElementById('late') && document.getElementById('late').getAttribute('aria-expanded') === 'true'`);
      assert.equal(await attr(p, '#late', 'aria-controls'), await sidebarId(p));
      await p.clickCenter('#late');
      await p.waitFor(COLLAPSED);
      assert.equal(await attr(p, '.fdy-app__navtoggle', 'aria-expanded'), 'false', 'every toggle reports the same state');
    });
  });

  test(`${stack}: the banner sits between the topbar and main and stays under the topbar`, { skip }, async () => {
    await withPage(fixture(file) + '?banner', async (p) => {
      await start(p, WIDE);
      assert.deepEqual(await json(p, `[...document.querySelector('.fdy-app__content').children].map((el) => el.className)`),
        ['fdy-app__topbar', 'fdy-app__banner', 'fdy-app__main']);
      await wheel(p, 600, 600, 800);
      await p.waitFor('window.scrollY > 300');
      const bar = await json(p, `document.querySelector('.fdy-app__topbar').getBoundingClientRect()`);
      const banner = await json(p, `document.querySelector('.fdy-app__banner').getBoundingClientRect()`);
      assert.equal(Math.round(bar.top), 0);
      assert.equal(Math.round(banner.top), Math.round(bar.bottom));
    });
  });

  test(`${stack}: a banner or title slot that renders nothing leaves no empty box or heading`, { skip }, async () => {
    await withPage(fixture(file) + '?emptybanner', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__banner') === null`), true, 'no banner box');
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__title') !== null`), true, 'the title stays');
    });
    await withPage(fixture(file) + '?emptytitle', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__title') === null`), true, 'no <h1>');
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__topbar > .fdy-app__navtoggle') !== null`), true, 'the topbar stays');
    });
  });

  test(`${stack}: mainFlush drops the padding and the page scroll; the inner log scrolls`, { skip }, async () => {
    await withPage(fixture(file) + '?flush', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__main').classList.contains('fdy-app__main--flush')`), true);
      assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('.fdy-app__main')).paddingTop`), '0px');
      const { x, y } = await p.centerXY('#log');
      await wheel(p, x, y, 600);
      await p.waitFor(`document.getElementById('log').scrollTop > 0`);
      assert.equal(await p.evalJS('window.scrollY'), 0);
    });
  });

  test(`${stack}: a bottom nav renders last, marks the root, and main keeps room for it`, { skip }, async () => {
    await withPage(fixture(file) + '?bottomnav', async (p) => {
      await start(p, NARROW);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--has-bottomnav')`), true,
        'the root reserves room only through this class');
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app').lastElementChild.id`), 'bottom-nav',
        'the bar is the shell root\'s last child');
      const bar = await json(p, `(() => { const r = document.getElementById('bottom-nav').getBoundingClientRect(); return { bottom: r.bottom, height: r.height }; })()`);
      assert.equal(bar.bottom, NARROW[1], 'the bar sits on the bottom edge of a phone viewport');
      const pad = await p.evalJS(`parseFloat(getComputedStyle(document.querySelector('.fdy-app__main')).paddingBottom)`);
      assert.ok(pad >= bar.height, `main pads ${pad}px under content, less than the ${bar.height}px bar`);
    });
  });

  test(`${stack}: no bottom nav, or one that renders nothing, adds no class and no element`, { skip }, async () => {
    for (const query of ['', '?emptybottomnav']) {
      await withPage(fixture(file) + query, async (p) => {
        await start(p, NARROW);
        assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--has-bottomnav')`), false, `class with "${query}"`);
        assert.equal(await p.evalJS(`document.querySelector('.fdy-bottomnav') === null`), true, `element with "${query}"`);
        assert.equal(await p.evalJS(`document.querySelector('.fdy-app').lastElementChild.className`), 'fdy-app__backdrop',
          `the backdrop stays the last child with "${query}"`);
      });
    }
  });
}
