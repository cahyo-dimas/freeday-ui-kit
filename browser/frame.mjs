/* Browser regression spec, `.fdy-frame` and `.fdy-appbar--framed` (#132). Run via
 * `npm run test:browser`. A top-nav app caps its content and centres it; the app bar has to line its
 * brand and actions up with that content at every width while its own background runs edge to edge.
 * Both classes compute the same content box, min(W - 2 x gutter, max), from the same two tokens. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-frame.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const box = async (p, id) => JSON.parse(await p.evalJS(`JSON.stringify(document.getElementById('${id}').getBoundingClientRect())`));
const width = async (p) => Number(await p.evalJS('document.documentElement.clientWidth'));
const addStyle = (p, css) => p.evalJS(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s); return true; })()`);
const SIZES = [[390, 800], [1440, 900], [1920, 1000]];

const assertAligned = async (p, label) => {
  const brand = await box(p, 'brand');
  const actions = await box(p, 'actions');
  const content = await box(p, 'content');
  assert.ok(Math.abs(brand.left - content.left) <= 0.5, `${label}: brand starts at ${brand.left}px, the content at ${content.left}px`);
  assert.ok(Math.abs(actions.right - content.right) <= 0.5, `${label}: actions end at ${actions.right}px, the content at ${content.right}px`);
  return content;
};

test('brand and actions line up with the framed content at 390, 1440 and 1920px', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const [w, h] of SIZES) {
      await p.setViewport(w, h);
      await assertAligned(p, `${w}px`);
    }
  });
});

test('the defaults: content at most 90rem, gutter --space-8, and --space-5 on a phone', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await p.setViewport(1920, 1000);
    const wide = await box(p, 'content');
    assert.ok(Math.abs(wide.width - 1440) <= 0.5, `at 1920px the content is ${wide.width}px wide, 90rem is 1440px`);
    await p.setViewport(1440, 900);
    const desk = await box(p, 'content');
    assert.ok(Math.abs(desk.left - 32) <= 0.5, `at 1440px the gutter is ${desk.left}px, --space-8 is 32px`);
    await p.setViewport(390, 800);
    const phone = await box(p, 'content');
    assert.ok(Math.abs(phone.left - 20) <= 0.5, `at 390px the gutter is ${phone.left}px, --space-5 is 20px`);
  });
});

test('the app bar itself stays full bleed', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await p.setViewport(1920, 1000);
    const bar = await box(p, 'bar');
    const w = await width(p);
    assert.ok(Math.abs(bar.left) <= 0.5 && Math.abs(bar.right - w) <= 0.5, `the bar runs ${bar.left}-${bar.right}px, the page 0-${w}px`);
  });
});

test('--fdy-frame-max on :root moves the content and the bar together', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await p.setViewport(1920, 1000);
    await addStyle(p, ':root{--fdy-frame-max:92rem}');
    const content = await assertAligned(p, '92rem at 1920px');
    assert.ok(Math.abs(content.width - 1472) <= 0.5, `the content is ${content.width}px wide, 92rem is 1472px`);
  });
});

test('a --fdy-frame-gutter an app sets applies at every width, phones included', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await addStyle(p, ':root{--fdy-frame-gutter:24px}');
    for (const [w, h] of [[1440, 900], [390, 800]]) {
      await p.setViewport(w, h);
      const content = await assertAligned(p, `24px gutter at ${w}px`);
      assert.ok(Math.abs(content.left - 24) <= 0.5, `at ${w}px the gutter is ${content.left}px, the app set 24px`);
    }
  });
});

test('an app rule on .fdy-appbar padding loaded after the kit does not undo the frame', { skip }, async () => {
  await withPage(fixture, async (p) => {
    await p.setViewport(1920, 1000);
    await addStyle(p, '.fdy-appbar{padding:0 16px}');
    await assertAligned(p, 'after an app .fdy-appbar rule');
  });
});
