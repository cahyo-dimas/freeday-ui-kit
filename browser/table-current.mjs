/* Browser regression spec: the current row of a table (4.8.0). Run via `npm run test:browser`.
 * The row whose detail is open beside the table carries aria-current, and the kit paints it the way it
 * paints the current list row: a primary-soft wash, and a 2px primary-strong bar drawn on the first cell
 * because a <tr> does not paint box-shadow in every engine. The typed tables render the attribute on
 * the row whose rowKey equals currentKey, and on no other row. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const css = (p, sel, prop) => p.evalJS(`getComputedStyle(document.querySelector(${JSON.stringify(sel)}))['${prop}']`);
/* The background transition has to finish before a colour is read. */
const settle = () => new Promise((r) => setTimeout(r, 300));

test('vanilla: a row with aria-current gets the wash, and its first cell the bar', { skip }, async () => {
  await withPage(fixture('vanilla-table-current.html'), async (p) => {
    const soft = await css(p, '#soft', 'backgroundColor');
    const strong = await css(p, '#strong', 'color');
    assert.equal(await css(p, '#current', 'backgroundColor'), soft, 'the current row is washed in --color-primary-soft');
    assert.equal(await css(p, '#current > td:first-child', 'boxShadow'), `${strong} 2px 0px 0px 0px inset`,
      'a 2px --color-primary-strong bar on the first cell, so the state is a shape as well as a colour');
    assert.equal(await css(p, '#current > td:last-child', 'boxShadow'), 'none', 'only the first cell draws the bar');
  });
});

test('vanilla: the current row keeps its wash under the pointer', { skip }, async () => {
  await withPage(fixture('vanilla-table-current.html'), async (p) => {
    const soft = await css(p, '#soft', 'backgroundColor');
    await p.hoverCenter('#current');
    await settle();
    assert.equal(await css(p, '#current', 'backgroundColor'), soft, 'hover must not repaint the current row');
  });
});

test('vanilla: aria-current="false", an empty value and a row without it stay plain', { skip }, async () => {
  await withPage(fixture('vanilla-table-current.html'), async (p) => {
    const soft = await css(p, '#soft', 'backgroundColor');
    for (const id of ['first', 'off', 'empty']) {
      assert.notEqual(await css(p, `#${id}`, 'backgroundColor'), soft, `#${id} is not the current row`);
      assert.equal(await css(p, `#${id} > td:first-child`, 'boxShadow'), 'none', `#${id} carries no bar`);
    }
  });
});

for (const [stack, file] of [['Vue', 'vue-table-current.html'], ['React', 'react-table-current.html']]) {
  test(`${stack} FdyTable: currentKey marks one row, and moves when it changes`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await p.waitFor(`document.querySelectorAll('tbody tr').length === 3`);
      const marked = () => p.evalJS(`JSON.stringify([...document.querySelectorAll('tbody tr')].map((r) => r.getAttribute('aria-current')))`).then(JSON.parse);
      assert.deepEqual(await marked(), [null, 'true', null], 'only the row whose key equals currentKey carries the attribute');
      assert.equal(await css(p, 'tbody tr:nth-child(2)', 'backgroundColor'), await css(p, '#soft', 'backgroundColor'), 'and the kit paints it');
      await p.evalJS(`window.setCurrent('C-3')`);
      await p.waitFor(`document.querySelector('tbody tr:nth-child(3)').getAttribute('aria-current') === 'true'`);
      assert.deepEqual(await marked(), [null, null, 'true'], 'the old row lets go of the attribute');
    });
  });
}
