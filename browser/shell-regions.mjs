/* Browser regression spec: the shell regions of #146 on the raw path. Run via `npm run test:browser`.
 * Auto-skips without Chrome.
 *
 * An app-owned toggle (data-fdy-app-toggle), a shell without a topbar, a banner that stays under
 * the topbar, and a flush <main> for a screen that scrolls inside itself. Every click, key and
 * wheel is trusted CDP input, and every viewport is a real one: the media query is what decides
 * overlay mode. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-app-shell-regions.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const WIDE = [1000, 900];
const NARROW = [420, 900];
const READY = `document.readyState === "complete" && document.getElementById('app').dataset.fdyAppShellReady === '1'`;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null');

/* Wait on the layout, never on a duration: a wide nav shrinks over --dur-slow and an overlay slides
   over --dur-base, and a click aimed mid-transition lands on whatever moved under the pointer. */
const COLLAPSED = `document.getElementById('app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('#app > .fdy-app__sidebar').getBoundingClientRect().width === 0`;
const EXPANDED = `!document.getElementById('app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('#app > .fdy-app__sidebar').getBoundingClientRect().width > 100`;
const OPEN = `document.getElementById('app').classList.contains('fdy-app--nav-open') && document.querySelector('#app > .fdy-app__sidebar').getBoundingClientRect().left === 0`;
const SHUT = `!document.getElementById('app').classList.contains('fdy-app--nav-open') && getComputedStyle(document.getElementById('backdrop')).visibility === 'hidden'`;

const start = async (p, [w, h]) => {
  await p.setViewport(w, h);
  await p.waitFor(READY);
  await p.waitFor(`window.matchMedia('(min-width: 721px)').matches === ${w >= 721}`);
};

/* A real wheel over a point: what a reader does, and the only input that proves which box scrolls. */
const wheel = async (p, x, y, dy) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy });
};

test('wide, no topbar: a [data-fdy-app-toggle] collapses and restores the column and carries aria-expanded and aria-controls', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, WIDE);
    const sidebarId = await p.evalJS(`document.querySelector('#app > .fdy-app__sidebar').id`);
    assert.match(sidebarId, /^fdy-app-sidebar-\d+$/, 'the enhancer gives the sidebar an id to point at');
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-controls')`), sidebarId);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'true');
    await p.clickCenter('#app-toggle');
    await p.waitFor(COLLAPSED);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'false');
    await p.clickCenter('#app-toggle');
    await p.waitFor(EXPANDED);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'true');
  });
});

test('narrow, no topbar: the app toggle opens the overlay; Escape closes it and focus returns to the app toggle', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, NARROW);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'false');
    await p.clickCenter('#app-toggle');
    await p.waitFor(OPEN);
    assert.equal(await active(p), 'brand', 'focus moves into the panel');
    await p.pressKey('Escape');
    await p.waitFor(SHUT);
    assert.equal(await active(p), 'app-toggle');
  });
});

test('a toggle rendered after init gets its ARIA state on arrival and works', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p, WIDE);
    await p.evalJS(`(() => { const b = document.createElement('button'); b.id = 'late'; b.type = 'button';
      b.className = 'fdy-btn'; b.setAttribute('data-fdy-app-toggle', ''); b.textContent = 'Late';
      document.getElementById('main').prepend(b); return true; })()`);
    await p.waitFor(`window.attr('#late', 'aria-expanded') === 'true'`);
    assert.equal(await p.evalJS(`window.attr('#late', 'aria-controls')`), await p.evalJS(`document.querySelector('#app > .fdy-app__sidebar').id`));
    await p.clickCenter('#late');
    await p.waitFor(COLLAPSED);
    assert.equal(await p.evalJS(`window.attr('#toggle', 'aria-expanded')`), 'false', 'every toggle reports the same state');
  });
});

test('focus falls back to #main when the control that opened the nav is gone and no toggle is visible', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, NARROW);
    await p.clickCenter('#app-toggle');
    await p.waitFor(OPEN);
    await p.evalJS(`document.getElementById('app-toggle').remove()`);
    await p.pressKey('Escape');
    await p.waitFor(SHUT);
    assert.equal(await active(p), 'main');
  });
});

test('focus falls back to the first visible toggle when the opener is gone', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p, NARROW);
    await p.clickCenter('#app-toggle');
    await p.waitFor(OPEN);
    await p.evalJS(`document.getElementById('app-toggle').remove()`);
    await p.pressKey('Escape');
    await p.waitFor(SHUT);
    assert.equal(await active(p), 'toggle');
  });
});

test('a nested shell keeps its own toggle; the outer shell ignores it', { skip }, async () => {
  await withPage(PAGE + '?nested', async (p) => {
    await start(p, WIDE);
    await p.waitFor(`document.getElementById('inner').dataset.fdyAppShellReady === '1'`);
    assert.equal(await p.evalJS(`window.attr('#inner-toggle', 'aria-controls')`), 'inner-sidebar');
    assert.notEqual(await p.evalJS(`window.attr('#toggle', 'aria-controls')`), 'inner-sidebar');
    await p.clickCenter('#inner-toggle');
    await p.waitFor(`document.getElementById('inner').classList.contains('fdy-app--nav-collapsed')`);
    assert.equal(await p.evalJS(`document.getElementById('app').classList.contains('fdy-app--nav-collapsed')`), false);
    assert.equal(await p.evalJS(`window.attr('#toggle', 'aria-expanded')`), 'true');
  });
});

test('the banner stays under the topbar while the page scrolls', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p, WIDE);
    await wheel(p, 600, 600, 800);
    await p.waitFor('window.scrollY > 300');
    const bar = await json(p, `window.rect('#topbar')`);
    const banner = await json(p, `window.rect('#banner')`);
    assert.equal(Math.round(bar.top), 0, 'the topbar is stuck at the top');
    assert.equal(Math.round(banner.top), Math.round(bar.bottom), 'the banner sits flush under the topbar');
  });
});

test('without a topbar the banner sticks at the top', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, WIDE);
    await wheel(p, 600, 600, 800);
    await p.waitFor('window.scrollY > 300');
    assert.equal(Math.round((await json(p, `window.rect('#banner')`)).top), 0);
  });
});

test('in a --static shell the banner scrolls away with the page', { skip }, async () => {
  await withPage(PAGE + '?static', async (p) => {
    await start(p, WIDE);
    await wheel(p, 600, 600, 800);
    await p.waitFor('window.scrollY > 300');
    assert.ok((await json(p, `window.rect('#banner')`)).top < 0, 'a static shell sticks nothing');
  });
});

test('flush main: no padding, the page does not scroll, the inner log does', { skip }, async () => {
  await withPage(PAGE + '?flush', async (p) => {
    await start(p, WIDE);
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('main')).paddingTop`), '0px');
    const { x, y } = await p.centerXY('#log');
    await wheel(p, x, y, 600);
    await p.waitFor(`document.getElementById('log').scrollTop > 0`);
    assert.equal(await p.evalJS('window.scrollY'), 0, 'the page itself must not scroll');
    assert.ok(await p.evalJS('document.documentElement.scrollHeight <= window.innerHeight'),
      'the page is no taller than the viewport');
  });
});

test('flush main keeps zero padding below the nav breakpoint', { skip }, async () => {
  await withPage(PAGE + '?flush', async (p) => {
    await start(p, NARROW);
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('main')).paddingTop`), '0px');
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('main')).paddingLeft`), '0px');
  });
});
