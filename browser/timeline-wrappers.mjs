/* Browser regression spec, FdyTimeline (spec docs/superpowers/specs/2026-12-15-timeline-wrappers-design.md §4).
 * Run via `npm run test:browser`. Auto-skips without Chrome. timelineSuite(stack, file) runs the same cases on the Vue
 * and the React fixture. The fixture contract: #wl (local filter, loadMore, details for payments, selected bound),
 * #wr (remote filter, data-fdy-text-timeline-no-match="No match here"), #raw (FreedayTimeline.render on #wl's events),
 * window.tl (see browser/entries/timeline-events.js), window.errors and window.reports. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const text = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).textContent`);
const hidden = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).hidden`);
const said = (p) => p.evalJS(`(document.querySelector('[data-fdy-live="timeline"]') || { textContent: '' }).textContent.replace(/\\u00a0$/, '')`);
const shown = (p, feed) => json(p, `[...document.querySelectorAll('${feed} .fdy-timeline__item')].filter((i) => i.checkVisibility()).map((i) => i.dataset.key)`);
const chip = (feed, value) => `${feed} .fdy-chip--filter[data-value="${value}"]`;
const pressed = (p, feed) => json(p, `[...document.querySelectorAll('${feed} .fdy-chip--filter')].map((c) => c.getAttribute('aria-pressed'))`);
before(async () => {
  if (skip === false) await buildEntries();
});

/* One feed body as a string: tag, sorted attributes, the text of leaf elements, children in order. */
const SHAPE = `(function shape(n) {
  const attrs = [...n.attributes].map((a) => a.name + '=' + a.value).sort();
  const kids = [...n.children].map(shape).join('');
  return '<' + n.localName + ' ' + attrs.join(' ') + '>' + (n.children.length === 0 ? n.textContent : kids) + '</' + n.localName + '>';
})`;
const body = (p, sel) => p.evalJS(`[...document.querySelector(${JSON.stringify(sel)}).children].map(${SHAPE}).join('\\n')`);

export function timelineSuite(stack, file) {
  const ready = async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(`window.tl && ['wl', 'wr', 'raw'].every((id) => document.getElementById(id) && document.getElementById(id).dataset.fdyTimelineReady === '1')`);
    await p.waitFor(`document.querySelector('#wl .fdy-timeline-feed__date').textContent === 'Today'`);
  };

  test(`${stack}: the wrapper draws what render() draws, kit strings filled`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await body(p, '#wl'), await body(p, '#raw'), 'the wrapper renders what render() renders');
      /* Spot checks, so a breakage both share cannot pass. */
      assert.equal(await text(p, '#wl .fdy-timeline-feed__day[data-date="2026-12-14"] .fdy-timeline-feed__date'), 'Yesterday');
      assert.equal(await text(p, '#wl [data-key="p1"] time'), '09:12 AM');
      assert.equal(await text(p, '#wl [data-key="p1"] .detail'), 'Ref p1');
      assert.equal(await p.evalJS(`document.querySelectorAll('#wl .fdy-timeline__summary').length`), 2);
      assert.equal(await text(p, '#wl .fdy-timeline-feed__load'), 'Load more');
      assert.equal(await p.evalJS(`document.querySelectorAll('#wl [aria-labelledby]').length`), 0);
      assert.deepEqual(await json(p, 'window.reports'), []);
    });
  });

  test(`${stack}: load more by a real click resolves after the framework drew the answer`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wl .fdy-timeline-feed__load');
      await p.waitFor('window.tl.calls.length === 1');
      assert.equal(await text(p, '#wl .fdy-timeline-feed__load'), 'Loading…');
      await p.evalJS(`window.tl.deferred[0].resolve({ events: window.tl.page2, hasMore: false })`);
      await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 's0'`);
      assert.deepEqual(await json(p, 'window.tl.drawnAtResolve'), ['wl:7'], 'the promise resolved with the new items already in the DOM');
      assert.equal(await said(p), '2 more events loaded. All activity loaded.');
      assert.equal(await hidden(p, '#wl .fdy-timeline-feed__load'), true);
    });
  });

  test(`${stack}: a load that brings nothing still resolves`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wl .fdy-timeline-feed__load');
      await p.waitFor('window.tl.calls.length === 1');
      await p.evalJS(`window.tl.deferred[0].resolve({ events: [], hasMore: true })`);
      await p.waitFor(`document.querySelector('#wl .fdy-timeline-feed__load').textContent === 'Load more'`);
      /* The kit announces two frames after the button is back, once the framework's draw has settled. */
      await p.waitFor(`document.querySelector('[data-fdy-live="timeline"]') !== null && document.querySelector('[data-fdy-live="timeline"]').textContent.startsWith('0 more events loaded.')`);
      assert.equal(await said(p), '0 more events loaded.');
      assert.equal(await p.evalJS(`document.getElementById('wl').hasAttribute('aria-busy')`), false);
    });
  });

  test(`${stack}: a chip press reports the selection, and a selection passed in drives the chips`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter(chip('#wl', 'note'));
      await p.waitFor('window.tl.applied.length === 1');
      assert.deepEqual(await json(p, 'window.tl.applied'), [['payment', 'status']]);
      assert.deepEqual(await shown(p, '#wl'), ['p1', 's1', 's2', 'p0']);
      await p.evalJS(`window.tl.setSelected(['note'])`);
      await p.waitFor(`JSON.stringify([...document.querySelectorAll('#wl .fdy-timeline__item')].filter((i) => i.checkVisibility()).map((i) => i.dataset.key)) === '["n1"]'`);
      assert.deepEqual(await pressed(p, '#wl'), ['false', 'false', 'true']);
    });
  });

  test(`${stack}: remote filters in a row abort the first signal, and the latest answer wins`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter(chip('#wr', 'status'));
      await p.waitFor('window.tl.calls.length === 1');
      await p.clickCenter(chip('#wr', 'note'));
      await p.waitFor('window.tl.calls.length === 2');
      assert.deepEqual(await json(p, 'window.tl.calls.map((c) => c.args[0])'), [['payment', 'note'], ['payment']]);
      assert.deepEqual(await json(p, 'window.tl.signals.map((s) => s.aborted)'), [true, false]);
      await p.evalJS(`window.tl.deferred[0].reject(new DOMException('stopped', 'AbortError'))`);
      await p.evalJS(`window.tl.deferred[1].resolve({ events: [] })`);
      await p.waitFor(`document.querySelector('#wr .fdy-timeline-feed__empty').textContent === 'No match here'`);
      assert.equal(await hidden(p, '#wr .fdy-timeline-feed__error'), true);
      assert.deepEqual(await json(p, 'window.errors'), []);
      assert.deepEqual(await pressed(p, '#wr'), ['true', 'false', 'false']);
    });
  });

  test(`${stack}: kit-owned text survives a framework re-render`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.tl.rename('p1', 'Payment cleared')`);
      await p.waitFor(`document.querySelector('#wl [data-key="p1"] .fdy-timeline__title').textContent === 'Payment cleared'`);
      assert.equal(await text(p, '#wl .fdy-timeline-feed__date'), 'Today');
      assert.equal(await text(p, '#wl [data-key="p1"] time'), '09:12 AM');
      assert.equal(await text(p, '#wl [data-key="p1"] .fdy-timeline__summary'), 'Details');
      assert.equal(await text(p, '#wl .fdy-timeline-feed__load'), 'Load more');
    });
  });

  test(`${stack}: relabelled types redraw the chip row, and the new chips still filter`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.tl.relabel(' (new)')`);
      await p.waitFor(`document.querySelector('${chip('#wl', 'note')}').textContent === 'Note (new)'`);
      await p.waitFor(`document.querySelector('${chip('#wl', 'note')}').querySelector('.fdy-chip__check') !== null`);
      await p.clickCenter(chip('#wl', 'note'));
      await p.waitFor('window.tl.applied.length === 1');
      assert.deepEqual(await shown(p, '#wl'), ['p1', 's1', 's2', 'p0']);
    });
  });

  test(`${stack}: a selection the wrapper keeps narrows when types shrink, and nothing throws`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter(chip('#wr', 'status'));
      await p.waitFor('window.tl.calls.length === 1');
      await p.evalJS(`window.tl.deferred[0].resolve({ events: [] })`);
      /* The kit announces, then reports the applied selection in the same task: once said, the wrapper holds payment
         and note itself. The empty text is no proof, the framework's own redraw paints it earlier. */
      await p.waitFor(`document.querySelector('[data-fdy-live="timeline"]') !== null && document.querySelector('[data-fdy-live="timeline"]').textContent.startsWith('0 events shown.')`);
      /* The app drops the note type. */
      await p.evalJS(`window.tl.dropRemoteType('note')`);
      await p.waitFor(`document.querySelectorAll('#wr .fdy-chip--filter').length === 2 || window.reports.length > 0`);
      assert.deepEqual(await json(p, 'window.reports'), []);
      assert.deepEqual(await pressed(p, '#wr'), ['true', 'false'], 'payment stays pressed, note went with its type');
    });
  });

  test(`${stack}: a selection the parent passes with a value no type has still throws`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.tl.setSelected(['payment', 'gone'])`);
      await p.waitFor('window.reports.length > 0');
      assert.match((await json(p, 'window.reports'))[0], /selected holds "gone"/);
    });
  });
}

timelineSuite('Vue', 'vue-timeline.html');
timelineSuite('React', 'react-timeline.html');
