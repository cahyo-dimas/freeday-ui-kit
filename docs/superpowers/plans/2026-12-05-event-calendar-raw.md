# Event Calendar 3.36.0 (raw calendar) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the raw event calendar of `docs/superpowers/specs/2026-12-05-event-calendar-design.md` (release 3.36.0): a pure layout core in JS and C#, its generated classic-script copy, `calendar.css`, the `freeday-calendar.js` enhancer (render, kit strings, Month and Agenda views, keyboard grid, day panel, navigation, open), and the Blazor bridge.

**Architecture:** `adapters/core/calendar-layout.js` turns events into weeks, rows and "+N more" with day-number arithmetic (no zones). `tokens/build.mjs` generates `src/freeday-calendar-layout.js` from it for the raw path; `FdyCalendarLayout.cs` mirrors it on the same JSON fixtures. `freeday-calendar.js` renders markup from the core (`render`) or binds markup another stack drew (`init`), fills every kit string, and drives interaction. The day panel is placed by `FreedayPopover.attach`.

**Tech Stack:** plain ES5-style IIFE enhancers, ESM core, CSS on Freeday tokens, `node --test`, the CDP harness in `browser/harness.mjs`, xunit on net8.0.

## Global Constraints

- Components touch Tier 2/3 tokens only: no raw hex, no raw px (use `--space-*`, `--bw`, `calc(n * var(--bw))`), spacing in multiples of 4px. No `:has()` (iOS 15 floor).
- Class prefix `fdy-`, compact BEM. Component token: `--fdy-calendar-*`; private ones `--_fdy-calendar-*`.
- Wall-clock time only: all-day `YYYY-MM-DD` (end inclusive), timed `YYYY-MM-DDTHH:mm` with optional `:ss` and `.fraction` kept verbatim (end exclusive); any `Z` or offset is refused with a `TypeError` naming the key. No local `Date` arithmetic anywhere in the kit: day numbers via `Date.UTC`, formatting with `timeZone: 'utc'`.
- "Today" is an input; the raw path defaults it to the browser's local date (the only place the browser's zone is read).
- Every user-facing string the enhancer writes lives in its `var TEXT = {` table, overridable by `data-fdy-text-<kebab-key>` on the root, English by default. `test/docs.test.mjs` enforces this.
- Enhancers are zero-dependency IIFEs in `src/freeday-*.js`; `node tokens/build.mjs` copies them byte-identically to `dist/` and bundles `dist/freeday.js`. `dist/` is committed. Rebuild after every `src/` change.
- Hook contract: `window.FreedayCalendar = {` exposes `init` and `initAll`; `init` returns early on `dataset.fdyCalendarReady === '1'`, then on `.closest('[data-fdy-ignore]')`, then stamps `dataset.fdyCalendarReady = '1'`; the file queries `'[data-fdy-calendar]'` literally; `src/freeday-unhydrated.js` lists `['[data-fdy-calendar]', 'fdyCalendarReady', 'FreedayCalendar']`.
- `freeday-calendar.js` needs `window.FreedayPopover` (from `freeday-popover.js`) and, for `render`, `window.FreedayCalendarLayout`; a missing one throws a `TypeError` naming it.
- Accessibility: Month view `role="grid"`, roving `tabindex` on date buttons, events in cells `tabindex="-1"`, keyboard reaches events through the day panel (`role="dialog"`, labelled, focus in and back). Visible `:focus-visible` comes from `src/base.css`; do not remove outlines.
- Prose (docs, CHANGELOG, comments meant for readers, commit messages) goes through the humanizer rules: no em or en dashes, no "not X but Y" staging, no one-line closers. CHANGELOG in Indonesian, other docs in English.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (or the implementer's own model line).
- Never edit `test/token-snapshot.test.mjs`. Never commit `improvement-notes/`. Never push, tag or publish.
- Local Chrome for browser tests: `export CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)"`. A run that reports skipped tests is not a pass.

## File map

| File | Responsibility | Task |
|---|---|---|
| `adapters/core/calendar-layout.js` (+ `.d.ts`) | Pure layout: parse, lanes, runs, "+N", agenda | 1 |
| `test/calendar-layout.test.mjs`, `test/fixtures/calendar/cases.json`, `expected.json` | Semantics, golden output, zone independence | 1 |
| `package.json` `exports`, `adapters/vue/index.*`, `adapters/react/index.*` | Public import path and re-exports | 1 |
| `tokens/build.mjs`, `src/freeday-calendar-layout.js` (generated), `test/build.test.mjs` | Classic-script copy for the raw path, staleness guard | 2 |
| `adapters/blazor/FdyCalendarLayout.cs`, `test/blazor/FdyCalendarLayoutTests.cs`, test `.csproj` | C# mirror on the same fixtures | 3 |
| `src/components/calendar.css` | Grid, bars, rows, lists, panel, agenda, phone | 4 |
| `src/freeday-calendar.js` | render, paint (kit strings), init, interaction | 4, 5 |
| `src/freeday-unhydrated.js`, `test/docs.test.mjs` | Registry row, TEXT table guard | 4 |
| `browser/calendar.mjs`, `browser/fixtures/vanilla-calendar.html` | Rendering and interaction in Chrome | 4, 5 |
| `adapters/blazor/freeday-blazor.js`, `browser/calendar-blazor.mjs`, `browser/fixtures/blazor-calendar.html` | `calendarOn`, `today`, foreign markup | 6 |
| `COMPONENTS.md`, `USAGE.md`, `docs/index.html`, `CHANGELOG.md` | Docs and demo | 7 |

---

### Task 1: Layout core in JS

**Files:**
- Create: `adapters/core/calendar-layout.js`, `adapters/core/calendar-layout.d.ts`
- Create: `test/fixtures/calendar/cases.json`, `test/fixtures/calendar/expected.json` (generated in Step 6)
- Create: `test/calendar-layout.test.mjs`
- Modify: `package.json` (`exports`), `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.js`, `adapters/react/index.d.ts`

**Interfaces:**
- Produces: `layoutMonth(entries, { month, weekStart, maxPerDay, today }) → { weeks: [{ days: [{ date, inMonth, today, rows, hidden, all }] }] }`; rows are `{ kind: 'event', key, span, continuesBefore, continuesAfter }` or `{ kind: 'spacer' }`. `agendaDays(entries, { from, to }) → [{ date, items: [{ key, part, parts }] }]`. Entries are `{ key, start, end, allDay }` with `end` null or a string. Bad entries throw `TypeError`; bad options throw `RangeError`. Tasks 2, 3 and 4 rely on these exact names and shapes. The file may use only `export function` / `export const` at line starts and no `import` (Task 2 strips `export `).

- [ ] **Step 1: Write the fixtures input**

Create `test/fixtures/calendar/cases.json`:

```json
[
  { "name": "december-monday", "fn": "layoutMonth",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": "2026-12-05" },
    "entries": [
      { "key": "cuti", "start": "2026-12-03", "end": "2026-12-05", "allDay": true },
      { "key": "proyek", "start": "2026-12-06", "end": "2026-12-09", "allDay": true },
      { "key": "rapat", "start": "2026-12-03T09:00", "end": "2026-12-03T10:00", "allDay": false },
      { "key": "audit", "start": "2026-12-03T13:30", "end": "2026-12-03T15:00", "allDay": false },
      { "key": "demo", "start": "2026-12-03T16:00", "end": null, "allDay": false },
      { "key": "malam", "start": "2026-12-10T22:00", "end": "2026-12-11T02:00", "allDay": false },
      { "key": "libur", "start": "2026-12-25", "end": null, "allDay": true },
      { "key": "tahun", "start": "2026-12-31", "end": "2027-01-01", "allDay": true }
    ] },
  { "name": "december-sunday", "fn": "layoutMonth",
    "opts": { "month": "2026-12", "weekStart": "sunday", "maxPerDay": 3, "today": "2026-12-05" },
    "entries": [
      { "key": "cuti", "start": "2026-12-03", "end": "2026-12-05", "allDay": true },
      { "key": "proyek", "start": "2026-12-06", "end": "2026-12-09", "allDay": true },
      { "key": "rapat", "start": "2026-12-03T09:00", "end": "2026-12-03T10:00", "allDay": false },
      { "key": "audit", "start": "2026-12-03T13:30", "end": "2026-12-03T15:00", "allDay": false },
      { "key": "demo", "start": "2026-12-03T16:00", "end": null, "allDay": false },
      { "key": "malam", "start": "2026-12-10T22:00", "end": "2026-12-11T02:00", "allDay": false },
      { "key": "libur", "start": "2026-12-25", "end": null, "allDay": true },
      { "key": "tahun", "start": "2026-12-31", "end": "2027-01-01", "allDay": true }
    ] },
  { "name": "december-max-2", "fn": "layoutMonth",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 2, "today": null },
    "entries": [
      { "key": "cuti", "start": "2026-12-03", "end": "2026-12-05", "allDay": true },
      { "key": "rapat", "start": "2026-12-03T09:00", "end": "2026-12-03T10:00", "allDay": false },
      { "key": "audit", "start": "2026-12-03T13:30", "end": "2026-12-03T15:00", "allDay": false },
      { "key": "demo", "start": "2026-12-03T16:00", "end": null, "allDay": false }
    ] },
  { "name": "runs", "fn": "layoutMonth",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [
      { "key": "x", "start": "2026-12-14", "end": "2026-12-16", "allDay": true },
      { "key": "q", "start": "2026-12-14", "end": "2026-12-16", "allDay": true },
      { "key": "p", "start": "2026-12-14", "end": "2026-12-16", "allDay": true },
      { "key": "s1", "start": "2026-12-15T09:00", "end": null, "allDay": false }
    ] },
  { "name": "lanes-gap", "fn": "layoutMonth",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [
      { "key": "A", "start": "2026-12-07", "end": "2026-12-09", "allDay": true },
      { "key": "B", "start": "2026-12-07", "end": "2026-12-08", "allDay": true },
      { "key": "C", "start": "2026-12-08", "end": "2026-12-09", "allDay": true },
      { "key": "S", "start": "2026-12-09T09:00", "end": null, "allDay": false }
    ] },
  { "name": "timed-edges", "fn": "layoutMonth",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [
      { "key": "e1", "start": "2026-12-07T22:00", "end": "2026-12-08T00:00", "allDay": false },
      { "key": "e2", "start": "2026-12-07T22:00", "end": "2026-12-08T02:00", "allDay": false },
      { "key": "e3", "start": "2026-12-09T08:00", "end": null, "allDay": false },
      { "key": "e4", "start": "2026-12-09T08:00", "end": "2026-12-09T08:00", "allDay": false },
      { "key": "e5", "start": "2026-12-10T09:00:30.5", "end": null, "allDay": false },
      { "key": "e6", "start": "2026-12-10T09:00:30", "end": null, "allDay": false }
    ] },
  { "name": "february-2027", "fn": "layoutMonth",
    "opts": { "month": "2027-02", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [] },
  { "name": "dst-berlin", "fn": "layoutMonth",
    "opts": { "month": "2026-03", "weekStart": "monday", "maxPerDay": 3, "today": "2026-03-29" },
    "entries": [
      { "key": "d1", "start": "2026-03-29T02:30", "end": "2026-03-29T03:30", "allDay": false },
      { "key": "d2", "start": "2026-03-29", "end": null, "allDay": true },
      { "key": "d3", "start": "2026-03-28T23:00", "end": "2026-03-29T01:00", "allDay": false }
    ] },
  { "name": "agenda-december", "fn": "agendaDays",
    "opts": { "from": "2026-12-01", "to": "2026-12-31" },
    "entries": [
      { "key": "cuti", "start": "2026-12-03", "end": "2026-12-05", "allDay": true },
      { "key": "proyek", "start": "2026-12-06", "end": "2026-12-09", "allDay": true },
      { "key": "rapat", "start": "2026-12-03T09:00", "end": "2026-12-03T10:00", "allDay": false },
      { "key": "audit", "start": "2026-12-03T13:30", "end": "2026-12-03T15:00", "allDay": false },
      { "key": "demo", "start": "2026-12-03T16:00", "end": null, "allDay": false },
      { "key": "malam", "start": "2026-12-10T22:00", "end": "2026-12-11T02:00", "allDay": false },
      { "key": "libur", "start": "2026-12-25", "end": null, "allDay": true },
      { "key": "tahun", "start": "2026-12-31", "end": "2027-01-01", "allDay": true }
    ] },
  { "name": "agenda-empty", "fn": "agendaDays", "opts": { "from": "2026-12-01", "to": "2026-12-31" }, "entries": [] },
  { "name": "zone-z", "fn": "layoutMonth", "error": "TypeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [ { "key": "z", "start": "2026-12-03T09:00Z", "end": null, "allDay": false } ] },
  { "name": "zone-offset", "fn": "layoutMonth", "error": "TypeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [ { "key": "z", "start": "2026-12-03T09:00", "end": "2026-12-03T10:00+07:00", "allDay": false } ] },
  { "name": "all-day-with-time", "fn": "layoutMonth", "error": "TypeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [ { "key": "a", "start": "2026-12-03T09:00", "end": null, "allDay": true } ] },
  { "name": "timed-without-time", "fn": "layoutMonth", "error": "TypeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [ { "key": "t", "start": "2026-12-03", "end": null, "allDay": false } ] },
  { "name": "end-before-start", "fn": "layoutMonth", "error": "TypeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [ { "key": "b", "start": "2026-12-05", "end": "2026-12-03", "allDay": true } ] },
  { "name": "not-a-date", "fn": "agendaDays", "error": "TypeError",
    "opts": { "from": "2026-02-01", "to": "2026-02-28" },
    "entries": [ { "key": "n", "start": "2026-02-30", "end": null, "allDay": true } ] },
  { "name": "year-0999", "fn": "agendaDays", "error": "TypeError",
    "opts": { "from": "2026-02-01", "to": "2026-02-28" },
    "entries": [ { "key": "y", "start": "0999-01-01", "end": null, "allDay": true } ] },
  { "name": "duplicate-key", "fn": "layoutMonth", "error": "TypeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": null },
    "entries": [ { "key": "d", "start": "2026-12-03", "end": null, "allDay": true }, { "key": "d", "start": "2026-12-04", "end": null, "allDay": true } ] },
  { "name": "max-per-day-1", "fn": "layoutMonth", "error": "RangeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 1, "today": null }, "entries": [] },
  { "name": "month-13", "fn": "layoutMonth", "error": "RangeError",
    "opts": { "month": "2026-13", "weekStart": "monday", "maxPerDay": 3, "today": null }, "entries": [] },
  { "name": "today-malformed", "fn": "layoutMonth", "error": "RangeError",
    "opts": { "month": "2026-12", "weekStart": "monday", "maxPerDay": 3, "today": "2026-12-32" }, "entries": [] },
  { "name": "week-start-tuesday", "fn": "layoutMonth", "error": "RangeError", "jsOnly": true,
    "opts": { "month": "2026-12", "weekStart": "tuesday", "maxPerDay": 3, "today": null }, "entries": [] },
  { "name": "agenda-reversed", "fn": "agendaDays", "error": "RangeError",
    "opts": { "from": "2026-12-31", "to": "2026-12-01" }, "entries": [] }
]
```

`jsOnly` marks a case C# cannot express (its `weekStart` is an enum). Task 3 skips those.

- [ ] **Step 2: Write the failing tests**

Create `test/calendar-layout.test.mjs`:

```js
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
import { layoutMonth, agendaDays } from '../adapters/core/calendar-layout.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = join(HERE, 'fixtures', 'calendar');
const CORE = pathToFileURL(join(HERE, '..', 'adapters', 'core', 'calendar-layout.js')).href;
const cases = JSON.parse(readFileSync(join(FIX, 'cases.json'), 'utf8'));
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
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `node --test test/calendar-layout.test.mjs`
Expected: FAIL, `Cannot find module .../adapters/core/calendar-layout.js`.

- [ ] **Step 4: Write the core**

Create `adapters/core/calendar-layout.js`:

```js
// Freeday, event calendar layout (pure, zero dependencies).
//
// One month of events as data: the weeks, the visible rows of each day, where a multi-date event runs as a bar,
// and what hides behind "+N more". Every stack renders from this, and FdyCalendarLayout (C#) mirrors it on the
// same fixtures (test/fixtures/calendar). Dates are day numbers from Date.UTC, never local Date objects, so the
// browser's zone, the server's zone and daylight saving time cannot move an event (spec 2026-12-05 §3).
//
// tokens/build.mjs turns this module into src/freeday-calendar-layout.js for the raw enhancer by deleting the
// `export ` keywords. Keep it plain script apart from them: no import, no export list, no top-level await.

export const DAY_MS = 86400000;
const DATE_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const WALL_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.([0-9]{1,9}))?)?$/;
const ZONE_RE = /T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})$/i;
const MONTH_RE = /^([0-9]{4})-([0-9]{2})$/;

/* The day number of a calendar date, or null when it is not a real date (2026-02-30, year below 1000). */
function dayOf(y, m, d) {
  if (y < 1000 || m < 1 || m > 12 || d < 1) return null;
  const t = Date.UTC(y, m - 1, d);
  const c = new Date(t);
  if (c.getUTCFullYear() !== y || c.getUTCMonth() !== m - 1 || c.getUTCDate() !== d) return null;
  return t / DAY_MS;
}

function pad(n, width) {
  let s = String(n);
  while (s.length < width) s = '0' + s;
  return s;
}

/** A day number as YYYY-MM-DD. */
export function isoOf(day) {
  const c = new Date(day * DAY_MS);
  return pad(c.getUTCFullYear(), 4) + '-' + pad(c.getUTCMonth() + 1, 2) + '-' + pad(c.getUTCDate(), 2);
}

/** YYYY-MM-DD as a day number, or null. */
export function dayNumber(iso) {
  const m = typeof iso === 'string' ? DATE_RE.exec(iso) : null;
  return m ? dayOf(Number(m[1]), Number(m[2]), Number(m[3])) : null;
}

const cmpKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byMulti = (a, b) => (a.startDay - b.startDay)
  || ((b.lastDay - b.startDay) - (a.lastDay - a.startDay))
  || (Number(b.allDay) - Number(a.allDay))
  || (a.at - b.at)
  || cmpKey(a.key, b.key);
const bySingle = (a, b) => (Number(b.allDay) - Number(a.allDay)) || (a.at - b.at) || cmpKey(a.key, b.key);
const byAt = (a, b) => (a.at - b.at) || cmpKey(a.key, b.key);

/* The reasons below are double-quoted on purpose: test/docs.test.mjs reads every single-quoted literal in the
   generated src/freeday-calendar-layout.js as possible UI text, and these go to a developer's console only. */
function refuse(key, field, value, why) {
  return new TypeError(`calendar: event "${key}" ${field} ${JSON.stringify(value)} ${why}`);
}

function readDay(key, field, value) {
  if (typeof value !== 'string') throw refuse(key, field, value, "must be a string.");
  if (value.indexOf('T') !== -1) throw refuse(key, field, value, "is not a date: an all-day event takes YYYY-MM-DD, without a time.");
  const day = dayNumber(value);
  if (day === null) throw refuse(key, field, value, "is not a valid YYYY-MM-DD date.");
  return day;
}

function readWall(key, field, value) {
  if (typeof value !== 'string') throw refuse(key, field, value, "must be a string.");
  if (ZONE_RE.test(value)) throw refuse(key, field, value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
  if (DATE_RE.test(value)) throw refuse(key, field, value, "has no time: a timed event takes YYYY-MM-DDTHH:mm.");
  const m = WALL_RE.exec(value);
  const day = m ? dayOf(Number(m[1]), Number(m[2]), Number(m[3])) : null;
  const h = m ? Number(m[4]) : 0;
  const min = m ? Number(m[5]) : 0;
  const s = m && m[6] ? Number(m[6]) : 0;
  if (day === null || h > 23 || min > 59 || s > 59) throw refuse(key, field, value, "is not a valid YYYY-MM-DDTHH:mm time.");
  const ms = m[7] ? Number((m[7] + '00').slice(0, 3)) : 0;
  return day * DAY_MS + h * 3600000 + min * 60000 + s * 1000 + ms;
}

/* One entry as numbers: the first and last date it covers, and its start instant for ordering. */
function readEntry(e) {
  const key = e && e.key;
  if (typeof key !== 'string' || key === '') throw new TypeError('calendar: every event needs a non-empty string key.');
  const end = e.end == null ? null : e.end;
  if (e.allDay) {
    const startDay = readDay(key, 'start', e.start);
    const lastDay = end === null ? startDay : readDay(key, 'end', end);
    if (lastDay < startDay) throw new TypeError(`calendar: event "${key}" ends (${end}) before it starts (${e.start}).`);
    return { key, allDay: true, startDay, lastDay, at: startDay * DAY_MS };
  }
  const at = readWall(key, 'start', e.start);
  const endAt = end === null ? at : readWall(key, 'end', end);
  if (endAt < at) throw new TypeError(`calendar: event "${key}" ends (${end}) before it starts (${e.start}).`);
  const startDay = Math.floor(at / DAY_MS);
  return { key, allDay: false, startDay, lastDay: endAt === at ? startDay : Math.floor((endAt - 1) / DAY_MS), at };
}

function readAll(entries) {
  if (!Array.isArray(entries)) throw new TypeError('calendar: events must be an array.');
  const seen = new Set();
  return entries.map((e) => {
    const item = readEntry(e);
    if (seen.has(item.key)) throw new TypeError(`calendar: two events share the key "${item.key}".`);
    seen.add(item.key);
    return item;
  });
}

/* The events covering day d in the Agenda's order: all-day and continuing first, then timed ones that start on d. */
function dayOrder(items, d) {
  const on = items.filter((x) => x.startDay <= d && x.lastDay >= d);
  const early = on.filter((x) => x.allDay || x.startDay < d).sort(byAt);
  const timed = on.filter((x) => !x.allDay && x.startDay === d).sort(byAt);
  return early.concat(timed);
}

function layoutWeek(items, ws, first, last, today, max) {
  const we = ws + 6;
  const covering = items.filter((x) => x.startDay <= we && x.lastDay >= ws);
  const multi = covering.filter((x) => x.lastDay > x.startDay).sort(byMulti);
  const single = covering.filter((x) => x.lastDay === x.startDay).sort(bySingle);
  const lanes = [[], [], [], [], [], [], []];
  const free = (c0, c1, lane) => {
    for (let c = c0; c <= c1; c++) if (lanes[c][lane] !== undefined) return false;
    return true;
  };
  const placed = [];
  for (const x of multi) {
    const c0 = Math.max(x.startDay, ws) - ws;
    const c1 = Math.min(x.lastDay, we) - ws;
    let lane = 0;
    while (!free(c0, c1, lane)) lane++;
    for (let c = c0; c <= c1; c++) lanes[c][lane] = x;
    placed.push({ item: x, c0, c1, lane });
  }
  for (const x of single) {
    const c = x.startDay - ws;
    let lane = 0;
    while (lanes[c][lane] !== undefined) lane++;
    lanes[c][lane] = x;
    placed.push({ item: x, c0: c, c1: c, lane });
  }
  /* A day whose highest used lane fits shows every lane; otherwise one row goes to "+N more". */
  const visible = lanes.map((col) => (col.length <= max ? col.length : max - 1));
  const rows = visible.map((n) => {
    const r = [];
    for (let i = 0; i < n; i++) r.push({ kind: 'spacer' });
    return r;
  });
  for (const p of placed) {
    let c = p.c0;
    while (c <= p.c1) {
      if (p.lane >= visible[c]) { c++; continue; }
      let end = c;
      while (end + 1 <= p.c1 && p.lane < visible[end + 1]) end++;
      rows[c][p.lane] = {
        kind: 'event', key: p.item.key, span: end - c + 1,
        continuesBefore: p.item.startDay < ws + c, continuesAfter: p.item.lastDay > ws + end,
      };
      c = end + 1;
    }
  }
  const days = [];
  for (let c = 0; c < 7; c++) {
    const d = ws + c;
    const hidden = [];
    for (let lane = visible[c]; lane < lanes[c].length; lane++) if (lanes[c][lane] !== undefined) hidden.push(lanes[c][lane].key);
    days.push({
      date: isoOf(d), inMonth: d >= first && d <= last, today: d === today,
      rows: rows[c], hidden, all: dayOrder(covering, d).map((x) => x.key),
    });
  }
  return { days };
}

/**
 * The weeks of one month, laid out. See calendar-layout.d.ts for the shapes.
 * @throws {TypeError} for an event that does not parse (the message names its key)
 * @throws {RangeError} for a malformed month or today, a weekStart other than monday/sunday, or maxPerDay below 2
 */
export function layoutMonth(entries, opts) {
  const m = MONTH_RE.exec(opts && typeof opts.month === 'string' ? opts.month : '');
  const first = m ? dayOf(Number(m[1]), Number(m[2]), 1) : null;
  if (first === null) throw new RangeError(`layoutMonth: month must be YYYY-MM, got ${JSON.stringify(opts && opts.month)}.`);
  if (opts.weekStart !== 'monday' && opts.weekStart !== 'sunday') throw new RangeError(`layoutMonth: weekStart must be monday or sunday, got ${JSON.stringify(opts.weekStart)}.`);
  if (!Number.isInteger(opts.maxPerDay) || opts.maxPerDay < 2) throw new RangeError(`layoutMonth: maxPerDay must be an integer of at least 2, got ${JSON.stringify(opts.maxPerDay)}.`);
  let today = null;
  if (opts.today != null) {
    today = dayNumber(opts.today);
    if (today === null) throw new RangeError(`layoutMonth: today must be YYYY-MM-DD, got ${JSON.stringify(opts.today)}.`);
  }
  const items = readAll(entries);
  const last = Date.UTC(Number(m[1]), Number(m[2]), 1) / DAY_MS - 1;
  const lead = (d) => {
    const wd = new Date(d * DAY_MS).getUTCDay();
    return opts.weekStart === 'monday' ? (wd + 6) % 7 : wd;
  };
  const weeks = [];
  for (let ws = first - lead(first); ws <= last + 6 - lead(last); ws += 7) {
    weeks.push(layoutWeek(items, ws, first, last, today, opts.maxPerDay));
  }
  return { weeks };
}

/**
 * Every date from `from` to `to` (inclusive) that has events, with each event's part of its run.
 * @throws {TypeError} for an event that does not parse
 * @throws {RangeError} for a malformed bound or `to` before `from`
 */
export function agendaDays(entries, opts) {
  const from = dayNumber(opts && opts.from);
  const to = dayNumber(opts && opts.to);
  if (from === null || to === null || to < from) throw new RangeError(`agendaDays: from and to must be YYYY-MM-DD with from <= to, got ${JSON.stringify(opts)}.`);
  const items = readAll(entries);
  const out = [];
  for (let d = from; d <= to; d++) {
    const list = dayOrder(items, d);
    if (list.length === 0) continue;
    out.push({ date: isoOf(d), items: list.map((x) => ({ key: x.key, part: d - x.startDay + 1, parts: x.lastDay - x.startDay + 1 })) });
  }
  return out;
}
```

`isoOf`, `dayNumber` and `DAY_MS` are exported because the enhancer (Task 4) uses them through the generated copy; they are not documented API.

Create `adapters/core/calendar-layout.d.ts`:

```ts
// Types for the event calendar layout core (adapters/core/calendar-layout.js).

/** One event as the layout reads it. All-day: YYYY-MM-DD, end inclusive. Timed: YYYY-MM-DDTHH:mm, optional
 *  :ss and .fraction, end exclusive. No zone: Z or an offset throws. A null end is one day, or a point in time. */
export interface FdyCalendarEntry {
  key: string;
  start: string;
  end: string | null;
  allDay: boolean;
}

export type FdyCalendarWeekStart = 'monday' | 'sunday';

export interface FdyCalendarMonthOptions {
  /** YYYY-MM */
  month: string;
  weekStart: FdyCalendarWeekStart;
  /** Visible rows per day, at least 2; a crowded day shows maxPerDay - 1 rows and "+N more". */
  maxPerDay: number;
  /** YYYY-MM-DD, or null for no highlight. Never read from the clock here. */
  today: string | null;
}

/** A row that starts a run of `span` days here, or a spacer that keeps rows aligned. */
export type FdyCalendarRow =
  | { kind: 'event'; key: string; span: number; continuesBefore: boolean; continuesAfter: boolean }
  | { kind: 'spacer' };

export interface FdyCalendarDay {
  /** YYYY-MM-DD */
  date: string;
  inMonth: boolean;
  today: boolean;
  /** Visible rows, top to bottom. */
  rows: FdyCalendarRow[];
  /** Keys covering this date that no visible row shows; "+N more" shows hidden.length. */
  hidden: string[];
  /** Every key covering this date, in the Agenda's order: the day panel's list. */
  all: string[];
}

export interface FdyCalendarWeek {
  days: FdyCalendarDay[];
}

export interface FdyCalendarMonth {
  weeks: FdyCalendarWeek[];
}

export interface FdyAgendaDay {
  date: string;
  items: { key: string; part: number; parts: number }[];
}

export declare function layoutMonth(entries: readonly FdyCalendarEntry[], opts: FdyCalendarMonthOptions): FdyCalendarMonth;

export declare function agendaDays(entries: readonly FdyCalendarEntry[], opts: { from: string; to: string }): FdyAgendaDay[];
```

- [ ] **Step 5: Run the hand-worked tests**

Run: `node --test --test-name-pattern="weeks|bars|runs|lanes|timed edges|agenda|refusals" test/calendar-layout.test.mjs`
Expected: 7 PASS. If one fails, fix the core, never the expectation: every expected value in Step 2 was worked out by hand from the spec.

- [ ] **Step 6: Write the golden output and run the whole file**

Run: `FDY_WRITE_GOLDEN=1 node --test test/calendar-layout.test.mjs && node --test test/calendar-layout.test.mjs`
Expected: `test/fixtures/calendar/expected.json` is written; the second run reports 9 pass, 0 fail, 0 skipped. Open `expected.json` and check the `dst-berlin` case by eye: `d3` is a 2-day bar starting 2026-03-28, `d1` and `d2` sit on 2026-03-29 with `d2` (all-day) first.

- [ ] **Step 7: Export it**

In `package.json` `exports`, after the `"./board-move"` entry, add:

```json
    "./calendar-layout": {
      "types": "./adapters/core/calendar-layout.d.ts",
      "default": "./adapters/core/calendar-layout.js"
    },
```

In `adapters/vue/index.js` and `adapters/react/index.js`, after the `applyBoardMove` line, add:

```js
export { layoutMonth, agendaDays } from '../core/calendar-layout.js';
```

In `adapters/vue/index.d.ts` and `adapters/react/index.d.ts`, after the `applyBoardMove` export line, add:

```ts
export { layoutMonth, agendaDays } from '../core/calendar-layout';
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay } from '../core/calendar-layout';
```

(If `adapters/react/index.d.ts` has no `applyBoardMove` line, put both lines next to its other `../core/` exports.)

- [ ] **Step 8: Run the full unit gate**

Run: `npm test`
Expected: all pass, 0 fail, 0 skipped (the count grows by 9).

- [ ] **Step 9: Commit**

```bash
git add adapters/core/calendar-layout.js adapters/core/calendar-layout.d.ts test/calendar-layout.test.mjs test/fixtures/calendar package.json adapters/vue/index.js adapters/vue/index.d.ts adapters/react/index.js adapters/react/index.d.ts
git commit -m "feat(calendar): pure layout core for the event calendar

layoutMonth and agendaDays on day numbers: lanes, runs, +N more and the
agenda order, golden fixtures, and a check that three process time
zones change nothing.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Generated classic-script copy

**Files:**
- Modify: `tokens/build.mjs` (export `calendarLayoutScript`, call it before the JS copy loop near line 662)
- Create (generated): `src/freeday-calendar-layout.js`, then `dist/freeday-calendar-layout.js` and the rebuilt `dist/freeday.js`
- Test: `test/build.test.mjs`

**Interfaces:**
- Consumes: `adapters/core/calendar-layout.js` from Task 1 (top-level `export function` / `export const` only).
- Produces: `window.FreedayCalendarLayout = { layoutMonth, agendaDays, isoOf, dayNumber, DAY_MS }` in the browser (Task 4 uses all five), and `calendarLayoutScript(moduleSource: string): string` from `tokens/build.mjs`.

- [ ] **Step 1: Write the failing test**

Append to `test/build.test.mjs` (add `calendarLayoutScript` to the existing import from `'../tokens/build.mjs'`):

```js
test('src/freeday-calendar-layout.js is the current build of adapters/core/calendar-layout.js', () => {
  const module = readFileSync(new URL('../adapters/core/calendar-layout.js', import.meta.url), 'utf8');
  const generated = readFileSync(new URL('../src/freeday-calendar-layout.js', import.meta.url), 'utf8');
  assert.equal(generated, calendarLayoutScript(module), 'run `node tokens/build.mjs` after changing the core');
});

test('calendarLayoutScript refuses a module the classic copy cannot hold', () => {
  assert.throws(() => calendarLayoutScript("import x from './x.js';\nexport function a() {}\n"), /import/);
  assert.throws(() => calendarLayoutScript('export { a };\n'), /export/);
});

test('the classic copy runs as a script and exposes the core', async () => {
  const { runInNewContext } = await import('node:vm');
  const window = {};
  runInNewContext(readFileSync(new URL('../src/freeday-calendar-layout.js', import.meta.url), 'utf8'), { window });
  assert.deepEqual(Object.keys(window.FreedayCalendarLayout).sort(), ['DAY_MS', 'agendaDays', 'dayNumber', 'isoOf', 'layoutMonth']);
  const r = window.FreedayCalendarLayout.layoutMonth([], { month: '2027-02', weekStart: 'monday', maxPerDay: 3, today: null });
  assert.equal(r.weeks.length, 4);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test test/build.test.mjs`
Expected: FAIL, `calendarLayoutScript` is not exported.

- [ ] **Step 3: Implement the generator**

In `tokens/build.mjs`, next to `bundleJs`, add:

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
    + 'window.FreedayCalendarLayout = { layoutMonth: layoutMonth, agendaDays: agendaDays, isoOf: isoOf, dayNumber: dayNumber, DAY_MS: DAY_MS };\n'
    + '})();\n';
}
```

In the build's main section, immediately before `// Copy optional JS enhancers (authored in src/, shipped as-is) to dist,`, add:

```js
  writeFileSync(join(root, 'src/freeday-calendar-layout.js'),
    calendarLayoutScript(readFileSync(join(root, 'adapters/core/calendar-layout.js'), 'utf8')));
  console.log('Wrote src/freeday-calendar-layout.js');
```

- [ ] **Step 4: Build and run the tests**

Run: `node tokens/build.mjs && node --test test/build.test.mjs && npm test`
Expected: build prints `Wrote src/freeday-calendar-layout.js` and `Wrote dist/freeday-calendar-layout.js`; all tests pass, 0 skipped. `test/docs.test.mjs` must stay green with the new file (it carries no `TEXT` table, no hook flag and no single-quoted prose).

- [ ] **Step 5: Commit**

```bash
git add tokens/build.mjs test/build.test.mjs src/freeday-calendar-layout.js dist/freeday-calendar-layout.js dist/freeday.js
git commit -m "build(calendar): generate the classic-script copy of the layout core

src/freeday-calendar-layout.js comes from adapters/core/calendar-layout.js
on every build, and a test fails when it is stale.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: C# mirror on the same fixtures

**Files:**
- Create: `adapters/blazor/FdyCalendarLayout.cs`
- Create: `test/blazor/FdyCalendarLayoutTests.cs`
- Modify: `test/blazor/Freeday.Blazor.Tests.csproj` (copy the fixtures)

**Interfaces:**
- Consumes: `test/fixtures/calendar/cases.json` and `expected.json` from Task 1.
- Produces: `FdyCalendarLayout.LayoutMonth(IReadOnlyList<FdyCalendarEntry>, string month, FdyWeekStart, int maxPerDay, string? today) → FdyCalendarMonth` and `FdyCalendarLayout.AgendaDays(IReadOnlyList<FdyCalendarEntry>, string from, string to) → IReadOnlyList<FdyAgendaDay>`; records `FdyCalendarEntry`, `FdyCalendarRow`, `FdyCalendarDay`, `FdyCalendarWeek`, `FdyCalendarMonth`, `FdyAgendaItem`, `FdyAgendaDay`; enums `FdyWeekStart`, `FdyCalendarRowKind`. JS `TypeError` maps to `ArgumentException`, `RangeError` to `ArgumentOutOfRangeException`. The 3.37.0 `FdyCalendar` Blazor wrapper builds on these.

- [ ] **Step 1: Copy the fixtures into the test output**

In `test/blazor/Freeday.Blazor.Tests.csproj`, before `</Project>`, add:

```xml
  <ItemGroup>
    <!-- The calendar layout fixtures test/calendar-layout.test.mjs pins the JS core to; FdyCalendarLayoutTests
         runs the C# mirror on the same files. -->
    <None Include="../fixtures/calendar/*.json" LinkBase="fixtures/calendar" CopyToOutputDirectory="PreserveNewest" />
  </ItemGroup>
```

- [ ] **Step 2: Write the failing test**

Create `test/blazor/FdyCalendarLayoutTests.cs`:

```csharp
using System.Text.Json.Nodes;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendarLayout against test/fixtures/calendar: the cases and golden output the JS core is held to.</summary>
public class FdyCalendarLayoutTests
{
    private static readonly string Dir = Path.Combine(AppContext.BaseDirectory, "fixtures", "calendar");

    private static JsonArray Cases() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "cases.json")))!.AsArray();

    private static JsonObject Expected() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "expected.json")))!.AsObject();

    public static IEnumerable<object[]> Names() => Cases()
        .Where(c => c!["jsOnly"]?.GetValue<bool>() != true)
        .Select(c => new object[] { c!["name"]!.GetValue<string>() });

    private static IReadOnlyList<FdyCalendarEntry> Entries(JsonNode c) => c["entries"]!.AsArray()
        .Select(e => new FdyCalendarEntry(e!["key"]!.GetValue<string>(), e["start"]!.GetValue<string>(),
            e["end"]?.GetValue<string>(), e["allDay"]!.GetValue<bool>()))
        .ToList();

    private static JsonNode Run(JsonNode c)
    {
        var opts = c["opts"]!;
        if (c["fn"]!.GetValue<string>() == "agendaDays")
        {
            return ToJson(FdyCalendarLayout.AgendaDays(Entries(c), opts["from"]!.GetValue<string>(), opts["to"]!.GetValue<string>()));
        }
        var weekStart = opts["weekStart"]!.GetValue<string>() == "sunday" ? FdyWeekStart.Sunday : FdyWeekStart.Monday;
        return ToJson(FdyCalendarLayout.LayoutMonth(Entries(c), opts["month"]!.GetValue<string>(), weekStart,
            opts["maxPerDay"]!.GetValue<int>(), opts["today"]?.GetValue<string>()));
    }

    private static JsonNode ToJson(FdyCalendarMonth month) => new JsonObject
    {
        ["weeks"] = new JsonArray(month.Weeks.Select(w => (JsonNode)new JsonObject
        {
            ["days"] = new JsonArray(w.Days.Select(d => (JsonNode)new JsonObject
            {
                ["date"] = d.Date,
                ["inMonth"] = d.InMonth,
                ["today"] = d.Today,
                ["rows"] = new JsonArray(d.Rows.Select(Row).ToArray()),
                ["hidden"] = new JsonArray(d.Hidden.Select(k => (JsonNode)JsonValue.Create(k)!).ToArray()),
                ["all"] = new JsonArray(d.All.Select(k => (JsonNode)JsonValue.Create(k)!).ToArray()),
            }).ToArray()),
        }).ToArray()),
    };

    private static JsonNode Row(FdyCalendarRow r) => r.Kind == FdyCalendarRowKind.Spacer
        ? new JsonObject { ["kind"] = "spacer" }
        : new JsonObject
        {
            ["kind"] = "event",
            ["key"] = r.Key,
            ["span"] = r.Span,
            ["continuesBefore"] = r.ContinuesBefore,
            ["continuesAfter"] = r.ContinuesAfter,
        };

    private static JsonNode ToJson(IReadOnlyList<FdyAgendaDay> days) => new JsonArray(days.Select(d => (JsonNode)new JsonObject
    {
        ["date"] = d.Date,
        ["items"] = new JsonArray(d.Items.Select(i => (JsonNode)new JsonObject
        {
            ["key"] = i.Key,
            ["part"] = i.Part,
            ["parts"] = i.Parts,
        }).ToArray()),
    }).ToArray());

    [Theory]
    [MemberData(nameof(Names))]
    public void Matches_the_js_core(string name)
    {
        var c = Cases().First(x => x!["name"]!.GetValue<string>() == name)!;
        var error = c["error"]?.GetValue<string>();
        if (error == "TypeError") { Assert.Throws<ArgumentException>(() => Run(c)); return; }
        if (error == "RangeError") { Assert.Throws<ArgumentOutOfRangeException>(() => Run(c)); return; }
        var expected = Expected()[name]!;
        var actual = Run(c);
        Assert.True(JsonNode.DeepEquals(expected, actual), $"{name}\nexpected {expected.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Fact]
    public void A_zone_names_the_event()
    {
        var e = Assert.Throws<ArgumentException>(() => FdyCalendarLayout.LayoutMonth(
            new[] { new FdyCalendarEntry("z", "2026-12-03T09:00Z", null, false) }, "2026-12", FdyWeekStart.Monday, 3, null));
        Assert.Contains("\"z\"", e.Message);
        Assert.Contains("time zone", e.Message);
    }
}
```

- [ ] **Step 3: Run it to verify it fails**

Run: `dotnet test test/blazor -v quiet --nologo --filter FdyCalendarLayoutTests`
Expected: build error, `FdyCalendarLayout` does not exist.

- [ ] **Step 4: Implement the mirror**

Create `adapters/blazor/FdyCalendarLayout.cs`:

```csharp
using System.Globalization;
using System.Text.RegularExpressions;

namespace Freeday.Blazor;

/// <summary>
/// One event as the calendar layout reads it. All-day: <c>YYYY-MM-DD</c>, <see cref="End"/> inclusive. Timed:
/// <c>YYYY-MM-DDTHH:mm</c> with optional seconds and fraction, <see cref="End"/> exclusive. No zone: a Z or an
/// offset throws. A null End is one day, or a point in time.
/// </summary>
public sealed record FdyCalendarEntry(string Key, string Start, string? End, bool AllDay);

/// <summary>The first column of the month grid.</summary>
public enum FdyWeekStart { Monday, Sunday }

/// <summary>An event row starts a run here; a spacer keeps rows aligned under a run or an empty lane.</summary>
public enum FdyCalendarRowKind { Event, Spacer }

/// <summary>One visible row of a day. For an Event row, <see cref="Span"/> is the run's length in days.</summary>
public sealed record FdyCalendarRow(FdyCalendarRowKind Kind, string? Key, int Span, bool ContinuesBefore, bool ContinuesAfter);

/// <summary>One date of the grid: its visible rows, the keys behind "+N more", and the day panel's list.</summary>
public sealed record FdyCalendarDay(string Date, bool InMonth, bool Today, IReadOnlyList<FdyCalendarRow> Rows,
    IReadOnlyList<string> Hidden, IReadOnlyList<string> All);

public sealed record FdyCalendarWeek(IReadOnlyList<FdyCalendarDay> Days);

public sealed record FdyCalendarMonth(IReadOnlyList<FdyCalendarWeek> Weeks);

public sealed record FdyAgendaItem(string Key, int Part, int Parts);

public sealed record FdyAgendaDay(string Date, IReadOnlyList<FdyAgendaItem> Items);

/// <summary>
/// The event calendar's layout, case for case with adapters/core/calendar-layout.js on test/fixtures/calendar.
/// Dates are day numbers (<see cref="DateOnly.DayNumber"/>), never a <see cref="DateTime"/> in some zone, so the
/// server's zone cannot move an event.
/// </summary>
public static class FdyCalendarLayout
{
    private const long DayMs = 86_400_000L;
    private static readonly Regex DateRe = new("^([0-9]{4})-([0-9]{2})-([0-9]{2})$", RegexOptions.CultureInvariant);
    private static readonly Regex WallRe = new("^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\\.([0-9]{1,9}))?)?$", RegexOptions.CultureInvariant);
    private static readonly Regex ZoneRe = new("T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})$", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase);
    private static readonly Regex MonthRe = new("^([0-9]{4})-([0-9]{2})$", RegexOptions.CultureInvariant);
    private static readonly FdyCalendarRow Spacer = new(FdyCalendarRowKind.Spacer, null, 0, false, false);

    private sealed record Item(string Key, bool AllDay, long StartDay, long LastDay, long At);

    private static int Num(Group g) => int.Parse(g.Value, NumberStyles.None, CultureInfo.InvariantCulture);

    private static long? DayOf(int y, int m, int d)
    {
        if (y < 1000 || m < 1 || m > 12 || d < 1 || d > DateTime.DaysInMonth(y, m)) return null;
        return new DateOnly(y, m, d).DayNumber;
    }

    private static string IsoOf(long day) => DateOnly.FromDayNumber((int)day).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static long? DayNumber(string? iso)
    {
        var m = iso is null ? null : DateRe.Match(iso);
        return m is { Success: true } ? DayOf(Num(m.Groups[1]), Num(m.Groups[2]), Num(m.Groups[3])) : null;
    }

    private static ArgumentException Refuse(string key, string field, string value, string why)
        => new($"calendar: event \"{key}\" {field} \"{value}\" {why}");

    private static long ReadDay(string key, string field, string value)
    {
        if (value.Contains('T')) throw Refuse(key, field, value, "is not a date: an all-day event takes YYYY-MM-DD, without a time.");
        return DayNumber(value) ?? throw Refuse(key, field, value, "is not a valid YYYY-MM-DD date.");
    }

    private static long ReadWall(string key, string field, string value)
    {
        if (ZoneRe.IsMatch(value)) throw Refuse(key, field, value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
        if (DateRe.IsMatch(value)) throw Refuse(key, field, value, "has no time: a timed event takes YYYY-MM-DDTHH:mm.");
        var m = WallRe.Match(value);
        var day = m.Success ? DayOf(Num(m.Groups[1]), Num(m.Groups[2]), Num(m.Groups[3])) : null;
        var h = m.Success ? Num(m.Groups[4]) : 0;
        var min = m.Success ? Num(m.Groups[5]) : 0;
        var s = m.Success && m.Groups[6].Success ? Num(m.Groups[6]) : 0;
        if (day is null || h > 23 || min > 59 || s > 59) throw Refuse(key, field, value, "is not a valid YYYY-MM-DDTHH:mm time.");
        var ms = m.Groups[7].Success ? int.Parse((m.Groups[7].Value + "00")[..3], NumberStyles.None, CultureInfo.InvariantCulture) : 0;
        return day.Value * DayMs + h * 3_600_000L + min * 60_000L + s * 1000L + ms;
    }

    private static Item ReadEntry(FdyCalendarEntry e)
    {
        if (string.IsNullOrEmpty(e.Key)) throw new ArgumentException("calendar: every event needs a non-empty string key.");
        if (e.AllDay)
        {
            var startDay = ReadDay(e.Key, "start", e.Start);
            var lastDay = e.End is null ? startDay : ReadDay(e.Key, "end", e.End);
            if (lastDay < startDay) throw new ArgumentException($"calendar: event \"{e.Key}\" ends ({e.End}) before it starts ({e.Start}).");
            return new Item(e.Key, true, startDay, lastDay, startDay * DayMs);
        }
        var at = ReadWall(e.Key, "start", e.Start);
        var endAt = e.End is null ? at : ReadWall(e.Key, "end", e.End);
        if (endAt < at) throw new ArgumentException($"calendar: event \"{e.Key}\" ends ({e.End}) before it starts ({e.Start}).");
        var first = at / DayMs;
        return new Item(e.Key, false, first, endAt == at ? first : (endAt - 1) / DayMs, at);
    }

    private static List<Item> ReadAll(IReadOnlyList<FdyCalendarEntry> entries)
    {
        ArgumentNullException.ThrowIfNull(entries);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var items = new List<Item>(entries.Count);
        foreach (var e in entries)
        {
            var item = ReadEntry(e);
            if (!seen.Add(item.Key)) throw new ArgumentException($"calendar: two events share the key \"{item.Key}\".");
            items.Add(item);
        }
        return items;
    }

    private static int ByMulti(Item a, Item b)
    {
        if (a.StartDay != b.StartDay) return a.StartDay.CompareTo(b.StartDay);
        var spanA = a.LastDay - a.StartDay;
        var spanB = b.LastDay - b.StartDay;
        if (spanA != spanB) return spanB.CompareTo(spanA);
        if (a.AllDay != b.AllDay) return a.AllDay ? -1 : 1;
        if (a.At != b.At) return a.At.CompareTo(b.At);
        return string.CompareOrdinal(a.Key, b.Key);
    }

    private static int BySingle(Item a, Item b)
    {
        if (a.AllDay != b.AllDay) return a.AllDay ? -1 : 1;
        if (a.At != b.At) return a.At.CompareTo(b.At);
        return string.CompareOrdinal(a.Key, b.Key);
    }

    private static int ByAt(Item a, Item b) => a.At != b.At ? a.At.CompareTo(b.At) : string.CompareOrdinal(a.Key, b.Key);

    private static List<Item> DayOrder(IEnumerable<Item> items, long d)
    {
        var on = items.Where(x => x.StartDay <= d && x.LastDay >= d).ToList();
        var early = on.Where(x => x.AllDay || x.StartDay < d).ToList();
        early.Sort(ByAt);
        var timed = on.Where(x => !x.AllDay && x.StartDay == d).ToList();
        timed.Sort(ByAt);
        early.AddRange(timed);
        return early;
    }

    private static FdyCalendarWeek LayoutWeek(List<Item> items, long ws, long first, long last, long? today, int max)
    {
        var we = ws + 6;
        var covering = items.Where(x => x.StartDay <= we && x.LastDay >= ws).ToList();
        var multi = covering.Where(x => x.LastDay > x.StartDay).ToList();
        multi.Sort(ByMulti);
        var single = covering.Where(x => x.LastDay == x.StartDay).ToList();
        single.Sort(BySingle);
        var lanes = Enumerable.Range(0, 7).Select(_ => new List<Item?>()).ToArray();
        bool Taken(int c, int lane) => lane < lanes[c].Count && lanes[c][lane] is not null;
        void Put(int c, int lane, Item x)
        {
            while (lanes[c].Count <= lane) lanes[c].Add(null);
            lanes[c][lane] = x;
        }
        var placed = new List<(Item Item, int C0, int C1, int Lane)>();
        foreach (var x in multi)
        {
            var c0 = (int)(Math.Max(x.StartDay, ws) - ws);
            var c1 = (int)(Math.Min(x.LastDay, we) - ws);
            var lane = 0;
            while (Enumerable.Range(c0, c1 - c0 + 1).Any(c => Taken(c, lane))) lane++;
            for (var c = c0; c <= c1; c++) Put(c, lane, x);
            placed.Add((x, c0, c1, lane));
        }
        foreach (var x in single)
        {
            var c = (int)(x.StartDay - ws);
            var lane = 0;
            while (Taken(c, lane)) lane++;
            Put(c, lane, x);
            placed.Add((x, c, c, lane));
        }
        var visible = lanes.Select(col => col.Count <= max ? col.Count : max - 1).ToArray();
        var rows = visible.Select(n => Enumerable.Repeat(Spacer, n).ToList()).ToArray();
        foreach (var p in placed)
        {
            var c = p.C0;
            while (c <= p.C1)
            {
                if (p.Lane >= visible[c]) { c++; continue; }
                var end = c;
                while (end + 1 <= p.C1 && p.Lane < visible[end + 1]) end++;
                rows[c][p.Lane] = new FdyCalendarRow(FdyCalendarRowKind.Event, p.Item.Key, end - c + 1,
                    p.Item.StartDay < ws + c, p.Item.LastDay > ws + end);
                c = end + 1;
            }
        }
        var days = new List<FdyCalendarDay>(7);
        for (var c = 0; c < 7; c++)
        {
            var d = ws + c;
            var hidden = new List<string>();
            for (var lane = visible[c]; lane < lanes[c].Count; lane++) if (lanes[c][lane] is { } x) hidden.Add(x.Key);
            days.Add(new FdyCalendarDay(IsoOf(d), d >= first && d <= last, today == d, rows[c], hidden,
                DayOrder(covering, d).Select(x => x.Key).ToList()));
        }
        return new FdyCalendarWeek(days);
    }

    /// <summary>The weeks of one month, laid out.</summary>
    /// <exception cref="ArgumentException">An event does not parse; the message names its key.</exception>
    /// <exception cref="ArgumentOutOfRangeException">A malformed month or today, or maxPerDay below 2.</exception>
    public static FdyCalendarMonth LayoutMonth(IReadOnlyList<FdyCalendarEntry> entries, string month, FdyWeekStart weekStart, int maxPerDay, string? today)
    {
        var m = MonthRe.Match(month ?? "");
        var first = m.Success ? DayOf(Num(m.Groups[1]), Num(m.Groups[2]), 1) : null;
        if (first is null) throw new ArgumentOutOfRangeException(nameof(month), month, $"layoutMonth: month must be YYYY-MM, got \"{month}\".");
        if (maxPerDay < 2) throw new ArgumentOutOfRangeException(nameof(maxPerDay), maxPerDay, "layoutMonth: maxPerDay must be an integer of at least 2.");
        long? todayDay = null;
        if (today is not null)
        {
            todayDay = DayNumber(today) ?? throw new ArgumentOutOfRangeException(nameof(today), today, $"layoutMonth: today must be YYYY-MM-DD, got \"{today}\".");
        }
        var items = ReadAll(entries);
        var y = Num(m.Groups[1]);
        var mo = Num(m.Groups[2]);
        long last = DayOf(y, mo, DateTime.DaysInMonth(y, mo))!.Value;
        long Lead(long d)
        {
            var wd = (int)DateOnly.FromDayNumber((int)d).DayOfWeek;
            return weekStart == FdyWeekStart.Monday ? (wd + 6) % 7 : wd;
        }
        var weeks = new List<FdyCalendarWeek>();
        for (var ws = first.Value - Lead(first.Value); ws <= last + 6 - Lead(last); ws += 7)
        {
            weeks.Add(LayoutWeek(items, ws, first.Value, last, todayDay, maxPerDay));
        }
        return new FdyCalendarMonth(weeks);
    }

    /// <summary>Every date from <paramref name="from"/> to <paramref name="to"/> (inclusive) that has events.</summary>
    /// <exception cref="ArgumentException">An event does not parse.</exception>
    /// <exception cref="ArgumentOutOfRangeException">A malformed bound, or to before from.</exception>
    public static IReadOnlyList<FdyAgendaDay> AgendaDays(IReadOnlyList<FdyCalendarEntry> entries, string from, string to)
    {
        var f = DayNumber(from);
        var t = DayNumber(to);
        if (f is null || t is null || t < f) throw new ArgumentOutOfRangeException(nameof(from), $"{from}..{to}", "agendaDays: from and to must be YYYY-MM-DD with from <= to.");
        var items = ReadAll(entries);
        var output = new List<FdyAgendaDay>();
        for (var d = f.Value; d <= t.Value; d++)
        {
            var list = DayOrder(items, d);
            if (list.Count == 0) continue;
            output.Add(new FdyAgendaDay(IsoOf(d), list.Select(x => new FdyAgendaItem(x.Key, (int)(d - x.StartDay + 1), (int)(x.LastDay - x.StartDay + 1))).ToList()));
        }
        return output;
    }
}
```

Note the JS core validates options before entries and so does this mirror; keep that order so a case's error type agrees in both.

- [ ] **Step 5: Run the tests**

Run: `dotnet test test/blazor -v quiet --nologo --filter FdyCalendarLayoutTests && npm run test:blazor`
Expected: every non-`jsOnly` case passes (22 theory rows plus the fact); the whole Blazor suite stays green.

- [ ] **Step 6: Commit**

```bash
git add adapters/blazor/FdyCalendarLayout.cs test/blazor/FdyCalendarLayoutTests.cs test/blazor/Freeday.Blazor.Tests.csproj
git commit -m "feat(calendar): C# mirror of the layout core

FdyCalendarLayout runs the same fixtures and golden output as the JS
core, so the two cannot drift.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Stylesheet, renderer and kit strings

**Files:**
- Create: `src/components/calendar.css`
- Create: `src/freeday-calendar.js`
- Modify: `src/freeday-unhydrated.js` (registry row), `test/docs.test.mjs` (the `#006` TEXT table expectation), `COMPONENTS.md` (one stub heading so the stylesheet gate passes; Task 7 fills it)
- Create: `browser/calendar.mjs`, `browser/fixtures/vanilla-calendar.html`
- Modify: `package.json` (`test:browser`: add `browser/calendar.mjs` after `browser/kanban-lanes.mjs`)

**Interfaces:**
- Consumes: `window.FreedayCalendarLayout` (`layoutMonth`, `agendaDays`, `isoOf`, `dayNumber`, `DAY_MS`) from Task 2; `window.FreedayPopover.attach` (Task 5 uses it).
- Produces: `window.FreedayCalendar = { render, init, initAll, openDay, closeDay }` (`openDay`/`closeDay` are completed in Task 5); the markup contract of spec §5 plus two kit-owned parts noted below; the per-root state `state.get(root)` = `{ active, pending, open, inside, mark }`; helpers `paint(root)`, `restoreFocus(root, mark)`, `markOf(node, root)`, `focusDate(root, iso, viaNavigation)`, `navigate(root, month, view, reason)` that Task 5 wires to input.

**Spec clarifications this task applies (record them in the spec in Task 7):**
1. A day with no events renders no panel; `fdy-calendar-day` still fires for it, and its default does nothing.
2. Two more kit-owned parts, rendered empty by every stack: `<span class="fdy-calendar__dots" aria-hidden="true"></span>` in each day cell (the phone dots, filled from the panel's levels) and `<span class="fdy-calendar__part"></span>` inside an agenda event's `__open` when it has `data-parts` (filled with "Day 2 of 3").
3. Focus is also restored to the toolbar control that had it (Previous, Next, Today, a view button), so repeated Next presses keep focus.

- [ ] **Step 1: Write the fixture**

Create `browser/fixtures/vanilla-calendar.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday, event calendar, raw path</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<!-- ?nopopover: a browser without the Popover API (Safari before 17), removed before the kit reads it. -->
<script>if (location.search === '?nopopover') { delete HTMLElement.prototype.showPopover; delete HTMLElement.prototype.hidePopover; }</script>
<script src="../../dist/freeday.js" defer></script>
</head>
<body>
<div id="cal"></div>
<script>
  window.log = [];
  window.EVENTS = [
    { key: 'cuti', title: 'Ani on leave', start: '2026-12-03', end: '2026-12-05', level: 'warning' },
    { key: 'proyek', title: 'Warehouse move', start: '2026-12-06', end: '2026-12-09', level: 'info' },
    { key: 'rapat', title: 'Standup', start: '2026-12-03T09:00', end: '2026-12-03T10:00' },
    { key: 'audit', title: 'Stock audit', start: '2026-12-03T13:30', end: '2026-12-03T15:00', level: 'danger' },
    { key: 'demo', title: 'Vendor demo', start: '2026-12-03T16:00' },
    { key: 'malam', title: 'Night shift', start: '2026-12-10T22:00', end: '2026-12-11T02:00' },
    { key: 'libur', title: 'Christmas', start: '2026-12-25', level: 'success' },
    { key: 'tahun', title: 'Year end', start: '2026-12-31', end: '2027-01-01' }
  ];
  document.addEventListener('DOMContentLoaded', function () {
    var cal = document.getElementById('cal');
    ['fdy-calendar-navigate', 'fdy-calendar-day', 'fdy-calendar-open'].forEach(function (type) {
      cal.addEventListener(type, function (e) { window.log.push({ type: type, detail: e.detail }); });
    });
    FreedayCalendar.render(cal, window.EVENTS, { month: '2026-12', today: '2026-12-05' });
    window.ready = true;
  });
</script>
</body>
</html>
```

- [ ] **Step 2: Write the failing browser tests**

Create `browser/calendar.mjs`:

```js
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
```

- [ ] **Step 3: Register and run to verify failure**

Add `browser/calendar.mjs` to `test:browser` in `package.json` right after `browser/kanban-lanes.mjs`.

Run: `export CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" && node --test browser/calendar.mjs`
Expected: FAIL, `FreedayCalendar is not defined` (the `waitFor` times out).

- [ ] **Step 4: Write the stylesheet**

Create `src/components/calendar.css`:

```css
/* Freeday. Event calendar (spec docs/superpowers/specs/2026-12-05-event-calendar-design.md). A month grid whose
 * multi-day bars overlap the next cells, so two rules hold here: a day cell never forms a stacking context (no
 * z-index, transform, opacity or filter) and nothing clips (overflow stays visible). A bar is a positioned row with
 * z-index 1, as wide as `span` cells plus the borders between them; every cell carries the same start border so
 * that arithmetic is exact. freeday-calendar.js renders and drives it. */
.fdy-calendar{
  --_fdy-calendar-row:var(--fdy-calendar-row-h,var(--space-5));
  display:flex;flex-direction:column;gap:var(--space-3);color:var(--color-text);
}
.fdy-calendar__toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2);}
.fdy-calendar__title{order:-1;flex:1 1 12rem;margin:0;font-size:var(--text-lg);font-weight:var(--weight-semibold);}

/* Month grid */
.fdy-calendar__month{border:var(--bw) solid var(--color-border);border-inline-start:0;border-radius:var(--radius-lg);}
.fdy-calendar__weekdays,.fdy-calendar__week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));}
.fdy-calendar__weekday{
  padding:var(--space-2) var(--space-1);border-inline-start:var(--bw) solid var(--color-border);
  font-size:var(--text-xs);font-weight:var(--weight-semibold);color:var(--color-text-muted);text-align:center;
}
.fdy-calendar__weekday abbr{text-decoration:none;}
.fdy-calendar__weekday:first-child{border-start-start-radius:var(--radius-lg);}
.fdy-calendar__weekday:last-child{border-start-end-radius:var(--radius-lg);}
.fdy-calendar__week{border-top:var(--bw) solid var(--color-border);}
.fdy-calendar__day{
  position:relative;min-width:0;box-sizing:border-box;
  min-height:var(--fdy-calendar-day-h,calc(var(--space-6) + 3 * var(--_fdy-calendar-row) + 2 * var(--space-2)));
  padding-block:var(--space-1);border-inline-start:var(--bw) solid var(--color-border);
}
.fdy-calendar__week:last-child .fdy-calendar__day:first-child{border-end-start-radius:var(--radius-lg);}
.fdy-calendar__week:last-child .fdy-calendar__day:last-child{border-end-end-radius:var(--radius-lg);}
.fdy-calendar__day[data-outside]{background:var(--color-surface-2);color:var(--color-text-muted);}
.fdy-calendar__date{
  display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;
  min-width:var(--space-6);height:var(--space-6);margin-inline-start:var(--space-1);padding:0 var(--space-1);
  border:0;border-radius:var(--radius-full);background:transparent;color:inherit;
  font:inherit;font-size:var(--text-sm);font-variant-numeric:tabular-nums;cursor:pointer;
}
.fdy-calendar__date:hover{background:var(--color-surface-3);}
.fdy-calendar__day[data-today] .fdy-calendar__date{background:var(--color-primary);color:var(--color-on-primary);font-weight:var(--weight-semibold);}

/* Rows: one lane per row, bars across cells */
.fdy-calendar__rows{display:grid;grid-auto-rows:var(--_fdy-calendar-row);row-gap:calc(2 * var(--bw));margin:var(--space-1) 0 0;padding:0;list-style:none;}
.fdy-calendar__spacer{min-width:0;}
.fdy-calendar__event{
  --_fdy-calendar-soft:var(--color-surface-3);--_fdy-calendar-strong:var(--color-text);--_fdy-calendar-dot:var(--color-text-subtle);
  position:relative;min-width:0;
}
.fdy-calendar__event--success{--_fdy-calendar-soft:var(--color-success-soft);--_fdy-calendar-strong:var(--color-success-strong);--_fdy-calendar-dot:var(--color-success);}
.fdy-calendar__event--warning{--_fdy-calendar-soft:var(--color-warning-soft);--_fdy-calendar-strong:var(--color-warning-strong);--_fdy-calendar-dot:var(--color-warning);}
.fdy-calendar__event--danger{--_fdy-calendar-soft:var(--color-danger-soft);--_fdy-calendar-strong:var(--color-danger-strong);--_fdy-calendar-dot:var(--color-danger);}
.fdy-calendar__event--info{--_fdy-calendar-soft:var(--color-info-soft);--_fdy-calendar-strong:var(--color-info-strong);--_fdy-calendar-dot:var(--color-info);}
.fdy-calendar__rows .fdy-calendar__event{--_fdy-calendar-s:var(--space-1);--_fdy-calendar-e:var(--space-1);}
.fdy-calendar__rows .fdy-calendar__event[data-span]{z-index:1;width:calc(var(--fdy-calendar-span) * 100% + (var(--fdy-calendar-span) - 1) * var(--bw));}
.fdy-calendar__rows [data-continues-before]{--_fdy-calendar-s:calc(0 * var(--space-1));}
.fdy-calendar__rows [data-continues-after]{--_fdy-calendar-e:calc(0 * var(--space-1));}
.fdy-calendar__open{
  display:flex;align-items:center;gap:var(--space-1);box-sizing:border-box;width:100%;min-width:0;margin:0;
  padding:0 var(--space-1);border:0;border-radius:var(--radius-sm);background:transparent;color:var(--color-text);
  font:inherit;font-size:var(--text-xs);text-align:start;cursor:pointer;
}
.fdy-calendar__rows .fdy-calendar__open{
  width:calc(100% - var(--_fdy-calendar-s) - var(--_fdy-calendar-e));height:100%;
  margin-inline:var(--_fdy-calendar-s) var(--_fdy-calendar-e);
}
.fdy-calendar__rows .fdy-calendar__open:hover{background:var(--color-surface-3);}
/* All-day events and every run of a multi-date event: a soft fill with strong text. */
.fdy-calendar__rows [data-all-day] > .fdy-calendar__open,
.fdy-calendar__rows [data-span] > .fdy-calendar__open,
.fdy-calendar__rows [data-continues-before] > .fdy-calendar__open,
.fdy-calendar__rows [data-continues-after] > .fdy-calendar__open{background:var(--_fdy-calendar-soft);color:var(--_fdy-calendar-strong);font-weight:var(--weight-medium);}
.fdy-calendar__rows [data-continues-before] > .fdy-calendar__open{border-start-start-radius:0;border-end-start-radius:0;}
.fdy-calendar__rows [data-continues-after] > .fdy-calendar__open{border-start-end-radius:0;border-end-end-radius:0;}
/* A timed event on one date: dot, time, title. */
.fdy-calendar__rows .fdy-calendar__event:not([data-all-day]):not([data-span]):not([data-continues-before]):not([data-continues-after]) > .fdy-calendar__open::before,
.fdy-calendar__list .fdy-calendar__open::before{
  content:"";flex:none;width:var(--space-2);height:var(--space-2);border-radius:var(--radius-full);background:var(--_fdy-calendar-dot);
}
.fdy-calendar__time{flex:none;font-variant-numeric:tabular-nums;font-weight:var(--weight-semibold);}
.fdy-calendar__label{position:relative;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.fdy-calendar__more{
  display:block;box-sizing:border-box;height:var(--_fdy-calendar-row);margin:calc(2 * var(--bw)) var(--space-1) 0;padding:0 var(--space-1);
  border:0;border-radius:var(--radius-sm);background:transparent;color:var(--color-text-muted);
  font:inherit;font-size:var(--text-xs);font-weight:var(--weight-semibold);cursor:pointer;
}
.fdy-calendar__more:hover{background:var(--color-surface-3);color:var(--color-text);}
.fdy-calendar__dots{display:none;}

/* Day panel (placed by FreedayPopover.attach; .fdy-popover paints the surface) */
.fdy-calendar__panel{width:min(var(--fdy-calendar-panel-w,18rem),calc(100vw - 2 * var(--space-4)));max-height:min(24rem,70vh);overflow:auto;padding:var(--space-3);}
.fdy-calendar__panel-title{margin:0 0 var(--space-2);font-size:var(--text-sm);font-weight:var(--weight-semibold);}

/* Lists: the day panel and the agenda */
.fdy-calendar__list{display:grid;gap:var(--space-1);margin:0;padding:0;list-style:none;}
.fdy-calendar__list .fdy-calendar__open{min-height:var(--control-h);padding:var(--space-1) var(--space-2);border-radius:var(--radius-md);font-size:var(--text-sm);}
.fdy-calendar__list .fdy-calendar__open:hover{background:var(--color-surface-3);}
.fdy-calendar__list .fdy-calendar__time{color:var(--color-text-muted);font-weight:var(--weight-regular);}
.fdy-calendar__part{flex:none;margin-inline-start:auto;color:var(--color-text-muted);font-size:var(--text-xs);}

/* Agenda */
.fdy-calendar__agenda{display:grid;gap:var(--space-4);}
.fdy-calendar__agenda-date{margin:0 0 var(--space-2);font-size:var(--text-sm);font-weight:var(--weight-semibold);color:var(--color-text-muted);}

/* Phone: dates and level dots; the whole cell opens the day panel. */
@media (max-width:599.98px){
  .fdy-calendar__day{min-height:var(--fdy-calendar-day-h,calc(var(--space-6) + var(--space-5)));cursor:pointer;}
  .fdy-calendar__rows,.fdy-calendar__more{display:none;}
  .fdy-calendar__dots{display:flex;justify-content:center;gap:calc(2 * var(--bw));margin-top:var(--space-1);}
  .fdy-calendar__date{display:flex;margin-inline:auto;}
  .fdy-calendar__weekday{padding-inline:0;}
}
.fdy-calendar__dot{width:calc(var(--space-1) + 2 * var(--bw));height:calc(var(--space-1) + 2 * var(--bw));border-radius:var(--radius-full);background:var(--color-text-subtle);}
.fdy-calendar__dot--success{background:var(--color-success);}
.fdy-calendar__dot--warning{background:var(--color-warning);}
.fdy-calendar__dot--danger{background:var(--color-danger);}
.fdy-calendar__dot--info{background:var(--color-info);}
```

- [ ] **Step 5: Write the enhancer (render, paint, init)**

Create `src/freeday-calendar.js`:

```js
/* Freeday, event calendar (optional, zero-dependency; spec docs/superpowers/specs/2026-12-05-event-calendar-design.md).
 *
 * FreedayCalendar.render(el, events, opts) draws a month or an agenda from the layout core
 * (window.FreedayCalendarLayout, generated from adapters/core/calendar-layout.js). init(el) adds behaviour to markup
 * any stack drew: it fills every kit string (title, weekday names, date labels, "+N more", times, parts, phone dots)
 * and drives the keyboard grid, the day panel, navigation and opening an event. The kit never changes events: an app
 * that loads per month listens to fdy-calendar-navigate and calls render again.
 *
 * Dates are YYYY-MM-DD strings handled as day numbers, and times are formatted from dates built in UTC with
 * timeZone 'utc', so the browser's zone never moves anything. The one exception is the default "today", which is the
 * viewer's own date on purpose.
 *
 * Needs freeday-popover.js (the day panel) and, for render, freeday-calendar-layout.js.
 * Exposes window.FreedayCalendar { render, init, initAll, openDay, closeDay }.
 */
(function () {
  'use strict';

  /* User-facing strings. English by default; every one overridable on the calendar root with
   * data-fdy-text-<key> (kebab-case), so an app in another language never forks this file. */
  var TEXT = {
    previous: 'Previous month',
    next: 'Next month',
    today: 'Today',
    views: 'View',
    month: 'Month',
    agenda: 'Agenda',
    more: '+{count} more',
    dateOne: '{date}, 1 event',
    dateMany: '{date}, {count} events',
    part: 'Day {part} of {parts}',
    empty: 'No events this month'
  };
  /* Kebab-cased for the lookup, see the note in freeday-upload.js. */
  function textAttr(root, key) {
    if (!root || !root.getAttribute) return null;
    var kebab = root.getAttribute('data-fdy-text-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    return kebab != null && kebab !== '' ? kebab : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key, vars) {
    var custom = textAttr(root, key);
    var s = custom != null && custom !== '' ? custom : TEXT[key];
    for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  var ROOT = '[data-fdy-calendar]';
  var LEVELS = ['success', 'warning', 'danger', 'info'];
  var LOCALE = document.documentElement.getAttribute('lang') || 'en';
  var DAY_MS = 86400000;
  var fmtTitle = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'utc' });
  var fmtFull = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'utc' });
  var fmtWeekdayShort = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', timeZone: 'utc' });
  var fmtWeekdayLong = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', timeZone: 'utc' });
  var fmtTime = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: 'utc' });
  var MONDAY = Date.UTC(2024, 0, 1) / DAY_MS; // a known Monday

  var state = new WeakMap();
  var store = new WeakMap();
  var seq = 0;

  function need(name) {
    var api = window[name];
    if (!api) throw new TypeError('FreedayCalendar needs ' + name + ': load freeday.js, or freeday-calendar-layout.js and freeday-popover.js.');
    return api;
  }
  function q(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
  function dayNum(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS; }
  function isoDay(n) { var c = new Date(n * DAY_MS); return pad(c.getUTCFullYear(), 4) + '-' + pad(c.getUTCMonth() + 1, 2) + '-' + pad(c.getUTCDate(), 2); }
  function utc(iso) { return new Date(dayNum(iso) * DAY_MS); }
  function addMonths(month, n) {
    var c = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1));
    return pad(c.getUTCFullYear(), 4) + '-' + pad(c.getUTCMonth() + 1, 2);
  }
  function lastOfMonth(month) { return isoDay(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 1) / DAY_MS - 1); }
  /* The viewer's own date: the only place the browser's zone is read, deliberately. */
  function localToday() { var d = new Date(); return pad(d.getFullYear(), 4) + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
  function setText(node, s) { if (node.textContent !== s) node.textContent = s; }
  function setAttr(node, name, value) { if (node.getAttribute(name) !== value) node.setAttribute(name, value); }
  function ensureId(node) { if (!node.id) node.id = 'fdy-calendar-' + (++seq); return node.id; }
  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }
  function chevron(points) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    var path = document.createElementNS(NS, 'polyline');
    path.setAttribute('points', points);
    svg.appendChild(path);
    return svg;
  }

  /* ---------- render: markup from the layout core ---------- */

  function eventItem(ev, o, tabbable) {
    var level = ev.level == null ? null : ev.level;
    if (level !== null && LEVELS.indexOf(level) === -1) throw new TypeError('FreedayCalendar.render: event "' + ev.key + '" has level ' + JSON.stringify(level) + '; use success, warning, danger, info or none.');
    var allDay = ev.allDay == null ? String(ev.start).indexOf('T') === -1 : !!ev.allDay;
    var li = el('li', 'fdy-calendar__event' + (level ? ' fdy-calendar__event--' + level : ''), { 'data-key': ev.key });
    if (allDay) li.setAttribute('data-all-day', '');
    if (ev.locked) li.setAttribute('data-locked', '');
    var btn = el('button', 'fdy-calendar__open', { type: 'button' });
    if (!tabbable) btn.setAttribute('tabindex', '-1');
    if (!allDay) btn.appendChild(el('time', 'fdy-calendar__time', { datetime: String(ev.start).slice(11, 16) }));
    var label = el('span', 'fdy-calendar__label');
    if (o.renderEvent) o.renderEvent(ev, label);
    else label.textContent = ev.title == null ? ev.key : String(ev.title);
    btn.appendChild(label);
    li.appendChild(btn);
    return li;
  }

  function toolbar(view) {
    var bar = el('div', 'fdy-calendar__toolbar');
    bar.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev', { type: 'button' }));
    bar.appendChild(el('button', 'fdy-btn fdy-calendar__today', { type: 'button' }));
    bar.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next', { type: 'button' }));
    bar.appendChild(el('h2', 'fdy-calendar__title'));
    var views = el('div', 'fdy-btn-group fdy-calendar__views', { role: 'group' });
    ['month', 'agenda'].forEach(function (v) {
      views.appendChild(el('button', 'fdy-btn', { type: 'button', 'data-view': v, 'aria-pressed': String(v === view) }));
    });
    bar.appendChild(views);
    return bar;
  }

  function monthView(result, byKey, o) {
    var grid = el('div', 'fdy-calendar__month', { role: 'grid' });
    var head = el('div', 'fdy-calendar__weekdays', { role: 'row' });
    (o.weekStart === 'monday' ? [1, 2, 3, 4, 5, 6, 7] : [7, 1, 2, 3, 4, 5, 6]).forEach(function (w) {
      head.appendChild(el('div', 'fdy-calendar__weekday', { role: 'columnheader', 'data-weekday': String(w) }));
    });
    grid.appendChild(head);
    result.weeks.forEach(function (week) {
      var row = el('div', 'fdy-calendar__week', { role: 'row' });
      week.days.forEach(function (day) {
        var cell = el('div', 'fdy-calendar__day', { role: 'gridcell', 'data-date': day.date });
        if (!day.inMonth) cell.setAttribute('data-outside', '');
        if (day.today) cell.setAttribute('data-today', '');
        var date = el('button', 'fdy-calendar__date', { type: 'button', tabindex: '-1', 'data-count': String(day.all.length) });
        date.textContent = String(+day.date.slice(8, 10));
        cell.appendChild(date);
        var rows = el('ul', 'fdy-calendar__rows');
        day.rows.forEach(function (r) {
          if (r.kind === 'spacer') { rows.appendChild(el('li', 'fdy-calendar__spacer', { 'aria-hidden': 'true' })); return; }
          var li = eventItem(byKey[r.key], o, false);
          if (r.span > 1) { li.setAttribute('data-span', String(r.span)); li.style.setProperty('--fdy-calendar-span', String(r.span)); }
          if (r.continuesBefore) li.setAttribute('data-continues-before', '');
          if (r.continuesAfter) li.setAttribute('data-continues-after', '');
          rows.appendChild(li);
        });
        cell.appendChild(rows);
        if (day.hidden.length > 0) cell.appendChild(el('button', 'fdy-calendar__more', { type: 'button', tabindex: '-1', 'data-count': String(day.hidden.length) }));
        cell.appendChild(el('span', 'fdy-calendar__dots', { 'aria-hidden': 'true' }));
        if (day.all.length > 0) {
          var panel = el('div', 'fdy-popover fdy-calendar__panel', { role: 'dialog', hidden: '' });
          panel.appendChild(el('h3', 'fdy-calendar__panel-title'));
          var list = el('ul', 'fdy-calendar__list');
          day.all.forEach(function (k) { list.appendChild(eventItem(byKey[k], o, true)); });
          panel.appendChild(list);
          cell.appendChild(panel);
        }
        row.appendChild(cell);
      });
      grid.appendChild(row);
    });
    return grid;
  }

  function agendaView(days, byKey, o) {
    var wrap = el('div', 'fdy-calendar__agenda');
    if (days.length === 0) {
      var st = el('div', 'fdy-state fdy-calendar__empty');
      st.appendChild(el('p', 'fdy-state__title'));
      wrap.appendChild(st);
      return wrap;
    }
    days.forEach(function (d) {
      var sec = el('section', 'fdy-calendar__agenda-day', { 'data-date': d.date });
      sec.appendChild(el('h3', 'fdy-calendar__agenda-date'));
      var list = el('ul', 'fdy-calendar__list');
      d.items.forEach(function (it) {
        var li = eventItem(byKey[it.key], o, true);
        if (it.parts > 1) {
          li.setAttribute('data-part', String(it.part));
          li.setAttribute('data-parts', String(it.parts));
          li.querySelector('.fdy-calendar__open').appendChild(el('span', 'fdy-calendar__part'));
        }
        list.appendChild(li);
      });
      sec.appendChild(list);
      wrap.appendChild(sec);
    });
    return wrap;
  }

  function render(root, events, opts) {
    if (!root || root.nodeType !== 1) throw new TypeError('FreedayCalendar.render: el must be an element.');
    if (!Array.isArray(events)) throw new TypeError('FreedayCalendar.render: events must be an array.');
    if (!opts || typeof opts.month !== 'string') throw new TypeError('FreedayCalendar.render: opts.month (YYYY-MM) is required.');
    var o = {
      month: opts.month,
      view: opts.view == null ? 'month' : opts.view,
      weekStart: opts.weekStart == null ? 'monday' : opts.weekStart,
      maxPerDay: opts.maxPerDay == null ? 3 : opts.maxPerDay,
      today: opts.today == null ? localToday() : opts.today,
      renderEvent: typeof opts.renderEvent === 'function' ? opts.renderEvent : null
    };
    if (o.view !== 'month' && o.view !== 'agenda') throw new RangeError('FreedayCalendar.render: view must be month or agenda, got ' + JSON.stringify(o.view) + '.');
    var layout = need('FreedayCalendarLayout');
    var byKey = {};
    var entries = events.map(function (e) {
      byKey[e.key] = e;
      return { key: e.key, start: e.start, end: e.end == null ? null : e.end, allDay: e.allDay == null ? String(e.start).indexOf('T') === -1 : !!e.allDay };
    });
    /* Everything that can throw runs before the old content is touched. */
    var body = o.view === 'month'
      ? monthView(layout.layoutMonth(entries, { month: o.month, weekStart: o.weekStart, maxPerDay: o.maxPerDay, today: o.today }), byKey, o)
      : agendaView(layout.agendaDays(entries, { from: o.month + '-01', to: lastOfMonth(o.month) }), byKey, o);
    var bar = toolbar(o.view);
    var mark = markOf(document.activeElement, root);
    var s = state.get(root);
    if (s && s.open) hideDay(root);
    root.classList.add('fdy-calendar');
    root.setAttribute('data-fdy-calendar', '');
    root.setAttribute('data-month', o.month);
    root.setAttribute('data-view', o.view);
    root.setAttribute('data-today', o.today);
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(bar);
    root.appendChild(body);
    store.set(root, { events: events, opts: o });
    init(root);
    paint(root);
    /* A keyboard step into another month already chose where focus goes; the old mark must not undo it. */
    if (!applyPending(root) && mark) restoreFocus(root, mark);
  }

  /* ---------- paint: every kit string, idempotent (writes only what differs) ---------- */

  function dateLabel(root, iso, count) {
    var date = fmtFull.format(utc(iso));
    if (count === 0) return date;
    return count === 1 ? textOf(root, 'dateOne', { date: date }) : textOf(root, 'dateMany', { date: date, count: String(count) });
  }

  function paint(root) {
    var month = root.getAttribute('data-month');
    var title = root.querySelector('.fdy-calendar__title');
    if (title && month) { ensureId(title); setText(title, fmtTitle.format(utc(month + '-01'))); }
    q(root, '.fdy-calendar__prev').forEach(function (b) { setAttr(b, 'aria-label', textOf(root, 'previous')); if (!b.firstChild) b.appendChild(chevron('15 18 9 12 15 6')); });
    q(root, '.fdy-calendar__next').forEach(function (b) { setAttr(b, 'aria-label', textOf(root, 'next')); if (!b.firstChild) b.appendChild(chevron('9 18 15 12 9 6')); });
    q(root, '.fdy-calendar__today').forEach(function (b) { setText(b, textOf(root, 'today')); });
    q(root, '.fdy-calendar__views').forEach(function (g) { setAttr(g, 'aria-label', textOf(root, 'views')); });
    q(root, '.fdy-calendar__views [data-view]').forEach(function (b) {
      var v = b.getAttribute('data-view');
      setText(b, textOf(root, v === 'agenda' ? 'agenda' : 'month'));
      setAttr(b, 'aria-pressed', String(v === root.getAttribute('data-view')));
    });
    q(root, '.fdy-calendar__month').forEach(function (g) { if (title) setAttr(g, 'aria-labelledby', title.id); });
    q(root, '.fdy-calendar__weekdays [data-weekday]').forEach(function (h) {
      var d = new Date((MONDAY + (+h.getAttribute('data-weekday')) - 1) * DAY_MS);
      var abbr = h.querySelector('abbr');
      if (!abbr) { abbr = document.createElement('abbr'); h.appendChild(abbr); }
      setAttr(abbr, 'title', fmtWeekdayLong.format(d));
      setText(abbr, fmtWeekdayShort.format(d));
    });
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) {
      var iso = cell.getAttribute('data-date');
      var btn = cell.querySelector('.fdy-calendar__date');
      if (btn) {
        setAttr(btn, 'aria-label', dateLabel(root, iso, +(btn.getAttribute('data-count') || 0)));
        if (cell.hasAttribute('data-today')) setAttr(btn, 'aria-current', 'date');
        else if (btn.hasAttribute('aria-current')) btn.removeAttribute('aria-current');
      }
      var more = cell.querySelector('.fdy-calendar__more');
      if (more) setText(more, textOf(root, 'more', { count: more.getAttribute('data-count') || '0' }));
      var panel = cell.querySelector('.fdy-calendar__panel');
      if (panel) {
        var pt = panel.querySelector('.fdy-calendar__panel-title');
        if (pt) { setAttr(panel, 'aria-labelledby', ensureId(pt)); setText(pt, fmtFull.format(utc(iso))); }
      }
      var dots = cell.querySelector('.fdy-calendar__dots');
      if (dots) {
        var want = q(cell, '.fdy-calendar__panel [data-key]').slice(0, 3).map(function (li) {
          for (var i = 0; i < LEVELS.length; i++) if (li.classList.contains('fdy-calendar__event--' + LEVELS[i])) return 'fdy-calendar__dot fdy-calendar__dot--' + LEVELS[i];
          return 'fdy-calendar__dot';
        });
        var have = q(dots, '.fdy-calendar__dot').map(function (d) { return d.className; });
        if (want.join('|') !== have.join('|')) {
          while (dots.firstChild) dots.removeChild(dots.firstChild);
          want.forEach(function (cls) { dots.appendChild(el('span', cls)); });
        }
      }
    });
    q(root, '.fdy-calendar__agenda-day[data-date]').forEach(function (sec) {
      var h = sec.querySelector('.fdy-calendar__agenda-date');
      if (h) setText(h, fmtFull.format(utc(sec.getAttribute('data-date'))));
    });
    q(root, '.fdy-calendar__time[datetime]').forEach(function (t) {
      var v = t.getAttribute('datetime');
      setText(t, fmtTime.format(new Date(Date.UTC(2000, 0, 1, +v.slice(0, 2), +v.slice(3, 5)))));
    });
    q(root, '[data-parts] .fdy-calendar__part').forEach(function (p) {
      var li = p.closest('[data-parts]');
      setText(p, textOf(root, 'part', { part: li.getAttribute('data-part'), parts: li.getAttribute('data-parts') }));
    });
    q(root, '.fdy-calendar__empty .fdy-state__title').forEach(function (t) { setText(t, textOf(root, 'empty')); });
    rove(root);
  }

  /* One date button holds tabindex 0: the active date, else today in this month, else the month's first date. */
  function rove(root) {
    var dates = q(root, '.fdy-calendar__day[data-date] .fdy-calendar__date');
    if (dates.length === 0) return;
    var s = state.get(root);
    var pick = null;
    if (s && s.active) pick = root.querySelector('.fdy-calendar__day[data-date="' + s.active + '"] .fdy-calendar__date');
    if (!pick) pick = root.querySelector('.fdy-calendar__day[data-today]:not([data-outside]) .fdy-calendar__date');
    if (!pick) pick = root.querySelector('.fdy-calendar__day:not([data-outside]) .fdy-calendar__date');
    dates.forEach(function (b) { setAttr(b, 'tabindex', b === pick ? '0' : '-1'); });
  }

  /* ---------- focus by identity across renders ---------- */

  var CONTROLS = ['.fdy-calendar__prev', '.fdy-calendar__next', '.fdy-calendar__today'];

  function markOf(node, root) {
    if (!node || node === document.body || !root.contains(node)) return null;
    var view = node.closest('.fdy-calendar__views [data-view]');
    if (view) return { control: '.fdy-calendar__views [data-view="' + view.getAttribute('data-view') + '"]' };
    for (var i = 0; i < CONTROLS.length; i++) if (node.closest(CONTROLS[i])) return { control: CONTROLS[i] };
    var dated = node.closest('[data-date]');
    var li = node.closest('.fdy-calendar__event[data-key]');
    var inPanel = !!node.closest('.fdy-calendar__panel');
    return { key: li && !inPanel ? li.getAttribute('data-key') : null, date: dated ? dated.getAttribute('data-date') : null };
  }

  function restoreFocus(root, mark) {
    var target = null;
    if (mark.control) target = root.querySelector(mark.control);
    if (!target && mark.key) {
      var li = root.querySelector('.fdy-calendar__agenda .fdy-calendar__event[data-key="' + mark.key + '"], .fdy-calendar__rows .fdy-calendar__event[data-key="' + mark.key + '"]');
      if (li) target = li.querySelector('.fdy-calendar__open');
    }
    if (!target && mark.date) target = root.querySelector('.fdy-calendar__day[data-date="' + mark.date + '"] .fdy-calendar__date');
    if (!target) target = root.querySelector('.fdy-calendar__date[tabindex="0"]') || root.querySelector('.fdy-calendar__open');
    if (target) target.focus();
  }

  /* Focus the date a keyboard step asked for once a render shows it. True when it did. */
  function applyPending(root) {
    var s = state.get(root);
    if (!s || !s.pending) return false;
    var btn = root.querySelector('.fdy-calendar__day[data-date="' + s.pending + '"] .fdy-calendar__date');
    if (!btn) return false;
    s.active = s.pending;
    s.pending = null;
    rove(root);
    btn.focus();
    return true;
  }

  /* ---------- navigation ---------- */

  function navigate(root, month, view, reason) {
    var s = state.get(root);
    var ok = root.dispatchEvent(new CustomEvent('fdy-calendar-navigate', {
      bubbles: true, cancelable: true, detail: { month: month, view: view, reason: reason }
    }));
    if (!ok) { if (s) s.pending = null; return; }
    var drawn = store.get(root);
    if (!drawn) return; // markup another stack drew: that stack renders the answer
    var next = {};
    for (var k in drawn.opts) if (Object.prototype.hasOwnProperty.call(drawn.opts, k)) next[k] = drawn.opts[k];
    next.month = month;
    next.view = view;
    render(root, drawn.events, next);
  }

  /* ---------- init ---------- */

  function init(root) {
    if (root.dataset.fdyCalendarReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    need('FreedayPopover');
    root.dataset.fdyCalendarReady = '1';
    state.set(root, { active: null, pending: null, open: null, inside: false, mark: null });
    paint(root);
    new MutationObserver(function () {
      paint(root);
      applyPending(root);
      var s = state.get(root);
      if (s.inside && s.mark && !root.contains(document.activeElement)) restoreFocus(root, s.mark);
    }).observe(root, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-month', 'data-view', 'data-count', 'data-today', 'data-date', 'data-part', 'data-parts', 'datetime',
        'data-fdy-text-previous', 'data-fdy-text-next', 'data-fdy-text-today', 'data-fdy-text-views', 'data-fdy-text-month',
        'data-fdy-text-agenda', 'data-fdy-text-more', 'data-fdy-text-date-one', 'data-fdy-text-date-many', 'data-fdy-text-part',
        'data-fdy-text-empty']
    });
    wire(root);
  }

  /* Interaction. Task 5 fills this in. */
  function wire(root) {
    root.addEventListener('focusin', function (e) {
      var s = state.get(root);
      s.inside = true;
      s.mark = markOf(e.target, root);
    });
  }

  function openDay(root, iso) { return false; }
  function hideDay(root) {}
  function closeDay(root) {}

  function initAll(ctx) {
    var scope = ctx && ctx.querySelectorAll ? ctx : document;
    if (scope.matches && scope.matches(ROOT)) init(scope);
    q(scope, '[data-fdy-calendar]').forEach(init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayCalendar = {
    render: render,
    init: init,
    initAll: initAll,
    openDay: openDay,
    closeDay: closeDay
  };
})();
```

The `wire`, `openDay`, `hideDay` and `closeDay` bodies above are deliberately minimal: Task 5 replaces them. They are real code that runs (focus tracking; `openDay` reports that nothing opened), so this task's tests exercise rendering only.

- [ ] **Step 6: Registry, TEXT guard and the COMPONENTS stub**

In `src/freeday-unhydrated.js`, add to the HOOKS table, after the `[data-fdy-board]` row:

```js
    ['[data-fdy-calendar]', 'fdyCalendarReady', 'FreedayCalendar'],
```

In `test/docs.test.mjs`, in the `the enhancers ship exactly these strings (#006)` expectation, add (keys in table order, keep the object's alphabetical file order):

```js
    'freeday-calendar.js': {
      previous: 'Previous month',
      next: 'Next month',
      today: 'Today',
      views: 'View',
      month: 'Month',
      agenda: 'Agenda',
      more: '+{count} more',
      dateOne: '{date}, 1 event',
      dateMany: '{date}, {count} events',
      part: 'Day {part} of {parts}',
      empty: 'No events this month',
    },
```

In `COMPONENTS.md`, after the "Level: status, icon chip, meter" section, add the heading `## Event calendar` with one line "`calendar.css` and `freeday-calendar.js`. Full contract below." (Task 7 replaces the line with the section.) This keeps the gate that every stylesheet is named in COMPONENTS.md green.

- [ ] **Step 7: Build and run everything this task touches**

Run: `node tokens/build.mjs && npm test && export CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" && node --test browser/calendar.mjs`
Expected: `npm test` all pass, 0 skipped; `browser/calendar.mjs` 8 pass, 0 skipped. If `test/css.test.mjs` names a calendar selector (raw px, `:has()`, a clipping container without a containing block), fix the CSS, never the gate.

- [ ] **Step 8: Commit**

```bash
git add src/components/calendar.css src/freeday-calendar.js src/freeday-unhydrated.js test/docs.test.mjs COMPONENTS.md browser/calendar.mjs browser/fixtures/vanilla-calendar.html package.json dist
git commit -m "feat(calendar): month and agenda rendering with kit strings

calendar.css and freeday-calendar.js: render() draws from the layout
core, paint() fills every string the kit owns, bars span their cells
and stay above them, crowded days keep a row for +N more, and phones
get level dots.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Interaction: toolbar, keyboard grid, day panel, open

**Files:**
- Modify: `src/freeday-calendar.js` (replace `wire`, `openDay`, `closeDay`; add `focusDate`, `requestDay`, `onGridKey`)
- Modify: `browser/calendar.mjs` (append tests)

**Interfaces:**
- Consumes: from Task 4 `state`, `store`, `paint`, `rove`, `markOf`, `restoreFocus`, `applyPending`, `navigate`, `addMonths`, `dayNum`, `isoDay`, `q`, `need`.
- Produces: `FreedayCalendar.openDay(root, iso) → boolean` (true when a panel opened) and `FreedayCalendar.closeDay(root)`, both used by the Blazor bridge in Task 6; DOM events `fdy-calendar-navigate`, `fdy-calendar-day`, `fdy-calendar-open` with the details of spec §6.

- [ ] **Step 1: Write the failing tests**

Append to `browser/calendar.mjs`:

```js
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

test('init throws a TypeError naming freeday-popover.js when it is missing', { skip }, async () => {
  await withPage(fixture('vanilla-calendar.html'), async (p) => {
    await open(p);
    const msg = await p.evalJS(`(() => { const keep = window.FreedayPopover; delete window.FreedayPopover;
      const el = document.createElement('div'); el.setAttribute('data-fdy-calendar', ''); document.body.appendChild(el);
      try { FreedayCalendar.init(el); return 'no throw'; } catch (e) { return e.constructor.name + ': ' + e.message; } finally { window.FreedayPopover = keep; } })()`);
    assert.match(msg, /^TypeError: .*FreedayPopover.*freeday-popover\.js/);
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test browser/calendar.mjs`
Expected: the 8 render tests pass; the new ones fail (keyboard does nothing, no panel opens).

- [ ] **Step 3: Implement the interaction**

In `src/freeday-calendar.js`, replace the four minimal definitions (`function wire(root) {…}`, `function openDay(root, iso) { return false; }`, `function hideDay(root) {}`, `function closeDay(root) {}`) with:

```js
  /* ---------- day panel ---------- */

  function cellOf(root, iso) { return root.querySelector('.fdy-calendar__day[data-date="' + iso + '"]'); }

  /* Shows the day's panel, placed by FreedayPopover.attach. False when the day has no events. */
  function openDay(root, iso) {
    var s = state.get(root);
    var cell = cellOf(root, iso);
    var panel = cell && cell.querySelector('.fdy-calendar__panel');
    if (!s || !panel) return false;
    if (s.open && s.open.panel === panel) return true;
    if (s.open) hideDay(root);
    var date = cell.querySelector('.fdy-calendar__date');
    var ctl = need('FreedayPopover').attach(panel, date, { matchWidth: false });
    ctl.show();
    s.open = { iso: iso, panel: panel, ctl: ctl };
    s.active = iso;
    rove(root);
    var first = panel.querySelector('.fdy-calendar__open');
    if (first) first.focus();
    return true;
  }

  /* Hide without touching focus: the right close for a press outside, which already put focus where it wanted. */
  function hideDay(root) {
    var s = state.get(root);
    if (!s || !s.open) return;
    s.open.ctl.hide();
    s.open = null;
  }

  /* Close and give focus back to the day's date. */
  function closeDay(root) {
    var s = state.get(root);
    if (!s || !s.open) return;
    var iso = s.open.iso;
    hideDay(root);
    var date = root.querySelector('.fdy-calendar__day[data-date="' + iso + '"] .fdy-calendar__date');
    if (date) date.focus();
  }

  function requestDay(root, iso) {
    var ok = root.dispatchEvent(new CustomEvent('fdy-calendar-day', { bubbles: true, cancelable: true, detail: { date: iso } }));
    if (ok) openDay(root, iso);
  }

  /* ---------- keyboard grid ---------- */

  /* Focus a date's button, or, when it is not on screen (or a month step was asked for), remember it and navigate. */
  function focusDate(root, iso, viaNavigation) {
    var s = state.get(root);
    var btn = root.querySelector('.fdy-calendar__day[data-date="' + iso + '"] .fdy-calendar__date');
    if (btn && !viaNavigation) {
      s.active = iso;
      rove(root);
      btn.focus();
      return;
    }
    s.pending = iso;
    navigate(root, iso.slice(0, 7), 'month', 'keyboard');
  }

  function shiftMonthDay(iso, n) {
    var y = +iso.slice(0, 4);
    var m = +iso.slice(5, 7) - 1 + n;
    var d = +iso.slice(8, 10);
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return isoDay(Date.UTC(y, m, Math.min(d, last)) / DAY_MS);
  }

  function onGridKey(root, e) {
    if (e.target.closest('.fdy-calendar__panel')) return;
    var btn = e.target.closest('.fdy-calendar__date');
    if (!btn) return;
    var iso = btn.closest('[data-date]').getAttribute('data-date');
    var n = dayNum(iso);
    var head = root.querySelector('.fdy-calendar__weekdays [data-weekday]');
    var sundayFirst = head !== null && head.getAttribute('data-weekday') === '7';
    var wd = new Date(n * DAY_MS).getUTCDay();
    var col = sundayFirst ? wd : (wd + 6) % 7;
    var target = null;
    var paged = false;
    switch (e.key) {
      case 'ArrowLeft': target = isoDay(n - 1); break;
      case 'ArrowRight': target = isoDay(n + 1); break;
      case 'ArrowUp': target = isoDay(n - 7); break;
      case 'ArrowDown': target = isoDay(n + 7); break;
      case 'Home': target = isoDay(n - col); break;
      case 'End': target = isoDay(n + 6 - col); break;
      case 'PageUp': target = shiftMonthDay(iso, -1); paged = true; break;
      case 'PageDown': target = shiftMonthDay(iso, 1); paged = true; break;
      default: return;
    }
    e.preventDefault();
    focusDate(root, target, paged);
  }

  /* ---------- wiring ---------- */

  function wire(root) {
    root.addEventListener('focusin', function (e) {
      var s = state.get(root);
      s.inside = true;
      s.mark = markOf(e.target, root);
    });
    /* Focus that leaves for something outside clears the rescue. Focus lost because its element was removed (a
       framework re-render) keeps it, so the observer can put focus back on the same event or date. */
    root.addEventListener('focusout', function (e) {
      if (e.relatedTarget && root.contains(e.relatedTarget)) return;
      var left = e.target;
      setTimeout(function () { if (left.isConnected) state.get(root).inside = false; }, 0);
    });

    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('.fdy-calendar__prev')) { navigate(root, addMonths(root.getAttribute('data-month'), -1), root.getAttribute('data-view'), 'prev'); return; }
      if (t.closest('.fdy-calendar__next')) { navigate(root, addMonths(root.getAttribute('data-month'), 1), root.getAttribute('data-view'), 'next'); return; }
      if (t.closest('.fdy-calendar__today')) { navigate(root, (root.getAttribute('data-today') || localToday()).slice(0, 7), root.getAttribute('data-view'), 'today'); return; }
      var view = t.closest('.fdy-calendar__views [data-view]');
      if (view) {
        if (view.getAttribute('data-view') !== root.getAttribute('data-view')) navigate(root, root.getAttribute('data-month'), view.getAttribute('data-view'), 'view');
        return;
      }
      var openBtn = t.closest('.fdy-calendar__open');
      if (openBtn) {
        var li = openBtn.closest('[data-key]');
        root.dispatchEvent(new CustomEvent('fdy-calendar-open', { bubbles: true, cancelable: false, detail: { key: li.getAttribute('data-key') } }));
        return;
      }
      if (t.closest('.fdy-calendar__panel')) return;
      var cell = t.closest('.fdy-calendar__day[data-date]');
      if (cell) requestDay(root, cell.getAttribute('data-date'));
    });

    root.addEventListener('keydown', function (e) {
      var s = state.get(root);
      if (s.open && e.target.closest('.fdy-calendar__panel')) {
        if (e.key === 'Escape') { e.preventDefault(); closeDay(root); return; }
        if (e.key === 'Tab') {
          var items = q(s.open.panel, 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
          var edge = e.shiftKey ? items[0] : items[items.length - 1];
          if (e.target === edge) { e.preventDefault(); closeDay(root); }
        }
        return;
      }
      onGridKey(root, e);
    });

    document.addEventListener('pointerdown', function (e) {
      var s = state.get(root);
      if (s && s.open && !s.open.panel.contains(e.target) && !e.target.closest('.fdy-calendar__day[data-date="' + s.open.iso + '"]')) hideDay(root);
    }, true);
  }
```

`openDay` and `closeDay` keep their names, so the export block from Task 4 stays as it is.

- [ ] **Step 4: Build and run**

Run: `node tokens/build.mjs && node --test browser/calendar.mjs && npm test`
Expected: `browser/calendar.mjs` 19 pass, 0 skipped; `npm test` all pass.

- [ ] **Step 5: Commit**

```bash
git add src/freeday-calendar.js dist browser/calendar.mjs
git commit -m "feat(calendar): keyboard grid, day panel, navigation and open

Arrows, Home, End and PageUp/PageDown walk the grid and change month
with focus kept on the date reached; the day panel opens from a date,
+N more or a phone tap, sits where FreedayPopover.attach puts it, and
gives focus back on Escape and Tab.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Blazor bridge and foreign markup

**Files:**
- Modify: `adapters/blazor/freeday-blazor.js` (add `calendarOn`, `today`; export them)
- Create: `browser/fixtures/blazor-calendar.html`, `browser/calendar-blazor.mjs`
- Modify: `package.json` (`test:browser`: add `browser/calendar-blazor.mjs` after `browser/calendar.mjs`)

**Interfaces:**
- Consumes: `FreedayCalendar.init`, `openDay` (Task 5); the existing `subs`, `seq`, `safeDetail` and `off` of `freeday-blazor.js`.
- Produces: `FreedayBlazor.calendarOn(root, dotNetRef, { navigate, open, day? }) → number` (a token for `FreedayBlazor.off`) and `FreedayBlazor.today() → 'YYYY-MM-DD'`. The 3.37.0 `FdyCalendar` Blazor wrapper calls both.

- [ ] **Step 1: Write the fixture (markup as a wrapper would render it)**

Create `browser/fixtures/blazor-calendar.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday, event calendar, Blazor bridge on foreign markup</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<script src="../../dist/freeday.js" defer></script>
<script src="../../adapters/blazor/freeday-blazor.js" defer></script>
</head>
<body>
<!-- One week, written the way a stack renders it: kit strings empty, no ids, no ready flag. -->
<div class="fdy-calendar" id="cal" data-fdy-calendar data-month="2026-12" data-view="month" data-today="2026-12-09">
  <div class="fdy-calendar__toolbar">
    <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button"></button>
    <button class="fdy-btn fdy-calendar__today" type="button"></button>
    <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button"></button>
    <h2 class="fdy-calendar__title"></h2>
    <div class="fdy-btn-group fdy-calendar__views" role="group">
      <button class="fdy-btn" type="button" data-view="month" aria-pressed="true"></button>
      <button class="fdy-btn" type="button" data-view="agenda" aria-pressed="false"></button>
    </div>
  </div>
  <div class="fdy-calendar__month" role="grid">
    <div class="fdy-calendar__weekdays" role="row">
      <div class="fdy-calendar__weekday" role="columnheader" data-weekday="1"></div><div class="fdy-calendar__weekday" role="columnheader" data-weekday="2"></div>
      <div class="fdy-calendar__weekday" role="columnheader" data-weekday="3"></div><div class="fdy-calendar__weekday" role="columnheader" data-weekday="4"></div>
      <div class="fdy-calendar__weekday" role="columnheader" data-weekday="5"></div><div class="fdy-calendar__weekday" role="columnheader" data-weekday="6"></div>
      <div class="fdy-calendar__weekday" role="columnheader" data-weekday="7"></div>
    </div>
    <div class="fdy-calendar__week" role="row" id="week">
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-07"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">7</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-08"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">8</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-09" data-today>
        <button class="fdy-calendar__date" type="button" tabindex="-1" data-count="2">9</button>
        <ul class="fdy-calendar__rows">
          <li class="fdy-calendar__event fdy-calendar__event--danger" data-key="audit"><button class="fdy-calendar__open" type="button" tabindex="-1" id="oAudit"><time class="fdy-calendar__time" datetime="13:30"></time><span class="fdy-calendar__label">Stock audit</span></button></li>
        </ul>
        <button class="fdy-calendar__more" type="button" tabindex="-1" data-count="1"></button>
        <span class="fdy-calendar__dots" aria-hidden="true"></span>
        <div class="fdy-popover fdy-calendar__panel" role="dialog" hidden>
          <h3 class="fdy-calendar__panel-title"></h3>
          <ul class="fdy-calendar__list">
            <li class="fdy-calendar__event fdy-calendar__event--danger" data-key="audit"><button class="fdy-calendar__open" type="button"><time class="fdy-calendar__time" datetime="13:30"></time><span class="fdy-calendar__label">Stock audit</span></button></li>
            <li class="fdy-calendar__event" data-key="demo"><button class="fdy-calendar__open" type="button"><time class="fdy-calendar__time" datetime="16:00"></time><span class="fdy-calendar__label">Vendor demo</span></button></li>
          </ul>
        </div>
      </div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-10"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">10</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-11"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">11</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-12"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">12</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-13"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">13</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
    </div>
  </div>
</div>
<script>
  window.calls = [];
  window.ref = { invokeMethodAsync: function (method, detail) { window.calls.push({ method: method, detail: detail }); return Promise.resolve(); } };
  document.addEventListener('DOMContentLoaded', function () {
    FreedayBlazor.initAll(document);
    window.ready = true;
  });
</script>
</body>
</html>
```

- [ ] **Step 2: Write the failing tests**

Create `browser/calendar-blazor.mjs`:

```js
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
    await p.clickCenter('#cal .fdy-calendar__prev');
    await p.clickCenter('#oAudit');
    await p.clickCenter(`${D9} .fdy-calendar__date`);
    await p.waitFor(`!document.querySelector('${D9} .fdy-calendar__panel').hidden`);
    assert.deepEqual(await json(p, 'window.calls'), [
      { method: 'OnNavigate', detail: { month: '2026-11', view: 'month', reason: 'prev' } },
      { method: 'OnOpen', detail: { key: 'audit' } },
    ]);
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
```

- [ ] **Step 3: Register and run to verify failure**

Add `browser/calendar-blazor.mjs` to `test:browser` right after `browser/calendar.mjs`.

Run: `node --test browser/calendar-blazor.mjs`
Expected: the three foreign-markup tests pass (Tasks 4 and 5 already cover them); the `calendarOn` and `today` tests fail with `FreedayBlazor.calendarOn is not a function`.

- [ ] **Step 4: Implement the bridge**

In `adapters/blazor/freeday-blazor.js`, after `boardOn`, add:

```js
  // A calendar's events to .NET. fdy-calendar-navigate is CANCELLED in the same turn: the markup is Blazor's, and
  // .NET answers by rendering the month and view it accepts. open is forwarded as it is. When `day` is named,
  // fdy-calendar-day is cancelled too and { date } forwarded, and .NET opens the panel with FreedayCalendar.openDay;
  // without it the kit opens the panel itself. methods: { navigate, open, day? }. Returns one token for off().
  function calendarOn(root, dotNetRef, methods) {
    ['navigate', 'open'].forEach(function (k) {
      if (!methods || typeof methods[k] !== 'string' || methods[k] === '') {
        throw new TypeError('FreedayBlazor.calendarOn: methods.' + k + ' must name a [JSInvokable] method');
      }
    });
    if (methods.day != null && (typeof methods.day !== 'string' || methods.day === '')) {
      throw new TypeError('FreedayBlazor.calendarOn: methods.day must name a [JSInvokable] method');
    }
    var onNavigate = function (e) {
      e.preventDefault();
      dotNetRef.invokeMethodAsync(methods.navigate, safeDetail(e.detail));
    };
    var onOpen = function (e) { dotNetRef.invokeMethodAsync(methods.open, safeDetail(e.detail)); };
    root.addEventListener('fdy-calendar-navigate', onNavigate);
    root.addEventListener('fdy-calendar-open', onOpen);
    var extra = [['fdy-calendar-open', onOpen]];
    if (methods.day != null) {
      var onDay = function (e) {
        e.preventDefault();
        dotNetRef.invokeMethodAsync(methods.day, safeDetail(e.detail));
      };
      root.addEventListener('fdy-calendar-day', onDay);
      extra.push(['fdy-calendar-day', onDay]);
    }
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-calendar-navigate', fn: onNavigate, extra: extra };
    return token;
  }

  // The browser's own local date as YYYY-MM-DD. The calendar's "today" comes from here: on Blazor Server,
  // DateTime.Today is the server's date, which is a different day for a user far enough away.
  function today() {
    var d = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
```

Add `calendarOn: calendarOn, today: today,` to the `window.FreedayBlazor = {` object (next to `boardOn: boardOn`). Check that `off(token)` walks `extra` the way `boardOn`'s token needs (it does for the board; read `function off` to confirm before relying on it).

- [ ] **Step 5: Build and run**

Run: `node tokens/build.mjs && node --test browser/calendar-blazor.mjs browser/calendar.mjs browser/board.mjs && npm test`
Expected: all pass, 0 skipped.

- [ ] **Step 6: Commit**

```bash
git add adapters/blazor/freeday-blazor.js browser/calendar-blazor.mjs browser/fixtures/blazor-calendar.html package.json
git commit -m "feat(calendar): Blazor bridge, calendarOn and today

navigate is cancelled and forwarded, open forwarded, day optionally
forwarded with openDay for the answer; today() gives the browser's own
date so Blazor Server never highlights the server's.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Docs, demo and CHANGELOG

**Files:**
- Modify: `COMPONENTS.md` (replace the Task 4 stub with the full section)
- Modify: `USAGE.md` (dates and time doctrine; a calendar bullet)
- Modify: `docs/index.html` (a `sec-calendar` demo with NAV, SEC and TXT entries)
- Modify: `CHANGELOG.md` (`[Unreleased]`)
- Modify: `docs/superpowers/specs/2026-12-05-event-calendar-design.md` (the three clarifications listed in Task 4)

**Interfaces:**
- Consumes: everything above. No code API changes.

- [ ] **Step 1: COMPONENTS.md**

Replace the `## Event calendar` stub with a section in the style of the board's section. It must contain:
1. One paragraph: what it is, the two entry points (`FreedayCalendar.render(el, events, opts)` for the raw path, `FreedayCalendar.init(el)` for markup a stack drew), that the kit never changes events, and that it needs `freeday-popover.js` (and `freeday-calendar-layout.js` for `render`; both are in `freeday.js`).
2. The event shape for `render`: `{ key, title, start, end?, allDay?, level?, locked? }`, the date rules (all-day `YYYY-MM-DD` with inclusive end, timed `YYYY-MM-DDTHH:mm` with exclusive end, no zone, `allDay` defaulting to "start has no time"), `level` from the badge vocabulary, and `renderEvent(event, el)`.
3. `opts`: `month` (required), `view` (`month` | `agenda`), `weekStart` (`monday` | `sunday`), `maxPerDay` (default 3), `today` (default: the browser's local date).
4. The markup contract copied from spec §5, plus the two kit-owned parts from Task 4 (`__dots`, `__part`), with "render it EMPTY" on every kit-owned element as the board's section says it.
5. The events table from spec §6 (`fdy-calendar-navigate`, `fdy-calendar-day`, `fdy-calendar-open`) and `openDay` / `closeDay`.
6. The a11y contract from spec §7 and the keyboard map.
7. The `data-fdy-text-*` keys: `previous`, `next`, `today`, `views`, `month`, `agenda`, `more`, `date-one`, `date-many`, `part`, `empty`.
8. Tokens: `--fdy-calendar-row-h`, `--fdy-calendar-day-h`, `--fdy-calendar-panel-w`.
9. Blazor: `FreedayBlazor.calendarOn(root, ref, { navigate, open, day? })` and `FreedayBlazor.today()`.

- [ ] **Step 2: USAGE.md**

Add a "Dates and time" subsection (the `TypeError` message in the core points to "USAGE.md, Dates and time"; use that exact heading). It states the wall-clock rule and why (Blazor Server renders in the server's zone; JS and C# must agree; SAP B1 `DocDate` + `DocTime` is already wall-clock), then gives both conversions at the app's edge:

```js
// UTC instant from the API -> wall-clock string in the user's zone, for the calendar
const wall = (iso, timeZone) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
};
wall('2026-12-05T02:00:00Z', 'Asia/Jakarta'); // '2026-12-05T09:00'
```

```csharp
// UTC instant -> wall-clock string in the user's zone; and back for saving a move
var zone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Jakarta");
string Wall(DateTimeOffset utc) => TimeZoneInfo.ConvertTime(utc, zone).ToString("yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture);
DateTimeOffset Utc(string wall) => new(TimeZoneInfo.ConvertTimeToUtc(
    DateTime.ParseExact(wall, "yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture), zone), TimeSpan.Zero);
```

Verify both snippets by running them (`node -e` for the JS; a scratch `dotnet script` or a throwaway console project for the C#, deleted afterwards) before committing, and say in the commit body that you ran them. Add one sentence: all-day events are dates, never midnight UTC.

Also add one bullet near the level bullet in §5: the calendar's `level` uses the same four words.

- [ ] **Step 3: docs/index.html demo**

Add a section `sec-calendar` (NAV entry, SEC entry, title "Kalender acara", Indonesian description) with a `<div id="demo-calendar"></div>` and an inline script that calls `FreedayCalendar.render` with a dozen Indonesian sample events in the month of `new Date()` (computed as wall-clock strings from local date parts, so the demo always shows the current month), one multi-day event crossing a week edge, one crowded day, and `level` on a few. Translate the description and sample titles through the page's `TXT` table and extend the EN toggle so the calendar re-renders with `data-fdy-text-*` cleared and English titles (the kit strings follow `<html lang>`, which the toggle already switches; if it does not, set the `data-fdy-text-*` attributes on the demo root from the toggle instead). Run every inline script through `node --check` after extracting it, and check the EN toggle with the harness (click `#lang`, assert the calendar title and one event title switch).

- [ ] **Step 4: CHANGELOG.md**

Under `## [Unreleased]`, add an `### Added` bullet in Indonesian (humanizer rules) describing: Month and Agenda views, multi-day bars cut at the week edge, "+N more" with the day panel, keyboard grid, phone dots, `FreedayCalendar.render` / `init`, the layout core at `@cahyo-dimas/freeday/calendar-layout` with its C# mirror, the wall-clock rule with its `TypeError`, and `FreedayBlazor.calendarOn` / `today`. Add "### Untuk app": wrappers `FdyCalendar` arrive in 3.37.0 and rescheduling in 3.38.0; apps convert time zones at their edge (USAGE.md, Dates and time). Do not cite any open improvement-note number.

- [ ] **Step 5: Spec clarifications**

In the spec, record the three clarifications from Task 4 (no panel on a day without events, the two kit-owned parts, toolbar focus restore) in §5 and §6 where they belong.

- [ ] **Step 6: Gates**

Run: `node tokens/build.mjs && npm test && node --test browser/calendar.mjs browser/calendar-blazor.mjs && npm run test:blazor`
Expected: all pass, 0 skipped. Then run the full `npm run test:browser` once; it must report 0 fail, 0 skipped.

- [ ] **Step 7: Commit**

```bash
git add COMPONENTS.md USAGE.md docs/index.html CHANGELOG.md docs/superpowers/specs/2026-12-05-event-calendar-design.md
git commit -m "docs(calendar): contract, dates-and-time doctrine, demo and CHANGELOG

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
