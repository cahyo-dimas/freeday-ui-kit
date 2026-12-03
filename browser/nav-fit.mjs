/* Browser regression spec, `.fdy-nav--fit`: a nav as tall as its links, above a nav that scrolls (#125).
 * Run via `npm run test:browser`. `.fdy-nav` is two things at once, a list of links and the sidebar's
 * scrolling region (flex:1, overflow-y, padding). A chat-history sidebar has a short nav (Saved) over a long
 * list: without the modifier the short one took half the leftover height and the list lost it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));

test('nav--fit: as tall as its links, never a scroller; the region nav below takes the rest and scrolls', { skip }, async () => {
  await withPage(fixture('nav-fit.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete"');
    const m = await json(p, `(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect();
      const fit = document.getElementById('fit'), list = document.getElementById('list');
      return { fit: r('fit').height, item: r('saved').height, padTop: parseFloat(getComputedStyle(fit).paddingTop),
               fitOverflow: getComputedStyle(fit).overflowY, listBottom: r('list').bottom, sidebarBottom: r('sidebar').bottom,
               listScrolls: list.scrollHeight > list.clientHeight, fitItemLeft: r('saved').left,
               listItemLeft: list.querySelector('.fdy-nav__item').getBoundingClientRect().left };
    })()`);
    assert.ok(Math.abs(m.fit - (m.item + m.padTop)) < 1, `height ${m.fit} = item ${m.item} + top padding ${m.padTop}, nothing below`);
    assert.equal(m.fitOverflow, 'visible', 'not a second scroller');
    assert.ok(Math.abs(m.listBottom - m.sidebarBottom) < 1, 'the region nav reaches the bottom of the sidebar');
    assert.ok(m.listScrolls, 'and is the one that scrolls');
    assert.ok(Math.abs(m.fitItemLeft - m.listItemLeft) < 0.5, `items line up: ${m.fitItemLeft} vs ${m.listItemLeft}`);
  });
});
