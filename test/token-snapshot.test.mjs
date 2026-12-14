/* The default output does not move. Captured from 3.20.0 before the neutral axis existed: every
 * value a consumer could observe without data-neutral, in light and dark, soft and glass, and
 * what each primary palette changes. New tokens are allowed in the soft/glass maps; a palette's
 * diff must match exactly, and a captured token that resolves to anything else is a regression
 * for every app that never opted in. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTokensCss } from '../tokens/build.mjs';
import { snapshot } from './token-scopes.mjs';

const tokens = JSON.parse(readFileSync(new URL('../tokens/tokens.json', import.meta.url), 'utf8'));
const expected = JSON.parse(readFileSync(new URL('./fixtures/tokens-3.20.0.json', import.meta.url), 'utf8'));
const actual = snapshot(buildTokensCss(tokens), Object.keys(expected.palettes));

/* Tier-1 channel triples that stop being emitted in 3.21.0, when every semantic asks for
   {neutral.N.rgb} instead of {slate.N.rgb}. Primitives are not public API (USAGE.md lists the
   semantic triples that ship), no component reads these, and CHANGELOG 3.21.0 names them. Nothing
   else may leave. */
const RETIRED = new Set(['--slate-0-rgb', '--slate-900-rgb', '--slate-950-rgb']);

for (const style of ['soft', 'glass']) {
  for (const theme of ['light', 'dark']) {
    test(`3.20.0 values hold: ${style} ${theme}`, () => {
      const was = expected[style][theme];
      assert.ok(Object.keys(was).length > 300, 'the fixture holds almost nothing, it was captured wrong');
      const moved = Object.keys(was)
        .filter((k) => !RETIRED.has(k))
        .filter((k) => actual[style][theme][k] !== was[k])
        .map((k) => `${k}: ${was[k]} -> ${actual[style][theme][k]}`);
      assert.deepEqual(moved, [], `default output changed:\n  ${moved.join('\n  ')}`);
    });
  }
}

/* Owner-approved value changes since 3.20.0, one line each. Noir's dark primary-soft is a 16% wash
   of neutral-50 since #128: the 20% wash measured 4.05:1 for muted text on a current or selected row,
   and an opaque neutral-800 matched surface-3, the highlight of every option and menu item. Noir's
   light primary-soft is a 14% wash of neutral-900 for the same reason: its primary-50 was neutral-100,
   which is light surface-3, so a selected and a highlighted option were the same colour. */
const changedSince320 = { noir: { light: { '--color-primary-soft': 'rgba(23,27,38, .14)' }, dark: { '--color-primary-soft': 'rgba(247,248,250, .16)' } } };

for (const palette of Object.keys(expected.palettes)) {
  test(`3.20.0 values hold: palette ${palette}`, () => {
    /* --primary-700-rgb: added in 3.22.0 for data-primary-fill="deep"; nothing reads it without
       that attribute. --color-primary-veil and its -rgb: added in 3.38.0 (#141); the veil follows the
       label ink, so a dark-ink palette states white where the default states black. Owner-approved
       exceptions; no other key may be added. */
    const ADDED = new Set(['--primary-700-rgb', '--color-primary-veil', '--color-primary-veil-rgb']);
    const strip = (m) => Object.fromEntries(Object.entries(m).filter(([k]) => !ADDED.has(k)));
    const want = expected.palettes[palette];
    const changed = changedSince320[palette] ?? {};
    assert.deepEqual(
      { light: strip(actual.palettes[palette].light), dark: strip(actual.palettes[palette].dark) },
      { light: { ...want.light, ...changed.light }, dark: { ...want.dark, ...changed.dark } },
    );
  });
}