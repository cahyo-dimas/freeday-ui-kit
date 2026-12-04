/* Browser regression spec for notes #135 and #136. Run via `npm run test:browser`.
 * #135: the size of `.fdy-stat__value` comes from one token, `--fdy-stat-value-size`, which is the
 * upper bound of the fluid size inside `.fdy-stats` and the size of a standalone stat. Before it, the
 * fluid rule's (0,4,0) selector could only be beaten by a selector at least as heavy.
 * #136: `.fdy-link` on a `<button>` (a "Back" control that changes app state and has no URL) looks like
 * a text link: no button box, flush with the text below it, underlined. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-notes-135-136.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const css = (p, id, prop) => p.evalJS(`getComputedStyle(document.getElementById('${id}'))['${prop}']`);
const box = async (p, id) => JSON.parse(await p.evalJS(`JSON.stringify(document.getElementById('${id}').getBoundingClientRect())`));

test('#135: the default stat value in a wide grid still reaches --text-3xl', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 'v0', 'fontSize'), await css(p, 'x3', 'fontSize'));
  });
});

test('#135: --fdy-stat-value-size caps the value inside .fdy-stats', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 'v1', 'fontSize'), await css(p, 'xl', 'fontSize'), 'capped at --text-xl');
  });
});

test('#135: a size smaller than --text-xl is honoured, the floor follows it down', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 'v2', 'fontSize'), await css(p, 'lg', 'fontSize'), 'clamp() with a floor above the ceiling would keep --text-xl');
  });
});

test('#135: a standalone .fdy-stat takes the token as its size', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 'v3', 'fontSize'), await css(p, 'xl', 'fontSize'));
  });
});

test('#136: a <button class="fdy-link"> has no button box and lines up with the text below it', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const [prop, want] of [['paddingLeft', '0px'], ['paddingTop', '0px'], ['borderTopWidth', '0px'], ['backgroundColor', 'rgba(0, 0, 0, 0)'], ['cursor', 'pointer']]) {
      assert.equal(await css(p, 'back', prop), want, `${prop}`);
    }
    assert.match(await css(p, 'back', 'textDecorationLine'), /underline/, 'underlined at rest, like a link');
    const back = await box(p, 'back');
    const title = await box(p, 'title');
    assert.ok(Math.abs(back.left - title.left) <= 0.5, `the button starts at ${back.left}px, the title at ${title.left}px`);
    assert.equal(await css(p, 'back', 'fontFamily'), await p.evalJS(`getComputedStyle(document.body).fontFamily`), 'the text font, not the UA button font');
  });
});

test('#135: with the token unset a narrow tile still shrinks the value to --text-xl (#020)', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 'v4', 'fontSize'), await css(p, 'xl', 'fontSize'));
  });
});

test('#136: a disabled <button class="fdy-link"> reads as disabled', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 'off', 'cursor'), 'not-allowed');
    assert.equal(await css(p, 'off', 'opacity'), '0.5');
  });
});
