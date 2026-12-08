/* Browser regression spec: the page header wraps on a threshold and lines its actions up on the
 * field baseline (#147). Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * Before 4.1.0 the heading's flex basis was its own content, a description up to 62ch, so the
 * actions dropped to their own line on any pane narrower than text plus actions, and the actions
 * were centred, so a labelled field sat half a label-height above the button beside it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-page-header.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const ready = (p) => p.waitFor('document.readyState === "complete" && typeof window.box === "function"');
const box = async (p, id) => JSON.parse(await p.evalJS(`JSON.stringify(window.box(${JSON.stringify(id)}))`));

test('at 800px a two-sentence description keeps the actions on its line, --space-6 apart', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    const heading = await box(p, 'heading');
    const actions = await box(p, 'actions');
    assert.ok(actions.top < heading.bottom,
      `the actions wrapped under the heading: actions.top ${actions.top}, heading.bottom ${heading.bottom}`);
    assert.equal(Math.round(actions.left - heading.right), 24, 'the column gap is --space-6 (24px)');
  });
});

test('a labelled field and a button in the actions share a bottom edge', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    const input = await box(p, 'q');
    const button = await box(p, 'new');
    assert.ok(Math.abs(input.bottom - button.bottom) <= 1,
      `input bottom ${input.bottom} and button bottom ${button.bottom} must line up`);
  });
});

test('a 300px pane wraps the actions under the heading without overflowing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    await p.evalJS('window.setPane(300)');
    await p.waitFor(`Math.round(document.getElementById('pane').getBoundingClientRect().width) === 300`);
    const overflow = await p.evalJS(`(() => { const h = document.getElementById('header'); return h.scrollWidth - h.clientWidth; })()`);
    assert.equal(overflow, 0, 'the header must not overflow its pane');
    const heading = await box(p, 'heading');
    const actions = await box(p, 'actions');
    assert.ok(actions.top >= heading.bottom, 'on a narrow pane the actions take their own line');
    assert.ok(actions.width <= 300, `the actions shrink to the pane, got ${actions.width}`);
  });
});

test('--fdy-page-heading-min moves the threshold, and the stacked gap is --space-3', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('header').style.setProperty('--fdy-page-heading-min', '40rem')`);
    await p.waitFor(`document.getElementById('actions').getBoundingClientRect().top >= document.getElementById('heading').getBoundingClientRect().bottom`);
    const heading = await box(p, 'heading');
    const actions = await box(p, 'actions');
    assert.equal(Math.round(actions.top - heading.bottom), 12, 'the row gap is --space-3 (12px)');
  });
});
