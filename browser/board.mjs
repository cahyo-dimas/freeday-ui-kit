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

test('sortable strings: a grip inside a board reads data-fdy-text-* from the board root; a list outside any board is unchanged', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const mk = (id, boardAttrs) => `(() => { const host = document.createElement('div'); host.id = '${id}'; ${boardAttrs ? "host.className = 'fdy-board'; host.setAttribute('data-fdy-board', '" + id + "'); host.setAttribute('data-fdy-text-handle-group', 'Pindahkan {label}.');" : ''}
      host.innerHTML = '<ul data-fdy-sortable="${id}" data-key="${id}"><li data-key="s" data-label="Solo"><button class="fdy-sortable__handle" type="button">x</button></li></ul>';
      document.body.appendChild(host); FreedaySortable.initAll(host.firstChild); })()`;
    await p.evalJS(mk('inboard', true));
    await p.evalJS(mk('outside', false));
    await p.waitFor(`document.querySelector('#inboard .fdy-sortable__handle').getAttribute('aria-label') && document.querySelector('#outside .fdy-sortable__handle').getAttribute('aria-label')`);
    assert.equal(await p.axName('#inboard .fdy-sortable__handle'), 'Pindahkan Solo.');
    assert.match(await p.axName('#outside .fdy-sortable__handle'), /^Move Solo\. /, 'outside a board the kit string stays');
    assert.match(await p.axName('#antre > li[data-key="a"] .fdy-sortable__handle'), /^Move Alpha\. /, 'the fixture board without the attribute is unchanged');
  });
});

/* A consumer app's plain ungrouped lists carry grips the app may name itself: the kit rewrites only a name it
   wrote, never one the app wrote or rewrote. */
test('sortable grip names: a kit-written name follows a rename (data-label or text); an app-written one is never touched', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.evalJS(`(() => { const host = document.createElement('div'); host.id = 'plain';
      host.innerHTML = '<ul data-fdy-sortable>'
        + '<li id="r1" data-label="One"><button class="fdy-sortable__handle" type="button"></button></li>'
        + '<li id="r2" data-label="Two"><button class="fdy-sortable__handle" type="button" aria-label="App grip"></button></li>'
        + '<li id="r3"><span>Three</span><button class="fdy-sortable__handle" type="button"></button></li>'
        + '<li id="r4" data-label="Four"><button class="fdy-sortable__handle" type="button"></button></li></ul>';
      document.body.appendChild(host); FreedaySortable.initAll(host); })()`);
    const name = (id) => p.evalJS(`document.querySelector('#${id} .fdy-sortable__handle').getAttribute('aria-label')`);
    await p.waitFor(`document.querySelector('#plain ul[data-fdy-sortable-ready]')`);
    assert.match(await name('r1'), /^Move One\. /);
    assert.equal(await name('r2'), 'App grip');
    assert.match(await name('r3'), /^Move Three\. /, 'no data-label: the item text names it');
    await p.evalJS(`document.querySelector('#r4 .fdy-sortable__handle').setAttribute('aria-label', 'App rewrote it')`);

    await p.evalJS(`for (const [id, v] of [['r1', 'Uno'], ['r2', 'Dos'], ['r4', 'Cuatro']]) document.getElementById(id).setAttribute('data-label', v)`);
    await p.waitFor(`/^Move Uno\\. /.test(document.querySelector('#r1 .fdy-sortable__handle').getAttribute('aria-label'))`);
    /* A text change alone, in its own turn: no attribute change rides along to trigger the sync. */
    await p.evalJS(`document.querySelector('#r3 span').firstChild.data = 'Tres'`);
    await p.waitFor(`/^Move Tres\\. /.test(document.querySelector('#r3 .fdy-sortable__handle').getAttribute('aria-label'))`);
    assert.equal(await name('r2'), 'App grip', 'an app-written name survives a data-label change');
    assert.equal(await name('r4'), 'App rewrote it', 'so does a kit name the app rewrote');

    /* A row the framework adds later still gets its name, and keeps following its label. */
    await p.evalJS(`(() => { const li = document.createElement('li'); li.id = 'r5'; li.setAttribute('data-label', 'Five'); li.innerHTML = '<button class="fdy-sortable__handle" type="button"></button>'; document.querySelector('#plain ul').appendChild(li); })()`);
    await p.waitFor(`/^Move Five\\. /.test(document.querySelector('#r5 .fdy-sortable__handle').getAttribute('aria-label') || '')`);
    await p.evalJS(`document.getElementById('r5').setAttribute('data-label', 'Cinco')`);
    await p.waitFor(`/^Move Cinco\\. /.test(document.querySelector('#r5 .fdy-sortable__handle').getAttribute('aria-label'))`);
  });
});

/* A phone-width board: board.css makes it a sideways scroller on its own. */
const phoneBoard = async (p) => {
  await p.setViewport(390, 800);
  await p.waitFor('document.readyState === "complete" && document.querySelector("#antre[data-fdy-sortable-ready]")');
  await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
};
const finger = (p, type, points) => p.cmd('Input.dispatchTouchEvent', { type, touchPoints: points });
const dragging = (p) => p.evalJS(`document.querySelectorAll('.is-dragging').length`);

test('touch: a quick swipe scrolls the board and lifts nothing', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    await p.evalJS(`window.lifted = 0; new MutationObserver(() => { if (document.querySelector('.is-dragging')) window.lifted++; })
      .observe(document.getElementById('board'), { subtree: true, attributes: true, attributeFilter: ['class'] })`);
    const from = await at(p, '#mA', 0.5, 0.5);
    const swipeTo = { x: from.x - 200, y: from.y + 4 };
    const before = await p.evalJS(`document.getElementById('board').scrollLeft`);
    await p.touchDrag(from.x, from.y, swipeTo.x, swipeTo.y, 0);
    assert.equal(await p.evalJS('window.lanes()'), START, 'a swipe is a scroll, never a drag');
    assert.equal(await p.evalJS('window.lifted'), 0, 'no card was ever lifted by the swipe');
    const after = await p.evalJS(`document.getElementById('board').scrollLeft`);
    assert.ok(after > before, `the board scrolled under the swipe (scrollLeft ${before} -> ${after})`);
  });
});

test('touch: press-and-hold then drag moves a card', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    await p.evalJS(`window.vib = []; navigator.vibrate = (n) => { window.vib.push(n); return true; };
      window.ctx = null; document.addEventListener('contextmenu', (e) => { setTimeout(() => { window.ctx = e.defaultPrevented; }, 0); });`);
    const a = await at(p, '#mA', 0.5, 0.5);
    const below = await at(p, '#antre > li[data-key="c"]', 0.5, 0.85);
    await finger(p, 'touchStart', [{ x: a.x, y: a.y }]);
    await sleep(400);
    assert.deepEqual(await p.evalJS('window.vib'), [10], 'one haptic tick on lift');
    await p.evalJS(`document.querySelector('#mA').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`);
    assert.equal(await p.evalJS('window.ctx'), true, 'the long-press menu is suppressed during the hold');
    await finger(p, 'touchEnd', []);
    await sleep(80);
    await p.touchDrag(a.x, a.y, below.x, below.y, 400);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bca dikerjakan:d qc:q selesai:', 'held, then dragged: the card moved');
  });
});

/* A point inside the board's right-hand auto-scroll band, at the height of `sel`. */
const rightBand = (p, sel) => json(p, `(() => { const b = document.getElementById('board').getBoundingClientRect(), r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
  return { x: Math.round(b.right - 20), y: Math.round(r.y + r.height / 2) }; })()`);
const reached = async (p) => ({ left: await p.evalJS(`document.getElementById('board').scrollLeft`), lanes: await p.evalJS('window.lanes()'),
  snap: await p.evalJS(`document.getElementById('board').style.scrollSnapType`) });
const landed = (lanes) => /(qc|selesai):[^ ]*a/.test(lanes);

test('autoscroll: a mouse drag held in the right band scrolls a snapping board to the far columns', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await rightBand(p, '#mA');
    await p.dragFromTo(from.x, from.y, to.x, to.y, async () => {
      await sleep(1200);
      assert.equal(await p.evalJS(`document.getElementById('board').style.scrollSnapType`), 'none', 'snapping is off while the drag scrolls');
    });
    const r = await reached(p);
    assert.ok(r.left > 304, `the board scrolled past one column (scrollLeft ${r.left})`);
    assert.ok(landed(r.lanes), `A reached a far column (${r.lanes})`);
    assert.equal(r.snap, '', 'the board’s inline snap type is restored at the drop');
  });
});

test('autoscroll: the same by touch, hold then slide into the right band', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await rightBand(p, '#mA');
    await finger(p, 'touchStart', [{ x: from.x, y: from.y }]);
    await sleep(400);
    for (let i = 1; i <= 10; i++) {
      await finger(p, 'touchMove', [{ x: Math.round(from.x + ((to.x - from.x) * i) / 10), y: from.y }]);
      await sleep(16);
    }
    await sleep(1200);
    await finger(p, 'touchEnd', []);
    await sleep(80);
    const r = await reached(p);
    assert.ok(r.left > 304, `the board scrolled past one column (scrollLeft ${r.left})`);
    assert.ok(landed(r.lanes), `A reached a far column (${r.lanes})`);
    assert.equal(r.snap, '');
  });
});

test('board: no fdy-board-move for a move the app already cancelled', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.evalJS(`document.getElementById('selesai').addEventListener('fdy-sort-change', e => e.preventDefault())`);
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await at(p, '#selesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal((await ofType(p, 'fdy-board-move')).length, 0);
    assert.equal(await p.evalJS('window.lanes()'), START);
  });
});

test('board: a keyboard lift meets the strict limit too', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const a = await at(p, '#mA', 0.5, 0.5);
    const dk = await at(p, '#dikerjakan', 0.5, 0.5);
    await p.dragFromTo(a.x, a.y, dk.x, dk.y);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:da qc:q selesai:');
    await p.evalJS(`document.getElementById('hC').focus()`);
    await p.pressEnter();
    await p.pressKey('ArrowRight');
    assert.match(await p.evalJS('window.live()'), /Dikerjakan is full \(2 of 2\)\./);
    await p.pressEnter();
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:da qc:q selesai:', 'the drop is refused');
    await p.pressKey('Escape');
  });
});

test('touch: a wobble under the slop keeps the hold armed', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    const a = await at(p, '#mA', 0.5, 0.5);
    const below = await at(p, '#antre > li[data-key="c"]', 0.5, 0.85);
    await finger(p, 'touchStart', [{ x: a.x, y: a.y }]);
    await sleep(50);
    await finger(p, 'touchMove', [{ x: a.x + 2, y: a.y }]);
    await sleep(350);
    assert.equal(await dragging(p), 1, 'a 2px wobble did not cancel the hold');
    for (let i = 1; i <= 8; i++) { await finger(p, 'touchMove', [{ x: a.x, y: Math.round(a.y + ((below.y - a.y) * i) / 8) }]); await sleep(16); }
    await finger(p, 'touchEnd', []);
    await sleep(80);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bca dikerjakan:d qc:q selesai:');
  });
});

test('touch: a second finger never strands a drag', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    const a = await at(p, '#mA', 0.5, 0.5);
    const b = await at(p, '#mB', 0.5, 0.5);
    await finger(p, 'touchStart', [{ x: a.x, y: a.y, id: 1 }]);
    await sleep(350);
    await finger(p, 'touchStart', [{ x: a.x, y: a.y, id: 1 }, { x: b.x, y: b.y, id: 2 }]);
    await sleep(350);
    assert.equal(await p.evalJS(`document.querySelectorAll('li[data-key="b"].is-dragging').length`), 0, 'only the first finger could lift');
    await finger(p, 'touchEnd', []);
    await sleep(120);
    assert.equal(await dragging(p), 0, 'nothing is left stuck dragging');
    assert.equal(await p.evalJS('window.lanes()'), START);
  });
});

test('touch: a held tap released in place never opens, and the next tap does', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    await p.evalJS(`window.hits = []; document.getElementById('board').addEventListener('click', e => { const li = e.target.closest('li'); if (li) window.hits.push(li.dataset.key); })`);
    const a = await at(p, '#mA', 0.5, 0.5);
    const b = await at(p, '#mB', 0.5, 0.5);
    await finger(p, 'touchStart', [{ x: a.x, y: a.y }]);
    await sleep(320);
    await finger(p, 'touchEnd', []);
    await sleep(150);
    assert.deepEqual(await json(p, 'window.hits'), [], 'the lifted card did not open');
    await finger(p, 'touchStart', [{ x: b.x, y: b.y }]);
    await sleep(40);
    await finger(p, 'touchEnd', []);
    await sleep(150);
    assert.deepEqual(await json(p, 'window.hits'), ['b'], 'the next real tap still reaches the app');
  });
});

test('touch: a swipe on a busy page stays a swipe', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    /* The app's own pointerdown work holds the main thread for 300ms, past the hold timer. */
    await p.evalJS(`document.getElementById('board').scrollLeft = 200;
      document.addEventListener('pointerdown', () => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 300); }, 0))`);
    await sleep(200);
    const pt = await p.centerXY('#oD');
    await finger(p, 'touchStart', [{ x: pt.x, y: pt.y }]);
    await sleep(30);
    for (let i = 1; i <= 8; i++) { await finger(p, 'touchMove', [{ x: pt.x - 14 * i, y: pt.y + 6 * i }]); await sleep(16); }
    await finger(p, 'touchEnd', []);
    await sleep(700);
    assert.equal(await p.evalJS('window.lanes()'), START, 'the swipe moved nothing');
    assert.equal(await dragging(p), 0, 'no card is left lifted');
    assert.ok((await p.evalJS(`document.getElementById('board').scrollLeft`)) > 200, 'the board scrolled under the swipe');
  });
});

test('touch: a click from the keyboard right after a touch drag still reaches the app', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    await p.evalJS(`window.hits = []; document.getElementById('board').addEventListener('click', e => { const li = e.target.closest('li'); if (li) window.hits.push(li.dataset.key); })`);
    const a = await at(p, '#mA', 0.5, 0.5);
    const below = await at(p, '#antre > li[data-key="c"]', 0.5, 0.85);
    await p.touchDrag(a.x, a.y, below.x, below.y, 400);
    await p.evalJS(`document.getElementById('oB').focus()`);
    await p.pressEnter();
    await sleep(100);
    assert.deepEqual(await json(p, 'window.hits'), ['b'], 'Enter on a title opens it');
  });
});

test('touch: a swipe still moving when the hold deadline passes stays a swipe', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    await p.evalJS(`document.getElementById('board').scrollLeft = 200;
      document.addEventListener('pointerdown', () => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 300); }, 0))`);
    await sleep(200);
    const pt = await p.centerXY('#oD');
    await finger(p, 'touchStart', [{ x: pt.x, y: pt.y }]);
    await sleep(30);
    /* Not awaited: a real finger keeps moving while the page is busy, so the moves queue behind it. */
    const sent = [];
    for (let i = 1; i <= 30; i++) { sent.push(finger(p, 'touchMove', [{ x: pt.x - 4 * i, y: pt.y + 2 * i }])); await sleep(16); }
    await Promise.all(sent);
    await finger(p, 'touchEnd', []);
    await sleep(700);
    assert.equal(await p.evalJS('window.lanes()'), START, 'the swipe moved nothing');
    assert.equal(await dragging(p), 0, 'no card is left lifted');
    assert.ok((await p.evalJS(`document.getElementById('board').scrollLeft`)) > 200, 'the board scrolled under the swipe');
  });
});

test('board: one fdy-board-move in columns; cancelling it leaves the DOM as it was', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await at(p, '#selesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.deepEqual(await ofType(p, 'fdy-board-move'), [{
      key: 'a', from: { column: 'antre', lane: null, index: 0 }, to: { column: 'selesai', lane: null, index: 0 },
      order: ['a'], fromOrder: ['b', 'c'],
    }]);
    await p.evalJS(`document.getElementById('board').addEventListener('fdy-board-move', e => e.preventDefault())`);
    const b = await at(p, '#mB', 0.5, 0.5);
    await p.dragFromTo(b.x, b.y, to.x, to.y);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bc dikerjakan:d qc:q selesai:a', 'cancelled: the kit moved nothing');
    assert.equal((await ofType(p, 'fdy-board-move')).length, 2, 'the cancelled move was still announced');
  });
});

test('board: a click on the title opens the card; a drag that ends on it does not', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.clickCenter('#oB');
    assert.deepEqual(await ofType(p, 'fdy-board-open'), [{ key: 'b', column: 'antre', lane: null }]);
    await p.evalJS(`document.getElementById('oC').focus()`);
    await p.pressEnter();
    assert.equal((await ofType(p, 'fdy-board-open')).length, 2, 'Enter on the title opens too');
    const from = await p.centerXY('#oA');
    const to = await at(p, '#antre > li[data-key="c"]', 0.5, 0.8);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    assert.equal((await ofType(p, 'fdy-board-open')).length, 2, 'a drag released on a title opens nothing');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:bca dikerjakan:d qc:q selesai:', 'and the drag did move the card');
  });
});

test('board: counts, a soft limit in text, and a strict limit that refuses with its reason', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    assert.equal(await p.evalJS('window.counts()'), 'antre=3 dikerjakan=1 / 2 qc=1 / 1 selesai=0');

    const b = await at(p, '#mB', 0.5, 0.5);
    const qc = await at(p, '#qc', 0.5, 0.5);
    await p.dragFromTo(b.x, b.y, qc.x, qc.y);
    assert.equal(await p.evalJS('window.counts()'), 'antre=2 dikerjakan=1 / 2 qc=2 / 1, over the limit selesai=0', 'a soft limit lets it in and says so');
    assert.equal(await p.evalJS(`document.querySelector('.fdy-board__head[data-column="qc"]').classList.contains('is-over-limit')`), true);

    const a = await at(p, '#mA', 0.5, 0.5);
    const dk = await at(p, '#dikerjakan', 0.5, 0.5);
    await p.dragFromTo(a.x, a.y, dk.x, dk.y);
    assert.equal(await p.evalJS('window.counts()'), 'antre=1 dikerjakan=2 / 2 qc=2 / 1, over the limit selesai=0');
    const c = await at(p, '#mC', 0.5, 0.5);
    let pill = '';
    await p.dragFromTo(c.x, c.y, dk.x, dk.y, async () => { pill = await p.evalJS(`(document.querySelector('body > .fdy-sortable__refusal:not([hidden])') || {}).textContent || ''`); });
    assert.equal(pill, 'Dikerjakan is full (2 of 2).', 'a strict limit refuses while the card is held');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:c dikerjakan:da qc:qb selesai:');

    const moved = await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="c"]'), document.getElementById('dikerjakan'), 0)`);
    assert.equal(moved, false, 'move() meets the same limit');
  });
});

test('board: counts stay right after the app replaces cells and headers', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.evalJS(`(() => {
      const head = document.querySelector('.fdy-board__head[data-column="selesai"]');
      head.replaceWith(head.cloneNode(false));
      const fresh = document.querySelector('.fdy-board__head[data-column="selesai"]');
      fresh.innerHTML = '<span class="fdy-board__title">Selesai</span><span class="fdy-board__count"></span>';
      const cell = document.getElementById('selesai');
      cell.innerHTML = document.getElementById('antre').innerHTML;
      document.getElementById('antre').innerHTML = '';
    })()`);
    await p.waitFor(`window.counts() === 'antre=0 dikerjakan=1 / 2 qc=1 / 1 selesai=3'`);
  });
});

test('menu: Move to… by keyboard, the current column marked, a full column disabled with its reason', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    /* Fill Dikerjakan to its strict limit of 2 first. */
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 1)`);
    assert.equal(await p.axName('#uA'), 'Move Alpha to…');
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    const menu = await json(p, `(() => { const m = document.querySelector('body > .fdy-board__move-menu');
      return m && !m.hidden ? Array.from(m.querySelectorAll('[role="menuitem"]')).map(i => [i.textContent, i.getAttribute('aria-disabled'), i.getAttribute('aria-current'),
        i.getAttribute('aria-describedby') ? document.getElementById(i.getAttribute('aria-describedby')).textContent : null]) : null; })()`);
    assert.deepEqual(menu, [
      ['Antre (current)', 'true', 'true', null],
      ['Dikerjakan', 'true', null, 'Dikerjakan is full (2 of 2).'],
      ['QC', null, null, null],
      ['Selesai', null, null, null],
    ]);
    assert.equal(await p.evalJS(`document.activeElement.textContent`), 'Antre (current)', 'opens on the first item');
    assert.equal(await p.evalJS(`document.getElementById('uA').getAttribute('aria-expanded')`), 'true');

    await p.pressKey('ArrowDown');
    await p.pressEnter();
    assert.equal(await p.evalJS('window.live()').then((s) => s.includes('Dikerjakan is full (2 of 2).')), true, 'choosing a closed column re-announces why');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:ac dikerjakan:db qc:q selesai:', 'and moves nothing');

    await p.pressKey('End');
    await p.pressEnter();
    assert.equal(await p.evalJS('window.lanes()'), 'antre:c dikerjakan:db qc:q selesai:a');
    assert.equal(await p.evalJS(`document.querySelector('body > .fdy-board__move-menu')`), null, 'the menu is gone');
    await p.waitFor(`document.activeElement === document.getElementById('hA')`);

    await p.evalJS(`document.getElementById('uC').focus()`);
    await p.pressEnter();
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.activeElement.id`), 'uC', 'Escape returns focus to the trigger');
    assert.equal(await p.evalJS(`document.getElementById('uC').getAttribute('aria-expanded')`), 'false');
  });
});

test('menu: a mouse click on the ellipsis opens it and a press elsewhere closes it', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.clickCenter('#uQ');
    assert.equal(await p.evalJS(`!!document.querySelector('body > .fdy-board__move-menu:not([hidden])')`), true);
    assert.equal(await p.evalJS(`document.getElementById('uQ').getAttribute('aria-expanded')`), 'true');
    await p.clickCenter('#oD');
    assert.equal(await p.evalJS(`document.querySelector('body > .fdy-board__move-menu')`), null, 'the menu is gone');
    assert.equal(await p.evalJS(`document.getElementById('uQ').getAttribute('aria-expanded')`), 'false');
  });
});

const ready = async (p) => {
  await board(p);
  await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
};
const menuOpen = (p) => p.evalJS(`!!document.querySelector('.fdy-board__move-menu:not([hidden])')`);
const items = (p) => p.evalJS(`Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).indexOf(document.activeElement)`);

test('menu: ArrowDown on the trigger opens on the first item, ArrowUp on the last (Enter only is tested for activation; the harness sends no Space)', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressKey('ArrowDown');
    assert.equal(await menuOpen(p), true);
    assert.equal(await items(p), 0);
    await p.pressKey('Escape');
    assert.equal(await menuOpen(p), false);
    await p.pressKey('ArrowUp');
    assert.equal(await menuOpen(p), true);
    assert.equal(await items(p), 3, 'ArrowUp lands on the last item');
  });
});

test('menu: Tab and Shift+Tab leave from the trigger, not from the document edge', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    await p.pressKey('Tab');
    assert.equal(await menuOpen(p), false);
    assert.equal(await p.evalJS('document.activeElement.id'), 'oB');
    await p.evalJS(`document.getElementById('uB').focus()`);
    await p.pressEnter();
    await p.pressKey('Tab', { shift: true });
    assert.equal(await p.evalJS('document.activeElement.id'), 'hB');
  });
});

test('menu: focus returns to the trigger when the move does not complete', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`document.addEventListener('fdy-board-move', (e) => e.preventDefault())`);
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    await p.pressKey('End');
    await p.pressEnter();
    assert.equal(await p.evalJS('window.lanes()'), 'antre:abc dikerjakan:d qc:q selesai:', 'the app cancelled it');
    assert.equal(await p.evalJS('document.activeElement.id'), 'uA');
  });
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 1)`);
    await p.evalJS(`document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')[1].focus()`);
    await p.pressEnter();
    assert.equal(await p.evalJS('window.lanes()'), 'antre:ac dikerjakan:db qc:q selesai:');
    assert.equal(await p.evalJS('document.activeElement.id'), 'uA');
    assert.equal((await p.evalJS('window.live()')).includes('Dikerjakan is full (2 of 2).'), true, 'and says why');
  });
});

test('menu: the app re-rendering the card closes the menu without an error', { skip }, async () => {
  for (const how of ['remove', 'clone']) {
    await withPage(fixture('vanilla-board.html'), async (p) => {
      await ready(p);
      await p.evalJS(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(e.message)); window.addEventListener('unhandledrejection', (e) => window.__errs.push(String(e.reason)))`);
      await p.evalJS(`document.getElementById('uA').focus()`);
      await p.pressEnter();
      assert.equal(await menuOpen(p), true);
      await p.evalJS(`(() => { const li = document.querySelector('#antre > li[data-key="a"]'); ${how === 'remove' ? 'li.remove()' : 'li.replaceWith(li.cloneNode(true))'}; })()`);
      await p.waitFor(`!document.querySelector('.fdy-board__move-menu')`);
      assert.equal(await p.evalJS(`window.__errs.length`), 0, how);
    });
  }
});

test('menu: inside a modal dialog it is reachable and moves the card', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`(() => {
      const d = document.createElement('dialog'); d.id = 'dlg';
      d.innerHTML = '<div class="fdy-board" id="b2" data-fdy-board="z"><div class="fdy-board__col"><header class="fdy-board__head" data-column="x" data-label="X"><span class="fdy-board__title">X</span><span class="fdy-board__count"></span></header><ul class="fdy-board__cell fdy-sortable" id="cx" data-fdy-sortable="z" data-fdy-sort-whole data-key="x" data-column="x" data-label="X"><li class="fdy-board__card" data-key="k" data-label="Kilo"><button class="fdy-board__open" type="button">Kilo</button><span class="fdy-board__actions"><button class="fdy-sortable__handle" type="button">≡</button><button class="fdy-board__menu" type="button" id="uK">⋮</button></span></li></ul></div><div class="fdy-board__col"><header class="fdy-board__head" data-column="y" data-label="Y"><span class="fdy-board__title">Y</span><span class="fdy-board__count"></span></header><ul class="fdy-board__cell fdy-sortable" id="cy" data-fdy-sortable="z" data-fdy-sort-whole data-key="y" data-column="y" data-label="Y"></ul></div></div>';
      document.body.appendChild(d);
      FreedaySortable.initAll(d); FreedayBoard.initAll(d); d.showModal();
    })()`);
    await p.evalJS(`document.getElementById('uK').focus()`);
    await p.pressEnter();
    await p.waitFor(`document.activeElement && document.activeElement.getAttribute('role') === 'menuitem'`);
    assert.equal(await p.evalJS(`!!document.querySelector('#dlg > .fdy-board__move-menu')`), true);
    await p.pressKey('ArrowDown');
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.getElementById('cy').children.length`), 1);
  });
});

test('modal dialog: announcements and the refusal pill live inside the dialog, where they can be heard and seen', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`(() => {
      const col = (id, label, extra, cards) => '<div class="fdy-board__col"><header class="fdy-board__head" data-column="' + id + '" data-label="' + label + '"' + extra + '><span class="fdy-board__title">' + label + '</span><span class="fdy-board__count"></span></header><ul class="fdy-board__cell fdy-sortable" id="c' + id + '" data-fdy-sortable="z" data-fdy-sort-whole data-key="' + id + '" data-column="' + id + '" data-label="' + label + '">' + cards + '</ul></div>';
      const card = (k, label) => '<li class="fdy-board__card" data-key="' + k + '" data-label="' + label + '"><button class="fdy-board__open" type="button">' + label + '</button><span class="fdy-board__meta" id="m' + k + '">meta ' + label + '</span><span class="fdy-board__actions"><button class="fdy-sortable__handle" type="button" id="g' + k + '">≡</button></span></li>';
      const d = document.createElement('dialog'); d.id = 'dlg';
      d.innerHTML = '<div class="fdy-board" id="b2" data-fdy-board="z">' + col('x', 'X', '', card('k', 'Kilo')) + col('y', 'Y', ' data-limit="1" data-limit-strict', card('j', 'Juliet')) + col('w', 'W', '', '') + '</div>';
      document.body.appendChild(d);
      FreedaySortable.initAll(d); FreedayBoard.initAll(d); d.showModal();
    })()`);
    const inDialog = `Array.from(document.querySelectorAll('dialog .fdy-visually-hidden[aria-live]')).map(r => r.textContent.trim()).join(' | ')`;
    const pill = `(() => { const el = document.querySelector('dialog > .fdy-sortable__refusal'); const r = el && el.getBoundingClientRect(); return el ? { hidden: el.hidden, w: r.width, h: r.height, text: el.textContent } : null; })()`;
    /* Pointer drag over the strict-full column: the pill is a child of the dialog and has a box. */
    const from = await at(p, '#mk', 0.5, 0.5);
    const to = await at(p, '#cy', 0.5, 0.5);
    let seen = null;
    await p.dragFromTo(from.x, from.y, to.x, to.y, async () => { seen = await json(p, pill); });
    assert.ok(seen !== null && seen.hidden === false && seen.w > 0 && seen.h > 0, 'the pill is shown inside the dialog: ' + JSON.stringify(seen));
    assert.match(seen.text, /full/);
    assert.match(await p.evalJS(inDialog), /full/, 'the refusal is announced inside the dialog');
    /* Keyboard lift and move: the announcement is in the dialog's region. */
    await p.evalJS(`document.getElementById('gk').focus()`);
    await p.pressEnter();
    assert.match(await p.evalJS(inDialog), /Kilo/, 'lift is announced inside the dialog');
    await p.pressKey('ArrowRight');
    await p.pressKey('ArrowRight');
    await p.pressEnter();
    await p.waitFor(`document.getElementById('cw').children.length === 1`);
    assert.match(await p.evalJS(inDialog), /Kilo moved to W/, 'the move is announced inside the dialog');
  });
});

test('menu: a second click on the ellipsis closes it and focus stays on it; the reason is a description, not read twice', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 1)`);
    await p.clickCenter('#uA');
    assert.equal(await menuOpen(p), true);
    assert.equal(await p.evalJS(`document.querySelector('.fdy-board__menu-reason').getAttribute('aria-hidden')`), 'true');
    assert.equal(await p.axDescription('.fdy-board__move-menu [aria-describedby]'), 'Dikerjakan is full (2 of 2).');
    await p.clickCenter('#uA');
    assert.equal(await menuOpen(p), false);
    assert.equal(await p.evalJS('document.activeElement.id'), 'uA');
  });
});

test('add: quick-add emits trimmed titles and stays open, empty Enter emits nothing, Esc closes, More… asks for the form', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#addAntre[data-fdy-board-add-ready]")');
    assert.deepEqual(await json(p, `Array.from(document.querySelectorAll('#addAntre button')).map(b => b.textContent)`), ['Add card', 'More…']);
    await p.clickCenter('#addAntre .fdy-board__add-open');
    assert.equal(await p.evalJS(`document.activeElement.matches('#addAntre input')`), true);
    await p.insertText('  Spooring  ');
    await p.pressEnter();
    await p.pressEnter();
    await p.insertText('Balancing');
    await p.pressEnter();
    assert.deepEqual(await ofType(p, 'fdy-board-add'), [
      { column: 'antre', lane: null, title: 'Spooring' },
      { column: 'antre', lane: null, title: 'Balancing' },
    ]);
    assert.equal(await p.evalJS(`document.activeElement.matches('#addAntre input')`), true, 'the input stays open for the next card');
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.activeElement.matches('#addAntre .fdy-board__add-open')`), true, 'Esc closes and returns focus');
    await p.clickCenter('#addAntre .fdy-board__add-more');
    assert.deepEqual((await ofType(p, 'fdy-board-add')).at(-1), { column: 'antre', lane: null, title: null });
    assert.equal(await p.evalJS('window.lanes()'), START, 'the kit never makes a card');
  });
});

test('add: Enter during IME composition emits nothing, a real Enter emits the title', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#addAntre[data-fdy-board-add-ready]")');
    await p.clickCenter('#addAntre .fdy-board__add-open');
    await p.insertText('Spo');
    await p.evalJS(`document.querySelector('#addAntre input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }))`);
    assert.deepEqual(await ofType(p, 'fdy-board-add'), []);
    await p.pressEnter();
    assert.deepEqual(await ofType(p, 'fdy-board-add'), [{ column: 'antre', lane: null, title: 'Spo' }]);
  });
});

test('add: More… works with the input open and empty; a click elsewhere closes the empty input', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#addAntre[data-fdy-board-add-ready]")');
    await p.clickCenter('#addAntre .fdy-board__add-open');
    await p.clickCenter('#addAntre .fdy-board__add-more');
    assert.deepEqual(await ofType(p, 'fdy-board-add'), [{ column: 'antre', lane: null, title: null }]);
    assert.equal(await p.evalJS(`!document.querySelector('#addAntre input').hidden`), true);
    await p.clickCenter('h1, body');
    assert.equal(await p.evalJS(`document.querySelector('#addAntre input').hidden`), true);
    assert.equal(await p.evalJS(`document.querySelector('#addAntre .fdy-board__add-open').hidden`), false);
  });
});

/* The app moves or re-renders the very card a drag holds. Its pointer capture goes with it, so the
   release never reaches the source cell: the drag must end anyway, or the page stops scrolling, the
   cell stays is-sorting and no card lifts again. */
const stuck = (p) => p.evalJS(`document.querySelectorAll('.is-sorting, .is-dragging').length`);
const MOVED_AWAY = {
  'moved to another column': `document.getElementById('qc').appendChild(document.querySelector('#antre > li[data-key="a"]'))`,
  /* A fresh element from the app's template: a keyed re-render does not carry the kit's classes over. */
  'removed and re-created': `(() => { const li = document.querySelector('#antre > li[data-key="a"]'); const n = li.cloneNode(true); n.classList.remove('is-dragging'); li.replaceWith(n); })()`,
};

test('drag lost: a touch drag whose card the app moves or re-renders mid-gesture still ends', { skip }, async () => {
  for (const [how, mutate] of Object.entries(MOVED_AWAY)) {
    await withPage(fixture('vanilla-board.html'), async (p) => {
      await phoneBoard(p);
      const a = await at(p, '#mA', 0.5, 0.5);
      const out = await p.centerXY('#addAntre');
      await finger(p, 'touchStart', [{ x: a.x, y: a.y }]);
      await sleep(400);
      assert.equal(await dragging(p), 1, 'premise: the hold lifted the card');
      for (let i = 1; i <= 3; i++) { await finger(p, 'touchMove', [{ x: a.x, y: a.y + 10 * i }]); await sleep(16); }
      await p.evalJS(mutate);
      for (let i = 1; i <= 6; i++) { await finger(p, 'touchMove', [{ x: out.x, y: Math.round(a.y + 30 + ((out.y - a.y - 30) * i) / 6) }]); await sleep(16); }
      await finger(p, 'touchEnd', []);
      await sleep(150);
      assert.equal(await stuck(p), 0, `${how}: no cell is left is-sorting and no card is-dragging`);
      const c = await at(p, '#mC', 0.5, 0.5);
      await finger(p, 'touchStart', [{ x: c.x, y: c.y }]);
      await sleep(400);
      assert.equal(await p.evalJS(`document.querySelectorAll('li[data-key="c"].is-dragging').length`), 1, `${how}: a new hold lifts another card`);
      await finger(p, 'touchEnd', []);
      await sleep(150);
      const from = await at(p, '#mB', 0.5, 0.5);
      const before = await p.evalJS(`document.getElementById('board').scrollLeft`);
      await p.touchDrag(from.x, from.y, from.x - 200, from.y + 4, 0);
      const after = await p.evalJS(`document.getElementById('board').scrollLeft`);
      assert.ok(after > before, `${how}: a quick swipe scrolls the board again (scrollLeft ${before} -> ${after})`);
    });
  }
});

test('drag lost: a mouse drag whose card the app moves away mid-gesture lets the next click through', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    const from = await at(p, '#mA', 0.5, 0.5);
    const to = await at(p, '#qc', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y, () => p.evalJS(MOVED_AWAY['moved to another column']));
    assert.equal(await stuck(p), 0, 'the drag ended');
    await p.evalJS('window.events.length = 0');
    await p.clickCenter('#oB');
    assert.deepEqual(await ofType(p, 'fdy-board-open'), [{ key: 'b', column: 'antre', lane: null }], 'the next click on a title reaches the app');
  });
});

test('drag lost: an ungrouped list recovers from a row re-rendered mid-drag, as 3.28.0 did', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete" && window.FreedaySortable');
    await p.evalJS(`(() => {
      const ul = document.createElement('ul'); ul.id = 'solo'; ul.className = 'fdy-list fdy-sortable'; ul.setAttribute('data-fdy-sortable', '');
      ul.style.maxWidth = '20rem';
      ul.innerHTML = ['a', 'b', 'c', 'd'].map((k) => '<li class="fdy-list__row" data-key="' + k + '"><button class="fdy-sortable__handle" type="button" id="s' + k + '">≡</button> ' + k + '</li>').join('');
      document.body.insertBefore(ul, document.body.firstChild);
      FreedaySortable.initAll(ul);
      window.solo = () => Array.from(document.querySelectorAll('#solo > li')).map((li) => li.dataset.key).join('');
    })()`);
    await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    const a = await p.centerXY('#sa');
    const out = await p.centerXY('#board');
    await finger(p, 'touchStart', [{ x: a.x, y: a.y }]);
    for (let i = 1; i <= 4; i++) { await finger(p, 'touchMove', [{ x: a.x, y: a.y + 8 * i }]); await sleep(16); }
    await p.evalJS(`(() => { const li = document.querySelector('#solo > li[data-key="a"]'); li.replaceWith(li.cloneNode(true)); })()`);
    for (let i = 1; i <= 6; i++) { await finger(p, 'touchMove', [{ x: out.x, y: Math.round(a.y + 32 + ((out.y - a.y - 32) * i) / 6) }]); await sleep(16); }
    await finger(p, 'touchEnd', []);
    await sleep(100);
    assert.equal(await p.evalJS('window.solo()'), 'abcd', 'released outside the list: nothing moved');
    const b = await p.centerXY('#sb');
    const d = await json(p, `(() => { const r = document.querySelector('#solo > li[data-key="d"]').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.bottom - 3) }; })()`);
    await p.touchDrag(b.x, b.y, b.x, d.y, 0);
    assert.equal(await p.evalJS('window.solo()'), 'acdb', 'the next ordinary handle drag works');
  });
});

test('touch: a hold on a card the app removes, or one a keyboard lift overtakes, starts no drag', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await phoneBoard(p);
    await p.evalJS(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(e.message))`);
    const c = await at(p, '#mC', 0.5, 0.5);
    await finger(p, 'touchStart', [{ x: c.x, y: c.y }]);
    await sleep(60);
    await p.evalJS(`document.querySelector('#antre > li[data-key="c"]').remove()`);
    await sleep(350);
    await finger(p, 'touchEnd', []);
    await sleep(100);
    assert.deepEqual(await json(p, 'window.__errs'), [], 'no InvalidStateError from setPointerCapture on a removed card');
    assert.equal(await stuck(p), 0);
    const a = await at(p, '#mA', 0.5, 0.5);
    await finger(p, 'touchStart', [{ x: a.x, y: a.y }]);
    await sleep(60);
    await p.evalJS(`document.getElementById('hB').focus()`);
    await p.pressEnter();
    await sleep(350);
    assert.equal(await p.evalJS(`document.querySelectorAll('li[data-key="b"].is-lifted').length`), 1, 'premise: the keyboard lift began');
    assert.equal(await dragging(p), 0, 'the pending touch press did not become a drag as well');
    await p.pressKey('Escape');
    await finger(p, 'touchEnd', []);
    await sleep(100);
  });
});

test('whole card: a mouse press released just outside the list leaves no stale press behind', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    const edge = await json(p, `(() => { const r = document.querySelector('#antre > li[data-key="a"]').getBoundingClientRect(), u = document.getElementById('antre').getBoundingClientRect();
      return { x: Math.round(r.x + r.width / 2), y: Math.round(r.top + 2), out: Math.round(u.top - 3) }; })()`);
    const mouse = (type, x, y, buttons) => p.cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: edge.x, y: edge.y });
    await mouse('mousePressed', edge.x, edge.y, 1);
    await mouse('mouseMoved', edge.x, edge.out, 1);
    await mouse('mouseReleased', edge.x, edge.out, 0);
    assert.equal(await p.evalJS(`document.elementFromPoint(${edge.x}, ${edge.out}).closest('#antre')`), null, 'premise: released outside the list');
    /* Straight to the next press, no hover in between: the move that would clear the press never comes. */
    const from = await at(p, '#mB', 0.5, 0.5);
    const to = await at(p, '#selesai', 0.5, 0.5);
    await mouse('mousePressed', from.x, from.y, 1);
    for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', Math.round(from.x + ((to.x - from.x) * i) / 8), Math.round(from.y + ((to.y - from.y) * i) / 8), 1); await sleep(16); }
    await mouse('mouseReleased', to.x, to.y, 0);
    await sleep(80);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:ac dikerjakan:d qc:q selesai:b', 'the new press drags the card it pressed');
  });
});

test('whole card: a label, an ARIA checkbox, switch, link or tab, and a summary keep their own press', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`(() => {
      const meta = document.getElementById('mC');
      meta.insertAdjacentHTML('afterend', '<span role="checkbox" aria-checked="false" tabindex="0" id="rcb">cb</span><span role="switch" aria-checked="false" tabindex="0" id="rsw">sw</span><span role="link" tabindex="0" id="rln">ln</span><span role="tab" tabindex="0" id="rtb">tb</span><details><summary id="rsm">more</summary></details>');
    })()`);
    const to = await at(p, '#selesai', 0.5, 0.5);
    const label = await json(p, `(() => { const r = document.querySelector('label.fdy-board__meta').getBoundingClientRect(); return { x: Math.round(r.right - 4), y: Math.round(r.y + r.height / 2) }; })()`);
    assert.equal(await p.evalJS(`document.elementFromPoint(${label.x}, ${label.y}).tagName`), 'LABEL', 'premise: the press is on the label, not its checkbox');
    await p.dragFromTo(label.x, label.y, to.x, to.y);
    for (const sel of ['#rcb', '#rsw', '#rln', '#rtb', '#rsm']) {
      const from = await p.centerXY(sel);
      await p.dragFromTo(from.x, from.y, to.x, to.y);
    }
    assert.equal(await p.evalJS('window.lanes()'), START);
  });
});

test('menu: placed against its button where the browser has no Popover API, and kept there on scroll', { skip }, async () => {
  await withPage(fixture('vanilla-board.html') + '?nopopover', async (p) => {
    await ready(p);
    assert.equal(await p.evalJS('FreedayPopover.supported'), false, 'premise: the Popover API is gone');
    await p.evalJS(`document.body.style.paddingBottom = '2000px'`);
    const placed = `(() => { const m = document.querySelector('.fdy-board__move-menu').getBoundingClientRect(), t = document.getElementById('uA').getBoundingClientRect();
      return { dTop: Math.round(m.top - t.bottom), dRight: Math.round(m.right - t.right), inside: m.left >= 0 && m.right <= innerWidth && m.top >= 0 && m.bottom <= innerHeight }; })()`;
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    const r = await json(p, placed);
    assert.ok(r.dTop >= 0 && r.dTop <= 8 && Math.abs(r.dRight) <= 2 && r.inside, 'the panel sits under its button, right edges aligned: ' + JSON.stringify(r));
    await p.evalJS('scrollTo(0, 60)');
    await sleep(100);
    const s = await json(p, placed);
    assert.ok(s.dTop >= 0 && s.dTop <= 8 && Math.abs(s.dRight) <= 2, 'and follows it when the page scrolls: ' + JSON.stringify(s));
    await p.pressKey('Escape');
  });
});

test('board: a limit or a label changed in place updates the count and the menu button name', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`document.querySelector('.fdy-board__head[data-column="antre"]').setAttribute('data-limit', '2')`);
    await p.waitFor(`window.counts().startsWith('antre=3 / 2, over the limit ')`, { timeout: 1000 });
    assert.equal(await p.evalJS(`document.querySelector('.fdy-board__head[data-column="antre"]').classList.contains('is-over-limit')`), true);
    await p.evalJS(`document.querySelector('#antre > li[data-key="a"]').setAttribute('data-label', 'Alfa')`);
    await p.waitFor(`document.getElementById('uA').getAttribute('aria-label') === 'Move Alfa to…'`, { timeout: 1000 });
    await p.evalJS(`document.getElementById('uB').setAttribute('aria-label', 'Pindahkan Bravo');
      document.querySelector('#antre > li[data-key="b"]').setAttribute('data-label', 'Bravissimo')`);
    await sleep(100);
    assert.equal(await p.evalJS(`document.getElementById('uB').getAttribute('aria-label')`), 'Pindahkan Bravo', 'a label the app wrote stays');
  });
});

test('menu: closes when its board is removed, and refocuses the button of a card re-rendered under it', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    assert.equal(await menuOpen(p), true);
    await p.evalJS(`window.__board = document.getElementById('board'); window.__board.remove()`);
    await p.waitFor(`!document.querySelector('.fdy-board__move-menu')`, { timeout: 1000 });
    await p.evalJS(`document.body.insertBefore(window.__board, document.body.firstChild)`);
    await p.evalJS(`document.getElementById('uB').focus()`);
    await p.pressEnter();
    assert.equal(await menuOpen(p), true);
    await p.evalJS(`(() => { const li = document.querySelector('#antre > li[data-key="b"]'); window.__old = li; li.replaceWith(li.cloneNode(true)); })()`);
    await p.waitFor(`!document.querySelector('.fdy-board__move-menu')`, { timeout: 1000 });
    assert.equal(await p.evalJS(`document.activeElement === document.getElementById('uB') && !window.__old.contains(document.activeElement)`), true, 'focus is on the re-rendered card’s menu button');
  });
});

test('board: a repeated announcement differs by a no-break space, as Sortable’s does', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 1)`);
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    await p.pressKey('ArrowDown');
    await p.pressEnter();
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.querySelector('[data-fdy-live="board"]').textContent`), 'Dikerjakan is full (2 of 2). ');
  });
});

test('modal dialog: the refusal pill sits on its list inside a backdrop-filtered dialog', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await ready(p);
    await p.evalJS(`(() => {
      const col = (id, label, extra, cards) => '<div class="fdy-board__col"><header class="fdy-board__head" data-column="' + id + '" data-label="' + label + '"' + extra + '><span class="fdy-board__title">' + label + '</span><span class="fdy-board__count"></span></header><ul class="fdy-board__cell fdy-sortable" id="c' + id + '" data-fdy-sortable="z" data-fdy-sort-whole data-key="' + id + '" data-column="' + id + '" data-label="' + label + '">' + cards + '</ul></div>';
      const card = (k, label) => '<li class="fdy-board__card" data-key="' + k + '" data-label="' + label + '"><button class="fdy-board__open" type="button">' + label + '</button><span class="fdy-board__meta" id="m' + k + '">meta ' + label + '</span></li>';
      const d = document.createElement('dialog'); d.id = 'dlg'; d.className = 'fdy-modal'; d.style.width = '44rem'; d.style.backdropFilter = 'blur(1px)';
      d.innerHTML = '<div class="fdy-modal__body"><div class="fdy-board" id="b2" data-fdy-board="z">' + col('x', 'X', '', card('k', 'Kilo')) + col('y', 'Y', ' data-limit="1" data-limit-strict', card('j', 'Juliet')) + '</div></div>';
      document.body.appendChild(d);
      FreedaySortable.initAll(d); FreedayBoard.initAll(d); d.showModal();
    })()`);
    await sleep(600);
    const from = await at(p, '#mk', 0.5, 0.5);
    const to = await at(p, '#cy', 0.5, 0.5);
    let seen = null;
    await p.dragFromTo(from.x, from.y, to.x, to.y, async () => {
      seen = await json(p, `(() => { const b = document.querySelector('dialog > .fdy-sortable__refusal').getBoundingClientRect(), l = document.getElementById('cy').getBoundingClientRect();
        return { dx: Math.round(b.left - Math.max(l.left, 0)), dy: Math.round(b.top - Math.max(l.top, 0)) }; })()`);
    });
    assert.ok(seen !== null && Math.abs(seen.dx) <= 1 && Math.abs(seen.dy) <= 1, 'the pill is at its list’s corner: ' + JSON.stringify(seen));
  });
});

test('Vue: a cancelled fdy-board-move moves state by column; counts follow; the menu moves too', { skip }, async () => {
  await withPage(fixture('vue-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('typeof window.vueLanes === "function" && document.querySelector("#vboard[data-fdy-board-ready]") && document.querySelector("#vselesai[data-fdy-sortable-ready]")');
    // DOM order of both columns, and every card key must appear exactly once in the document.
    const domLanes = (p2) => json(p2, `(() => { const k = (s) => Array.from(document.querySelectorAll(s + ' > li')).map((l) => l.dataset.key).join('');
      const all = Array.from(document.querySelectorAll('#vboard li[data-key]')).map((l) => l.dataset.key).sort().join('');
      return 'antre:' + k('#vantre') + ' selesai:' + k('#vselesai') + ' all:' + all; })()`);
    const expectLanes = async (state, all) => {
      await p.waitFor(`window.vueLanes() === ${JSON.stringify(state)}`);
      const dom = state.replace(/^antre:/, 'antre:') + ' all:' + all;
      assert.equal(await domLanes(p), dom, 'the DOM matches state and holds each card exactly once');
    };
    // Bubble listener on document runs after the board's own: it sees the final defaultPrevented.
    await p.evalJS(`window.sortEvents = []; document.addEventListener('fdy-sort-change', (e) => window.sortEvents.push(e.defaultPrevented))`);

    // Drag into the empty column. The moved card must be a NEW element: Vue made it, the kit did not carry the old one.
    await p.evalJS(`document.getElementById('voa').closest('li').__old = true`);
    const from = await p.centerXY('#voa');
    const to = await at(p, '#vselesai', 0.5, 0.5);
    await p.dragFromTo(from.x, from.y, to.x, to.y);
    await expectLanes('antre:b selesai:a', 'ab');
    await p.waitFor(`Array.from(document.querySelectorAll('#vboard .fdy-board__count')).map(c => c.textContent).join(',') === '1,1'`);
    assert.equal(await p.evalJS(`document.getElementById('voa').closest('li').__old === true`), false, 'the destination card is a fresh Vue element');
    assert.deepEqual(await json(p, 'window.opened'), [], 'the drag opened nothing');
    assert.deepEqual(await json(p, 'window.sortEvents'), [true], 'the sort change reached the document already cancelled');

    // A plain click still opens (the positive pair of the line above).
    await p.clickCenter('#voa');
    await p.waitFor(`window.opened.length === 1`);
    assert.deepEqual(await json(p, 'window.opened'), ['a'], 'a click opens the card');

    // Menu move to the end of the other column.
    await p.evalJS(`window.oldGrip = document.getElementById('vhb'); document.getElementById('vub').focus()`);
    await p.pressEnter();
    await p.pressKey('End');
    await p.pressEnter();
    await expectLanes('antre: selesai:ab', 'ab');
    await p.waitFor(`document.activeElement && document.activeElement.id === 'vhb'`);
    assert.equal(await p.evalJS(`document.activeElement !== window.oldGrip && document.activeElement.isConnected`), true, 'focus follows to the new, connected grip');

    // Same-column reorder by drag: b onto the upper fifth of a.
    let f = await p.centerXY('#vob');
    let t = await at(p, '#vselesai > li:first-child', 0.5, 0.2);
    await p.dragFromTo(f.x, f.y, t.x, t.y);
    await expectLanes('antre: selesai:ba', 'ab');

    // Into the empty column again, then to the TOP of a non-empty column.
    f = await p.centerXY('#voa');
    t = await at(p, '#vantre', 0.5, 0.5);
    await p.dragFromTo(f.x, f.y, t.x, t.y);
    await expectLanes('antre:a selesai:b', 'ab');
    f = await p.centerXY('#vob');
    t = await at(p, '#vantre > li:first-child', 0.5, 0.2);
    await p.dragFromTo(f.x, f.y, t.x, t.y);
    await expectLanes('antre:ba selesai:', 'ab');
    assert.deepEqual(await json(p, 'window.opened'), ['a'], 'no drag opened anything');
  });
});

test('Blazor: boardOn cancels the move in the same turn and forwards move, open and add', { skip }, async () => {
  await withPage(fixture('blazor-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete" && typeof window.token === "number" && document.querySelector("#board [data-fdy-board-add-ready]")');
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'), 0)`);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:ab selesai:', 'the DOM is Blazor’s: the kit moved nothing');
    await p.clickCenter('#oB');
    await p.clickCenter('#board .fdy-board__add[data-column="selesai"] .fdy-board__add-more');
    assert.deepEqual(await json(p, 'window.calls'), [
      { method: 'OnMove', detail: { key: 'a', from: { column: 'antre', lane: null, index: 0 }, to: { column: 'selesai', lane: null, index: 0 }, order: ['a'], fromOrder: ['b'] } },
      { method: 'OnOpen', detail: { key: 'b', column: 'antre', lane: null } },
      { method: 'OnAdd', detail: { column: 'selesai', lane: null, title: null } },
    ]);
  });
});

test('Blazor: off() removes all three board listeners', { skip }, async () => {
  await withPage(fixture('blazor-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete" && typeof window.token === "number" && document.querySelector("#board [data-fdy-board-add-ready]")');
    await p.evalJS('FreedayBlazor.off(window.token)');
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'), 0)`);
    await p.clickCenter('#oB');
    await p.clickCenter('#board .fdy-board__add[data-column="selesai"] .fdy-board__add-more');
    assert.deepEqual(await json(p, 'window.calls'), [], 'nothing is forwarded after off()');
    assert.equal(await p.evalJS('window.lanes()'), 'antre:b selesai:a', 'the kit moves the card itself once nobody cancels');
  });
});

test('Blazor: boardOn forwards collapse when asked, and leaves it to the kit when not', { skip }, async () => {
  await withPage(fixture('blazor-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete" && typeof window.token === "number" && document.querySelector("#board [data-fdy-board-add-ready]")');
    const fire = `(function () { var h = document.createElement('div'); h.setAttribute('data-column', 'antre'); document.getElementById('board').appendChild(h);
      var e = new CustomEvent('fdy-board-collapse', { bubbles: true, cancelable: true, detail: { column: 'antre', collapsed: true } }); h.dispatchEvent(e); h.remove(); return e.defaultPrevented; })()`;
    assert.equal(await p.evalJS(fire), false, 'without collapse the event is left to the kit');
    assert.deepEqual(await json(p, 'window.calls'), []);
    await p.evalJS('FreedayBlazor.off(window.token)');
    await p.evalJS(`window.token = FreedayBlazor.boardOn(document.getElementById('board'), ref, { move: 'OnMove', open: 'OnOpen', add: 'OnAdd', collapse: 'OnCollapse' })`);
    assert.equal(await p.evalJS(fire), true, 'with collapse it is cancelled');
    assert.deepEqual(await json(p, 'window.calls'), [{ method: 'OnCollapse', detail: { column: 'antre', collapsed: true } }]);
    await p.evalJS('FreedayBlazor.off(window.token)');
    assert.equal(await p.evalJS(fire), false, 'off() removed the collapse listener');
    assert.equal(await p.evalJS('window.calls.length'), 1);
    const msg = await p.evalJS(`(function () { try { FreedayBlazor.boardOn(document.getElementById('board'), ref, { move: 'a', open: 'b', add: 'c', collapse: '' }); return 'no throw'; } catch (e) { return e.name + ': ' + e.message; } })()`);
    assert.match(msg, /^TypeError: .*methods\.collapse/);
    await p.evalJS(`window.token = FreedayBlazor.boardOn(document.getElementById('board'), ref, { move: 'OnMove', open: 'OnOpen', add: 'OnAdd', collapse: null })`);
    assert.equal(await p.evalJS(fire), false, 'a null collapse (an unset C# string) means absent');
  });
});

test('Blazor: boardOn names a missing method at once and attaches nothing', { skip }, async () => {
  await withPage(fixture('blazor-board.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete" && typeof window.token === "number" && document.querySelector("#board [data-fdy-board-add-ready]")');
    await p.evalJS('FreedayBlazor.off(window.token)');
    const msg = await p.evalJS(`(function () { try { FreedayBlazor.boardOn(document.getElementById('board'), ref, { move: 'OnMove', open: 'OnOpen' }); return 'no throw'; } catch (e) { return e.name + ': ' + e.message; } })()`);
    assert.match(msg, /^TypeError: .*methods\.add/);
    await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'), 0)`);
    assert.equal(await p.evalJS('window.lanes()'), 'antre:b selesai:a', 'no listener was attached, so the move was not cancelled');
  });
});

test('transitions: a column may send cards only where the board says, by pointer, keyboard lift, move() and the menu', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    await p.evalJS(`document.getElementById('board').setAttribute('data-transitions', JSON.stringify({ antre: ['dikerjakan'] }))`);
    const a = await at(p, '#mA', 0.5, 0.5);
    const selesai = await at(p, '#selesai', 0.5, 0.5);
    let pill = '';
    await p.dragFromTo(a.x, a.y, selesai.x, selesai.y, async () => { pill = await p.evalJS(`(document.querySelector('.fdy-sortable__refusal:not([hidden])') || {}).textContent || ''`); });
    assert.equal(pill, 'Alpha cannot go from Antre to Selesai.');
    assert.equal(await p.evalJS('window.lanes()'), START);
    assert.equal(await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('qc'), 0)`), false);
    assert.equal(await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 0)`), true, 'the allowed target still works');
    const reorder = await p.evalJS(`FreedaySortable.move(document.querySelector('#antre > li[data-key="c"]'), document.getElementById('antre'), 0)`);
    assert.equal(reorder, true, 'a reorder within a restricted column is always allowed');
    await p.evalJS(`document.getElementById('hA').focus()`);
    await p.pressEnter();
    await p.pressKey('ArrowRight');
    await p.pressKey('ArrowRight');
    await p.pressKey('ArrowRight');
    assert.match(await p.evalJS('window.live()'), /Alpha cannot go from Antre to Selesai\./, 'the lift says why Selesai is closed');
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.getElementById('selesai').children.length`), 0, 'the keyboard drop is refused');
    await p.pressKey('Escape');
    await p.evalJS(`document.getElementById('uA').focus()`);
    await p.pressEnter();
    const items = await json(p, `Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).map(i => [i.textContent, i.getAttribute('aria-disabled')])`);
    assert.deepEqual(items.find(([t]) => t === 'Selesai'), ['Selesai', 'true'], 'the menu lists Selesai as closed');
    await p.pressKey('Escape');
  });
});

test('transitions: invalid JSON is reported once and the board fails closed', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const r = await json(p, `(() => {
      const seen = []; const orig = window.reportError; window.reportError = (e) => seen.push(e.name + ': ' + e.message);
      document.getElementById('board').setAttribute('data-transitions', '{antre: [');
      const first = FreedaySortable.move(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'), 0);
      const second = FreedaySortable.move(document.querySelector('#antre > li[data-key="b"]'), document.getElementById('dikerjakan'), 0);
      window.reportError = orig;
      return { seen, first, second };
    })()`);
    assert.deepEqual([r.first, r.second], [false, false], 'every cross-column move refused');
    assert.equal(r.seen.length, 1, 'reported once');
    assert.match(r.seen[0], /^TypeError: .*data-transitions/);
  });
});

test('rule order: the first refusal wins, and later listeners see refused', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const r = await json(p, `(() => {
      const b = document.getElementById('board');
      const seen = [];
      /* On the target cells, not the board: a listener there runs before the board's own bubble-phase
         listeners whatever the registration order, so only the board's capture-phase rule runs ahead of it. */
      ['selesai', 'dikerjakan'].forEach((id) => document.getElementById(id).addEventListener('fdy-sort-check', (e) => { seen.push(e.detail.refused); e.detail.refuse('Late rule.'); }));
      b.setAttribute('data-transitions', JSON.stringify({ antre: ['dikerjakan'] }));
      const reason = FreedaySortable.refusal(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('selesai'));
      const free = FreedaySortable.refusal(document.querySelector('#antre > li[data-key="a"]'), document.getElementById('dikerjakan'));
      return { reason, free, seen };
    })()`);
    assert.equal(r.reason, 'Alpha cannot go from Antre to Selesai.', 'transitions beat a later listener');
    assert.equal(r.free, 'Late rule.', 'where the board allows it, the later rule speaks');
    assert.deepEqual(r.seen, [true, false]);
  });
});

test('strict limit: a card from a same-group list outside the board still meets it', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
    const r = await json(p, `(() => {
      const ul = document.createElement('ul');
      ul.setAttribute('data-fdy-sortable', 'servis'); ul.setAttribute('data-key', 'backlog'); ul.id = 'backlog';
      ul.innerHTML = '<li data-key="x1">X1</li><li data-key="x2">X2</li>';
      document.body.appendChild(ul);
      FreedaySortable.initAll(document.body);
      const dk = document.getElementById('dikerjakan');
      const first = FreedaySortable.move(ul.children[0], dk, 0);
      const second = FreedaySortable.move(ul.children[0], dk, 0);
      const why = FreedaySortable.refusal(ul.children[0], dk);
      return { first, second, why, n: dk.children.length };
    })()`);
    assert.deepEqual([r.first, r.second, r.n], [true, false, 2], 'the first fills it, the second is refused');
    assert.equal(r.why, 'Dikerjakan is full (2 of 2).');
  });
});

for (const [name, value] of [['null value', '{"antre": null}'], ['string value', '{"qc": "dikerjakan selesai"}']]) {
  test(`transitions: a malformed map (${name}) is reported once and fails closed`, { skip }, async () => {
    await withPage(fixture('vanilla-board.html'), async (p) => {
      await board(p);
      await p.waitFor('document.querySelector("#board[data-fdy-board-ready]")');
      const r = await json(p, `(() => {
        const seen = []; const orig = window.reportError; window.reportError = (e) => seen.push(e.name + ': ' + e.message);
        document.getElementById('board').setAttribute('data-transitions', ${JSON.stringify(value)});
        const moves = [['antre','a','dikerjakan'], ['antre','b','selesai'], ['qc','q','selesai'], ['qc','q','dikerjakan']].map(([from, key, to]) =>
          FreedaySortable.move(document.querySelector('#' + from + ' > li[data-key="' + key + '"]'), document.getElementById(to), 0));
        const reorder = FreedaySortable.move(document.querySelector('#antre > li[data-key="c"]'), document.getElementById('antre'), 0);
        window.reportError = orig;
        return { seen, moves, reorder };
      })()`);
      assert.deepEqual(r.moves, [false, false, false, false], 'every cross-column move refused');
      assert.equal(r.seen.length, 1, 'reported once');
      assert.match(r.seen[0], /^TypeError: .*data-transitions/);
      assert.equal(r.reorder, true, 'a reorder inside a column still works');
    });
  });
}

test('collapse: a board without lanes collapses its column', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const btn = '#board .fdy-board__head[data-column="qc"] .fdy-board__collapse-btn';
    await p.waitFor(`!!document.querySelector(${JSON.stringify(btn)})`);
    const col = `document.querySelector('#board .fdy-board__head[data-column="qc"]').closest('.fdy-board__col')`;
    assert.ok(await p.evalJS(`${col}.getBoundingClientRect().width > 100`), 'positive: open column is wide');
    await p.clickCenter(btn);
    await p.waitFor(`${col}.hasAttribute('data-collapsed')`);
    assert.ok(await p.evalJS(`${col}.getBoundingClientRect().width < 100`), 'the strip is narrow');
    assert.ok(await p.evalJS(`document.getElementById('qc').getClientRects().length > 0`), 'the cell is still rendered');
    assert.equal(await p.evalJS(`document.querySelector('#qc > li').getClientRects().length`), 0, 'its cards are not');
  });
});

test('collapse: focus left on the page after a collapse is not pulled back by a later board change', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const btn = '#board .fdy-board__head[data-column="qc"] .fdy-board__collapse-btn';
    await p.waitFor(`!!document.querySelector(${JSON.stringify(btn)})`);
    await p.clickCenter(btn);
    await p.waitFor(`document.querySelector('#qc').hasAttribute('data-collapsed')`);
    await p.evalJS(`document.querySelector(${JSON.stringify(btn)}).focus(); document.activeElement.blur()`);
    assert.equal(await p.evalJS('document.activeElement === document.body'), true, 'premise: focus is on the page');
    await p.evalJS(`document.querySelector('.fdy-board__head[data-column="antre"]').setAttribute('data-limit', '9')`);
    await p.waitFor(`document.querySelector('.fdy-board__head[data-column="antre"] .fdy-board__count').textContent.includes('9')`);
    await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    assert.equal(await p.evalJS('document.activeElement === document.body'), true, 'the kit did not take focus back');
  });
});

test('collapse: a menu move into a collapsed column (no lanes) leaves focus on its expand button', { skip }, async () => {
  await withPage(fixture('vanilla-board.html'), async (p) => {
    await board(p);
    const btn = '#board .fdy-board__head[data-column="qc"] .fdy-board__collapse-btn';
    await p.waitFor(`!!document.querySelector(${JSON.stringify(btn)})`);
    await p.clickCenter(btn);
    await p.waitFor(`document.querySelector('#qc').hasAttribute('data-collapsed')`);
    await p.clickCenter('#uA');
    await p.waitFor(`!!document.querySelector('.fdy-board__move-menu:not([hidden])')`);
    await p.evalJS(`Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.textContent === 'QC').click()`);
    await p.waitFor(`window.lanes().includes('qc:qa')`);
    await p.waitFor(`document.activeElement === document.querySelector(${JSON.stringify(btn)})`);
  });
});
