/* Browser regression spec: the timeline, the calendar and the date picker write dates in the nearest `lang`, and draw
 * them again when a `lang` changes, so an app that switches language without reloading needs to do nothing else.
 * Run via `npm run test:browser`. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-locale.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const text = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).textContent`);
const FEED = '#feed .fdy-timeline-feed__date';
const FEED_EN = '#feed-en .fdy-timeline-feed__date';
const TITLE = '#cal .fdy-calendar__title';
const VALUE = '#dp .fdy-datepicker__value';
const ready = async (p) => {
  await p.setViewport(1000, 1200);
  await p.waitFor('window.ready === true');
};

test('dates follow the nearest lang: the page, and a region that sets its own', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    assert.match(await text(p, FEED), /Des/);
    assert.match(await text(p, FEED_EN), /Dec/, 'a region with lang="en" on an Indonesian page');
    assert.equal(await text(p, TITLE), 'Desember 2026');
    assert.match(await text(p, VALUE), /Des/);
  });
});

test('a page that switches lang has every date drawn again in the new language', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    await p.evalJS(`document.documentElement.setAttribute('lang', 'en')`);
    await p.waitFor(`document.querySelector('${TITLE}').textContent === 'December 2026'`);
    assert.match(await text(p, FEED), /Dec/);
    assert.match(await text(p, VALUE), /Dec/);
    await p.evalJS(`document.getElementById('region').setAttribute('lang', 'id')`);
    await p.waitFor(`/Des/.test(document.querySelector('${FEED_EN}').textContent)`);
  });
});

test('an open date panel is drawn again in the new language and keeps focus', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    await p.clickCenter('#dp .fdy-datepicker__trigger');
    await p.waitFor(`document.querySelector('#dp .fdy-datepicker__panel').contains(document.activeElement)`);
    const before = await p.evalJS(`document.activeElement.getAttribute('aria-label')`);
    assert.match(before, /Desember/);
    await p.evalJS(`document.documentElement.setAttribute('lang', 'en')`);
    await p.waitFor(`/December/.test(document.querySelector('#dp .fdy-datepicker__panel').textContent)`);
    assert.equal(await p.evalJS(`document.querySelector('#dp .fdy-datepicker__panel').contains(document.activeElement)`), true, 'focus left the panel');
    assert.match(await p.evalJS(`document.activeElement.getAttribute('aria-label')`), /December 21/);
  });
});
