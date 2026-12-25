/* Browser regression spec: one-line cells and frozen leading columns (4.8.0). Run via `npm run test:browser`.
 * `.fdy-table__nowrap` keeps a cell on one line, so a number such as JV-2026-0009-R no longer breaks at its
 * hyphens in a narrow column. The typed tables take it as the `nowrap` column option, and take `freeze` for a
 * leading run of columns: they add the kit's frozen-column classes and set each offset from the measured
 * header widths, again whenever a frozen header cell resizes. A frozen column after a plain one throws. */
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
const css = (p, sel, prop) => p.evalJS(`getComputedStyle(document.querySelector(${JSON.stringify(sel)}))['${prop}']`);
const heights = (p) => json(p, `Object.fromEntries(['ref', 'plain', 'nowrap'].map((id) => [id, document.querySelector('#' + id + ' td').getBoundingClientRect().height]))`);

/** A one-line cell is as tall as the one-line reference; the same number left alone wraps at its hyphens. */
function assertOneLine(h) {
  assert.ok(Math.abs(h.nowrap - h.ref) < 0.5, `the nowrap cell is one line high: ${h.nowrap}px against ${h.ref}px`);
  assert.ok(h.plain - h.ref > 10, `without it the number wraps: ${h.plain}px against ${h.ref}px`);
}

test('vanilla: .fdy-table__nowrap keeps a cell on one line, and without it the cell wraps', { skip }, async () => {
  await withPage(fixture('vanilla-table-freeze.html'), async (p) => {
    assertOneLine(await heights(p));
    assert.deepEqual(p.errors, []);
  });
});

test('vanilla: a frozen cell keeps the current and the selected row wash, over an opaque surface', { skip }, async () => {
  await withPage(fixture('vanilla-table-freeze.html'), async (p) => {
    const soft = await css(p, '#soft', 'backgroundColor');
    const surface = await css(p, '#surface', 'backgroundColor');
    for (const id of ['current-row', 'selected-row']) {
      assert.ok((await css(p, `#${id} > td.fdy-table__freeze`, 'backgroundImage')).includes(soft), `#${id}: the frozen cell carries the wash`);
      assert.equal(await css(p, `#${id} > td.fdy-table__freeze`, 'backgroundColor'), surface, `#${id}: over the opaque surface`);
    }
    assert.equal(await css(p, '#plain-row > td.fdy-table__freeze', 'backgroundImage'), 'none', 'a plain row stays plain');
    assert.deepEqual(p.errors, []);
  });
});

/* Where the frozen table stands: the scroller's left edge and scroll offset, the first three cells of the
   header row and of the first body row, their classes and the offset variable each carries. */
const GEOMETRY = `(() => {
  const scroller = document.querySelector('#freeze .fdy-table-scroll');
  const row = (tr) => [...tr.children].slice(0, 3).map((c) => ({ left: c.getBoundingClientRect().left, width: c.getBoundingClientRect().width,
    cls: c.className, offset: c.style.getPropertyValue('--fdy-freeze-left') }));
  return { left: scroller.getBoundingClientRect().left, scrollLeft: scroller.scrollLeft,
    sticky: document.querySelector('#freeze table').classList.contains('fdy-table--sticky'),
    head: row(document.querySelector('#freeze thead tr')), body: row(document.querySelector('#freeze tbody tr')) }; })()`;

for (const stack of ['Vue', 'React']) {
  const file = `${stack.toLowerCase()}-table-freeze.html`;

  test(`${stack} FdyTable: the nowrap column option keeps a cell on one line`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await p.waitFor(`document.querySelectorAll('#ref td, #plain td, #nowrap td').length === 3`);
      assertOneLine(await heights(p));
      assert.equal(await p.evalJS(`document.querySelector('#nowrap th').classList.contains('fdy-table__nowrap')`), true, 'the header carries it too');
      assert.equal(await p.evalJS(`document.querySelector('#plain td').classList.contains('fdy-table__nowrap')`), false);
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack} FdyTable: two frozen columns keep their place under a real wheel, and follow a width change`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await p.waitFor(`document.querySelectorAll('#freeze tbody tr').length === 3`);
      const before = await json(p, GEOMETRY);
      assert.equal(before.sticky, true, 'the table freezes through .fdy-table--sticky');
      for (const r of [before.head, before.body]) {
        assert.deepEqual(r.map((c) => c.cls.split(' ').filter((k) => k.startsWith('fdy-table__freeze')).sort()),
          [['fdy-table__freeze'], ['fdy-table__freeze', 'fdy-table__freeze--edge'], []], 'freeze on both, the edge on the second only');
      }
      await p.waitFor(`document.querySelector('#freeze tbody td:nth-child(2)').style.getPropertyValue('--fdy-freeze-left') !== ''`);

      const box = await json(p, `(() => { const r = document.querySelector('#freeze .fdy-table-scroll').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x: box.x, y: box.y, deltaX: 400, deltaY: 0 });
      await p.waitFor(`document.querySelector('#freeze .fdy-table-scroll').scrollLeft > 100`);
      const after = await json(p, GEOMETRY);
      for (const [name, r] of [['header', after.head], ['body', after.body]]) {
        assert.ok(Math.abs(r[0].left - after.left) < 1, `${name}: the first frozen cell holds the scroller's left edge, got ${r[0].left} vs ${after.left}`);
        assert.ok(Math.abs(r[1].left - (after.left + after.head[0].width)) < 1,
          `${name}: the second sits at the first's measured width, got ${r[1].left} vs ${after.left + after.head[0].width}`);
      }
      assert.ok(Math.abs((before.body[2].left - after.body[2].left) - after.scrollLeft) < 1, 'the third column scrolled away under them');
      assert.equal(after.body[0].offset, '', 'the first frozen column needs no offset');

      await p.evalJS(`window.setDate('Monday, 1 December 2026, 09:00')`);
      await p.waitFor(`(() => { const g = ${GEOMETRY};
        return g.head[0].width > ${after.head[0].width + 40} && Math.abs(g.body[1].left - (g.left + g.head[0].width)) < 1
          && Math.abs(g.head[1].left - (g.left + g.head[0].width)) < 1; })()`, { timeout: 3000 });
      assert.deepEqual(p.errors, []);
    });
  });

  test(`${stack} FdyTable: a frozen column after a plain one throws, naming the column`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await p.waitFor(`typeof window.gapError === 'string'`);
      const message = await p.evalJS('window.gapError');
      assert.match(message, /"b"/, `the message names the column: ${message}`);
      assert.match(message, /freeze/, `and says what is wrong: ${message}`);
      assert.deepEqual(p.errors, []);
    });
  });
}

test('Blazor bridge: freezeOn reports the frozen header widths, again on a resize, and off() stops it', { skip }, async () => {
  await withPage(fixture('blazor-table-freeze.html'), async (p) => {
    await p.waitFor('window.ready === true');
    const widths = () => json(p, `[...document.querySelectorAll('#t thead th.fdy-table__freeze')].map((th) => th.getBoundingClientRect().width)`);
    await p.evalJS(`window.token = FreedayBlazor.freezeOn(document.getElementById('t'), window.ref, 'OnFreezeMeasured')`);
    await p.waitFor('window.calls.length === 1');
    assert.deepEqual(await json(p, 'window.calls'), [{ method: 'OnFreezeMeasured', args: [await widths()] }], 'both frozen header widths, in order');
    await p.evalJS(`document.getElementById('date').textContent = 'Monday, 1 December 2026, 09:00'`);
    await p.waitFor('window.calls.length === 2');
    const now = await widths();
    assert.deepEqual(await json(p, 'window.calls[1]'), { method: 'OnFreezeMeasured', args: [now] }, 'measured again once the first column widened');
    await p.evalJS('FreedayBlazor.off(window.token)');
    await p.evalJS(`document.getElementById('date').textContent = '01/12/2026'`);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(await p.evalJS('window.calls.length'), 2, 'off() disconnects the observer');
    assert.deepEqual(p.errors, []);
  });
});
