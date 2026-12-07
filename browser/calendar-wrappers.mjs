/* Browser regression spec, FdyCalendar (spec docs/superpowers/specs/2026-12-05-event-calendar-design.md §9).
 * Run via `npm run test:browser`. Auto-skips without Chrome. calendarSuite(stack, file) runs the same cases on the Vue
 * and the React fixture. The fixture contract: #vc (controlled, today 2026-12-05, the title as content), #vd (every
 * default, data-fdy-text-today="This month"), #raw (FreedayCalendar.render on the same events), window.cal (asked,
 * opened, days, refuse, preventDay, month, view, events, setEvents, rename, setOptions), window.renderRaw(month,
 * view, extra) and window.reports (errors as "Name: message"). */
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

/* One calendar body as a string: tag, sorted attributes (ids and the labels pointing at them reduced to "*", since
   each calendar generates its own), the text of leaf elements, children in order. Comments and the empty text nodes
   a framework keeps as anchors are not elements, so they do not count. */
const SHAPE = `(function shape(n) {
  const attrs = [...n.attributes].map((a) => a.name + '=' + (a.name === 'id' || a.name === 'aria-labelledby' ? '*' : a.value)).sort();
  const kids = [...n.children].map(shape).join('');
  return '<' + n.localName + ' ' + attrs.join(' ') + '>' + (n.children.length === 0 ? n.textContent : kids) + '</' + n.localName + '>';
})`;
const body = (p, sel) => p.evalJS(`[...document.querySelector(${JSON.stringify(sel)}).children].map(${SHAPE}).join('\\n')`);
const frames = (p) => p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
const focusedDate = (p) => p.evalJS(`(() => { const a = document.activeElement; const d = a && a.closest('[data-date]'); return d ? d.dataset.date : null; })()`);

export function calendarSuite(stack, file) {
  const ready = async (p) => {
    await p.setViewport(1280, 900);
    await p.waitFor('window.cal && document.querySelector("#vc[data-fdy-calendar-ready]") && document.querySelector("#vd[data-fdy-calendar-ready]") && document.querySelector("#raw[data-fdy-calendar-ready]")');
    await p.waitFor('document.querySelector("#vc .fdy-calendar__title").textContent === "December 2026"');
  };

  test(`${stack}: Month view is the raw renderer's markup, kit strings filled, under both week starts`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await body(p, '#vc'), await body(p, '#raw'), 'the wrapper renders what render() renders');
      /* Spot checks, so a breakage both share (an empty body) cannot pass. */
      assert.equal(await p.evalJS(`document.querySelector('#vc [data-date="2026-12-03"] .fdy-calendar__more').textContent`), '+2 more');
      assert.equal(await p.evalJS(`document.querySelector('#vc [data-date="2026-12-03"] .fdy-calendar__rows [data-key="cuti"]').getAttribute('data-span')`), '3');
      assert.equal(await p.evalJS(`document.querySelector('#vc .fdy-calendar__rows [data-key="libur"]').hasAttribute('data-locked')`), true);
      assert.equal(await p.evalJS(`document.querySelector('#vc .fdy-calendar__rows [data-key="cuti"]').className`), 'fdy-calendar__event fdy-calendar__event--warning');
      assert.equal(await p.evalJS(`document.querySelectorAll('#vc .fdy-calendar__weekday abbr').length`), 7);

      await p.evalJS(`window.cal.setOptions({ weekStart: 'sunday', maxPerDay: 2 })`);
      await p.waitFor(`document.querySelector('#vc .fdy-calendar__weekday').getAttribute('data-weekday') === '7'`);
      await p.evalJS(`window.renderRaw('2026-12', 'month', { weekStart: 'sunday', maxPerDay: 2 })`);
      await frames(p);
      assert.equal(await body(p, '#vc'), await body(p, '#raw'), 'Sunday first and two rows a day match too');
      assert.equal(await p.evalJS(`document.querySelector('#vc [data-date="2026-12-03"] .fdy-calendar__more').textContent`), '+3 more');
    });
  });

  test(`${stack}: Agenda view and an empty month are the raw renderer's markup too`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#vc .fdy-calendar__views [data-view="agenda"]');
      await p.waitFor(`document.querySelector('#vc .fdy-calendar__agenda') !== null`);
      await p.evalJS(`window.renderRaw('2026-12', 'agenda')`);
      await frames(p);
      assert.equal(await body(p, '#vc'), await body(p, '#raw'));
      assert.equal(await p.evalJS(`document.querySelector('#vc [data-date="2026-12-07"] [data-key="proyek"] .fdy-calendar__part').textContent`), 'Day 2 of 4');

      await p.clickCenter('#vc .fdy-calendar__next');
      await p.waitFor(`document.getElementById('vc').getAttribute('data-month') === '2027-01'`);
      await p.clickCenter('#vc .fdy-calendar__next');
      await p.waitFor(`document.getElementById('vc').getAttribute('data-month') === '2027-02'`);
      await p.evalJS(`window.renderRaw('2027-02', 'agenda')`);
      await frames(p);
      assert.equal(await body(p, '#vc'), await body(p, '#raw'));
      assert.equal(await p.evalJS(`document.querySelector('#vc .fdy-calendar__empty .fdy-state__title').textContent`), 'No events this month');
    });
  });

  test(`${stack}: navigation is cancelled and reported; month and view change only when the app passes them back`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.prevented = []; document.addEventListener('fdy-calendar-navigate', (e) => window.prevented.push(e.defaultPrevented))`);
      await p.clickCenter('#vc .fdy-calendar__next');
      await p.waitFor(`document.querySelector('#vc .fdy-calendar__title').textContent === 'January 2027'`);
      assert.equal(await p.evalJS(`document.getElementById('vc').getAttribute('data-month')`), '2027-01');
      assert.deepEqual(await json(p, 'window.prevented'), [true], 'the wrapper cancelled the kit request');
      assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#vc .fdy-calendar__next')`), true, 'focus stays on Next');

      await p.evalJS('window.cal.refuse = true');
      await p.clickCenter('#vc .fdy-calendar__next');
      await p.waitFor('window.cal.asked.length === 2');
      await frames(p);
      assert.equal(await p.evalJS(`document.getElementById('vc').getAttribute('data-month')`), '2027-01', 'a month the app keeps leaves the calendar where it was');
      assert.equal(await p.evalJS(`document.querySelector('#vc .fdy-calendar__title').textContent`), 'January 2027');
      await p.clickCenter('#vc .fdy-calendar__views [data-view="agenda"]');
      await p.waitFor('window.cal.asked.length === 3');
      await frames(p);
      assert.equal(await p.evalJS(`document.querySelector('#vc .fdy-calendar__agenda') === null`), true, 'a view the app keeps leaves the month grid');
      assert.deepEqual(await json(p, 'window.cal.asked'), ['month:2027-01', 'month:2027-02', 'view:agenda']);
    });
  });

  test(`${stack}: a keyboard step past the drawn weeks lands on the date reached once the app renders that month`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      /* A real click: under --headless=new the page gets focus only from input. 2027-01-03 has no events, so the
         day click opens nothing. */
      await p.clickCenter('#vc [data-date="2027-01-03"] .fdy-calendar__date');
      await p.waitFor(`document.activeElement === document.querySelector('#vc [data-date="2027-01-03"] .fdy-calendar__date')`);
      await p.pressKey('ArrowDown');
      await p.waitFor(`document.getElementById('vc').getAttribute('data-month') === '2027-01'`);
      await p.waitFor(`document.activeElement === document.querySelector('#vc [data-date="2027-01-10"] .fdy-calendar__date')`);
      assert.equal(await focusedDate(p), '2027-01-10');
      assert.deepEqual(await json(p, 'window.cal.asked'), ['month:2027-01']);
    });
  });

  test(`${stack}: open and day are reported; preventDefault on day keeps the panel shut`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#vc [data-date="2026-12-03"] .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open');
      assert.deepEqual(await json(p, 'window.cal.opened'), ['cuti']);

      await p.clickCenter('#vc [data-date="2026-12-03"] .fdy-calendar__date');
      await p.waitFor(`!document.querySelector('#vc [data-date="2026-12-03"] .fdy-calendar__panel').hidden`);
      assert.deepEqual(await json(p, 'window.cal.days'), ['2026-12-03']);
      assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#vc [data-date="2026-12-03"] .fdy-calendar__panel [data-key="cuti"] .fdy-calendar__open')`), true, 'focus moved to the first event in the panel');
      await p.pressEnter();
      assert.deepEqual(await json(p, 'window.cal.opened'), ['cuti', 'cuti'], 'Enter on a panel event opens it');
      await p.pressKey('Escape');
      await p.waitFor(`document.querySelector('#vc [data-date="2026-12-03"] .fdy-calendar__panel').hidden`);

      await p.evalJS(`window.cal.preventDay = true; window.dayPrevented = []; document.addEventListener('fdy-calendar-day', (e) => window.dayPrevented.push(e.defaultPrevented))`);
      await p.clickCenter('#vc [data-date="2026-12-10"] .fdy-calendar__date');
      await frames(p);
      assert.equal(await p.evalJS(`document.querySelector('#vc [data-date="2026-12-10"] .fdy-calendar__panel').hidden`), true, 'a prevented day click opens no panel');
      assert.deepEqual(await json(p, 'window.dayPrevented'), [true]);
      assert.deepEqual(await json(p, 'window.cal.days'), ['2026-12-03', '2026-12-10']);
    });
  });

  test(`${stack}: content renders in the cell, the panel and the agenda; the defaults are the key, the browser's date and a view the wrapper keeps`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.deepEqual(await json(p, `[...document.querySelectorAll('#vc [data-key="cuti"] .fdy-calendar__label')].map((l) => l.textContent)`),
        ['Ani on leave', 'Ani on leave', 'Ani on leave', 'Ani on leave'], 'one bar and three day panels');
      assert.equal(await p.evalJS(`document.querySelector('#vd [data-date="2026-12-03"] .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__label').textContent`), 'cuti');
      const local = await p.evalJS(`(() => { const d = new Date(); const pad = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); })()`);
      assert.equal(await p.evalJS(`document.getElementById('vd').getAttribute('data-today')`), local);
      assert.equal(await p.evalJS(`document.querySelector('#vd .fdy-calendar__today').textContent`), 'This month', 'data-fdy-text-* reaches the root');
      await p.clickCenter('#vd .fdy-calendar__views [data-view="agenda"]');
      await p.waitFor(`document.querySelector('#vd .fdy-calendar__agenda') !== null`);
      assert.equal(await p.evalJS(`document.querySelector('#vd .fdy-calendar__agenda [data-key="cuti"] .fdy-calendar__label').textContent`), 'cuti');
      await p.clickCenter('#vc .fdy-calendar__views [data-view="agenda"]');
      await p.waitFor(`document.querySelector('#vc .fdy-calendar__agenda') !== null`);
      assert.deepEqual(await json(p, `[...document.querySelectorAll('#vc .fdy-calendar__agenda [data-key="cuti"] .fdy-calendar__label')].map((l) => l.textContent)`),
        ['Ani on leave', 'Ani on leave', 'Ani on leave']);
    });
  });

  test(`${stack}: a re-render with new data keeps every kit string and refills the ones whose inputs changed`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.cal.rename('cuti', 'Ani away')`);
      await p.waitFor(`document.querySelector('#vc .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__label').textContent === 'Ani away'`);
      assert.equal(await p.evalJS(`document.querySelector('#vc .fdy-calendar__title').textContent`), 'December 2026');
      assert.equal(await p.evalJS(`document.querySelectorAll('#vc .fdy-calendar__weekday abbr').length`), 7);
      assert.equal(await p.evalJS(`document.querySelector('#vc [data-date="2026-12-03"] .fdy-calendar__more').textContent`), '+2 more');
      await p.evalJS(`window.cal.setEvents([...window.cal.events, { id: 'extra', title: 'Extra', from: '2026-12-04' }])`);
      await p.waitFor(`document.querySelector('#vc [data-date="2026-12-04"] .fdy-calendar__date').getAttribute('aria-label') === 'Friday, December 4, 2026, 2 events'`);
    });
  });

  test(`${stack}: a bad event throws a TypeError that names it; nothing is dropped silently`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.cal.setEvents([...window.cal.events, { id: 'zoned', title: 'Zoned', from: '2026-12-04T09:00Z' }])`);
      await p.waitFor(`window.reports.some((m) => m.includes('"zoned"'))`);
      assert.match(await p.evalJS(`window.reports.find((m) => m.includes('"zoned"'))`), /^TypeError: calendar: event "zoned" start "2026-12-04T09:00Z" carries a time zone/);
    });
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.cal.setEvents([...window.cal.events, { id: 'odd', title: 'Odd', from: '2026-12-04', level: 'urgent' }])`);
      await p.waitFor(`window.reports.some((m) => m.includes('"odd"'))`);
      assert.equal(await p.evalJS(`window.reports.find((m) => m.includes('"odd"'))`),
        'TypeError: FdyCalendar: event "odd" has level "urgent"; use success, warning, danger, info or null.');
    });
  });
}

/* Rescheduling through the wrappers (spec §8, §9; release 3.39.0). The fixtures vue-calendar-move.html and
   react-calendar-move.html hold #vm (movable; canMove refuses the 10th with "Stocktake day"; the app applies each move
   with applyCalendarMove), #rawm (FreedayCalendar.render on the same events, movable), window.mcal (moves, checked,
   prevented, apply, throws, events, rename), window.renderRawMove(month, view) and window.reports. */
export function calendarMoveSuite(stack, file) {
  const ready = async (p) => {
    await p.setViewport(1280, 900);
    await p.waitFor('window.mcal && document.querySelector("#vm[data-fdy-calendar-ready]") && document.querySelector("#rawm[data-fdy-calendar-ready]")');
    await p.waitFor('document.querySelector("#vm .fdy-calendar__title").textContent === "December 2026"');
  };
  const D = (iso) => `#vm .fdy-calendar__day[data-date="${iso}"]`;
  const said = (p) => p.evalJS(`(() => { const r = document.querySelector('body > [data-fdy-live="calendar"]'); return r ? r.textContent.replace(/\\u00a0/g, '') : null; })()`);
  const has = (p, sel, cls) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).classList.contains(${JSON.stringify(cls)})`);
  /* A real click on the 3rd opens its panel; a real click on Stock audit's Move button lifts it. */
  const liftAudit = async (p) => {
    await p.clickCenter(`${D('2026-12-03')} .fdy-calendar__date`);
    await p.waitFor(`!document.querySelector('${D('2026-12-03')} .fdy-calendar__panel').hidden`);
    await p.clickCenter(`${D('2026-12-03')} .fdy-calendar__panel [data-key="audit"] .fdy-calendar__move`);
    await p.waitFor(`document.getElementById('vm').hasAttribute('data-lifted')`);
  };

  test(`${stack}: a movable calendar is the raw renderer's markup in Month and Agenda, and the Move name follows a rename`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await body(p, '#vm'), await body(p, '#rawm'), 'the wrapper renders what render() renders, movable');
      assert.equal(await p.evalJS(`document.getElementById('vm').getAttribute('data-fdy-calendar-move')`), '');
      assert.equal(await p.evalJS(`document.querySelector('${D('2026-12-03')} .fdy-calendar__rows [data-key="rapat"]').getAttribute('data-end')`), '2026-12-03T10:00');
      assert.equal(await p.evalJS(`document.querySelector('${D('2026-12-03')} .fdy-calendar__panel [data-key="cuti"] .fdy-calendar__move').getAttribute('aria-label')`), 'Move Ani on leave');
      assert.equal(await p.evalJS(`document.querySelector('${D('2026-12-25')} .fdy-calendar__move')`), null, 'a locked event gets no Move button');

      await p.clickCenter('#vm .fdy-calendar__views [data-view="agenda"]');
      await p.waitFor(`document.querySelector('#vm .fdy-calendar__agenda') !== null`);
      await p.evalJS(`window.renderRawMove('2026-12', 'agenda')`);
      await frames(p);
      assert.equal(await body(p, '#vm'), await body(p, '#rawm'));

      await p.evalJS(`window.mcal.rename('cuti', 'Ani away')`);
      await p.waitFor(`document.querySelector('#vm .fdy-calendar__agenda [data-key="cuti"] .fdy-calendar__move').getAttribute('aria-label') === 'Move Ani away'`);
    });
  });

  test(`${stack}: canMove refuses a target with its reason; an allowed drop reaches move uncancelled and lands with focus`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await liftAudit(p);
      assert.equal(await focusedDate(p), '2026-12-03');
      await p.pressKey('ArrowDown');
      await p.waitFor(`document.querySelector('${D('2026-12-10')}').classList.contains('is-drop-refused')`);
      assert.equal(await p.evalJS(`document.querySelector('body > .fdy-calendar__refusal').textContent`), 'Stocktake day');
      assert.equal(await said(p), 'To Thursday, December 10, 2026: Stocktake day');
      assert.deepEqual(await json(p, 'window.mcal.checked'), ['audit>2026-12-10T13:30'], 'canMove got the event and the dates it would get');
      await p.pressEnter();
      assert.deepEqual(await json(p, 'window.mcal.moves'), [], 'a refused drop reports nothing');

      await p.pressKey('ArrowRight');
      assert.equal(await has(p, D('2026-12-11'), 'is-drop-target'), true);
      await p.pressEnter();
      assert.deepEqual(await json(p, 'window.mcal.moves'),
        [{ key: 'audit', days: 8, from: { start: '2026-12-03T13:30', end: '2026-12-03T15:00' }, to: { start: '2026-12-11T13:30', end: '2026-12-11T15:00' } }]);
      assert.deepEqual(await json(p, 'window.mcal.prevented'), [false], 'the wrapper never cancels the move');
      await p.waitFor(`document.activeElement === document.querySelector('${D('2026-12-11')} .fdy-calendar__rows [data-key="audit"] .fdy-calendar__open')`);
      assert.equal(await said(p), 'Stock audit moved to Friday, December 11, 2026');
    });
  });

  test(`${stack}: a canMove that throws refuses the target without a reason and is reported once`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS('window.mcal.throws = true');
      await liftAudit(p);
      await p.pressKey('ArrowDown');
      assert.equal(await has(p, D('2026-12-10'), 'is-drop-refused'), true);
      assert.equal(await p.evalJS(`(() => { const n = document.querySelector('body > .fdy-calendar__refusal'); return n === null || n.hidden; })()`), true, 'no reason, no pill');
      await p.pressKey('ArrowRight');
      assert.equal(await has(p, D('2026-12-11'), 'is-drop-refused'), true);
      assert.deepEqual(await json(p, 'window.reports'), ['Error: canMove broke'], 'reported once per calendar');
      await p.pressEnter();
      assert.deepEqual(await json(p, 'window.mcal.moves'), []);
      assert.equal(await said(p), 'Stock audit was not moved');
    });
  });
}

calendarSuite('Vue', 'vue-calendar.html');
calendarSuite('React', 'react-calendar.html');
calendarMoveSuite('Vue', 'vue-calendar-move.html');
calendarMoveSuite('React', 'react-calendar-move.html');
