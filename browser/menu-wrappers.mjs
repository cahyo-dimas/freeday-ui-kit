/* Browser regression spec: FdyMenu for Vue and React (#148). The wrapper renders the markup from
 * `items`, cancels every request, reports it, and applies the app's answer through
 * FreedayMenu.open/close. Run via `npm run test:browser`. Auto-skips without Chrome. */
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
const activeKey = (p) => p.evalJS('document.activeElement && document.activeElement.dataset.key');
const onTrigger = (p, wrap) => p.evalJS(`document.activeElement === document.querySelector('#${wrap} > button')`);
const shown = (p, wrap) => p.evalJS(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
const ready = (p) => p.waitFor(`!!document.querySelector('#wm[data-fdy-menu-ready]')`);
const openByClick = async (p, wrap) => {
  await p.clickCenter(`#${wrap} > button`);
  await p.waitFor(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
};
const checkedOf = (p, key) => p.evalJS(`document.querySelector('#wm [data-key="${key}"]').getAttribute('aria-checked')`);

for (const [stack, file] of [['Vue', 'vue-menu.html'], ['React', 'react-menu.html']]) {
  test(`${stack}: renders the menu-button contract with roles and checked state from items`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const a = await json(p, `(() => { const t = document.querySelector('#wm > button'); const m = document.querySelector('#wm .fdy-menu');
        const items = [...m.querySelectorAll('button')];
        return { popup: t.getAttribute('aria-haspopup'), controls: t.getAttribute('aria-controls') === m.id, role: m.getAttribute('role'),
                 labelled: m.getAttribute('aria-labelledby') === t.id, hidden: m.hidden,
                 roles: items.map((i) => i.getAttribute('role')), checked: items.map((i) => i.getAttribute('aria-checked')),
                 tabindex: items.every((i) => i.getAttribute('tabindex') === '-1'), seps: m.querySelectorAll('hr.fdy-menu__sep').length,
                 purge: [m.querySelector('[data-key="purge"]').disabled, m.querySelector('[data-key="purge"]').classList.contains('fdy-menu__item--danger')] }; })()`);
      assert.deepEqual(a, {
        popup: 'menu', controls: true, role: 'menu', labelled: true, hidden: true,
        roles: ['menuitemradio', 'menuitemradio', 'menuitemcheckbox', 'menuitem', 'menuitem'],
        checked: ['true', 'false', 'false', null, null], tabindex: true, seps: 1, purge: [true, true],
      });
      assert.equal(await p.axName('#wm > button'), 'Sort');
    });
  });

  test(`${stack}: triggerLabel becomes the trigger's accessible name`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await p.evalJS(`document.querySelector('#wm-slot > button').getAttribute('aria-label')`), 'Slot menu');
      assert.equal(await p.evalJS(`document.querySelector('#wm > button').hasAttribute('aria-label')`), false);
    });
  });

  test(`${stack}: the trigger reports true, the app opens it, and focus lands on the first item`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      assert.equal(await activeKey(p), 'new');
      assert.deepEqual(await json(p, 'window.menu.reported'), [true]);
    });
  });

  test(`${stack}: ArrowUp opens on the last enabled item`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`document.querySelector('#wm > button').focus()`);
      await p.pressKey('ArrowUp');
      await p.waitFor(`!document.querySelector('#wm .fdy-menu').hidden`);
      assert.equal(await activeKey(p), 'export');
      assert.deepEqual(await json(p, 'window.menu.reported'), [true]);
    });
  });

  test(`${stack}: a radio reports its key, the app moves the check, and the menu closes onto the trigger`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      await p.clickCenter('#wm [data-key="old"]');
      await p.waitFor(`document.querySelector('#wm .fdy-menu').hidden`);
      assert.deepEqual(await json(p, 'window.menu.selected'), ['old']);
      assert.equal(await checkedOf(p, 'old'), 'true');
      assert.equal(await checkedOf(p, 'new'), 'false');
      assert.equal(await onTrigger(p, 'wm'), true);
      assert.deepEqual(await json(p, 'window.menu.reported'), [true, false]);
    });
  });

  test(`${stack}: a checkbox reports its key and stays open with focus on it, by click and by Enter`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      await p.clickCenter('#wm [data-key="wh"]');
      await p.waitFor(`document.querySelector('#wm [data-key="wh"]').getAttribute('aria-checked') === 'true'`);
      assert.equal(await shown(p, 'wm'), true);
      assert.equal(await activeKey(p), 'wh');
      await p.pressEnter();
      await p.waitFor(`document.querySelector('#wm [data-key="wh"]').getAttribute('aria-checked') === 'false'`);
      assert.equal(await shown(p, 'wm'), true);
      assert.deepEqual(await json(p, 'window.menu.selected'), ['wh', 'wh']);
      assert.deepEqual(await json(p, 'window.menu.reported'), [true]);
    });
  });

  test(`${stack}: Escape reports false; a refusing app keeps the menu open, and the next Escape closes it`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      await p.evalJS('window.menu.lock = true');
      await p.pressKey('Escape');
      await p.waitFor('window.menu.reported.length === 2');
      assert.equal(await shown(p, 'wm'), true);
      await p.evalJS('window.menu.lock = false');
      await p.pressKey('Escape');
      await p.waitFor(`document.querySelector('#wm .fdy-menu').hidden`);
      assert.equal(await onTrigger(p, 'wm'), true);
      assert.deepEqual(await json(p, 'window.menu.reported'), [true, false, false]);
    });
  });

  test(`${stack}: the item slot fills the button and keeps its role`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await p.evalJS(`document.querySelector('#wm-slot button[role="menuitem"] > .custom-label').textContent`), 'Alpha!');
      await openByClick(p, 'wm-slot');
      assert.equal(await p.evalJS('document.activeElement.dataset.key'), 'a');
      assert.equal(await p.axName('#wm-slot [data-key="a"]'), 'Alpha!');
    });
  });

  test(`${stack}: a menu inside data-fdy-ignore binds without the ready stamp and opens`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await p.evalJS(`document.getElementById('wm-in').hasAttribute('data-fdy-menu-ready')`), false);
      await openByClick(p, 'wm-in');
      assert.equal(await p.evalJS('document.activeElement.dataset.key'), 'in');
    });
  });

  test(`${stack}: a raw menu nested in an item slot opens and closes on its own; the outer model is untouched`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.waitFor(`!!document.querySelector('#raw-nested[data-fdy-menu-ready]')`);
      await openByClick(p, 'wm-outer');
      await p.waitFor(`!document.querySelector('#wm-outer .fdy-menu').hidden`);
      const before = await json(p, 'window.menu.outerReported');
      await p.clickCenter('#raw-trigger');
      await p.waitFor(`!document.getElementById('raw-list').hidden`);
      assert.equal(await shown(p, 'wm-outer'), true);
      await p.clickCenter('#raw-trigger');
      await p.waitFor(`document.getElementById('raw-list').hidden`);
      assert.equal(await shown(p, 'wm-outer'), true);
      assert.deepEqual(await json(p, 'window.menu.outerReported'), before);
      // An item of the nested menu selects there only: the outer wrapper reports no key and no close.
      await p.clickCenter('#raw-trigger');
      await p.waitFor(`!document.getElementById('raw-list').hidden`);
      await p.clickCenter('#raw-item');
      await p.waitFor(`document.getElementById('raw-list').hidden`);
      assert.equal(await shown(p, 'wm-outer'), true);
      assert.deepEqual(await json(p, 'window.menu.selected'), []);
      assert.deepEqual(await json(p, 'window.menu.outerReported'), before);
    });
  });

  test(`${stack}: Shift+Tab from an item lands on the trigger and Tab on what follows; the model reads false`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      // React only: a flushed update is the app's fastest possible answer, so effects run inside the keydown.
      await p.evalJS('window.menu.flush = true');
      await p.evalJS(`document.querySelector('#wm > button').focus()`);
      await p.pressKey('ArrowDown');
      await p.waitFor(`document.activeElement.dataset.key === 'new'`);
      await p.pressKey('Tab', { shift: true });
      await p.waitFor(`document.querySelector('#wm .fdy-menu').hidden`);
      assert.equal(await onTrigger(p, 'wm'), true, 'Shift+Tab lands on the trigger');
      assert.deepEqual(await json(p, 'window.menu.reported'), [true, false]);
      await p.pressKey('ArrowDown');
      await p.waitFor(`document.activeElement.dataset.key === 'new'`);
      await p.pressKey('Tab');
      await p.waitFor(`document.querySelector('#wm .fdy-menu').hidden`);
      assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#wm-slot > button')`), true, 'Tab lands on what follows the menu');
      assert.deepEqual(await json(p, 'window.menu.reported'), [true, false, true, false]);
    });
  });

  test(`${stack}: a menu hidden behind the app's back opens on the next trigger click`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      await p.evalJS(`window.FreedayMenu.close(document.getElementById('wm'))`);
      assert.equal(await shown(p, 'wm'), false);
      await p.clickCenter('#wm > button');
      await p.waitFor(`!document.querySelector('#wm .fdy-menu').hidden`);
      assert.equal(await activeKey(p), 'new');
    });
  });

  test(`${stack}: two items with one key throw an Error naming the key`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS('window.menu.setDup(true)');
      await p.waitFor('window.menu.errors.length > 0');
      assert.match(await p.evalJS('window.menu.errors[0]'), /duplicate.*"x"/i);
    });
  });
}

/* #149: a header slot and group rows, on a page of their own so the 4.1 fixture stays as it shipped. */
const readyOn = (p, id) => p.waitFor(`!!document.querySelector('#${id}[data-fdy-menu-ready]')`);
const badThrows = (file, setting, pattern) => async () => {
  await withPage(fixture(file), async (p) => {
    await readyOn(p, 'mh-bad');
    await p.evalJS(`window.mh.setBad('${setting}')`);
    await p.waitFor('window.mh.errors.length > 0');
    assert.match(await p.evalJS('window.mh.errors[0]'), pattern);
  });
};

for (const [stack, file] of [['Vue', 'vue-menu-header.html'], ['React', 'react-menu-header.html']]) {
  test(`${stack}: a header renders first, outside the focus order, and describes the menu`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh');
      await openByClick(p, 'mh');
      const a = await json(p, `(() => { const m = document.querySelector('#mh .fdy-menu'); const h = m.firstElementChild;
        return { cls: h.className, role: h.getAttribute('role'), described: h.id !== '' && m.getAttribute('aria-describedby') === h.id,
                 focusable: h.querySelectorAll('[tabindex], button, a, input').length }; })()`);
      assert.deepEqual(a, { cls: 'fdy-menu__header', role: 'none', described: true, focusable: 0 });
      assert.equal(await activeKey(p), 'all');
      assert.equal((await p.axDescription('#mh .fdy-menu')).replace(/\s+/g, ' ').trim(), 'Ani Wijaya Admin ani@example.com');
    });
  });

  test(`${stack}: an empty header slot renders no header and no description`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh-empty');
      assert.deepEqual(await json(p, `(() => { const m = document.querySelector('#mh-empty .fdy-menu');
        return { header: m.querySelector('.fdy-menu__header') === null, described: m.hasAttribute('aria-describedby') }; })()`),
        { header: true, described: false });
    });
  });

  test(`${stack}: a group row renders a label and a group named by it`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh');
      const groups = await json(p, `[...document.querySelectorAll('#mh .fdy-menu [role="group"]')].map((g) => {
        const l = document.getElementById(g.getAttribute('aria-labelledby'));
        return { label: l !== null && l.className === 'fdy-menu__label' ? l.textContent : null, before: l === g.previousElementSibling,
                 roles: [...g.querySelectorAll('button')].map((b) => b.getAttribute('role')) }; })`);
      assert.deepEqual(groups, [
        { label: 'Customer scope', before: true, roles: ['menuitemradio', 'menuitemradio'] },
        { label: 'Warehouse', before: true, roles: ['menuitemradio', 'menuitemradio'] },
      ]);
      await openByClick(p, 'mh');
      assert.equal(await p.axName('#mh .fdy-menu [role="group"]'), 'Customer scope');
    });
  });

  test(`${stack}: a radio in a group reports its key and the app moves the check within that set`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh');
      await openByClick(p, 'mh');
      await p.clickCenter('#mh [data-key="mine"]');
      await p.waitFor(`document.querySelector('#mh .fdy-menu').hidden`);
      assert.deepEqual(await json(p, 'window.mh.selected'), ['mine']);
      assert.deepEqual(await json(p, `['all', 'mine', 'main', 'north'].map((k) => document.querySelector('#mh [data-key="' + k + '"]').getAttribute('aria-checked'))`),
        ['false', 'true', 'true', 'false']);
    });
  });

  test(`${stack}: a key repeated inside a group throws an Error naming the key and the group`, { skip },
    badThrows(file, 'dup', /duplicate item key "a" in group "Scope"/));
  test(`${stack}: a separator inside a group throws an Error naming the group`, { skip },
    badThrows(file, 'sep', /group "Scope" may hold only items/));
  test(`${stack}: a group inside a group throws an Error naming the outer group`, { skip },
    badThrows(file, 'nest', /group "Scope" may hold only items/));
  test(`${stack}: a group with an empty label throws an Error naming its row`, { skip },
    badThrows(file, 'blank', /the group at row 1 has an empty label/));
}
