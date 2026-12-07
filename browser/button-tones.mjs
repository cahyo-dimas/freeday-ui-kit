/* Browser regression spec: the neutral and success buttons (#140, #139) and a raster mark in the app
 * bar brand (#138). Run via `npm run test:browser`.
 * The fixture is the reporting app's own setup: data-primary="amber" with data-primary-fill="deep",
 * where every button that reads a primary token turns brown-gold. Colours are compared as computed
 * values against the token resolved in the same scope, so a palette or theme change cannot hide. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

/* A colour token resolved by the engine: a probe paints it, the computed rgb() is the answer. */
const TOKEN = (name) => `(() => { const d = document.createElement('div'); d.style.color = 'var(${name})';
  document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })()`;
const STYLE = (id, prop) => `getComputedStyle(document.getElementById('${id}'))[${JSON.stringify(prop)}]`;
const style = (p, id, prop) => p.evalJS(STYLE(id, prop));
const token = (p, name) => p.evalJS(TOKEN(name));
const settles = (p, id, prop, name) => p.waitFor(`${STYLE(id, prop)} === ${TOKEN(name)}`);
const setTheme = (p, theme) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}'), true`);
const setPrimary = (p, name) => p.evalJS(`document.documentElement.setAttribute('data-primary', '${name}'), true`);

for (const theme of ['light', 'dark']) {
  test(`neutral (${theme}): surface-3 fill, text ink, no edge or shadow, whatever the palette`, { skip }, async () => {
    await withPage(fixture('button-tones.html'), async (p) => {
      await setTheme(p, theme);
      await settles(p, 'neutral', 'backgroundColor', '--color-surface-3');
      assert.equal(await style(p, 'neutral', 'color'), await token(p, '--color-text'));
      assert.equal(await style(p, 'neutral', 'borderTopColor'), 'rgba(0, 0, 0, 0)');
      assert.equal(await style(p, 'neutral', 'boxShadow'), 'none');
      assert.equal(await style(p, 'neutral', 'backgroundImage'), 'none', 'no veil gradient from the solid button');
      assert.notEqual(await style(p, 'neutral', 'color'), await token(p, '--color-primary-strong'));
      const amber = [await style(p, 'neutral', 'backgroundColor'), await style(p, 'neutral', 'color')];
      await setPrimary(p, 'azure');
      await p.evalJS('document.documentElement.removeAttribute("data-primary-fill"), true');
      assert.deepEqual([await style(p, 'neutral', 'backgroundColor'), await style(p, 'neutral', 'color')], amber,
        'the same grey under azure without deep as under amber with it');
    });
  });

  test(`neutral (${theme}): a real hover and aria-pressed both move off the rest fill, and pressed stays grey`, { skip }, async () => {
    await withPage(fixture('button-tones.html'), async (p) => {
      await setTheme(p, theme);
      await settles(p, 'neutral', 'backgroundColor', '--color-surface-3');
      const rest = await style(p, 'neutral', 'backgroundColor');
      await p.hoverCenter('#neutral');
      await settles(p, 'neutral', 'backgroundColor', '--color-border-strong');
      assert.notEqual(await style(p, 'neutral', 'backgroundColor'), rest, 'hover must be visible in this theme');
      assert.equal(await style(p, 'neutral-pressed', 'backgroundColor'), await token(p, '--color-border-strong'));
      assert.equal(await style(p, 'neutral-pressed', 'color'), await token(p, '--color-text'));
      assert.notEqual(await style(p, 'neutral-pressed', 'backgroundColor'), await token(p, '--color-primary'),
        'the base pressed rule must not repaint it primary');
    });
  });

  test(`success (${theme}): solid, ghost, text and pressed read the success roles, never primary`, { skip }, async () => {
    await withPage(fixture('button-tones.html'), async (p) => {
      await setTheme(p, theme);
      await settles(p, 'success', 'backgroundColor', '--color-success-btn');
      assert.equal(await style(p, 'success', 'color'), await token(p, '--color-on-success'));
      assert.notEqual(await style(p, 'success', 'backgroundColor'), await token(p, '--color-primary'));
      assert.equal(await style(p, 'success-ghost', 'color'), await token(p, '--color-success-strong'));
      assert.equal(await style(p, 'success-ghost', 'backgroundColor'), 'rgba(0, 0, 0, 0)');
      assert.equal(await style(p, 'success-text', 'color'), await token(p, '--color-success-strong'));
      assert.equal(await style(p, 'success-pressed', 'backgroundColor'), await token(p, '--color-success-btn'));
      assert.equal(await style(p, 'success-pressed', 'color'), await token(p, '--color-on-success'));
      await p.hoverCenter('#success-ghost');
      await settles(p, 'success-ghost', 'backgroundColor', '--color-success-soft');
    });
  });
}

test('app bar brand: a raster mark takes the svg mark\'s height and keeps its own aspect ratio', { skip }, async () => {
  await withPage(fixture('button-tones.html'), async (p) => {
    await p.waitFor('document.getElementById("mark").complete');
    const box = JSON.parse(await p.evalJS(`JSON.stringify((() => { const r = document.getElementById('mark').getBoundingClientRect();
      return { w: r.width, h: r.height, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) }; })())`));
    assert.equal(box.h, 1.5 * box.rem, 'height is 1.5rem, the svg mark\'s height');
    assert.ok(Math.abs(box.w - box.h * 1.37) < 0.5, `width follows the 1.37:1 ratio, got ${box.w} x ${box.h}`);
  });
});
