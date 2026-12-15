# Activity timeline 4.5.0 (vanilla path) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `.fdy-timeline-feed`: an activity feed grouped by day with an event-type filter, native `<details>`, and "Load more", as CSS, a raw enhancer (`freeday-timeline.js`) and a pure layout core (`@cahyo-dimas/freeday/timeline-layout`).

**Architecture:** A pure ESM core (`adapters/core/timeline-layout.js`, one function `groupByDay`) validates events and groups them; `tokens/build.mjs` turns it into a classic script (`src/freeday-timeline-layout.js`, `window.FreedayTimelineLayout`) through one generic generator that also produces the calendar's copy, byte for byte. The ES5 enhancer `src/freeday-timeline.js` draws the feed from the core (`render`) or adopts markup another stack drew (`init`), writes every kit string, filters locally or through the app's `onFilter`, and owns the busy state while the app's promise is pending. Wrappers (Vue, React, Blazor) are 4.6.0 and out of this plan.

**Tech Stack:** plain CSS (Tier 2/3 tokens), ES5 IIFE enhancer, ESM core, Node `node:test`, real Chrome through CDP (`browser/harness.mjs`).

**Spec:** [docs/superpowers/specs/2026-12-15-activity-timeline-design.md](../specs/2026-12-15-activity-timeline-design.md)

## Global Constraints

- Work on branch `feat/activity-timeline` off `main`. Merge later with `--no-ff` and an Indonesian `merge: …` message. No release, tag or version bump in this plan: 4.5.0 is released separately on the owner's go-ahead.
- Components touch only Tier 2/3 tokens: no raw hex, no raw px in `src/components/timeline.css`; spacing only from `--space-*`.
- The enhancer is an ES5 IIFE (`var`, `function`, no arrows, no `const`, no `Object.assign`). Its only UI strings live in `var TEXT = {…}`; every other single-quoted literal must be non-prose (class names, attribute names, kebab tokens). A developer message lives inside a `throw new TypeError(…);` or `throw new RangeError(…);` statement that ends its line with `);` (test/docs.test.mjs strips exactly that shape).
- The layout core has no `import`, no export list, no top-level await; its error messages are template literals (backticks), never single-quoted.
- The `TEXT` defaults are exactly these 16 (no apostrophes): `timelineToday: 'Today'`, `timelineYesterday: 'Yesterday'`, `timelineFilter: 'Event types'`, `timelineDetails: 'Details'`, `timelineMore: 'Load more'`, `timelineLoading: 'Loading…'`, `timelineRetry: 'Try again'`, `timelineMoreFailed: 'Could not load more activity.'`, `timelineFilterFailed: 'Could not apply the filter.'`, `timelineLoadedOne: '1 more event loaded.'`, `timelineLoaded: '{n} more events loaded.'`, `timelineAllLoaded: 'All activity loaded.'`, `timelineShownOne: '1 event shown.'`, `timelineShown: '{n} events shown.'`, `timelineEmpty: 'No activity yet.'`, `timelineNoMatch: 'Nothing matches the filter.'`.
- Overrides: `data-fdy-text-<kebab key>` on the feed root (`data-fdy-text-timeline-loaded-one`), with the run-together fallback.
- Errors: `TypeError` for a duplicate `key`, a bad or zoned `at`, an item type no chip shows, `remote` without `onFilter`, `hasMore` without `loadMore`; `RangeError` for `headingLevel` outside 2 to 6, a `filter` other than `local`/`remote`, a `level` outside `success|warning|danger|muted`.
- Every new guard is proven red before it is trusted: by absence of the code (Tasks 1 and 2) or by the named mutation (Tasks 3 and 4), reverted afterwards.
- Browser guards drive real CDP input (`clickCenter`, `pressEnter`, `Input.dispatchMouseEvent` wheel), never synthetic `.click()`.
- The browser fixtures load `dist/freeday.js`: run `node tokens/build.mjs` after every change to `src/` or `adapters/core/`.
- All prose that people read (COMPONENTS.md, USAGE.md, NEXT-UP.md, CLAUDE.md, docs/index.html copy, commit messages) goes through `/humanizer:humanizer` before commit. No em or en dashes in new prose.
- Never stage `improvement-notes/` (the pre-commit hook blocks it; do not bypass it).
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Layout core `groupByDay`, its classic copy, and the package export

**Files:**
- Create: `adapters/core/timeline-layout.js`
- Create: `adapters/core/timeline-layout.d.ts`
- Create: `test/fixtures/timeline/cases.json`
- Create: `test/fixtures/timeline/expected.json`
- Create: `test/timeline-layout.test.mjs`
- Modify: `tokens/build.mjs:645-660` (`calendarLayoutScript` becomes a wrapper over a generic generator) and `tokens/build.mjs:696-698` (`main()` also writes the timeline copy)
- Modify: `test/build.test.mjs:4` (import) and after line 385 (two new tests)
- Modify: `package.json` `exports` (after `"./calendar-layout"`)
- Generated: `src/freeday-timeline-layout.js` (by `node tokens/build.mjs`; commit it)

**Interfaces:**
- Produces: `groupByDay(events)` → `Array<{ date: 'YYYY-MM-DD', events: Event[] }>`; days newest first, events newest first inside a day, equal times in input order; returns the caller's own event objects. Throws `TypeError` / `RangeError` (messages start `timeline: event "<key>" …`, or `timeline: event <index> …` when the key itself is bad, or `timeline: events must be an array`).
- Produces: `window.FreedayTimelineLayout = { groupByDay: groupByDay }` in `src/freeday-timeline-layout.js` (and `dist/`).
- Produces: `classicLayoutScript(moduleSource, source, reader, globalName, names)`, `calendarLayoutScript(moduleSource)`, `timelineLayoutScript(moduleSource)` exported from `tokens/build.mjs`.

- [ ] **Step 1: Write the fixtures**

`test/fixtures/timeline/cases.json`:

```json
[
  { "name": "newest-first-across-days", "events": [
    { "key": "s2", "at": "2026-12-14T10:00", "type": "status", "title": "Order packed", "level": "muted" },
    { "key": "p1", "at": "2026-12-15T09:12", "type": "payment", "title": "Payment received", "level": "success" },
    { "key": "p0", "at": "2026-12-10T13:45", "type": "payment", "title": "Deposit received", "level": "success" },
    { "key": "n1", "at": "2026-12-14T16:05", "type": "note", "title": "Note added", "text": "Customer asked for a call." },
    { "key": "s1", "at": "2026-12-15T08:30", "type": "status", "title": "Order shipped", "text": null, "level": null }
  ] },
  { "name": "ties-keep-input-order", "events": [
    { "key": "a", "at": "2026-12-15T09:00", "type": "note", "title": "A" },
    { "key": "d", "at": "2026-12-15T10:00", "type": "note", "title": "D" },
    { "key": "b", "at": "2026-12-15T09:00:00", "type": "note", "title": "B" },
    { "key": "c", "at": "2026-12-15T09:00:00.000", "type": "note", "title": "C" }
  ] },
  { "name": "seconds-and-fraction", "events": [
    { "key": "y", "at": "2026-12-15T09:00:00.499", "type": "note", "title": "Y" },
    { "key": "z", "at": "2026-12-15T09:00:00.4999", "type": "note", "title": "Z" },
    { "key": "x", "at": "2026-12-15T09:00:00.5", "type": "note", "title": "X" }
  ] },
  { "name": "midnight-edges", "events": [
    { "key": "late", "at": "2026-12-14T23:59:59.999", "type": "note", "title": "Late" },
    { "key": "early", "at": "2026-12-15T00:00", "type": "note", "title": "Early" },
    { "key": "newyear", "at": "2027-01-01T00:00", "type": "note", "title": "New year" }
  ] },
  { "name": "empty", "events": [] },
  { "name": "duplicate-key", "events": [
    { "key": "k", "at": "2026-12-15T09:00", "type": "note", "title": "One" },
    { "key": "k", "at": "2026-12-15T10:00", "type": "note", "title": "Two" }
  ] },
  { "name": "zoned-at", "events": [{ "key": "k", "at": "2026-12-15T09:12Z", "type": "note", "title": "T" }] },
  { "name": "offset-at", "events": [{ "key": "k", "at": "2026-12-15T09:12+07:00", "type": "note", "title": "T" }] },
  { "name": "date-only-at", "events": [{ "key": "k", "at": "2026-12-15", "type": "note", "title": "T" }] },
  { "name": "impossible-date", "events": [{ "key": "k", "at": "2026-02-30T09:00", "type": "note", "title": "T" }] },
  { "name": "impossible-time", "events": [{ "key": "k", "at": "2026-12-15T24:00", "type": "note", "title": "T" }] },
  { "name": "bad-level", "events": [{ "key": "k", "at": "2026-12-15T09:00", "type": "note", "title": "T", "level": "info" }] },
  { "name": "missing-type", "events": [{ "key": "k", "at": "2026-12-15T09:00", "title": "T" }] },
  { "name": "missing-title", "events": [{ "key": "k", "at": "2026-12-15T09:00", "type": "note" }] },
  { "name": "empty-key", "events": [{ "key": "", "at": "2026-12-15T09:00", "type": "note", "title": "T" }] },
  { "name": "text-not-string", "events": [{ "key": "k", "at": "2026-12-15T09:00", "type": "note", "title": "T", "text": 5 }] },
  { "name": "not-an-array", "events": { "key": "k" } }
]
```

`test/fixtures/timeline/expected.json` (the C# mirror in 4.6.0 reads the same file):

```json
{
  "newest-first-across-days": [
    { "date": "2026-12-15", "keys": ["p1", "s1"] },
    { "date": "2026-12-14", "keys": ["n1", "s2"] },
    { "date": "2026-12-10", "keys": ["p0"] }
  ],
  "ties-keep-input-order": [{ "date": "2026-12-15", "keys": ["d", "a", "b", "c"] }],
  "seconds-and-fraction": [{ "date": "2026-12-15", "keys": ["x", "y", "z"] }],
  "midnight-edges": [
    { "date": "2027-01-01", "keys": ["newyear"] },
    { "date": "2026-12-15", "keys": ["early"] },
    { "date": "2026-12-14", "keys": ["late"] }
  ],
  "empty": [],
  "duplicate-key": { "throws": "TypeError" },
  "zoned-at": { "throws": "TypeError" },
  "offset-at": { "throws": "TypeError" },
  "date-only-at": { "throws": "TypeError" },
  "impossible-date": { "throws": "TypeError" },
  "impossible-time": { "throws": "TypeError" },
  "bad-level": { "throws": "RangeError" },
  "missing-type": { "throws": "TypeError" },
  "missing-title": { "throws": "TypeError" },
  "empty-key": { "throws": "TypeError" },
  "text-not-string": { "throws": "TypeError" },
  "not-an-array": { "throws": "TypeError" }
}
```

- [ ] **Step 2: Write the failing core test**

`test/timeline-layout.test.mjs`:

```js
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
```

- [ ] **Step 3: Run it to see it fail**

Run: `node --test test/timeline-layout.test.mjs`
Expected: FAIL, `Cannot find module '…/adapters/core/timeline-layout.js'`.

- [ ] **Step 4: Write the core**

`adapters/core/timeline-layout.js`:

```js
// Freeday, activity timeline layout (pure, zero dependencies).
//
// The events of a feed grouped by day: days newest first, events newest first inside a day, equal times in input
// order. Every stack renders from this, and FdyTimelineLayout (C#, 4.6.0) mirrors it on the same fixtures
// (test/fixtures/timeline). Times are wall-clock strings read with Date.UTC, never local Date objects, so the
// browser's zone, the server's zone and daylight saving time cannot move an event (spec 2026-12-15 §4.1).
//
// tokens/build.mjs turns this module into src/freeday-timeline-layout.js for the raw enhancer by deleting the
// `export ` keywords. Keep it plain script apart from them: no import, no export list, no top-level await.

const WALL_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.([0-9]{1,9}))?)?$/;
const ZONE_RE = /T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})$/i;
const TIMELINE_LEVELS = ['success', 'warning', 'danger', 'muted'];

/* The reasons below are template literals on purpose: test/docs.test.mjs reads every single-quoted literal in the
   generated src/freeday-timeline-layout.js as possible UI text, and these go to a developer's console only. */
function refuse(key, field, value, why) {
  return new TypeError(`timeline: event ${JSON.stringify(key)} ${field} ${JSON.stringify(value)} ${why}`);
}

/* An event's at as milliseconds since 1970 on the wall clock. */
function readAt(key, value) {
  if (typeof value !== `string`) throw refuse(key, `at`, value, `must be a string.`);
  if (ZONE_RE.test(value)) throw refuse(key, `at`, value, `carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).`);
  const m = WALL_RE.exec(value);
  if (m === null) throw refuse(key, `at`, value, `is not YYYY-MM-DDTHH:mm (seconds and a fraction are allowed).`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4]);
  const min = Number(m[5]);
  const s = m[6] ? Number(m[6]) : 0;
  const ms = m[7] ? Number((m[7] + `00`).slice(0, 3)) : 0;
  const t = Date.UTC(y, mo - 1, d, h, min, s, ms);
  const c = new Date(t);
  if (y < 1000 || h > 23 || min > 59 || s > 59
    || c.getUTCFullYear() !== y || c.getUTCMonth() !== mo - 1 || c.getUTCDate() !== d) {
    throw refuse(key, `at`, value, `is not a real date and time.`);
  }
  return t;
}

/* Every event checked, in input order, with its time and its index for the stable sort. */
function readAll(events) {
  if (!Array.isArray(events)) throw new TypeError(`timeline: events must be an array, got ${JSON.stringify(events)}.`);
  const seen = new Set();
  return events.map((event, index) => {
    if (event === null || typeof event !== `object`) throw new TypeError(`timeline: event ${index} must be an object.`);
    const key = event.key;
    if (typeof key !== `string` || key === ``) throw new TypeError(`timeline: event ${index} needs a non-empty string key, got ${JSON.stringify(key)}.`);
    if (seen.has(key)) throw new TypeError(`timeline: event ${JSON.stringify(key)} appears twice; every key must be unique.`);
    seen.add(key);
    const at = readAt(key, event.at);
    if (typeof event.type !== `string` || event.type === ``) throw refuse(key, `type`, event.type, `must be a non-empty string.`);
    if (typeof event.title !== `string`) throw refuse(key, `title`, event.title, `must be a string.`);
    if (event.text != null && typeof event.text !== `string`) throw refuse(key, `text`, event.text, `must be a string or null.`);
    if (event.level != null && TIMELINE_LEVELS.indexOf(event.level) === -1) {
      throw new RangeError(`timeline: event ${JSON.stringify(key)} level ${JSON.stringify(event.level)} is not success, warning, danger, muted or null.`);
    }
    return { event, at, day: event.at.slice(0, 10), index };
  });
}

/** The events grouped by day: days newest first, events newest first inside a day, equal times in input order.
 *  Returns the caller's own objects. Throws TypeError or RangeError naming the event that breaks the contract. */
export function groupByDay(events) {
  const rows = readAll(events).sort((a, b) => (b.at - a.at) || (a.index - b.index));
  const days = [];
  for (const row of rows) {
    const last = days.length === 0 ? null : days[days.length - 1];
    if (last !== null && last.date === row.day) last.events.push(row.event);
    else days.push({ date: row.day, events: [row.event] });
  }
  return days;
}
```

`adapters/core/timeline-layout.d.ts`:

```ts
// Types for the activity timeline layout core (adapters/core/timeline-layout.js).

/** An event's status: the item modifier (`fdy-timeline__item--success` and the rest). null is neutral. */
export type FdyTimelineLevel = 'success' | 'warning' | 'danger' | 'muted';

/** One event. `at` is wall-clock YYYY-MM-DDTHH:mm, optional :ss and .fraction, with no zone: Z or an offset throws.
 *  `title` and `text` are written as text, never as HTML. */
export interface FdyTimelineEvent {
  key: string;
  at: string;
  /** The event type a filter chip shows. */
  type: string;
  title: string;
  text?: string | null;
  level?: FdyTimelineLevel | null;
}

/** One day of the feed. */
export interface FdyTimelineDay<T extends FdyTimelineEvent> {
  /** YYYY-MM-DD */
  date: string;
  /** Newest first; the caller's own objects. */
  events: T[];
}

/** Days newest first, events newest first inside a day, equal times in input order. Throws TypeError or RangeError. */
export function groupByDay<T extends FdyTimelineEvent>(events: readonly T[]): FdyTimelineDay<T>[];
```

- [ ] **Step 5: Run the core test to see it pass**

Run: `node --test test/timeline-layout.test.mjs`
Expected: PASS, 7 tests.

- [ ] **Step 6: Write the failing build tests**

In `test/build.test.mjs` line 4, add `timelineLayoutScript` to the import from `../tokens/build.mjs` (append `, timelineLayoutScript` after `calendarLayoutScript`). Then add after the test `the classic copy runs as a script and exposes the core` (ends near line 385):

```js
test('src/freeday-timeline-layout.js is the current build of adapters/core/timeline-layout.js', () => {
  const module = readFileSync(new URL('../adapters/core/timeline-layout.js', import.meta.url), 'utf8');
  const generated = readFileSync(new URL('../src/freeday-timeline-layout.js', import.meta.url), 'utf8');
  assert.equal(generated, timelineLayoutScript(module), 'run `node tokens/build.mjs` after changing the core');
  assert.throws(() => timelineLayoutScript("import x from './x.js';\n"), /adapters\/core\/timeline-layout\.js: an import/);
});

test('the timeline classic copy runs as a script and exposes groupByDay', async () => {
  const { runInNewContext } = await import('node:vm');
  const window = {};
  runInNewContext(readFileSync(new URL('../src/freeday-timeline-layout.js', import.meta.url), 'utf8'), { window });
  assert.deepEqual(Object.keys(window.FreedayTimelineLayout), ['groupByDay']);
  // Built in the vm realm, so strict deepEqual would reject its prototype: compare the JSON form.
  const days = window.FreedayTimelineLayout.groupByDay([{ key: 'a', at: '2026-12-15T09:00', type: 'note', title: 'A' }]);
  assert.equal(JSON.stringify(days), '[{"date":"2026-12-15","events":[{"key":"a","at":"2026-12-15T09:00","type":"note","title":"A"}]}]');
});
```

- [ ] **Step 7: Run them to see them fail**

Run: `node --test test/build.test.mjs`
Expected: FAIL, `SyntaxError: The requested module '../tokens/build.mjs' does not provide an export named 'timelineLayoutScript'`.

- [ ] **Step 8: Make the generator generic and add the timeline copy**

In `tokens/build.mjs`, replace the whole `calendarLayoutScript` function and its doc comment (lines 645-660):

BEFORE:
```js
/** The event calendar's layout core as a classic script for the raw path: the ESM module with its `export `
 *  keywords removed, wrapped in an IIFE that sets window.FreedayCalendarLayout. One source; test/build.test.mjs
 *  fails when the generated file is stale. */
export function calendarLayoutScript(moduleSource) {
  if (/^\s*import\b/m.test(moduleSource)) throw new Error('adapters/core/calendar-layout.js: an import cannot live in the classic-script copy.');
  const body = moduleSource.replace(/^export (?=(?:function|const) )/gm, '');
  if (/^\s*export\b/m.test(body)) throw new Error('adapters/core/calendar-layout.js: only `export function` and `export const` can be turned into the classic-script copy.');
  return '/* GENERATED by tokens/build.mjs from adapters/core/calendar-layout.js. Do not edit: change the module and\n'
    + ' * run `node tokens/build.mjs`. The raw calendar (freeday-calendar.js) reads it as window.FreedayCalendarLayout. */\n'
    + '(function () {\n'
    + "'use strict';\n"
    + body
    + 'window.FreedayCalendarLayout = { layoutMonth: layoutMonth, agendaDays: agendaDays, isoOf: isoOf, dayNumber: dayNumber, DAY_MS: DAY_MS,'
    + ' shiftCalendarDates: shiftCalendarDates, applyCalendarMove: applyCalendarMove };\n'
    + '})();\n';
}
```

AFTER:
```js
/** A layout core as a classic script for the raw path: the ESM module with its `export ` keywords removed, wrapped
 *  in an IIFE that sets window[globalName] to the names listed. `source` is the module's repo path and `reader` the
 *  enhancer that reads the copy, both for the header. One source; test/build.test.mjs fails when a copy is stale. */
export function classicLayoutScript(moduleSource, source, reader, globalName, names) {
  if (/^\s*import\b/m.test(moduleSource)) throw new Error(`${source}: an import cannot live in the classic-script copy.`);
  const body = moduleSource.replace(/^export (?=(?:function|const) )/gm, '');
  if (/^\s*export\b/m.test(body)) throw new Error(`${source}: only \`export function\` and \`export const\` can be turned into the classic-script copy.`);
  return `/* GENERATED by tokens/build.mjs from ${source}. Do not edit: change the module and\n`
    + ` * run \`node tokens/build.mjs\`. ${reader} reads it as window.${globalName}. */\n`
    + '(function () {\n'
    + "'use strict';\n"
    + body
    + `window.${globalName} = { ${names.map((n) => `${n}: ${n}`).join(', ')} };\n`
    + '})();\n';
}

/** The event calendar's layout core as src/freeday-calendar-layout.js (window.FreedayCalendarLayout). */
export function calendarLayoutScript(moduleSource) {
  return classicLayoutScript(moduleSource, 'adapters/core/calendar-layout.js', 'The raw calendar (freeday-calendar.js)',
    'FreedayCalendarLayout', ['layoutMonth', 'agendaDays', 'isoOf', 'dayNumber', 'DAY_MS', 'shiftCalendarDates', 'applyCalendarMove']);
}

/** The activity timeline's layout core as src/freeday-timeline-layout.js (window.FreedayTimelineLayout). */
export function timelineLayoutScript(moduleSource) {
  return classicLayoutScript(moduleSource, 'adapters/core/timeline-layout.js', 'The raw timeline (freeday-timeline.js)',
    'FreedayTimelineLayout', ['groupByDay']);
}
```

In `main()`, after the two lines that write `src/freeday-calendar-layout.js` and log it (lines 696-698):

BEFORE:
```js
  writeFileSync(join(root, 'src/freeday-calendar-layout.js'),
    calendarLayoutScript(readFileSync(join(root, 'adapters/core/calendar-layout.js'), 'utf8')));
  console.log('Wrote src/freeday-calendar-layout.js');
```

AFTER:
```js
  writeFileSync(join(root, 'src/freeday-calendar-layout.js'),
    calendarLayoutScript(readFileSync(join(root, 'adapters/core/calendar-layout.js'), 'utf8')));
  console.log('Wrote src/freeday-calendar-layout.js');
  writeFileSync(join(root, 'src/freeday-timeline-layout.js'),
    timelineLayoutScript(readFileSync(join(root, 'adapters/core/timeline-layout.js'), 'utf8')));
  console.log('Wrote src/freeday-timeline-layout.js');
```

- [ ] **Step 9: Build, and prove the calendar copy did not move by one byte**

Run: `node tokens/build.mjs && git diff --exit-code src/freeday-calendar-layout.js dist/freeday-calendar-layout.js && echo CALENDAR-UNCHANGED`
Expected: the build log lists `Wrote src/freeday-timeline-layout.js`, then `CALENDAR-UNCHANGED`. Any diff means the generic generator is not byte-identical: fix it, do not regenerate around it.

- [ ] **Step 10: Run the build tests to see them pass**

Run: `node --test test/build.test.mjs test/timeline-layout.test.mjs`
Expected: PASS.

- [ ] **Step 11: Add the package export**

In `package.json` `exports`, after the `"./calendar-layout"` entry:

BEFORE:
```json
    "./calendar-layout": {
      "types": "./adapters/core/calendar-layout.d.ts",
      "default": "./adapters/core/calendar-layout.js"
    },
```

AFTER:
```json
    "./calendar-layout": {
      "types": "./adapters/core/calendar-layout.d.ts",
      "default": "./adapters/core/calendar-layout.js"
    },
    "./timeline-layout": {
      "types": "./adapters/core/timeline-layout.d.ts",
      "default": "./adapters/core/timeline-layout.js"
    },
```

- [ ] **Step 12: Check the export resolves and the types compile**

Run: `node --input-type=module -e "import('@cahyo-dimas/freeday/timeline-layout').then((m) => console.log(Object.keys(m)))" && npx tsc --noEmit --strict adapters/core/timeline-layout.d.ts && echo TYPES-OK`
Expected: `[ 'groupByDay' ]` then `TYPES-OK`. (The package resolves itself by name through its own `exports`.) If the self-reference import fails because the package is not linked, run instead `node --input-type=module -e "import('./adapters/core/timeline-layout.js').then((m) => console.log(Object.keys(m)))"` and check `package.json` by eye.

- [ ] **Step 13: Run the whole node gate**

Run: `node --test`
Expected: PASS, every test (288 before this task plus the new ones). The prose guard in `test/docs.test.mjs` also scans the generated `src/freeday-timeline-layout.js`; it passes because the core's messages are template literals.

- [ ] **Step 14: Commit**

```bash
git add adapters/core/timeline-layout.js adapters/core/timeline-layout.d.ts test/fixtures/timeline test/timeline-layout.test.mjs \
  tokens/build.mjs test/build.test.mjs package.json src/freeday-timeline-layout.js dist/freeday-timeline-layout.js dist/freeday.js
git commit -m "feat(timeline): groupByDay layout core and its classic copy

The activity timeline groups its events by day in one pure function. The
build turns it into src/freeday-timeline-layout.js through the same generator
as the calendar's copy, which comes out byte for byte as before.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(Run the message through `/humanizer:humanizer` first. `dist/freeday.js` changes because the build concatenates every `src/*.js`.)

---

### Task 2: Enhancer `freeday-timeline.js`, its CSS, and the render, filter and markup guards

**Files:**
- Create: `src/freeday-timeline.js`
- Modify: `src/components/timeline.css` (line 10, plus new rules at the end)
- Modify: `src/freeday-unhydrated.js` (table, after the `[data-fdy-calendar]` row)
- Modify: `test/docs.test.mjs` (TEXT snapshot, after the `'freeday-calendar.js'` entry that ends at line 603)
- Create: `browser/fixtures/vanilla-timeline.html`
- Create: `browser/fixtures/vanilla-timeline-markup.html`
- Create: `browser/timeline.mjs`
- Modify: `package.json` `scripts["test:browser"]` (add `browser/timeline.mjs`)
- Generated: `dist/freeday-timeline.js`, `dist/freeday.js`, `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes: `window.FreedayTimelineLayout.groupByDay(events)` (Task 1); `window.FreedayChip.initAll(ctx)` and its `fdy-chip-change` event (`detail.selected`, the pressed chips' `data-value`s in DOM order).
- Produces: `window.FreedayTimeline = { render, init, initAll }`.
  - `render(el, events, opts)` → `{ destroy(): void } | null`. `opts`: `types?: {value,label}[] | null`, `filter?: 'local'|'remote'`, `selected?: string[]`, `hasMore?: boolean`, `loadMore?: () => Promise<{events, hasMore}>`, `onFilter?: (types: string[]) => Promise<{events, hasMore}>`, `autoLoad?: boolean`, `headingLevel?: 2..6`, `today?: 'YYYY-MM-DD'`, `renderItem?(event, li)`, `renderDetails?(event, details)`, `hasDetails?(event): boolean`.
  - `init(el, { loadMore, onFilter })` → same handle; each callback a function or null; on markup another stack drew, the promises only have to settle (their value is ignored).
  - `initAll(ctx?)`: inits feeds with no `data-has-more` and no `data-filter="remote"` that are not ready yet.
  - Root flag `data-fdy-timeline-ready="1"`; live region `[data-fdy-live="timeline"]`; event `fdy-timeline-filter` with `detail.types`.

- [ ] **Step 1: Write the failing node guards**

In `src/freeday-unhydrated.js`, after the row `['[data-fdy-calendar]', 'fdyCalendarReady', 'FreedayCalendar'],` add:

```js
    ['[data-fdy-timeline]', 'fdyTimelineReady', 'FreedayTimeline'],
```

In `test/docs.test.mjs`, in the object of `the enhancers ship exactly these strings (#006)`, after the `'freeday-calendar.js': { … },` entry (its last line is `      checkFailed: 'Could not check where {event} can go',` then `    },`), add:

```js
    'freeday-timeline.js': {
      timelineToday: 'Today',
      timelineYesterday: 'Yesterday',
      timelineFilter: 'Event types',
      timelineDetails: 'Details',
      timelineMore: 'Load more',
      timelineLoading: 'Loading…',
      timelineRetry: 'Try again',
      timelineMoreFailed: 'Could not load more activity.',
      timelineFilterFailed: 'Could not apply the filter.',
      timelineLoadedOne: '1 more event loaded.',
      timelineLoaded: '{n} more events loaded.',
      timelineAllLoaded: 'All activity loaded.',
      timelineShownOne: '1 event shown.',
      timelineShown: '{n} events shown.',
      timelineEmpty: 'No activity yet.',
      timelineNoMatch: 'Nothing matches the filter.',
    },
```

- [ ] **Step 2: Run them to see them fail**

Run: `node --test test/docs.test.mjs`
Expected: FAIL in `the enhancers ship exactly these strings (#006)` (no `freeday-timeline.js` table) and in the unhydrated-table test (`the table lists fdyTimelineReady, which no enhancer stamps`).

- [ ] **Step 3: Write the browser fixtures**

`browser/fixtures/vanilla-timeline.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday, activity timeline, raw path</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; } #spacer { height: 1600px; }</style>
<script src="../../dist/freeday.js" defer></script>
</head>
<body>
<div id="spacer" hidden></div>
<div id="feed"></div>
<script>
  /* ?remote: the server filters. ?auto: autoLoad, below a spacer taller than the viewport. ?empty: no events.
   * Every callback returns a promise the test settles by hand: window.deferred holds one per call, in call order. */
  var query = new URLSearchParams(location.search);
  window.calls = [];
  window.deferred = [];
  window.log = [];
  window.errors = [];
  /* The kit throws a failure again; the page records it instead of letting it reach the console. */
  window.addEventListener('unhandledrejection', function (e) { window.errors.push(e.reason.message); e.preventDefault(); });
  function pending(fn, args) {
    window.calls.push({ fn: fn, args: args });
    return new Promise(function (resolve, reject) { window.deferred.push({ resolve: resolve, reject: reject }); });
  }
  window.TYPES = [
    { value: 'payment', label: 'Payment' },
    { value: 'status', label: 'Status' },
    { value: 'note', label: 'Note' }
  ];
  window.PAGE1 = [
    { key: 'p1', at: '2026-12-15T09:12', type: 'payment', title: 'Payment received', text: 'INV-1042 by bank transfer.', level: 'success' },
    { key: 's1', at: '2026-12-15T08:30', type: 'status', title: 'Order shipped' },
    { key: 'n1', at: '2026-12-14T16:05', type: 'note', title: 'Note added', text: 'Customer asked for a call.' },
    { key: 's2', at: '2026-12-14T10:00', type: 'status', title: 'Order packed', level: 'muted' },
    { key: 'p0', at: '2026-12-10T13:45', type: 'payment', title: 'Deposit received', level: 'success' }
  ];
  window.PAGE2 = [
    { key: 's0', at: '2026-12-08T11:00', type: 'status', title: 'Order confirmed' },
    { key: 'n0', at: '2026-12-01T09:00', type: 'note', title: 'Order created' }
  ];
  window.OPTS = {
    types: window.TYPES,
    filter: query.has('remote') ? 'remote' : 'local',
    today: '2026-12-15',
    hasMore: !query.has('empty'),
    loadMore: function () { return pending('loadMore', []); },
    onFilter: query.has('remote') ? function (types) { return pending('onFilter', [types]); } : null,
    autoLoad: query.has('auto'),
    hasDetails: function (ev) { return ev.type === 'payment'; },
    renderDetails: function (ev, el) {
      var p = document.createElement('p');
      p.className = 'detail';
      p.textContent = 'Ref ' + ev.key;
      el.appendChild(p);
    }
  };
  document.addEventListener('DOMContentLoaded', function () {
    var feed = document.getElementById('feed');
    feed.addEventListener('fdy-timeline-filter', function (e) { window.log.push(e.detail.types); });
    document.getElementById('spacer').hidden = !query.has('auto');
    FreedayTimeline.render(feed, query.has('empty') ? [] : window.PAGE1, window.OPTS);
    window.ready = true;
  });
</script>
</body>
</html>
```

`browser/fixtures/vanilla-timeline-markup.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday, activity timeline, markup another stack drew</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<script src="../../dist/freeday.js" defer></script>
</head>
<body>
<!-- #static: a local filter and no paging, so initAll takes it. Kit-owned elements are empty. -->
<div id="static" class="fdy-timeline-feed" data-fdy-timeline data-today="2026-12-15" data-heading-level="2">
  <div class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips>
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="payment" aria-pressed="true">Payment</button>
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="status" aria-pressed="true">Status</button>
  </div>
  <section class="fdy-timeline-feed__day" data-date="2026-12-14">
    <h2 class="fdy-timeline-feed__date"></h2>
    <ol class="fdy-timeline">
      <li class="fdy-timeline__item fdy-timeline__item--success" data-key="a" data-type="payment">
        <span class="fdy-timeline__marker"></span>
        <time class="fdy-timeline__time" datetime="2026-12-14T16:05"></time>
        <p class="fdy-timeline__title">Payment received</p>
        <details class="fdy-timeline__details"><summary class="fdy-timeline__summary"></summary><p>Ref a</p></details>
      </li>
      <li class="fdy-timeline__item" data-key="b" data-type="status">
        <span class="fdy-timeline__marker"></span>
        <time class="fdy-timeline__time" datetime="2026-12-14T10:00"></time>
        <p class="fdy-timeline__title">Order packed</p>
      </li>
    </ol>
  </section>
  <p class="fdy-timeline-feed__empty" hidden></p>
</div>

<!-- #paged: has more, so initAll leaves it for the app, which inits it with loadMore. -->
<div id="paged" class="fdy-timeline-feed" data-fdy-timeline data-today="2026-12-15" data-has-more>
  <section class="fdy-timeline-feed__day" data-date="2026-12-15">
    <h3 class="fdy-timeline-feed__date"></h3>
    <ol class="fdy-timeline">
      <li class="fdy-timeline__item" data-key="c" data-type="note">
        <span class="fdy-timeline__marker"></span>
        <time class="fdy-timeline__time" datetime="2026-12-15T09:00"></time>
        <p class="fdy-timeline__title">Note added</p>
      </li>
    </ol>
  </section>
  <div class="fdy-timeline-feed__more">
    <p class="fdy-timeline-feed__error" hidden></p>
    <button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button>
  </div>
</div>
<script>
  document.addEventListener('DOMContentLoaded', function () {
    var paged = document.getElementById('paged');
    FreedayTimeline.init(paged, {
      /* What a framework does: the promise settles once its state holds the next page, and it draws a moment later. */
      loadMore: function () {
        return new Promise(function (resolve) {
          resolve();
          setTimeout(function () {
            var day = document.createElement('section');
            day.className = 'fdy-timeline-feed__day';
            day.setAttribute('data-date', '2026-12-13');
            day.innerHTML = '<h3 class="fdy-timeline-feed__date"></h3><ol class="fdy-timeline"><li class="fdy-timeline__item" data-key="d" data-type="note">'
              + '<span class="fdy-timeline__marker"></span><time class="fdy-timeline__time" datetime="2026-12-13T08:00"></time>'
              + '<p class="fdy-timeline__title">Order created</p></li></ol>';
            paged.insertBefore(day, paged.querySelector('.fdy-timeline-feed__more'));
            paged.removeAttribute('data-has-more');
          }, 0);
        });
      },
      onFilter: null
    });
    window.ready = true;
  });
</script>
</body>
</html>
```

- [ ] **Step 4: Write the first part of the browser spec**

`browser/timeline.mjs`:

```js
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
const tick = (p) => p.evalJS('new Promise((r) => setTimeout(r, 80))');

test('render: day headings, times, summaries and the filter row come from the kit', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-timeline-feed__date')].map((h) => h.tagName + ':' + h.textContent)`),
      ['H3:Today', 'H3:Yesterday', 'H3:Thu, Dec 10, 2026']);
    assert.equal(await p.axName('#feed .fdy-timeline-feed__day[data-date="2026-12-14"]'), 'Yesterday', 'each day is a region named by its heading');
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
```

In `package.json` `scripts["test:browser"]`, replace `browser/calendar.mjs ` with `browser/calendar.mjs browser/timeline.mjs ` (one occurrence).

- [ ] **Step 5: Run the browser spec to see it fail**

Run: `node tokens/build.mjs && node --test browser/timeline.mjs`
Expected: FAIL in every test, `waited 4000ms and this never became true: window.ready === true` (the fixture's `FreedayTimeline` does not exist). If the output says the tests were skipped, Chrome is missing: set `CHROME_BIN` and run again; a skipped run proves nothing.

- [ ] **Step 6: Write the enhancer**

`src/freeday-timeline.js`:

```js
/* Freeday, activity timeline (optional, zero-dependency; spec docs/superpowers/specs/2026-12-15-activity-timeline-design.md).
 *
 * FreedayTimeline.render(el, events, opts) draws a feed, one .fdy-timeline per day, from the layout core
 * (window.FreedayTimelineLayout, generated from adapters/core/timeline-layout.js). init(el, { loadMore, onFilter })
 * adds the behaviour to markup any stack drew: it writes every kit string (day labels, times, summaries, the empty
 * text, the error and the load button), filters by event type, and owns the busy state while a promise the app
 * returned from loadMore() or onFilter() is pending. On markup another stack drew the kit keeps no events of its own:
 * that stack draws the answer, and the kit finishes (announcement, focus) once it has.
 *
 * Times are wall-clock strings, formatted from dates built in UTC with timeZone 'utc', so the browser's zone never
 * moves anything. The one exception is the default "today", which is the viewer's own date on purpose.
 *
 * Needs freeday-chip.js for a filter row and, for render, freeday-timeline-layout.js; all three are in freeday.js.
 * Exposes window.FreedayTimeline { render, init, initAll }.
 */
(function () {
  'use strict';

  /* User-facing strings. English by default; every one overridable on the feed with data-fdy-text-<key>
   * (kebab-case), so an app in another language never forks this file. */
  var TEXT = {
    timelineToday: 'Today',
    timelineYesterday: 'Yesterday',
    timelineFilter: 'Event types',
    timelineDetails: 'Details',
    timelineMore: 'Load more',
    timelineLoading: 'Loading…',
    timelineRetry: 'Try again',
    timelineMoreFailed: 'Could not load more activity.',
    timelineFilterFailed: 'Could not apply the filter.',
    timelineLoadedOne: '1 more event loaded.',
    timelineLoaded: '{n} more events loaded.',
    timelineAllLoaded: 'All activity loaded.',
    timelineShownOne: '1 event shown.',
    timelineShown: '{n} events shown.',
    timelineEmpty: 'No activity yet.',
    timelineNoMatch: 'Nothing matches the filter.'
  };
  function kebab(key) { return key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }); }
  /* Kebab-cased for the lookup, see the note in freeday-upload.js. */
  function textAttr(root, key) {
    var dashed = root.getAttribute('data-fdy-text-' + kebab(key));
    return dashed != null && dashed !== '' ? dashed : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key, vars) {
    var custom = textAttr(root, key);
    var s = custom != null && custom !== '' ? custom : TEXT[key];
    for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  var ROOT = '[data-fdy-timeline]';
  var LOCALE = document.documentElement.getAttribute('lang') || 'en';
  var DAY_MS = 86400000;
  var DATE_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
  var AT_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::[0-9]{2}(?:\.[0-9]{1,9})?)?$/;
  var fmtDay = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'utc' });
  var fmtTime = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: 'utc' });
  /* What the observer repaints on: the markup the kit reads, and every text override in both spellings. */
  var WATCHED = ['data-filter', 'data-today', 'data-has-more', 'data-auto-load', 'data-date', 'data-type', 'datetime',
    'aria-pressed', 'data-label'].concat(Object.keys(TEXT).reduce(function (all, key) {
    return all.concat(['data-fdy-text-' + kebab(key), 'data-fdy-text-' + key.toLowerCase()]);
  }, []));

  var state = new WeakMap();
  var store = new WeakMap();
  var seq = 0;

  function need(name) {
    var api = window[name];
    if (!api) throw new TypeError('FreedayTimeline needs ' + name + ': load freeday.js, or freeday-timeline-layout.js and freeday-chip.js.');
    return api;
  }
  function q(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
  /* The viewer's own date: the only place the browser's zone is read, deliberately. */
  function localToday() { var d = new Date(); return pad(d.getFullYear(), 4) + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
  function isDate(iso) {
    var m = typeof iso === 'string' ? DATE_RE.exec(iso) : null;
    if (m === null) return false;
    var c = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return c.getUTCFullYear() === +m[1] && c.getUTCMonth() === +m[2] - 1 && c.getUTCDate() === +m[3];
  }
  function dayNum(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS; }
  function setText(node, s) { if (node.textContent !== s) node.textContent = s; }
  function setAttr(node, name, value) { if (node.getAttribute(name) !== value) node.setAttribute(name, value); }
  function dropAttr(node, name) { if (node.hasAttribute(name)) node.removeAttribute(name); }
  function setHidden(node, value) { if (node.hidden !== value) node.hidden = value; }
  /* A boolean attribute: present and not "false". */
  function flag(root, name) { var v = root.getAttribute(name); return v !== null && v !== 'false'; }
  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }

  /* ---------- reading markup ---------- */

  function modeOf(root) {
    var v = root.getAttribute('data-filter');
    if (v === null || v === 'local') return 'local';
    if (v === 'remote') return 'remote';
    throw new RangeError('FreedayTimeline: data-filter ' + JSON.stringify(v) + ' is not local or remote.');
  }
  function todayOf(root) {
    var v = root.getAttribute('data-today');
    if (v === null) return dayNum(localToday());
    if (!isDate(v)) throw new TypeError('FreedayTimeline: data-today ' + JSON.stringify(v) + ' is not a valid YYYY-MM-DD date.');
    return dayNum(v);
  }
  /* An item's datetime as a UTC date for the formatter. */
  function wallOf(item, value) {
    var m = typeof value === 'string' ? AT_RE.exec(value) : null;
    if (m === null || !isDate(value.slice(0, 10)) || +m[4] > 23 || +m[5] > 59) {
      throw new TypeError('FreedayTimeline: item "' + item.getAttribute('data-key') + '" has datetime ' + JSON.stringify(value) + '; use YYYY-MM-DDTHH:mm without a zone.');
    }
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  }
  function chipsOf(root) {
    var group = root.querySelector('.fdy-timeline-feed__filters');
    return group === null ? [] : q(group, '.fdy-chip--filter');
  }
  function valueOf(chip) { return chip.getAttribute('data-value'); }
  function pressedOf(root) {
    return chipsOf(root).filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; }).map(valueOf);
  }
  function keysOf(root) { return q(root, '.fdy-timeline__item').map(function (i) { return i.getAttribute('data-key'); }); }
  function labelOf(root, iso, today) {
    var n = dayNum(iso);
    if (n === today) return textOf(root, 'timelineToday', {});
    if (n === today - 1) return textOf(root, 'timelineYesterday', {});
    return fmtDay.format(new Date(n * DAY_MS));
  }

  /* Everything markup or callbacks can get wrong, checked before anything is written, so paint never stops halfway. */
  function check(root, calls) {
    var mode = modeOf(root);
    if (mode === 'remote' && calls.onFilter === null) throw new TypeError('FreedayTimeline: data-filter="remote" needs onFilter; pass it to init or render.');
    if (flag(root, 'data-has-more') && calls.loadMore === null) throw new TypeError('FreedayTimeline: data-has-more needs loadMore; pass it to init or render.');
    todayOf(root);
    var chips = chipsOf(root);
    if (chips.length > 0) need('FreedayChip');
    var values = chips.map(function (c) {
      if (!c.getAttribute('data-value')) throw new TypeError('FreedayTimeline: every filter chip needs a data-value, the event type it shows.');
      return valueOf(c);
    });
    q(root, '.fdy-timeline-feed__day').forEach(function (day) {
      var d = day.getAttribute('data-date');
      if (!isDate(d)) throw new TypeError('FreedayTimeline: a day has data-date ' + JSON.stringify(d) + '; use YYYY-MM-DD.');
    });
    q(root, '.fdy-timeline__item').forEach(function (item) {
      var type = item.getAttribute('data-type');
      if (values.length > 0 && values.indexOf(type) === -1) {
        throw new TypeError('FreedayTimeline: item "' + item.getAttribute('data-key') + '" has type ' + JSON.stringify(type) + ', which no filter chip shows.');
      }
      var time = item.querySelector('.fdy-timeline__time');
      if (time !== null) wallOf(item, time.getAttribute('datetime'));
    });
  }

  /* ---------- paint: every kit string and state, from the markup and the feed's state ---------- */

  /* Changes nothing when nothing changed, so the observer that calls it settles. Returns how many items show. */
  function paint(root) {
    var s = state.get(root);
    check(root, s);
    var remote = modeOf(root) === 'remote';
    var today = todayOf(root);
    var chips = chipsOf(root);
    var on = pressedOf(root);
    var group = root.querySelector('.fdy-timeline-feed__filters');
    if (group !== null && !group.hasAttribute('data-label')) setAttr(group, 'aria-label', textOf(root, 'timelineFilter', {}));
    var shown = 0;
    q(root, '.fdy-timeline-feed__day').forEach(function (day) {
      var date = day.getAttribute('data-date');
      var heading = day.querySelector('.fdy-timeline-feed__date');
      if (heading !== null) {
        if (!heading.id) heading.id = s.prefix + '-' + date;
        setAttr(day, 'aria-labelledby', heading.id);
        setText(heading, labelOf(root, date, today));
      }
      var visible = 0;
      q(day, '.fdy-timeline__item').forEach(function (item) {
        var time = item.querySelector('.fdy-timeline__time');
        if (time !== null) setText(time, fmtTime.format(wallOf(item, time.getAttribute('datetime'))));
        var summary = item.querySelector('.fdy-timeline__summary');
        if (summary !== null) setText(summary, textOf(root, 'timelineDetails', {}));
        var show = remote || chips.length === 0 || on.indexOf(item.getAttribute('data-type')) !== -1;
        setHidden(item, !show);
        if (show) visible += 1;
      });
      setHidden(day, visible === 0);
      shown += visible;
    });
    var empty = root.querySelector('.fdy-timeline-feed__empty');
    if (empty !== null) {
      setText(empty, textOf(root, on.length < chips.length ? 'timelineNoMatch' : 'timelineEmpty', {}));
      setHidden(empty, shown > 0);
    }
    var busy = s.loading || s.filtering;
    var button = root.querySelector('.fdy-timeline-feed__load');
    if (button !== null) {
      setText(button, textOf(root, s.loading ? 'timelineLoading' : s.error === 'more' ? 'timelineRetry' : 'timelineMore', {}));
      setHidden(button, !flag(root, 'data-has-more'));
      if (busy) setAttr(button, 'aria-disabled', 'true'); else dropAttr(button, 'aria-disabled');
    }
    var error = root.querySelector('.fdy-timeline-feed__error');
    if (error !== null) {
      setText(error, s.error === null ? '' : textOf(root, s.error === 'more' ? 'timelineMoreFailed' : 'timelineFilterFailed', {}));
      setHidden(error, s.error === null);
    }
    var more = root.querySelector('.fdy-timeline-feed__more');
    if (more !== null) setHidden(more, (button === null || button.hidden) && (error === null || error.hidden));
    if (busy) setAttr(root, 'aria-busy', 'true'); else dropAttr(root, 'aria-busy');
    return shown;
  }

  /* The feed's polite live region: in the open modal <dialog> that holds the feed (everything outside it is inert),
     else in <body>; created on first use, shared per page, like the calendar's. */
  function announce(root, message) {
    var host = root.closest('dialog[open]') || document.body;
    var live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="timeline"]');
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('data-fdy-live', 'timeline');
      host.appendChild(live);
    }
    /* The same text twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + '\u00a0' : message;
  }

  /* ---------- the app's promises ---------- */

  /* The app's callback as a promise: a synchronous throw, or a value that is no promise, rejects like a failure. */
  function call(fn, args, name) {
    return new Promise(function (resolve) {
      var result = fn.apply(null, args);
      if (result === null || typeof result !== 'object' || typeof result.then !== 'function') {
        throw new TypeError('FreedayTimeline: ' + name + ' must return a Promise, got ' + typeof result + '.');
      }
      resolve(result);
    });
  }
  function readPage(page, name) {
    if (page === null || typeof page !== 'object' || !Array.isArray(page.events) || typeof page.hasMore !== 'boolean') {
      throw new TypeError('FreedayTimeline: on a feed render drew, ' + name + ' must resolve to { events, hasMore }, got ' + JSON.stringify(page) + '.');
    }
    return page;
  }
  /* render's options for this feed with patch on top, for its next render. */
  function optsWith(drawn, patch) {
    var next = {};
    var k;
    for (k in drawn.opts) if (Object.prototype.hasOwnProperty.call(drawn.opts, k)) next[k] = drawn.opts[k];
    for (k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) next[k] = patch[k];
    return next;
  }
  /* Runs then() once the feed shows the answer: at once on a feed render drew (render just drew it), two frames later
     on markup another stack draws, which updates its DOM after the promise settles. */
  function settle(root, s, drawnNow, then) {
    if (drawnNow) { then(); return; }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { if (state.get(root) === s) then(); });
    });
  }

  /* Load more (spec §3.1). Returns the promise, which rejects with the app's error; null when the press is ignored. */
  function loadMore(root, byButton) {
    var s = state.get(root);
    if (s.loading || s.filtering || s.loadMore === null) return null;
    var gen = s.gen;
    var current = function () { return state.get(root) === s && s.gen === gen; };
    var before = keysOf(root);
    s.loading = true;
    s.error = null;
    paint(root);
    return call(s.loadMore, [], 'loadMore').then(function (page) {
      if (!current()) return;
      var drawn = store.get(root);
      if (drawn !== undefined) {
        var next = readPage(page, 'loadMore');
        s.loading = false;
        render(root, drawn.events.concat(next.events), optsWith(drawn, { hasMore: next.hasMore }));
      } else {
        s.loading = false;
        paint(root);
      }
      settle(root, s, drawn !== undefined, function () { afterMore(root, s, before, byButton); });
    }).then(null, function (err) {
      if (current()) {
        s.loading = false;
        s.error = 'more';
        if (!byButton) s.autoFailed = true;
        paint(root);
        watch(root);
        announce(root, textOf(root, 'timelineMoreFailed', {}));
      }
      throw err;
    });
  }

  /* Says what came, and after a press moves focus to the first new event the filter shows, else the button, else the
     last event, so focus never drops to the page when the button leaves. An automatic load never moves focus. */
  function afterMore(root, s, before, byButton) {
    var items = q(root, '.fdy-timeline__item').filter(function (i) { return !i.hidden; });
    var fresh = items.filter(function (i) { return before.indexOf(i.getAttribute('data-key')) === -1; });
    var hasMore = flag(root, 'data-has-more');
    var sentences = [];
    if (fresh.length > 0 || hasMore) sentences.push(textOf(root, fresh.length === 1 ? 'timelineLoadedOne' : 'timelineLoaded', { n: String(fresh.length) }));
    if (!hasMore) sentences.push(textOf(root, 'timelineAllLoaded', {}));
    announce(root, sentences.join(' '));
    if (!byButton) {
      s.watched = null;
      watch(root);
      return;
    }
    var active = document.activeElement;
    if (active !== null && active !== document.body && !root.contains(active)) return; // the reader moved on
    var button = root.querySelector('.fdy-timeline-feed__load');
    var target = fresh.length > 0 ? fresh[0]
      : button !== null && !button.hidden ? button
        : items.length > 0 ? items[items.length - 1] : null;
    if (target === null) return;
    if (target !== button) target.setAttribute('tabindex', '-1');
    target.focus();
  }

  /* A chip changed (spec §3.2). Local: hide and say. Remote: ask the app, latest change wins. */
  function changeFilter(root, types) {
    var s = state.get(root);
    if (modeOf(root) === 'local') {
      s.applied = types.slice();
      var kept = store.get(root);
      if (kept !== undefined) store.set(root, { events: kept.events, opts: optsWith(kept, { selected: types.slice() }) });
      afterFilter(root, types);
      return null;
    }
    s.gen += 1;
    var gen = s.gen;
    var current = function () { return state.get(root) === s && s.gen === gen; };
    s.filtering = true;
    s.loading = false;
    s.error = null;
    paint(root);
    return call(s.onFilter, [types.slice()], 'onFilter').then(function (page) {
      if (!current()) return;
      var drawn = store.get(root);
      if (drawn !== undefined) {
        var next = readPage(page, 'onFilter');
        s.filtering = false;
        s.applied = types.slice();
        render(root, next.events, optsWith(drawn, { selected: types.slice(), hasMore: next.hasMore }));
      } else {
        s.filtering = false;
        s.applied = types.slice();
        paint(root);
      }
      settle(root, s, drawn !== undefined, function () { afterFilter(root, types); });
    }).then(null, function (err) {
      if (current()) {
        s.filtering = false;
        s.error = 'filter';
        chipsOf(root).forEach(function (c) { setAttr(c, 'aria-pressed', s.applied.indexOf(valueOf(c)) === -1 ? 'false' : 'true'); });
        paint(root);
        announce(root, textOf(root, 'timelineFilterFailed', {}));
      }
      throw err;
    });
  }
  function afterFilter(root, types) {
    var n = paint(root);
    announce(root, textOf(root, n === 1 ? 'timelineShownOne' : 'timelineShown', { n: String(n) }));
    root.dispatchEvent(new CustomEvent('fdy-timeline-filter', { bubbles: true, detail: { types: types.slice() } }));
  }

  /* autoLoad: loads when the "Load more" area comes into view. Re-armed after an automatic load, so a page that leaves
     the area in view goes on; dropped after one failed automatic load, so a failing server is not hammered. */
  function watch(root) {
    var s = state.get(root);
    var more = root.querySelector('.fdy-timeline-feed__more');
    var want = flag(root, 'data-auto-load') && !s.autoFailed && more !== null && typeof IntersectionObserver === 'function';
    if (want && s.watched === more) return;
    if (s.io !== null) s.io.disconnect();
    s.io = null;
    s.watched = null;
    if (!want) return;
    s.watched = more;
    s.io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; }) && flag(root, 'data-has-more')) loadMore(root, false);
    });
    s.io.observe(more);
  }

  /* ---------- render: markup from the layout core ---------- */

  function fnOrNull(value, name) {
    if (value == null) return null;
    if (typeof value !== 'function') throw new TypeError('FreedayTimeline: ' + name + ' must be a function or null, got ' + typeof value + '.');
    return value;
  }
  function boolOf(value, name) {
    if (value == null) return false;
    if (typeof value !== 'boolean') throw new TypeError('FreedayTimeline.render: ' + name + ' must be a boolean, got ' + typeof value + '.');
    return value;
  }
  function readOptions(opts) {
    if (opts === null || typeof opts !== 'object') throw new TypeError('FreedayTimeline.render: opts must be an object.');
    var types = opts.types == null ? null : opts.types;
    if (types !== null && !Array.isArray(types)) throw new TypeError('FreedayTimeline.render: types must be an array of { value, label }.');
    var values = types === null ? [] : types.map(function (t, i) {
      if (t === null || typeof t !== 'object' || typeof t.value !== 'string' || t.value === '' || typeof t.label !== 'string') {
        throw new TypeError('FreedayTimeline.render: types[' + i + '] must be { value, label } with a non-empty value.');
      }
      return t.value;
    });
    values.forEach(function (v, i) {
      if (values.indexOf(v) !== i) throw new TypeError('FreedayTimeline.render: type ' + JSON.stringify(v) + ' appears twice in types.');
    });
    var filter = opts.filter == null ? 'local' : opts.filter;
    if (filter !== 'local' && filter !== 'remote') throw new RangeError('FreedayTimeline.render: filter ' + JSON.stringify(filter) + ' is not local or remote.');
    var selected = opts.selected == null ? values.slice() : opts.selected;
    if (!Array.isArray(selected) || selected.some(function (v) { return values.indexOf(v) === -1; })) {
      throw new TypeError('FreedayTimeline.render: selected must list values from types, got ' + JSON.stringify(selected) + '.');
    }
    var level = opts.headingLevel == null ? 3 : opts.headingLevel;
    if (level !== 2 && level !== 3 && level !== 4 && level !== 5 && level !== 6) {
      throw new RangeError('FreedayTimeline.render: headingLevel ' + JSON.stringify(level) + ' is not 2 to 6.');
    }
    var today = opts.today == null ? null : opts.today;
    if (today !== null && !isDate(today)) throw new TypeError('FreedayTimeline.render: today ' + JSON.stringify(today) + ' is not a valid YYYY-MM-DD date.');
    var o = {
      types: types, values: values, filter: filter, selected: selected, headingLevel: level, today: today,
      hasMore: boolOf(opts.hasMore, 'hasMore'), autoLoad: boolOf(opts.autoLoad, 'autoLoad'),
      loadMore: fnOrNull(opts.loadMore, 'loadMore'), onFilter: fnOrNull(opts.onFilter, 'onFilter'),
      renderItem: fnOrNull(opts.renderItem, 'renderItem'), renderDetails: fnOrNull(opts.renderDetails, 'renderDetails'),
      hasDetails: fnOrNull(opts.hasDetails, 'hasDetails')
    };
    if (o.filter === 'remote' && o.onFilter === null) throw new TypeError('FreedayTimeline.render: filter remote needs onFilter.');
    if (o.hasMore && o.loadMore === null) throw new TypeError('FreedayTimeline.render: hasMore needs loadMore.');
    if (o.hasDetails !== null && o.renderDetails === null) throw new TypeError('FreedayTimeline.render: hasDetails needs renderDetails.');
    return o;
  }

  function chipRow(o) {
    var row = el('div', 'fdy-chips fdy-timeline-feed__filters', { 'data-fdy-chips': '' });
    o.types.forEach(function (t) {
      var chip = el('button', 'fdy-chip fdy-chip--filter', {
        type: 'button', 'data-value': t.value, 'aria-pressed': o.selected.indexOf(t.value) === -1 ? 'false' : 'true'
      });
      chip.textContent = t.label;
      row.appendChild(chip);
    });
    return row;
  }
  function detailsFor(ev, o) {
    if (o.hasDetails === null) return true;
    var want = o.hasDetails(ev);
    if (typeof want !== 'boolean') throw new TypeError('FreedayTimeline.render: hasDetails must return a boolean, got ' + typeof want + ' for event "' + ev.key + '".');
    return want;
  }
  function itemNode(ev, o, open) {
    var level = ev.level == null ? null : ev.level;
    var li = el('li', 'fdy-timeline__item' + (level === null ? '' : ' fdy-timeline__item--' + level), { 'data-key': ev.key, 'data-type': ev.type });
    li.appendChild(el('span', 'fdy-timeline__marker', {}));
    li.appendChild(el('time', 'fdy-timeline__time', { datetime: ev.at }));
    if (o.renderItem !== null) {
      o.renderItem(ev, li);
    } else {
      var title = el('p', 'fdy-timeline__title', {});
      title.textContent = ev.title;
      li.appendChild(title);
      if (ev.text != null && ev.text !== '') {
        var body = el('p', 'fdy-timeline__text', {});
        body.textContent = ev.text;
        li.appendChild(body);
      }
    }
    if (o.renderDetails !== null && detailsFor(ev, o)) {
      var details = el('details', 'fdy-timeline__details', {});
      if (open.indexOf(ev.key) !== -1) details.open = true;
      details.appendChild(el('summary', 'fdy-timeline__summary', {}));
      o.renderDetails(ev, details);
      li.appendChild(details);
    }
    return li;
  }
  function dayNode(day, o, open) {
    var section = el('section', 'fdy-timeline-feed__day', { 'data-date': day.date });
    section.appendChild(el('h' + o.headingLevel, 'fdy-timeline-feed__date', {}));
    var list = el('ol', 'fdy-timeline', {});
    day.events.forEach(function (ev) { list.appendChild(itemNode(ev, o, open)); });
    section.appendChild(list);
    return section;
  }
  function moreNode() {
    var more = el('div', 'fdy-timeline-feed__more', {});
    more.appendChild(el('p', 'fdy-timeline-feed__error', { hidden: '' }));
    more.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-timeline-feed__load', { type: 'button', hidden: '' }));
    return more;
  }

  /* Where focus sits in the feed, as a selector render can find again in what it draws. */
  function focusMark(root) {
    var active = document.activeElement;
    if (active === null || !root.contains(active)) return null;
    var chip = active.closest('.fdy-chip--filter');
    if (chip !== null) return '.fdy-chip--filter[data-value="' + CSS.escape(valueOf(chip)) + '"]';
    if (active.closest('.fdy-timeline-feed__load') !== null) return '.fdy-timeline-feed__load';
    var item = active.closest('.fdy-timeline__item');
    if (item === null) return null;
    var at = '.fdy-timeline__item[data-key="' + CSS.escape(item.getAttribute('data-key')) + '"]';
    return active.matches('.fdy-timeline__summary') ? at + ' .fdy-timeline__summary' : at;
  }
  function restoreFocus(root, mark) {
    if (mark === null || root.contains(document.activeElement)) return;
    var target = root.querySelector(mark);
    if (target === null || target.closest('[hidden]') !== null) return;
    if (target.matches('.fdy-timeline__item')) target.setAttribute('tabindex', '-1');
    target.focus();
  }

  /* Draws the whole feed, after checking everything: a broken contract throws before the page changes. */
  function render(root, events, opts) {
    var layout = need('FreedayTimelineLayout');
    var o = readOptions(opts);
    var days = layout.groupByDay(events);
    if (o.types !== null) {
      need('FreedayChip');
      events.forEach(function (ev) {
        if (o.values.indexOf(ev.type) === -1) throw new TypeError('FreedayTimeline.render: event "' + ev.key + '" has type ' + JSON.stringify(ev.type) + ', which no filter chip shows; add it to types.');
      });
    }
    var mark = focusMark(root);
    var open = q(root, '.fdy-timeline__details[open]').map(function (d) { return d.closest('.fdy-timeline__item').getAttribute('data-key'); });
    var nodes = [];
    if (o.types !== null) nodes.push(chipRow(o));
    days.forEach(function (day) { nodes.push(dayNode(day, o, open)); });
    nodes.push(el('p', 'fdy-timeline-feed__empty', { hidden: '' }));
    nodes.push(moreNode());
    root.classList.add('fdy-timeline-feed');
    root.setAttribute('data-fdy-timeline', '');
    root.setAttribute('data-filter', o.filter);
    root.setAttribute('data-heading-level', String(o.headingLevel));
    if (o.today === null) dropAttr(root, 'data-today'); else root.setAttribute('data-today', o.today);
    if (o.hasMore) root.setAttribute('data-has-more', 'true'); else dropAttr(root, 'data-has-more');
    if (o.autoLoad) root.setAttribute('data-auto-load', 'true'); else dropAttr(root, 'data-auto-load');
    root.textContent = '';
    nodes.forEach(function (n) { root.appendChild(n); });
    store.set(root, { events: events.slice(), opts: opts });
    if (o.types !== null) window.FreedayChip.initAll(root);
    var handle = init(root, { loadMore: o.loadMore, onFilter: o.onFilter });
    restoreFocus(root, mark);
    return handle;
  }

  /* ---------- init ---------- */

  function readCallbacks(cb) {
    if (cb === null || typeof cb !== 'object') throw new TypeError('FreedayTimeline.init: pass { loadMore, onFilter }, each a function or null.');
    return { loadMore: fnOrNull(cb.loadMore, 'loadMore'), onFilter: fnOrNull(cb.onFilter, 'onFilter') };
  }
  /* init on a feed that already has it: new callbacks, the same handle. */
  function update(root, calls) {
    var s = state.get(root);
    check(root, calls);
    s.loadMore = calls.loadMore;
    s.onFilter = calls.onFilter;
    s.applied = pressedOf(root);
    paint(root);
    watch(root);
    return s.handle;
  }

  function init(root, cb) {
    var calls = readCallbacks(cb);
    if (root.dataset.fdyTimelineReady === '1') return update(root, calls);
    if (root.closest('[data-fdy-ignore]')) return null;
    check(root, calls);
    root.dataset.fdyTimelineReady = '1';
    var s = {
      prefix: 'fdy-timeline-' + (seq += 1), loadMore: calls.loadMore, onFilter: calls.onFilter,
      /* gen: bumped by a remote filter, so an answer to anything older is dropped. */
      gen: 0, loading: false, filtering: false, error: null, applied: pressedOf(root),
      autoFailed: false, io: null, watched: null, mo: null, onChip: null, onClick: null, handle: null
    };
    s.onChip = function (e) {
      if (!e.target.matches('.fdy-timeline-feed__filters') || e.target.closest(ROOT) !== root) return;
      changeFilter(root, e.detail.selected);
    };
    s.onClick = function (e) {
      var button = e.target.closest('.fdy-timeline-feed__load');
      if (button === null || button.closest(ROOT) !== root) return;
      loadMore(root, true);
    };
    s.mo = new MutationObserver(function () { paint(root); watch(root); });
    s.handle = { destroy: function () { destroy(root); } };
    state.set(root, s);
    root.addEventListener('fdy-chip-change', s.onChip);
    root.addEventListener('click', s.onClick);
    if (window.FreedayChip) window.FreedayChip.initAll(root);
    paint(root);
    s.mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: WATCHED });
    watch(root);
    return s.handle;
  }

  function destroy(root) {
    var s = state.get(root);
    if (s === undefined) return;
    s.mo.disconnect();
    if (s.io !== null) s.io.disconnect();
    root.removeEventListener('fdy-chip-change', s.onChip);
    root.removeEventListener('click', s.onClick);
    state.delete(root);
    store.delete(root);
    delete root.dataset.fdyTimelineReady;
  }

  function initAll(ctx) {
    var scope = ctx && ctx.querySelectorAll ? ctx : document;
    var roots = q(scope, ROOT);
    if (scope.matches && scope.matches(ROOT)) roots.unshift(scope);
    roots.forEach(function (root) {
      /* A feed that pages or filters on the server waits for its callbacks: the app calls init or render itself. */
      if (root.dataset.fdyTimelineReady === '1' || flag(root, 'data-has-more') || root.getAttribute('data-filter') === 'remote') return;
      init(root, { loadMore: null, onFilter: null });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayTimeline = {
    render: render,
    init: init,
    initAll: initAll
  };
})();
```

Notes for the implementer:
- The promise returned by `loadMore`/`changeFilter` is ignored by the click and chip handlers on purpose: a rejection then surfaces as `unhandledrejection` in the app's console and error reporting. That is the spec's "the error is thrown again".
- `init` keeps the `data-fdy-ignore` check between `function init` and the stamp with no other `function ` keyword in between: `test/docs.test.mjs` reads exactly that span.

- [ ] **Step 7: Add the CSS**

In `src/components/timeline.css`:

BEFORE (line 10):
```css
.fdy-timeline__time{font-size:var(--text-xs);color:var(--color-text-muted);font-variant-numeric:tabular-nums;}
```

AFTER:
```css
.fdy-timeline__time{display:block;font-size:var(--text-xs);color:var(--color-text-muted);font-variant-numeric:tabular-nums;}
```

Append at the end of the file:

```css
.fdy-timeline__details{margin-top:var(--space-2);font-size:var(--text-sm);color:var(--color-text);}
.fdy-timeline__summary{width:fit-content;cursor:pointer;color:var(--color-text-muted);}
.fdy-timeline__summary:hover{color:var(--color-text);}

/* Activity timeline (freeday-timeline.js): one .fdy-timeline per day, newest first, with a filter row and "Load more". */
.fdy-timeline-feed{display:flex;flex-direction:column;gap:var(--space-5);}
.fdy-timeline-feed__day{display:flex;flex-direction:column;gap:var(--space-3);}
.fdy-timeline-feed__date{margin:0;font-family:var(--font-body);font-size:var(--text-sm);font-weight:var(--weight-semibold);color:var(--color-text-muted);}
.fdy-timeline-feed__empty{margin:0;font-size:var(--text-sm);color:var(--color-text-muted);}
.fdy-timeline-feed__more{display:flex;flex-direction:column;align-items:flex-start;gap:var(--space-2);}
.fdy-timeline-feed__error{margin:0;font-size:var(--text-sm);color:var(--color-danger-strong);}
```

`ponytail:` a local filter that hides a day's last item leaves the connector line running under the item above it (`:last-child` cannot see `hidden`). Cosmetic; fix with `:has()` when an app reports it.

- [ ] **Step 8: Build and run every guard**

Run: `node tokens/build.mjs && node --test && node --test browser/timeline.mjs`
Expected: PASS everywhere, 7 browser tests in `browser/timeline.mjs`. In particular `test/docs.test.mjs` passes the prose scan, the TEXT snapshot, the unhydrated table, `initAll` and `data-fdy-ignore` guards; `test/css.test.mjs` and `test/contrast.test.mjs` pass over the new rules.

- [ ] **Step 9: Commit**

```bash
git add src/freeday-timeline.js src/components/timeline.css src/freeday-unhydrated.js test/docs.test.mjs \
  browser/fixtures/vanilla-timeline.html browser/fixtures/vanilla-timeline-markup.html browser/timeline.mjs package.json \
  dist/freeday-timeline.js dist/freeday-unhydrated.js dist/freeday.js dist/freeday.css dist/freeday.bundle.css
git commit -m "feat(timeline): freeday-timeline.js draws and adopts activity feeds

render draws a feed grouped by day from groupByDay; init adopts markup
another stack drew. The kit writes the day labels, times, summaries and the
empty text, filters by event type, and refuses a broken contract before the
page changes.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(Humanize the message first. Check `git status` before adding: `dist/` files that did not change are simply skipped by git.)

---

### Task 3: Load more guards (busy, focus, announcement, failure, double press, the init path)

**Files:**
- Modify: `browser/timeline.mjs` (append tests)

**Interfaces:**
- Consumes: the fixtures and helpers from Task 2 (`open`, `json`, `text`, `attr`, `hidden`, `said`, `shown`, `chip`, `LOAD`, `tick`), `window.deferred[i].resolve/reject`, `window.calls`, `window.errors`; `FreedayTimeline` from Task 2.

- [ ] **Step 1: Append the load-more tests**

Append to `browser/timeline.mjs`:

```js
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
```

- [ ] **Step 2: Run them to see them pass**

Run: `node --test browser/timeline.mjs`
Expected: PASS, 15 tests.

- [ ] **Step 3: Prove each new guard red with its mutation**

For each row: edit `src/freeday-timeline.js` as shown, run `node tokens/build.mjs && node --test --test-name-pattern="<pattern>" browser/timeline.mjs`, confirm the named test FAILS, then restore with `git checkout src/freeday-timeline.js && node tokens/build.mjs`.

| Mutation in `src/freeday-timeline.js` | Pattern | Must fail because |
|---|---|---|
| In `afterMore`, delete the line `target.focus();` | `load more by mouse` | focus never reaches `s0` |
| In `loadMore`, change `if (s.loading \|\| s.filtering \|\| s.loadMore === null) return null;` to `if (s.loadMore === null) return null;` | `double press` | three requests |
| In `loadMore`'s failure handler, delete `throw err;` | `failed load` | `window.errors` stays empty |
| In `changeFilter`'s local branch, delete the `if (kept !== undefined) store.set(…);` line | `filter, then load` | the note chip is pressed again after the render |
| In `settle`, replace the body with `then();` | `markup another stack draws` | focus is looked for before `d` is drawn |
| In `afterMore`, change `if (!hasMore) sentences.push(…);` to nothing (delete the line) | `by keyboard` | the sentence lacks `All activity loaded.` |

Run after the last restore: `git status --short src dist` → empty.

- [ ] **Step 4: Commit**

```bash
git add browser/timeline.mjs
git commit -m "test(timeline): load more by mouse, keyboard and the init path

Busy state, focus on the first new event, the announcement, a double press,
a failure that is thrown again, and a retry. Each guard was seen failing
under a named mutation first.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Remote filter and autoLoad guards

**Files:**
- Modify: `browser/timeline.mjs` (append tests)

**Interfaces:**
- Consumes: the fixture's `?remote` and `?auto` modes (Task 2), the helpers from Task 2, `p.cmd('Input.dispatchMouseEvent', …)` from the harness.

- [ ] **Step 1: Append the remote and autoLoad tests**

Append to `browser/timeline.mjs`:

```js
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
    await tick(p);
    assert.equal(await json(p, 'window.calls.length'), 2, 'after a failure only the button loads');
    await p.clickCenter(LOAD);
    assert.equal(await json(p, 'window.calls.length'), 3);
  });
});
```

- [ ] **Step 2: Run them to see them pass**

Run: `node --test browser/timeline.mjs`
Expected: PASS, 19 tests.

- [ ] **Step 3: Prove each new guard red with its mutation**

Same procedure as Task 3 Step 3 (edit, `node tokens/build.mjs && node --test --test-name-pattern="<pattern>" browser/timeline.mjs`, see it FAIL, `git checkout src/freeday-timeline.js && node tokens/build.mjs`).

| Mutation in `src/freeday-timeline.js` | Pattern | Must fail because |
|---|---|---|
| In `changeFilter`'s success handler, delete `if (!current()) return;` | `latest change wins` | the older answer redraws all five events |
| In `changeFilter`'s failure handler, delete the `chipsOf(root).forEach(…)` line | `failed remote filter` | the note chip stays unpressed |
| In `loadMore`, change the guard to `if (s.loading \|\| s.loadMore === null) return null;` | `no load starts` | a `loadMore` call follows `onFilter` |
| In `loadMore`'s failure handler, delete `if (!byButton) s.autoFailed = true;` | `autoLoad` | the wheel after the failure loads again |
| In `afterMore`, replace `if (byButton ? !lost && !root.contains(active) : !(hadFocus && lost)) return;` with `if (!lost && !root.contains(active)) return;` | `autoLoad` | focus moves to `s0` |
| In `render`, delete `restoreFocus(root, mark);` | `latest change wins` | focus is lost with the redrawn chip |

Run after the last restore: `git status --short src dist` → empty.

- [ ] **Step 4: Commit**

```bash
git add browser/timeline.mjs
git commit -m "test(timeline): remote filter and autoLoad

The latest filter wins, a failed one puts the chips back and is thrown
again, no load starts while it is pending, and autoLoad follows a real wheel
scroll, never moves focus and stops after one failure.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Docs, the live demo, and the full gate

**Files:**
- Modify: `COMPONENTS.md` (new section after `## Timeline — `.fdy-timeline``, before the closing `---`)
- Modify: `docs/index.html` (second demo in `#sec-timeline`, two script tags, the demo script, `SEC2`, `setLang`)
- Modify: `USAGE.md:390` (archetype 4)
- Modify: `NEXT-UP.md:94` (feature 4)
- Modify: `CLAUDE.md:125` (enhancer count 37 → 39)

**Interfaces:**
- Consumes: everything from Tasks 1 and 2 (`FreedayTimeline.render`, `@cahyo-dimas/freeday/timeline-layout`).

- [ ] **Step 1: Write the COMPONENTS.md section**

Insert after the `## Timeline — `.fdy-timeline`` section's paragraph (the one ending `Status is carried by the accompanying text, not the marker colour alone.`) and before the blank line and `---` that close the file:

````markdown

## Activity timeline: `.fdy-timeline-feed`
A record's history or an activity feed built from `.fdy-timeline`: one list per day, newest day and newest event
first, with an event-type filter and "Load more". Needs `freeday-timeline.js`, `freeday-timeline-layout.js` (for
`render`) and `freeday-chip.js` (for the filter row); all three are in `freeday.js`. The layout core is also
importable as `@cahyo-dimas/freeday/timeline-layout` (`groupByDay`).

```html
<div class="fdy-timeline-feed" data-fdy-timeline data-filter="local" data-today="2026-12-15">
  <div class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips>
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="payment" aria-pressed="true">Payment</button>
  </div>
  <section class="fdy-timeline-feed__day" data-date="2026-12-15">
    <h3 class="fdy-timeline-feed__date"></h3>
    <ol class="fdy-timeline">
      <li class="fdy-timeline__item fdy-timeline__item--success" data-key="ev-9" data-type="payment">
        <span class="fdy-timeline__marker"></span>
        <time class="fdy-timeline__time" datetime="2026-12-15T09:12"></time>
        <p class="fdy-timeline__title">Payment received</p>
        <details class="fdy-timeline__details">
          <summary class="fdy-timeline__summary"></summary>
          <!-- app content -->
        </details>
      </li>
    </ol>
  </section>
  <p class="fdy-timeline-feed__empty" hidden></p>
  <div class="fdy-timeline-feed__more">
    <p class="fdy-timeline-feed__error" hidden></p>
    <button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button>
  </div>
</div>
```

- **Render these empty:** the day heading, each `<time>`, each `<summary>`, `__empty`, `__error` and the load
  button. The kit fills them, and fills them again after a framework re-render.
- **Day heading:** `Today`, `Yesterday`, or the date from `Intl` in the page's `lang`. Its level is the app's
  (`data-heading-level` / `headingLevel`, 2 to 6, default 3), and each day is a region named by it.
- **Root attributes:** `data-filter` `local` (default) or `remote`; `data-today` YYYY-MM-DD (default the viewer's
  date); `data-has-more`; `data-auto-load`. `data-type` on each item is required when the feed has chips.
- **Times** are wall-clock `YYYY-MM-DDTHH:mm` with no zone, as in the calendar (USAGE.md, Dates and time).
- **Status** is the item modifier plus the title and text; the marker colour is never the only signal.

**JavaScript.**
- `FreedayTimeline.render(el, events, opts)` draws the feed and returns `{ destroy }`. An event is
  `{ key, at, type, title, text?, level? }`; `title` and `text` are written as text. Options: `types`
  (`[{ value, label }]`, the filter row), `filter`, `selected`, `hasMore`, `loadMore()`, `onFilter(types)`,
  `autoLoad`, `headingLevel`, `today`, `renderItem(event, li)`, `renderDetails(event, details)`, `hasDetails(event)`.
- `loadMore()` and `onFilter(types)` return a promise of `{ events, hasMore }`. The kit appends the events
  `loadMore` brings and replaces the feed with the ones `onFilter` brings.
- `FreedayTimeline.init(el, { loadMore, onFilter })` adds the behaviour to markup another stack drew and returns
  `{ destroy }`, or `null` under `data-fdy-ignore`. There the app draws the answer itself, so the promise only has to
  settle once the app's state holds it. `FreedayTimeline.initAll()` takes every feed that needs no callback (no
  `data-has-more`, not `remote`).

**Behaviour.**
- While a promise is pending the feed carries `aria-busy="true"`, the button reads `Loading…` with
  `aria-disabled="true"`, and another press sends nothing. After a load from the button, focus moves to the first
  new event the filter shows (`tabindex="-1"`), or stays on the button. An automatic load never moves focus.
- A failure shows `Could not load more activity.` or `Could not apply the filter.`, says it in the live region,
  turns the button into `Try again`, and throws the error again. A failed remote filter puts the chips back. After
  one failed automatic load, only the button loads.
- `local` hides the types not selected and any day left empty. `remote` calls `onFilter`, and the latest change
  wins. Both dispatch `fdy-timeline-filter` (`detail.types`) once a selection is applied.
- The live region says `{n} more events loaded.`, `All activity loaded.` and `{n} events shown.`.

**Text** (`data-fdy-text-<key>` on the root, `{n}` is the count): `timeline-today`, `timeline-yesterday`,
`timeline-filter` (the chip row's name), `timeline-details`, `timeline-more`, `timeline-loading`, `timeline-retry`,
`timeline-more-failed`, `timeline-filter-failed`, `timeline-loaded-one`, `timeline-loaded`, `timeline-all-loaded`,
`timeline-shown-one`, `timeline-shown`, `timeline-empty`, `timeline-no-match`.

**Errors**, thrown before the page changes: `TypeError` for a duplicate `key`, an `at` that is not wall-clock time,
an item type no chip shows, `remote` without `onFilter`, and `hasMore` without `loadMore`; `RangeError` for a
`headingLevel` outside 2 to 6, a `filter` other than `local` or `remote`, and a `level` outside the four modifiers.
````

- [ ] **Step 2: Update USAGE, NEXT-UP and CLAUDE.md**

`USAGE.md` line 390:

BEFORE:
```markdown
| 4 | **Feed / timeline** | `.fdy-timeline` (event feed) · `.fdy-card` (items) · `.fdy-avatar` · `.fdy-skeleton` while loading | the column widths |
```

AFTER:
```markdown
| 4 | **Feed / timeline** | `.fdy-timeline-feed` (activity by day: filter chips, load more, `freeday-timeline.js`) · `.fdy-timeline` (a plain list) · `.fdy-card` (items) · `.fdy-avatar` · `.fdy-skeleton` while loading | the column widths |
```

`NEXT-UP.md` line 94:

BEFORE:
```markdown
| 4 | Timeline aktivitas | `.fdy-timeline` dengan pengelompokan tanggal, butir yang dapat dibuka, saringan jenis event, dan muat lebih banyak |
```

AFTER:
```markdown
| 4 | Timeline aktivitas | **Jalur vanilla 4.5.0** (`.fdy-timeline-feed`, `freeday-timeline.js`, `@cahyo-dimas/freeday/timeline-layout`). Wrapper Vue, React dan Blazor menyusul di 4.6.0 (spec `2026-12-15-activity-timeline-design.md` §4.3). Isi: pengelompokan tanggal, butir yang dapat dibuka, saringan jenis event, dan muat lebih banyak |
```

`CLAUDE.md` line 125: change `37 enhancer` to `39 enhancer` (check first: `ls src/freeday-*.js | wc -l` prints 39).

- [ ] **Step 3: Add the live demo to docs/index.html**

(a) In `#sec-timeline`, after the existing demo's closing `</div>` (the one after `</ol>`) and before `</section>`, insert:

```html
      <p class="doc-desc">Timeline aktivitas (<code>.fdy-timeline-feed</code>): satu <code>.fdy-timeline</code> per hari, yang terbaru di atas. Kit menulis label hari, jam, tombol "Muat lagi" dan teks kosong; chip menyaring jenis peristiwa, dan rincian terbuka lewat <code>&lt;details&gt;</code> bawaan. App memberi <code>loadMore()</code> yang mengembalikan promise. Selama promise itu berjalan, kit menahan tombol dan memasang <code>aria-busy</code>, lalu memindahkan fokus ke peristiwa baru yang pertama. Butuh <code>freeday-timeline.js</code>, <code>freeday-timeline-layout.js</code> dan <code>freeday-chip.js</code>.</p>
      <div class="doc-demo doc-demo--block" style="max-width:34rem">
        <div id="demo-timeline"></div>
      </div>
```

(b) After `<script src="../dist/freeday-calendar.js"></script>` add:

```html
<script src="../dist/freeday-timeline-layout.js"></script>
<script src="../dist/freeday-timeline.js"></script>
```

(c) After the calendar demo's closing `</script>` (the block that ends with `window.demoCalendar = { draw: draw };`, `draw(false, lang.tr);`, `})();`), add:

```html
<script>
  /* Activity timeline demo. Events are dated from today, so the labels always read Hari ini and Kemarin. The kit's
   * strings come from data-fdy-text-* on the root (Indonesian here, removed by the EN toggle); dates and times follow
   * <html lang> read when freeday-timeline.js loaded. "Muat lagi" answers after a short wait, as a server would. */
  (function () {
    var host = document.getElementById('demo-timeline');
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var at = function (daysBack, time) {
      var d = new Date();
      d.setDate(d.getDate() - daysBack);
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + time;
    };
    var TEXT_ID = {
      'timeline-today': 'Hari ini', 'timeline-yesterday': 'Kemarin', 'timeline-filter': 'Jenis peristiwa',
      'timeline-details': 'Rincian', 'timeline-more': 'Muat lagi', 'timeline-loading': 'Memuat…', 'timeline-retry': 'Coba lagi',
      'timeline-more-failed': 'Aktivitas berikutnya gagal dimuat.', 'timeline-filter-failed': 'Saringan gagal diterapkan.',
      'timeline-loaded-one': '1 peristiwa lagi dimuat.', 'timeline-loaded': '{n} peristiwa lagi dimuat.',
      'timeline-all-loaded': 'Semua aktivitas sudah dimuat.', 'timeline-shown-one': '1 peristiwa ditampilkan.',
      'timeline-shown': '{n} peristiwa ditampilkan.', 'timeline-empty': 'Belum ada aktivitas.',
      'timeline-no-match': 'Tidak ada yang cocok dengan saringan.'
    };
    var EN = {
      'Pembayaran': 'Payment', 'Catatan': 'Note', 'Pembayaran diterima': 'Payment received', 'Pesanan dikirim': 'Order shipped',
      'Catatan ditambahkan': 'Note added', 'Pesanan dikemas': 'Order packed', 'Uang muka diterima': 'Deposit received',
      'Pesanan dikonfirmasi': 'Order confirmed', 'Pesanan dibuat': 'Order created', 'Referensi bank': 'Bank reference',
      'INV-1042, Rp 1.240.000 lewat transfer bank.': 'INV-1042, Rp 1,240,000 by bank transfer.',
      'Pelanggan minta ditelepon sebelum barang dikirim.': 'The customer asked for a call before shipping.'
    };
    var FIRST = [
      { key: 'bayar-2', at: at(0, '09:12'), type: 'payment', title: 'Pembayaran diterima', text: 'INV-1042, Rp 1.240.000 lewat transfer bank.', level: 'success' },
      { key: 'kirim', at: at(0, '08:30'), type: 'status', title: 'Pesanan dikirim' },
      { key: 'catat', at: at(1, '16:05'), type: 'note', title: 'Catatan ditambahkan', text: 'Pelanggan minta ditelepon sebelum barang dikirim.' },
      { key: 'kemas', at: at(1, '10:00'), type: 'status', title: 'Pesanan dikemas', level: 'muted' },
      { key: 'bayar-1', at: at(4, '13:45'), type: 'payment', title: 'Uang muka diterima', level: 'success' }
    ];
    var OLDER = [
      { key: 'konfirmasi', at: at(6, '11:00'), type: 'status', title: 'Pesanan dikonfirmasi' },
      { key: 'buat', at: at(7, '09:00'), type: 'note', title: 'Pesanan dibuat' }
    ];
    var events = FIRST;
    var hasMore = true;
    var tr = function (t) { return t; };
    var translated = function (list) {
      return list.map(function (e) { return Object.assign({}, e, { title: tr(e.title), text: e.text == null ? null : tr(e.text) }); });
    };
    var draw = function (en) {
      tr = function (t) { return en && EN[t] != null ? EN[t] : t; };
      Object.keys(TEXT_ID).forEach(function (k) {
        if (en) host.removeAttribute('data-fdy-text-' + k); else host.setAttribute('data-fdy-text-' + k, TEXT_ID[k]);
      });
      FreedayTimeline.render(host, translated(events), {
        types: [{ value: 'payment', label: tr('Pembayaran') }, { value: 'status', label: 'Status' }, { value: 'note', label: tr('Catatan') }],
        hasMore: hasMore,
        loadMore: function () {
          return new Promise(function (resolve) {
            setTimeout(function () {
              events = events.concat(OLDER);
              hasMore = false;
              resolve({ events: translated(OLDER), hasMore: false });
            }, 700);
          });
        },
        hasDetails: function (e) { return e.type === 'payment'; },
        renderDetails: function (e, el) {
          var p = document.createElement('p');
          p.className = 'fdy-timeline__text';
          p.textContent = tr('Referensi bank') + ': TRX-' + e.key.toUpperCase();
          el.appendChild(p);
        }
      });
    };
    window.demoTimeline = { draw: draw };
    draw(false);
  })();
</script>
```

(d) In `const SEC2 = {`, add an entry (any position):

```js
    'sec-timeline': ['The activity timeline (<code>.fdy-timeline-feed</code>): one <code>.fdy-timeline</code> per day, newest first. The kit writes the day labels, the times, the "Load more" button and the empty text; chips filter by event type, and details open through a native <code>&lt;details&gt;</code>. The app hands over a <code>loadMore()</code> that returns a promise. While it is pending the kit holds the button and sets <code>aria-busy</code>, then moves focus to the first new event. Needs <code>freeday-timeline.js</code>, <code>freeday-timeline-layout.js</code> and <code>freeday-chip.js</code>.'],
```

(e) In `setLang`, after the line `window.demoCalendar.draw(en, (t) => (en && TXT[t] != null ? TXT[t] : t));` add:

```js
    window.demoTimeline.draw(en);
```

- [ ] **Step 4: Humanize the prose**

Run `/humanizer:humanizer` in file mode over each changed prose block: the COMPONENTS.md section, the USAGE and NEXT-UP rows, both `doc-desc` texts (Indonesian and the `SEC2` English), and the demo's Indonesian strings. Keep code, class names, attributes and paths unchanged. Then check for dashes in the added lines:

Run: `git diff -U0 -- COMPONENTS.md USAGE.md NEXT-UP.md CLAUDE.md docs/index.html | grep '^+' | perl -CS -ne 'print if /[\x{2013}\x{2014}]/'`
Expected: no output.

- [ ] **Step 5: Look at the demo in a real browser**

Run: `open docs/index.html` (or open it in Chrome), go to Timeline. Check: day labels read `Hari ini` and `Kemarin`; the three chips filter; "Muat lagi" shows "Memuat…" for about 0.7s, then two older events appear, focus lands on the first, and the button goes away; the EN toggle redraws in English; a payment item's "Rincian" opens.

- [ ] **Step 6: Run the full gate**

Run: `node tokens/build.mjs && node --test && npm run test:browser && npx tsc --noEmit --strict adapters/core/timeline-layout.d.ts && npm pack --dry-run 2>&1 | grep -E "timeline|improvement-notes|browser/|docs/superpowers"`
Expected: `node --test` all pass; `test:browser` all pass (930 before this plan, plus 19); tsc silent; the pack listing shows `adapters/core/timeline-layout.js`, `adapters/core/timeline-layout.d.ts`, `dist/freeday-timeline.js`, `dist/freeday-timeline-layout.js`, and nothing from `improvement-notes/`, `browser/` or `docs/superpowers/`.

- [ ] **Step 7: Commit**

```bash
git add COMPONENTS.md USAGE.md NEXT-UP.md CLAUDE.md docs/index.html
git commit -m "docs(timeline): document the activity feed and add a live demo

COMPONENTS.md gets the Activity timeline section: markup, options, text,
behaviour and errors. The docs page shows a feed with a filter row and Load
more, in Indonesian and English.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(Humanize the message first.)

---

## Not in this plan

- Vue, React and Blazor wrappers, `FdyTimelineLayout.cs` and the typed docs: 4.6.0 (spec §4.3), its own plan.
- The release itself (CHANGELOG, HANDOFF, version refs, tag `v4.5.0`): done on the owner's go-ahead, after the merge.
