/* Browser regression spec, rescheduling in the event calendar (spec docs/superpowers/specs/2026-12-05-event-calendar-design.md
 * §8; release 3.39.0). Run via `npm run test:browser`; auto-skips without Chrome. The fixture
 * browser/fixtures/vanilla-calendar-move.html is a movable raw calendar inside an app that applies each move and draws
 * again; window.apply, refuse, waitMode, answer, cancelMove and keepAgenda make it the app a case needs. Every gesture
 * is real input: clicks, keys, and (Task 3) CDP mouse drags and touch. December 2026 is drawn Monday first: five
 * weeks, 35 cells, from 2026-11-30 to 2027-01-03. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-calendar-move.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
before(async () => {
  if (skip === false) await buildEntries();
});

const open = async (p, width) => {
  await p.setViewport(width || 1280, 900);
  await p.waitFor('window.ready === true && document.querySelector("#cal[data-fdy-calendar-ready]")');
};
const cell = (iso) => `#cal .fdy-calendar__day[data-date="${iso}"]`;
const has = (p, sel, cls) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).classList.contains(${JSON.stringify(cls)})`);
const lifted = (p) => p.evalJS(`document.getElementById('cal').hasAttribute('data-lifted')`);
/* "<class of the focused element>@<date it sits in>". */
const focused = (p) => p.evalJS(`(() => { const a = document.activeElement; const d = a && a.closest('[data-date]'); return (a ? a.className : '') + '@' + (d ? d.getAttribute('data-date') : ''); })()`);
const logOf = (p, type) => json(p, `window.log.filter((e) => e.type === ${JSON.stringify(type)}).map((e) => e.detail)`);
const preventedOf = (p, type) => json(p, `window.log.filter((e) => e.type === ${JSON.stringify(type)}).map((e) => e.prevented)`);
/* The calendar's live region, without the no-break space the kit adds to repeat a sentence. */
const said = (p) => p.evalJS(`(() => { const r = document.querySelector('body > [data-fdy-live="calendar"]'); return r ? r.textContent.replace(/\\u00a0/g, '') : null; })()`);
const pill = (p) => json(p, `(() => { const n = document.querySelector('body > .fdy-calendar__refusal'); return n === null ? null : { hidden: n.hidden, text: n.textContent, ariaHidden: n.getAttribute('aria-hidden') }; })()`);
const marks = (p) => p.evalJS(`document.querySelectorAll('#cal .is-drop-target, #cal .is-drop-refused, #cal .is-drop-checking').length`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* Open a day's panel with a real click, then lift one of its events with a real click on its Move button. */
const liftFromPanel = async (p, iso, key) => {
  await p.clickCenter(`${cell(iso)} .fdy-calendar__date`);
  await p.waitFor(`!document.querySelector('${cell(iso)} .fdy-calendar__panel').hidden`);
  await p.clickCenter(`${cell(iso)} .fdy-calendar__panel [data-key="${key}"] .fdy-calendar__move`);
  await p.waitFor(`document.getElementById('cal').hasAttribute('data-lifted')`);
};

test('markup: a movable calendar carries data-start, data-end and a Move button in the panel and the agenda; locked and plain ones do not', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const at = (sel, name) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).getAttribute(${JSON.stringify(name)})`);
    assert.equal(await at(`${cell('2026-12-03')} .fdy-calendar__rows [data-key="cuti"]`, 'data-start'), '2026-12-03');
    assert.equal(await at(`${cell('2026-12-03')} .fdy-calendar__rows [data-key="cuti"]`, 'data-end'), '2026-12-05');
    assert.equal(await at(`${cell('2026-12-03')} .fdy-calendar__rows [data-key="rapat"]`, 'data-start'), '2026-12-03T09:00');
    assert.equal(await at(`${cell('2026-12-03')} .fdy-calendar__rows [data-key="rapat"]`, 'data-end'), '2026-12-03T10:00');
    assert.equal(await at(`${cell('2026-12-03')} .fdy-calendar__panel [data-key="demo"]`, 'data-start'), '2026-12-03T16:00');
    assert.equal(await at(`${cell('2026-12-03')} .fdy-calendar__panel [data-key="demo"]`, 'data-end'), null, 'a null end writes no data-end');
    assert.equal(await p.evalJS(`document.querySelectorAll('#cal .fdy-calendar__rows .fdy-calendar__move').length`), 0, 'no Move button in a day cell');
    assert.deepEqual(await json(p, `[...document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel [data-key="cuti"]').children].map((c) => c.className)`),
      ['fdy-calendar__open', 'fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move'], 'the Move button follows __open');
    assert.equal(await p.evalJS(`document.querySelectorAll('${cell('2026-12-03')} .fdy-calendar__panel .fdy-calendar__move').length`), 4);
    const mv = `${cell('2026-12-03')} .fdy-calendar__panel [data-key="cuti"] .fdy-calendar__move`;
    assert.equal(await p.evalJS(`document.querySelector('${mv}').textContent`), 'Move');
    assert.equal(await at(mv, 'aria-label'), 'Move Ani on leave');
    assert.equal(await at(mv, 'type'), 'button');
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-25')} .fdy-calendar__panel [data-key="libur"]').hasAttribute('data-locked')`), true);
    assert.equal(await p.evalJS(`document.querySelectorAll('${cell('2026-12-25')} .fdy-calendar__move').length`), 0, 'a locked event gets no Move button');
    assert.deepEqual(await json(p, `[document.getElementById('plain').hasAttribute('data-fdy-calendar-move'), document.querySelectorAll('#plain [data-start], #plain [data-end], #plain .fdy-calendar__move').length]`),
      [false, 0], 'without the attribute, the 3.37.0 markup');

    await p.evalJS(`document.getElementById('cal').setAttribute('data-fdy-text-move', 'Shift'); document.getElementById('cal').setAttribute('data-fdy-text-move-label', 'Reschedule {event}')`);
    await p.waitFor(`document.querySelector('${mv}').getAttribute('aria-label') === 'Reschedule Ani on leave' && document.querySelector('${mv}').textContent === 'Shift'`);

    await p.clickCenter('#cal .fdy-calendar__views [data-view="agenda"]');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__agenda') !== null`);
    const ag = '#cal .fdy-calendar__agenda-day[data-date="2026-12-07"] [data-key="proyek"]';
    assert.deepEqual(await json(p, `[...document.querySelector('${ag}').children].map((c) => c.className)`),
      ['fdy-calendar__open', 'fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move']);
    assert.equal(await at(ag, 'data-start'), '2026-12-06');
    assert.equal(await at(ag, 'data-end'), '2026-12-09');
    assert.equal(await p.evalJS(`document.querySelector('${ag} .fdy-calendar__open .fdy-calendar__part') !== null`), true, 'the part stays inside __open');
    assert.equal(await at(`${ag} .fdy-calendar__move`, 'aria-label'), 'Reschedule Warehouse move');
    assert.equal(await p.evalJS(`document.querySelector('#cal .fdy-calendar__agenda-day[data-date="2026-12-25"] .fdy-calendar__move')`), null);
  });
});

test('lift from the day panel: the start date is the first target, an arrow picks the next, Enter drops and the moved event takes focus', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.clickCenter(`${cell('2026-12-03')} .fdy-calendar__date`);
    await p.waitFor(`!document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel').hidden`);
    assert.equal(await focused(p), 'fdy-calendar__open@2026-12-03');
    await p.pressKey('Tab');
    assert.equal(await focused(p), 'fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move@2026-12-03', 'the Move button is in the Tab order');
    await p.pressEnter();
    await p.waitFor(`document.getElementById('cal').hasAttribute('data-lifted')`);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel').hidden`), true, 'the panel closed');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03', 'lifted onto its start date');
    assert.equal(await said(p), 'Ani on leave lifted. Arrow keys pick a date, Enter drops, Escape cancels.');
    const lifts = await logOf(p, 'fdy-calendar-lift');
    assert.equal(lifts.length, 1);
    assert.equal(lifts[0].key, 'cuti');
    assert.deepEqual(lifts[0].from, { start: '2026-12-03', end: '2026-12-05' });
    assert.equal(lifts[0].targets.length, 35, 'one target per drawn day cell');
    assert.deepEqual(lifts[0].targets[0], { date: '2026-11-30', to: { start: '2026-11-30', end: '2026-12-02' } });
    assert.deepEqual(lifts[0].targets.find((x) => x.date === '2026-12-07'), { date: '2026-12-07', to: { start: '2026-12-07', end: '2026-12-09' } });
    assert.deepEqual(await logOf(p, 'fdy-calendar-move-check'), [], 'home is never checked');

    await p.pressKey('ArrowRight');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-04');
    assert.equal(await has(p, cell('2026-12-04'), 'is-drop-target'), true);
    assert.equal(await said(p), 'To Friday, December 4, 2026');
    assert.deepEqual(await logOf(p, 'fdy-calendar-move-check'),
      [{ key: 'cuti', from: { start: '2026-12-03', end: '2026-12-05' }, to: { start: '2026-12-04', end: '2026-12-06' }, date: '2026-12-04' }]);

    await p.pressEnter();
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'cuti', days: 1, from: { start: '2026-12-03', end: '2026-12-05' }, to: { start: '2026-12-04', end: '2026-12-06' } }]);
    assert.deepEqual(await preventedOf(p, 'fdy-calendar-move'), [false]);
    await p.waitFor(`document.querySelector('${cell('2026-12-04')} .fdy-calendar__rows [data-key="cuti"]') !== null`);
    assert.equal(await focused(p), 'fdy-calendar__open@2026-12-04', 'focus on the moved event, in its cell');
    assert.equal(await said(p), 'Ani on leave moved to Friday, December 4, 2026');
    assert.equal(await lifted(p), false);
    assert.equal(await marks(p), 0);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-04')} .fdy-calendar__panel').hidden`), true, 'the day panel is not opened');
  });
});

test('lift from Agenda: an app that keeps Agenda gets "Move cancelled"; otherwise Month is drawn first and Escape cancels back to the origin date', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.clickCenter('#cal .fdy-calendar__views [data-view="agenda"]');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__agenda') !== null`);
    const mv = '#cal .fdy-calendar__agenda-day[data-date="2026-12-03"] [data-key="rapat"] .fdy-calendar__move';

    await p.evalJS('window.keepAgenda = true');
    await p.clickCenter(mv);
    assert.deepEqual((await logOf(p, 'fdy-calendar-navigate')).slice(-1), [{ month: '2026-12', view: 'month', reason: 'view' }]);
    assert.deepEqual((await preventedOf(p, 'fdy-calendar-navigate')).slice(-1), [true]);
    assert.equal(await said(p), 'Move cancelled');
    assert.equal(await lifted(p), false);
    assert.deepEqual(await logOf(p, 'fdy-calendar-lift'), []);
    assert.equal(await p.evalJS(`document.querySelector('#cal .fdy-calendar__agenda') !== null`), true);

    await p.evalJS('window.keepAgenda = false');
    await p.clickCenter(mv);
    await p.waitFor(`document.getElementById('cal').hasAttribute('data-lifted')`);
    assert.equal(await p.evalJS(`document.querySelector('#cal .fdy-calendar__month') !== null`), true, 'Month was drawn first');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03');
    assert.equal(await said(p), 'Standup lifted. Arrow keys pick a date, Enter drops, Escape cancels.');
    assert.equal((await logOf(p, 'fdy-calendar-lift')).length, 1);

    await p.pressKey('Escape');
    assert.equal(await lifted(p), false);
    assert.equal(await said(p), 'Move cancelled');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03', 'focus back on the origin date');
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
  });
});

test('move-check: a refused target shows its reason in a pill and the live region; a drop there does nothing; Tab cancels', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`window.refuse = { '2026-12-10': 'Stocktake day' }`);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowDown');
    assert.equal(await has(p, cell('2026-12-10'), 'is-drop-refused'), true);
    assert.equal(await has(p, cell('2026-12-10'), 'is-drop-target'), false);
    assert.deepEqual(await pill(p), { hidden: false, text: 'Stocktake day', ariaHidden: 'true' });
    const placed = await json(p, `(() => { const a = document.querySelector('body > .fdy-calendar__refusal').getBoundingClientRect(); const c = document.querySelector('${cell('2026-12-10')}').getBoundingClientRect(); return [Math.round(a.left - c.left), Math.round(a.top - c.top)]; })()`);
    assert.deepEqual(placed, [0, 0], 'the pill sits at the cell\'s corner');
    assert.equal(await said(p), 'To Thursday, December 10, 2026: Stocktake day');
    assert.deepEqual((await logOf(p, 'fdy-calendar-move-check')).slice(-1),
      [{ key: 'rapat', from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-10T09:00', end: '2026-12-10T10:00' }, date: '2026-12-10' }]);

    await p.pressEnter();
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), [], 'a refused drop does nothing');
    assert.equal(await lifted(p), true, 'the gesture stays on');
    assert.equal(await said(p), 'To Thursday, December 10, 2026: Stocktake day');

    await p.pressKey('ArrowRight');
    assert.equal(await has(p, cell('2026-12-11'), 'is-drop-target'), true);
    assert.equal(await pill(p), null, 'the pill leaves the page');
    assert.equal(await said(p), 'To Friday, December 11, 2026');

    await p.pressKey('Tab');
    assert.equal(await lifted(p), false);
    assert.equal(await said(p), 'Move cancelled');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03');
    assert.equal(await marks(p), 0);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
  });
});

test('lift: while wait() is pending every cell is checking, a target says "Checking", and a drop waits for the answer', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`window.waitMode = 'manual'`);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    assert.equal(await p.evalJS(`document.querySelectorAll('#cal .fdy-calendar__day.is-drop-checking').length`), 35);
    await p.pressKey('ArrowDown');
    assert.equal(await said(p), 'Checking');
    await p.pressKey('ArrowRight');
    assert.equal(await said(p), 'Checking');
    await p.pressEnter();
    await sleep(100);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), [], 'the drop waits for the answer');
    assert.equal(await lifted(p), true);

    await p.evalJS(`window.answer.resolve({ '2026-12-10': 'Closed for audit' })`);
    await p.waitFor(`window.log.some((e) => e.type === 'fdy-calendar-move')`);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'rapat', days: 8, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-11T09:00', end: '2026-12-11T10:00' } }]);
    await p.waitFor(`document.activeElement === document.querySelector('${cell('2026-12-11')} .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open')`);
    assert.equal(await said(p), 'Standup moved to Friday, December 11, 2026');
    assert.equal(await marks(p), 0);
  });
});

test('lift: wait() resolving with the target refused marks it and says the reason', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`window.waitMode = 'manual'`);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowDown');
    assert.equal(await said(p), 'Checking');
    await p.evalJS(`window.answer.resolve({ '2026-12-10': 'Closed for audit' })`);
    await p.waitFor(`document.querySelector('${cell('2026-12-10')}').classList.contains('is-drop-refused')`);
    assert.equal(await p.evalJS(`document.querySelectorAll('#cal .is-drop-checking').length`), 0);
    assert.deepEqual(await pill(p), { hidden: false, text: 'Closed for audit', ariaHidden: 'true' });
    assert.equal(await said(p), 'To Thursday, December 10, 2026: Closed for audit');
    await p.pressEnter();
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
    assert.equal(await lifted(p), true);
  });
});

test('lift: a rejected or malformed wait() cancels, says so and reports the cause; wait() after the dispatch throws', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`window.waitMode = 'manual'`);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.evalJS(`window.answer.reject(new Error('offline'))`);
    await p.waitFor(`!document.getElementById('cal').hasAttribute('data-lifted')`);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03', 'focus back on the origin date');
    assert.equal(await said(p), 'Could not check where Standup can go');
    assert.deepEqual(await json(p, 'window.reports'), ['Error: FreedayCalendar: the fdy-calendar-lift check for "rapat" in 2026-12 failed: offline']);
    assert.equal(await marks(p), 0);

    assert.match(await p.evalJS(`(() => { try { window.lateWait(Promise.resolve({})); return 'no throw'; } catch (e) { return e.name + ': ' + e.message; } })()`),
      /^TypeError: FreedayCalendar: wait\(\) was called after fdy-calendar-lift was dispatched/);

    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.evalJS(`window.answer.resolve('yes')`);
    await p.waitFor(`!document.getElementById('cal').hasAttribute('data-lifted')`);
    assert.match((await json(p, 'window.reports'))[1], /failed: fdy-calendar-lift: wait\(\) resolved to "yes", not an object mapping refused dates to reasons\./);
  });
});

test('move: a cancelled fdy-calendar-move keeps the gesture on and says the event was not moved; focus moved elsewhere cancels', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS('window.cancelMove = true');
    await liftFromPanel(p, '2026-12-03', 'cuti');
    await p.pressKey('ArrowRight');
    await p.pressEnter();
    assert.deepEqual(await preventedOf(p, 'fdy-calendar-move'), [true]);
    assert.equal(await lifted(p), true, 'the gesture stays on');
    assert.equal(await has(p, cell('2026-12-04'), 'is-drop-refused'), true);
    const none = await pill(p);
    assert.ok(none === null || none.hidden === true, 'no reason, no pill (none was ever made here)');
    assert.equal(await said(p), 'Ani on leave was not moved');

    await p.clickCenter(`${cell('2026-12-03')} .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open`);
    assert.equal(await lifted(p), false, 'focus on an event, off the dates, ends the lift');
    assert.equal(await said(p), 'Move cancelled');
    assert.equal(await marks(p), 0);
  });
});

test('result: a move the app ignores leaves focus on the origin date, and a later render with the old dates says it was not moved', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS('window.apply = false');
    await liftFromPanel(p, '2026-12-03', 'cuti');
    await p.pressKey('ArrowRight');
    assert.equal(await said(p), 'To Friday, December 4, 2026');
    await p.pressEnter();
    assert.deepEqual(await preventedOf(p, 'fdy-calendar-move'), [false]);
    assert.equal(await lifted(p), false);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03');
    await sleep(200);
    assert.equal(await said(p), 'To Friday, December 4, 2026', 'with no render, nothing more is said');

    await p.evalJS(`window.draw('2026-12', 'month')`);
    await p.waitFor(`document.querySelector('body > [data-fdy-live="calendar"]').textContent === 'Ani on leave was not moved'`);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03');
  });
});

test('result: a kit navigation inside the wait window is not the app\'s render: no "not moved", and focus stays where it went', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS('window.apply = false');
    await liftFromPanel(p, '2026-12-31', 'tahun');
    await p.pressKey('ArrowLeft');
    await p.pressEnter();
    assert.deepEqual(await preventedOf(p, 'fdy-calendar-move'), [false]);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-31');
    await p.evalJS(`(() => { const live = document.querySelector('body > [data-fdy-live="calendar"]'); window.heard = [];
      new MutationObserver(() => window.heard.push(live.textContent.replace(/ /g, ''))).observe(live, { childList: true, characterData: true, subtree: true }); })()`);
    /* January 2027 draws the year-end event again from 2026-12-31, its old start. */
    await p.pressKey('PageDown');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'January 2027'`);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-31')} .fdy-calendar__rows [data-key="tahun"]') !== null`), true);
    await sleep(100);
    assert.equal(await focused(p), 'fdy-calendar__date@2027-01-31', 'where PageDown put it');
    assert.deepEqual(await json(p, 'window.heard'), ['January 2027'], 'the month, and no "not moved"');

    /* The app's own render inside the window is still judged. */
    await p.evalJS(`window.draw('2027-01', 'month')`);
    await p.waitFor(`window.heard[window.heard.length - 1] === 'Year end was not moved'`);
  });
});

test('lift: PageDown past the drawn month asks for the next one and asks fdy-calendar-lift again; the drop lands there', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await liftFromPanel(p, '2026-12-31', 'tahun');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-31');
    await p.pressKey('PageDown');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'January 2027'`);
    assert.equal(await focused(p), 'fdy-calendar__date@2027-01-31');
    assert.equal(await has(p, cell('2027-01-31'), 'is-drop-target'), true);
    assert.deepEqual((await logOf(p, 'fdy-calendar-navigate')).slice(-1), [{ month: '2027-01', view: 'month', reason: 'keyboard' }]);
    const lifts = await logOf(p, 'fdy-calendar-lift');
    assert.equal(lifts.length, 2, 'asked again for the new month, once');
    assert.equal(lifts[1].targets.length, 35);
    assert.equal(lifts[1].targets[0].date, '2026-12-28');
    assert.equal(await said(p), 'To Sunday, January 31, 2027', 'the target, not the month title');

    await p.pressEnter();
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'tahun', days: 31, from: { start: '2026-12-31', end: '2027-01-01' }, to: { start: '2027-01-31', end: '2027-02-01' } }]);
    await p.waitFor(`document.activeElement === document.querySelector('${cell('2027-01-31')} .fdy-calendar__rows [data-key="tahun"] .fdy-calendar__open')`);
    assert.equal(await said(p), 'Year end moved to Sunday, January 31, 2027');
  });
});

test('lift: clicking another date picks it, clicking the target drops (desktop)', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.clickCenter(`${cell('2026-12-08')} .fdy-calendar__date`);
    assert.equal(await has(p, cell('2026-12-08'), 'is-drop-target'), true);
    assert.equal(await lifted(p), true);
    assert.equal(await said(p), 'To Tuesday, December 8, 2026');
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), [], 'a pick is not a drop');
    assert.equal((await logOf(p, 'fdy-calendar-day')).some((d) => d.date === '2026-12-08'), false, 'a pick is not a day click');
    await p.clickCenter(`${cell('2026-12-08')} .fdy-calendar__date`);
    const moves = await logOf(p, 'fdy-calendar-move');
    assert.equal(moves.length, 1);
    assert.equal(moves[0].days, 5);
    assert.equal(await lifted(p), false);
  });
});

test('lift (phone): a tap on a cell outside its date button picks that date; it never opens the panel or cancels', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p, 400);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    const r = await json(p, `(() => { const c = document.querySelector('${cell('2026-12-10')}').getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height - 4]; })()`);
    const hit = await p.evalJS(`(() => { const e = document.elementFromPoint(${r[0]}, ${r[1]}); return e.closest('.fdy-calendar__date') === null && e.closest('[data-date]').getAttribute('data-date'); })()`);
    assert.equal(hit, '2026-12-10', 'the tap lands on the cell, off its date button');
    await p.clickAt(r[0], r[1]);
    await sleep(150);
    assert.equal(await lifted(p), true, 'the lift stays on');
    assert.equal(await has(p, cell('2026-12-10'), 'is-drop-target'), true);
    assert.equal(await p.evalJS(`document.querySelectorAll('#cal .fdy-calendar__panel:not([hidden])').length`), 0, 'no panel opens');
    assert.equal((await logOf(p, 'fdy-calendar-day')).some((d) => d.date === '2026-12-10'), false);
    await p.clickAt(r[0], r[1]);
    const moves = await logOf(p, 'fdy-calendar-move');
    assert.equal(moves.length, 1, 'a second tap on the target drops');
    assert.equal(moves[0].days, 7);
  });
});

test('lift (desktop): a click on a cell outside its date button picks that date, focus goes to its date button, and Escape cancels', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p, 1024);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    const r = await json(p, `(() => { const c = document.querySelector('${cell('2026-12-15')}').getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height - 4]; })()`);
    const hit = await p.evalJS(`(() => { const e = document.elementFromPoint(${r[0]}, ${r[1]}); return e.closest('.fdy-calendar__date, .fdy-calendar__event, .fdy-calendar__more') === null && e.closest('[data-date]').getAttribute('data-date'); })()`);
    assert.equal(hit, '2026-12-15', 'the click lands on the cell, off its date button and its events');
    await p.clickAt(r[0], r[1]);
    assert.equal(await lifted(p), true, 'the lift stays on');
    assert.equal(await has(p, cell('2026-12-15'), 'is-drop-target'), true);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-15');
    assert.equal(await said(p), 'To Tuesday, December 15, 2026');
    assert.equal((await logOf(p, 'fdy-calendar-day')).some((d) => d.date === '2026-12-15'), false, 'a pick is not a day click');
    await p.pressKey('Escape');
    assert.equal(await lifted(p), false);
    assert.equal(await marks(p), 0);
    assert.equal(await said(p), 'Move cancelled');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03', 'back on the origin date');
  });
});

test('lift: a press inside the calendar that picks nothing gives focus back to the lift\'s date, and Escape still cancels', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p, 1024);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowRight');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-04');
    await p.clickCenter('#cal .fdy-calendar__weekdays [data-weekday]');
    await sleep(100);
    assert.equal(await lifted(p), true, 'a press inside the calendar is no move away');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-04', 'not left on <body>');
    assert.equal(await has(p, cell('2026-12-04'), 'is-drop-target'), true);
    await p.pressKey('Escape');
    assert.equal(await lifted(p), false);
    assert.equal(await marks(p), 0);
    assert.equal(await said(p), 'Move cancelled');
  });
});

test('lift: focus the user moves outside the calendar cancels it; a window blur does not', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowRight');
    /* Losing the window leaves document.activeElement where it was: not a move away. */
    await p.evalJS(`document.activeElement.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); window.dispatchEvent(new Event('blur'))`);
    await sleep(100);
    assert.equal(await lifted(p), true, 'a window blur keeps the lift');
    await p.clickAt(5, 5);
    await sleep(150);
    assert.equal(await lifted(p), false);
    assert.equal(await marks(p), 0);
    assert.equal(await said(p), 'Move cancelled');
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
  });
});

test('lift: Previous and Next announce the new month; a keyboard step that changes the month says the target', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.clickCenter('#cal .fdy-calendar__next');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'January 2027'`);
    assert.equal(await said(p), 'January 2027');
    await p.clickCenter('#cal .fdy-calendar__prev');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'December 2026'`);
    assert.equal(await said(p), 'December 2026');
    assert.equal(await lifted(p), true, 'the toolbar serves the lift');
  });
});

test('events: a listener that mutates from or to cannot corrupt the gesture or the result check', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`(() => { window.apply = false;
      document.getElementById('cal').addEventListener('fdy-calendar-lift', (e) => { e.detail.from.start = 'x'; e.detail.from.end = 'x'; });
      document.getElementById('cal').addEventListener('fdy-calendar-move-check', (e) => { window.lateRefuse = e.detail.refuse; window.checkFrom = JSON.stringify(e.detail.from); e.detail.from.start = 'x'; e.detail.to.start = 'x'; });
      document.getElementById('cal').addEventListener('fdy-calendar-move', (e) => { window.snap = JSON.parse(JSON.stringify(e.detail)); e.detail.from.start = 'x'; e.detail.to.start = 'x'; e.detail.to.end = 'x'; });
      return true; })()`);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowRight');
    assert.equal(await p.evalJS('window.checkFrom'), JSON.stringify({ start: '2026-12-03T09:00', end: '2026-12-03T10:00' }), 'the lift listener left from alone');
    await p.pressKey('ArrowRight');
    assert.equal(await p.evalJS('window.checkFrom'), JSON.stringify({ start: '2026-12-03T09:00', end: '2026-12-03T10:00' }), 'the check listener left from alone');
    await p.pressEnter();
    assert.deepEqual(await json(p, 'window.snap'), { key: 'rapat', days: 2, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-05T09:00', end: '2026-12-05T10:00' } });
    await p.evalJS(`window.events = FreedayCalendarLayout.applyCalendarMove(window.events, window.snap, { eventKey: (x) => x.key, withDates: (x, s, e) => Object.assign({}, x, { start: s, end: e }) }); window.draw('2026-12', 'month')`);
    await p.waitFor(`document.querySelector('body > [data-fdy-live="calendar"]').textContent.replace(/\\u00a0/g, '') === 'Standup moved to Saturday, December 5, 2026'`);
  });
});

test('move-check: refuse() after the dispatch throws a TypeError, as wait() does', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`document.getElementById('cal').addEventListener('fdy-calendar-move-check', (e) => { window.lateRefuse = e.detail.refuse; })`);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowRight');
    assert.match(await p.evalJS(`(() => { try { window.lateRefuse('no'); return 'no throw'; } catch (e) { return e.name + ': ' + e.message; } })()`),
      /^TypeError: FreedayCalendar: refuse\(\) was called after fdy-calendar-move-check was dispatched/);
    assert.equal(await has(p, cell('2026-12-04'), 'is-drop-refused'), false, 'the late call changed nothing');
  });
});

/* ---------- the pointer drag (Task 3) ---------- */

const centerOf = (p, sel) => json(p, `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
/* Raw CDP mouse, as browser/harness.mjs dragFromTo sends it, split so a spec can hold the button between moves. */
const mouse = (p, type, at) => p.cmd('Input.dispatchMouseEvent', type === 'mouseMoved'
  ? { type, x: at.x, y: at.y, button: 'left', buttons: 1 }
  : { type, x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
const press = async (p, at) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
  await mouse(p, 'mousePressed', at);
};
const glide = async (p, from, to) => {
  for (let i = 1; i <= 8; i++) {
    await mouse(p, 'mouseMoved', { x: Math.round(from.x + ((to.x - from.x) * i) / 8), y: Math.round(from.y + ((to.y - from.y) * i) / 8) });
    await sleep(16);
  }
};
const release = async (p, at) => {
  await mouse(p, 'mouseReleased', at);
  await sleep(60);
};
const ghost = (p) => json(p, `(() => { const g = document.querySelector('body > .fdy-calendar__ghost'); if (g === null) return null; const r = g.getBoundingClientRect();
  return { cls: g.className, text: g.textContent, ariaHidden: g.getAttribute('aria-hidden'), position: getComputedStyle(g).position, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; })()`);
const RAPAT = `${cell('2026-12-03')} .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open`;

test('drag: a single-date event dropped on another day moves by whole days, with a ghost and a target mark; the release opens nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const from = await centerOf(p, RAPAT);
    const to = await centerOf(p, cell('2026-12-10'));
    await press(p, from);
    await glide(p, from, to);
    assert.equal(await lifted(p), true);
    const g = await ghost(p);
    assert.equal(g.cls, 'fdy-calendar__ghost fdy-calendar__event');
    assert.equal(g.text, 'Standup');
    assert.equal(g.ariaHidden, 'true');
    assert.equal(g.position, 'fixed');
    assert.ok(to.x >= g.left && to.x <= g.right && to.y >= g.top && to.y <= g.bottom, 'the ghost is under the pointer: ' + JSON.stringify({ g, to }));
    assert.equal(await has(p, cell('2026-12-10'), 'is-drop-target'), true);
    assert.equal(await said(p), 'To Thursday, December 10, 2026');
    const lifts = await logOf(p, 'fdy-calendar-lift');
    assert.equal(lifts.length, 1);
    assert.equal(lifts[0].key, 'rapat');

    await release(p, to);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'rapat', days: 7, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-10T09:00', end: '2026-12-10T10:00' } }]);
    assert.equal(await ghost(p), null);
    assert.equal(await lifted(p), false);
    await p.waitFor(`document.activeElement === document.querySelector('${cell('2026-12-10')} .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open')`);
    assert.equal(await said(p), 'Standup moved to Thursday, December 10, 2026');
    assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [], 'the release is no click on the event');
  });
});

test('drag: a bar is held by the date under the pointer', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    /* Over the 4th, on the bar that starts in the 3rd's cell: the 3rd to the 5th, grabbed on the 4th. */
    const at = await json(p, `(() => { const b = document.querySelector('${cell('2026-12-03')} .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open').getBoundingClientRect();
      const c = document.querySelector('${cell('2026-12-04')}').getBoundingClientRect(); return { x: Math.round(c.left + c.width / 2), y: Math.round(b.top + b.height / 2) }; })()`);
    assert.equal(await p.evalJS(`document.elementFromPoint(${at.x}, ${at.y}).closest('[data-key]').getAttribute('data-key')`), 'cuti', 'the point is on the bar');
    const to = await centerOf(p, cell('2026-12-10'));
    await press(p, at);
    await glide(p, at, to);
    const lifts = await logOf(p, 'fdy-calendar-lift');
    assert.deepEqual(lifts[0].targets.find((x) => x.date === '2026-12-10'), { date: '2026-12-10', to: { start: '2026-12-09', end: '2026-12-11' } });
    await release(p, to);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'cuti', days: 6, from: { start: '2026-12-03', end: '2026-12-05' }, to: { start: '2026-12-09', end: '2026-12-11' } }]);
    await p.waitFor(`document.activeElement === document.querySelector('${cell('2026-12-09')} .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open')`);
  });
});

test('drag: a click without travel opens the event; a locked event never lifts', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.clickCenter(RAPAT);
    assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [{ key: 'rapat' }]);
    assert.deepEqual(await logOf(p, 'fdy-calendar-lift'), []);

    const from = await centerOf(p, `${cell('2026-12-25')} .fdy-calendar__rows [data-key="libur"] .fdy-calendar__open`);
    const to = await centerOf(p, cell('2026-12-26'));
    await press(p, from);
    await glide(p, from, to);
    assert.equal(await lifted(p), false);
    assert.equal(await ghost(p), null);
    await release(p, to);
    assert.deepEqual(await logOf(p, 'fdy-calendar-lift'), []);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
  });
});

test('drag: a release outside the grid cancels; Escape cancels mid-drag', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const from = await centerOf(p, RAPAT);
    const d10 = await centerOf(p, cell('2026-12-10'));
    const title = await centerOf(p, '#cal .fdy-calendar__title');
    await press(p, from);
    await glide(p, from, d10);
    await glide(p, d10, title);
    assert.equal(await p.evalJS(`document.querySelectorAll('#cal .is-drop-target, #cal .is-drop-refused').length`), 0, 'no cell under the pointer, no target');
    await release(p, title);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
    assert.equal(await said(p), 'Move cancelled');
    assert.equal(await ghost(p), null);
    assert.equal(await lifted(p), false);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03', 'focus on the grabbed date');

    await press(p, from);
    await glide(p, from, d10);
    assert.equal(await lifted(p), true);
    await p.pressKey('Escape');
    assert.equal(await lifted(p), false);
    assert.equal(await ghost(p), null);
    await release(p, d10);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
  });
});

test('drag: resting on Next changes the month, and again after another FLIP_MS; the drag carries on into it', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const from = await centerOf(p, RAPAT);
    const next = await centerOf(p, '#cal .fdy-calendar__next');
    await press(p, from);
    await glide(p, from, next);
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'January 2027'`, { timeout: 3000 });
    assert.equal(await said(p), 'January 2027', 'no target under the pointer: the flip says the month, as Next does');
    /* The pointer rests on Next: the render after the flip tracks it again and starts the next FLIP_MS. */
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'February 2027'`, { timeout: 3000 });
    assert.equal(await said(p), 'February 2027');
    assert.deepEqual((await logOf(p, 'fdy-calendar-navigate')).slice(-2),
      [{ month: '2027-01', view: 'month', reason: 'drag' }, { month: '2027-02', view: 'month', reason: 'drag' }]);
    const lifts = await logOf(p, 'fdy-calendar-lift');
    assert.equal(lifts.length, 3, 'asked again for each month drawn');
    assert.equal(lifts[1].targets[0].date, '2026-12-28');
    assert.equal(lifts[2].targets.length, 28, 'February 2027 is four weeks');
    assert.equal(lifts[2].targets[0].date, '2027-02-01');
    const to = await centerOf(p, cell('2027-02-11'));
    await glide(p, next, to);
    assert.equal(await has(p, cell('2027-02-11'), 'is-drop-target'), true);
    await release(p, to);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'rapat', days: 70, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2027-02-11T09:00', end: '2027-02-11T10:00' } }]);
    await p.waitFor(`document.activeElement === document.querySelector('${cell('2027-02-11')} .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open')`);
    assert.equal(await p.evalJS(`document.querySelector('#cal .fdy-calendar__title').textContent`), 'February 2027');
  });
});

test('drag: released on a refused date it stays lifted there; a tap picks another date and a second tap drops', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`window.refuse = { '2026-12-10': 'Stocktake day' }`);
    const from = await centerOf(p, RAPAT);
    const d10 = await centerOf(p, cell('2026-12-10'));
    await press(p, from);
    await glide(p, from, d10);
    assert.equal(await has(p, cell('2026-12-10'), 'is-drop-refused'), true);
    await release(p, d10);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
    assert.equal(await lifted(p), true, 'the gesture stays on');
    assert.equal(await ghost(p), null);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-10');
    assert.deepEqual(await pill(p), { hidden: false, text: 'Stocktake day', ariaHidden: 'true' });
    assert.equal(await said(p), 'To Thursday, December 10, 2026: Stocktake day');

    await p.clickCenter(`${cell('2026-12-11')} .fdy-calendar__date`);
    assert.equal(await has(p, cell('2026-12-11'), 'is-drop-target'), true);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-11');
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), [], 'the first tap only picks');
    await p.clickCenter(`${cell('2026-12-11')} .fdy-calendar__date`);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'rapat', days: 8, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-11T09:00', end: '2026-12-11T10:00' } }]);
    await p.waitFor(`document.activeElement === document.querySelector('${cell('2026-12-11')} .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open')`);
  });
});

test('touch: a press held HOLD_MS drags the event; a swipe lifts nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p, 1024);
    const from = await centerOf(p, RAPAT);
    const to = await centerOf(p, cell('2026-12-10'));
    await p.touchDrag(from.x, from.y, to.x, to.y, 400);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'rapat', days: 7, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-10T09:00', end: '2026-12-10T10:00' } }]);
    assert.equal(await lifted(p), false);
    assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [], 'the drag opens nothing');
    /* The drag armed the click swallow, and a finger that travelled sends no click to use it up. A keyboard click
       (detail 0) inside that window is no tap's click: it goes through. */
    await p.waitFor(`document.activeElement === document.querySelector('${cell('2026-12-10')} .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open')`);
    await p.pressEnter();
    assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [{ key: 'rapat' }], 'a keyboard click right after a drag is not swallowed');

    const bar = await centerOf(p, `${cell('2026-12-03')} .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open`);
    const far = await centerOf(p, cell('2026-12-17'));
    await p.touchDrag(bar.x, bar.y, far.x, far.y, 0);
    assert.equal((await logOf(p, 'fdy-calendar-lift')).length, 1, 'the swipe started no gesture');
    assert.equal((await logOf(p, 'fdy-calendar-move')).length, 1);
  });
});

test('drag: a release outside the calendar cancels and leaves no press behind, so a later lift still ends on a click outside', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const from = await centerOf(p, RAPAT);
    const d10 = await centerOf(p, cell('2026-12-10'));
    const out = { x: 5, y: 5 };
    assert.equal(await p.evalJS(`document.getElementById('cal').contains(document.elementFromPoint(5, 5))`), false, 'the point is outside the calendar');
    await press(p, from);
    await glide(p, from, d10);
    assert.equal(await lifted(p), true);
    await glide(p, d10, out);
    await release(p, out);
    assert.equal(await lifted(p), false, 'the root heard the release outside it');
    assert.equal(await ghost(p), null);
    assert.equal(await said(p), 'Move cancelled');
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);

    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.clickAt(out.x, out.y);
    await sleep(150);
    assert.equal(await lifted(p), false, 'the drag left no press inside behind');
  });
});

/* ---------- fix round 1 ---------- */

/* A finger held down through CDP touch, split so a spec can act between the hold and the lift. */
const touchStart = async (p, at) => {
  await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await p.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
};
const touchGlide = async (p, from, to) => {
  for (let i = 1; i <= 10; i++) {
    await p.cmd('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(from.x + ((to.x - from.x) * i) / 10), y: Math.round(from.y + ((to.y - from.y) * i) / 10) }] });
    await sleep(16);
  }
};
const touchEnd = async (p) => {
  await p.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(300);
  await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
};

test('touch: a hold released in place cancels and opens nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p, 1024);
    const from = await centerOf(p, RAPAT);
    await touchStart(p, from);
    await sleep(330);
    assert.equal(await lifted(p), true, 'the hold became a drag');
    assert.notEqual(await ghost(p), null);
    await touchEnd(p);
    assert.equal(await lifted(p), false);
    assert.equal(await said(p), 'Move cancelled');
    assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [], "the tap's click after the hold is swallowed");
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
    await p.clickCenter(RAPAT);
    assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [{ key: 'rapat' }], 'the next press ends the swallow');
  });
});

test('touch: a calendar removed mid-drag ends it: no ghost, no flip on the detached root, page touch not blocked', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p, 1024);
    await p.evalJS(`window.navs = 0; document.getElementById('cal').addEventListener('fdy-calendar-navigate', () => { window.navs++; });
      window.tm = []; window.addEventListener('touchmove', (e) => { window.tm.push(e.defaultPrevented); }, { passive: true }); true`);
    const from = await centerOf(p, RAPAT);
    const next = await centerOf(p, '#cal .fdy-calendar__next');
    await touchStart(p, from);
    await sleep(330);
    await touchGlide(p, from, next);
    assert.equal(await lifted(p), true);
    assert.equal((await json(p, 'window.tm')).slice(-1)[0], true, 'while the drag is on, its touchmoves are cancelled');
    await p.evalJS(`window.keep = document.getElementById('cal'); window.keep.remove(); true`);
    await sleep(1100);
    assert.equal(await ghost(p), null, 'the ghost went with the calendar');
    assert.equal(await p.evalJS('window.navs'), 0, 'no flip on the detached root after FLIP_MS');
    assert.equal(await p.evalJS(`window.keep.hasAttribute('data-lifted')`), false);
    /* That finger's events go to the node it touched, now off the page: a new finger on the page asks the question. */
    await touchEnd(p);
    const seen = (await json(p, 'window.tm')).length;
    const spot = { x: 40, y: 20 };
    assert.equal(await p.evalJS(`document.elementFromPoint(${spot.x}, ${spot.y}) === document.body`), true, 'the new finger lands on the page');
    await touchStart(p, spot);
    await touchGlide(p, spot, { x: 40, y: 60 });
    const after = (await json(p, 'window.tm')).slice(seen);
    assert.ok(after.length > 0, 'the page heard the new finger');
    assert.deepEqual(after.filter((x) => x), [], 'a touchmove on the page is not blocked any more');
    await touchEnd(p);
  });
});

test('drag: a bubbling lostpointercapture from the pressed button does not cancel while the root holds the capture', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`document.addEventListener('pointerdown', (e) => { window.pid = e.pointerId; }, true); true`);
    const from = await centerOf(p, RAPAT);
    const d10 = await centerOf(p, cell('2026-12-10'));
    await press(p, from);
    await glide(p, from, d10);
    assert.equal(await lifted(p), true);
    /* Synthetic on purpose: an engine that captures a touch implicitly on the pressed __open fires this when the root
       takes the capture, and no engine this suite drives produces it for real. */
    await p.evalJS(`document.querySelector(${JSON.stringify(RAPAT)}).dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true, pointerId: window.pid })); true`);
    assert.equal(await lifted(p), true, 'the drag carries on');
    assert.notEqual(await ghost(p), null);
    await release(p, d10);
    assert.equal((await logOf(p, 'fdy-calendar-move')).length, 1);
  });
});

test('drag: the drop lands where the pointer is released', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const from = await centerOf(p, RAPAT);
    const d10 = await centerOf(p, cell('2026-12-10'));
    const d11 = await centerOf(p, cell('2026-12-11'));
    await press(p, from);
    await glide(p, from, d10);
    assert.equal(await has(p, cell('2026-12-10'), 'is-drop-target'), true);
    await release(p, d11);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'rapat', days: 8, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-11T09:00', end: '2026-12-11T10:00' } }]);
  });
});

test('touch: a hold that replaces a lift says the lift was cancelled', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p, 1024);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    assert.equal(await said(p), 'Standup lifted. Arrow keys pick a date, Enter drops, Escape cancels.');
    const bar = await centerOf(p, `${cell('2026-12-03')} .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open`);
    await touchStart(p, bar);
    await sleep(330);
    assert.equal(await lifted(p), true);
    assert.equal(await said(p), 'Move cancelled');
    const lifts = await logOf(p, 'fdy-calendar-lift');
    assert.deepEqual(lifts.map((l) => l.key), ['rapat', 'cuti']);
    await touchEnd(p);
    assert.equal(await lifted(p), false);
  });
});

test('drag: a re-render between the press and the slop still drags the event, found again by its key', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const from = await centerOf(p, RAPAT);
    const d10 = await centerOf(p, cell('2026-12-10'));
    await press(p, from);
    await p.evalJS(`window.draw('2026-12', 'month'); true`);
    await glide(p, from, d10);
    assert.equal(await lifted(p), true, 'the drag started on the redrawn event');
    await release(p, d10);
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'),
      [{ key: 'rapat', days: 7, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-10T09:00', end: '2026-12-10T10:00' } }]);
  });
});

test('press: presses inside the calendar leave no document listeners behind', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const count = async () => {
      /* cmd resolves with the whole CDP message: the answer is in .result. */
      const d = await p.cmd('Runtime.evaluate', { expression: 'document' });
      const l = await p.cmd('DOMDebugger.getEventListeners', { objectId: d.result.result.objectId });
      if (!l.result) throw new Error('DOMDebugger.getEventListeners failed: ' + JSON.stringify(l));
      return l.result.listeners.filter((x) => x.type === 'pointerup' || x.type === 'pointercancel').length;
    };
    await p.clickCenter('#cal .fdy-calendar__title');
    const before = await count();
    for (let i = 0; i < 3; i++) await p.clickCenter('#cal .fdy-calendar__title');
    assert.equal(await count(), before);
  });
});

test('drag: a calendar removed mid-drag loses the capture on the document, and the drag ends at the next move', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    const from = await centerOf(p, RAPAT);
    const d10 = await centerOf(p, cell('2026-12-10'));
    await press(p, from);
    await glide(p, from, d10);
    assert.notEqual(await ghost(p), null);
    await p.evalJS(`window.keep = document.getElementById('cal'); window.keep.remove(); true`);
    await mouse(p, 'mouseMoved', { x: 20, y: 20 });
    await sleep(50);
    assert.equal(await ghost(p), null, 'the ghost went with the calendar');
    assert.equal(await p.evalJS(`window.keep.hasAttribute('data-lifted')`), false);
    await release(p, { x: 20, y: 20 });
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
  });
});

/* ---------- WebKit's focus on a click ---------- */

/* Safari on a desktop and a tap on an iPad focus no button on a click, and the press still takes focus off whatever
   had it. Chrome does both once a capture-phase mousedown on a button is cancelled and the focused element blurred, as
   WebKit's own mousedown does when it finds nothing to focus. The input stays real CDP mouse input. */
const webkitFocus = (p) => p.evalJS(`document.addEventListener('mousedown', (e) => {
  if (!e.target.closest || e.target.closest('button') === null) return;
  e.preventDefault();
  if (document.activeElement !== null && document.activeElement !== document.body) document.activeElement.blur();
}, true); true`);

/* Lift Standup, make the 7th the target, then click Warehouse move's bar over the 8th: the bar's segment that starts
   in the 7th's cell. A pick of that cell would land on the target and drop. */
const clickEventDuringLift = async (p) => {
  await liftFromPanel(p, '2026-12-03', 'rapat');
  await p.clickCenter(`${cell('2026-12-07')} .fdy-calendar__date`);
  assert.equal(await has(p, cell('2026-12-07'), 'is-drop-target'), true, 'the 7th is the target');
  const at = await json(p, `(() => { const b = document.querySelector('${cell('2026-12-07')} .fdy-calendar__rows [data-key="proyek"] .fdy-calendar__open').getBoundingClientRect();
    const c = document.querySelector('${cell('2026-12-08')}').getBoundingClientRect(); return { x: Math.round(c.left + c.width / 2), y: Math.round(b.top + b.height / 2) }; })()`);
  assert.equal(await p.evalJS(`document.elementFromPoint(${at.x}, ${at.y}).closest('[data-key]').getAttribute('data-key')`), 'proyek', 'the point is on the bar');
  await p.clickAt(at.x, at.y);
  await sleep(100);
  assert.deepEqual(await logOf(p, 'fdy-calendar-move'), [], 'no move');
  assert.equal(await lifted(p), false, 'the lift ended');
  assert.equal(await marks(p), 0);
  assert.equal(await said(p), 'Move cancelled');
  assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [{ key: 'proyek' }], 'the clicked event opens');
};

test('lift (WebKit focus): a click on an event in a cell ends the lift and opens that event; "+N more" opens the day', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await webkitFocus(p);
    await clickEventDuringLift(p);

    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowRight');
    assert.equal(await has(p, cell('2026-12-04'), 'is-drop-target'), true);
    await p.clickCenter(`${cell('2026-12-03')} .fdy-calendar__more`);
    await sleep(100);
    assert.equal(await lifted(p), false, 'the lift ended');
    assert.equal(await said(p), 'Move cancelled');
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel').hidden`), false, 'the day panel opened');
    assert.deepEqual(await logOf(p, 'fdy-calendar-move'), []);
  });
});

test('lift (Chromium focus): a click on an event in a cell ends the lift and opens that event, as on WebKit', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await clickEventDuringLift(p);
  });
});

test('lift (WebKit focus): after Next the lift keeps focus on a drawn date, and Escape still cancels', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await webkitFocus(p);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    for (const title of ['January 2027', 'February 2027']) {
      await p.clickCenter('#cal .fdy-calendar__next');
      await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === '${title}'`);
      await sleep(50);
      assert.equal(await p.evalJS(`document.getElementById('cal').contains(document.activeElement) && document.activeElement.matches('.fdy-calendar__day[data-date] .fdy-calendar__date')`),
        true, `focus on a drawn date in ${title}, got ${await focused(p)}`);
      assert.equal(await lifted(p), true, 'the toolbar serves the lift');
    }
    await p.pressKey('Escape');
    assert.equal(await lifted(p), false);
    assert.equal(await said(p), 'Move cancelled');
  });
});

test('pill: a refusal pill leaves the document when the gesture ends', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await open(p);
    await p.evalJS(`window.refuse = { '2026-12-10': 'Stocktake day' }`);
    await liftFromPanel(p, '2026-12-03', 'rapat');
    await p.pressKey('ArrowDown');
    assert.equal(await p.evalJS(`document.querySelectorAll('.fdy-calendar__refusal').length`), 1);
    await p.pressKey('Escape');
    assert.equal(await lifted(p), false);
    assert.equal(await p.evalJS(`document.querySelectorAll('.fdy-calendar__refusal').length`), 0, 'no pill left behind');
  });
});
