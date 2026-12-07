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

/* #143: the shell's brand mark sized only an svg, so an <img> in it showed at its intrinsic size and spilled
   out of the 1.5rem box. It now matches the app bar (#138): 1.5rem tall at its own width, and the box hugs it. */
test('shell brand: a raster mark is 1.5rem tall at its own ratio, the box hugs it, an svg mark stays square', { skip }, async () => {
  await withPage(fixture('button-tones.html'), async (p) => {
    await p.waitFor('document.getElementById("shell-mark").complete');
    const box = (id) => `(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return { w: r.width, h: r.height }; })()`;
    const m = JSON.parse(await p.evalJS(`JSON.stringify({ img: ${box('shell-mark')}, wrap: ${box('shell-wrap')}, svg: ${box('shell-svg')},
      rem: parseFloat(getComputedStyle(document.documentElement).fontSize) })`));
    assert.equal(m.img.h, 1.5 * m.rem, 'height is 1.5rem, the svg mark\'s height');
    assert.ok(Math.abs(m.img.w - m.img.h * 1.37) < 0.5, `width follows the 1.37:1 ratio, got ${m.img.w} x ${m.img.h}`);
    assert.equal(m.wrap.w, m.img.w, 'the mark box takes the image\'s width');
    assert.equal(m.wrap.h, m.img.h, 'and its height');
    assert.deepEqual(m.svg, { w: 1.5 * m.rem, h: 1.5 * m.rem }, 'an svg mark is still 1.5rem square');
  });
});

/* #141: the solid primary's gradient veil ran toward a DARK label and took it under AA. Measured on
   screen: the pixel just below the label's text (rest, where the veil grows downward) and just above
   it (pressed, where it grows from the top), against the label's own computed colour, on the ten
   palette and theme pairs that failed. */
const lum = ({ r, g, b }) => [r, g, b].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
  .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const rgbOf = (s) => { const m = s.match(/rgba?\((\d+), (\d+), (\d+)/); return { r: +m[1], g: +m[2], b: +m[3] }; };
const DARK_INK = [['sky', 'dark'], ['blue', 'dark'], ['purple', 'dark'], ['fuchsia', 'dark'], ['pink', 'dark'], ['rose', 'dark'],
  ['orange', 'light'], ['emerald', 'light'], ['teal', 'light'], ['cyan', 'light']];

test('primary label clears AA beside its text at rest and pressed, on every dark-ink palette (#141)', { skip }, async () => {
  await withPage(fixture('button-tones.html'), async (p) => {
    await p.evalJS('document.documentElement.removeAttribute("data-primary-fill"), true');
    const fails = [];
    for (const [palette, theme] of DARK_INK) {
      await setPrimary(p, palette);
      await setTheme(p, theme);
      for (const id of ['primary', 'primary-pressed']) await settles(p, id, 'backgroundColor', '--color-primary');
      await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
      for (const [id, edge] of [['primary', 'below'], ['primary-pressed', 'above']]) {
        const at = JSON.parse(await p.evalJS(`JSON.stringify((() => { const b = document.getElementById('${id}');
          const range = document.createRange(); range.selectNodeContents(b); const t = range.getBoundingClientRect();
          return { x: Math.round(t.left + t.width / 2), y: Math.round(${edge === 'below' ? 't.bottom + 1' : 't.top - 2'}) }; })())`));
        const bg = await p.pixelAt(at.x, at.y);
        const ink = rgbOf(await style(p, id, 'color'));
        const r = contrast(bg, ink);
        if (r < 4.5) fails.push(`${palette} ${theme} ${id} ${edge} the label: ${r.toFixed(2)}`);
      }
    }
    assert.deepEqual(fails, []);
  });
});
