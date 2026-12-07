/* Browser regression spec: the 4.0.0 quiet defaults (#145). Run via `npm run test:browser`.
 * The accent marks the one primary action, the current nav item, focus and a pressed toggle. A ghost
 * button reads no primary token unless it carries --primary. Every colour is compared with the
 * token the engine resolves in the same scope, in the light and the dark theme, and every hover is a
 * real CDP pointer move. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'quiet-defaults.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const THEMES = ['light', 'dark'];

/* Any colour expression resolved by the engine: a probe paints it, the computed rgb() is the answer. */
const PAINT = (expr) => `(() => { const d = document.createElement('div'); d.style.color = ${JSON.stringify(expr)};
  document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })()`;
const TOKEN = (name) => PAINT(`var(${name})`);
const STYLE = (id, prop) => `getComputedStyle(document.getElementById('${id}'))[${JSON.stringify(prop)}]`;
const style = (p, id, prop) => p.evalJS(STYLE(id, prop));
const token = (p, name) => p.evalJS(TOKEN(name));
const paint = (p, expr) => p.evalJS(PAINT(expr));
/* The button transitions its background, so a read waits for the value instead of sleeping. */
const settles = async (p, id, prop, name) => {
  assert.ok(await p.waitFor(`${STYLE(id, prop)} === ${TOKEN(name)}`),
    `${id} ${prop} never reached ${name}: got ${await style(p, id, prop)}, want ${await token(p, name)}`);
};
const setTheme = (p, theme) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}'), true`);
const away = (p) => p.hoverCenter('#away');

for (const theme of THEMES) {
  test(`ghost (${theme}): rest inks with the text colour on the surface, edged with border-strong`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost', 'backgroundColor', '--color-surface');
      assert.equal(await style(p, 'ghost', 'color'), await token(p, '--color-text'));
      assert.equal(await style(p, 'ghost', 'borderTopColor'), await token(p, '--color-border-strong'));
      assert.notEqual(await style(p, 'ghost', 'color'), await token(p, '--color-primary-strong'),
        'a ghost is a secondary action and reads no primary token (#145)');
    });
  });

  test(`ghost (${theme}): a real hover moves to surface-2 and keeps the border-strong edge`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost', 'backgroundColor', '--color-surface');
      const rest = await style(p, 'ghost', 'backgroundColor');
      await p.hoverCenter('#ghost');
      await settles(p, 'ghost', 'backgroundColor', '--color-surface-2');
      assert.notEqual(await style(p, 'ghost', 'backgroundColor'), rest, 'the hover must be visible in this theme');
      assert.equal(await style(p, 'ghost', 'borderTopColor'), await token(p, '--color-border-strong'));
      assert.equal(await style(p, 'ghost', 'color'), await token(p, '--color-text'));
    });
  });

  test(`ghost --primary (${theme}): the 3.x accent ghost, at rest and under a real hover`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost-primary', 'backgroundColor', '--color-surface');
      assert.equal(await style(p, 'ghost-primary', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'ghost-primary', 'borderTopColor'), await token(p, '--color-border-strong'));
      await p.hoverCenter('#ghost-primary');
      await settles(p, 'ghost-primary', 'backgroundColor', '--color-primary-soft');
      assert.equal(await style(p, 'ghost-primary', 'borderTopColor'), await token(p, '--color-primary-border'));
      assert.equal(await style(p, 'ghost-primary', 'color'), await token(p, '--color-primary-strong'));
    });
  });

  test(`unchanged (${theme}): ghost danger and success, pressed ghost, app bar ghost, text, solid --primary`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost-pressed', 'backgroundColor', '--color-primary-soft');
      assert.equal(await style(p, 'ghost-pressed', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'ghost-pressed', 'borderTopColor'), await token(p, '--color-primary-border'));
      await p.hoverCenter('#ghost-pressed');
      await settles(p, 'ghost-pressed', 'backgroundColor', '--color-primary-soft');
      assert.equal(await style(p, 'ghost-pressed', 'borderTopColor'), await token(p, '--color-primary-border'),
        'the pressed rule comes after the ghost hover and keeps its accent edge');
      await away(p);
      assert.equal(await style(p, 'ghost-danger', 'color'), await token(p, '--color-danger-strong'));
      assert.equal(await style(p, 'ghost-danger', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'ghost-success', 'color'), await token(p, '--color-success-strong'));
      assert.equal(await style(p, 'ghost-success', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'bar-ghost', 'color'), await token(p, '--color-on-primary'));
      assert.equal(await style(p, 'bar-ghost', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'text', 'color'), await token(p, '--color-primary-strong'),
        'a text button reads as a link and keeps its accent ink');
      for (const prop of ['backgroundColor', 'backgroundImage', 'color', 'boxShadow']) {
        assert.equal(await style(p, 'solid-primary', prop), await style(p, 'solid', prop),
          `--primary on the solid button changes nothing (${prop})`);
      }
    });
  });
  test(`ghost on the primary bar (${theme}): a real hover is a light wash with no edge and no shadow`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      const restEdge = await style(p, 'bar-ghost', 'borderTopColor');
      await p.hoverCenter('#bar-ghost');
      const wash = await paint(p, 'rgba(var(--color-on-primary-rgb), .16)');
      assert.ok(await p.waitFor(`${STYLE('bar-ghost', 'backgroundColor')} === ${JSON.stringify(wash)}`),
        `the hover wash never arrived: got ${await style(p, 'bar-ghost', 'backgroundColor')}, want ${wash}`);
      assert.equal(await style(p, 'bar-ghost', 'borderTopColor'), restEdge, 'the hover grows no edge on the bar');
      assert.equal(await style(p, 'bar-ghost', 'boxShadow'), 'none');
      await away(p);
    });
  });
}

for (const theme of THEMES) {
  test(`ghost --primary on the primary bar (${theme}): renders exactly like the plain bar ghost, at rest and under a real hover`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      const PROPS = ['color', 'backgroundColor', 'borderTopColor', 'boxShadow', 'transform'];
      const read = async (id) => Object.fromEntries(await Promise.all(PROPS.map(async (prop) => [prop, await style(p, id, prop)])));
      const wash = await paint(p, 'rgba(var(--color-on-primary-rgb), .16)');
      const hoverState = async (id) => {
        await p.hoverCenter('#' + id);
        assert.ok(await p.waitFor(`${STYLE(id, 'backgroundColor')} === ${JSON.stringify(wash)}`),
          `${id}: the hover wash never arrived: got ${await style(p, id, 'backgroundColor')}, want ${wash}`);
        const state = await read(id);
        await away(p);
        assert.ok(await p.waitFor(`${STYLE(id, 'backgroundColor')} === ${JSON.stringify(TRANSPARENT)}`));
        return state;
      };
      const rest = await read('bar-ghost-primary');
      assert.deepEqual(rest, await read('bar-ghost'), 'rest');
      assert.equal(rest.color, await token(p, '--color-on-primary'));
      assert.deepEqual(await hoverState('bar-ghost-primary'), await hoverState('bar-ghost'), 'hover');
    });
  });
}

const height = (p, id) => p.evalJS(`document.getElementById('${id}').getBoundingClientRect().height`);

for (const theme of THEMES) {
  test(`badge (${theme}): bare is neutral in the level badge's box; --primary is the 3.x accent`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      assert.equal(await style(p, 'badge', 'backgroundColor'), await token(p, '--color-surface-3'));
      assert.equal(await style(p, 'badge', 'color'), await token(p, '--color-text'));
      assert.equal(await style(p, 'badge', 'borderTopColor'), TRANSPARENT, 'the 1px edge stays, transparent');
      assert.equal(await style(p, 'badge', 'borderTopWidth'), await style(p, 'badge-success', 'borderTopWidth'));
      assert.notEqual(await style(p, 'badge', 'boxShadow'), 'none', 'the badge keeps its shadow');
      assert.equal(await height(p, 'badge'), await height(p, 'badge-success'), 'the same box as a level badge beside it');
      assert.equal(await style(p, 'badge-primary', 'backgroundColor'), await token(p, '--color-primary-soft'));
      assert.equal(await style(p, 'badge-primary', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'badge-primary', 'borderTopColor'), await paint(p, 'rgba(var(--color-primary-rgb), .22)'));
    });
  });

  test(`badge neighbours (${theme}): a level, --outline and the overlay badge are unchanged`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      assert.equal(await style(p, 'badge-success', 'backgroundColor'), await token(p, '--color-success-soft'));
      assert.equal(await style(p, 'badge-success', 'color'), await token(p, '--color-success-strong'));
      assert.equal(await style(p, 'badge-success', 'borderTopColor'), await paint(p, 'rgba(var(--color-success-rgb), .26)'));
      assert.equal(await style(p, 'badge-outline', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'badge-outline', 'color'), await token(p, '--color-text-muted'));
      assert.equal(await style(p, 'badge-outline', 'borderTopColor'), await token(p, '--color-border-strong'));
      assert.equal(await style(p, 'badge-ov', 'backgroundColor'), await token(p, '--color-inverse-surface'));
      assert.equal(await style(p, 'badge-ov', 'color'), await token(p, '--color-inverse-text'));
    });
  });

  test(`avatar (${theme}): bare is neutral; --primary is the 3.x accent; a tone keeps its pair`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      assert.equal(await style(p, 'avatar', 'backgroundColor'), await token(p, '--color-surface-3'));
      assert.equal(await style(p, 'avatar', 'color'), await token(p, '--color-text'));
      assert.equal(await style(p, 'avatar-primary', 'backgroundColor'), await token(p, '--color-primary-soft'));
      assert.equal(await style(p, 'avatar-primary', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'avatar-tone', 'backgroundColor'), await token(p, '--tone-3-bg'));
      assert.equal(await style(p, 'avatar-tone', 'color'), await token(p, '--tone-3-ink'));
    });
  });
}
