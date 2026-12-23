/* Browser regression spec: a rail hidden by the kit's own display utilities is not present (4.8.0). Run via
 * `npm run test:browser`; auto-skips without Chrome.
 *
 * .fdy-page__columns picks its tracks by which rails are present. A rail with .fdy-hide-below-lg is
 * display:none between md and lg, and used to keep its track anyway: the register beside a hidden detail
 * pane got two thirds of the width and the last third stayed empty. Where the rail shows, nothing changes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-page-columns-hidden.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const READY = `document.readyState === 'complete' && !!document.getElementById('both-aside')`;

const width = (p, id) => p.evalJS(`document.getElementById('${id}').getBoundingClientRect().width`);
const shown = (p, id) => p.evalJS(`document.getElementById('${id}').getClientRects().length > 0`);
/** Main takes about two thirds of a two-track 2fr / 1fr split, its aside the rest. */
async function assertSplit(p, main, aside, label) {
  const [m, a] = [await width(p, main), await width(p, aside)];
  assert.equal(await shown(p, aside), true, `${label}: the aside shows`);
  assert.ok(m > a * 1.7 && m < a * 2.3, `${label}: main about twice the aside, got ${m} vs ${a}`);
}

test('between md and lg an aside hidden below lg gives its track back; one with no utility keeps it', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(READY);
    assert.equal(await shown(p, 'hidden-aside'), false, 'the utility hides the aside at 1000px');
    const [main, cols] = [await width(p, 'hidden-main'), await width(p, 'hidden')];
    assert.ok(Math.abs(main - cols) < 1, `main fills the columns, got ${main} of ${cols}`);
    await assertSplit(p, 'plain-main', 'plain-aside', 'no utility at 1000px');
    assert.deepEqual(p.errors, []);
  });
});

test('from lg the hidden-below-lg aside shows and the 2fr / 1fr split holds, with or without the utility', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.setViewport(1280, 900);
    await p.waitFor(READY);
    await assertSplit(p, 'hidden-main', 'hidden-aside', 'hide-below-lg at 1280px');
    await assertSplit(p, 'plain-main', 'plain-aside', 'no utility at 1280px');
    assert.deepEqual(p.errors, []);
  });
});

test('a lead hidden below lg gives its track back too, and a lone shown lead stays sticky', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(READY);
    const [main, cols] = [await width(p, 'lead-main'), await width(p, 'lead')];
    assert.ok(Math.abs(main - cols) < 1, `main fills the columns, got ${main} of ${cols}`);
    /* Both rails, the aside hidden: what is left is a lead and a main, 1fr / 3fr, the lead sticky. */
    const [lead, bothMain] = [await width(p, 'both-lead'), await width(p, 'both-main')];
    assert.ok(bothMain > lead * 2.5, `main takes three quarters beside the lead, got ${bothMain} vs ${lead}`);
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('both-lead')).position`), 'sticky',
      'with the aside hidden the lead is alone in its column, so it sticks');
    assert.deepEqual(p.errors, []);
  });
});

test('a consumer override of the same single-class specificity placed after the kit still wins, shown aside or not', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    /* .my-screen .fdy-page__columns is (0,2,0), the weight of the kit's rule before the exclusion lists. */
    await p.evalJS(`(() => { const s = document.createElement('style');
      s.textContent = '.my-screen .fdy-page__columns{grid-template-columns:minmax(0,1fr) minmax(0,1fr);}';
      document.head.appendChild(s); document.body.classList.add('my-screen'); })()`);
    for (const vw of [1000, 1280]) {
      await p.setViewport(vw, 900);
      const [m, a] = [await width(p, 'plain-main'), await width(p, 'plain-aside')];
      assert.ok(Math.abs(m - a) < 12, `at ${vw}px the override gives two equal tracks (the rail pads 8px past its track), got ${m} vs ${a}`);
    }
    assert.deepEqual(p.errors, []);
  });
});

test('from lg an aside hidden above lg gives its track back; .fdy-hidden does at every width', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    await p.evalJS(`(() => {
      document.getElementById('plain-aside').classList.add('fdy-hide-above-lg');
      document.getElementById('hidden-aside').classList.remove('fdy-hide-below-lg');
      document.getElementById('hidden-aside').classList.add('fdy-hidden'); })()`);
    for (const vw of [1000, 1280]) {
      await p.setViewport(vw, 900);
      assert.equal(await shown(p, 'hidden-aside'), false, `.fdy-hidden hides the aside at ${vw}px`);
      const [hm, hc] = [await width(p, 'hidden-main'), await width(p, 'hidden')];
      assert.ok(Math.abs(hm - hc) < 1, `.fdy-hidden at ${vw}px: main fills the columns, got ${hm} of ${hc}`);
    }
    await p.setViewport(1280, 900);
    assert.equal(await shown(p, 'plain-aside'), false, 'hide-above-lg hides the aside at 1280px');
    const [m, c] = [await width(p, 'plain-main'), await width(p, 'plain')];
    assert.ok(Math.abs(m - c) < 1, `hide-above-lg at 1280px: main fills the columns, got ${m} of ${c}`);
    assert.deepEqual(p.errors, []);
  });
});
