/* Browser regression spec, board lanes and collapsible columns (spec docs/superpowers/specs/2026-12-01-board-lanes-collapse-design.md).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 * Keys and drags are real CDP input, as in board.mjs. */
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

const START = 'antre/-:u kerja/-: selesai/-: antre/budi:ab kerja/budi:d selesai/budi: antre/sari:c kerja/sari:e selesai/sari:';
const LANES = fixture('vanilla-board-lanes.html');

const ready = async (p) => {
  await p.setViewport(1280, 800);
  await p.waitFor('document.readyState === "complete" && window.FreedaySortable && document.querySelector("#sSelesai[data-fdy-sortable-ready]")');
};
const grid = (p) => p.evalJS('window.grid()');
/* Focus a handle and lift it with Enter. */
const lift = async (p, id) => {
  await p.evalJS(`document.getElementById(${JSON.stringify(id)}).focus()`);
  await p.pressEnter();
};
/* Every element carrying an is-drop-* class, as "id-or-key:class" strings. */
const marks = (p) => json(p, `Array.from(document.querySelectorAll('[class*="is-drop-"]')).map(e => (e.id || e.dataset.key) + ':' + Array.from(e.classList).filter(c => c.startsWith('is-drop-')).join(','))`);
/* A collapsed cell: the attribute alone; the kit's CSS hides its cards. */
const collapse = (p, id) => p.evalJS(`document.getElementById(${JSON.stringify(id)}).setAttribute('data-collapsed', '')`);

test('lanes: keyboard ←/→ stay in the card\'s lane', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    assert.equal(await grid(p), START, 'fixture premise');
    await lift(p, 'hA');
    await p.pressKey('ArrowRight');
    await p.pressKey('ArrowRight');
    await p.pressKey('ArrowRight');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('selesai/budi:a')`);
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:b kerja/budi:d selesai/budi:a antre/sari:c kerja/sari:e selesai/sari:', 'a stopped at the last column of budi instead of wrapping into sari, nothing else moved');
    /* Positive pair: the same key from sari's card lands in sari's next column. */
    await lift(p, 'hC');
    await p.pressKey('ArrowRight');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('kerja/sari:') && !window.grid().includes('antre/sari:c')`);
    const g = await grid(p);
    assert.match(g, /kerja\/sari:(ce|ec)/, 'c is in kerja/sari');
    assert.match(g, /antre\/sari: /, 'sari antre is now empty');
  });
});

test('lanes: ↓ past the bottom crosses to the same column in the next lane, at its start; ↑ past the top to its end', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await lift(p, 'hB');
    await p.pressKey('ArrowDown');
    assert.deepEqual(await marks(p), ['c:is-drop-before'], 'at its start: before c');
    assert.match(await p.evalJS('window.live()'), /Antre, Sari/, 'the announcement names the destination list');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('antre/sari:bc')`);
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:a kerja/budi:d selesai/budi: antre/sari:bc kerja/sari:e selesai/sari:');
    await lift(p, 'hC');
    await p.pressKey('ArrowUp');
    await p.pressKey('ArrowUp');
    assert.deepEqual(await marks(p), ['a:is-drop-after'], 'at the end of the lane above: after a');
    assert.match(await p.evalJS('window.live()'), /Antre, Budi/, 'the announcement names the destination list');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('antre/budi:ac')`);
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:ac kerja/budi:d selesai/budi: antre/sari:b kerja/sari:e selesai/sari:');
  });
});

test('lanes: a lane hidden from layout is skipped by ↑/↓', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('laneS').style.display = 'none'`);
    await lift(p, 'hA');
    await p.pressKey('ArrowUp');
    assert.deepEqual(await marks(p), ['u:is-drop-after'], 'positive: ↑ crosses to the unassigned row');
    await p.pressKey('ArrowDown');
    await p.pressKey('ArrowDown');
    assert.deepEqual(await marks(p), ['b:is-drop-after'], 'positive: back in budi, at its end');
    await p.pressKey('ArrowDown');
    assert.equal(await p.evalJS(`document.querySelectorAll('#sAntre [class*="is-drop-"], #sAntre[class*="is-drop-"]').length`), 0, 'nothing in the hidden lane is marked');
    assert.deepEqual(await marks(p), ['b:is-drop-after'], 'and the lift stayed where it was');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('antre/budi:ba')`);
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:ba kerja/budi:d selesai/budi: antre/sari:c kerja/sari:e selesai/sari:');
  });
});

test('collapsed list: pointer drop lands at its end, marked is-drop-into on the list', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await collapse(p, 'bKerja');
    const from = await p.centerXY('#oA');
    const to = await p.centerXY('#bKerja');
    let seen = null;
    await p.dragFromTo(from.x, from.y, to.x, to.y, async () => { seen = await marks(p); });
    assert.deepEqual(seen, ['bKerja:is-drop-into'], 'the list carries the mark, not its hidden card');
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:b kerja/budi:da selesai/budi: antre/sari:c kerja/sari:e selesai/sari:');
  });
});

test('collapsed list: a keyboard lift entering it goes to its end and ↑/↓ inside cross lanes', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await collapse(p, 'bKerja');
    await lift(p, 'hA');
    await p.pressKey('ArrowRight');
    assert.deepEqual(await marks(p), ['bKerja:is-drop-into']);
    await p.pressKey('ArrowDown');
    assert.deepEqual(await marks(p), ['e:is-drop-before'], 'crossed to kerja/sari, at its start');
    await p.pressKey('ArrowUp');
    assert.deepEqual(await marks(p), ['bKerja:is-drop-into'], 'back on the closed list');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('kerja/budi:da')`);
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:b kerja/budi:da selesai/budi: antre/sari:c kerja/sari:e selesai/sari:');
  });
});

const lastOf = (p, type) => json(p, `window.events.filter(e => e.type === ${JSON.stringify(type)}).map(e => e.detail).slice(-1)[0]`);
const pillText = (p) => p.evalJS(`(document.querySelector('body > .fdy-sortable__refusal:not([hidden])') || {}).textContent || ''`);
const menuTexts = (p) => json(p, `Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).map(i => i.textContent)`);
const openMenu = async (p, id) => {
  await p.clickCenter('#' + id);
  await p.waitFor(`!!document.querySelector('.fdy-board__move-menu:not([hidden])')`);
};

test('lanes: fdy-board-move carries lanes; the unassigned lane is null', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    const from = await p.centerXY('#oU');
    const to = await p.centerXY('#bKerja');
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    await p.waitFor(`window.grid().includes('kerja/budi:du')`);
    assert.deepEqual(await lastOf(p, 'fdy-board-move'), {
      key: 'u', from: { column: 'antre', lane: null, index: 0 }, to: { column: 'kerja', lane: 'budi', index: 1 },
      order: ['d', 'u'], fromOrder: [],
    });
    await p.clickCenter('#oA');
    assert.deepEqual(await lastOf(p, 'fdy-board-open'), { key: 'a', column: 'antre', lane: 'budi' });
    await p.clickCenter('[data-column="selesai"][data-lane="budi"].fdy-board__add .fdy-board__add-open');
    await p.insertText('X');
    await p.pressEnter();
    assert.deepEqual(await lastOf(p, 'fdy-board-add'), { column: 'selesai', lane: 'budi', title: 'X' });
  });
});

test('lanes: kit text, the unassigned title, cell labels, lane counts; an app label stays', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    const text = (sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).textContent`);
    const label = (id) => p.evalJS(`document.getElementById(${JSON.stringify(id)}).getAttribute('data-label')`);
    assert.equal(await text('#laneU .fdy-board__title'), 'Unassigned');
    assert.equal(await label('uAntre'), 'Antre, Unassigned');
    assert.equal(await label('bAntre'), 'Antre, Budi');
    assert.equal(await text('#laneB .fdy-board__lane-count'), '3');
    assert.equal(await text('#laneU .fdy-board__lane-count'), '1');
    assert.equal(await p.evalJS('window.counts()'), 'antre=4 kerja=2 / 3 selesai=0');
    await p.evalJS(`document.getElementById('board').setAttribute('data-fdy-text-unassigned', 'Belum ditugaskan')`);
    await p.waitFor(`document.querySelector('#laneU .fdy-board__title').textContent === 'Belum ditugaskan'`);
    await p.waitFor(`document.getElementById('uAntre').getAttribute('data-label') === 'Antre, Belum ditugaskan'`);
    await p.evalJS(`document.getElementById('sAntre').setAttribute('data-label', 'Custom'); document.getElementById('laneS').setAttribute('data-label', 'Sari B')`);
    await p.waitFor(`document.getElementById('sKerja').getAttribute('data-label') === 'Kerja, Sari B'`);
    assert.equal(await label('sAntre'), 'Custom', 'an app label stays');
    assert.equal(await label('sKerja'), 'Kerja, Sari B');
  });
});

test('lanes: the lower-case cell label text attribute re-labels the cells at once', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    assert.equal(await p.evalJS(`document.getElementById('bAntre').getAttribute('data-label')`), 'Antre, Budi', 'positive pair: the default');
    await p.evalJS(`document.getElementById('board').setAttribute('data-fdy-text-celllabel', '{lane} / {column}')`);
    await p.waitFor(`document.getElementById('bAntre').getAttribute('data-label') === 'Budi / Antre'`);
  });
});

test('lane lock: a lane change is refused by pointer, keyboard, move() and the menu; a column change in the same lane is not', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('board').setAttribute('data-lane-locked', '')`);
    const from = await p.centerXY('#oA');
    const to = await p.centerXY('#sAntre');
    let pill = '';
    await p.dragFromTo(from.x, from.y, to.x, to.y, async () => { pill = await pillText(p); });
    assert.equal(pill, 'Alpha cannot change lane.');
    assert.equal(await grid(p), START, 'pointer: unchanged');
    await lift(p, 'hB');
    await p.pressKey('ArrowDown');
    assert.deepEqual(await marks(p), ['sAntre:is-drop-refused']);
    assert.equal(await pillText(p), 'Bravo cannot change lane.');
    await p.pressEnter();
    assert.equal(await grid(p), START, 'keyboard: unchanged');
    await p.pressKey('Escape');
    await p.evalJS(`window.FreedaySortable.move(document.querySelector('[data-key="a"]'), document.getElementById('sAntre'), 0)`);
    assert.equal(await grid(p), START, 'move(): unchanged');
    await openMenu(p, 'uA');
    assert.equal(await p.evalJS(`document.querySelectorAll('.fdy-board__move-menu [role="group"]').length`), 0, 'no lane group when locked');
    await p.pressKey('Escape');
    /* Positive pair: a column change inside the lane still works, and the menu has its lane group unlocked. */
    await lift(p, 'hA');
    await p.pressKey('ArrowRight');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('kerja/budi:ad')`);
    await p.evalJS(`document.getElementById('board').removeAttribute('data-lane-locked')`);
    await openMenu(p, 'uU');
    assert.equal(await p.evalJS(`document.querySelectorAll('.fdy-board__move-menu [role="group"]').length`), 1, 'positive: the group is there unlocked');
  });
});

test('menu: lanes under a group, current marked, the move keeps the column', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await openMenu(p, 'uA');
    assert.deepEqual(await menuTexts(p), ['Antre (current)', 'Kerja', 'Selesai', 'Unassigned', 'Budi (current)', 'Sari']);
    assert.equal(await p.evalJS(`document.querySelector('.fdy-board__move-menu [role="group"]').getAttribute('aria-label')`), 'Move to lane');
    await p.evalJS(`Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.textContent === 'Sari').click()`);
    await p.waitFor(`window.grid().includes('antre/sari:')`);
    assert.match(await grid(p), /antre\/sari:(ca|ac)/);
    assert.match(await grid(p), /antre\/budi:b /, 'a left budi, the column is unchanged');
    /* Strict WIP still shows in another lane's menu. */
    await p.evalJS(`window.FreedaySortable.move(document.querySelector('[data-key="u"]'), document.getElementById('bKerja'), 1)`);
    await p.waitFor(`window.counts().includes('kerja=3 / 3')`);
    await openMenu(p, 'uB');
    const full = await json(p, `(() => { const i = Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(x => x.textContent === 'Kerja'); return { disabled: i.getAttribute('aria-disabled'), why: document.getElementById(i.getAttribute('aria-describedby')).textContent }; })()`);
    assert.deepEqual(full, { disabled: 'true', why: 'Kerja is full (3 of 3).' });
  });
});

test('rule order: transitions before the lane lock', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.evalJS(`(() => { const b = document.getElementById('board'); b.setAttribute('data-transitions', '{"antre":["selesai"]}'); b.setAttribute('data-lane-locked', ''); })()`);
    const refusal = (to) => p.evalJS(`window.FreedaySortable.refusal(document.querySelector('[data-key="a"]'), document.getElementById(${JSON.stringify(to)}))`);
    assert.equal(await refusal('sKerja'), 'Alpha cannot go from Antre to Kerja.');
    assert.equal(await refusal('sAntre'), 'Alpha cannot change lane.');
    assert.equal(await refusal('bKerja'), 'Alpha cannot go from Antre to Kerja.');
    assert.equal(await refusal('bSelesai'), null, 'positive: an allowed move in the lane');
  });
});

test('phone: one lane at a time behind a picker; the menu still crosses lanes', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await p.setViewport(390, 800);
    await p.waitFor('document.readyState === "complete" && window.FreedaySortable && document.querySelector("#sSelesai[data-fdy-sortable-ready]")');
    const opts = () => json(p, `Array.from(document.querySelectorAll('#picker select option')).map(o => o.textContent)`);
    assert.deepEqual(await opts(), ['Unassigned', 'Budi', 'Sari']);
    assert.equal(await p.evalJS(`document.querySelector('#picker select').selectedOptions[0].textContent`), 'Unassigned');
    assert.equal(await p.evalJS(`document.querySelector('#picker label').textContent`), 'Lane');
    const shown = () => json(p, `['laneU', 'laneB', 'laneS'].filter(id => document.getElementById(id) && document.getElementById(id).getClientRects().length > 0)`);
    assert.deepEqual(await shown(), ['laneU']);
    await p.evalJS(`(() => { const s = document.querySelector('#picker select'); s.value = 'sari'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await p.waitFor(`document.getElementById('laneS').getClientRects().length > 0`);
    assert.deepEqual(await shown(), ['laneS']);
    assert.equal(await p.evalJS(`document.getElementById('laneU').hasAttribute('data-lane-hidden')`), true);
    await openMenu(p, 'uC');
    await p.evalJS(`Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.textContent === 'Budi').click()`);
    await p.waitFor(`window.grid().includes('antre/budi:abc')`);
    assert.equal(await p.evalJS(`document.querySelector('#picker select').value`), 'sari', 'the picker stays on sari');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#picker select')`), true, 'focus moved to the picker');
    assert.match(await p.evalJS('window.live()'), /Antre, Budi/, 'the target cell label was announced');
    await p.evalJS(`document.getElementById('laneS').remove()`);
    await p.waitFor(`document.querySelector('#picker select').value === ''`);
    assert.deepEqual(await opts(), ['Unassigned', 'Budi']);
    assert.deepEqual(await shown(), ['laneU'], 'falls back to the first lane');
    await p.setViewport(1280, 800);
    assert.equal(await p.evalJS(`document.getElementById('picker').getClientRects().length`), 0, 'no picker on a wide screen');
    assert.deepEqual(await shown(), ['laneU', 'laneB'], 'all lanes render');
  });
});

test('layout: heads and cells line up', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    assert.equal(await p.evalJS(`document.getElementById('board').style.getPropertyValue('--fdy-board-cols').trim()`), 'var(--fdy-board-col) var(--fdy-board-col) var(--fdy-board-col)');
    const off = await json(p, `Array.from(document.querySelectorAll('.fdy-board__head')).map(h => {
      const left = h.getBoundingClientRect().left;
      return Array.from(document.querySelectorAll('.fdy-board__cell[data-column="' + h.dataset.column + '"]')).map(c => Math.abs(c.closest('.fdy-board__slot').getBoundingClientRect().left - left));
    }).flat()`);
    assert.equal(off.length, 9);
    assert.ok(off.every((d) => d <= 1), 'offsets: ' + off);
  });
});

test('lanes: a named lane without data-label is named by its key, never "Unassigned"', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('laneB').removeAttribute('data-label')`);
    await p.waitFor(`document.getElementById('bAntre').getAttribute('data-label') === 'Antre, budi'`);
    await openMenu(p, 'uU');
    assert.deepEqual(await menuTexts(p), ['Antre (current)', 'Kerja', 'Selesai', 'Unassigned (current)', 'budi', 'Sari']);
    assert.deepEqual(await json(p, `Array.from(document.querySelectorAll('#picker select option')).map(o => o.textContent)`), ['Unassigned', 'budi', 'Sari']);
  });
});

const KERJA_HEAD = '#board .fdy-board__head[data-column="kerja"]';
const KERJA_BTN = KERJA_HEAD + ' .fdy-board__collapse-btn';
/* Whether the kerja header, its three cells, and every kerja slot and add region carry data-collapsed. */
const kerjaMarks = (p) => json(p, `(() => {
  const all = Array.from(document.querySelectorAll('#board [data-column="kerja"]'));
  return { head: document.querySelector(${JSON.stringify(KERJA_HEAD)}).hasAttribute('data-collapsed'), count: all.length, collapsed: all.filter((e) => e.hasAttribute('data-collapsed')).length };
})()`);
const collapseEvents = (p) => json(p, `window.events.filter(e => e.type === 'fdy-board-collapse').map(e => e.detail)`);

test('collapse: the button asks, and a raw board toggles when nobody cancels', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    assert.equal(await p.evalJS(`document.querySelector(${JSON.stringify(KERJA_BTN)}).getAttribute('aria-expanded')`), 'true');
    assert.equal(await p.axName(KERJA_BTN), 'Collapse Kerja');
    assert.deepEqual(await kerjaMarks(p), { head: false, count: 10, collapsed: 0 }, 'premise: head, 3 cells, 3 slots, 3 add regions, none collapsed');
    assert.ok(await p.evalJS(`document.querySelector('#bKerja > li').getClientRects().length > 0`), 'positive: the card is rendered while open');
    await p.clickCenter(KERJA_BTN);
    await p.waitFor(`document.querySelector(${JSON.stringify(KERJA_HEAD)}).hasAttribute('data-collapsed')`);
    assert.deepEqual(await collapseEvents(p), [{ column: 'kerja', collapsed: true }]);
    assert.deepEqual(await kerjaMarks(p), { head: true, count: 10, collapsed: 10 });
    assert.equal(await p.evalJS(`document.querySelectorAll('#board [data-collapsed]').length`), 10, 'no other column');
    assert.equal(await p.evalJS(`document.querySelector(${JSON.stringify(KERJA_BTN)}).getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.axName(KERJA_BTN), 'Expand Kerja');
    assert.equal(await p.evalJS(`document.querySelector('#bKerja > li').getClientRects().length`), 0, 'cards are not rendered');
    assert.ok(await p.evalJS(`document.getElementById('bKerja').getClientRects().length > 0`), 'the cell itself is: it stays a drop target');
    assert.equal(await p.evalJS(`document.getElementById('board').style.getPropertyValue('--fdy-board-cols').trim()`), 'var(--fdy-board-col) var(--fdy-board-col-collapsed) var(--fdy-board-col)');
    await p.clickCenter(KERJA_BTN);
    await p.waitFor(`!document.querySelector(${JSON.stringify(KERJA_HEAD)}).hasAttribute('data-collapsed')`);
    assert.equal(await p.evalJS(`document.querySelectorAll('#board [data-collapsed]').length`), 0, 'everything reversed');
    assert.equal(await p.evalJS(`document.querySelector(${JSON.stringify(KERJA_BTN)}).getAttribute('aria-expanded')`), 'true');
    assert.ok(await p.evalJS(`document.querySelector('#bKerja > li').getClientRects().length > 0`));
    assert.equal(await p.evalJS(`document.getElementById('board').style.getPropertyValue('--fdy-board-cols').trim()`), 'var(--fdy-board-col) var(--fdy-board-col) var(--fdy-board-col)');
    assert.deepEqual(await collapseEvents(p), [{ column: 'kerja', collapsed: true }, { column: 'kerja', collapsed: false }]);
  });
});

test('collapse: a cancelled event changes nothing; the app sets the attribute and the kit follows', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    await p.evalJS(`document.addEventListener('fdy-board-collapse', (e) => e.preventDefault())`);
    await p.clickCenter(KERJA_BTN);
    await p.waitFor(`window.events.some(e => e.type === 'fdy-board-collapse')`);
    assert.equal(await p.evalJS(`document.querySelectorAll('#board [data-collapsed]').length`), 0, 'nothing collapsed');
    await p.evalJS(`document.querySelector(${JSON.stringify(KERJA_HEAD)}).setAttribute('data-collapsed', '')`);
    await p.waitFor(`document.getElementById('bKerja').hasAttribute('data-collapsed')`);
    assert.deepEqual(await kerjaMarks(p), { head: true, count: 10, collapsed: 10 }, 'the cells mirror the header');
    assert.equal(await p.axName(KERJA_BTN), 'Expand Kerja');
  });
});

test('collapse: focus inside the column moves to its expand button; a lift there is cancelled', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    const before = await grid(p);
    await lift(p, 'hD');
    await p.evalJS(`document.querySelector(${JSON.stringify(KERJA_HEAD)}).setAttribute('data-collapsed', '')`);
    await p.waitFor(`document.activeElement === document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    await p.waitFor(`/cancelled/i.test(window.live())`);
    assert.match(await p.evalJS('window.live()'), /Move cancelled\. Delta is back in Kerja, Budi, position 1\.$/);
    assert.equal(await grid(p), before, 'nothing moved');
  });
});

test('collapse: a collapsed strip still takes cards, by pointer (end, is-drop-into) and by the menu', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    await p.clickCenter(KERJA_BTN);
    await p.waitFor(`document.getElementById('bKerja').hasAttribute('data-collapsed')`);
    const from = await p.centerXY('#oA');
    const to = await p.centerXY('#bKerja');
    let seen = null;
    await p.dragFromTo(from.x, from.y, to.x, to.y, async () => { seen = await marks(p); });
    assert.deepEqual(seen, ['bKerja:is-drop-into'], 'the strip carries the mark');
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:b kerja/budi:da selesai/budi: antre/sari:c kerja/sari:e selesai/sari:');
    /* Kerja now holds 3 of its strict limit 3; lift the limit so the menu is about collapse, not WIP. */
    await p.evalJS(`document.querySelector(${JSON.stringify(KERJA_HEAD)}).removeAttribute('data-limit-strict')`);
    await openMenu(p, 'uB');
    const item = `Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.textContent === 'Kerja')`;
    assert.equal(await p.evalJS(`${item}.getAttribute('aria-disabled')`), null, 'the Kerja item is enabled');
    await p.evalJS(`${item}.click()`);
    await p.waitFor(`window.grid().includes('kerja/budi:dab')`);
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi: kerja/budi:dab selesai/budi: antre/sari:c kerja/sari:e selesai/sari:', 'b landed at the end');
  });
});

test('collapse: a keyboard drop into a collapsed column leaves focus on its expand button, and the move is announced', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    await p.clickCenter(KERJA_BTN);
    await p.waitFor(`document.getElementById('bKerja').hasAttribute('data-collapsed')`);
    await lift(p, 'hA');
    await p.pressKey('ArrowRight');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('kerja/budi:da')`);
    await p.waitFor(`document.activeElement === document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    assert.match(await p.evalJS('window.live()'), /Alpha moved to Kerja, Budi/, 'the move is still announced');
  });
});

test('collapse: a menu move into a collapsed column leaves focus on its expand button', { skip }, async () => {
  await withPage(LANES, async (p) => {
    await ready(p);
    await p.waitFor(`!!document.querySelector(${JSON.stringify(KERJA_BTN)})`);
    await p.clickCenter(KERJA_BTN);
    await p.waitFor(`document.getElementById('bKerja').hasAttribute('data-collapsed')`);
    await openMenu(p, 'uB');
    await p.evalJS(`Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.textContent === 'Kerja').click()`);
    await p.waitFor(`window.grid().includes('kerja/budi:db')`);
    await p.waitFor(`document.activeElement === document.querySelector(${JSON.stringify(KERJA_BTN)})`);
  });
});
