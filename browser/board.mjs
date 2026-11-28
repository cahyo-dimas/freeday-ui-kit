/* Browser regression spec, the kanban board (spec docs/superpowers/specs/2026-11-27-kanban-board-design.md).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 * Mouse drags and touches are real CDP input: a whole-card drag lives or dies on the engine's own
 * click, focus and touch-action behaviour, which synthetic events skip. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
before(async () => {
  if (skip === false) await buildEntries();
});

/* A point inside `sel` at fractions of its box. */
const at = async (p, sel, fx, fy) => json(p, `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
  return { x: Math.round(r.x + r.width * ${fx}), y: Math.round(r.y + r.height * ${fy}) }; })()`);
const board = async (p) => {
  await p.setViewport(1280, 800);
  await p.waitFor('document.readyState === "complete" && window.FreedaySortable && document.querySelector("#antre[data-fdy-sortable-ready]")');
};
const START = 'antre:abc dikerjakan:d qc:q selesai:';
const ofType = (p, type) => json(p, `window.events.filter(e => e.type === ${JSON.stringify(type)}).map(e => e.detail)`);

test('whole card: a mouse drag from the card surface moves it; a press without travel moves nothing', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await at(p, '#selesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:d qc:q selesai:a', 'dragged by its body, not its grip');
    await p.evalJS(`window.hit = null; document.getElementById('board').addEventListener('click', e => { const li = e.target.closest('li'); window.hit = li ? li.dataset.key : null; })`);
    await p.clickCenter('#mB');
    assert.equal(await p.evalJS('window.hit'), 'b', 'the click reaches the app');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:d qc:q selesai:a', 'and it is not a move');
  });
});

test('whole card: a drag can start on the title button, and the click that ends it is swallowed', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.evalJS(`window.clicks = 0; document.getElementById('board').addEventListener('click', e => { if (e.target.closest('li[data-key="a"]')) window.clicks++; })`);
    const from = await p.centerXY('#oA');
    const to = await json(p, `(() => { const r = document.getElementById('board').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.bottom + 40) }; })()`);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal(await p.evalJS('window.lanes()'), START, 'released outside every list: nothing commits');
    assert.equal(await p.evalJS('window.clicks'), 0, 'the click that ends a drag never reaches the app');
    await p.clickCenter('#oB');
    assert.equal(await p.evalJS('document.querySelectorAll(".is-dragging").length'), 0);
  });
});

test('whole card: a press that leaves the list unreleased never becomes a drag later', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const from = await at(p, '#antre > li[data-key="a"]', 0.5, 0.05);
    const cellTop = await p.evalJS('Math.round(document.getElementById("antre").getBoundingClientRect().top)');
    await p.evalJS(`window.firstMove = null; document.addEventListener('pointermove', e => { if (window.firstMove === null && e.buttons === 1) window.firstMove = e.target.closest('#antre') === null ? 'outside' : 'inside'; }, true)`);
    await p.dragFromTo(from.x, from.y, from.x, cellTop - 120);
    assert.equal(await p.evalJS('window.firstMove'), 'outside', 'premise: the first move after the press already left the list, so no drag began and the release was never heard');
    await p.hoverCenter('#mC');
    assert.equal(await p.evalJS('document.querySelectorAll(".is-dragging").length'), 0, 'a hover with no button held starts nothing');
    assert.equal(await p.evalJS('document.getElementById("antre").classList.contains("is-sorting")'), false);
    await p.clickCenter('#mC');
    assert.equal(await p.evalJS('window.lanes()'), START);
  });
});

test('whole card: an image inside a card does not start the browser image drag', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const from = await p.centerXY('#iA');
    const to = await at(p, '#selesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:d qc:q selesai:a');
  });
});

test('whole card: a press on a checkbox, a link, or the menu button does not start a drag', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const to = await at(p, '#selesai', 0.5, 0.5);
    for (const sel of ['#xB', '#lC', '#uA']) {
      const from = await p.centerXY(sel);
      await p.dragFromTo(from.x, from.y, to.x, to.y);
    }
    assert.equal(await p.evalJS('window.lanes()'), START);
  });
});

test('refusal() answers for a refusing attribute, a check listener, and an unreachable list, moving nothing', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const r = await json(p, `(() => {
      const a = document.querySelector('#antre > li[data-key="a"]');
      document.getElementById('qc').setAttribute('data-fdy-sort-refuse', 'QC is closed.');
      const h = (e) => { if (e.detail.toList === 'selesai') e.detail.refuse('Not yet.'); };
      document.addEventListener('fdy-sort-check', h);
      const solo = document.createElement('ul'); solo.setAttribute('data-fdy-sortable', ''); document.body.appendChild(solo); FreedaySortable.initAll(solo);
      const out = [FreedaySortable.refusal(a, document.getElementById('dikerjakan')), FreedaySortable.refusal(a, document.getElementById('qc')),
        FreedaySortable.refusal(a, document.getElementById('selesai')), FreedaySortable.refusal(a, solo), FreedaySortable.refusal(a, document.getElementById('antre'))];
      document.removeEventListener('fdy-sort-check', h);
      return out;
    })()`);
    assert.deepEqual([r[0], r[1], r[2], r[4]], [null, 'QC is closed.', 'Not yet.', null]);
    assert.match(r[3], /does not take Alpha\.$/, 'an unreachable list answers with the kit’s refused string');
    assert.equal(await p.evalJS('window.lanes()'), START, 'asking moved nothing');
    const bad = await p.evalJS(`(() => { try { FreedaySortable.refusal(document.body, document.getElementById('qc')); return 'no error'; } catch (e) { return e.name; } })()`);
    assert.equal(bad, 'TypeError');
  });
});

test('touch: press-and-hold then drag moves a card; a quick swipe moves nothing', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await p.setViewport(390, 800);
    await p.waitFor('document.readyState === "complete" && document.querySelector("#antre[data-fdy-sortable-ready]")');
    /* board.css does not exist yet: make the board a phone-width sideways scroller by hand. */
    await p.evalJS(`(() => { const b = document.getElementById('board'); b.style.cssText = 'display:flex;overflow-x:auto;width:390px';
      b.querySelectorAll(':scope > .fdy-board__col').forEach(c => { c.style.flex = '0 0 300px'; }); })()`);
    const from = await at(p, '#mA', 0.5, 0.5);
    const swipeTo = { x: from.x - 200, y: from.y + 4 };
    const before = await p.evalJS(`document.getElementById('board').scrollLeft`);
    await p.touchDrag(from.x, from.y, swipeTo.x, swipeTo.y, 0);
    assert.equal(await p.evalJS('window.lanes()'), START, 'a swipe is a scroll, never a drag');
    const after = await p.evalJS(`document.getElementById('board').scrollLeft`);
    assert.ok(after > before, `the board scrolled under the swipe (scrollLeft ${before} -> ${after})`);

    await p.evalJS(`document.getElementById('board').scrollLeft = 0`);
    const a = await at(p, '#mA', 0.5, 0.5);
    const below = await at(p, '#antre > li[data-key="c"]', 0.5, 0.85);
    await p.touchDrag(a.x, a.y, below.x, below.y, 400);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bca dikerjakan:d qc:q selesai:', 'held, then dragged: the card moved');
  });
});
