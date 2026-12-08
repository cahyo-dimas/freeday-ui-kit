/* Browser regression spec, the flush list and grouped rows (#152). Run via `npm run test:browser`.
 * .fdy-list--flush drops the box (border, radius, surface, clip) so a list can fill a pane that has its
 * own edge; the row dividers live on the rows and stay. A group is a list item holding a header and a
 * nested list named by it; dividers sit above a group that follows another item and between its rows. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-list-flush.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const css = (p, sel, prop) => p.evalJS(`getComputedStyle(document.querySelector('${sel}'))['${prop}']`);
const setTheme = (p, theme) => p.evalJS(`document.documentElement.setAttribute('data-theme','${theme}')`);
const THEMES = ['light', 'dark'];

test('a flush list computes no border, radius or surface, and does not clip', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const theme of THEMES) {
      await setTheme(p, theme);
      assert.equal(await css(p, '#flush', 'borderTopWidth'), '0px', `${theme}: no border`);
      assert.equal(await css(p, '#flush', 'borderRadius'), '0px', `${theme}: no radius`);
      assert.equal(await css(p, '#flush', 'backgroundColor'), 'rgba(0, 0, 0, 0)', `${theme}: transparent`);
      assert.equal(await css(p, '#flush', 'overflow'), 'visible', `${theme}: no clip`);
    }
  });
});

test('a bordered list is unchanged', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.notEqual(await css(p, '#bordered', 'borderTopWidth'), '0px');
    assert.notEqual(await css(p, '#bordered', 'borderRadius'), '0px');
    assert.notEqual(await css(p, '#bordered', 'backgroundColor'), 'rgba(0, 0, 0, 0)');
    assert.equal(await css(p, '#bordered', 'overflow'), 'hidden');
  });
});

test('row dividers in a flush list still compute --color-border-muted', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const muted = await css(p, '#muted', 'borderTopColor');
      assert.equal(await css(p, '#tail', 'borderTopColor'), muted, `${theme}: a plain row after a group`);
      assert.equal(await css(p, '#tail', 'borderTopWidth'), await css(p, '#muted', 'borderTopWidth'));
    }
  });
});

test('in a grouped list the dividers fall above later groups and between rows, never on a first row', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const muted = await css(p, '#muted', 'borderTopColor');
      const w = await css(p, '#muted', 'borderTopWidth');
      for (const id of ['g1', 'g2', 'g1-b', 'g1-c', 'g2-b']) {
        assert.equal(await css(p, '#' + id, 'borderTopWidth'), w, `${theme}: #${id} has a top border`);
        assert.equal(await css(p, '#' + id, 'borderTopColor'), muted, `${theme}: #${id} border colour`);
      }
      for (const id of ['g1-a', 'g2-a', 'lead']) {
        assert.equal(await css(p, '#' + id, 'borderTopWidth'), '0px', `${theme}: #${id} has none`);
      }
      assert.equal(await css(p, '#g1-head', 'borderTopWidth'), '0px', 'no line under or above the header');
      assert.equal(await css(p, '#b1', 'borderTopWidth'), '0px', 'the first group of a list has no line above it');
      assert.equal(await css(p, '#b2', 'borderTopWidth'), w, 'a later group has one');
    }
  });
});

test('a plain row after a group draws one line, not two', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const w = await css(p, '#muted', 'borderTopWidth');
    assert.equal(await css(p, '#tail', 'borderTopWidth'), w, 'the row line is the only one');
    assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('#tail').parentElement).borderTopWidth`), '0px',
      'the li around the row carries no line of its own');
  });
});

test('the nested list is named by its header', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await p.axName('#g1-list'), 'Invoice batch, 3 attachments');
    assert.equal(await p.axName('#g2-list'), 'Receipts, 2 attachments');
  });
});

test('the header is muted text, small and semibold', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const theme of THEMES) {
      await setTheme(p, theme);
      assert.equal(await css(p, '#g1-head', 'color'), await css(p, '#muted', 'color'), `${theme}: muted ink`);
    }
    assert.equal(await css(p, '#g1-head', 'fontWeight'), '600');
  });
});

test('the current row paints and a real hover lights a row inside a group', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const soft = await css(p, '#muted', 'backgroundColor');
      assert.equal(await css(p, '#g1-b', 'backgroundColor'), soft, `${theme}: current wash`);
      const before = await css(p, '#g1-a', 'backgroundColor');
      await p.hoverCenter('#g1-a');
      const after = await css(p, '#g1-a', 'backgroundColor');
      assert.notEqual(after, before, `${theme}: hover changes the row`);
      assert.equal(after, await css(p, '#surface2', 'backgroundColor'), `${theme}: the hover wash is --color-surface-2`);
      await p.hoverCenter('#lead');
    }
  });
});

test('data-density="compact" gives a flush list row 12px by 16px padding', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, '#dense-row', 'paddingTop'), '12px');
    assert.equal(await css(p, '#dense-row', 'paddingBottom'), '12px');
    assert.equal(await css(p, '#dense-row', 'paddingLeft'), '16px');
    assert.equal(await css(p, '#dense-row', 'paddingRight'), '16px');
  });
});
