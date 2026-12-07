/* Browser regression specs: table hover (#16, #064 in 3.x numbering).
 * Run via `npm run test:browser`; auto-skips without Chrome.
 *
 * Since 4.0.0 only an activatable row answers the pointer, and `.fdy-table--hover-all` (`hoverAll`,
 * `HoverAll`) tints every row again. :hover only exists under a real pointer, so rows are hovered
 * by a CDP mouse move, and the colours compared are the ones the engine computed.
 */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const PAGE = fixture('vanilla-table-hover.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const READY = `document.readyState === 'complete' && !!document.getElementById('away')`;

before(async () => {
  if (skip === false) await buildEntries();
});

const bg = (p, id) => p.evalJS(`getComputedStyle(document.getElementById('${id}')).backgroundColor`);
/* The transition on the row's background has to finish before the colour is read. */
const settle = () => new Promise((r) => setTimeout(r, 300));

async function hovered(p, id) {
  await p.hoverCenter('#' + id);
  await settle();
  const colour = await bg(p, id);
  await p.hoverCenter('#away');
  await settle();
  return colour;
}

test('an inert row does not answer the pointer, and a striped one keeps its stripe', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    const restOdd = await bg(p, 'inert-odd');
    const restEven = await bg(p, 'inert-even');
    assert.notEqual(restOdd, restEven, 'the table is striped, or this proves nothing');
    assert.equal(await hovered(p, 'inert-odd'), restOdd);
    assert.equal(await hovered(p, 'inert-even'), restEven, 'hover must not wipe the stripe');
  });
});

test('an activatable row still takes the hover tint', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    assert.equal(await hovered(p, 'act'), await bg(p, 'probe-hover'));
  });
});

test('a row whose only action is a button gets no tint, and the button keeps its own hover', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    const rest = await bg(p, 'btn-row');
    assert.equal(await bg(p, 'row-btn'), await bg(p, 'probe-surface'), 'the button rests on the surface');

    await p.hoverCenter('#btn-row-text');
    await settle();
    assert.equal(await bg(p, 'btn-row'), rest, 'row click is off, so the row must not promise one');

    await p.hoverCenter('#row-btn');
    assert.ok(await p.waitFor(`getComputedStyle(document.getElementById('row-btn')).backgroundColor
      === getComputedStyle(document.getElementById('probe-hover')).backgroundColor`),
    'the button inside the row still answers its own hover');
    await settle();
    assert.equal(await bg(p, 'btn-row'), rest, 'and the row under the button stays at rest');
  });
});

test('a frozen cell in an inert row stays opaque', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    await p.hoverCenter('#frozen-row td:last-child');
    await settle();
    assert.equal(await bg(p, 'freeze-cell'), await bg(p, 'probe-surface'),
      'transparent would let the scrolled cells show through it');
  });
});

test('--hover-all tints every row again, the stripe and the frozen cell included', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    const tint = await bg(p, 'probe-hover');
    assert.equal(await hovered(p, 'all-odd'), tint);
    assert.equal(await hovered(p, 'all-even'), tint, 'hover outranks the stripe, as in 3.x');
    await p.hoverCenter('#all-frozen-row td:last-child');
    await settle();
    assert.equal(await bg(p, 'all-freeze-cell'), tint, 'the frozen cell bands with its row');
  });
});

test('a nested table starts fresh: --hover-all and an activatable row answer, the inert outer row still does not', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    const tint = await bg(p, 'probe-hover');
    const restOuter = await bg(p, 'outer-row');
    assert.equal(await hovered(p, 'nest-all-row'), tint, 'a --hover-all table nested in an inert row');
    assert.equal(await hovered(p, 'nest-act-row'), tint, 'an activatable row nested in an inert row');
    await p.hoverCenter('#outer-text');
    await settle();
    assert.equal(await bg(p, 'outer-row'), restOuter, 'the outer inert row still ignores the pointer');
  });
});

/* The wrappers render the class; the stylesheet does the rest. Proven per stack, since Vue and React
   are two implementations of one contract. */
async function assertWrapperHover(fixtureName) {
  await withPage(fixture(fixtureName), async (p) => {
    assert.ok(await p.waitFor(`!!document.querySelector('#plain tbody tr') && !!document.querySelector('#all tbody tr')`),
      'both tables to mount');
    const cls = (id) => p.evalJS(`[...document.querySelector('#${id} table').classList].join(' ')`);
    assert.doesNotMatch(await cls('plain'), /fdy-table--hover-(all|actionable)/, 'the default renders no hover modifier');
    assert.match(await cls('all'), /\bfdy-table--hover-all\b/, '`hoverAll` reaches the table as the class the stylesheet reads');

    const rowBg = (id) => p.evalJS(`getComputedStyle(document.querySelector('#${id} tbody tr')).backgroundColor`);
    const rest = await rowBg('plain');
    await p.hoverCenter('#plain tbody tr td');
    await settle();
    assert.equal(await rowBg('plain'), rest, 'a row with no activation does not answer the pointer');
    await p.hoverCenter('#all tbody tr td');
    await settle();
    assert.equal(await rowBg('all'), await bg(p, 'probe-hover'), 'under hoverAll it does');
  });
}

test('Vue FdyTable: no hover modifier by default, hoverAll renders .fdy-table--hover-all', { skip }, async () => {
  await assertWrapperHover('vue-table-hover.html');
});

test('React FdyTable: no hover modifier by default, hoverAll renders .fdy-table--hover-all', { skip }, async () => {
  await assertWrapperHover('react-table-hover.html');
});
