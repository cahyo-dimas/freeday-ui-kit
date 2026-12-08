/* Browser regression spec: menu item roles, request events and the API (#148).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 *
 * A menu used to know one role, menuitem, so a sort menu written with menuitemradio opened on
 * nothing and a check had to be hand-kept by the app. Radios and checkboxes are items now, every
 * request is a cancelable event before anything changes, and FreedayMenu.open/close apply an
 * answer. Keys and clicks are trusted CDP input; geometry and colours are measured. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const FILE = fixture('vanilla-menu-roles.html');

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement && document.activeElement.id');
const shown = (p, wrap) => p.evalJS(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
const ready = (p) => p.waitFor(`document.readyState === 'complete' && !!window.FreedayMenu && document.getElementById('wr').dataset.fdyMenuReady === '1'`);
const openByClick = async (p, trigger, wrap) => {
  await p.clickCenter(`#${trigger}`);
  await p.waitFor(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
};
const focus = (p, id) => p.evalJS(`document.getElementById('${id}').focus()`);

test('ArrowDown on the trigger opens on the first radio, and every item leaves the tab order', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await focus(p, 'tr');
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'r-new');
    assert.equal(await p.evalJS(`document.getElementById('tr').getAttribute('aria-expanded')`), 'true');
    assert.equal(await p.evalJS(`[...document.querySelectorAll('#wr [role^="menuitem"]')].every((i) => i.getAttribute('tabindex') === '-1')`), true);
  });
});

test('arrows wrap, Home and End reach the ends, across radio items', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await focus(p, 'tr');
    await p.pressKey('ArrowDown');
    await p.waitFor(`document.activeElement.id === 'r-new'`);
    await p.pressKey('End');
    assert.equal(await active(p), 'r-big');
    await p.pressKey('ArrowDown');
    assert.equal(await active(p), 'r-new');
    await p.pressKey('ArrowUp');
    assert.equal(await active(p), 'r-big');
    await p.pressKey('Home');
    assert.equal(await active(p), 'r-new');
  });
});

test('Escape in a radio menu closes it and puts focus back on the trigger', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tr', 'wr');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'tr');
    assert.equal(await p.evalJS(`document.getElementById('tr').getAttribute('aria-expanded')`), 'false');
  });
});

test('a radio in a group checks only within its group and closes the menu', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tg', 'wg');
    await p.clickCenter('#d-comp');
    await p.waitFor(`document.querySelector('#wg .fdy-menu').hidden`);
    assert.deepEqual(await json(p, `window.checked(['d-comf', 'd-comp', 't-light', 't-dark'])`),
      { 'd-comf': 'false', 'd-comp': 'true', 't-light': 'true', 't-dark': 'false' });
    assert.equal(await active(p), 'tg');
  });
});

test('ungrouped radios are one set', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#r-old');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    assert.deepEqual(await json(p, `window.checked(['r-new', 'r-old', 'r-big'])`), { 'r-new': 'false', 'r-old': 'true', 'r-big': 'false' });
  });
});

test('a checkbox flips by click and by Enter and keeps the menu open with focus on it', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tg', 'wg');
    await p.clickCenter('#c-wh');
    assert.equal(await p.evalJS(`document.getElementById('c-wh').getAttribute('aria-checked')`), 'true');
    assert.equal(await shown(p, 'wg'), true);
    assert.equal(await active(p), 'c-wh');
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.getElementById('c-wh').getAttribute('aria-checked')`), 'false');
    assert.equal(await shown(p, 'wg'), true);
    assert.deepEqual(await json(p, `window.checked(['d-comf', 't-light'])`), { 'd-comf': 'true', 't-light': 'true' });
  });
});

test('Tab and Shift+Tab close the menu and leave from where the menu sits', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await focus(p, 'tr');
    await p.pressKey('ArrowDown');
    await p.waitFor(`document.activeElement.id === 'r-new'`);
    await p.pressKey('Tab', { shift: true });
    assert.equal(await shown(p, 'wr'), false);
    assert.equal(await active(p), 'tr', 'Shift+Tab lands on the trigger');
    await p.pressKey('ArrowDown');
    await p.waitFor(`document.activeElement.id === 'r-new'`);
    await p.pressKey('Tab');
    assert.equal(await shown(p, 'wr'), false);
    assert.equal(await active(p), 'tg', 'Tab lands on what follows the menu');
  });
});

test('an aria-disabled item stays focusable and does nothing when clicked', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('c-wh').setAttribute('aria-disabled', 'true')`);
    await openByClick(p, 'tg', 'wg');
    await p.clickCenter('#c-wh');
    assert.equal(await p.evalJS(`document.getElementById('c-wh').getAttribute('aria-checked')`), 'false');
    assert.equal(await shown(p, 'wg'), true);
    assert.equal(await json(p, `window.log.some((l) => l.startsWith('select'))`), false);
  });
});

test('an aria-disabled item looks like a natively disabled one, hovered or not', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('c-wh').setAttribute('aria-disabled', 'true')`);
    await p.evalJS(`(() => {
      const b = document.createElement('button');
      b.type = 'button'; b.id = 'native-off'; b.disabled = true; b.className = 'fdy-menu__item'; b.textContent = 'Native';
      document.getElementById('c-wh').parentNode.appendChild(b);
    })()`);
    await openByClick(p, 'tg', 'wg');
    const look = (id) => json(p, `(() => { const s = getComputedStyle(document.getElementById('${id}')); return [s.opacity, s.cursor, s.backgroundColor]; })()`);
    for (const id of ['c-wh', 'native-off']) {
      const { x, y } = await p.centerXY(`#${id}`);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    }
    const native = await look('native-off');
    assert.deepEqual(native, ['0.5', 'not-allowed', 'rgba(0, 0, 0, 0)']);
    const { x, y } = await p.centerXY('#c-wh');
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    assert.deepEqual(await look('c-wh'), native, 'a hovered aria-disabled item must look as disabled as a native one');
  });
});

test('a cancelled fdy-menu-select changes nothing and keeps the menu open', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS('window.refuseSelect = true');
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#r-old');
    assert.deepEqual(await json(p, `window.checked(['r-new', 'r-old'])`), { 'r-new': 'true', 'r-old': 'false' });
    assert.equal(await shown(p, 'wr'), true);
    assert.deepEqual(await json(p, 'window.log'), ['open:trigger', 'select:menuitemradio:r-old']);
  });
});

test('items rendered after init are focusable, leave the tab order and act by role', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS('window.addLate()');
    await openByClick(p, 'tl', 'wl');
    assert.equal(await active(p), 'l-a');
    assert.equal(await p.evalJS(`['l-a', 'l-b'].every((id) => document.getElementById(id).getAttribute('tabindex') === '-1')`), true);
    await p.pressKey('ArrowDown');
    assert.equal(await active(p), 'l-b');
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.getElementById('l-b').getAttribute('aria-checked')`), 'true');
    assert.equal(await shown(p, 'wl'), true);
    await p.pressKey('ArrowUp');
    await p.pressEnter();
    await p.waitFor(`document.querySelector('#wl .fdy-menu').hidden`);
    assert.equal(await p.evalJS(`document.getElementById('l-a').getAttribute('aria-checked')`), 'true');
    assert.equal(await active(p), 'tl');
  });
});

test('every request names its reason', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tr', 'wr');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wr .fdy-menu').hidden`);
    await p.pressKey('Tab');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#outside');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#tr');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#r-old');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    // A menu with no items keeps focus on its trigger, and Escape there still closes it.
    await focus(p, 'tl');
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wl .fdy-menu').hidden`);
    assert.equal(await active(p), 'tl');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#wl .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.log'), [
      'open:trigger', 'close:escape', 'open:key', 'close:tab', 'open:trigger', 'close:outside',
      'open:trigger', 'close:trigger', 'open:trigger', 'select:menuitemradio:r-old', 'close:select',
      'open:key', 'close:escape',
    ]);
  });
});

test('a refused ArrowUp is remembered: FreedayMenu.open lands on the last item and dispatches nothing', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS('window.veto = true');
    await focus(p, 'tr');
    await p.pressKey('ArrowUp');
    assert.equal(await shown(p, 'wr'), false);
    await p.evalJS(`window.FreedayMenu.open(document.getElementById('wr'))`);
    await p.waitFor(`!document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'r-big');
    await p.evalJS(`window.FreedayMenu.close(document.getElementById('wr'))`);
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'tr');
    assert.deepEqual(await json(p, 'window.log'), ['open:key']);
    assert.equal(await p.evalJS(`(() => { try { window.FreedayMenu.open(document.getElementById('outside')); return 'opened'; } catch (e) { return e.name; } })()`), 'TypeError');
  });
});

test('FreedayMenu.init binds a menu inside data-fdy-ignore without stamping it', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    assert.equal(await p.evalJS(`'fdyMenuReady' in document.getElementById('wi').dataset`), false);
    assert.equal(await p.evalJS(`window.FreedayMenu.init(document.getElementById('wi'))`), true);
    assert.equal(await p.evalJS(`'fdyMenuReady' in document.getElementById('wi').dataset`), false);
    await openByClick(p, 'ti', 'wi');
    assert.equal(await active(p), 'i-one');
  });
});

test('a menu with radios or checkboxes lines every label up behind a currentColor check, in both themes', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tg', 'wg');
    const column = `(() => {
      const textLeft = (id) => { const r = document.createRange(); r.selectNodeContents(document.getElementById(id)); return Math.round(r.getBoundingClientRect().left); };
      const before = (id) => getComputedStyle(document.getElementById(id), '::before');
      return {
        lefts: new Set(['d-comf', 'd-comp', 'c-wh', 'a-reset'].map(textLeft)).size,
        checkedStyle: before('d-comf').borderRightStyle,
        checkedInk: before('d-comf').borderRightColor === getComputedStyle(document.getElementById('d-comf')).color,
        uncheckedStyle: before('d-comp').borderRightStyle,
        actionContent: before('a-reset').content,
      };
    })()`;
    for (const theme of ['light', 'dark']) {
      await p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}')`);
      assert.deepEqual(await json(p, column), { lefts: 1, checkedStyle: 'solid', checkedInk: true, uncheckedStyle: 'none', actionContent: '""' }, theme);
    }
    await p.pressKey('Escape');
    await openByClick(p, 'tp', 'wp');
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('p-one'), '::before').content`), 'none');
  });
});

test('a nested raw menu answers for its own items; the outer menu ignores its clicks and Escape', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.waitFor(`document.getElementById('wn').dataset.fdyMenuReady === '1'`);
    await openByClick(p, 'to', 'wo');
    await openByClick(p, 'tn', 'wn');
    await p.evalJS('window.log.length = 0');
    await p.clickCenter('#n-one');
    await p.waitFor(`document.querySelector('#wn .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.log'), ['select:menuitem:n-one', 'close:select']);
    assert.equal(await shown(p, 'wo'), true);
    await openByClick(p, 'tn', 'wn');
    await p.evalJS('window.log.length = 0');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#wn .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.log'), ['close:escape']);
    assert.equal(await shown(p, 'wo'), true);
  });
});
