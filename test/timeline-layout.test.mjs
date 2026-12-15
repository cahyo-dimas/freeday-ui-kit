/* The activity timeline's layout core (spec docs/superpowers/specs/2026-12-15-activity-timeline-design.md §4.1).
 * Hand-worked cases first, then every fixture against its golden answer, then the same fixtures in child processes
 * under four time zones: the core must not notice the zone at all.
 * FDY_WRITE_GOLDEN=1 rewrites test/fixtures/timeline/expected.json from the current output. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { groupByDay } from '../adapters/core/timeline-layout.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = join(HERE, 'fixtures', 'timeline');
const CORE = pathToFileURL(join(HERE, '..', 'adapters', 'core', 'timeline-layout.js')).href;
const cases = JSON.parse(readFileSync(join(FIX, 'cases.json'), 'utf8'));
const byName = (name) => cases.find((c) => c.name === name);
const shape = (days) => days.map((d) => ({ date: d.date, keys: d.events.map((e) => e.key) }));
/* A fixture's answer: the days as dates and keys, or the class of the error it throws. */
const answer = (c) => {
  try { return shape(groupByDay(c.events)); } catch (e) { return { throws: e.constructor.name }; }
};
const ev = (over) => ({ key: 'k', at: '2026-12-15T09:00', type: 'note', title: 'T', ...over });

test('days newest first, events newest first inside a day', () => {
  assert.deepEqual(shape(groupByDay(byName('newest-first-across-days').events)), [
    { date: '2026-12-15', keys: ['p1', 's1'] },
    { date: '2026-12-14', keys: ['n1', 's2'] },
    { date: '2026-12-10', keys: ['p0'] },
  ]);
});

test('equal times keep the input order, and seconds and a fraction count', () => {
  assert.deepEqual(shape(groupByDay(byName('ties-keep-input-order').events)), [{ date: '2026-12-15', keys: ['d', 'a', 'b', 'c'] }]);
  assert.deepEqual(shape(groupByDay(byName('seconds-and-fraction').events)), [{ date: '2026-12-15', keys: ['x', 'y', 'z'] }],
    'a fraction past three digits is cut, not rounded: .4999 ties with .499');
});

test('the day is the date written in at', () => {
  assert.deepEqual(shape(groupByDay(byName('midnight-edges').events)), [
    { date: '2027-01-01', keys: ['newyear'] },
    { date: '2026-12-15', keys: ['early'] },
    { date: '2026-12-14', keys: ['late'] },
  ]);
  assert.deepEqual(groupByDay([]), []);
});

test("the caller's own objects come back, and the input keeps its order", () => {
  const events = byName('newest-first-across-days').events;
  const order = events.map((e) => e.key);
  const days = groupByDay(events);
  assert.equal(days[0].events[0], events[1], 'the same object, not a copy');
  assert.deepEqual(events.map((e) => e.key), order);
});

test('every broken event throws its class and names the event', () => {
  assert.throws(() => groupByDay([ev({}), ev({})]), { name: 'TypeError', message: /"k" appears twice/ });
  assert.throws(() => groupByDay([ev({ at: '2026-12-15T09:12Z' })]), { name: 'TypeError', message: /"k" at "2026-12-15T09:12Z" carries a time zone/ });
  assert.throws(() => groupByDay([ev({ at: '2026-12-15T09:12+07:00' })]), { name: 'TypeError', message: /carries a time zone/ });
  assert.throws(() => groupByDay([ev({ at: '2026-12-15' })]), { name: 'TypeError', message: /"k" at "2026-12-15" is not YYYY-MM-DDTHH:mm/ });
  assert.throws(() => groupByDay([ev({ at: '2026-02-30T09:00' })]), { name: 'TypeError', message: /is not a real date and time/ });
  assert.throws(() => groupByDay([ev({ at: '2026-12-15T24:00' })]), { name: 'TypeError', message: /is not a real date and time/ });
  assert.throws(() => groupByDay([ev({ at: 20261215 })]), { name: 'TypeError', message: /"k" at 20261215 must be a string/ });
  assert.throws(() => groupByDay([ev({ level: 'info' })]), { name: 'RangeError', message: /"k" level "info"/ });
  assert.throws(() => groupByDay([ev({ type: '' })]), { name: 'TypeError', message: /"k" type ""/ });
  assert.throws(() => groupByDay([ev({ title: 5 })]), { name: 'TypeError', message: /"k" title 5/ });
  assert.throws(() => groupByDay([ev({ text: 5 })]), { name: 'TypeError', message: /"k" text 5/ });
  assert.throws(() => groupByDay([ev({ key: '' })]), { name: 'TypeError', message: /event 0 needs a non-empty string key/ });
  assert.throws(() => groupByDay([null]), { name: 'TypeError', message: /event 0 must be an object/ });
  assert.throws(() => groupByDay('nope'), { name: 'TypeError', message: /events must be an array/ });
});

test('every fixture gives its golden answer', () => {
  const out = Object.fromEntries(cases.map((c) => [c.name, answer(c)]));
  const path = join(FIX, 'expected.json');
  if (process.env.FDY_WRITE_GOLDEN === '1') writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  assert.deepEqual(out, JSON.parse(readFileSync(path, 'utf8')));
});

test('the zone of the machine never moves an event', () => {
  const expected = JSON.parse(readFileSync(join(FIX, 'expected.json'), 'utf8'));
  const script = `import { groupByDay } from ${JSON.stringify(CORE)};
    import { readFileSync } from 'node:fs';
    const cases = JSON.parse(readFileSync(${JSON.stringify(join(FIX, 'cases.json'))}, 'utf8'));
    const out = {};
    for (const c of cases) {
      try { out[c.name] = groupByDay(c.events).map((d) => ({ date: d.date, keys: d.events.map((e) => e.key) })); }
      catch (e) { out[c.name] = { throws: e.constructor.name }; }
    }
    process.stdout.write(JSON.stringify({ out }));`;
  for (const tz of ['UTC', 'Asia/Jakarta', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout).out, expected, tz);
  }
});
