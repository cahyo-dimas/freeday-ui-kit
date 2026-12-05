/* Browser regression spec, level components (#134): `.fdy-status`, `.fdy-icon-chip`, `.fdy-meter` and the
 * stat's status and meter slots. Run via `npm run test:browser`. Every colour is compared against a
 * reference painted straight from its token, in the light and the dark theme. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-level.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const css = (p, id, prop, pseudo) => p.evalJS(`getComputedStyle(document.getElementById('${id}')${pseudo ? `, '${pseudo}'` : ''})['${prop}']`);
const box = async (p, id) => JSON.parse(await p.evalJS(`JSON.stringify(document.getElementById('${id}').getBoundingClientRect())`));
const LEVELS = ['success', 'warning', 'danger', 'info'];
const THEMES = ['light', 'dark'];
const theme = (p, t) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${t}'), true`);

test('status dot: neutral and every level take their token colour, in both themes', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const t of THEMES) {
      await theme(p, t);
      assert.equal(await css(p, 's-neutral', 'backgroundColor', '::before'), await css(p, 'r-subtle', 'backgroundColor'), `${t}: neutral dot`);
      for (const l of LEVELS) {
        assert.equal(await css(p, `s-${l}`, 'backgroundColor', '::before'), await css(p, `r-${l}`, 'backgroundColor'), `${t}: ${l} dot`);
      }
    }
  });
});

test('status text keeps its parent colour', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 's-inherit', 'color'), await css(p, 'r-muted', 'color'));
  });
});

test('icon chip: soft background and strong glyph per level, surface-3 and muted for neutral, in both themes', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const t of THEMES) {
      await theme(p, t);
      assert.equal(await css(p, 'c-neutral', 'backgroundColor'), await css(p, 'r-surface-3', 'backgroundColor'), `${t}: neutral chip background`);
      assert.equal(await css(p, 'c-neutral', 'color'), await css(p, 'r-surface-3', 'color'), `${t}: neutral chip glyph`);
      for (const l of LEVELS) {
        assert.equal(await css(p, `c-${l}`, 'backgroundColor'), await css(p, `r-soft-${l}`, 'backgroundColor'), `${t}: ${l} chip background`);
        assert.equal(await css(p, `c-${l}`, 'color'), await css(p, `r-soft-${l}`, 'color'), `${t}: ${l} chip glyph`);
      }
    }
  });
});

test('icon chip sizes: 24px default, --sm 20px, --lg 32px, the token sets the default, compact is smaller', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const w = async (id) => (await box(p, id)).width;
    assert.equal(await w('c-neutral'), 24);
    assert.equal(await w('c-sm'), 20);
    assert.equal(await w('c-lg'), 32);
    assert.equal(await w('c-token'), 22);
    assert.ok(await w('c-compact') < 24, 'the compact spacing scale makes the chip smaller');
    assert.equal(await w('c-neutral'), (await box(p, 'c-neutral')).height, 'a circle');
  });
});

test('meter parts: neutral and every level take their token colour, widths follow --fdy-meter-part', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const t of THEMES) {
      await theme(p, t);
      assert.equal(await css(p, 'p-neutral', 'backgroundColor'), await css(p, 'r-border-strong', 'backgroundColor'), `${t}: neutral part`);
      for (const l of LEVELS) {
        assert.equal(await css(p, `p-${l}`, 'backgroundColor'), await css(p, `r-${l}`, 'backgroundColor'), `${t}: ${l} part`);
      }
    }
    const m = await box(p, 'm');
    assert.ok(Math.abs((await box(p, 'p-neutral')).width - m.width * 0.5) <= 0.5, '50% of the meter');
    assert.ok(Math.abs((await box(p, 'p-danger')).width - m.width * 0.25) <= 0.5, '25% of the meter');
  });
});

test('meter parts past 100% are clipped inside the meter', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const m = await box(p, 'm3');
    const b = await box(p, 'p-b');
    assert.ok(b.right > m.right, 'the second part overflows the meter box');
    const hit = await p.evalJS(`(() => { const e = document.elementFromPoint(${Math.round(m.right + 4)}, ${Math.round(m.top + m.height / 2)}); return e ? e.id : null; })()`);
    assert.notEqual(hit, 'p-b', 'nothing of the part is drawn outside the meter');
  });
});

test('stat slots: the status line sits on the boxed tile floor, the meter is spaced from the meta above it', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const tall = await box(p, 'st-tall');
    const short = await box(p, 'st-short');
    assert.ok(Math.abs(tall.bottom - short.bottom) <= 0.5, `status lines end at ${tall.bottom} and ${short.bottom}`);
    assert.notEqual(await css(p, 'sm', 'marginTop'), '0px', '.fdy-stat__meter adds space above the meter');
  });
});
