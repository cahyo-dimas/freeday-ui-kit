/* Browser regression spec, the event calendar on markup another stack drew, and its Blazor bridge
 * (spec docs/superpowers/specs/2026-12-05-event-calendar-design.md §6). Run via `npm run test:browser`. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
before(async () => {
  if (skip === false) await buildEntries();
});
const ready = async (p) => {
  await p.setViewport(1280, 800);
  await p.waitFor('window.ready === true && document.querySelector("#cal[data-fdy-calendar-ready]")');
};
const D9 = '#cal .fdy-calendar__day[data-date="2026-12-09"]';

test('foreign markup: init fills the kit strings and leaves the structure alone', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    assert.equal(await p.evalJS('document.querySelector("#cal .fdy-calendar__title").textContent'), 'December 2026');
    assert.equal(await p.evalJS(`document.querySelector('${D9} .fdy-calendar__more').textContent`), '+1 more');
    assert.equal(await p.evalJS(`document.querySelector('${D9} .fdy-calendar__date').getAttribute('aria-label')`), 'Wednesday, December 9, 2026, 2 events');
    assert.equal(await p.evalJS(`document.querySelector('${D9} .fdy-calendar__rows time').textContent`), '01:30 PM');
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__week").length'), 1);
    assert.equal(await p.evalJS(`document.querySelector('${D9} .fdy-calendar__date').getAttribute('tabindex')`), '0');
  });
});

test('foreign markup: navigation has no default; the stack renders the answer', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    await p.evalJS(`window.nav = []; document.getElementById('cal').addEventListener('fdy-calendar-navigate', e => window.nav.push(e.detail))`);
    await p.clickCenter('#cal .fdy-calendar__next');
    assert.deepEqual(await json(p, 'window.nav'), [{ month: '2027-01', view: 'month', reason: 'next' }]);
    assert.equal(await p.evalJS('document.querySelector("#cal .fdy-calendar__title").textContent'), 'December 2026');
    await p.evalJS(`document.getElementById('cal').setAttribute('data-month', '2027-01')`);
    await p.waitFor('document.querySelector("#cal .fdy-calendar__title").textContent === "January 2027"');
  });
});

test('foreign markup: a re-render that replaces the focused date gives focus back to the same date', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    /* A real click first: under --headless=new (Chrome 158 in CI) a page that has had no input is not focused, and
       a scripted focus() there fires no focusin, so the calendar never learns focus was inside. */
    await p.clickAt(5, 790);
    await p.evalJS(`document.querySelector('#cal [data-date="2026-12-10"] .fdy-calendar__date').focus()`);
    await p.evalJS(`(() => { const w = document.getElementById('week'); w.replaceWith(w.cloneNode(true)); })()`);
    await p.waitFor(`document.activeElement && document.activeElement.closest('[data-date]') && document.activeElement.closest('[data-date]').dataset.date === '2026-12-10'`);
    await p.clickAt(5, 790);
    await p.evalJS(`(() => { const w = document.getElementById('week'); w.replaceWith(w.cloneNode(true)); })()`);
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(await p.evalJS(`document.activeElement === document.body`), true, 'focus that left on purpose is not pulled back');
  });
});

test('calendarOn: navigate is cancelled and forwarded, open forwarded, the kit opens the panel when day is not named', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen' })`);
    await p.evalJS(`window.dayPrevented = []; document.addEventListener('fdy-calendar-day', e => window.dayPrevented.push(e.defaultPrevented))`);
    await p.clickCenter('#cal .fdy-calendar__prev');
    await p.clickCenter('#oAudit');
    await p.clickCenter(`${D9} .fdy-calendar__date`);
    await p.waitFor(`!document.querySelector('${D9} .fdy-calendar__panel').hidden`);
    assert.deepEqual(await json(p, 'window.calls'), [
      { method: 'OnNavigate', detail: { month: '2026-11', view: 'month', reason: 'prev' } },
      { method: 'OnOpen', detail: { key: 'audit' } },
    ]);
    assert.deepEqual(await json(p, 'window.dayPrevented'), [false]);
  });
});

test('calendarOn with day: the day click is cancelled and forwarded; .NET opens the panel with openDay', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen', day: 'OnDay' })`);
    await p.clickCenter(`${D9} .fdy-calendar__date`);
    assert.equal(await p.evalJS(`document.querySelector('${D9} .fdy-calendar__panel').hidden`), true);
    assert.deepEqual(await json(p, 'window.calls'), [{ method: 'OnDay', detail: { date: '2026-12-09' } }]);
    assert.equal(await p.evalJS(`FreedayCalendar.openDay(document.getElementById('cal'), '2026-12-09')`), true);
    assert.equal(await p.evalJS(`document.querySelector('${D9} .fdy-calendar__panel').hidden`), false);
  });
});

test('calendarOn: off() removes every listener; bad method names throw', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen', day: 'OnDay' })`);
    await p.evalJS('FreedayBlazor.off(window.token)');
    await p.clickCenter('#cal .fdy-calendar__next');
    await p.clickCenter('#oAudit');
    assert.deepEqual(await json(p, 'window.calls'), []);
    const msg = await p.evalJS(`(() => { try { FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { open: 'OnOpen' }); return 'no throw'; } catch (e) { return e.constructor.name + ': ' + e.message; } })()`);
    assert.match(msg, /^TypeError: FreedayBlazor\.calendarOn: methods\.navigate/);
  });
});

test('today: the browser\'s own local date', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    const got = await json(p, `(() => { const d = new Date(); const pad = (n) => String(n).padStart(2, '0');
      return { kit: FreedayBlazor.today(), page: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) }; })()`);
    assert.equal(got.kit, got.page);
  });
});

test('load order: calendar-layout, calendar, popover as separate script tags still hydrate and open a panel', { skip }, async () => {
  await withPage(fixture('calendar-script-order.html'), async (p) => {
    await ready(p);
    await p.clickCenter(`${D9} .fdy-calendar__date`);
    await p.waitFor(`!document.querySelector('${D9} .fdy-calendar__panel').hidden`);
    assert.deepEqual(await json(p, 'window.errs'), []);
  });
});

test('calendarOn: a keyboard step past the drawn week lands on the date reached once the stack draws it', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen' })`);
    await p.evalJS(`document.querySelector('#cal [data-date="2026-12-13"] .fdy-calendar__date').focus()`);
    await p.pressKey('ArrowRight');
    assert.deepEqual(await json(p, 'window.calls'), [{ method: 'OnNavigate', detail: { month: '2026-12', view: 'month', reason: 'keyboard' } }]);
    await p.evalJS(`(() => { const w = document.getElementById('week'); const n = w.cloneNode(true);
      [...n.querySelectorAll('.fdy-calendar__day')].forEach((d, i) => { const iso = '2026-12-' + (14 + i); d.setAttribute('data-date', iso); d.querySelector('.fdy-calendar__date').textContent = String(14 + i); });
      w.replaceWith(n); })()`);
    await p.waitFor(`document.activeElement && document.activeElement.closest('[data-date]') && document.activeElement.closest('[data-date]').dataset.date === '2026-12-14'`);
    assert.equal(await p.evalJS(`document.querySelector('#cal .fdy-calendar__date[tabindex="0"]').closest('[data-date]').dataset.date`), '2026-12-14');
  });
});

test('live region: after a cancelled navigate, the redrawn month is announced', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen' })`);
    await p.clickCenter('#cal .fdy-calendar__next');
    assert.equal(await p.evalJS('document.querySelector(\'[data-fdy-live="calendar"]\')'), null, 'nothing before the stack redraws');
    await p.evalJS(`document.getElementById('cal').setAttribute('data-month', '2027-01')`);
    await p.waitFor(`document.querySelector('[data-fdy-live="calendar"]') && document.querySelector('[data-fdy-live="calendar"]').textContent.trim() === 'January 2027'`);
  });
});

test('calendarOn: a keyboard step the stack never draws is forgotten once the user moves on', { skip }, async () => {
  await withPage(fixture('blazor-calendar.html'), async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen', day: 'OnDay' })`);
    await p.evalJS(`document.querySelector('#cal [data-date="2026-12-13"] .fdy-calendar__date').focus()`);
    await p.pressKey('ArrowRight');
    await p.clickCenter('#cal [data-date="2026-12-10"] .fdy-calendar__date');
    await p.clickCenter('#cal .fdy-calendar__next');
    await p.evalJS(`(() => { const w = document.getElementById('week'); const n = w.cloneNode(true);
      [...n.querySelectorAll('.fdy-calendar__day')].forEach((d, i) => { d.setAttribute('data-date', '2026-12-' + (14 + i)); d.querySelector('.fdy-calendar__date').textContent = String(14 + i); });
      w.replaceWith(n); })()`);
    await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))))');
    assert.equal(await p.evalJS('document.activeElement.classList.contains("fdy-calendar__next")'), true, 'focus stays on the toolbar control');
  });
});

/* 3.39.0: the bridge for a movable calendar. lift hands .NET's answer to the kit's wait(); move is forwarded and never
   cancelled. Real CDP mouse input, as browser/harness.mjs dragFromTo sends it, split to hold the button. */
const MOVE_PAGE = fixture('blazor-calendar-move.html');
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
const centerIn = (p, sel) => json(p, `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
const mouseAt = (p, type, at) => p.cmd('Input.dispatchMouseEvent', type === 'mouseMoved'
  ? { type, x: at.x, y: at.y, button: 'left', buttons: 1 }
  : { type, x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
const glideTo = async (p, from, to) => {
  for (let i = 1; i <= 8; i++) {
    await mouseAt(p, 'mouseMoved', { x: Math.round(from.x + ((to.x - from.x) * i) / 8), y: Math.round(from.y + ((to.y - from.y) * i) / 8) });
    await sleepMs(16);
  }
};
const dragAudit = async (p, beforeRelease) => {
  const from = await centerIn(p, '#oAudit');
  const d10 = await centerIn(p, '#cal .fdy-calendar__day[data-date="2026-12-10"]');
  const d11 = await centerIn(p, '#cal .fdy-calendar__day[data-date="2026-12-11"]');
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x, y: from.y });
  await mouseAt(p, 'mousePressed', from);
  await glideTo(p, from, d10);
  await beforeRelease(d10);
  await glideTo(p, d10, d11);
  await mouseAt(p, 'mouseReleased', d11);
  await sleepMs(60);
};

test('calendarOn with lift and move: .NET\'s answer reaches wait() and closes the refused date; the drop is forwarded uncancelled', { skip }, async () => {
  await withPage(MOVE_PAGE, async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen', lift: 'OnLift', move: 'OnMove' })`);
    await p.evalJS(`window.movePrevented = []; document.addEventListener('fdy-calendar-move', (e) => window.movePrevented.push(e.defaultPrevented))`);
    await dragAudit(p, async () => {
      await p.waitFor(`document.querySelector('#cal [data-date="2026-12-10"]').classList.contains('is-drop-refused')`);
      assert.equal(await p.evalJS(`document.querySelector('body > .fdy-calendar__refusal').textContent`), 'Stocktake day');
    });
    const calls = await json(p, 'window.calls');
    assert.deepEqual(calls.map((c) => c.method), ['OnLift', 'OnMove']);
    assert.equal(calls[0].detail.key, 'audit');
    assert.deepEqual(calls[0].detail.from, { start: '2026-12-09T13:30', end: '2026-12-09T15:00' });
    assert.equal(calls[0].detail.targets.length, 7);
    assert.deepEqual(calls[0].detail.targets[3], { date: '2026-12-10', to: { start: '2026-12-10T13:30', end: '2026-12-10T15:00' } });
    assert.equal('wait' in calls[0].detail, false, 'wait() does not cross to .NET');
    assert.deepEqual(calls[1].detail,
      { key: 'audit', days: 2, from: { start: '2026-12-09T13:30', end: '2026-12-09T15:00' }, to: { start: '2026-12-11T13:30', end: '2026-12-11T15:00' } });
    assert.deepEqual(await json(p, 'window.movePrevented'), [false], 'the bridge never cancels the move');
  });
});

test('calendarOn: off() removes lift and move too; a bad lift name throws', { skip }, async () => {
  await withPage(MOVE_PAGE, async (p) => {
    await ready(p);
    await p.evalJS(`window.token = FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'OnNavigate', open: 'OnOpen', lift: 'OnLift', move: 'OnMove' })`);
    await p.evalJS('FreedayBlazor.off(window.token)');
    await dragAudit(p, async () => {
      assert.equal(await p.evalJS(`document.querySelectorAll('#cal .is-drop-checking, #cal .is-drop-refused').length`), 0, 'no answer is awaited');
    });
    assert.deepEqual(await json(p, 'window.calls'), []);
    const msg = await p.evalJS(`(() => { try { FreedayBlazor.calendarOn(document.getElementById('cal'), window.ref, { navigate: 'N', open: 'O', lift: '' }); return 'no throw'; } catch (e) { return e.constructor.name + ': ' + e.message; } })()`);
    assert.match(msg, /^TypeError: FreedayBlazor\.calendarOn: methods\.lift must name/);
  });
});
