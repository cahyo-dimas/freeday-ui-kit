/* Browser regression spec, `.fdy-stat__meta` as text (#130). Run via `npm run test:browser`.
 * The meta line was a flex row, so every <span> and every text run between them became its own
 * flex item: in an 11rem stat "189.6 M against 30 M, over by 159.6 M" stacked into columns, and
 * each number broke inside itself. It is a line of text and wraps like one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-stat-meta.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const box = async (p, id) => JSON.parse(await p.evalJS(`JSON.stringify(document.getElementById('${id}').getBoundingClientRect())`));

test('mixed text in the meta line flows as one sentence and stays inside the stat', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const meta = await box(p, 'meta');
    const lineHeight = parseFloat(await p.evalJS(`getComputedStyle(document.getElementById('meta')).lineHeight`));
    for (const id of ['n1', 'n2', 'n3']) {
      const n = await box(p, id);
      assert.ok(n.left >= meta.left - 0.5 && n.right <= meta.right + 0.5,
        `#${id} runs ${n.left}-${n.right}px, outside the meta line at ${meta.left}-${meta.right}px`);
      assert.ok(n.height <= lineHeight + 0.5, `#${id} is ${n.height}px tall, more than one ${lineHeight}px line: it broke inside itself`);
    }
    assert.equal((await box(p, 'n1')).top, (await box(p, 'n2')).top, 'the first two numbers share a line, as words in a sentence do');
  });
});

test('an icon in the meta line sits on the text line and keeps a gap to the text after it', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const glyph = await box(p, 'glyph');
    const line = await box(p, 'icon');
    assert.ok(glyph.top >= line.top - 0.5 && glyph.bottom <= line.bottom + 0.5,
      `the icon (${glyph.top}-${glyph.bottom}px) sits inside its one-line meta (${line.top}-${line.bottom}px)`);
    /* The fixture has no whitespace between the icon and the text, as a framework renders it. */
    const text = await box(p, 'icontext');
    assert.ok(text.left - glyph.right >= 4 - 0.5,
      `the icon ends at ${glyph.right}px and its text starts at ${text.left}px: under the 4px --space-1 gap`);
  });
});
