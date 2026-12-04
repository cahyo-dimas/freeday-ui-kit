/* Browser regression spec, the current row of a master-detail list (#128). Run via
 * `npm run test:browser`. The row whose detail is open beside the list carries aria-current, the
 * attribute for "the item being shown" (aria-selected belongs to listbox and grid), and the kit
 * paints it: a primary-soft wash plus a 2px primary-strong bar on the left edge, so the state is a
 * shape as well as a colour. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-list-current.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const css = (p, id, prop) => p.evalJS(`getComputedStyle(document.getElementById('${id}'))['${prop}']`);

test('a row with aria-current gets the primary-soft wash and a bar on its left edge', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const soft = await css(p, 'soft', 'backgroundColor');
    const strong = await css(p, 'strong', 'color');
    assert.equal(await css(p, 'current', 'backgroundColor'), soft, 'the current row is washed in --color-primary-soft');
    assert.equal(await css(p, 'current', 'boxShadow'), `${strong} 2px 0px 0px 0px inset`,
      'a 2px --color-primary-strong bar marks it, so the state is not colour alone');
  });
});

test('aria-current="false", an empty value and a row without it stay plain', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const soft = await css(p, 'soft', 'backgroundColor');
    for (const id of ['first', 'off', 'empty']) {
      assert.notEqual(await css(p, id, 'backgroundColor'), soft, `#${id} is not the current row`);
      assert.equal(await css(p, id, 'boxShadow'), 'none', `#${id} carries no bar`);
    }
  });
});

test('the current row still shows the focus ring when it takes keyboard focus', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const ink = await css(p, 'ink', 'color');
    await p.pressKey('Tab');
    await p.pressKey('Tab');
    assert.equal(await p.evalJS('document.activeElement.id'), 'current');
    assert.equal(await css(p, 'current', 'boxShadow'), `${ink} 0px 0px 0px 2px inset`,
      'the focus ring wins over the bar: a focused row must look focused');
  });
});
