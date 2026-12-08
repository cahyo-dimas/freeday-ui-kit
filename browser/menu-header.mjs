/* Browser regression spec: a menu header and a labelled group on the raw path (#149).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 *
 * An account menu needs an identity block above its items, and a scope picker needs a label over its
 * radios. Neither is an item: the arrows skip both, a click on either does nothing, the header is the
 * menu's description and the label is its group's name. Keys and clicks are trusted CDP input. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILE = 'file://' + join(HERE, 'fixtures', 'vanilla-menu-header.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement && document.activeElement.id');
const ready = (p) => p.waitFor(`document.readyState === 'complete' && document.getElementById('wh').dataset.fdyMenuReady === '1'`);
const shown = (p) => p.evalJS(`!document.querySelector('#wh .fdy-menu').hidden`);
const openByClick = async (p) => {
  await p.clickCenter('#th');
  await p.waitFor(`!document.querySelector('#wh .fdy-menu').hidden`);
};

test('the arrows, Home and End move over the items only, never the header or the label', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('th').focus()`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wh .fdy-menu').hidden`);
    const visited = [await active(p)];
    for (let i = 0; i < 5; i += 1) {
      await p.pressKey('ArrowDown');
      visited.push(await active(p));
    }
    assert.deepEqual(visited, ['g-all', 'g-mine', 'u-new', 'u-old', 'a-out', 'g-all']);
    await p.pressKey('End');
    assert.equal(await active(p), 'a-out');
    await p.pressKey('Home');
    assert.equal(await active(p), 'g-all');
    await p.pressKey('ArrowUp');
    assert.equal(await active(p), 'a-out');
  });
});

test('a click on the header or the label keeps the menu open and dispatches nothing', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    await p.clickCenter('#hh');
    await p.clickCenter('#gl');
    await p.evalJS('new Promise((r) => setTimeout(r, 200))');
    assert.equal(await shown(p), true);
    assert.deepEqual(await json(p, 'window.log'), []);
    assert.deepEqual(await json(p, 'window.checked()'), ['g-all=true', 'g-mine=false', 'u-new=true', 'u-old=false']);
  });
});

test('the group is named by its label and the menu is described by its header', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    assert.equal(await p.axName('#gg'), 'Customer scope');
    assert.equal((await p.axDescription('#wh .fdy-menu')).replace(/\s+/g, ' ').trim(), 'Ani Wijaya Admin ani@example.com');
  });
});

test('the group radios and the ungrouped radios are separate sets', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    await p.clickCenter('#u-old');
    await p.waitFor(`document.querySelector('#wh .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.checked()'), ['g-all=true', 'g-mine=false', 'u-new=false', 'u-old=true']);
    await openByClick(p);
    await p.clickCenter('#g-mine');
    await p.waitFor(`document.querySelector('#wh .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.checked()'), ['g-all=false', 'g-mine=true', 'u-new=false', 'u-old=true']);
  });
});

test('the label reads muted, xs and semibold, the header body text sm, both inset like an item, in both themes', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    for (const theme of ['light', 'dark']) {
      await p.evalJS(`document.documentElement.dataset.theme = '${theme}'`);
      const s = await json(p, `(() => {
        const l = getComputedStyle(document.getElementById('gl'));
        const h = getComputedStyle(document.getElementById('hh'));
        return { labelInk: l.color, labelSize: l.fontSize, labelWeight: l.fontWeight, labelInset: l.paddingLeft,
                 headerInk: h.color, headerSize: h.fontSize, headerInset: h.paddingLeft,
                 muted: window.resolved('color', 'var(--color-text-muted)'), text: window.resolved('color', 'var(--color-text)'),
                 xs: window.resolved('font-size', 'var(--text-xs)'), sm: window.resolved('font-size', 'var(--text-sm)'),
                 inset: window.resolved('padding-left', 'var(--space-3)') }; })()`);
      assert.notEqual(s.muted, s.text, `${theme}: muted and body ink must differ, or the colour check proves nothing`);
      assert.deepEqual(
        { labelInk: s.labelInk, labelSize: s.labelSize, labelWeight: s.labelWeight, labelInset: s.labelInset,
          headerInk: s.headerInk, headerSize: s.headerSize, headerInset: s.headerInset },
        { labelInk: s.muted, labelSize: s.xs, labelWeight: '600', labelInset: s.inset,
          headerInk: s.text, headerSize: s.sm, headerInset: s.inset }, theme);
    }
  });
});
