/* Browser regression spec, FdyKanban (spec docs/superpowers/specs/2026-12-01-fdykanban-design.md).
 * Run via `npm run test:browser`. Auto-skips without Chrome. kanbanSuite(stack, file) is reused by the
 * React twin: the fixture contract is root id vk, window.kanban { opened, added, lanes() }, window.reports. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
before(async () => {
  if (skip === false) await buildEntries();
});

/* A point inside `sel` at fractions of its box. */
const at = async (p, sel, fx, fy) => json(p, `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
  return { x: Math.round(r.x + r.width * ${fx}), y: Math.round(r.y + r.height * ${fy}) }; })()`);

const DOM = (p) => json(p, `['antre','kerja','qc','selesai'].map(k => k + ':' + Array.from(document.querySelectorAll('#vk .fdy-board__cell[data-column="' + k + '"] > li')).map(l => l.dataset.key).join('')).join(' ')`);

export function kanbanSuite(stack, file) {
  const ready = async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('window.kanban && document.querySelector("#vk[data-fdy-board-ready]") && document.querySelector("#vk .fdy-board__cell[data-column=selesai][data-fdy-sortable-ready]")');
  };

  test(`${stack}: renders columns, cards per column, the slot body, a kit-filled add region, and reports each bad record once`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await DOM(p), 'antre:ab kerja:c qc: selesai:', 'the duplicate key and the unknown column are not shown');
      assert.equal(await p.evalJS(`document.querySelectorAll('#vk .fdy-board__cell[data-column="qc"]').length`), 1, 'a repeated column key renders once');
      assert.equal(await p.evalJS(`document.querySelectorAll('#vk .fdy-board__cell').length`), 4, 'four columns, the first qc kept');
      assert.equal(await p.evalJS(`document.querySelector('#vk .fdy-board__head[data-column="qc"]').getAttribute('data-label')`), 'QC', 'the first occurrence wins');
      assert.equal(await p.evalJS(`document.querySelectorAll('#vk li[data-key="g"]').length`), 0, 'a key whose first record is in an unknown column shows neither record');
      assert.equal(await p.evalJS(`document.querySelector('#vk [data-test="body-b"]').textContent`), 'not estimated');
      assert.equal(await p.axName('#vk li[data-key="a"] .fdy-board__open'), 'Alpha');
      await p.waitFor(`document.querySelector('#vk .fdy-board__add[data-column="antre"] .fdy-board__add-open')`);
      assert.equal(await p.evalJS(`document.querySelector('#vk .fdy-board__add-open').textContent.trim()`), 'Tambah kartu', 'data-fdy-text-add falls through to the board root');
      assert.equal(await p.axName('#vk li[data-key="a"] .fdy-sortable__handle'), 'Pindahkan Alpha.', 'the sortable strings read the board root');
      assert.equal(await p.evalJS(`document.getElementById('vk').getAttribute('role')`), 'group');
      assert.equal(await p.evalJS(`document.getElementById('vk').getAttribute('aria-label')`), 'Servis');
      const reports = await json(p, 'window.reports');
      assert.equal(reports.filter((m) => /two cards share the key "c"/.test(m)).length, 1);
      assert.equal(reports.filter((m) => /"x" is in column "arsip"/.test(m)).length, 1);
      assert.equal(reports.filter((m) => /two columns share the key "qc"/.test(m)).length, 1, 'the repeated column is reported once');
      assert.equal(reports.filter((m) => /"g" is in column "arsip"/.test(m)).length, 1, 'the first g is reported for its column');
      assert.equal(reports.filter((m) => /two cards share the key "g"/.test(m)).length, 1, 'and the second g as a duplicate');
      assert.equal(reports.length, 5);
    });
  });

  test(`${stack}: a drag moves the card through applyBoardMove; the kit moved nothing itself; focus and counts follow`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.prevented = []; document.addEventListener('fdy-sort-change', (e) => window.prevented.push(e.defaultPrevented))`);
      const a = await at(p, '#vk li[data-key="a"] .fdy-board__meta', 0.5, 0.5);
      const kerja = await at(p, '#vk .fdy-board__cell[data-column="kerja"]', 0.5, 0.9);
      await p.dragFromTo(a.x, a.y, kerja.x, kerja.y);
      await p.waitFor(`window.kanban.lanes() === 'antre:b kerja:ca qc: selesai:'`);
      assert.equal(await DOM(p), 'antre:b kerja:ca qc: selesai:');
      assert.equal((await json(p, 'window.reports')).length, 5, 'the re-render did not repeat a report');
      assert.deepEqual(await json(p, 'window.prevented'), [true], 'the wrapper cancelled the sort change');
      await p.waitFor(`Array.from(document.querySelectorAll('#vk .fdy-board__count')).map(c => c.textContent).join(',') === '1,2,0 / 1,0'`);

      /* Focus follows the card through a framework re-render: menu-move Bravo to Dikerjakan. */
      await p.evalJS(`window.oldGrip = document.querySelector('#vk li[data-key="b"] .fdy-sortable__handle'); document.querySelector('#vk li[data-key="b"] .fdy-board__menu').focus()`);
      await p.pressEnter();
      await p.pressKey('ArrowDown');
      await p.pressEnter();
      await p.waitFor(`window.kanban.lanes() === 'antre: kerja:cab qc: selesai:'`);
      await p.waitFor(`(() => { const a = document.activeElement; return a && a.matches('#vk li[data-key="b"] .fdy-sortable__handle') && a.isConnected && a !== window.oldGrip; })()`);
    });
  });

  test(`${stack}: canMove and transitions refuse with their reasons; the rule order holds`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const r = await json(p, `(() => {
        const b = document.querySelector('#vk li[data-key="b"]'), c = document.querySelector('#vk li[data-key="c"]');
        const cell = (k) => document.querySelector('#vk .fdy-board__cell[data-column="' + k + '"]');
        return {
          bToSelesai: FreedaySortable.refusal(b, cell('selesai')),
          bToKerja: FreedaySortable.refusal(b, cell('kerja')),
          cToQc: FreedaySortable.refusal(c, cell('qc')),
        };
      })()`);
      assert.equal(r.bToSelesai, 'Bravo cannot go from Antre to Selesai.', 'transitions speak before canMove');
      const calls = async (expr) => { const before = await p.evalJS('window.kanban.canMoveCalls'); await p.evalJS(expr); return (await p.evalJS('window.kanban.canMoveCalls')) - before; };
      const refusal = (to) => `FreedaySortable.refusal(document.querySelector('#vk li[data-key="b"]'), document.querySelector('#vk .fdy-board__cell[data-column="${to}"]'))`;
      assert.equal(await calls(refusal('selesai')), 0, 'a transitions refusal never reaches canMove');
      assert.equal(await calls(refusal('kerja')), 1, 'an allowed transition does ask canMove');
      assert.equal(r.bToKerja, null);
      assert.equal(r.cToQc, null, 'Charlie is estimated');
      await p.evalJS(`FreedaySortable.move(document.querySelector('#vk li[data-key="b"]'), document.querySelector('#vk .fdy-board__cell[data-column="kerja"]'), 0)`);
      await p.waitFor(`window.kanban.lanes() === 'antre:a kerja:bc qc: selesai:'`);
      const reason = await p.evalJS(`FreedaySortable.refusal(document.querySelector('#vk li[data-key="b"]'), document.querySelector('#vk .fdy-board__cell[data-column="qc"]'))`);
      assert.equal(reason, 'Bravo has not been estimated.', 'canMove refuses where the board allows');
    });
  });

  test(`${stack}: a canMove that throws refuses with the kit's text and is reported once`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const refusal = (key, to) => `FreedaySortable.refusal(document.querySelector('#vk li[data-key="${key}"]'), document.querySelector('#vk .fdy-board__cell[data-column="${to}"]'))`;
      assert.equal(await p.evalJS(refusal('c', 'qc')), null, 'the same rule still allows another target');
      assert.equal(await p.evalJS(refusal('c', 'antre')), 'Antre does not take Charlie.', 'a rule that throws refuses');
      assert.equal(await p.evalJS(refusal('c', 'antre')), 'Antre does not take Charlie.', 'every time');
      assert.equal((await json(p, 'window.reports')).filter((m) => m === 'rule broke for Charlie').length, 1, 'reported once per instance');
      await p.evalJS(`FreedaySortable.move(document.querySelector('#vk li[data-key="c"]'), document.querySelector('#vk .fdy-board__cell[data-column="antre"]'), 0)`);
      assert.equal(await p.evalJS('window.kanban.lanes()'), 'antre:ab kerja:c qc: selesai:', 'and nothing moved');
    });
  });

  test(`${stack}: a renamed card's grip name follows its new title`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await p.axName('#vk li[data-key="a"] .fdy-sortable__handle'), 'Pindahkan Alpha.');
      await p.evalJS(`window.kanban.rename('a', 'Alpha baru')`);
      await p.waitFor(`document.querySelector('#vk li[data-key="a"]').getAttribute('data-label') === 'Alpha baru' && document.querySelector('#vk li[data-key="a"] .fdy-board__menu').getAttribute('aria-label') === 'Move Alpha baru to…'`);
      assert.equal(await p.axName('#vk li[data-key="a"] .fdy-sortable__handle'), 'Pindahkan Alpha baru.', 'the kit-written grip name is rewritten, like the menu name');
      assert.equal(await p.axName('#vk li[data-key="b"] .fdy-sortable__handle'), 'Pindahkan Bravo.', 'other cards keep theirs');
    });
  });

  test(`${stack}: open and add are re-emitted with their details`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#vk li[data-key="a"] .fdy-board__open');
      assert.deepEqual(await json(p, 'window.kanban.opened'), ['a']);
      await p.clickCenter('#vk .fdy-board__add[data-column="kerja"] .fdy-board__add-more');
      assert.deepEqual(await json(p, 'window.kanban.added'), [{ column: 'kerja', lane: null, title: null }]);
    });
  });
}

kanbanSuite('Vue', 'vue-kanban.html');
kanbanSuite('React', 'react-kanban.html');
