/* Browser regression spec, FdyKanban lanes and collapsible columns, Vue and React (spec
 * docs/superpowers/specs/2026-12-01-board-lanes-collapse-design.md, wrapper sections).
 * Run via `npm run test:browser`. Auto-skips without Chrome. kanbanLanesSuite(stack, file) is reused by
 * the React twin: the fixture contract is root ids vl (lanes, bound collapse) and vl2 (unbound, no
 * lanes), a #lock button, window.kanban { grid(), collapsed() } and window.reports. */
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

const START = 'antre/-:u antre/budi:ab antre/sari:c kerja/-: kerja/budi: kerja/sari: selesai/-: selesai/budi: selesai/sari:';
/* The grid as the DOM shows it, in the same order as window.kanban.grid(). */
const DOM = (p) => json(p, `(() => {
  const cell = (col, lane) => Array.from(document.querySelectorAll('#vl .fdy-board__cell')).find(u => u.dataset.column === col && (u.dataset.lane || '-') === lane);
  return ['antre', 'kerja', 'selesai'].flatMap(col => ['-', 'budi', 'sari'].map(lane => col + '/' + lane + ':' + Array.from(cell(col, lane).children).map(li => li.dataset.key).join(''))).join(' ');
})()`);
const live = (p) => p.evalJS(`Array.from(document.querySelectorAll('body > .fdy-visually-hidden[aria-live]')).map(e => e.textContent.trim()).filter(Boolean).join(' | ')`);
const openMenu = async (p, key) => {
  await p.clickCenter(`#vl li[data-key="${key}"] .fdy-board__menu`);
  await p.waitFor(`!!document.querySelector('.fdy-board__move-menu:not([hidden])')`);
};
const item = (text) => `Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.firstChild && i.firstChild.textContent.trim() === ${JSON.stringify(text)})`;

export function kanbanLanesSuite(stack, file) {
  const ready = async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('window.kanban && document.querySelector("#vl[data-fdy-board-ready]") && document.querySelector("#vl .fdy-board__cell[data-column=selesai][data-lane=sari][data-fdy-sortable-ready]")');
  };

  test(`${stack}: lanes render as rows, the first duplicate wins, and each bad record is reported once`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await p.evalJS(`document.getElementById('vl').classList.contains('fdy-board--lanes')`), true);
      assert.equal(await p.evalJS(`document.getElementById('vl2').classList.contains('fdy-board--lanes')`), false, 'positive pair: no lanes, no lane class');
      assert.deepEqual(await json(p, `Array.from(document.querySelectorAll('#vl .fdy-board__lane .fdy-board__lane-head .fdy-board__title')).map(t => t.textContent)`), ['Unassigned', 'Budi', 'Sari']);
      assert.equal(await DOM(p), START);
      assert.equal(await p.evalJS('window.kanban.grid()'), START);
      assert.equal(await p.evalJS(`document.querySelectorAll('#vl li[data-key="x"]').length`), 0, 'a card in an unknown lane is not shown');
      assert.equal(await p.evalJS(`document.querySelector('#vl .fdy-board__cell[data-column="antre"][data-lane="budi"]').dataset.label`), 'Antre, Budi', 'the kit writes the cell label');
      assert.equal(await p.evalJS(`document.querySelector('#vl .fdy-board__lane--unassigned').hasAttribute('data-lane')`), false);
      assert.equal(await p.evalJS(`document.querySelectorAll('#vl .fdy-board__slot').length`), 9);
      await p.waitFor(`document.querySelectorAll('#vl .fdy-board__add .fdy-board__add-open').length === 9`);
      const reports = await json(p, 'window.reports');
      assert.equal(reports.filter((m) => /"x" is in lane "zed"/.test(m)).length, 1);
      assert.equal(reports.filter((m) => /two lanes share the key "sari"/.test(m)).length, 1);
      assert.equal(reports.length, 2);
    });
  });

  test(`${stack}: a drag across lane and column goes through applyBoardMove; the kit moved nothing itself`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.prevented = []; document.addEventListener('fdy-sort-change', (e) => window.prevented.push(e.defaultPrevented))`);
      const a = await p.centerXY('#vl li[data-key="a"] .fdy-board__open');
      const to = await p.centerXY('#vl .fdy-board__cell[data-column="kerja"][data-lane="sari"]');
      await p.dragFromTo(a.x, a.y, to.x, to.y);
      await p.waitFor(`window.kanban.grid().includes('kerja/sari:a')`);
      assert.equal(await p.evalJS('window.kanban.grid()'), 'antre/-:u antre/budi:b antre/sari:c kerja/-: kerja/budi: kerja/sari:a selesai/-: selesai/budi: selesai/sari:');
      assert.equal(await DOM(p), await p.evalJS('window.kanban.grid()'), 'the DOM follows the state');
      assert.deepEqual(await json(p, 'window.prevented'), [true], 'the wrapper cancelled the sort change');
    });
  });

  test(`${stack}: canMove gets the target lane; the menu shows its reason`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openMenu(p, 'b');
      assert.equal(await p.evalJS(`${item('Sari')}.getAttribute('aria-disabled')`), 'true');
      assert.equal(await p.evalJS(`${item('Sari')}.parentElement.querySelector('.fdy-board__menu-reason').textContent`), 'Bravo stays off Sari.');
      assert.notEqual(await p.evalJS(`${item('Unassigned')}.getAttribute('aria-disabled')`), 'true', 'positive pair: another lane is open');
      await p.pressKey('Escape');
      await openMenu(p, 'a');
      assert.notEqual(await p.evalJS(`${item('Sari')}.getAttribute('aria-disabled')`), 'true', 'positive pair: the same lane is open for Alpha');
      await p.evalJS(`${item('Sari')}.click()`);
      await p.waitFor(`window.kanban.grid().includes('antre/sari:ca')`);
      assert.equal(await DOM(p), 'antre/-:u antre/budi:b antre/sari:ca kerja/-: kerja/budi: kerja/sari: selesai/-: selesai/budi: selesai/sari:');
    });
  });

  test(`${stack}: collapse is cancelled and reported through the model; an unbound board keeps local state`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const btn = '#vl .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn';
      const marked = (sel) => p.evalJS(`Array.from(document.querySelectorAll(${JSON.stringify(sel)})).every(e => e.hasAttribute('data-collapsed')) && document.querySelectorAll(${JSON.stringify(sel)}).length > 0`);
      assert.equal(await p.evalJS(`document.querySelector('#vl .fdy-board__head[data-column="antre"]').hasAttribute('data-collapsed')`), false);
      await p.clickCenter(btn);
      await p.waitFor(`JSON.stringify(window.kanban.collapsed()) === '["kerja"]'`);
      await p.waitFor(`document.querySelector('#vl .fdy-board__head[data-column="kerja"]').hasAttribute('data-collapsed')`);
      assert.equal(await marked('#vl .fdy-board__cell[data-column="kerja"]'), true, 'cells');
      assert.equal(await marked('#vl .fdy-board__slot[data-column="kerja"]'), true, 'slots');
      assert.equal(await marked('#vl .fdy-board__add[data-column="kerja"]'), true, 'add regions');
      assert.equal(await p.evalJS(`document.querySelector('#vl .fdy-board__head[data-column="antre"]').hasAttribute('data-collapsed')`), false, 'other columns are open');
      await p.clickCenter(btn);
      await p.waitFor(`JSON.stringify(window.kanban.collapsed()) === '[]'`);
      await p.waitFor(`!document.querySelector('#vl .fdy-board__head[data-column="kerja"]').hasAttribute('data-collapsed')`);
      assert.equal(await p.evalJS(`document.querySelectorAll('#vl [data-column="kerja"][data-collapsed]').length`), 0);

      /* Unbound: the wrapper's own state drives it. */
      await p.clickCenter('#vl2 .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn');
      await p.waitFor(`document.querySelector('#vl2 .fdy-board__head[data-column="kerja"]').hasAttribute('data-collapsed')`);
      assert.equal(await p.evalJS(`document.querySelector('#vl2 .fdy-board__head[data-column="antre"]').hasAttribute('data-collapsed')`), false);
      assert.equal((await json(p, 'window.reports')).length, 2, 'no new error');
    });
  });

  test(`${stack}: laneLocked sets the root flag and refuses a lane change, not a column change`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const refusal = (to) => p.evalJS(`FreedaySortable.refusal(document.querySelector('#vl li[data-key="a"]'), document.querySelector('#vl .fdy-board__cell[data-column="${to.column}"][data-lane="${to.lane}"]'))`);
      assert.equal(await p.evalJS(`document.getElementById('vl').hasAttribute('data-lane-locked')`), false);
      assert.equal(await refusal({ column: 'antre', lane: 'sari' }), null, 'positive pair: unlocked');
      await p.clickCenter('#lock');
      await p.waitFor(`document.getElementById('vl').hasAttribute('data-lane-locked')`);
      assert.equal(await refusal({ column: 'antre', lane: 'sari' }), 'Alpha cannot change lane.');
      assert.equal(await refusal({ column: 'kerja', lane: 'budi' }), null, 'a column change in the same lane is allowed');
      await p.clickCenter('#lock');
      await p.waitFor(`!document.getElementById('vl').hasAttribute('data-lane-locked')`);
    });
  });

  test(`${stack}: on a phone a menu move into a hidden lane lands focus on the picker and announces the cell`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await p.setViewport(390, 800);
      await p.waitFor('window.kanban && document.querySelector("#vl[data-fdy-board-ready]") && document.querySelector("#vl .fdy-board__lane-picker select")');
      await p.evalJS(`(() => { const s = document.querySelector('#vl .fdy-board__lane-picker select'); s.value = 'sari'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await p.waitFor(`document.querySelector('#vl .fdy-board__lane[data-lane="budi"]').hasAttribute('data-lane-hidden') && document.querySelector('#vl .fdy-board__lane[data-lane="sari"]').getClientRects().length > 0`);
      await openMenu(p, 'c');
      await p.evalJS(`${item('Budi')}.click()`);
      await p.waitFor(`window.kanban.grid().includes('antre/budi:abc')`);
      await p.waitFor(`document.activeElement === document.querySelector('#vl .fdy-board__lane-picker select')`);
      assert.match(await live(p), /Antre, Budi/, 'the target cell label was announced');
      assert.equal(await p.evalJS(`document.querySelector('#vl .fdy-board__lane-picker select').value`), 'sari', 'the picker stays on its lane');
    });
  });

  /* Phone, picker on sari (budi hidden), a held menu move of c into budi; `after` runs before the app applies it. */
  const heldPhoneMove = async (p, after) => {
    await p.setViewport(390, 800);
    await p.waitFor('window.kanban && document.querySelector("#vl[data-fdy-board-ready]") && document.querySelector("#vl .fdy-board__lane-picker select")');
    await p.evalJS(`(() => { const s = document.querySelector('#vl .fdy-board__lane-picker select'); s.value = 'sari'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await p.waitFor(`document.querySelector('#vl .fdy-board__lane[data-lane="budi"]').hasAttribute('data-lane-hidden')`);
    await p.evalJS('window.kanban.hold = true');
    await openMenu(p, 'c');
    await p.evalJS(`${item('Budi')}.click()`);
    await after();
    await p.evalJS('window.kanban.release()');
    await p.waitFor(`window.kanban.grid().includes('antre/budi:abc')`);
    await p.waitFor(`document.querySelector('#vl li[data-key="c"]').parentElement.dataset.lane === 'budi'`);
    await new Promise((r) => setTimeout(r, 300));
  };
  const pickerFocused = (p) => p.evalJS(`document.activeElement === document.querySelector('#vl .fdy-board__lane-picker select')`);

  test(`${stack}: a late re-render after the landing window does not pull focus to the picker`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await heldPhoneMove(p, () => new Promise((r) => setTimeout(r, 1700)));
      assert.equal(await pickerFocused(p), false);
    });
  });

  test(`${stack}: a key pressed in the board before the re-render cancels the landing`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await heldPhoneMove(p, async () => { await p.pressKey('Shift'); });
      assert.equal(await pickerFocused(p), false);
    });
  });

  test(`${stack}: focus the user put outside the board is not taken by a late landing`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await heldPhoneMove(p, async () => { await p.evalJS(`document.getElementById('outside').focus()`); });
      assert.equal(await p.evalJS(`document.activeElement === document.getElementById('outside')`), true);
    });
  });

  const KERJA_BTN = '#vl .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn';
  const collapseKerja = async (p) => {
    await p.clickCenter(KERJA_BTN);
    await p.waitFor(`document.querySelector('#vl .fdy-board__cell[data-column="kerja"][data-lane="budi"]').hasAttribute('data-collapsed')`);
  };
  const onKerjaButton = (p) => p.waitFor(`document.activeElement === document.querySelector(${JSON.stringify(KERJA_BTN)})`);

  test(`${stack}: a keyboard drop into a collapsed column leaves focus on its collapse button`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await collapseKerja(p);
      await p.evalJS(`document.querySelector('#vl li[data-key="a"] .fdy-sortable__handle').focus()`);
      await p.pressEnter();
      await p.pressKey('ArrowRight');
      await p.pressEnter();
      await p.waitFor(`window.kanban.grid().includes('kerja/budi:a')`);
      await onKerjaButton(p);
    });
  });

  test(`${stack}: a menu move into a collapsed column leaves focus on its collapse button`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await collapseKerja(p);
      await openMenu(p, 'a');
      await p.evalJS(`${item('Kerja')}.click()`);
      await p.waitFor(`window.kanban.grid().includes('kerja/budi:a')`);
      await onKerjaButton(p);
    });
  });

  test(`${stack}: a parent that ignores the collapse update keeps the column open`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS('window.kanban.ignoreCollapse = true');
      await p.clickCenter('#vl .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn');
      await p.clickCenter('#vl .fdy-board__head[data-column="antre"] .fdy-board__collapse-btn');
      await p.waitFor(`document.querySelector('#vl .fdy-board__head[data-column="antre"]').hasAttribute('data-collapsed')`);
      assert.equal(await p.evalJS(`document.querySelector('#vl .fdy-board__head[data-column="kerja"]').hasAttribute('data-collapsed')`), false, 'refused: kerja stays open');
      assert.equal(await p.evalJS(`document.querySelectorAll('#vl [data-column="kerja"][data-collapsed]').length`), 0);
      assert.equal(await p.evalJS(`document.querySelectorAll('#vl .fdy-board__cell[data-column="kerja"]').length`), 3, 'its cells are rendered');
      assert.equal(await p.evalJS('JSON.stringify(window.kanban.collapsed())'), '["antre"]');
    });
  });
}

kanbanLanesSuite('Vue', 'vue-kanban-lanes.html');
kanbanLanesSuite('React', 'react-kanban-lanes.html');
