/* Browser regression spec, the activity timeline (spec docs/superpowers/specs/2026-12-15-activity-timeline-design.md).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 * The fixtures load dist/freeday.js: run `node tokens/build.mjs` after changing src/freeday-timeline.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const text = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).textContent`);
const attr = (p, sel, name) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).getAttribute(${JSON.stringify(name)})`);
const hidden = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).hidden`);
/* The polite live region's last sentence, without the no-break space a repeat gets. */
const said = (p) => p.evalJS(`(document.querySelector('[data-fdy-live="timeline"]') || { textContent: '' }).textContent.replace(/\\u00a0$/, '')`);
const shown = (p, feed) => json(p, `[...document.querySelectorAll('${feed} .fdy-timeline__item')].filter((i) => i.checkVisibility()).map((i) => i.dataset.key)`);
const chip = (feed, value) => `${feed} .fdy-chip--filter[data-value="${value}"]`;
const LOAD = '#feed .fdy-timeline-feed__load';
const open = async (p) => {
  await p.setViewport(1000, 900);
  await p.waitFor('window.ready === true');
};
/* Resolves once window.scrollY is identical for 6 consecutive animation frames (wheel easing is not a Web Animation, so the harness cannot see it), then lets 2 more frames pass so an IntersectionObserver callback has run. Throws if it never settles. */
const settle = (p) => p.evalJS(`new Promise((resolve, reject) => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  (async () => {
    const deadline = performance.now() + 5000;
    let last = window.scrollY;
    let still = 0;
    while (still < 6) {
      if (performance.now() > deadline) throw new Error('window.scrollY never stopped changing within 5s (last ' + window.scrollY + ')');
      await frame();
      still = window.scrollY === last ? still + 1 : 0;
      last = window.scrollY;
    }
    await frame();
    await frame();
  })().then(resolve, (e) => reject(e));
})`);
const tick = (p) => p.evalJS('new Promise((r) => setTimeout(r, 80))');

/* The engine's computed role for one element, read the way the harness reads axName. */
const axRole = async (p, selector) => {
  await p.cmd('DOM.enable');
  await p.cmd('Accessibility.enable');
  const doc = await p.cmd('DOM.getDocument', { depth: -1 });
  const found = await p.cmd('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector });
  if (!found.result || !found.result.nodeId) throw new Error('axRole: no element for ' + selector);
  const ax = await p.cmd('Accessibility.getPartialAXTree', { nodeId: found.result.nodeId, fetchRelatives: false });
  const nodes = (ax.result && ax.result.nodes) || [];
  return nodes[nodes.length - 1].role.value;
};

test('render: day headings, times, summaries and the filter row come from the kit', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-timeline-feed__date')].map((h) => h.tagName + ':' + h.textContent)`),
      ['H3:Today', 'H3:Yesterday', 'H3:Thu, Dec 10, 2026']);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-timeline-feed__day')].map((d) => [d.hasAttribute('aria-labelledby'), d.querySelector('.fdy-timeline-feed__date').id])`),
      [[false, ''], [false, ''], [false, '']], 'a day is no landmark: no aria-labelledby, and no heading id written for one');
    assert.notEqual(await axRole(p, '#feed .fdy-timeline-feed__day[data-date="2026-12-14"]'), 'region', 'a day is not a region landmark');
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-timeline__item')].map((i) => i.dataset.key + '@' + i.querySelector('time').textContent)`),
      ['p1@09:12 AM', 's1@08:30 AM', 'n1@04:05 PM', 's2@10:00 AM', 'p0@01:45 PM']);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-timeline__summary')].map((s) => s.closest('li').dataset.key + ':' + s.textContent)`),
      ['p1:Details', 'p0:Details']);
    assert.equal(await p.axName('#feed .fdy-timeline-feed__filters'), 'Event types');
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-chip--filter')].map((c) => c.textContent + ':' + c.getAttribute('aria-pressed'))`),
      ['Payment:true', 'Status:true', 'Note:true']);
    assert.equal(await text(p, LOAD), 'Load more');
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__error'), true);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__empty'), true);
    assert.equal(await p.evalJS(`document.getElementById('feed').hasAttribute('aria-busy')`), false);
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('feed')).display`), 'flex', 'timeline.css styles the feed');
    assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('#feed time')).display`), 'block');
  });
});

test('render refuses a broken contract before it touches the page', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    const r = await json(p, `(function () {
      var feed = document.getElementById('feed');
      var before = feed.innerHTML;
      var out = [];
      var attempt = function (events, patch) {
        try { FreedayTimeline.render(feed, events, Object.assign({}, OPTS, patch)); out.push('drew'); }
        catch (e) { out.push(e.constructor.name + ': ' + e.message); }
      };
      attempt(PAGE1.concat([PAGE1[0]]), {});
      attempt([{ key: 'z', at: '2026-12-15T09:00Z', type: 'note', title: 'Z' }], {});
      attempt([{ key: 'z', at: '2026-12-15T09:00', type: 'audit', title: 'Z' }], {});
      attempt([{ key: 'z', at: '2026-12-15T09:00', type: 'note', title: 'Z', level: 'info' }], {});
      attempt(PAGE1, { filter: 'remote', onFilter: null });
      attempt(PAGE1, { loadMore: null });
      attempt(PAGE1, { headingLevel: 7 });
      attempt(PAGE1, { filter: 'server' });
      attempt(PAGE1, { hasDetails: function () { return 1; } });
      return { out: out, same: feed.innerHTML === before };
    })()`);
    assert.equal(r.same, true, 'nothing was drawn');
    assert.match(r.out[0], /^TypeError: .*"p1" appears twice/);
    assert.match(r.out[1], /^TypeError: .*"z" at "2026-12-15T09:00Z" carries a time zone/);
    assert.match(r.out[2], /^TypeError: .*"z" has type "audit", which no filter chip shows/);
    assert.match(r.out[3], /^RangeError: .*"z" level "info"/);
    assert.match(r.out[4], /^TypeError: .*onFilter/);
    assert.match(r.out[5], /^TypeError: .*hasMore needs loadMore/);
    assert.match(r.out[6], /^RangeError: .*headingLevel 7/);
    assert.match(r.out[7], /^RangeError: .*filter "server"/);
    assert.match(r.out[8], /^TypeError: .*hasDetails must return a boolean/);
  });
});

test('local filter: hides the type and the day it empties, says the count, and reports the selection', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'note'));
    assert.deepEqual(await shown(p, '#feed'), ['p1', 's1', 's2', 'p0']);
    assert.equal(await said(p), '4 events shown.');
    await p.clickCenter(chip('#feed', 'status'));
    assert.deepEqual(await shown(p, '#feed'), ['p1', 'p0']);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__day[data-date="2026-12-14"]'), true, 'a day with nothing left goes');
    assert.equal(await said(p), '2 events shown.');
    await p.clickCenter(chip('#feed', 'payment'));
    assert.deepEqual(await shown(p, '#feed'), []);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__empty'), false);
    assert.equal(await text(p, '#feed .fdy-timeline-feed__empty'), 'Nothing matches the filter.');
    assert.equal(await said(p), '0 events shown.');
    await p.clickCenter(chip('#feed', 'note'));
    assert.deepEqual(await shown(p, '#feed'), ['n1']);
    assert.equal(await said(p), '1 event shown.');
    assert.deepEqual(await json(p, 'window.log'), [['payment', 'status'], ['payment'], [], ['note']]);
    assert.equal(await json(p, 'window.calls.length'), 0, 'a local filter asks the app nothing');
  });
});

test('local filter: the last visible item of a day drops the connector line and its bottom padding', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    const last = await json(p, `(() => {
      const day = document.querySelector('#feed .fdy-timeline-feed__day[data-date="2026-12-15"]');
      const items = [...day.querySelectorAll('.fdy-timeline__item')].filter((i) => !i.hidden);
      const cs = getComputedStyle(items[items.length - 1]);
      return { hiddenAfter: day.querySelector('.fdy-timeline__item:last-child').hidden, line: cs.borderLeftColor, pad: cs.paddingBottom };
    })()`);
    assert.equal(last.hiddenAfter, true, 'the fixture must hide the last item of a day');
    assert.equal(last.line, 'rgba(0, 0, 0, 0)');
    assert.equal(last.pad, '0px');
  });
});

test('an empty feed with a chip turned off still says no activity yet', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html?empty'), async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'note'));
    assert.equal(await text(p, '#feed .fdy-timeline-feed__empty'), 'No activity yet.');
  });
});

test('details: a summary opens from the keyboard, and stays open and focused across a render', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.querySelector('#feed [data-key="p1"] .fdy-timeline__summary').focus()`);
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.querySelector('#feed [data-key="p1"] details').open`), true);
    assert.equal(await p.evalJS(`document.querySelector('#feed [data-key="p1"] .detail').checkVisibility()`), true);
    await p.evalJS(`FreedayTimeline.render(document.getElementById('feed'), PAGE1, OPTS)`);
    assert.equal(await p.evalJS(`document.querySelector('#feed [data-key="p1"] details').open`), true, 'render keeps what the reader opened');
    assert.equal(await p.evalJS(`document.activeElement.matches('#feed [data-key="p1"] .fdy-timeline__summary')`), true, 'and where focus was');
  });
});

test('an empty feed says so and offers no load', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html?empty'), async (p) => {
    await open(p);
    assert.equal(await text(p, '#feed .fdy-timeline-feed__empty'), 'No activity yet.');
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__empty'), false);
    assert.equal(await p.evalJS(`document.querySelectorAll('#feed .fdy-timeline-feed__day').length`), 0);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__more'), true);
  });
});

test('markup another stack drew: initAll writes the kit text, and a re-render that drops it gets it back', { skip }, async () => {
  await withPage(fixture('vanilla-timeline-markup.html'), async (p) => {
    await open(p);
    assert.equal(await attr(p, '#static', 'data-fdy-timeline-ready'), '1');
    assert.equal(await attr(p, '#paged', 'data-fdy-timeline-ready'), '1', 'the app inits the paged feed with its callback');
    assert.equal(await text(p, '#static .fdy-timeline-feed__date'), 'Yesterday');
    assert.equal(await text(p, '#static [data-key="a"] time'), '04:05 PM');
    assert.equal(await text(p, '#static .fdy-timeline__summary'), 'Details');
    assert.equal(await p.axName('#static .fdy-timeline-feed__filters'), 'Event types');
    /* A framework replaces a kit-owned node with the empty one it rendered. */
    await p.evalJS(`(function () {
      var t = document.querySelector('#static [data-key="a"] time');
      var n = document.createElement('time');
      n.className = 'fdy-timeline__time';
      n.setAttribute('datetime', '2026-12-14T16:05');
      t.replaceWith(n);
    })()`);
    await p.waitFor(`document.querySelector('#static [data-key="a"] time').textContent === '04:05 PM'`);
    await p.evalJS(`document.getElementById('static').setAttribute('data-today', '2026-12-14')`);
    await p.waitFor(`document.querySelector('#static .fdy-timeline-feed__date').textContent === 'Today'`);
    await p.clickCenter(chip('#static', 'status'));
    assert.deepEqual(await shown(p, '#static'), ['a']);
    assert.equal(await said(p), '1 event shown.');
  });
});

test('init refuses markup it cannot serve, and destroy lets go', { skip }, async () => {
  await withPage(fixture('vanilla-timeline-markup.html'), async (p) => {
    await open(p);
    /* Each attempt builds a feed off the page's other feeds and reports what init threw and whether it stamped. */
    const attempt = (attrs, html, cb) => p.evalJS(`(function () {
      var d = document.createElement('div');
      d.setAttribute('data-fdy-timeline', '');
      ${JSON.stringify(attrs)}.forEach(function (a) { d.setAttribute(a[0], a[1]); });
      d.innerHTML = ${JSON.stringify(html)};
      document.body.appendChild(d);
      try { FreedayTimeline.init(d, ${cb}); return 'stamped'; }
      catch (e) { return e.constructor.name + ': ' + e.message + ' | ' + d.hasAttribute('data-fdy-timeline-ready'); }
    })()`);
    const NONE = '{ loadMore: null, onFilter: null }';
    const chips = '<div class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips><button class="fdy-chip fdy-chip--filter" type="button" data-value="payment" aria-pressed="true">Payment</button></div>';
    const day = (li) => '<section class="fdy-timeline-feed__day" data-date="2026-12-14"><h3 class="fdy-timeline-feed__date"></h3><ol class="fdy-timeline">' + li + '</ol></section>';
    assert.match(await attempt([], chips + day('<li class="fdy-timeline__item" data-key="x" data-type="audit"></li>'), NONE), /^TypeError: .*"x" has type "audit".* \| false$/);
    assert.match(await attempt([], day('<li class="fdy-timeline__item" data-key="y" data-type="note"><time class="fdy-timeline__time" datetime="2026-12-14T16:05Z"></time></li>'), NONE),
      /^TypeError: .*"y" has datetime "2026-12-14T16:05Z".* \| false$/);
    assert.match(await attempt([['data-has-more', '']], '', NONE), /^TypeError: .*data-has-more needs loadMore.* \| false$/);
    assert.match(await attempt([['data-filter', 'remote']], '', NONE), /^TypeError: .*needs onFilter.* \| false$/);
    assert.match(await attempt([['data-filter', 'server']], '', NONE), /^RangeError: .*"server".* \| false$/);
    assert.match(await attempt([], '', '{ loadMore: 5, onFilter: null }'), /^TypeError: .*loadMore must be a function or null.* \| false$/);
    assert.match(await attempt([], '', 'undefined'), /^TypeError: .*init.* \| false$/);

    const again = `FreedayTimeline.init(document.getElementById('static'), ${NONE})`;
    assert.equal(await p.evalJS(`${again} === ${again}`), true, 'init again returns the same handle');
    await p.evalJS(`${again}.destroy()`);
    assert.equal(await p.evalJS(`document.getElementById('static').hasAttribute('data-fdy-timeline-ready')`), false);
    await p.clickCenter(chip('#static', 'status'));
    assert.deepEqual(await shown(p, '#static'), ['a', 'b'], 'after destroy the kit no longer filters');
  });
});

test('a repeated sentence is said again', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    for (const n of [0, 1]) {
      await p.clickCenter(LOAD);
      await p.waitFor(`window.deferred.length === ${n + 1}`);
      await p.evalJS(`window.deferred[${n}].reject(new Error('HTTP 500'))`);
      await p.waitFor(`window.errors.length === ${n + 1}`);
      await p.waitFor(`document.querySelector('#feed .fdy-timeline-feed__error').hidden === false`);
    }
    const raw = await p.evalJS(`document.querySelector('[data-fdy-live="timeline"]').textContent`);
    assert.equal(raw, 'Could not load more activity. ', 'the repeat carries a no-break space, which nowrap cannot collapse');
  });
});

test('autoLoad keeps keyboard focus when the last page hides the button', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html?auto'), async (p) => {
    await open(p);
    await p.evalJS(`document.querySelector('#feed .fdy-timeline-feed__load').focus()`);
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`window.deferred[0].resolve({ events: PAGE2, hasMore: false })`);
    await p.waitFor(`document.activeElement.dataset.key === 's0'`);
  });
});

test('load more by mouse: busy while pending, then the next page, the count, and focus on the first new event', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(LOAD);
    assert.deepEqual(await json(p, 'window.calls'), [{ fn: 'loadMore', args: [] }]);
    assert.equal(await text(p, LOAD), 'Loading…');
    assert.equal(await attr(p, LOAD, 'aria-disabled'), 'true');
    assert.equal(await attr(p, '#feed', 'aria-busy'), 'true');
    await p.evalJS('window.deferred[0].resolve({ events: PAGE2, hasMore: true })');
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 's0'`);
    assert.equal(await attr(p, '#feed [data-key="s0"]', 'tabindex'), '-1');
    assert.equal(await said(p), '2 more events loaded.');
    assert.equal(await text(p, LOAD), 'Load more');
    assert.equal(await attr(p, LOAD, 'aria-disabled'), null);
    assert.equal(await p.evalJS(`document.getElementById('feed').hasAttribute('aria-busy')`), false);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-timeline-feed__day')].map((d) => d.dataset.date)`),
      ['2026-12-15', '2026-12-14', '2026-12-10', '2026-12-08', '2026-12-01']);
  });
});

test('load more by keyboard: the last page says all activity loaded, and focus survives the button leaving', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.querySelector('${LOAD}').focus()`);
    await p.pressEnter();
    assert.equal(await json(p, 'window.calls.length'), 1);
    await p.evalJS('window.deferred[0].resolve({ events: PAGE2, hasMore: false })');
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 's0'`);
    assert.equal(await said(p), '2 more events loaded. All activity loaded.');
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__more'), true);
  });
});

test('a double press sends one request', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(LOAD);
    await p.clickCenter(LOAD);
    await p.evalJS(`document.querySelector('${LOAD}').focus()`);
    await p.pressEnter();
    assert.equal(await json(p, 'window.calls.length'), 1, 'one request, however often the button is pressed');
  });
});

test('a failed load shows the error, offers Try again, throws the error again, and a retry recovers', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(LOAD);
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 500 from /activity?page=2'))`);
    await p.waitFor(`!document.querySelector('#feed .fdy-timeline-feed__error').hidden`);
    assert.equal(await text(p, '#feed .fdy-timeline-feed__error'), 'Could not load more activity.');
    assert.equal(await said(p), 'Could not load more activity.');
    assert.equal(await text(p, LOAD), 'Try again');
    assert.equal(await p.evalJS(`document.getElementById('feed').hasAttribute('aria-busy')`), false);
    await p.waitFor('window.errors.length === 1');
    assert.deepEqual(await json(p, 'window.errors'), ['HTTP 500 from /activity?page=2'], 'the error is thrown again, not swallowed');
    await p.clickCenter(LOAD);
    assert.equal(await json(p, 'window.calls.length'), 2);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__error'), true);
    await p.evalJS('window.deferred[1].resolve({ events: PAGE2, hasMore: true })');
    await p.waitFor(`document.querySelector('#feed [data-key="s0"]') !== null`);
    assert.equal(await text(p, LOAD), 'Load more');
  });
});

test('filter, then load: the count and the focus skip what the filter hides, and the selection survives', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'note'));
    await p.clickCenter(LOAD);
    await p.evalJS('window.deferred[0].resolve({ events: PAGE2, hasMore: true })');
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 's0'`);
    assert.equal(await said(p), '1 more event loaded.', 'n0 came, and the filter hides it');
    assert.deepEqual(await shown(p, '#feed'), ['p1', 's1', 's2', 'p0', 's0']);
    assert.equal(await attr(p, chip('#feed', 'note'), 'aria-pressed'), 'false', 'the render after a load keeps the selection');
    await p.clickCenter(LOAD);
    await p.evalJS(`window.deferred[1].resolve({ events: [{ key: 'n9', at: '2026-11-30T09:00', type: 'note', title: 'Old note' }], hasMore: true })`);
    await p.waitFor(`document.querySelector('#feed [data-key="n9"]') !== null`);
    assert.equal(await said(p), '0 more events loaded.');
    assert.equal(await p.evalJS(`document.activeElement.matches('${LOAD}')`), true, 'nothing new shows, so focus stays on the button');
  });
});

test('markup another stack draws: the kit waits for the drawn page, then says it and moves focus', { skip }, async () => {
  await withPage(fixture('vanilla-timeline-markup.html'), async (p) => {
    await open(p);
    assert.equal(await text(p, '#paged .fdy-timeline-feed__load'), 'Load more');
    await p.clickCenter('#paged .fdy-timeline-feed__load');
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 'd'`);
    assert.equal(await said(p), '1 more event loaded. All activity loaded.');
    assert.equal(await text(p, '#paged .fdy-timeline-feed__day[data-date="2026-12-13"] .fdy-timeline-feed__date'), 'Sun, Dec 13, 2026');
    assert.equal(await text(p, '#paged [data-key="d"] time'), '08:00 AM');
    assert.equal(await hidden(p, '#paged .fdy-timeline-feed__more'), true);
  });
});

test('remote filter: busy until it settles, the latest change wins, and the answer is drawn', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html?remote'), async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'note'));
    assert.deepEqual(await json(p, 'window.calls'), [{ fn: 'onFilter', args: [['payment', 'status']] }]);
    assert.equal(await attr(p, '#feed', 'aria-busy'), 'true');
    assert.equal(await attr(p, LOAD, 'aria-disabled'), 'true');
    assert.deepEqual(await shown(p, '#feed'), ['p1', 's1', 'n1', 's2', 'p0'], 'remote mode hides nothing itself');
    await p.clickCenter(chip('#feed', 'status'));
    assert.deepEqual(await json(p, 'window.calls[1]'), { fn: 'onFilter', args: [['payment']] });
    await p.evalJS(`window.deferred[1].resolve({ events: PAGE1.filter((e) => e.type === 'payment'), hasMore: false })`);
    await p.waitFor(`document.querySelector('#feed [data-key="s1"]') === null`);
    assert.deepEqual(await shown(p, '#feed'), ['p1', 'p0']);
    assert.equal(await said(p), '2 events shown.');
    assert.deepEqual(await json(p, 'window.log'), [['payment']]);
    assert.equal(await p.evalJS(`document.getElementById('feed').hasAttribute('aria-busy')`), false);
    assert.equal(await p.evalJS(`document.activeElement.matches('${chip('#feed', 'status')}')`), true, 'focus stays on the chip that was pressed');
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-chip--filter')].map((c) => c.getAttribute('aria-pressed'))`), ['true', 'false', 'false']);
    await p.evalJS('window.deferred[0].resolve({ events: PAGE1, hasMore: true })');
    await tick(p);
    assert.deepEqual(await shown(p, '#feed'), ['p1', 'p0'], 'the older answer is dropped');
    assert.deepEqual(await json(p, 'window.log'), [['payment']]);
  });
});

test('a failed remote filter puts the chips back, says so, and throws the error again', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html?remote'), async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'note'));
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 502 from /activity?types=payment,status'))`);
    await p.waitFor(`!document.querySelector('#feed .fdy-timeline-feed__error').hidden`);
    assert.equal(await text(p, '#feed .fdy-timeline-feed__error'), 'Could not apply the filter.');
    assert.equal(await said(p), 'Could not apply the filter.');
    assert.equal(await attr(p, chip('#feed', 'note'), 'aria-pressed'), 'true', 'the chips go back to what is applied');
    assert.deepEqual(await shown(p, '#feed'), ['p1', 's1', 'n1', 's2', 'p0']);
    assert.deepEqual(await json(p, 'window.log'), [], 'nothing was applied');
    await p.waitFor('window.errors.length === 1');
    assert.deepEqual(await json(p, 'window.errors'), ['HTTP 502 from /activity?types=payment,status']);
    assert.equal(await p.evalJS(`document.getElementById('feed').hasAttribute('aria-busy')`), false);
  });
});

test('no load starts while a remote filter is pending', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html?remote'), async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'note'));
    await p.clickCenter(LOAD);
    assert.deepEqual(await json(p, 'window.calls.map((c) => c.fn)'), ['onFilter']);
  });
});

test('autoLoad: a real wheel scroll loads the next page without moving focus, and one failure stops it', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html?auto'), async (p) => {
    await open(p);
    await tick(p);
    assert.equal(await json(p, 'window.calls.length'), 0, 'nothing loads while the end of the feed is out of view');
    const wheel = (deltaY) => p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 500, y: 450, deltaX: 0, deltaY });
    await wheel(4000);
    await p.waitFor('window.calls.length === 1');
    assert.equal(await p.evalJS('document.activeElement === document.body'), true);
    await p.evalJS('window.deferred[0].resolve({ events: PAGE2, hasMore: true })');
    await p.waitFor(`document.querySelector('#feed [data-key="s0"]') !== null`);
    assert.equal(await p.evalJS('document.activeElement === document.body'), true, 'an automatic load never moves focus');
    assert.equal(await said(p), '2 more events loaded.');
    /* The page grew; scroll to its end again. If the area stayed in view, the next load already started. */
    await wheel(4000);
    await p.waitFor('window.calls.length === 2');
    await p.evalJS(`window.deferred[1].reject(new Error('HTTP 500'))`);
    await p.waitFor(`!document.querySelector('#feed .fdy-timeline-feed__error').hidden`);
    assert.equal(await text(p, LOAD), 'Try again');
    await wheel(-4000);
    await wheel(4000);
    await settle(p);
    assert.equal(await json(p, 'window.calls.length'), 2, 'after a failure only the button loads');
    await p.clickCenter(LOAD);
    assert.equal(await json(p, 'window.calls.length'), 3);
  });
});

/* Space on the focused element as a keyboard sends it: keyDown with the text, then keyUp. */
const pressSpace = async (p) => {
  const params = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 };
  await p.cmd('Input.dispatchKeyEvent', { type: 'keyDown', text: ' ', unmodifiedText: ' ', ...params });
  await p.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
};

test('chips are off while load more is pending, and come back after a failure', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    const disabled = () => json(p, `[...document.querySelectorAll('#feed .fdy-chip--filter')].map((c) => c.getAttribute('aria-disabled'))`);
    assert.deepEqual(await disabled(), [null, null, null]);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
    assert.deepEqual(await disabled(), ['true', 'true', 'true']);
    await p.clickCenter(chip('#feed', 'status'));
    await tick(p);
    assert.equal(await attr(p, chip('#feed', 'status'), 'aria-pressed'), 'true', 'a press on an off chip changes nothing');
    assert.deepEqual(await json(p, 'window.log'), []);
    assert.deepEqual(await json(p, 'window.calls.map((c) => c.fn)'), ['loadMore']);
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 503'))`);
    await p.waitFor(`document.querySelector('${LOAD}').textContent === 'Try again'`);
    assert.deepEqual(await disabled(), [null, null, null], 'the chips come back when the load fails');
  });
});

test('chips come back after a load that succeeds', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`window.deferred[0].resolve({ events: PAGE2, hasMore: true })`);
    await p.waitFor(`document.querySelector('${LOAD}').textContent === 'Load more'`);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-chip--filter')].map((c) => c.getAttribute('aria-disabled'))`), [null, null, null]);
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.log.length === 1');
  });
});

test('freeday-chip: an aria-disabled chip ignores a click, Enter and Space', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`(() => {
      const g = document.createElement('div');
      g.id = 'plain';
      g.className = 'fdy-chips';
      g.setAttribute('data-fdy-chips', '');
      g.innerHTML = '<button class="fdy-chip fdy-chip--choice" type="button" data-value="a" aria-pressed="false" aria-disabled="true">A</button>'
        + '<button class="fdy-chip fdy-chip--filter" type="button" data-value="b" aria-pressed="false" aria-disabled="true">B</button>'
        + '<button class="fdy-chip fdy-chip--filter" type="button" data-value="c" aria-pressed="false">C</button>';
      document.body.prepend(g);
      FreedayChip.initAll(g);
      window.chipEvents = [];
      g.addEventListener('fdy-chip-change', (e) => window.chipEvents.push(e.detail.value));
    })()`);
    await p.clickCenter('#plain [data-value="a"]');
    await p.evalJS(`document.querySelector('#plain [data-value="b"]').focus()`);
    await p.pressEnter();
    await pressSpace(p);
    await tick(p);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#plain .fdy-chip')].map((c) => c.getAttribute('aria-pressed'))`), ['false', 'false', 'false']);
    assert.deepEqual(await json(p, 'window.chipEvents'), []);
    /* The control: the same keys on an enabled chip do press it, so the silence above is the rule, not the keys. */
    await p.evalJS(`document.querySelector('#plain [data-value="c"]').focus()`);
    await pressSpace(p);
    await p.waitFor('window.chipEvents.length === 1');
    assert.equal(await attr(p, '#plain [data-value="c"]', 'aria-pressed'), 'true');
  });
});

test('init on a feed that has it hydrates a chip row the app redrew', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`(() => {
      const feed = document.getElementById('feed');
      const fresh = document.createElement('div');
      fresh.className = 'fdy-chips fdy-timeline-feed__filters';
      fresh.setAttribute('data-fdy-chips', '');
      fresh.innerHTML = TYPES.map((t) => '<button class="fdy-chip fdy-chip--filter" type="button" data-value="' + t.value + '" aria-pressed="true">' + t.label + ' (new)</button>').join('');
      feed.querySelector('.fdy-timeline-feed__filters').replaceWith(fresh);
      FreedayTimeline.init(feed, { loadMore: OPTS.loadMore, onFilter: null });
    })()`);
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.log.length === 1');
    assert.deepEqual(await json(p, 'window.log'), [['payment', 'status']]);
  });
});

test('a second remote change aborts the first signal, and its AbortError shows nothing', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.calls.length === 2');
    assert.deepEqual(await json(p, 'window.signals.map((s) => s instanceof AbortSignal && s.aborted)'), [true, false]);
    await p.evalJS(`window.deferred[0].reject(new DOMException('stopped', 'AbortError'))`);
    await tick(p);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__error'), true);
    assert.deepEqual(await json(p, 'window.errors'), [], 'the abort was the kit\'s own request: not thrown again');
    await p.evalJS(`window.deferred[1].resolve({ events: PAGE1.filter((e) => e.type === 'payment'), hasMore: false })`);
    await p.waitFor('window.log.length === 1');
    assert.deepEqual(await json(p, 'window.log'), [['payment']]);
  });
});

test('an overtaken remote call that fails for another reason is still thrown', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.calls.length === 2');
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 500'))`);
    await p.waitFor(`window.errors.includes('HTTP 500')`);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__error'), true, 'not current, so not shown');
  });
});

test('destroy() aborts a pending remote filter', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`FreedayTimeline.init(document.getElementById('feed'), { loadMore: OPTS.loadMore, onFilter: OPTS.onFilter }).destroy()`);
    assert.equal(await p.evalJS('window.signals[0].aborted'), true);
  });
});

test('broken markup throws before the feed turns busy, so the next press still loads', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.querySelector('${chip('#feed', 'status')}').removeAttribute('data-value')`);
    await p.clickCenter(LOAD);
    await tick(p);
    assert.deepEqual(await json(p, 'window.calls'), []);
    assert.match(await p.evalJS('window.pageErrors.join("|")'), /every filter chip needs a data-value/);
    assert.equal(await p.evalJS(`document.getElementById('feed').hasAttribute('aria-busy')`), false);
    await p.evalJS(`document.querySelector('#feed .fdy-chip--filter:not([data-value])').setAttribute('data-value', 'status')`);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
  });
});

test('a failed load with broken markup throws the app\'s error, announces it, and logs the markup error', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`document.querySelector('${chip('#feed', 'status')}').removeAttribute('data-value')`);
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 503'))`);
    await p.waitFor('window.errors.length === 1');
    assert.deepEqual(await json(p, 'window.errors'), ['HTTP 503'], 'the app\'s error, never a markup TypeError');
    assert.equal(await said(p), 'Could not load more activity.');
    assert.match(await p.evalJS('window.consoleErrors.join("|")'), /every filter chip needs a data-value/);
  });
});

test('a failed remote filter with broken markup throws the app\'s error and announces it', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`document.querySelector('${chip('#feed', 'note')}').removeAttribute('data-value')`);
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 502'))`);
    await p.waitFor('window.errors.length === 1');
    assert.deepEqual(await json(p, 'window.errors'), ['HTTP 502']);
    assert.equal(await said(p), 'Could not apply the filter.');
  });
});
