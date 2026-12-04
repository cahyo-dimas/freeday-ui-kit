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
/* A collapsed cell: Task 4 owns the real CSS, so the test hides its cards itself. */
const collapse = (p, id) => p.evalJS(`(() => { document.getElementById(${JSON.stringify(id)}).setAttribute('data-collapsed', ''); const s = document.createElement('style'); s.textContent = '#${id} > li { display: none }'; document.head.appendChild(s); })()`);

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
    assert.match(await p.evalJS('window.live()'), /antre\/sari/, 'the announcement names the destination list');
    await p.pressEnter();
    await p.waitFor(`window.grid().includes('antre/sari:bc')`);
    assert.equal(await grid(p), 'antre/-:u kerja/-: selesai/-: antre/budi:a kerja/budi:d selesai/budi: antre/sari:bc kerja/sari:e selesai/sari:');
    await lift(p, 'hC');
    await p.pressKey('ArrowUp');
    await p.pressKey('ArrowUp');
    assert.deepEqual(await marks(p), ['a:is-drop-after'], 'at the end of the lane above: after a');
    assert.match(await p.evalJS('window.live()'), /antre\/budi/, 'the announcement names the destination list');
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
