/* Browser regression spec: triggerDisabled on FdyMenu and FdyPopover for Vue and React (#149). The
 * trigger is a native disabled button, and turning it on while the panel is open closes the panel and
 * reports false, because a disabled button cannot take focus back. Run via `npm run test:browser`.
 * Auto-skips without Chrome. */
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
const PANEL = { menu: '.fdy-menu', pop: '.fdy-popover' };
const READY = { menu: 'fdyMenuReady', pop: 'fdyPopoverReady' };
const ready = (p, id, kind) => p.waitFor(`!!document.getElementById('${id}') && document.getElementById('${id}').dataset.${READY[kind]} !== undefined`);
const hidden = (p, id, kind) => p.evalJS(`document.querySelector('#${id} ${PANEL[kind]}').hidden`);
const state = (p, id, kind) => json(p, `(() => { const t = document.querySelector('#${id} > button'); const panel = document.querySelector('#${id} ${PANEL[kind]}');
  return { disabled: t.disabled, expanded: t.getAttribute('aria-expanded'), hidden: panel.hidden, focusInside: panel.contains(document.activeElement) }; })()`);
const pause = (p) => p.evalJS('new Promise((r) => setTimeout(r, 300))');

/* A disabled trigger: a real click opens nothing and reports nothing, Tab passes over it, and
   focus() is refused, so no key can reach it. */
const nativeDisabled = (file, id, kind, from, to, log) => async () => {
  await withPage(fixture(file), async (p) => {
    await ready(p, id, kind);
    await p.evalJS('window.td.setLock(true)');
    await p.waitFor(`document.querySelector('#${id} > button').disabled`);
    await p.clickCenter(`#${id} > button`);
    await pause(p);
    assert.equal(await hidden(p, id, kind), true);
    assert.deepEqual(await json(p, `window.td.${log}`), []);
    await p.evalJS(`document.getElementById('${from}').focus()`);
    await p.pressKey('Tab');
    assert.equal(await p.evalJS('document.activeElement.id'), to);
    assert.equal(await p.evalJS(`(() => { const t = document.querySelector('#${id} > button'); t.focus(); return document.activeElement === t; })()`), false);
  });
};

/* Open, then disable: the wrapper closes the panel and reports false once. Enabling again lets the
   trigger open it as before. */
const turnedWhileOpen = (file, id, kind, log) => async () => {
  await withPage(fixture(file), async (p) => {
    await ready(p, id, kind);
    await p.clickCenter(`#${id} > button`);
    await p.waitFor(`!document.querySelector('#${id} ${PANEL[kind]}').hidden`);
    await p.evalJS('window.td.setLock(true)');
    await p.waitFor(`document.querySelector('#${id} ${PANEL[kind]}').hidden`);
    await pause(p);
    assert.deepEqual(await state(p, id, kind), { disabled: true, expanded: 'false', hidden: true, focusInside: false });
    assert.deepEqual(await json(p, `window.td.${log}`), [true, false]);
    await p.evalJS('window.td.setLock(false)');
    await p.waitFor(`!document.querySelector('#${id} > button').disabled`);
    await p.clickCenter(`#${id} > button`);
    await p.waitFor(`!document.querySelector('#${id} ${PANEL[kind]}').hidden`);
    assert.deepEqual(await json(p, `window.td.${log}`), [true, false, true]);
  });
};

for (const [stack, file] of [['Vue', 'vue-trigger-disabled.html'], ['React', 'react-trigger-disabled.html']]) {
  test(`${stack}: a disabled menu trigger takes no click, no Tab stop and no focus`, { skip },
    nativeDisabled(file, 'td-menu', 'menu', 'td-before', 'td-mid', 'menuReported'));
  test(`${stack}: triggerDisabled turning on while the menu is open closes it and reports false`, { skip },
    turnedWhileOpen(file, 'td-menu', 'menu', 'menuReported'));
  test(`${stack}: a disabled popover trigger takes no click, no Tab stop and no focus`, { skip },
    nativeDisabled(file, 'td-pop', 'pop', 'td-mid', 'td-after', 'popReported'));
  test(`${stack}: triggerDisabled turning on while the popover is open closes it and reports false`, { skip },
    turnedWhileOpen(file, 'td-pop', 'pop', 'popReported'));

  test(`${stack}: a menu or a popover mounted open behind a disabled trigger stays open and reports nothing`, { skip }, async () => {
    for (const kind of ['menu', 'pop']) {
      await withPage(fixture(file), async (p) => {
        await p.evalJS(`window.td.mount('${kind}')`);
        await ready(p, 'td-start', kind);
        await p.waitFor(`!document.querySelector('#td-start ${PANEL[kind]}').hidden`);
        await pause(p);
        assert.equal(await p.evalJS(`document.querySelector('#td-start > button').disabled`), true, kind);
        assert.equal(await hidden(p, 'td-start', kind), false, kind);
        assert.deepEqual(await json(p, 'window.td.startReported'), [], kind);
      });
    }
  });
}
