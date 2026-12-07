/* The event calendar's layout core (spec docs/superpowers/specs/2026-12-05-event-calendar-design.md §4).
 * Hand-worked cases first, then every fixture against its golden output, then the same fixtures in
 * child processes under three time zones: the core must not notice the zone at all.
 * FDY_WRITE_GOLDEN=1 rewrites test/fixtures/calendar/expected.json from the current output. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { layoutMonth, agendaDays, shiftCalendarDates, applyCalendarMove } from '../adapters/core/calendar-layout.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = join(HERE, 'fixtures', 'calendar');
const CORE = pathToFileURL(join(HERE, '..', 'adapters', 'core', 'calendar-layout.js')).href;
const cases = JSON.parse(readFileSync(join(FIX, 'cases.json'), 'utf8'));
const moves = JSON.parse(readFileSync(join(FIX, 'moves.json'), 'utf8'));
const withDates = (e, start, end) => ({ ...e, start, end });
const byName = (name) => cases.find((c) => c.name === name);
const run = (c) => (c.fn === 'agendaDays' ? agendaDays(c.entries, c.opts) : layoutMonth(c.entries, c.opts));
const day = (result, iso) => result.weeks.flatMap((w) => w.days).find((d) => d.date === iso);
const ev = (key, span, continuesBefore, continuesAfter) => ({ kind: 'event', key, span, continuesBefore, continuesAfter });
const SP = { kind: 'spacer' };

test('weeks: only the weeks the month touches, from weekStart, with outside days and today', () => {
  const mon = run(byName('december-monday'));
  assert.equal(mon.weeks.length, 5);
  assert.equal(mon.weeks[0].days[0].date, '2026-11-30');
  assert.equal(mon.weeks[4].days[6].date, '2027-01-03');
  assert.equal(mon.weeks.every((w) => w.days.length === 7), true);
  assert.equal(day(mon, '2026-11-30').inMonth, false);
  assert.equal(day(mon, '2026-12-01').inMonth, true);
  assert.deepEqual(mon.weeks.flatMap((w) => w.days).filter((d) => d.today).map((d) => d.date), ['2026-12-05']);
  const sun = run(byName('december-sunday'));
  assert.equal(sun.weeks[0].days[0].date, '2026-11-29');
  assert.equal(sun.weeks[4].days[6].date, '2027-01-02');
  const feb = run(byName('february-2027'));
  assert.equal(feb.weeks.length, 4, 'February 2027 starts on a Monday and has 28 days');
});

test('bars: one run per week, cut at the week edge, and "+N more" keeps a row for itself', () => {
  const r = run(byName('december-monday'));
  assert.deepEqual(day(r, '2026-12-03').rows, [ev('cuti', 3, false, false), ev('rapat', 1, false, false)]);
  assert.deepEqual(day(r, '2026-12-03').hidden, ['audit', 'demo']);
  assert.deepEqual(day(r, '2026-12-03').all, ['cuti', 'rapat', 'audit', 'demo']);
  assert.deepEqual(day(r, '2026-12-04').rows, [SP]);
  assert.deepEqual(day(r, '2026-12-04').all, ['cuti']);
  assert.deepEqual(day(r, '2026-12-06').rows, [ev('proyek', 1, false, true)]);
  assert.deepEqual(day(r, '2026-12-07').rows, [ev('proyek', 3, true, false)]);
  assert.deepEqual(day(r, '2026-12-10').rows, [ev('malam', 2, false, false)], 'a timed event past midnight is a bar');
  assert.deepEqual(day(r, '2026-12-11').all, ['malam']);
  assert.deepEqual(day(r, '2026-12-31').rows, [ev('tahun', 2, false, false)]);
  assert.equal(day(r, '2027-01-01').inMonth, false);
  const sun = run(byName('december-sunday'));
  assert.deepEqual(day(sun, '2026-12-06').rows, [ev('proyek', 4, false, false)], 'Sunday-first: the same event fits one week');
  const two = run(byName('december-max-2'));
  assert.deepEqual(day(two, '2026-12-03').rows, [ev('cuti', 3, false, false)]);
  assert.deepEqual(day(two, '2026-12-03').hidden, ['rapat', 'audit', 'demo']);
});

test('bars: an event that starts before the grid and ends after it is cut at both ends of every week', () => {
  const r = run(byName('both-ends-cut'));
  assert.deepEqual(day(r, '2026-11-30').rows, [ev('long', 7, true, true)]);
  assert.deepEqual(day(r, '2026-12-28').rows, [ev('long', 7, true, true)]);
});

test('runs: a bar whose lane is hidden on a crowded day splits into runs around it', () => {
  const r = run(byName('runs'));
  assert.deepEqual(day(r, '2026-12-14').rows, [ev('p', 3, false, false), ev('q', 3, false, false), ev('x', 1, false, true)]);
  assert.deepEqual(day(r, '2026-12-15').rows, [SP, SP]);
  assert.deepEqual(day(r, '2026-12-15').hidden, ['x', 's1']);
  assert.deepEqual(day(r, '2026-12-15').all, ['p', 'q', 'x', 's1']);
  assert.deepEqual(day(r, '2026-12-16').rows, [SP, SP, ev('x', 1, true, false)]);
});

test('lanes: the lowest lane free on every covered date, and spacers keep rows aligned', () => {
  const r = run(byName('lanes-gap'));
  assert.deepEqual(day(r, '2026-12-07').rows, [ev('A', 3, false, false), ev('B', 2, false, false)]);
  assert.deepEqual(day(r, '2026-12-08').rows, [SP, SP, ev('C', 2, false, false)]);
  assert.deepEqual(day(r, '2026-12-09').rows, [SP, ev('S', 1, false, false), SP]);
});

test('timed edges: an exclusive end at midnight stays on one date; ties fall to the key; fractions order', () => {
  const r = run(byName('timed-edges'));
  assert.deepEqual(day(r, '2026-12-07').rows, [ev('e2', 2, false, false), ev('e1', 1, false, false)]);
  assert.deepEqual(day(r, '2026-12-08').rows, [SP]);
  assert.deepEqual(day(r, '2026-12-09').rows, [ev('e3', 1, false, false), ev('e4', 1, false, false)]);
  assert.deepEqual(day(r, '2026-12-10').rows, [ev('e6', 1, false, false), ev('e5', 1, false, false)]);
});

test('agenda: dates with events only, all-day and continuing first, parts counted from the start', () => {
  const a = run(byName('agenda-december'));
  assert.deepEqual(a.map((d) => d.date), ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07',
    '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-25', '2026-12-31']);
  assert.deepEqual(a[0].items, [{ key: 'cuti', part: 1, parts: 3 }, { key: 'rapat', part: 1, parts: 1 },
    { key: 'audit', part: 1, parts: 1 }, { key: 'demo', part: 1, parts: 1 }]);
  assert.deepEqual(a.find((d) => d.date === '2026-12-07').items, [{ key: 'proyek', part: 2, parts: 4 }]);
  assert.deepEqual(a.find((d) => d.date === '2026-12-11').items, [{ key: 'malam', part: 2, parts: 2 }]);
  assert.deepEqual(a.find((d) => d.date === '2026-12-31').items, [{ key: 'tahun', part: 1, parts: 2 }]);
  assert.deepEqual(run(byName('agenda-empty')), []);
});

test('refusals: bad events throw TypeError naming the key, bad options throw RangeError', () => {
  for (const c of cases.filter((x) => x.error)) {
    assert.throws(() => run(c), (e) => e.constructor.name === c.error, c.name);
  }
  assert.throws(() => run(byName('zone-z')), /"z".*time zone/);
  assert.throws(() => layoutMonth([{ key: '', start: '2026-12-03', end: null, allDay: true }], byName('zone-z').opts), TypeError);
  assert.throws(() => layoutMonth([{ key: 'k', start: 20261203, end: null, allDay: true }], byName('zone-z').opts), TypeError);
  assert.throws(() => layoutMonth([], { month: '2026-12', weekStart: 'monday', maxPerDay: 2.5, today: null }), RangeError);
  assert.doesNotThrow(() => layoutMonth([{ key: 'u', start: '2026-12-03', allDay: true }], byName('zone-z').opts), 'an omitted end is null');
});

test('every fixture matches its golden output', () => {
  const out = {};
  for (const c of cases.filter((x) => !x.error)) out[c.name] = run(c);
  const path = join(FIX, 'expected.json');
  if (process.env.FDY_WRITE_GOLDEN === '1') writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  assert.deepEqual(out, JSON.parse(readFileSync(path, 'utf8')));
});

test('the time zone of the process changes nothing (Berlin over its DST change, New York, Jakarta)', () => {
  const script = `import { layoutMonth, agendaDays } from ${JSON.stringify(CORE)};
import { readFileSync } from 'node:fs';
const cases = JSON.parse(readFileSync(${JSON.stringify(join(FIX, 'cases.json'))}, 'utf8'));
const out = {};
for (const c of cases) { if (c.error) continue; out[c.name] = c.fn === 'agendaDays' ? agendaDays(c.entries, c.opts) : layoutMonth(c.entries, c.opts); }
process.stdout.write(JSON.stringify({ offset: new Date(2026, 6, 1).getTimezoneOffset(), out }));`;
  const expected = JSON.parse(readFileSync(join(FIX, 'expected.json'), 'utf8'));
  for (const [tz, offset] of [['Europe/Berlin', -120], ['America/New_York', 240], ['Asia/Jakarta', -420]]) {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const got = JSON.parse(r.stdout);
    assert.equal(got.offset, offset, `${tz} did not take effect in the child`);
    assert.deepEqual(got.out, expected, tz);
  }
});

test('shift: every move fixture gives its dates, or throws its error naming the bad value', () => {
  for (const c of moves.shift) {
    if (c.error) {
      assert.throws(() => shiftCalendarDates(c.dates, c.days), (e) => e.constructor.name === c.error, c.name);
      continue;
    }
    assert.deepEqual(shiftCalendarDates(c.dates, c.days), c.expect, c.name);
  }
  assert.throws(() => shiftCalendarDates({ start: '2026-12-03T09:00Z', end: null }, 1),
    /^TypeError: shiftCalendarDates: start "2026-12-03T09:00Z" carries a time zone/, 'the message names the value');
  assert.throws(() => shiftCalendarDates(null, 1), TypeError);
  const input = { start: '2026-12-03', end: '2026-12-05' };
  shiftCalendarDates(input, 4);
  assert.deepEqual(input, { start: '2026-12-03', end: '2026-12-05' }, 'the input is untouched');
});

test('apply: the moved event is replaced in place by withDates; the input and the other events are untouched', () => {
  for (const c of moves.apply) {
    const before = structuredClone(c.events);
    if (c.error) {
      assert.throws(() => applyCalendarMove(c.events, c.move, { eventKey: (e) => e.key, withDates }), (e) => e.constructor.name === c.error, c.name);
      continue;
    }
    const out = applyCalendarMove(c.events, c.move, { eventKey: (e) => e.key, withDates });
    assert.deepEqual(out, c.expect, c.name);
    assert.deepEqual(c.events, before, c.name + ': the input array is untouched');
    assert.notEqual(out, c.events, c.name + ': a new array');
    out.forEach((e, i) => { if (e.key !== c.move.key) assert.equal(e, c.events[i], c.name + ': an unmoved event is the same object'); });
  }
  assert.throws(() => applyCalendarMove([], moves.apply[0].move, {}), /opts needs the functions eventKey and withDates/);
  assert.throws(() => applyCalendarMove({}, moves.apply[0].move, { eventKey: (e) => e.key, withDates }), /events must be an array/);
  assert.throws(() => applyCalendarMove([], { key: 'a' }, { eventKey: (e) => e.key, withDates }), /move must be/);
  assert.throws(() => applyCalendarMove(moves.apply[0].events, { ...moves.apply[0].move, days: 2.5 }, { eventKey: (e) => e.key, withDates }), RangeError);
});

test('moves: the time zone of the process changes nothing (Berlin over its DST change, New York, Jakarta)', () => {
  const script = `import { shiftCalendarDates, applyCalendarMove } from ${JSON.stringify(CORE)};
import { readFileSync } from 'node:fs';
const moves = JSON.parse(readFileSync(${JSON.stringify(join(FIX, 'moves.json'))}, 'utf8'));
const out = {};
for (const c of moves.shift) { if (!c.error) out['shift:' + c.name] = shiftCalendarDates(c.dates, c.days); }
for (const c of moves.apply) { if (!c.error) out['apply:' + c.name] = applyCalendarMove(c.events, c.move, { eventKey: (e) => e.key, withDates: (e, start, end) => ({ ...e, start, end }) }); }
process.stdout.write(JSON.stringify({ offset: new Date(2026, 6, 1).getTimezoneOffset(), out }));`;
  const expected = {};
  for (const c of moves.shift) if (!c.error) expected['shift:' + c.name] = c.expect;
  for (const c of moves.apply) if (!c.error) expected['apply:' + c.name] = c.expect;
  for (const [tz, offset] of [['Europe/Berlin', -120], ['America/New_York', 240], ['Asia/Jakarta', -420]]) {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const got = JSON.parse(r.stdout);
    assert.equal(got.offset, offset, `${tz} did not take effect in the child`);
    assert.deepEqual(got.out, expected, tz);
  }
});
