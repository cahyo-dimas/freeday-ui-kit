/* Browser regression spec, the event calendar (spec docs/superpowers/specs/2026-12-05-event-calendar-design.md).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome. */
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

const open = async (p, width) => {
  await p.setViewport(width || 1280, 900);
  await p.waitFor('window.ready === true && document.querySelector("#cal[data-fdy-calendar-ready]")');
};
const cell = (iso) => `#cal .fdy-calendar__day[data-date="${iso}"]`;
const text = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).textContent`);
const attr = (p, sel, name) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).getAttribute(${JSON.stringify(name)})`);

test('render: five Monday-first weeks, weekday abbreviations, and the kit strings', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__week").length'), 5);
    assert.deepEqual(await json(p, '[...document.querySelectorAll("#cal .fdy-calendar__week")].map(w => w.querySelectorAll(".fdy-calendar__day").length)'), [7, 7, 7, 7, 7]);
    assert.deepEqual(await json(p, '[...document.querySelectorAll("#cal [role=columnheader] abbr")].map(a => a.title + "/" + a.textContent)'),
      ['Monday/Mon', 'Tuesday/Tue', 'Wednesday/Wed', 'Thursday/Thu', 'Friday/Fri', 'Saturday/Sat', 'Sunday/Sun']);
    assert.equal(await text(p, '#cal .fdy-calendar__title'), 'December 2026');
    assert.equal(await attr(p, '#cal .fdy-calendar__prev', 'aria-label'), 'Previous month');
    assert.equal(await attr(p, '#cal .fdy-calendar__next', 'aria-label'), 'Next month');
    assert.equal(await text(p, '#cal .fdy-calendar__today'), 'Today');
    assert.equal(await attr(p, '#cal .fdy-calendar__views', 'aria-label'), 'View');
    assert.deepEqual(await json(p, '[...document.querySelectorAll("#cal .fdy-calendar__views button")].map(b => b.textContent + ":" + b.getAttribute("aria-pressed"))'), ['Month:true', 'Agenda:false']);
    assert.equal(await p.axName('#cal .fdy-calendar__month'), 'December 2026', 'the grid is labelled by the title');
  });
});

test('render: date labels state the count; today is marked; outside days are flagged', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    assert.equal(await attr(p, cell('2026-12-03') + ' .fdy-calendar__date', 'aria-label'), 'Thursday, December 3, 2026, 4 events');
    assert.equal(await attr(p, cell('2026-12-04') + ' .fdy-calendar__date', 'aria-label'), 'Friday, December 4, 2026, 1 event');
    assert.equal(await attr(p, cell('2026-12-01') + ' .fdy-calendar__date', 'aria-label'), 'Tuesday, December 1, 2026');
    assert.equal(await attr(p, cell('2026-12-05') + ' .fdy-calendar__date', 'aria-current'), 'date');
    assert.equal(await p.evalJS('document.querySelectorAll("#cal [aria-current=date]").length'), 1);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-11-30')}').hasAttribute('data-outside')`), true);
  });
});

test('render: bars span their days, cut at the week edge, and stay above the next cells', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const bar = cell('2026-12-03') + ' .fdy-calendar__rows [data-key="cuti"]';
    assert.equal(await attr(p, bar, 'data-span'), '3');
    const edges = await json(p, `(() => {
      const b = document.querySelector('${bar}').getBoundingClientRect();
      const s = document.querySelector('${cell('2026-12-03')}').getBoundingClientRect();
      const e = document.querySelector('${cell('2026-12-05')}').getBoundingClientRect();
      return { left: Math.round(b.left - s.left), right: Math.round(e.right - b.right) };
    })()`);
    assert.ok(edges.left >= -1 && edges.left <= 8, 'starts inside its first cell: ' + JSON.stringify(edges));
    assert.ok(edges.right >= -1 && edges.right <= 8, 'ends inside its last cell: ' + JSON.stringify(edges));
    const hit = await p.evalJS(`(() => {
      const b = document.querySelector('${bar}').getBoundingClientRect();
      const mid = document.querySelector('${cell('2026-12-04')}').getBoundingClientRect();
      const el = document.elementFromPoint(mid.left + mid.width / 2, b.top + b.height / 2);
      return el && el.closest('[data-key]') ? el.closest('[data-key]').getAttribute('data-key') : null;
    })()`);
    assert.equal(hit, 'cuti', 'the next cell does not paint over the bar');
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-06')} [data-key="proyek"]').hasAttribute('data-continues-after')`), true);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-07')} [data-key="proyek"]').hasAttribute('data-continues-before')`), true);
  });
});

test('render: a crowded day keeps a row for "+N more", and the panel lists every event', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('${cell('2026-12-03')} .fdy-calendar__rows > li')].map(li => li.getAttribute('data-key') || 'spacer')`), ['cuti', 'rapat']);
    assert.equal(await text(p, cell('2026-12-03') + ' .fdy-calendar__more'), '+2 more');
    assert.deepEqual(await json(p, `[...document.querySelectorAll('${cell('2026-12-03')} .fdy-calendar__panel [data-key]')].map(li => li.getAttribute('data-key'))`), ['cuti', 'rapat', 'audit', 'demo']);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel').hidden`), true);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-01')} .fdy-calendar__panel')`), null, 'an empty day has no panel');
    assert.equal(await text(p, cell('2026-12-03') + ' .fdy-calendar__panel-title'), 'Thursday, December 3, 2026');
    assert.equal(await text(p, cell('2026-12-03') + ' .fdy-calendar__rows [data-key="rapat"] time'), '09:00 AM');
    assert.equal(await text(p, cell('2026-12-03') + ' .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__label'), 'Ani on leave');
  });
});

test('render: data-fdy-text-* on the root overrides a kit string', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.getElementById('cal').setAttribute('data-fdy-text-more', '{count} lagi')`);
    await p.waitFor(`document.querySelector('${cell('2026-12-03')} .fdy-calendar__more').textContent === '2 lagi'`);
  });
});

test('render: agenda view lists dates with events, parts, and an empty state', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`FreedayCalendar.render(document.getElementById('cal'), window.EVENTS, { month: '2026-12', view: 'agenda', today: '2026-12-05' })`);
    assert.equal(await p.evalJS('document.querySelector("#cal .fdy-calendar__month")'), null);
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__agenda-day").length'), 11);
    assert.equal(await text(p, '#cal .fdy-calendar__agenda-day[data-date="2026-12-07"] .fdy-calendar__agenda-date'), 'Monday, December 7, 2026');
    assert.equal(await text(p, '#cal .fdy-calendar__agenda-day[data-date="2026-12-07"] [data-key="proyek"] .fdy-calendar__part'), 'Day 2 of 4');
    assert.equal(await attr(p, '#cal .fdy-calendar__views [data-view="agenda"]', 'aria-pressed'), 'true');
    await p.evalJS(`FreedayCalendar.render(document.getElementById('cal'), window.EVENTS, { month: '2027-02', view: 'agenda', today: '2026-12-05' })`);
    assert.equal(await text(p, '#cal .fdy-calendar__empty .fdy-state__title'), 'No events this month');
  });
});

test('render: a zone in an event throws, names it, and leaves the calendar as it was', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const msg = await p.evalJS(`(() => { try { FreedayCalendar.render(document.getElementById('cal'), [{ key: 'z', title: 'Z', start: '2026-12-03T09:00Z' }], { month: '2026-12' }); return 'no throw'; } catch (e) { return e.constructor.name + ': ' + e.message; } })()`);
    assert.match(msg, /^TypeError: .*"z".*time zone/);
    assert.equal(await text(p, '#cal .fdy-calendar__title'), 'December 2026');
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__week").length'), 5);
  });
});

test('render: on a phone each day shows up to three level dots and no rows', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p, 390);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('${cell('2026-12-03')} .fdy-calendar__dot')].map(d => d.className)`),
      ['fdy-calendar__dot fdy-calendar__dot--warning', 'fdy-calendar__dot', 'fdy-calendar__dot fdy-calendar__dot--danger']);
    assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('${cell('2026-12-03')} .fdy-calendar__rows')).display`), 'none');
    assert.equal(await p.evalJS(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`), true, 'no horizontal scroll at 390px');
  });
});

test('render: missing popover helper throws before the DOM is touched', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const msg = await p.evalJS(`(() => { const keep = window.FreedayPopover; delete window.FreedayPopover; try { FreedayCalendar.render(document.getElementById('cal'), window.EVENTS, { month: '2027-01' }); return 'no throw'; } catch (e) { return e.constructor.name + ': ' + e.message; } finally { window.FreedayPopover = keep; } })()`);
    assert.match(msg, /^TypeError: .*FreedayPopover/);
    assert.equal(await text(p, '#cal .fdy-calendar__title'), 'December 2026');
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__week").length'), 5);
  });
});

test('render: an event key with a quote and a backslash renders and keeps focus across a render', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`window.WEIRD = [{ key: 'a"b\\c', title: 'Odd', start: '2026-12-02' }]; FreedayCalendar.render(document.getElementById('cal'), window.WEIRD, { month: '2026-12', today: '2026-12-05' })`);
    const sel = '#cal .fdy-calendar__rows .fdy-calendar__event .fdy-calendar__open';
    assert.equal(await p.evalJS(`document.querySelectorAll('${sel}').length`), 1);
    await p.evalJS(`document.querySelector('${sel}').focus()`);
    await p.evalJS(`FreedayCalendar.render(document.getElementById('cal'), window.WEIRD, { month: '2026-12', today: '2026-12-05' })`);
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${sel}')`), true);
  });
});

test('render: paint restores the bar width from data-span alone', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const bar = cell('2026-12-03') + ' .fdy-calendar__rows [data-key="cuti"]';
    await p.evalJS(`document.querySelector('${bar}').style.removeProperty('--fdy-calendar-span')`);
    await p.waitFor(`document.querySelector('${bar}').style.getPropertyValue('--fdy-calendar-span') === '3'`);
    const ok = await p.evalJS(`(() => { const b = document.querySelector('${bar}').getBoundingClientRect(); const c = document.querySelector('${cell('2026-12-03')}').getBoundingClientRect(); return b.width > 2.5 * c.width; })()`);
    assert.equal(ok, true);
  });
});

const focused = (p) => p.evalJS(`(() => { const a = document.activeElement; const d = a && a.closest('[data-date]'); return (a ? a.className : '') + '@' + (d ? d.getAttribute('data-date') : ''); })()`);
const logOf = (p, type) => json(p, `window.log.filter(e => e.type === ${JSON.stringify(type)}).map(e => e.detail)`);

test('keyboard: one tab stop on today; arrows, Home and End walk the grid', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    assert.deepEqual(await json(p, '[...document.querySelectorAll("#cal .fdy-calendar__date[tabindex=\'0\']")].map(b => b.closest("[data-date]").dataset.date)'), ['2026-12-05']);
    await p.evalJS(`document.querySelector('${cell('2026-12-05')} .fdy-calendar__date').focus()`);
    await p.pressKey('ArrowRight');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-06');
    await p.pressKey('ArrowDown');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-13');
    await p.pressKey('Home');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-07');
    await p.pressKey('End');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-13');
    await p.pressKey('ArrowLeft');
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__date[tabindex=\'0\']").length'), 1);
    assert.deepEqual(await logOf(p, 'fdy-calendar-navigate'), [], 'moving inside the grid changes no month');
  });
});

test('keyboard: stepping past the grid or PageUp changes the month and keeps focus on the date reached', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.querySelector('${cell('2026-12-31')} .fdy-calendar__date').focus()`);
    await p.pressKey('ArrowDown');
    await p.waitFor('document.querySelector("#cal .fdy-calendar__title").textContent === "January 2027"');
    assert.equal(await focused(p), 'fdy-calendar__date@2027-01-07');
    await p.pressKey('PageUp');
    await p.waitFor('document.querySelector("#cal .fdy-calendar__title").textContent === "December 2026"');
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-07');
    assert.deepEqual(await logOf(p, 'fdy-calendar-navigate'), [
      { month: '2027-01', view: 'month', reason: 'keyboard' },
      { month: '2026-12', view: 'month', reason: 'keyboard' },
    ]);
  });
});

test('toolbar: Next and Today navigate and keep focus on the button; a cancelled navigate changes nothing', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.clickCenter('#cal .fdy-calendar__next');
    assert.equal(await text(p, '#cal .fdy-calendar__title'), 'January 2027');
    assert.equal(await p.evalJS('document.activeElement.classList.contains("fdy-calendar__next")'), true);
    await p.clickCenter('#cal .fdy-calendar__today');
    assert.equal(await text(p, '#cal .fdy-calendar__title'), 'December 2026');
    await p.evalJS(`document.getElementById('cal').addEventListener('fdy-calendar-navigate', e => e.preventDefault())`);
    await p.clickCenter('#cal .fdy-calendar__prev');
    assert.equal(await text(p, '#cal .fdy-calendar__title'), 'December 2026');
    assert.deepEqual(await logOf(p, 'fdy-calendar-navigate'), [
      { month: '2027-01', view: 'month', reason: 'next' },
      { month: '2026-12', view: 'month', reason: 'today' },
      { month: '2026-11', view: 'month', reason: 'prev' },
    ]);
  });
});

test('toolbar: the view switch renders the agenda and keeps focus on its button', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.clickCenter('#cal .fdy-calendar__views [data-view="agenda"]');
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__agenda-day").length'), 11);
    assert.equal(await p.evalJS('document.activeElement.getAttribute("data-view")'), 'agenda');
    assert.deepEqual(await logOf(p, 'fdy-calendar-navigate'), [{ month: '2026-12', view: 'agenda', reason: 'view' }]);
  });
});

test('day panel: Enter opens it labelled by the date with focus on its first event; Escape returns to the date', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.querySelector('${cell('2026-12-03')} .fdy-calendar__date').focus()`);
    await p.pressEnter();
    const panel = cell('2026-12-03') + ' .fdy-calendar__panel';
    await p.waitFor(`!document.querySelector('${panel}').hidden`);
    assert.equal(await p.axName(panel), 'Thursday, December 3, 2026');
    assert.equal(await p.evalJS('document.activeElement.closest("[data-key]").dataset.key'), 'cuti');
    assert.deepEqual(await logOf(p, 'fdy-calendar-day'), [{ date: '2026-12-03' }]);
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.querySelector('${panel}').hidden`), true);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03');
  });
});

test('day panel: "+N more" opens it, Tab past the last event closes it, one panel at a time', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.clickCenter(cell('2026-12-03') + ' .fdy-calendar__more');
    const panel = cell('2026-12-03') + ' .fdy-calendar__panel';
    await p.waitFor(`!document.querySelector('${panel}').hidden`);
    for (let i = 0; i < 4; i++) await p.pressKey('Tab');
    assert.equal(await p.evalJS(`document.querySelector('${panel}').hidden`), true);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03');
    await p.clickCenter(cell('2026-12-04') + ' .fdy-calendar__date');
    await p.waitFor(`!document.querySelector('${cell('2026-12-04')} .fdy-calendar__panel').hidden`);
    await p.clickCenter(cell('2026-12-10') + ' .fdy-calendar__date');
    await p.waitFor(`!document.querySelector('${cell('2026-12-10')} .fdy-calendar__panel').hidden`);
    assert.equal(await p.evalJS('[...document.querySelectorAll("#cal .fdy-calendar__panel")].filter(x => !x.hidden).length'), 1);
  });
});

test('day panel: a press outside closes it without moving focus back; a cancelled fdy-calendar-day opens nothing', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.clickCenter(cell('2026-12-04') + ' .fdy-calendar__date');
    const panel = cell('2026-12-04') + ' .fdy-calendar__panel';
    await p.waitFor(`!document.querySelector('${panel}').hidden`);
    await p.clickAt(5, 890);
    assert.equal(await p.evalJS(`document.querySelector('${panel}').hidden`), true);
    assert.notEqual(await focused(p), 'fdy-calendar__date@2026-12-04');
    await p.evalJS(`document.getElementById('cal').addEventListener('fdy-calendar-day', e => e.preventDefault())`);
    await p.clickCenter(cell('2026-12-04') + ' .fdy-calendar__date');
    assert.equal(await p.evalJS(`document.querySelector('${panel}').hidden`), true);
    assert.equal(await p.evalJS('FreedayCalendar.openDay(document.getElementById("cal"), "2026-12-04")'), true, 'openDay still opens it');
    assert.equal(await p.evalJS('FreedayCalendar.openDay(document.getElementById("cal"), "2026-12-01")'), false, 'a day without events has no panel');
  });
});

test('open: a click on an event in a cell, Enter on one in the panel, a click in the agenda', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.clickCenter(cell('2026-12-03') + ' .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open');
    await p.clickCenter(cell('2026-12-03') + ' .fdy-calendar__more');
    await p.waitFor(`!document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel').hidden`);
    await p.evalJS(`document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel [data-key="audit"] .fdy-calendar__open').focus()`);
    await p.pressEnter();
    assert.deepEqual(await logOf(p, 'fdy-calendar-open'), [{ key: 'rapat' }, { key: 'audit' }]);
    assert.deepEqual(await logOf(p, 'fdy-calendar-day'), [{ date: '2026-12-03' }], 'an event click is not a day click');
  });
});

test('phone: a tap anywhere in a day cell opens its panel', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p, 390);
    const r = await json(p, `(() => { const b = document.querySelector('${cell('2026-12-03')}').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.bottom - 4) }; })()`);
    await p.clickAt(r.x, r.y);
    await p.waitFor(`!document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel').hidden`);
    const box = await json(p, `(() => { const b = document.querySelector('${cell('2026-12-03')} .fdy-calendar__panel').getBoundingClientRect(); return { left: b.left, right: b.right }; })()`);
    assert.ok(box.left >= 0 && box.right <= 390, 'the panel stays inside a phone viewport: ' + JSON.stringify(box));
  });
});

test('no Popover API: the panel still opens in its cell', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html') + '?nopopover', async (p) => {
    await open(p);
    await p.clickCenter(cell('2026-12-04') + ' .fdy-calendar__date');
    await p.waitFor(`!document.querySelector('${cell('2026-12-04')} .fdy-calendar__panel').hidden`);
    assert.equal(await p.evalJS('document.activeElement.closest("[data-key]").dataset.key'), 'cuti');
  });
});

test('init works without the popover; openDay throws a TypeError naming freeday-popover.js', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const msg = await p.evalJS(`(() => { const keep = window.FreedayPopover; delete window.FreedayPopover;
      try {
        const el = document.createElement('div'); el.setAttribute('data-fdy-calendar', ''); document.body.appendChild(el);
        FreedayCalendar.init(el);
        if (el.dataset.fdyCalendarReady !== '1') return 'not stamped';
        FreedayCalendar.openDay(document.querySelector('[data-fdy-calendar]'), '2026-12-03'); return 'no throw';
      } catch (e) { return e.constructor.name + ': ' + e.message; } finally { window.FreedayPopover = keep; } })()`);
    assert.match(msg, /^TypeError: .*FreedayPopover.*freeday-popover\.js/);
  });
});

test('panel placement writes do not repaint, a watched attribute does', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.clickCenter(cell('2026-12-03') + ' .fdy-calendar__more');
    const panel = cell('2026-12-03') + ' .fdy-calendar__panel';
    await p.waitFor(`!document.querySelector('${panel}').hidden`);
    // paint() restores this label; nothing else does, and aria-label is not an attribute the observer watches.
    const date = cell('2026-12-04') + ' .fdy-calendar__date';
    await p.evalJS(`document.querySelector('${date}').setAttribute('aria-label', 'tampered')`);
    // Placement writes: the popover helper rewrites the panel's inline style on resize and scroll.
    await p.setViewport(1180, 900);
    await p.evalJS(`document.querySelector('${panel}').style.top = '12px'; window.dispatchEvent(new Event('scroll'))`);
    await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => Promise.resolve().then(r))))');
    assert.equal(await attr(p, date, 'aria-label'), 'tampered', 'a panel style write ran no paint');
    await p.evalJS(`document.querySelector('${date}').setAttribute('data-count', '1')`);
    await p.waitFor(`document.querySelector('${date}').getAttribute('aria-label') === 'Friday, December 4, 2026, 1 event'`);
  });
});


test('day click on desktop: blank cell space is no day click; the date of an open day does nothing more', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const r = await json(p, `(() => { const b = document.querySelector('${cell('2026-12-04')}').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.bottom - 4) }; })()`);
    await p.clickAt(r.x, r.y);
    assert.deepEqual(await logOf(p, 'fdy-calendar-day'), []);
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-04')} .fdy-calendar__panel').hidden`), true);
    await p.clickCenter(cell('2026-12-04') + ' .fdy-calendar__date');
    await p.waitFor(`!document.querySelector('${cell('2026-12-04')} .fdy-calendar__panel').hidden`);
    await p.evalJS(`document.querySelector('${cell('2026-12-04')} .fdy-calendar__date').click()`);
    assert.deepEqual(await logOf(p, 'fdy-calendar-day'), [{ date: '2026-12-04' }], 'the second click dispatched nothing');
    assert.equal(await p.evalJS(`document.querySelector('${cell('2026-12-04')} .fdy-calendar__panel').hidden`), false);
  });
});

test('day panel: the document pointerdown listener exists only while a panel is open', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    // Count document pointerdown registrations in the capture phase by wrapping add/removeEventListener.
    await p.evalJS(`(() => { window.live = 0; const a = document.addEventListener.bind(document), r = document.removeEventListener.bind(document);
      document.addEventListener = (t, f, c) => { if (t === 'pointerdown') window.live++; return a(t, f, c); };
      document.removeEventListener = (t, f, c) => { if (t === 'pointerdown') window.live--; return r(t, f, c); }; })()`);
    await p.clickCenter(cell('2026-12-04') + ' .fdy-calendar__date');
    await p.waitFor(`!document.querySelector('${cell('2026-12-04')} .fdy-calendar__panel').hidden`);
    assert.equal(await p.evalJS('window.live'), 1);
    await p.pressKey('Escape');
    assert.equal(await p.evalJS('window.live'), 0, 'closing removes it');
    await p.clickAt(5, 890);
    assert.equal(await p.evalJS('window.live'), 0);
  });
});

test('keyboard: Alt, Ctrl and Meta with an arrow are left to the browser', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const res = await json(p, `(() => { const b = document.querySelector('${cell('2026-12-05')} .fdy-calendar__date'); b.focus();
      return ['altKey', 'ctrlKey', 'metaKey'].map((m) => { const e = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true, [m]: true });
        b.dispatchEvent(e); return e.defaultPrevented; }); })()`);
    assert.deepEqual(res, [false, false, false]);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-05');
  });
});

const LIVE = '[data-fdy-live="calendar"]';
const settle = (p) => p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))))');
const liveText = (p) => p.evalJS(`(() => { const l = document.querySelector('${LIVE}'); return l ? l.textContent.replace(/\\u00a0/g, '') : null; })()`);

test('live region: Next announces the new month in a polite region under body; first render announces nothing', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    assert.equal(await p.evalJS(`document.querySelector('${LIVE}')`), null, 'first render announces nothing');
    await p.clickCenter('#cal .fdy-calendar__next');
    await p.waitFor(`document.querySelector('${LIVE}')`);
    assert.equal(await liveText(p), 'January 2027');
    assert.equal(await p.evalJS(`document.querySelector('${LIVE}').parentElement === document.body && document.querySelector('${LIVE}').getAttribute('aria-live')`), 'polite');
    assert.equal(await p.evalJS(`document.querySelector('#cal ${LIVE}')`), null, 'nothing is added inside the calendar');
    await p.clickCenter('#cal .fdy-calendar__views [data-view="agenda"]');
    assert.equal(await liveText(p), 'January 2027', 'a view switch with no month change announces nothing');
    await p.clickCenter('#cal .fdy-calendar__today');
    assert.equal(await liveText(p), 'December 2026');
  });
});

test('live region: a cancelled navigate on a kit-rendered calendar announces nothing', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.getElementById('cal').addEventListener('fdy-calendar-navigate', e => e.preventDefault())`);
    await p.clickCenter('#cal .fdy-calendar__next');
    await settle(p);
    assert.equal(await p.evalJS(`document.querySelector('${LIVE}')`), null);
  });
});

test('live region: inside an open modal dialog the region is a child of that dialog', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`(() => { const d = document.createElement('dialog'); d.id = 'dlg'; document.body.appendChild(d); d.appendChild(document.getElementById('cal')); d.showModal(); })()`);
    await p.clickCenter('#cal .fdy-calendar__next');
    await p.waitFor(`document.querySelector('#dlg > ${LIVE}')`);
    assert.equal(await liveText(p), 'January 2027');
    assert.equal(await p.evalJS(`document.querySelectorAll('${LIVE}').length`), 1);
  });
});

test('focus: moving focus out of the calendar in the same task as a re-render is not undone', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    await p.evalJS(`(() => { const b = document.createElement('button'); b.id = 'outside'; b.textContent = 'outside'; document.body.appendChild(b); })()`);
    await p.evalJS(`document.querySelector('${cell('2026-12-10')} .fdy-calendar__date').focus()`);
    await p.evalJS(`(() => { document.getElementById('outside').focus(); document.querySelector('${cell('2026-12-04')} .fdy-calendar__date').setAttribute('data-count', '2'); })()`);
    await settle(p);
    assert.equal(await p.evalJS('document.activeElement.id'), 'outside');
  });
});

test('render: a bad option throws from render in every view, before the DOM is touched', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const tries = await json(p, `['{maxPerDay: 0}', '{weekStart: "friday"}', '{today: "nope"}'].map((extra) => {
      try { FreedayCalendar.render(document.getElementById('cal'), window.EVENTS, Object.assign({ month: '2026-12', view: 'agenda' }, eval('(' + extra + ')'))); return 'no throw'; }
      catch (e) { return e.constructor.name; } })`);
    assert.deepEqual(tries, ['RangeError', 'RangeError', 'RangeError']);
    assert.equal(await text(p, '#cal .fdy-calendar__title'), 'December 2026');
    assert.equal(await p.evalJS('document.querySelectorAll("#cal .fdy-calendar__week").length'), 5);
  });
});

test('day panel: Escape on the date of the open day closes the panel and keeps focus on the date', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const panel = cell('2026-12-03') + ' .fdy-calendar__panel';
    await p.clickCenter(cell('2026-12-03') + ' .fdy-calendar__date');
    await p.waitFor(`!document.querySelector('${panel}').hidden`);
    await p.evalJS(`document.querySelector('${cell('2026-12-03')} .fdy-calendar__date').focus()`);
    await p.pressKey('Escape');
    assert.equal(await p.evalJS(`document.querySelector('${panel}').hidden`), true);
    assert.equal(await focused(p), 'fdy-calendar__date@2026-12-03');
  });
});
