/* Browser regression spec, FreedayBlazor.timelineOn (spec docs/superpowers/specs/2026-12-15-timeline-wrappers-design.md
 * §3.3) on markup another stack drew, with a fake DotNetObjectReference. Run via `npm run test:browser`. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const said = (p) => p.evalJS(`(document.querySelector('[data-fdy-live="timeline"]') || { textContent: '' }).textContent.replace(/\\u00a0$/, '')`);
const ON = `window.token = FreedayBlazor.timelineOn(document.getElementById('tl'), window.ref, true, true)`;
const ready = async (p) => {
  await p.setViewport(1000, 800);
  await p.waitFor('window.ready === true');
};

test('timelineOn: load more calls HandleLoadMore, and the kit finishes once the answer is drawn', { skip }, async () => {
  await withPage(fixture('blazor-timeline.html'), async (p) => {
    await ready(p);
    await p.evalJS(ON);
    await p.clickCenter('#tl .fdy-timeline-feed__load');
    await p.waitFor('window.calls.length === 1');
    assert.deepEqual(await json(p, 'window.calls'), [{ method: 'HandleLoadMore', args: [] }]);
    await p.evalJS(`(() => {
      document.querySelector('#tl .fdy-timeline').insertAdjacentHTML('beforeend', '<li class="fdy-timeline__item" data-key="t2" data-type="note"><span class="fdy-timeline__marker"></span><time class="fdy-timeline__time" datetime="2026-12-15T08:00"></time><p class="fdy-timeline__title">Note added</p></li>');
      document.getElementById('tl').removeAttribute('data-has-more');
      window.pending[0].resolve(null);
    })()`);
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 't2'`);
    assert.equal(await said(p), '1 more event loaded. All activity loaded.');
  });
});

test('timelineOn: an overtaken filter cancels through HandleCancelFilter, and an app error it rejects with still reaches the page', { skip }, async () => {
  await withPage(fixture('blazor-timeline.html'), async (p) => {
    await ready(p);
    await p.evalJS(ON);
    await p.clickCenter('#tl .fdy-chip--filter[data-value="status"]');
    await p.waitFor('window.calls.length === 1');
    await p.clickCenter('#tl .fdy-chip--filter[data-value="note"]');
    await p.waitFor('window.calls.length === 3');
    assert.deepEqual(await json(p, 'window.calls'), [
      { method: 'HandleFilter', args: [1, ['note']] },
      { method: 'HandleCancelFilter', args: [1] },
      { method: 'HandleFilter', args: [2, []] },
    ]);
    /* .NET answers its own cancellation (HandleFilter), so a rejection here is the app's error: thrown again, not shown,
       since a later change overtook the call. */
    await p.evalJS(`window.pending[0].reject(new Error('Server said 500'))`);
    await p.waitFor('window.errors.length > 0');
    assert.deepEqual(await json(p, 'window.errors'), ['Server said 500']);
    assert.equal(await p.evalJS(`document.querySelector('#tl .fdy-timeline-feed__error').hidden`), true);
    await p.evalJS(`window.pending[1].resolve(null)`);
    await p.waitFor(`window.calls.some((c) => c.method === 'HandleApplied')`);
    assert.deepEqual(await json(p, `window.calls.filter((c) => c.method === 'HandleApplied')`), [{ method: 'HandleApplied', args: [{ types: [] }] }]);
  });
});

test('timelineOn: a second call keeps the token; off() destroys the feed and stops forwarding', { skip }, async () => {
  await withPage(fixture('blazor-timeline.html'), async (p) => {
    await ready(p);
    await p.evalJS(ON);
    assert.equal(await p.evalJS(`FreedayBlazor.timelineOn(document.getElementById('tl'), window.ref, true, true) === window.token`), true);
    await p.clickCenter('#tl .fdy-chip--filter[data-value="status"]');
    await p.waitFor('window.calls.length === 1');
    await p.evalJS('FreedayBlazor.off(window.token)');
    assert.equal(await p.evalJS(`document.getElementById('tl').hasAttribute('data-fdy-timeline-ready')`), false);
    assert.deepEqual(await json(p, 'window.calls.map((c) => c.method)'), ['HandleFilter'], 'off() aborts without calling a disposed .NET object');
    const msg = await p.evalJS(`(() => { try { FreedayBlazor.timelineOn(document.getElementById('tl'), window.ref, 'yes', true); return 'no throw'; } catch (e) { return e.constructor.name + ': ' + e.message; } })()`);
    assert.match(msg, /^TypeError: FreedayBlazor\.timelineOn: hasLoadMore and hasFilter must be booleans/);
  });
});
