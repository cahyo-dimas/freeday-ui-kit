# FdyCalendar (3.37.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `FdyCalendar<T>` for Vue, React and Blazor over the event calendar that 3.36.0 shipped raw: typed data accessors, controlled `month` and `view`, `open` and `day` events, and event content in all three places an event appears.

**Architecture:** Each wrapper computes the layout itself from the shared core (`layoutMonth` / `agendaDays` in Vue and React, `FdyCalendarLayout` in Blazor), renders exactly the markup of spec §5 with every kit-owned element empty, and lets `freeday-calendar.js` `init` the root (through `useFreeday` in Vue and React, `FreedayBlazor.initAll` in Blazor). The enhancer fills every kit string and runs the keyboard grid, the day panel and focus; its `MutationObserver` refills strings after each framework re-render. Every `fdy-calendar-navigate` is cancelled and reported as the month or view asked for, so the calendar moves only when the app passes the value back. The wrappers never call `FreedayCalendar.render` (that is the raw path).

**Tech Stack:** Vue 3.5 SFC (`<script setup lang="ts" generic="T">`), React 19 TSX, Blazor net8.0 RCL (`Freeday.Blazor`), the ESM layout core `adapters/core/calendar-layout.js`, Chrome over CDP (`browser/harness.mjs`, esbuild entries), bUnit 2.9 + xunit, the Blazor Server harness (`test/blazor-server/`, `browser/blazor-server.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-05-event-calendar-design.md`. Read §3 (dates), §5 (markup contract), §6 (interaction and events), §7 (a11y), §9 (this release's contract) and §11 (tests) before your task.

## Global Constraints

- Repo root: `/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT` (it has spaces: always quote it). Branch `feat/calendar-wrappers`, already checked out from `main` at 8679b39 (v3.36.0). Commit there. Never push, tag, publish or bump the version: the owner releases separately.
- Scope is 3.37.0 only. **Out of scope, do not add props, parameters, events or code for them:** `movable`, `canMove`, `move`, `applyCalendarMove`, `FdyCalendar.ApplyMove`, drag, keyboard lift, the "Move" button. They are 3.38.0.
- Do not change `src/`, `dist/`, `adapters/core/calendar-layout.js`, `adapters/blazor/FdyCalendarLayout.cs`, `adapters/blazor/freeday-blazor.js`, any CSS, or `tokens/`. The one core change allowed is the types-only line in Task 1 (`FdyCalendarLevel` in `adapters/core/calendar-layout.d.ts`). If a wrapper seems to need an enhancer or bridge change, stop and report BLOCKED with the evidence.
- The wrappers render the spec §5 markup and leave these elements **empty** for the kit to fill: `__prev`, `__today`, `__next`, `__title`, both view buttons, every `__weekday`, `__more`, `__dots`, `__panel-title`, `__agenda-date`, `__part`, each `<time class="fdy-calendar__time" datetime="HH:mm">`, and the `.fdy-state__title` of the empty agenda. Write each of them as one empty element on one line (`<h2 class="fdy-calendar__title"></h2>`), never with whitespace or a child inside. The date button's text is the day number, which the wrapper renders. A bar carries only `data-span` (the kit sets `--fdy-calendar-span`). No wrapper writes an `id`, an `aria-label`, `aria-labelledby` or `aria-current` into the calendar: the kit does.
- Level is the modifier class `fdy-calendar__event--success|warning|danger|info`, none for neutral (spec §5). A locked event carries `data-locked` (3.36.0 `render` writes it; COMPONENTS.md says the 3.38.0 move layer reads it).
- Never assume script load order. The wrappers reach the enhancer only through `useFreeday` (Vue/React) or JS interop at use time (Blazor). `freeday-calendar.js` sorts before `freeday-popover.js` in the bundle and looks the popover up lazily.
- Bad data throws, as the raw `render` does (spec §3: "Nothing is dropped silently"): the core's `TypeError` / `RangeError` (C#: `ArgumentException` / `ArgumentOutOfRangeException`) propagates out of the wrapper's render. An unknown level throws a `TypeError` (C#: `ArgumentException`) naming the event.
- Code style (owner's rules): strict typing everywhere (explicit return types, no `any`, no untyped collections); no default values on C# method parameters (component `[Parameter]` defaults are allowed: `View` = `Month`, `WeekStart` = `Monday`, `MaxPerDay` = 3); comments in English; specific error types; no silent catch.
- Browser tests: run `node tokens/build.mjs` before them (fixtures load `dist/`); `git status --short dist/` must stay empty afterwards. A run that reports skipped tests is not a pass. CI runs Google Chrome 158 with `--headless=new`, where a page that has had no input is not focused and a scripted `focus()` fires no `focusin`: every browser test that needs focus gets it from real input (`p.clickCenter`, `p.clickAt`, `p.pressKey`) first. Every gate runs the new specs under **both** binaries:
  - `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)"` (chrome-headless-shell 133)
  - `CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"` (full Chrome, `--headless=new`)
- Every browser or bUnit test that guards a behaviour gets a mutation check: revert or break the line under guard, see the named test fail, restore, see it pass.
- `node --test` baseline on this branch is `# pass 282`, `# fail 0`. Tasks 1 to 4 export `FdyCalendar` before its docs exist, so until Task 5 exactly two tests in `test/docs.test.mjs` are expected to fail: `COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)` and `every list of the typed wrappers names all of them`. Any other failure is real and must be fixed.
- Commit hygiene: stage by explicit path; never `git add -A`, `git add .` or `-f`; never commit `browser/.build/`, `.superpowers/`, `improvement-notes/`, `bin/`, `obj/`. Never edit `test/token-snapshot.test.mjs`.
- Prose (docs, CHANGELOG, comments meant for readers, commit messages) follows the `/humanizer:humanizer` rules and is run through that skill before commit: no em or en dashes in new prose, no "not X but Y" staging, no one-line closers. The heading conventions `## X — \`Y\`` and `### Props — \`<FdyX>\`` stay as they are: `test/docs.test.mjs` parses the second one. CHANGELOG in Indonesian, every other document in English. Never write a version with a `v` or `^` prefix in `README.md`, `README.id.md`, `docs/index.html` or `docs/getting-started.md` (`test/docs.test.mjs` "the public version stamps match package.json").
- Temp files only in your session scratchpad directory, never in the repo. `jq` is absent: use `python3` for JSON.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (or the implementing model's own line).

## Decisions settled before execution

- Blazor reads `FreedayBlazor.today()` once, after the first render, when `Today` is null. An app that needs "today" to
  follow midnight or a session passes `Today` itself. Task 5's COMPONENTS text states this.
- Blazor wires `OnDay` in `calendarOn` at hydration only, so `OnDay` must be bound from the first render; binding it later
  has no effect. Task 5's COMPONENTS text states this.
- `view` keeps each framework's idiom when it is passed without a listener (React: stays put; Vue `defineModel` and
  Blazor without `ViewChanged`: the wrapper keeps it). `month` is always controlled in all three.
- Naming of the 3.38.0 static helper (`FdyCalendar.ApplyMove` next to the generic `FdyCalendar<TEvent>`) is settled in
  the 3.38.0 plan, not here.

## File Map

| File | Change | Responsibility | Task |
|---|---|---|---|
| `adapters/core/calendar-layout.d.ts` | modify | add `FdyCalendarLevel` (types only) | 1 |
| `adapters/vue/components/FdyCalendar.vue` | create | Vue wrapper | 1 |
| `adapters/vue/index.js`, `adapters/vue/index.d.ts` | modify | export `FdyCalendar` and its types | 1 |
| `browser/entries/calendar-events.js` | create | events shared by both fixtures | 1 |
| `browser/entries/vue-calendar.js`, `browser/fixtures/vue-calendar.html` | create | Vue fixture app | 1 |
| `browser/calendar-wrappers.mjs` | create | `calendarSuite(stack, file)`, the Vue run | 1 |
| `browser/harness.mjs` | modify | register `vue-calendar.js` (T1), `react-calendar.tsx` (T2) in `buildEntries` | 1, 2 |
| `package.json` | modify | add `browser/calendar-wrappers.mjs` to `test:browser` | 1 |
| `test/docs.test.mjs` | modify | `FdyCalendar.vue` (T1) and `.tsx` (T2) as delegating wrappers | 1, 2 |
| `adapters/react/components/FdyCalendar.tsx` | create | React wrapper | 2 |
| `adapters/react/index.js`, `adapters/react/index.d.ts` | modify | export `FdyCalendar` and its types | 2 |
| `browser/entries/react-calendar.tsx`, `browser/fixtures/react-calendar.html` | create | React fixture app | 2 |
| `adapters/blazor/FdyCalendarTypes.cs` | create | `FdyCalendarView`, `FdyCalendarLevel`, bridge records, `FdyCalendarDayRequest` | 3 |
| `adapters/blazor/FdyCalendar.razor`, `adapters/blazor/FdyCalendar.razor.cs` | create | Blazor wrapper | 3 |
| `test/blazor/FdyCalendarTests.cs` | create | bUnit | 3 |
| `test/blazor-server/Components/Pages/Harness.razor` | modify | a calendar on the Server harness page | 4 |
| `browser/blazor-server.mjs` | modify | "today" from the browser, navigation round trip | 4 |
| `COMPONENTS.md`, `USAGE.md`, `docs/agent-onboarding.md`, `docs/getting-started.md`, `docs/integrations.md`, `README.md`, `README.id.md`, `CHANGELOG.md` | modify | docs, wrapper lists, `[Unreleased]` | 5 |

`adapters/` ships as a whole directory (`package.json` `files`), so the new component files ship without a `files` change. `package.json` `exports` needs no change: `./vue` and `./react` already point at the index files.

---

### Task 1: Vue `FdyCalendar`

**Files:**
- Modify: `adapters/core/calendar-layout.d.ts` (after line 12, `export type FdyCalendarWeekStart = 'monday' | 'sunday';`)
- Create: `adapters/vue/components/FdyCalendar.vue`
- Modify: `adapters/vue/index.js` (after the `FdyKanban` export, line 17), `adapters/vue/index.d.ts` (line 93 and after line 96)
- Create: `browser/entries/calendar-events.js`, `browser/entries/vue-calendar.js`, `browser/fixtures/vue-calendar.html`, `browser/calendar-wrappers.mjs`
- Modify: `browser/harness.mjs` (`buildEntries`, after line 643 `join(HERE, 'entries', 'react-kanban-lanes.tsx'),`), `package.json` (`scripts.test:browser`), `test/docs.test.mjs` (lines 996-997)

**Interfaces:**
- Consumes: from `adapters/core/calendar-layout.js` (types in `.d.ts`): `layoutMonth(entries: readonly FdyCalendarEntry[], opts: { month: string; weekStart: 'monday' | 'sunday'; maxPerDay: number; today: string | null }): FdyCalendarMonth`, `agendaDays(entries, { from: string; to: string }): FdyAgendaDay[]`, `isoOf(day: number): string`, `DAY_MS: number`. `FdyCalendarEntry = { key: string; start: string; end: string | null; allDay: boolean }`. `FdyCalendarRow = { kind: 'event'; key; span; continuesBefore; continuesAfter } | { kind: 'spacer' }`. `FdyCalendarDay = { date; inMonth; today; rows; hidden: string[]; all: string[] }`. `FdyAgendaDay = { date; items: { key; part; parts }[] }`. `useFreeday(rootRef)` from `adapters/vue/useFreeday.js`. Enhancer events on the root: `fdy-calendar-navigate` (cancelable, `{ month, view, reason }`), `fdy-calendar-open` (`{ key }`), `fdy-calendar-day` (cancelable, `{ date }`).
- Produces (Task 2 and Task 5 rely on these exact names):
  - `export type FdyCalendarLevel = 'success' | 'warning' | 'danger' | 'info'` in `adapters/core/calendar-layout.d.ts`.
  - `FdyCalendar` (default export of `FdyCalendar.vue`, re-exported from `@cahyo-dimas/freeday/vue`) with props `events`, `eventKey`, `startOf`, `endOf?`, `allDayOf?`, `levelOf?`, `lockedOf?`, `month`, `weekStart?`, `maxPerDay?`, `today?`; model `view` (`v-model:view`, default `'month'`); emits `update:month(month: string)`, `open(key: string)`, `day(request: FdyCalendarDayRequest)`; slot `event` with `{ event: T }`.
  - Types `FdyCalendarView = 'month' | 'agenda'` and `FdyCalendarDayRequest = { date: string; preventDefault: () => void }` exported from the SFC and from `adapters/vue/index.d.ts`.
  - `browser/entries/calendar-events.js` exporting `EVENTS`, `ACCESSORS`, `asRaw` (content below).
  - `browser/calendar-wrappers.mjs` exporting `calendarSuite(stack: string, file: string): void`. Fixture contract: `#vc` (controlled, `today="2026-12-05"`, the title as content), `#vd` (every default, `data-fdy-text-today="This month"`), `#raw` (`FreedayCalendar.render` on the same events), `window.cal` probe, `window.renderRaw(month, view, extra)`, `window.reports`.

- [ ] **Step 1: Add the level type to the core declarations**

In `adapters/core/calendar-layout.d.ts`, BEFORE:

```ts
export type FdyCalendarWeekStart = 'monday' | 'sunday';
```

AFTER:

```ts
export type FdyCalendarWeekStart = 'monday' | 'sunday';

/** An event's level: the badge vocabulary (`fdy-calendar__event--success` and the rest). null is neutral. */
export type FdyCalendarLevel = 'success' | 'warning' | 'danger' | 'info';
```

In `adapters/vue/index.d.ts`, line 93, BEFORE:

```ts
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay } from '../core/calendar-layout';
```

AFTER:

```ts
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarLevel, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay } from '../core/calendar-layout';
```

- [ ] **Step 2: The shared fixture events**

Create `browser/entries/calendar-events.js`:

```js
// The events both FdyCalendar fixtures (vue-calendar.js, react-calendar.tsx) render, in an app's own shape (id,
// from, to), with the accessors that read them, and the same events in the shape FreedayCalendar.render takes, for
// the raw calendar browser/calendar-wrappers.mjs compares the wrappers against. December 2026, Monday first:
// the 3rd holds four events (a bar and three timed ones), so with maxPerDay 3 it shows two rows and "+2 more".
export const EVENTS = [
  { id: 'cuti', title: 'Ani on leave', from: '2026-12-03', to: '2026-12-05', level: 'warning' },
  { id: 'proyek', title: 'Warehouse move', from: '2026-12-06', to: '2026-12-09', level: 'info' },
  { id: 'rapat', title: 'Standup', from: '2026-12-03T09:00', to: '2026-12-03T10:00' },
  { id: 'audit', title: 'Stock audit', from: '2026-12-03T13:30', to: '2026-12-03T15:00', level: 'danger' },
  { id: 'demo', title: 'Vendor demo', from: '2026-12-03T16:00' },
  { id: 'malam', title: 'Night shift', from: '2026-12-10T22:00', to: '2026-12-11T02:00' },
  { id: 'libur', title: 'Christmas', from: '2026-12-25', level: 'success', locked: true },
  { id: 'tahun', title: 'Year end', from: '2026-12-31', to: '2027-01-01' },
];

/** The wrapper props that read EVENTS. allDayOf is left out on purpose: its default (no time in startOf) is under test. */
export const ACCESSORS = {
  eventKey: (e) => e.id,
  startOf: (e) => e.from,
  endOf: (e) => e.to ?? null,
  levelOf: (e) => e.level ?? null,
  lockedOf: (e) => e.locked === true,
};

/** The same events as FreedayCalendar.render takes them. */
export const asRaw = (list) => list.map((e) => ({
  key: e.id, title: e.title, start: e.from, end: e.to ?? null, level: e.level ?? null, locked: e.locked === true,
}));
```

- [ ] **Step 3: The Vue fixture app**

Create `browser/entries/vue-calendar.js`:

```js
// A Vue app on FdyCalendar for browser/calendar-wrappers.mjs. #vc is controlled (month and view bound, with a probe
// that can refuse), today 2026-12-05 and the title as content, so its DOM can be compared with #raw, which
// FreedayCalendar.render draws from the same events. #vd takes every default: no slot (the key is the content), no
// today (the browser's date), no view binding (the wrapper keeps it). window.cal is the probe the suite drives.
import { createApp, h, ref } from 'vue';
import { FdyCalendar } from '../../adapters/vue/index.js';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

const month = ref('2026-12');
const view = ref('month');
const events = ref(EVENTS);
const options = ref({ weekStart: 'monday', maxPerDay: 3 });

window.cal = {
  asked: [], opened: [], days: [], refuse: false, preventDay: false,
  get month() { return month.value; },
  get view() { return view.value; },
  get events() { return events.value; },
  setEvents: (list) => { events.value = list; },
  rename: (id, title) => { events.value = events.value.map((e) => (e.id === id ? { ...e, title } : e)); },
  setOptions: (next) => { options.value = { ...options.value, ...next }; },
};
window.renderRaw = (m, v, extra) => window.FreedayCalendar.render(document.getElementById('raw'), asRaw(events.value),
  { month: m, view: v, today: '2026-12-05', ...(extra || {}) });

const app = createApp({
  setup() {
    return () => h('div', { class: 'stack' }, [
      h(FdyCalendar, {
        id: 'vc', events: events.value, ...ACCESSORS, today: '2026-12-05',
        weekStart: options.value.weekStart, maxPerDay: options.value.maxPerDay,
        month: month.value, view: view.value,
        'onUpdate:month': (m) => { window.cal.asked.push('month:' + m); if (!window.cal.refuse) month.value = m; },
        'onUpdate:view': (v) => { window.cal.asked.push('view:' + v); if (!window.cal.refuse) view.value = v; },
        onOpen: (key) => window.cal.opened.push(key),
        onDay: (r) => { window.cal.days.push(r.date); if (window.cal.preventDay) r.preventDefault(); },
      }, { event: ({ event }) => event.title }),
      h(FdyCalendar, { id: 'vd', events: events.value, ...ACCESSORS, month: '2026-12', 'data-fdy-text-today': 'This month' }),
    ]);
  },
});
app.config.errorHandler = (err) => { window.reports.push(err.name + ': ' + err.message); };
app.mount('#app');
window.renderRaw('2026-12', 'month');
```

Create `browser/fixtures/vue-calendar.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<title>fixture: a Vue app on FdyCalendar</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; } .stack, body { display: grid; gap: 32px; }</style>
<div id="app"></div>
<div id="raw"></div>
<script>window.reports = []; window.reportError = function (e) { window.reports.push(e.name + ': ' + e.message); };</script>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-calendar.js"></script>
</html>
```

In `browser/harness.mjs`, `buildEntries`, BEFORE:

```js
      join(HERE, 'entries', 'react-kanban-lanes.tsx'),
```

AFTER:

```js
      join(HERE, 'entries', 'react-kanban-lanes.tsx'),
      join(HERE, 'entries', 'vue-calendar.js'),
```

- [ ] **Step 4: Write the failing browser suite**

Create `browser/calendar-wrappers.mjs`:

```js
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

calendarSuite('Vue', 'vue-calendar.html');
```

In `package.json`, `scripts.test:browser`, BEFORE (substring):

```
browser/calendar.mjs browser/calendar-blazor.mjs browser/modal-phone.mjs
```

AFTER:

```
browser/calendar.mjs browser/calendar-blazor.mjs browser/calendar-wrappers.mjs browser/modal-phone.mjs
```

- [ ] **Step 5: Run it and see it fail**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/calendar-wrappers.mjs 2>&1 | tail -15
```

Expected: `git status --short dist/` prints nothing. The suite fails in `before` with an esbuild error naming `vue-calendar.js` and `No matching export in "adapters/vue/index.js" for import "FdyCalendar"`, and `# fail` is above 0.

- [ ] **Step 6: The component**

Create `adapters/vue/components/FdyCalendar.vue`:

```vue
<script setup lang="ts" generic="T">
import { computed, ref } from 'vue';
import { useFreeday } from '../useFreeday.js';
import { DAY_MS, agendaDays, isoOf, layoutMonth } from '../../core/calendar-layout.js';
import type { FdyAgendaDay, FdyCalendarEntry, FdyCalendarLevel, FdyCalendarMonth, FdyCalendarWeekStart } from '../../core/calendar-layout';

// A Vue wrapper over the kit's event calendar (freeday-calendar.js), as FdyKanban is over the board. It renders the
// markup of spec 2026-12-05-event-calendar-design.md §5 from the shared layout core, leaves every kit-owned element
// empty, and lets the enhancer fill the strings and run the keyboard grid, the day panel and focus. Every navigation
// is cancelled and reported, so the month and the view change only when the app passes them back. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** The two views the calendar draws. */
export type FdyCalendarView = 'month' | 'agenda';

/** A day click: a date, "+N more", Enter or Space on a date, or a tap on a phone cell. preventDefault() keeps the
 *  kit's day panel shut, so the app can open its own form instead. */
export interface FdyCalendarDayRequest { date: string; preventDefault: () => void }

/** What one event renders with, wherever it appears. */
interface CalendarItem<E> { event: E; cls: string; allDay: boolean; locked: boolean; time: string | null }
interface CalendarModel<E> { items: Map<string, CalendarItem<E>>; month: FdyCalendarMonth; agenda: FdyAgendaDay[]; today: string }

const LEVELS: ReadonlyArray<string> = ['success', 'warning', 'danger', 'info'];
const MONDAY_FIRST: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6, 7];
const SUNDAY_FIRST: ReadonlyArray<number> = [7, 1, 2, 3, 4, 5, 6];

const props = defineProps<{
  events: ReadonlyArray<T>;
  eventKey: (event: T) => string;
  startOf: (event: T) => string;
  endOf?: (event: T) => string | null;
  allDayOf?: (event: T) => boolean;
  levelOf?: (event: T) => FdyCalendarLevel | null;
  lockedOf?: (event: T) => boolean;
  month: string;
  weekStart?: FdyCalendarWeekStart;
  maxPerDay?: number;
  today?: string;
}>();

/* Bound with v-model:view, the parent owns the view and may keep the old one; unbound, the wrapper keeps it. */
const view = defineModel<FdyCalendarView>('view', { default: 'month' });

const emit = defineEmits<{
  'update:month': [month: string];
  open: [key: string];
  day: [request: FdyCalendarDayRequest];
}>();

defineSlots<{ event?: (scope: { event: T }) => unknown }>();

const root = ref<HTMLElement | null>(null);
useFreeday(root);

/** The viewer's own date as YYYY-MM-DD: the one place the browser's zone is read, on purpose (spec §3). */
function localToday(): string {
  const d = new Date();
  return String(d.getFullYear()).padStart(4, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-'
    + String(d.getDate()).padStart(2, '0');
}

/** The last date of a YYYY-MM month that layoutMonth has already accepted. */
function lastOfMonth(month: string): string {
  return isoOf(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1) / DAY_MS - 1);
}

/** The number a date button shows. */
function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

const model = computed<CalendarModel<T>>(() => {
  const items = new Map<string, CalendarItem<T>>();
  const entries: FdyCalendarEntry[] = props.events.map((event: T): FdyCalendarEntry => {
    const key = props.eventKey(event);
    const start = props.startOf(event);
    const allDay = props.allDayOf ? props.allDayOf(event) : typeof start === 'string' && start.indexOf('T') === -1;
    const level = props.levelOf ? (props.levelOf(event) ?? null) : null;
    if (level !== null && !LEVELS.includes(level)) {
      throw new TypeError(`FdyCalendar: event "${key}" has level ${JSON.stringify(level)}; use success, warning, danger, info or null.`);
    }
    items.set(key, {
      event,
      cls: level === null ? 'fdy-calendar__event' : 'fdy-calendar__event fdy-calendar__event--' + level,
      allDay,
      locked: props.lockedOf ? props.lockedOf(event) === true : false,
      time: allDay ? null : String(start).slice(11, 16),
    });
    return { key, start, end: props.endOf ? (props.endOf(event) ?? null) : null, allDay };
  });
  const today = props.today ?? localToday();
  /* The month layout runs in both views, so a bad event, month, weekStart, maxPerDay or today throws here, as
     FreedayCalendar.render does: nothing is dropped silently (spec §3). */
  const month = layoutMonth(entries, { month: props.month, weekStart: props.weekStart ?? 'monday', maxPerDay: props.maxPerDay ?? 3, today });
  const agenda = view.value === 'agenda' ? agendaDays(entries, { from: props.month + '-01', to: lastOfMonth(props.month) }) : [];
  return { items, month, agenda, today };
});

const weekdays = computed<ReadonlyArray<number>>(() => ((props.weekStart ?? 'monday') === 'monday' ? MONDAY_FIRST : SUNDAY_FIRST));

/** The render data of one event. The layout only names keys it was given, so a miss is a bug, reported as one. */
function item(key: string): CalendarItem<T> {
  const found = model.value.items.get(key);
  if (found === undefined) throw new TypeError(`FdyCalendar: the layout named the key "${key}", which no event has.`);
  return found;
}

function onNavigate(e: Event): void {
  /* The markup is Vue's: cancel the kit's request and hand the values to the parent, which renders what it accepts. */
  e.preventDefault();
  const asked = (e as CustomEvent<{ month: string; view: FdyCalendarView }>).detail;
  if (asked.view !== view.value) view.value = asked.view;
  if (asked.month !== props.month) emit('update:month', asked.month);
}
function onOpen(e: Event): void {
  emit('open', (e as CustomEvent<{ key: string }>).detail.key);
}
function onDay(e: Event): void {
  const date = (e as CustomEvent<{ date: string }>).detail.date;
  emit('day', { date, preventDefault: () => e.preventDefault() });
}
</script>

<template>
  <div ref="root" class="fdy-calendar" data-fdy-calendar :data-month="month" :data-view="view" :data-today="model.today"
       @fdy-calendar-navigate="onNavigate" @fdy-calendar-open="onOpen" @fdy-calendar-day="onDay">
    <div class="fdy-calendar__toolbar">
      <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button"></button>
      <button class="fdy-btn fdy-calendar__today" type="button"></button>
      <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button"></button>
      <h2 class="fdy-calendar__title"></h2>
      <div class="fdy-btn-group fdy-calendar__views" role="group">
        <button class="fdy-btn" type="button" data-view="month" :aria-pressed="view === 'month' ? 'true' : 'false'"></button>
        <button class="fdy-btn" type="button" data-view="agenda" :aria-pressed="view === 'agenda' ? 'true' : 'false'"></button>
      </div>
    </div>
    <div v-if="view === 'month'" class="fdy-calendar__month" role="grid">
      <div class="fdy-calendar__weekdays" role="row">
        <div v-for="w in weekdays" :key="w" class="fdy-calendar__weekday" role="columnheader" :data-weekday="w"></div>
      </div>
      <div v-for="week in model.month.weeks" :key="week.days[0].date" class="fdy-calendar__week" role="row">
        <div v-for="day in week.days" :key="day.date" class="fdy-calendar__day" role="gridcell" :data-date="day.date"
             :data-outside="day.inMonth ? undefined : ''" :data-today="day.today ? '' : undefined">
          <button class="fdy-calendar__date" type="button" tabindex="-1" :data-count="day.all.length">{{ dayOfMonth(day.date) }}</button>
          <ul class="fdy-calendar__rows">
            <template v-for="(row, i) in day.rows" :key="row.kind === 'event' ? 'e:' + row.key : 's:' + i">
              <li v-if="row.kind === 'event'" :class="item(row.key).cls" :data-key="row.key"
                  :data-all-day="item(row.key).allDay ? '' : undefined" :data-locked="item(row.key).locked ? '' : undefined"
                  :data-span="row.span > 1 ? row.span : undefined"
                  :data-continues-before="row.continuesBefore ? '' : undefined" :data-continues-after="row.continuesAfter ? '' : undefined">
                <button class="fdy-calendar__open" type="button" tabindex="-1">
                  <time v-if="item(row.key).time !== null" class="fdy-calendar__time" :datetime="item(row.key).time"></time>
                  <span class="fdy-calendar__label"><slot name="event" :event="item(row.key).event">{{ row.key }}</slot></span>
                </button>
              </li>
              <li v-else class="fdy-calendar__spacer" aria-hidden="true"></li>
            </template>
          </ul>
          <button v-if="day.hidden.length > 0" class="fdy-calendar__more" type="button" tabindex="-1" :data-count="day.hidden.length"></button>
          <span class="fdy-calendar__dots" aria-hidden="true"></span>
          <div v-if="day.all.length > 0" class="fdy-popover fdy-calendar__panel" role="dialog" hidden>
            <h3 class="fdy-calendar__panel-title"></h3>
            <ul class="fdy-calendar__list">
              <li v-for="k in day.all" :key="k" :class="item(k).cls" :data-key="k"
                  :data-all-day="item(k).allDay ? '' : undefined" :data-locked="item(k).locked ? '' : undefined">
                <button class="fdy-calendar__open" type="button">
                  <time v-if="item(k).time !== null" class="fdy-calendar__time" :datetime="item(k).time"></time>
                  <span class="fdy-calendar__label"><slot name="event" :event="item(k).event">{{ k }}</slot></span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="fdy-calendar__agenda">
      <div v-if="model.agenda.length === 0" class="fdy-state fdy-calendar__empty"><p class="fdy-state__title"></p></div>
      <section v-for="d in model.agenda" :key="d.date" class="fdy-calendar__agenda-day" :data-date="d.date">
        <h3 class="fdy-calendar__agenda-date"></h3>
        <ul class="fdy-calendar__list">
          <li v-for="it in d.items" :key="it.key" :class="item(it.key).cls" :data-key="it.key"
              :data-all-day="item(it.key).allDay ? '' : undefined" :data-locked="item(it.key).locked ? '' : undefined"
              :data-part="it.parts > 1 ? it.part : undefined" :data-parts="it.parts > 1 ? it.parts : undefined">
            <button class="fdy-calendar__open" type="button">
              <time v-if="item(it.key).time !== null" class="fdy-calendar__time" :datetime="item(it.key).time"></time>
              <span class="fdy-calendar__label"><slot name="event" :event="item(it.key).event">{{ it.key }}</slot></span>
              <span v-if="it.parts > 1" class="fdy-calendar__part"></span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
```

Notes for the implementer:
- `month` is a plain prop plus an `update:month` emit, on purpose: `v-model:month` works with it, and a parent that keeps the old month refuses the navigation. `defineModel('month')` would instead let the wrapper move on its own whenever the parent passes `month` without a listener (Vue's `useModel` rule), which breaks "month is controlled" (spec §9).
- If the `test/docs.test.mjs` `vueProps` regex cannot parse a line, change the declaration layout (one prop per line, two-space indent), never the test.

- [ ] **Step 7: Export it**

In `adapters/vue/index.js`, BEFORE:

```js
export { default as FdyKanban } from './components/FdyKanban.vue';
```

AFTER:

```js
export { default as FdyKanban } from './components/FdyKanban.vue';
export { default as FdyCalendar } from './components/FdyCalendar.vue';
```

In `adapters/vue/index.d.ts`, BEFORE:

```ts
export type { FdyKanbanColumn, FdyKanbanLane } from './components/FdyKanban.vue';
```

AFTER:

```ts
export type { FdyKanbanColumn, FdyKanbanLane } from './components/FdyKanban.vue';
export { default as FdyCalendar } from './components/FdyCalendar.vue';
export type { FdyCalendarView, FdyCalendarDayRequest } from './components/FdyCalendar.vue';
```

- [ ] **Step 8: The docs guard for wrappers that render an enhancer hook**

Run: `node --test test/docs.test.mjs 2>&1 | grep -E "^not ok|FdyCalendar"`

Expected: three failures. `a Vue/React wrapper that renders an enhancer hook ignores it or claims it` names `adapters/vue/components/FdyCalendar.vue renders [data-fdy-calendar] and neither marks it data-fdy-ignore nor claims fdyCalendarReady`, plus the two expected docs failures from Global Constraints.

`FdyCalendar` exists to hand its markup to `freeday-calendar.js`, exactly as `FdyKanban` hands its board to the board enhancer, so it joins the `delegating` map. In `test/docs.test.mjs`, BEFORE:

```js
  const delegating = { 'FdyKanban.vue': ['[data-fdy-board]', '[data-fdy-sortable]'], 'FdyKanban.tsx': ['[data-fdy-board]', '[data-fdy-sortable]'],
    /* FdyPopover binds its root itself through FreedayPopover.init, which stamps the ready flag. */
```

AFTER:

```js
  const delegating = { 'FdyKanban.vue': ['[data-fdy-board]', '[data-fdy-sortable]'], 'FdyKanban.tsx': ['[data-fdy-board]', '[data-fdy-sortable]'],
    /* FdyCalendar renders the calendar markup for freeday-calendar.js to init, as FdyKanban does the board's. */
    'FdyCalendar.vue': ['[data-fdy-calendar]'],
    /* FdyPopover binds its root itself through FreedayPopover.init, which stamps the ready flag. */
```

Run: `node --test 2>&1 | tail -9`

Expected: `# pass 280`, `# fail 2`, and `node --test 2>&1 | grep "^not ok"` lists exactly `COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)` and `every list of the typed wrappers names all of them`.

- [ ] **Step 9: Run the suite under both binaries**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/calendar-wrappers.mjs 2>&1 | tail -9
CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node --test browser/calendar-wrappers.mjs 2>&1 | tail -9
```

Expected, each run: `# tests 8`, `# pass 8`, `# fail 0`, `# skipped 0`.

If a parity assertion fails, the message shows both bodies: compare them line by line, fix the wrapper's markup to match `render()` (in `src/freeday-calendar.js`, `eventItem`, `monthView`, `agendaView`), never the enhancer.

- [ ] **Step 10: Mutation checks (each: change, run, see the named test fail, restore, see it pass)**

Run each with the headless-shell command from Step 9.
1. In `onNavigate`, delete `e.preventDefault();` → `Vue: navigation is cancelled and reported…` fails on `the wrapper cancelled the kit request` (`[false]`).
2. In `onDay`, replace `preventDefault: () => e.preventDefault()` with `preventDefault: () => undefined` → `Vue: open and day are reported…` fails on `a prevented day click opens no panel`.
3. In the cell row `<li>`, delete `:data-locked="item(row.key).locked ? '' : undefined"` → `Vue: Month view is the raw renderer's markup…` fails on `the wrapper renders what render() renders`.
4. In the agenda `<li>`, change `<slot name="event" :event="item(it.key).event">{{ it.key }}</slot>` to `{{ it.key }}` → `Vue: content renders in the cell, the panel and the agenda…` fails on the last `deepEqual`.
5. In the `model` computed, delete the `if (level !== null && !LEVELS.includes(level)) { … }` block → `Vue: a bad event throws a TypeError…` fails (the "odd" wait times out).

Restore every change; `git diff adapters/vue/components/FdyCalendar.vue` must show nothing against your Step 6 content, and the suite is green again.

- [ ] **Step 11: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add adapters/core/calendar-layout.d.ts adapters/vue/components/FdyCalendar.vue adapters/vue/index.js adapters/vue/index.d.ts \
  browser/entries/calendar-events.js browser/entries/vue-calendar.js browser/fixtures/vue-calendar.html browser/calendar-wrappers.mjs \
  browser/harness.mjs package.json test/docs.test.mjs
git status --short
git commit -m "$(cat <<'EOF'
feat(vue): FdyCalendar over the event calendar

The wrapper renders the spec markup from the layout core, leaves the kit's
strings to the enhancer, and cancels every navigation so the month and the
view change only when the app passes them back. A browser suite holds its
DOM to what FreedayCalendar.render draws for the same events.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

Expected: `git status --short` before the commit lists only the eleven staged paths (no `browser/.build/`).

---

### Task 2: React `FdyCalendar`

**Files:**
- Create: `adapters/react/components/FdyCalendar.tsx`, `browser/entries/react-calendar.tsx`, `browser/fixtures/react-calendar.html`
- Modify: `adapters/react/index.js` (after line 16, the `FdyKanban` export), `adapters/react/index.d.ts` (lines 114-115), `browser/harness.mjs` (`buildEntries`), `browser/calendar-wrappers.mjs` (last line), `test/docs.test.mjs` (the `delegating` map)

**Interfaces:**
- Consumes (from Task 1): `FdyCalendarLevel` in `adapters/core/calendar-layout.d.ts`; `browser/entries/calendar-events.js` exporting `EVENTS` (objects `{ id, title, from, to?, level?, locked? }`), `ACCESSORS` (`{ eventKey, startOf, endOf, levelOf, lockedOf }`) and `asRaw(list)`; `calendarSuite(stack: string, file: string)` in `browser/calendar-wrappers.mjs`, whose fixture contract is `#vc` (controlled month and view through a probe that can refuse, `today="2026-12-05"`, the title as content, `weekStart` and `maxPerDay` from `window.cal.setOptions`), `#vd` (every default plus `data-fdy-text-today="This month"`), `#raw` (drawn by `window.renderRaw(month, view, extra)`), `window.cal = { asked, opened, days, refuse, preventDay, month, view, events, setEvents, rename, setOptions }` and `window.reports` (errors as `"Name: message"`). The layout core API is as in Task 1's Interfaces.
- Produces: `FdyCalendar<T>(props: FdyCalendarProps<T>): JSX.Element` and the types `FdyCalendarProps<T>`, `FdyCalendarView`, `FdyCalendarDayRequest`, exported from `@cahyo-dimas/freeday/react`; `FdyCalendarLevel` re-exported there from the core. Props: `events`, `eventKey`, `startOf`, `endOf?`, `allDayOf?`, `levelOf?`, `lockedOf?`, `month`, `onMonthChange?`, `view?`, `onViewChange?`, `weekStart?`, `maxPerDay?`, `today?`, `renderEvent?`, `onOpen?`, `onDay?`, `id?`, and `data-fdy-text-*`.

- [ ] **Step 1: The React fixture app**

Create `browser/entries/react-calendar.tsx`:

```tsx
// A React app on FdyCalendar: mirrors vue-calendar.js (same events, probe and fixture contract), so
// browser/calendar-wrappers.mjs runs one suite on both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyCalendar } from '../../adapters/react/index.js';
import type { FdyCalendarView } from '../../adapters/react/index';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

interface CalEvent { id: string; title: string; from: string; to?: string; level?: 'success' | 'warning' | 'danger' | 'info'; locked?: boolean }
interface Options { weekStart: 'monday' | 'sunday'; maxPerDay: number }
interface Probe {
  asked: string[]; opened: string[]; days: string[]; refuse: boolean; preventDay: boolean;
  readonly month: string; readonly view: FdyCalendarView; readonly events: CalEvent[];
  setEvents: (list: CalEvent[]) => void; rename: (id: string, title: string) => void; setOptions: (next: Partial<Options>) => void;
}
declare global {
  interface Window {
    cal: Probe; reports: string[];
    renderRaw: (month: string, view: FdyCalendarView, extra?: Partial<Options>) => void;
    FreedayCalendar: { render: (el: HTMLElement, events: unknown[], opts: object) => void };
  }
}

let current: { month: string; view: FdyCalendarView; events: CalEvent[] } = { month: '2026-12', view: 'month', events: EVENTS };
window.cal = {
  asked: [], opened: [], days: [], refuse: false, preventDay: false,
  get month() { return current.month; },
  get view() { return current.view; },
  get events() { return current.events; },
  setEvents: () => undefined, rename: () => undefined, setOptions: () => undefined,
};
window.renderRaw = (m, v, extra) => window.FreedayCalendar.render(document.getElementById('raw') as HTMLElement, asRaw(current.events),
  { month: m, view: v, today: '2026-12-05', ...(extra || {}) });

function App(): JSX.Element {
  const [month, setMonth] = useState<string>('2026-12');
  const [view, setView] = useState<FdyCalendarView>('month');
  const [events, setEvents] = useState<CalEvent[]>(EVENTS);
  const [options, setOptions] = useState<Options>({ weekStart: 'monday', maxPerDay: 3 });
  current = { month, view, events };
  window.cal.setEvents = (list) => setEvents(list);
  window.cal.rename = (id, title) => setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, title } : e)));
  window.cal.setOptions = (next) => setOptions((prev) => ({ ...prev, ...next }));
  return (
    <div className="stack">
      <FdyCalendar<CalEvent> id="vc" events={events} {...ACCESSORS} today="2026-12-05"
        weekStart={options.weekStart} maxPerDay={options.maxPerDay} month={month} view={view}
        onMonthChange={(m) => { window.cal.asked.push('month:' + m); if (!window.cal.refuse) setMonth(m); }}
        onViewChange={(v) => { window.cal.asked.push('view:' + v); if (!window.cal.refuse) setView(v); }}
        onOpen={(key) => { window.cal.opened.push(key); }}
        onDay={(r) => { window.cal.days.push(r.date); if (window.cal.preventDay) r.preventDefault(); }}
        renderEvent={(e) => e.title} />
      <FdyCalendar<CalEvent> id="vd" events={events} {...ACCESSORS} month="2026-12" data-fdy-text-today="This month" />
    </div>
  );
}

createRoot(document.getElementById('app') as HTMLElement, {
  onUncaughtError: (err: unknown) => { const e = err as Error; window.reports.push(e.name + ': ' + e.message); },
}).render(<App />);
window.renderRaw('2026-12', 'month');
```

Create `browser/fixtures/react-calendar.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<title>fixture: a React app on FdyCalendar</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; } .stack, body { display: grid; gap: 32px; }</style>
<div id="app"></div>
<div id="raw"></div>
<script>window.reports = []; window.reportError = function (e) { window.reports.push(e.name + ': ' + e.message); };</script>
<script src="../../dist/freeday.js"></script>
<script src="../.build/react-calendar.js"></script>
</html>
```

In `browser/harness.mjs`, `buildEntries`, BEFORE:

```js
      join(HERE, 'entries', 'vue-calendar.js'),
```

AFTER:

```js
      join(HERE, 'entries', 'vue-calendar.js'),
      join(HERE, 'entries', 'react-calendar.tsx'),
```

In `browser/calendar-wrappers.mjs`, BEFORE (last line):

```js
calendarSuite('Vue', 'vue-calendar.html');
```

AFTER:

```js
calendarSuite('Vue', 'vue-calendar.html');
calendarSuite('React', 'react-calendar.html');
```

- [ ] **Step 2: Run it and see it fail**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/calendar-wrappers.mjs 2>&1 | tail -15
```

Expected: `dist/` unchanged; `before` fails with an esbuild error `No matching export in "adapters/react/index.js" for import "FdyCalendar"`.

- [ ] **Step 3: The component**

Create `adapters/react/components/FdyCalendar.tsx`:

```tsx
import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';
import { DAY_MS, agendaDays, isoOf, layoutMonth } from '../../core/calendar-layout.js';
import type { FdyAgendaDay, FdyCalendarEntry, FdyCalendarLevel, FdyCalendarMonth, FdyCalendarWeekStart } from '../../core/calendar-layout';

// A React wrapper over the kit's event calendar (freeday-calendar.js), as FdyKanban is over the board. It renders the
// markup of spec 2026-12-05-event-calendar-design.md §5 from the shared layout core, leaves every kit-owned element
// empty, and lets the enhancer fill the strings and run the keyboard grid, the day panel and focus. Every navigation
// is cancelled and reported, so the month and the view change only when the app passes them back. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** The two views the calendar draws. */
export type FdyCalendarView = 'month' | 'agenda';

/** A day click: a date, "+N more", Enter or Space on a date, or a tap on a phone cell. preventDefault() keeps the
 *  kit's day panel shut, so the app can open its own form instead. */
export interface FdyCalendarDayRequest { date: string; preventDefault: () => void }

export interface FdyCalendarProps<T> {
  events: ReadonlyArray<T>;
  eventKey: (event: T) => string;
  startOf: (event: T) => string;
  endOf?: (event: T) => string | null;
  allDayOf?: (event: T) => boolean;
  levelOf?: (event: T) => FdyCalendarLevel | null;
  lockedOf?: (event: T) => boolean;
  month: string;
  onMonthChange?: (month: string) => void;
  view?: FdyCalendarView;
  onViewChange?: (view: FdyCalendarView) => void;
  weekStart?: FdyCalendarWeekStart;
  maxPerDay?: number;
  today?: string;
  renderEvent?: (event: T) => ReactNode;
  onOpen?: (key: string) => void;
  onDay?: (request: FdyCalendarDayRequest) => void;
  id?: string;
  /** Text overrides for the calendar (e.g. `data-fdy-text-today`); they land on the root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

/** What one event renders with, wherever it appears. */
interface CalendarItem<E> { event: E; cls: string; allDay: boolean; locked: boolean; time: string | null }
interface CalendarModel<E> { items: Map<string, CalendarItem<E>>; month: FdyCalendarMonth; agenda: FdyAgendaDay[]; today: string }
/** Where one event is drawn: a row in a day cell, a line in a day panel, or a line in the agenda. */
interface EventPlace {
  key: string;
  tabIndex: number | undefined;
  span: number | undefined;
  before: boolean;
  after: boolean;
  part: number | undefined;
  parts: number | undefined;
}

const LEVELS: ReadonlyArray<string> = ['success', 'warning', 'danger', 'info'];
const MONDAY_FIRST: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6, 7];
const SUNDAY_FIRST: ReadonlyArray<number> = [7, 1, 2, 3, 4, 5, 6];

/** The viewer's own date as YYYY-MM-DD: the one place the browser's zone is read, on purpose (spec §3). */
function localToday(): string {
  const d = new Date();
  return String(d.getFullYear()).padStart(4, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-'
    + String(d.getDate()).padStart(2, '0');
}

/** The last date of a YYYY-MM month that layoutMonth has already accepted. */
function lastOfMonth(month: string): string {
  return isoOf(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1) / DAY_MS - 1);
}

/** The number a date button shows. */
function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** A boolean data attribute: present and empty, or absent. */
function flag(on: boolean): '' | undefined {
  return on ? '' : undefined;
}

export function FdyCalendar<T>(props: FdyCalendarProps<T>): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const latest = useRef<FdyCalendarProps<T>>(props);
  latest.current = props;
  /* Given, `view` is the parent's and it may keep the old one; left out, the wrapper keeps it here. */
  const [localView, setLocalView] = useState<FdyCalendarView>('month');
  const view: FdyCalendarView = props.view ?? localView;
  const viewNow = useRef<FdyCalendarView>(view);
  viewNow.current = view;

  const model = useMemo<CalendarModel<T>>(() => {
    const items = new Map<string, CalendarItem<T>>();
    const entries: FdyCalendarEntry[] = props.events.map((event: T): FdyCalendarEntry => {
      const key = props.eventKey(event);
      const start = props.startOf(event);
      const allDay = props.allDayOf ? props.allDayOf(event) : typeof start === 'string' && start.indexOf('T') === -1;
      const level = props.levelOf ? (props.levelOf(event) ?? null) : null;
      if (level !== null && !LEVELS.includes(level)) {
        throw new TypeError(`FdyCalendar: event "${key}" has level ${JSON.stringify(level)}; use success, warning, danger, info or null.`);
      }
      items.set(key, {
        event,
        cls: level === null ? 'fdy-calendar__event' : 'fdy-calendar__event fdy-calendar__event--' + level,
        allDay,
        locked: props.lockedOf ? props.lockedOf(event) === true : false,
        time: allDay ? null : String(start).slice(11, 16),
      });
      return { key, start, end: props.endOf ? (props.endOf(event) ?? null) : null, allDay };
    });
    const today = props.today ?? localToday();
    /* The month layout runs in both views, so a bad event, month, weekStart, maxPerDay or today throws here, as
       FreedayCalendar.render does: nothing is dropped silently (spec §3). */
    const month = layoutMonth(entries, { month: props.month, weekStart: props.weekStart ?? 'monday', maxPerDay: props.maxPerDay ?? 3, today });
    const agenda = view === 'agenda' ? agendaDays(entries, { from: props.month + '-01', to: lastOfMonth(props.month) }) : [];
    return { items, month, agenda, today };
  }, [props.events, props.eventKey, props.startOf, props.endOf, props.allDayOf, props.levelOf, props.lockedOf,
    props.month, props.weekStart, props.maxPerDay, props.today, view]);
  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));

  /* Custom DOM events: React has no synthetic handlers for them, so they are native listeners that read the latest
     props through a ref. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onNavigate = (e: Event): void => {
      /* The markup is React's: cancel the kit's request and hand the values to the parent. */
      e.preventDefault();
      const asked = (e as CustomEvent<{ month: string; view: FdyCalendarView }>).detail;
      const now = latest.current;
      if (asked.view !== viewNow.current) {
        if (now.view === undefined) { viewNow.current = asked.view; setLocalView(asked.view); }
        now.onViewChange?.(asked.view);
      }
      if (asked.month !== now.month) now.onMonthChange?.(asked.month);
    };
    const onOpen = (e: Event): void => { latest.current.onOpen?.((e as CustomEvent<{ key: string }>).detail.key); };
    const onDay = (e: Event): void => {
      const date = (e as CustomEvent<{ date: string }>).detail.date;
      latest.current.onDay?.({ date, preventDefault: () => e.preventDefault() });
    };
    el.addEventListener('fdy-calendar-navigate', onNavigate);
    el.addEventListener('fdy-calendar-open', onOpen);
    el.addEventListener('fdy-calendar-day', onDay);
    return () => {
      el.removeEventListener('fdy-calendar-navigate', onNavigate);
      el.removeEventListener('fdy-calendar-open', onOpen);
      el.removeEventListener('fdy-calendar-day', onDay);
    };
  }, []);

  /** The render data of one event. The layout only names keys it was given, so a miss is a bug, reported as one. */
  const item = (key: string): CalendarItem<T> => {
    const found = model.items.get(key);
    if (found === undefined) throw new TypeError(`FdyCalendar: the layout named the key "${key}", which no event has.`);
    return found;
  };
  const content = (key: string): ReactNode => (props.renderEvent ? props.renderEvent(item(key).event) : key);
  const eventItem = (place: EventPlace): JSX.Element => {
    const it = item(place.key);
    return (
      <li key={place.key} className={it.cls} data-key={place.key} data-all-day={flag(it.allDay)} data-locked={flag(it.locked)}
          data-span={place.span} data-continues-before={flag(place.before)} data-continues-after={flag(place.after)}
          data-part={place.part} data-parts={place.parts}>
        <button className="fdy-calendar__open" type="button" tabIndex={place.tabIndex}>
          {it.time !== null ? <time className="fdy-calendar__time" dateTime={it.time} /> : null}
          <span className="fdy-calendar__label">{content(place.key)}</span>
          {place.parts !== undefined ? <span className="fdy-calendar__part" /> : null}
        </button>
      </li>
    );
  };
  const weekdays = (props.weekStart ?? 'monday') === 'monday' ? MONDAY_FIRST : SUNDAY_FIRST;

  return (
    <div ref={root} {...texts} id={props.id} className="fdy-calendar" data-fdy-calendar="" data-month={props.month}
         data-view={view} data-today={model.today}>
      <div className="fdy-calendar__toolbar">
        <button className="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button" />
        <button className="fdy-btn fdy-calendar__today" type="button" />
        <button className="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button" />
        <h2 className="fdy-calendar__title" />
        <div className="fdy-btn-group fdy-calendar__views" role="group">
          <button className="fdy-btn" type="button" data-view="month" aria-pressed={view === 'month' ? 'true' : 'false'} />
          <button className="fdy-btn" type="button" data-view="agenda" aria-pressed={view === 'agenda' ? 'true' : 'false'} />
        </div>
      </div>
      {view === 'month' ? (
        <div className="fdy-calendar__month" role="grid">
          <div className="fdy-calendar__weekdays" role="row">
            {weekdays.map((w) => <div key={w} className="fdy-calendar__weekday" role="columnheader" data-weekday={w} />)}
          </div>
          {model.month.weeks.map((week) => (
            <div key={week.days[0].date} className="fdy-calendar__week" role="row">
              {week.days.map((day) => (
                <div key={day.date} className="fdy-calendar__day" role="gridcell" data-date={day.date}
                     data-outside={flag(!day.inMonth)} data-today={flag(day.today)}>
                  <button className="fdy-calendar__date" type="button" tabIndex={-1} data-count={day.all.length}>{dayOfMonth(day.date)}</button>
                  <ul className="fdy-calendar__rows">
                    {day.rows.map((row, i) => (row.kind === 'event'
                      ? eventItem({ key: row.key, tabIndex: -1, span: row.span > 1 ? row.span : undefined, before: row.continuesBefore,
                        after: row.continuesAfter, part: undefined, parts: undefined })
                      : <li key={'\u0000spacer' + i} className="fdy-calendar__spacer" aria-hidden="true" />))}
                  </ul>
                  {day.hidden.length > 0
                    ? <button className="fdy-calendar__more" type="button" tabIndex={-1} data-count={day.hidden.length} />
                    : null}
                  <span className="fdy-calendar__dots" aria-hidden="true" />
                  {day.all.length > 0 ? (
                    <div className="fdy-popover fdy-calendar__panel" role="dialog" hidden>
                      <h3 className="fdy-calendar__panel-title" />
                      <ul className="fdy-calendar__list">
                        {day.all.map((k) => eventItem({ key: k, tabIndex: undefined, span: undefined, before: false, after: false, part: undefined, parts: undefined }))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="fdy-calendar__agenda">
          {model.agenda.length === 0 ? <div className="fdy-state fdy-calendar__empty"><p className="fdy-state__title" /></div> : null}
          {model.agenda.map((d) => (
            <section key={d.date} className="fdy-calendar__agenda-day" data-date={d.date}>
              <h3 className="fdy-calendar__agenda-date" />
              <ul className="fdy-calendar__list">
                {d.items.map((it) => eventItem({ key: it.key, tabIndex: undefined, span: undefined, before: false, after: false,
                  part: it.parts > 1 ? it.part : undefined, parts: it.parts > 1 ? it.parts : undefined }))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Export it and register the docs guard**

In `adapters/react/index.js`, BEFORE:

```js
export { FdyKanban } from './components/FdyKanban.tsx';
```

AFTER:

```js
export { FdyKanban } from './components/FdyKanban.tsx';
export { FdyCalendar } from './components/FdyCalendar.tsx';
```

In `adapters/react/index.d.ts`, BEFORE:

```ts
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay } from '../core/calendar-layout';
export { FdyKanban, type FdyKanbanProps, type FdyKanbanColumn, type FdyKanbanLane } from './components/FdyKanban';
```

AFTER:

```ts
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarLevel, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay } from '../core/calendar-layout';
export { FdyKanban, type FdyKanbanProps, type FdyKanbanColumn, type FdyKanbanLane } from './components/FdyKanban';
export { FdyCalendar, type FdyCalendarProps, type FdyCalendarView, type FdyCalendarDayRequest } from './components/FdyCalendar';
```

In `test/docs.test.mjs`, BEFORE:

```js
    'FdyCalendar.vue': ['[data-fdy-calendar]'],
```

AFTER:

```js
    'FdyCalendar.vue': ['[data-fdy-calendar]'], 'FdyCalendar.tsx': ['[data-fdy-calendar]'],
```

Run:

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
npm run typecheck:react
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
```

Expected: `typecheck:react` exits 0 with no output after the npm banner. `node --test`: `# pass 280`, `# fail 2`, the two `not ok` lines being exactly the expected docs tests from Global Constraints.

- [ ] **Step 5: Run the suite under both binaries**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/calendar-wrappers.mjs 2>&1 | tail -9
CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node --test browser/calendar-wrappers.mjs 2>&1 | tail -9
```

Expected, each run: `# tests 16`, `# pass 16`, `# fail 0`, `# skipped 0`.

- [ ] **Step 6: Mutation checks (each: change, run with headless-shell, see the named test fail, restore, see it pass)**

1. In `onNavigate`, delete `e.preventDefault();` → `React: navigation is cancelled and reported…` fails on `the wrapper cancelled the kit request`.
2. In `onNavigate`, delete the line `if (now.view === undefined) { viewNow.current = asked.view; setLocalView(asked.view); }` → `React: content renders in the cell, the panel and the agenda…` fails (the `#vd` agenda never appears).
3. In `onDay`, replace `preventDefault: () => e.preventDefault()` with `preventDefault: () => undefined` → `React: open and day are reported…` fails on `a prevented day click opens no panel`.
4. In `eventItem`, delete `data-locked={flag(it.locked)}` → `React: Month view is the raw renderer's markup…` fails on `the wrapper renders what render() renders`.

Restore every change and re-run: 16 pass.

- [ ] **Step 7: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add adapters/react/components/FdyCalendar.tsx adapters/react/index.js adapters/react/index.d.ts \
  browser/entries/react-calendar.tsx browser/fixtures/react-calendar.html browser/harness.mjs browser/calendar-wrappers.mjs test/docs.test.mjs
git status --short
git commit -m "$(cat <<'EOF'
feat(react): FdyCalendar over the event calendar

Same markup, contract and suite as the Vue wrapper. view is controlled
when given and kept by the wrapper otherwise; month is always the app's.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: Blazor `FdyCalendar` and its bUnit tests

**Files:**
- Create: `adapters/blazor/FdyCalendarTypes.cs`, `adapters/blazor/FdyCalendar.razor`, `adapters/blazor/FdyCalendar.razor.cs`, `test/blazor/FdyCalendarTests.cs`

**Interfaces:**
- Consumes: `FreedayComponentBase<TSelf>` (`adapters/blazor/FreedayComponentBase.cs`): `protected IJSRuntime JS`, `protected ElementReference Root`, `protected DotNetObjectReference<TSelf> Self`, overridable `ValueTask OnHydratedAsync()` (runs once after the first render, right after `FreedayBlazor.initAll(Root)`) and `ValueTask CleanupAsync()`; its `OnAfterRenderAsync` is the hydration hook, so do not override it. `FdyCalendarLayout.LayoutMonth(IReadOnlyList<FdyCalendarEntry> entries, string month, FdyWeekStart weekStart, int maxPerDay, string? today): FdyCalendarMonth` and `FdyCalendarLayout.AgendaDays(IReadOnlyList<FdyCalendarEntry> entries, string from, string to): IReadOnlyList<FdyAgendaDay>`; records `FdyCalendarEntry(string Key, string Start, string? End, bool AllDay)`, `FdyCalendarMonth(Weeks)`, `FdyCalendarWeek(Days)`, `FdyCalendarDay(Date, InMonth, Today, Rows, Hidden, All)`, `FdyCalendarRow(Kind, Key, Span, ContinuesBefore, ContinuesAfter)`, `FdyCalendarRowKind { Event, Spacer }`, `FdyAgendaDay(Date, Items)`, `FdyAgendaItem(Key, Part, Parts)`, enum `FdyWeekStart { Monday, Sunday }` (all in `adapters/blazor/FdyCalendarLayout.cs`; the layout throws `ArgumentException` for a bad event and `ArgumentOutOfRangeException` for a bad month, today or maxPerDay). JS: `FreedayBlazor.calendarOn(root, dotNetRef, { navigate, open, day? })` returns an `int` token, cancels `fdy-calendar-navigate` (and `fdy-calendar-day` when `day` is a non-null name) in the same turn, and forwards `{ month, view, reason }`, `{ key }`, `{ date }`; `FreedayBlazor.off(token)`; `FreedayBlazor.today()` returns the browser's `YYYY-MM-DD`; `FreedayCalendar.openDay(root, iso)` returns `bool`.
- Produces (Task 4 and Task 5 rely on these):
  - `adapters/blazor/FdyCalendarTypes.cs`: `enum FdyCalendarView { Month, Agenda }`, `enum FdyCalendarLevel { Success, Warning, Danger, Info }`, `sealed record FdyCalendarNavigate(string Month, string View, string Reason)`, `sealed record FdyCalendarOpen(string Key)`, `sealed record FdyCalendarDayClick(string Date)`, `sealed class FdyCalendarDayRequest` (`string Date`, `bool DefaultPrevented`, `void PreventDefault()`).
  - `FdyCalendar<TEvent>` parameters: `Events` (`IReadOnlyList<TEvent>`, required), `EventKey` (`Func<TEvent, string>`, required), `StartOf` (`Func<TEvent, string>`, required), `EndOf` (`Func<TEvent, string?>?`), `AllDayOf` (`Func<TEvent, bool>?`), `LevelOf` (`Func<TEvent, FdyCalendarLevel?>?`), `LockedOf` (`Func<TEvent, bool>?`), `Month` (`string`, required) + `MonthChanged` (`EventCallback<string>`), `View` (`FdyCalendarView`, default `Month`) + `ViewChanged` (`EventCallback<FdyCalendarView>`), `WeekStart` (`FdyWeekStart`, default `Monday`), `MaxPerDay` (`int`, default 3), `Today` (`string?`), `EventContent` (`RenderFragment<TEvent>?`), `OnOpen` (`EventCallback<string>`), `OnDay` (`EventCallback<FdyCalendarDayRequest>`), `AdditionalAttributes` (unmatched). `[JSInvokable]` methods `HandleNavigate(FdyCalendarNavigate)`, `HandleOpen(FdyCalendarOpen)`, `HandleDay(FdyCalendarDayClick)`.

- [ ] **Step 1: Write the failing bUnit tests**

Create `test/blazor/FdyCalendarTests.cs`:

```cs
using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using System.Text.Json;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendar: the spec §5 markup from FdyCalendarLayout, controlled Month and View, OnOpen and OnDay, and
/// "today" read from the browser (FreedayBlazor.today) after the first render, never from DateTime.Today.</summary>
public class FdyCalendarTests : BunitContext
{
    private sealed record Ev(string Id, string Title, string From, string? To, FdyCalendarLevel? Level, bool Locked);

    /// <summary>December 2026, the same events as the Vue and React fixtures.</summary>
    private static readonly IReadOnlyList<Ev> December = new List<Ev>
    {
        new("cuti", "Ani on leave", "2026-12-03", "2026-12-05", FdyCalendarLevel.Warning, false),
        new("proyek", "Warehouse move", "2026-12-06", "2026-12-09", FdyCalendarLevel.Info, false),
        new("rapat", "Standup", "2026-12-03T09:00", "2026-12-03T10:00", null, false),
        new("audit", "Stock audit", "2026-12-03T13:30", "2026-12-03T15:00", FdyCalendarLevel.Danger, false),
        new("demo", "Vendor demo", "2026-12-03T16:00", null, null, false),
        new("malam", "Night shift", "2026-12-10T22:00", "2026-12-11T02:00", null, false),
        new("libur", "Christmas", "2026-12-25", null, FdyCalendarLevel.Success, true),
        new("tahun", "Year end", "2026-12-31", "2027-01-01", null, false),
    };

    public FdyCalendarTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.calendarOn", _ => true).SetResult(9);
        JSInterop.Setup<bool>("FreedayCalendar.openDay", _ => true).SetResult(true);
    }

    private IRenderedComponent<FdyCalendar<Ev>> Calendar(IReadOnlyList<Ev> events, string month,
        Action<ComponentParameterCollectionBuilder<FdyCalendar<Ev>>> more)
        => Render<FdyCalendar<Ev>>(p =>
        {
            p.Add(c => c.Events, events).Add(c => c.EventKey, e => e.Id).Add(c => c.StartOf, e => e.From)
             .Add(c => c.EndOf, e => e.To).Add(c => c.LevelOf, e => e.Level).Add(c => c.LockedOf, e => e.Locked)
             .Add(c => c.Month, month);
            more(p);
        });

    private static IReadOnlyList<FdyCalendarEntry> Entries(IReadOnlyList<Ev> events)
        => events.Select(e => new FdyCalendarEntry(e.Id, e.From, e.To, !e.From.Contains('T'))).ToList();

    [Fact]
    public void Month_view_renders_the_markup_contract_from_the_layout()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        var root = cut.Find(".fdy-calendar");
        Assert.True(root.HasAttribute("data-fdy-calendar"));
        Assert.Equal("2026-12", root.GetAttribute("data-month"));
        Assert.Equal("month", root.GetAttribute("data-view"));
        Assert.Equal("2026-12-05", root.GetAttribute("data-today"));
        Assert.Equal("true", cut.Find(".fdy-calendar__views [data-view='month']").GetAttribute("aria-pressed"));
        Assert.Equal("false", cut.Find(".fdy-calendar__views [data-view='agenda']").GetAttribute("aria-pressed"));
        Assert.Equal(new[] { "1", "2", "3", "4", "5", "6", "7" }, cut.FindAll(".fdy-calendar__weekday").Select(w => w.GetAttribute("data-weekday")));
        Assert.Equal("", cut.Find(".fdy-calendar__title").TextContent);
        Assert.Equal("", cut.Find(".fdy-calendar__today").TextContent);

        /* Every day against the C# layout: rows (event keys, "-" for a spacer), "+N more" count and the panel's list. */
        var expected = FdyCalendarLayout.LayoutMonth(Entries(December), "2026-12", FdyWeekStart.Monday, 3, "2026-12-05");
        Assert.Equal(expected.Weeks.Count, cut.FindAll(".fdy-calendar__week").Count);
        foreach (var day in expected.Weeks.SelectMany(w => w.Days))
        {
            var cell = cut.Find($".fdy-calendar__day[data-date='{day.Date}']");
            Assert.Equal(day.Rows.Select(r => r.Kind == FdyCalendarRowKind.Event ? r.Key! : "-"),
                cell.QuerySelectorAll(".fdy-calendar__rows > li").Select(li => li.GetAttribute("data-key") ?? "-"));
            Assert.Equal(day.All.Count.ToString(), cell.QuerySelector(".fdy-calendar__date")!.GetAttribute("data-count"));
            var more = cell.QuerySelector(".fdy-calendar__more");
            Assert.Equal(day.Hidden.Count, more is null ? 0 : int.Parse(more.GetAttribute("data-count")!));
            var panel = cell.QuerySelector(".fdy-calendar__panel");
            Assert.Equal(day.All, panel is null ? Array.Empty<string>() : panel.QuerySelectorAll(".fdy-calendar__list > li").Select(li => li.GetAttribute("data-key")!).ToArray());
            Assert.Equal(!day.InMonth, cell.HasAttribute("data-outside"));
            Assert.Equal(day.Today, cell.HasAttribute("data-today"));
        }

        var d3 = cut.Find(".fdy-calendar__day[data-date='2026-12-03']");
        var date = d3.QuerySelector(".fdy-calendar__date")!;
        Assert.Equal("3", date.TextContent);
        Assert.Equal("-1", date.GetAttribute("tabindex"));
        var bar = d3.QuerySelector(".fdy-calendar__rows [data-key='cuti']")!;
        Assert.Equal("fdy-calendar__event fdy-calendar__event--warning", bar.GetAttribute("class"));
        Assert.Equal("3", bar.GetAttribute("data-span"));
        Assert.True(bar.HasAttribute("data-all-day"));
        Assert.Null(bar.GetAttribute("style"));
        Assert.Equal("-1", bar.QuerySelector(".fdy-calendar__open")!.GetAttribute("tabindex"));
        Assert.Equal("cuti", bar.QuerySelector(".fdy-calendar__label")!.TextContent);
        var rapat = d3.QuerySelector(".fdy-calendar__rows [data-key='rapat']")!;
        Assert.Equal("fdy-calendar__event", rapat.GetAttribute("class"));
        Assert.False(rapat.HasAttribute("data-all-day"));
        Assert.Equal("09:00", rapat.QuerySelector(".fdy-calendar__open > time.fdy-calendar__time")!.GetAttribute("datetime"));
        Assert.Equal("", rapat.QuerySelector("time")!.TextContent);
        Assert.Equal("", d3.QuerySelector(".fdy-calendar__more")!.TextContent);
        Assert.Equal("true", d3.QuerySelector(".fdy-calendar__dots")!.GetAttribute("aria-hidden"));
        var panel3 = d3.QuerySelector(".fdy-calendar__panel")!;
        Assert.True(panel3.HasAttribute("hidden"));
        Assert.Equal("dialog", panel3.GetAttribute("role"));
        Assert.Equal("", panel3.QuerySelector(".fdy-calendar__panel-title")!.TextContent);
        Assert.Null(panel3.QuerySelector(".fdy-calendar__open")!.GetAttribute("tabindex"));
        Assert.Equal("true", cut.Find(".fdy-calendar__day[data-date='2026-12-04'] .fdy-calendar__rows > li.fdy-calendar__spacer").GetAttribute("aria-hidden"));
        Assert.True(cut.Find(".fdy-calendar__day[data-date='2026-12-06'] .fdy-calendar__rows [data-key='proyek']").HasAttribute("data-continues-after"));
        Assert.True(cut.Find(".fdy-calendar__day[data-date='2026-12-07'] .fdy-calendar__rows [data-key='proyek']").HasAttribute("data-continues-before"));
        Assert.True(cut.Find(".fdy-calendar__rows [data-key='libur']").HasAttribute("data-locked"));
        Assert.False(bar.HasAttribute("data-locked"));
        Assert.Empty(cut.FindAll("[id]"));
    }

    [Fact]
    public void EventContent_renders_in_the_cell_the_panel_and_the_agenda()
    {
        RenderFragment<Ev> content = e => b => b.AddMarkupContent(0, "<b class=\"t\">" + e.Title + "</b>");
        var month = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.EventContent, content));
        Assert.Equal(new[] { "Ani on leave", "Ani on leave", "Ani on leave", "Ani on leave" },
            month.FindAll("[data-key='cuti'] .fdy-calendar__label > b.t").Select(b => b.TextContent));
        var agenda = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.View, FdyCalendarView.Agenda).Add(c => c.EventContent, content));
        Assert.Equal(3, agenda.FindAll("[data-key='cuti'] .fdy-calendar__label > b.t").Count);
    }

    [Fact]
    public void Agenda_view_renders_the_layouts_days_with_parts()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.View, FdyCalendarView.Agenda));
        Assert.Empty(cut.FindAll(".fdy-calendar__month"));
        Assert.Equal("agenda", cut.Find(".fdy-calendar").GetAttribute("data-view"));
        Assert.Equal("true", cut.Find(".fdy-calendar__views [data-view='agenda']").GetAttribute("aria-pressed"));
        var expected = FdyCalendarLayout.AgendaDays(Entries(December), "2026-12-01", "2026-12-31");
        var sections = cut.FindAll(".fdy-calendar__agenda-day");
        Assert.Equal(expected.Select(d => d.Date), sections.Select(s => s.GetAttribute("data-date")));
        for (int i = 0; i < expected.Count; i++)
        {
            Assert.Equal(expected[i].Items.Select(it => it.Key),
                sections[i].QuerySelectorAll(".fdy-calendar__list > li").Select(li => li.GetAttribute("data-key")));
        }
        var proyek = cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-07'] [data-key='proyek']");
        Assert.Equal("2", proyek.GetAttribute("data-part"));
        Assert.Equal("4", proyek.GetAttribute("data-parts"));
        Assert.Equal("", proyek.QuerySelector(".fdy-calendar__open > .fdy-calendar__part")!.TextContent);
        var libur = cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-25'] [data-key='libur']");
        Assert.Null(libur.GetAttribute("data-part"));
        Assert.Null(libur.QuerySelector(".fdy-calendar__part"));
        Assert.Equal("", cut.Find(".fdy-calendar__agenda-date").TextContent);
    }

    [Fact]
    public void An_agenda_month_without_events_renders_the_empty_state()
    {
        var cut = Calendar(December, "2027-02", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.View, FdyCalendarView.Agenda));
        Assert.Empty(cut.FindAll(".fdy-calendar__agenda-day"));
        Assert.Equal("", cut.Find(".fdy-calendar__agenda > .fdy-state.fdy-calendar__empty > p.fdy-state__title").TextContent);
    }

    [Fact]
    public async Task Today_comes_from_the_browser_after_the_first_render()
    {
        var pending = JSInterop.Setup<string>("FreedayBlazor.today");
        var cut = Calendar(December, "2026-12", p => { });
        Assert.Null(cut.Find(".fdy-calendar").GetAttribute("data-today"));
        Assert.Empty(cut.FindAll(".fdy-calendar__day[data-today]"));
        await cut.InvokeAsync(() => pending.SetResult("2026-12-17"));
        cut.WaitForAssertion(() => Assert.Equal("2026-12-17", cut.Find(".fdy-calendar").GetAttribute("data-today")));
        Assert.Equal("2026-12-17", Assert.Single(cut.FindAll(".fdy-calendar__day[data-today]")).GetAttribute("data-date"));
    }

    [Fact]
    public void A_given_Today_never_asks_the_browser()
    {
        Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        Assert.Empty(JSInterop.Invocations["FreedayBlazor.today"]);
    }

    [Fact]
    public async Task Navigation_is_raised_through_MonthChanged_and_a_month_the_parent_keeps_changes_nothing()
    {
        List<string> asked = new();
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.MonthChanged, EventCallback.Factory.Create<string>(this, m => asked.Add(m))));
        await cut.InvokeAsync(() => cut.Instance.HandleNavigate(new FdyCalendarNavigate("2027-01", "month", "next")));
        Assert.Equal(new[] { "2027-01" }, asked);
        Assert.Equal("2026-12", cut.Find(".fdy-calendar").GetAttribute("data-month"));
        await cut.InvokeAsync(() => cut.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "month", "today")));
        Assert.Equal(new[] { "2027-01" }, asked);
        cut.Render(p => p.Add(c => c.Month, "2027-01"));
        Assert.Equal("2027-01", cut.Find(".fdy-calendar").GetAttribute("data-month"));
        Assert.NotNull(cut.Find(".fdy-calendar__day[data-date='2027-01-31']"));
    }

    [Fact]
    public async Task A_bound_view_is_the_parents_and_an_unbound_view_is_kept_by_the_component()
    {
        List<FdyCalendarView> reported = new();
        var bound = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05").Add(c => c.View, FdyCalendarView.Month)
            .Add(c => c.ViewChanged, EventCallback.Factory.Create<FdyCalendarView>(this, v => reported.Add(v))));
        await bound.InvokeAsync(() => bound.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "agenda", "view")));
        Assert.Equal(new[] { FdyCalendarView.Agenda }, reported);
        Assert.NotEmpty(bound.FindAll(".fdy-calendar__month"));

        var free = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        await free.InvokeAsync(() => free.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "agenda", "view")));
        free.WaitForAssertion(() => Assert.NotEmpty(free.FindAll(".fdy-calendar__agenda")));
        Assert.Equal("agenda", free.Find(".fdy-calendar").GetAttribute("data-view"));
        var ex = await Assert.ThrowsAsync<ArgumentException>(() => free.InvokeAsync(() => free.Instance.HandleNavigate(new FdyCalendarNavigate("2026-12", "week", "view"))));
        Assert.Contains("\"week\"", ex.Message);
    }

    [Fact]
    public async Task Open_and_day_reach_their_callbacks_and_the_panel_opens_unless_prevented()
    {
        string? opened = null;
        List<string> days = new();
        bool prevent = false;
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.OnOpen, EventCallback.Factory.Create<string>(this, k => opened = k))
            .Add(c => c.OnDay, EventCallback.Factory.Create<FdyCalendarDayRequest>(this, r => { days.Add(r.Date); if (prevent) r.PreventDefault(); })));
        var methods = JsonSerializer.Serialize(JSInterop.Invocations["FreedayBlazor.calendarOn"].Single().Arguments[2]);
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":\"HandleDay\"}", methods);

        await cut.InvokeAsync(() => cut.Instance.HandleOpen(new FdyCalendarOpen("audit")));
        Assert.Equal("audit", opened);

        await cut.InvokeAsync(() => cut.Instance.HandleDay(new FdyCalendarDayClick("2026-12-03")));
        var open = Assert.Single(JSInterop.Invocations["FreedayCalendar.openDay"]);
        Assert.Equal("2026-12-03", open.Arguments[1]);
        prevent = true;
        await cut.InvokeAsync(() => cut.Instance.HandleDay(new FdyCalendarDayClick("2026-12-10")));
        Assert.Single(JSInterop.Invocations["FreedayCalendar.openDay"]);
        Assert.Equal(new[] { "2026-12-03", "2026-12-10" }, days);
    }

    [Fact]
    public void Without_OnDay_the_kit_opens_the_panel_itself()
    {
        Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        var methods = JsonSerializer.Serialize(JSInterop.Invocations["FreedayBlazor.calendarOn"].Single().Arguments[2]);
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null}", methods);
    }

    [Fact]
    public void WeekStart_and_MaxPerDay_reach_the_layout()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .Add(c => c.WeekStart, FdyWeekStart.Sunday).Add(c => c.MaxPerDay, 2));
        Assert.Equal(new[] { "7", "1", "2", "3", "4", "5", "6" }, cut.FindAll(".fdy-calendar__weekday").Select(w => w.GetAttribute("data-weekday")));
        Assert.Equal("2026-11-29", cut.Find(".fdy-calendar__day").GetAttribute("data-date"));
        Assert.Equal("3", cut.Find(".fdy-calendar__day[data-date='2026-12-03'] .fdy-calendar__more").GetAttribute("data-count"));
    }

    [Fact]
    public void Bad_data_throws_an_ArgumentException_naming_the_event()
    {
        var zoned = December.Append(new Ev("zoned", "Zoned", "2026-12-04T09:00Z", null, null, false)).ToList();
        var ex = Assert.ThrowsAny<ArgumentException>(() => Calendar(zoned, "2026-12", p => p.Add(c => c.Today, "2026-12-05")));
        Assert.Contains("\"zoned\"", ex.Message);
        var odd = December.Append(new Ev("odd", "Odd", "2026-12-04", null, (FdyCalendarLevel)42, false)).ToList();
        var level = Assert.ThrowsAny<ArgumentException>(() => Calendar(odd, "2026-12", p => p.Add(c => c.Today, "2026-12-05")));
        Assert.Contains("\"odd\"", level.Message);
    }

    [Fact]
    public void Unmatched_attributes_land_on_the_root_and_class_merges()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05")
            .AddUnmatched("data-fdy-text-today", "This month").AddUnmatched("class", "wide").AddUnmatched("id", "cal"));
        var root = cut.Find(".fdy-calendar");
        Assert.Equal("This month", root.GetAttribute("data-fdy-text-today"));
        Assert.Equal("fdy-calendar wide", root.GetAttribute("class"));
        Assert.Equal("cal", root.GetAttribute("id"));
    }

    [Fact]
    public async Task Unsubscribes_the_calendar_token_on_dispose()
    {
        var cut = Calendar(December, "2026-12", p => p.Add(c => c.Today, "2026-12-05"));
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 9));
    }
}
```

- [ ] **Step 2: Run them and see them fail**

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && npm run test:blazor 2>&1 | tail -20`

Expected: build failure, `error CS0246: The type or namespace name 'FdyCalendarLevel' could not be found` (and the same for `FdyCalendar<>`, `FdyCalendarView`, `FdyCalendarNavigate`). A build error is this step's RED.

- [ ] **Step 3: The types**

Create `adapters/blazor/FdyCalendarTypes.cs`:

```cs
namespace Freeday.Blazor;

/// <summary>The view an <see cref="FdyCalendar{TEvent}"/> draws.</summary>
public enum FdyCalendarView { Month, Agenda }

/// <summary>An event's level: the badge vocabulary (<c>fdy-calendar__event--success</c> and the rest). Null is neutral.</summary>
public enum FdyCalendarLevel { Success, Warning, Danger, Info }

/// <summary><c>fdy-calendar-navigate</c> as it crosses from JS, already cancelled by <c>FreedayBlazor.calendarOn</c>.
/// <see cref="View"/> is <c>month</c> or <c>agenda</c>; <see cref="Reason"/> is <c>prev</c>, <c>next</c>, <c>today</c>,
/// <c>view</c> or <c>keyboard</c>.</summary>
public sealed record FdyCalendarNavigate(string Month, string View, string Reason);

/// <summary><c>fdy-calendar-open</c> as it crosses from JS: an event was activated.</summary>
public sealed record FdyCalendarOpen(string Key);

/// <summary><c>fdy-calendar-day</c> as it crosses from JS, already cancelled by <c>calendarOn</c> because <c>OnDay</c> is bound.</summary>
public sealed record FdyCalendarDayClick(string Date);

/// <summary>A day click handed to <c>OnDay</c>. Call <see cref="PreventDefault"/> to keep the kit's day panel shut;
/// otherwise the component opens it once the handler returns.</summary>
public sealed class FdyCalendarDayRequest
{
    public FdyCalendarDayRequest(string date)
    {
        Date = date;
    }

    /// <summary>The day clicked, <c>YYYY-MM-DD</c>.</summary>
    public string Date { get; }

    /// <summary>True once <see cref="PreventDefault"/> was called.</summary>
    public bool DefaultPrevented { get; private set; }

    /// <summary>Keep the day panel shut (open your own form instead).</summary>
    public void PreventDefault() => DefaultPrevented = true;
}
```

- [ ] **Step 4: The component**

Create `adapters/blazor/FdyCalendar.razor`:

```razor
@namespace Freeday.Blazor
@typeparam TEvent
@inherits FreedayComponentBase<FdyCalendar<TEvent>>

@* The kit's event calendar (freeday-calendar.js) fills every kit string and runs the keyboard grid, the day panel
   and focus. This renders the markup of spec 2026-12-05-event-calendar-design.md §5 from FdyCalendarLayout, with
   every kit-owned element empty. It is NOT render-once: the markup is Blazor's, keyed, and the enhancer only
   observes it. Navigation is cancelled in JS (FreedayBlazor.calendarOn) and raised as MonthChanged / ViewChanged. *@
@* @attributes comes FIRST so the attributes the component sets itself win; class is merged by hand. *@
<div @attributes="AdditionalAttributes" @ref="Root" class="@RootClass" data-fdy-calendar="" data-month="@Month"
     data-view="@ViewName" data-today="@TodayIso">
    <div class="fdy-calendar__toolbar">
        <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button"></button>
        <button class="fdy-btn fdy-calendar__today" type="button"></button>
        <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button"></button>
        <h2 class="fdy-calendar__title"></h2>
        <div class="fdy-btn-group fdy-calendar__views" role="group">
            <button class="fdy-btn" type="button" data-view="month" aria-pressed="@(CurrentView == FdyCalendarView.Month ? "true" : "false")"></button>
            <button class="fdy-btn" type="button" data-view="agenda" aria-pressed="@(CurrentView == FdyCalendarView.Agenda ? "true" : "false")"></button>
        </div>
    </div>
    @if (CurrentView == FdyCalendarView.Month)
    {
        <div class="fdy-calendar__month" role="grid">
            <div class="fdy-calendar__weekdays" role="row">
                @foreach (int weekday in Weekdays)
                {
                    <div @key="weekday" class="fdy-calendar__weekday" role="columnheader" data-weekday="@weekday"></div>
                }
            </div>
            @foreach (FdyCalendarWeek week in _layout.Weeks)
            {
                <div @key="week.Days[0].Date" class="fdy-calendar__week" role="row">
                    @foreach (FdyCalendarDay day in week.Days)
                    {
                        <div @key="day.Date" class="fdy-calendar__day" role="gridcell" data-date="@day.Date"
                             data-outside="@(day.InMonth ? null : "")" data-today="@(day.Today ? "" : null)">
                            <button class="fdy-calendar__date" type="button" tabindex="-1" data-count="@day.All.Count">@DayOfMonth(day.Date)</button>
                            <ul class="fdy-calendar__rows">
                                @for (int i = 0; i < day.Rows.Count; i++)
                                {
                                    FdyCalendarRow row = day.Rows[i];
                                    if (row.Kind == FdyCalendarRowKind.Event)
                                    {
                                        @EventItem(EventPlace.Cell(row))
                                    }
                                    else
                                    {
                                        <li @key="SpacerKey(i)" class="fdy-calendar__spacer" aria-hidden="true"></li>
                                    }
                                }
                            </ul>
                            @if (day.Hidden.Count > 0)
                            {
                                <button class="fdy-calendar__more" type="button" tabindex="-1" data-count="@day.Hidden.Count"></button>
                            }
                            <span class="fdy-calendar__dots" aria-hidden="true"></span>
                            @if (day.All.Count > 0)
                            {
                                <div class="fdy-popover fdy-calendar__panel" role="dialog" hidden>
                                    <h3 class="fdy-calendar__panel-title"></h3>
                                    <ul class="fdy-calendar__list">
                                        @foreach (string panelKey in day.All)
                                        {
                                            @EventItem(EventPlace.Panel(panelKey))
                                        }
                                    </ul>
                                </div>
                            }
                        </div>
                    }
                </div>
            }
        </div>
    }
    else
    {
        <div class="fdy-calendar__agenda">
            @if (_agenda.Count == 0)
            {
                <div class="fdy-state fdy-calendar__empty"><p class="fdy-state__title"></p></div>
            }
            @foreach (FdyAgendaDay agendaDay in _agenda)
            {
                <section @key="agendaDay.Date" class="fdy-calendar__agenda-day" data-date="@agendaDay.Date">
                    <h3 class="fdy-calendar__agenda-date"></h3>
                    <ul class="fdy-calendar__list">
                        @foreach (FdyAgendaItem agendaItem in agendaDay.Items)
                        {
                            @EventItem(EventPlace.Agenda(agendaItem))
                        }
                    </ul>
                </section>
            }
        </div>
    }
</div>

@code {
    private RenderFragment EventItem(EventPlace place) => @<li @key="place.Key" class="@Item(place.Key).Class" data-key="@place.Key"
            data-all-day="@(Item(place.Key).AllDay ? "" : null)" data-locked="@(Item(place.Key).Locked ? "" : null)"
            data-span="@place.Span" data-continues-before="@(place.ContinuesBefore ? "" : null)"
            data-continues-after="@(place.ContinuesAfter ? "" : null)" data-part="@place.Part" data-parts="@place.Parts">
        <button class="fdy-calendar__open" type="button" tabindex="@place.TabIndex">
            @if (Item(place.Key).Time is { } time)
            {
                <time class="fdy-calendar__time" datetime="@time"></time>
            }
            <span class="fdy-calendar__label">@Content(place.Key)</span>
            @if (place.Parts is not null)
            {
                <span class="fdy-calendar__part"></span>
            }
        </button>
    </li>;
}
```

Create `adapters/blazor/FdyCalendar.razor.cs`:

```cs
using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>An event calendar (Month and Agenda) over the kit's calendar enhancer. The events, the month and the view
/// are yours: handle <see cref="MonthChanged"/> (usually <c>@bind-Month</c>) and the calendar renders the month you
/// pass back.</summary>
public partial class FdyCalendar<TEvent>
{
    /// <summary>Every event to show, any shape; the accessors below read it.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<TEvent> Events { get; set; } = Array.Empty<TEvent>();

    /// <summary>The event's unique key: the key <see cref="OnOpen"/> reports and the anchor focus follows.</summary>
    [Parameter, EditorRequired] public Func<TEvent, string> EventKey { get; set; } = default!;

    /// <summary>The start, wall-clock: <c>YYYY-MM-DD</c> (all-day) or <c>YYYY-MM-DDTHH:mm</c> (timed). A zone throws.</summary>
    [Parameter, EditorRequired] public Func<TEvent, string> StartOf { get; set; } = default!;

    /// <summary>The end: inclusive for all-day, exclusive for timed. Null, or no function, is one day or a point in time.</summary>
    [Parameter] public Func<TEvent, string?>? EndOf { get; set; }

    /// <summary>Whether the event is all-day. Default: whether <see cref="StartOf"/> has no time.</summary>
    [Parameter] public Func<TEvent, bool>? AllDayOf { get; set; }

    /// <summary>The event's level; null is neutral.</summary>
    [Parameter] public Func<TEvent, FdyCalendarLevel?>? LevelOf { get; set; }

    /// <summary>Marks the event <c>data-locked</c>; rescheduling (3.38.0) never moves such an event.</summary>
    [Parameter] public Func<TEvent, bool>? LockedOf { get; set; }

    /// <summary>The month shown, <c>YYYY-MM</c>. Controlled: navigation only raises <see cref="MonthChanged"/>.</summary>
    [Parameter, EditorRequired] public string Month { get; set; } = "";

    /// <summary>The month the user asked for (Previous, Next, Today, a keyboard step past the grid).</summary>
    [Parameter] public EventCallback<string> MonthChanged { get; set; }

    /// <summary>The view. With <see cref="ViewChanged"/> bound (<c>@bind-View</c>) the parent owns it and may keep the old
    /// one; without it the component keeps the view, starting from this value.</summary>
    [Parameter] public FdyCalendarView View { get; set; }

    /// <summary>The view the user asked for.</summary>
    [Parameter] public EventCallback<FdyCalendarView> ViewChanged { get; set; }

    /// <summary>The grid's first column.</summary>
    [Parameter] public FdyWeekStart WeekStart { get; set; }

    /// <summary>Rows a day shows before "+N more"; an integer of at least 2.</summary>
    [Parameter] public int MaxPerDay { get; set; } = 3;

    /// <summary><c>YYYY-MM-DD</c>. Null reads the browser's date (<c>FreedayBlazor.today()</c>) after the first render,
    /// never <see cref="DateTime.Today"/>, which on Blazor Server is the server's date.</summary>
    [Parameter] public string? Today { get; set; }

    /// <summary>The event's content in the cell, the day panel and the agenda. Default: its key. No ids inside.</summary>
    [Parameter] public RenderFragment<TEvent>? EventContent { get; set; }

    /// <summary>An event was activated; the argument is its key.</summary>
    [Parameter] public EventCallback<string> OnOpen { get; set; }

    /// <summary>A day click. Bound at the first render, it is cancelled in JS and the component opens the day panel after
    /// the handler returns, unless the handler called <see cref="FdyCalendarDayRequest.PreventDefault"/>. Unbound, the
    /// kit opens the panel itself.</summary>
    [Parameter] public EventCallback<FdyCalendarDayRequest> OnDay { get; set; }

    /// <summary>Any other attribute lands on the root (<c>data-fdy-text-*</c>, <c>id</c>). <c>class</c> is merged with
    /// <c>fdy-calendar</c>; the attributes the component sets itself win.</summary>
    [Parameter(CaptureUnmatchedValues = true)] public IReadOnlyDictionary<string, object>? AdditionalAttributes { get; set; }

    /// <summary>What one event renders with, wherever it appears.</summary>
    private sealed record CalendarItem(TEvent Event, string Class, bool AllDay, bool Locked, string? Time);

    /// <summary>Where one event is drawn: a row in a day cell, a line in a day panel, or a line in the agenda.</summary>
    private sealed record EventPlace(string Key, string? TabIndex, int? Span, bool ContinuesBefore, bool ContinuesAfter, int? Part, int? Parts)
    {
        public static EventPlace Cell(FdyCalendarRow row) =>
            new(row.Key!, "-1", row.Span > 1 ? row.Span : (int?)null, row.ContinuesBefore, row.ContinuesAfter, null, null);

        public static EventPlace Panel(string key) => new(key, null, null, false, false, null, null);

        public static EventPlace Agenda(FdyAgendaItem item) =>
            new(item.Key, null, null, false, false, item.Parts > 1 ? item.Part : (int?)null, item.Parts > 1 ? item.Parts : (int?)null);
    }

    private static readonly int[] MondayFirst = { 1, 2, 3, 4, 5, 6, 7 };
    private static readonly int[] SundayFirst = { 7, 1, 2, 3, 4, 5, 6 };

    private FdyCalendarMonth _layout = new(Array.Empty<FdyCalendarWeek>());
    private IReadOnlyList<FdyAgendaDay> _agenda = Array.Empty<FdyAgendaDay>();
    private IReadOnlyDictionary<string, CalendarItem> _items = new Dictionary<string, CalendarItem>();
    private FdyCalendarView _localView;
    private string? _browserToday;
    private int _token;
    private bool _disposed;

    private FdyCalendarView CurrentView => ViewChanged.HasDelegate ? View : _localView;

    private string ViewName => CurrentView == FdyCalendarView.Agenda ? "agenda" : "month";

    private string? TodayIso => Today ?? _browserToday;

    private IReadOnlyList<int> Weekdays => WeekStart == FdyWeekStart.Sunday ? SundayFirst : MondayFirst;

    private string RootClass => AdditionalAttributes is not null
        && AdditionalAttributes.TryGetValue("class", out object? extra) && extra?.ToString() is { Length: > 0 } text
        ? "fdy-calendar " + text
        : "fdy-calendar";

    protected override void OnInitialized() => _localView = View;

    protected override void OnParametersSet() => Recompute();

    /// <summary>Lay out the month (and the agenda in Agenda view) from the current parameters. A bad event, month,
    /// MaxPerDay or Today throws from FdyCalendarLayout, as the raw render does; an unknown level throws here.</summary>
    private void Recompute()
    {
        List<FdyCalendarEntry> entries = new(Events.Count);
        foreach (TEvent ev in Events)
        {
            string start = StartOf(ev);
            bool allDay = AllDayOf is null ? start is not null && !start.Contains('T') : AllDayOf(ev);
            entries.Add(new FdyCalendarEntry(EventKey(ev), start!, EndOf?.Invoke(ev), allDay));
        }
        FdyCalendarMonth layout = FdyCalendarLayout.LayoutMonth(entries, Month, WeekStart, MaxPerDay, TodayIso);
        IReadOnlyList<FdyAgendaDay> agenda = CurrentView == FdyCalendarView.Agenda
            ? FdyCalendarLayout.AgendaDays(entries, Month + "-01", LastOfMonth(Month))
            : Array.Empty<FdyAgendaDay>();
        Dictionary<string, CalendarItem> items = new(StringComparer.Ordinal);
        for (int i = 0; i < Events.Count; i++)
        {
            FdyCalendarEntry entry = entries[i];
            FdyCalendarLevel? level = LevelOf?.Invoke(Events[i]);
            if (level is { } known && !Enum.IsDefined(known))
            {
                throw new ArgumentException(
                    $"FdyCalendar: event \"{entry.Key}\" has level {(int)known}; use Success, Warning, Danger, Info or null.", nameof(LevelOf));
            }
            items[entry.Key] = new CalendarItem(Events[i], ClassOf(level), entry.AllDay, LockedOf?.Invoke(Events[i]) ?? false,
                entry.AllDay ? null : entry.Start[11..16]);
        }
        _layout = layout;
        _agenda = agenda;
        _items = items;
    }

    private static string ClassOf(FdyCalendarLevel? level) => level is { } known
        ? "fdy-calendar__event fdy-calendar__event--" + known.ToString().ToLowerInvariant()
        : "fdy-calendar__event";

    /// <summary>The last date of a <c>YYYY-MM</c> month the layout has already accepted.</summary>
    private static string LastOfMonth(string month)
    {
        int year = int.Parse(month[..4], NumberStyles.None, CultureInfo.InvariantCulture);
        int m = int.Parse(month[5..7], NumberStyles.None, CultureInfo.InvariantCulture);
        return new DateOnly(year, m, DateTime.DaysInMonth(year, m)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
    }

    private static int DayOfMonth(string iso) => int.Parse(iso[8..], NumberStyles.None, CultureInfo.InvariantCulture);

    private static string SpacerKey(int lane) => "\0spacer" + lane.ToString(CultureInfo.InvariantCulture);

    private CalendarItem Item(string key) => _items[key];

    private RenderFragment Content(string key) => EventContent is null
        ? builder => builder.AddContent(0, key)
        : EventContent(_items[key].Event);

    protected override async ValueTask OnHydratedAsync()
    {
        int token = await JS.InvokeAsync<int>("FreedayBlazor.calendarOn", Root, Self,
            new { navigate = nameof(HandleNavigate), open = nameof(HandleOpen), day = OnDay.HasDelegate ? nameof(HandleDay) : null });
        if (_disposed)
        {
            // Disposed while subscribing: release it, unless the circuit/runtime is already gone (as in the base class).
            try { await JS.InvokeVoidAsync("FreedayBlazor.off", token); }
            catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
            return;
        }
        _token = token;
        if (Today is not null) return;
        /* "Today" is the browser's date (spec §3): on Blazor Server, DateTime.Today is the server's. */
        _browserToday = await JS.InvokeAsync<string>("FreedayBlazor.today");
        if (_disposed) return;
        Recompute();
        StateHasChanged();
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
    }

    /// <summary>Called from JS with the cancelled navigation; raises <see cref="ViewChanged"/> and <see cref="MonthChanged"/>
    /// for whatever changed. An unbound view is switched here.</summary>
    /// <exception cref="ArgumentException">The view is neither month nor agenda.</exception>
    [JSInvokable]
    public async Task HandleNavigate(FdyCalendarNavigate detail)
    {
        FdyCalendarView asked = detail.View switch
        {
            "month" => FdyCalendarView.Month,
            "agenda" => FdyCalendarView.Agenda,
            _ => throw new ArgumentException($"FdyCalendar: fdy-calendar-navigate asked for the view \"{detail.View}\"; expected month or agenda.", nameof(detail)),
        };
        if (asked != CurrentView)
        {
            if (ViewChanged.HasDelegate)
            {
                await ViewChanged.InvokeAsync(asked);
            }
            else
            {
                _localView = asked;
                Recompute();
                await InvokeAsync(StateHasChanged);
            }
        }
        if (detail.Month != Month) await MonthChanged.InvokeAsync(detail.Month);
    }

    /// <summary>Called from JS when an event is activated; raises <see cref="OnOpen"/> with its key.</summary>
    [JSInvokable]
    public Task HandleOpen(FdyCalendarOpen detail) => OnOpen.InvokeAsync(detail.Key);

    /// <summary>Called from JS with a cancelled day click (only when <see cref="OnDay"/> is bound); opens the day panel
    /// after the handler, unless it called PreventDefault.</summary>
    [JSInvokable]
    public async Task HandleDay(FdyCalendarDayClick detail)
    {
        FdyCalendarDayRequest request = new(detail.Date);
        await OnDay.InvokeAsync(request);
        if (!request.DefaultPrevented) await JS.InvokeAsync<bool>("FreedayCalendar.openDay", Root, detail.Date);
    }
}
```

Notes for the implementer:
- `start is not null` guards a `StartOf` that returns null at runtime; `FdyCalendarLayout` then throws its own named `ArgumentException` ("must be a string"), which is what the caller should see.
- The non-generic static class `FdyCalendar` that spec §8 plans for 3.38.0 (`FdyCalendar.ApplyMove`) can coexist with this generic `FdyCalendar<TEvent>`: C# tells them apart by arity. Do not create it now.
- If the Razor compiler rejects the conditional `row.Span > 1 ? row.Span : (int?)null` or the inline `@if` inside the `@<li>` template, keep the semantics and change only the syntax; say so in your report.

- [ ] **Step 5: Run the bUnit tests**

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && npm run test:blazor 2>&1 | tail -6`

Expected: `Passed!  - Failed:     0`. Then run only the new class:

`dotnet test test/blazor -v quiet --nologo --filter "FullyQualifiedName~FdyCalendarTests" 2>&1 | tail -3`

Expected: `Failed:     0, Passed:    14` (the 14 `[Fact]`s of `FdyCalendarTests`).

- [ ] **Step 6: Mutation checks (each: change, run the filtered command from Step 5, see the named test fail, restore, see it pass)**

1. In `OnHydratedAsync`, replace `_browserToday = await JS.InvokeAsync<string>("FreedayBlazor.today");` with `_browserToday = DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);` → `Today_comes_from_the_browser_after_the_first_render` fails.
2. In `HandleDay`, delete `if (!request.DefaultPrevented)` (keep the `await JS.InvokeAsync<bool>(…)`) → `Open_and_day_reach_their_callbacks_and_the_panel_opens_unless_prevented` fails on the second `Assert.Single`.
3. In `OnHydratedAsync`, replace `day = OnDay.HasDelegate ? nameof(HandleDay) : null` with `day = nameof(HandleDay)` → `Without_OnDay_the_kit_opens_the_panel_itself` fails.
4. In `CurrentView`, replace `ViewChanged.HasDelegate ? View : _localView` with `_localView` → `A_bound_view_is_the_parents_and_an_unbound_view_is_kept_by_the_component` fails (`bound` switches to Agenda).
5. In `EventItem` (the `.razor`), delete `data-locked="@(Item(place.Key).Locked ? "" : null)"` → `Month_view_renders_the_markup_contract_from_the_layout` fails.

Restore every change; re-run `npm run test:blazor`: `Failed: 0`.

- [ ] **Step 7: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add adapters/blazor/FdyCalendarTypes.cs adapters/blazor/FdyCalendar.razor adapters/blazor/FdyCalendar.razor.cs test/blazor/FdyCalendarTests.cs
git status --short
git commit -m "$(cat <<'EOF'
feat(blazor): FdyCalendar over the event calendar

The component lays the month out with FdyCalendarLayout and renders the
spec markup, keyed. calendarOn cancels navigation, which reaches the app
as MonthChanged and ViewChanged. Today comes from FreedayBlazor.today()
after the first render. With OnDay bound, the component opens the day
panel itself after the handler, unless the handler called PreventDefault.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

Expected: `git status --short` before the commit lists only the four staged paths (no `bin/` or `obj/`).

---

### Task 4: `FdyCalendar` on the Blazor Server harness

**Files:**
- Modify: `test/blazor-server/Components/Pages/Harness.razor` (after the `add-column` button; and the `@code` block after `AddColumn`)
- Modify: `browser/blazor-server.mjs` (append two tests at the end)

**Interfaces:**
- Consumes (Task 3): `FdyCalendar<TEvent>` with `Events`, `EventKey`, `StartOf`, `EndOf`, `@bind-Month` (`Month` + `MonthChanged`), `View`/`ViewChanged` (left unbound here, so the component keeps the view), `Today` (left null here, so it is read from the browser), `EventContent` (`RenderFragment<TEvent>`), `OnOpen` (`EventCallback<string>`), unmatched attributes landing on the root (`id="cal"`). The harness (`browser/harness.mjs` `withPage`) gives `p.cmd(method, params)` (raw CDP, returns `{ id, result }` or `{ id, error }`), `p.evalJS`, `p.waitFor(expr, { timeout })`, `p.clickCenter`, `p.pressKey`, `p.setViewport`. `browser/blazor-server.mjs` already defines `URL`, `skip` and the server lifecycle; the page sets `window.__interactive = true` once the circuit is live.
- Produces: the page elements `#cal` (calendar root), `#cal-month` (the bound month), `#cal-opened` (the last key `OnOpen` reported) and `#server-today` (`DateTime.Today` on the server, `yyyy-MM-dd`).

Why the Server harness and not bUnit alone: bUnit's JS runtime is mocked, so it can prove the component asks `FreedayBlazor.today()` (Task 3) but not that, in a real circuit, the date that reaches the calendar is the browser's and differs from the server's. The harness can: it runs a real Server host and a real Chrome, and CDP's `Emulation.setTimezoneOverride` moves the browser's date off the server's.

- [ ] **Step 1: Write the failing tests**

Append to `browser/blazor-server.mjs`:

```js
/* FdyCalendar's "today" is the browser's date (spec §3), read through FreedayBlazor.today() after the first render.
   On Blazor Server, DateTime.Today is the server's date, and for a user far enough away that is another day. The
   browser's zone is moved with CDP to one whose date differs from the server's: two zones 25 hours apart never share
   a date, so one of them always differs. */
test('FdyCalendar under Server: "today" is the browser\'s date, never the server\'s (#calendar)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    const serverToday = await p.evalJS(`document.getElementById('server-today').textContent`);
    const dateIn = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const zone = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].find((z) => dateIn(z) !== serverToday);
    const set = await p.cmd('Emulation.setTimezoneOverride', { timezoneId: zone });
    assert.equal(set.error, undefined, `CDP refused the zone ${zone}: ${JSON.stringify(set.error)}`);
    await p.evalJS('window.__stale = true');
    await p.cmd('Page.reload', {});
    await p.waitFor('window.__stale !== true && window.__interactive === true', { timeout: 10000 });
    const browserToday = await p.evalJS('FreedayBlazor.today()');
    assert.notEqual(browserToday, serverToday, `the zone ${zone} did not move the browser's date off the server's ${serverToday}`);
    assert.ok(await p.waitFor(`document.getElementById('cal').getAttribute('data-today') === ${JSON.stringify(browserToday)}`),
      `the calendar's today is not the browser's ${browserToday}`);
  });
});

/* The round trip only Server can break: Next is cancelled in JS, crosses the circuit as HandleNavigate, comes back
   through @bind-Month as a re-render, and the kit refills its strings on Blazor's new DOM. */
test('FdyCalendar under Server: Next goes through @bind-Month and keeps focus; OnOpen, the kit\'s panel and a local view work (#calendar)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.setViewport(1280, 900);
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('#cal[data-fdy-calendar-ready]') && document.querySelector('#cal .fdy-calendar__title').textContent === 'December 2026'`);
    await p.evalJS(`window.navPrevented = []; document.addEventListener('fdy-calendar-navigate', (e) => window.navPrevented.push(e.defaultPrevented))`);

    await p.clickCenter('#cal .fdy-calendar__next');
    assert.ok(await p.waitFor(`document.getElementById('cal-month').textContent === '2027-01' && document.querySelector('#cal .fdy-calendar__title').textContent === 'January 2027'`),
      'the month never came back through @bind-Month');
    assert.equal(await p.evalJS('JSON.stringify(window.navPrevented)'), '[true]', 'the bridge cancelled the navigation');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#cal .fdy-calendar__next')`), true, 'focus stays on Next');
    assert.equal(await p.evalJS(`document.querySelectorAll('#cal .fdy-calendar__weekday abbr').length`), 7, 'the weekday names survived the re-render');

    await p.clickCenter('#cal .fdy-calendar__prev');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'December 2026'`);
    await p.clickCenter('#cal [data-date="2026-12-03"] .fdy-calendar__rows [data-key="audit"] .fdy-calendar__open');
    assert.ok(await p.waitFor(`document.getElementById('cal-opened').textContent === 'audit'`), 'the open never reached OnOpen');

    await p.clickCenter('#cal [data-date="2026-12-03"] .fdy-calendar__date');
    assert.ok(await p.waitFor(`!document.querySelector('#cal [data-date="2026-12-03"] .fdy-calendar__panel').hidden`),
      'without OnDay the kit opens the panel itself');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#cal [data-date="2026-12-03"] .fdy-calendar__panel').hidden`);

    await p.clickCenter('#cal .fdy-calendar__views [data-view="agenda"]');
    assert.ok(await p.waitFor(`!!document.querySelector('#cal .fdy-calendar__agenda-day[data-date="2026-12-03"]')`),
      'an unbound view switches inside the component');
  });
});
```

- [ ] **Step 2: Run them and see them fail**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^(not )?ok|^# (pass|fail|skipped)"
```

Expected: the 8 existing tests `ok`; the two new ones `not ok` (`#server-today` is missing, so `document.getElementById('server-today').textContent` throws, and the second waits for `#cal` until timeout). `# fail 2`.

- [ ] **Step 3: Put a calendar on the harness page**

In `test/blazor-server/Components/Pages/Harness.razor`, BEFORE:

```razor
            <button class="fdy-btn fdy-btn--ghost" type="button" id="add-column" @onclick="AddColumn">Add column</button>
```

AFTER:

```razor
            <button class="fdy-btn fdy-btn--ghost" type="button" id="add-column" @onclick="AddColumn">Add column</button>

            @* FdyCalendar: Month bound, View and Today left to the component, so "today" is read from the browser. *@
            <FdyCalendar TEvent="CalEvent" Events="_calEvents" EventKey="e => e.Id" StartOf="e => e.Start" EndOf="e => e.End"
                         @bind-Month="_calMonth" OnOpen="OpenCalendarEvent" id="cal">
                <EventContent Context="ev">@ev.Title</EventContent>
            </FdyCalendar>
            <span id="cal-month">@_calMonth</span>
            <span id="cal-opened">@_calOpened</span>
            <span id="server-today">@DateTime.Today.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)</span>
```

In the same file's `@code` block, BEFORE:

```cs
    private void AddColumn() => _columns = _columns.Append(new FdyKanbanColumn("arsip", "Arsip", null, false)).ToList();
```

AFTER:

```cs
    private void AddColumn() => _columns = _columns.Append(new FdyKanbanColumn("arsip", "Arsip", null, false)).ToList();

    private sealed record CalEvent(string Id, string Title, string Start, string? End);

    private readonly List<CalEvent> _calEvents = new()
    {
        new("cuti", "Ani on leave", "2026-12-03", "2026-12-05"),
        new("audit", "Stock audit", "2026-12-03T13:30", "2026-12-03T15:00"),
    };
    private string _calMonth = "2026-12";
    private string _calOpened = "";

    private void OpenCalendarEvent(string key) => _calOpened = key;
```

- [ ] **Step 4: Run under both binaries**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^(not )?ok|^# (pass|fail|skipped)"
CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:blazor-server 2>&1 | grep -E "^(not )?ok|^# (pass|fail|skipped)"
```

Expected, each run: ten `ok` lines, `# pass 10`, `# fail 0`, `# skipped 0`. The first existing test (`prerender emits the full markup with no JS having run`) must stay green: the prerendered calendar carries `data-fdy-calendar=""` and no `-ready` marker.

- [ ] **Step 5: Mutation checks (each: change, run with headless-shell, see the named test fail, restore, see it pass)**

1. In `adapters/blazor/FdyCalendar.razor.cs`, `OnHydratedAsync`, replace `_browserToday = await JS.InvokeAsync<string>("FreedayBlazor.today");` with `_browserToday = DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);` → `FdyCalendar under Server: "today" is the browser's date…` fails on `the calendar's today is not the browser's`.
2. In `HandleNavigate`, delete the line `if (detail.Month != Month) await MonthChanged.InvokeAsync(detail.Month);` → `FdyCalendar under Server: Next goes through @bind-Month…` fails on `the month never came back through @bind-Month`.

Restore both; `git diff adapters/blazor/` must be empty; re-run: `# pass 10`.

- [ ] **Step 6: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs
git status --short
git commit -m "$(cat <<'EOF'
test(blazor): FdyCalendar on the Blazor Server harness

A browser moved to a zone whose date differs from the server's shows that
date as today, so DateTime.Today never reaches the calendar. Next round
trips through @bind-Month with focus kept, OnOpen arrives, and an unbound
view switches inside the component.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 5: Docs, wrapper lists and CHANGELOG `[Unreleased]`

**Files:**
- Modify: `COMPONENTS.md` (line 44 list; the "Event calendar — `.fdy-calendar`" section, lines 2869-3051; a new section inserted before `## Avatar — \`.fdy-avatar\``)
- Modify: `USAGE.md` (line 359, lines 459-460), `docs/agent-onboarding.md` (lines 38-39, 52-55, the "Recent additions" table, line 179), `docs/getting-started.md` (lines 25-27, 478), `docs/integrations.md` (lines 184, 231), `README.md` (lines 47-48), `README.id.md` (lines 47-48), `CHANGELOG.md` (new `## [Unreleased]` above `## [3.36.0] - 2026-12-05`)

**Interfaces:**
- Consumes: the prop surfaces of Tasks 1-3, verbatim. Vue `defineProps`: `events`, `eventKey`, `startOf`, `endOf`, `allDayOf`, `levelOf`, `lockedOf`, `month`, `weekStart`, `maxPerDay`, `today`; model `view`; emits `update:month`, `open`, `day`; slot `event`. React `FdyCalendarProps<T>`: the same plus `onMonthChange`, `view`, `onViewChange`, `renderEvent`, `onOpen`, `onDay`, `id`, `data-fdy-text-*`. Blazor `FdyCalendar<TEvent>`: `Events`, `EventKey`, `StartOf`, `EndOf`, `AllDayOf`, `LevelOf` (`FdyCalendarLevel?`), `LockedOf`, `Month`/`MonthChanged`, `View`/`ViewChanged` (`FdyCalendarView`), `WeekStart` (`FdyWeekStart`), `MaxPerDay`, `Today`, `EventContent`, `OnOpen` (`EventCallback<string>`), `OnDay` (`EventCallback<FdyCalendarDayRequest>`), unmatched attributes; types `FdyCalendarView`, `FdyCalendarLevel`, `FdyCalendarDayRequest`, `FdyCalendarNavigate`, `FdyCalendarOpen`, `FdyCalendarDayClick`.
- `test/docs.test.mjs` "COMPONENTS.md documents the typed wrappers' props" reads the first column of the `### Props — \`<FdyCalendar>\`` table and requires it to equal (as a set) the Vue `defineProps` names plus the React `FdyCalendarProps` names. Put exactly one backticked prop name in each row's first cell, nothing else backticked there. Do not add rows for `update:month`, `open`, `day`, `event` (they are emits or a slot, described in prose).
- "every list of the typed wrappers names all of them" requires every run of six or more wrapper names in `README.md`, `README.id.md`, `COMPONENTS.md`, `USAGE.md`, `docs/getting-started.md`, `docs/agent-onboarding.md` and `docs/integrations.md` to include `FdyCalendar`. "no document states how many typed wrappers there are" forbids a count word ("twelve", "16 wrappers").

- [ ] **Step 1: See the two expected docs failures**

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && node --test test/docs.test.mjs 2>&1 | grep -A3 "^not ok"`

Expected: `COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)` (FdyCalendar exported with no Props table) and `every list of the typed wrappers names all of them` (the lists in seven files omit FdyCalendar).

- [ ] **Step 2: The wrapper lists**

Make each edit exactly (BEFORE → AFTER, both substrings of one line unless shown otherwise):

1. `COMPONENTS.md` line 44: `` `FdyChart` · `FdyKanban` · `FdyTable` `` → `` `FdyChart` · `FdyKanban` · `FdyCalendar` · `FdyTable` ``
2. `README.md` line 48: `` `FdyChart` · `FdyKanban` · `FdyTable` `` → `` `FdyChart` · `FdyKanban` · `FdyCalendar` · `FdyTable` ``
3. `README.id.md` line 48: `` `FdyChart` · `FdyKanban` · `FdyTable` `` → `` `FdyChart` · `FdyKanban` · `FdyCalendar` · `FdyTable` ``
4. `docs/agent-onboarding.md` line 39: `FdyChart · FdyKanban · FdyTable` → `FdyChart · FdyKanban · FdyCalendar · FdyTable`
5. `docs/agent-onboarding.md` line 53: `` exceptions are `FdyChart` and `FdyKanban`, which run `` → `` exceptions are `FdyChart`, `FdyKanban` and `FdyCalendar`, which run ``
6. `docs/getting-started.md` line 26: `` `FdyChart`, `FdyKanban`, `FdyTable`, `` → `` `FdyChart`, `FdyKanban`, `FdyCalendar`, `FdyTable`, ``
7. `docs/getting-started.md` line 27: `` except `FdyChart`, `FdyKanban` and `FdyPopover`, `` → `` except `FdyChart`, `FdyKanban`, `FdyCalendar` and `FdyPopover`, ``
8. `docs/getting-started.md` line 478: ``**`FdyKanban<TCard>`** ·`` → ``**`FdyKanban<TCard>`** · **`FdyCalendar<TEvent>`** (`@bind-Month`, `@bind-View`) ·``
9. `docs/integrations.md` line 184: `` `FdyKanban` / `FdyTable` `` → `` `FdyKanban` / `FdyCalendar` / `FdyTable` ``
10. `docs/integrations.md` line 231: `` `FdyKanban<TCard>` / `FdyTable<TRow>` `` → `` `FdyKanban<TCard>` / `FdyCalendar<TEvent>` / `FdyTable<TRow>` ``

Then `git grep -n "FdyKanban" -- '*.md' ':!docs/superpowers' ':!CHANGELOG.md' ':!HANDOFF.md' ':!NEXT-UP.md'` and check every hit that sits in a list of wrappers now names `FdyCalendar` too.

- [ ] **Step 3: agent-onboarding.md, the rest**

In the "Recent additions" table, BEFORE:

```markdown
| `FdyKanban` + `applyBoardMove` (`FdyBoard.ApplyMove` on Blazor) | a hand-written board template and the index arithmetic that turns a `move` event into the next cards array |
```

AFTER:

```markdown
| `FdyKanban` + `applyBoardMove` (`FdyBoard.ApplyMove` on Blazor) | a hand-written board template and the index arithmetic that turns a `move` event into the next cards array |
| `FdyCalendar` over `.fdy-calendar` (raw: `FreedayCalendar.render`) | a hand-built month grid with your own multi-day bars, "+N more" and day popup, and date arithmetic in the browser's zone that moves an event by a day |
```

Line 179 (inside step 0 of the screen workflow), BEFORE:

```markdown
   says plainly which shapes the kit has **no** component for (calendar month grid, chat bubbles,
   canvas), so you build the frame instead of inventing a class. A kanban board is `.fdy-board`.
```

AFTER:

```markdown
   says plainly which shapes the kit has **no** component for (a week or day view with a time axis,
   chat bubbles, canvas), so you build the frame instead of inventing a class. A kanban board is
   `.fdy-board`, and an event calendar is `.fdy-calendar` (`FdyCalendar` in Vue, React and Blazor).
```

- [ ] **Step 4: USAGE.md**

Line 359, BEFORE (substring):

```markdown
month grid and agenda = `.fdy-calendar` (`FreedayCalendar.render`):
```

AFTER:

```markdown
month grid and agenda = `.fdy-calendar` (`FdyCalendar` on Vue, React and Blazor; `FreedayCalendar.render` elsewhere):
```

Lines 459-460, BEFORE:

```markdown
"Today" is also an input. The raw path defaults it to the browser's own date; a Blazor app reads it with
`FreedayBlazor.today()` rather than `DateTime.Today`, which on Blazor Server is the server's date.
```

AFTER:

```markdown
"Today" is also an input. The raw path and the Vue and React `FdyCalendar` default it to the browser's own date. The
Blazor `FdyCalendar` reads `FreedayBlazor.today()` after its first render when `Today` is null, and anything else in a
Blazor app that needs the user's date should do the same: `DateTime.Today` on Blazor Server is the server's date.
```

- [ ] **Step 5: COMPONENTS.md, the raw calendar section**

At the end of the section's first paragraph (line 2877 ends with `` is its C# mirror. ``), insert this callout as a new block after that paragraph and before the ` ```html ` example:

```markdown
> **Typed wrapper: `<FdyCalendar>`**, documented in the next section. On Vue, React and Blazor use it instead of
> `render` or hand-written markup plus `init`.
```

Line 3051, BEFORE (substring):

```markdown
The typed `FdyCalendar` wrappers arrive in 3.37.0 and rescheduling in 3.38.0.
```

AFTER:

```markdown
On Vue, React and Blazor use `FdyCalendar`, below. Rescheduling arrives in 3.38.0.
```

- [ ] **Step 6: COMPONENTS.md, the `FdyCalendar` section**

Insert this section immediately before the line `## Avatar — \`.fdy-avatar\``:

````markdown
## Event calendar (typed) — `FdyCalendar`
The event calendar above, rendered from props. Hand it `events`, a few accessors and `month`, and it draws the month
grid or the agenda; the enhancer fills every kit string and runs the keyboard grid, the day panel and focus. It never
changes your events, the month or the view by itself. A navigation is cancelled and reported, you pass the new value
back, and the calendar renders it.

> **Typed wrapper: `<FdyCalendar>`**. Like `FdyChart` and `FdyKanban`, it runs on the enhancers: on Vue and React it
> needs `import '@cahyo-dimas/freeday'` once at app entry, and on Blazor the enhancer scripts (`FreedayBlazor`).
> Without them the markup renders with every kit string empty and nothing responds. In those stacks never hand-write
> the raw calendar above to get the same thing.

### Props — `<FdyCalendar>`

| Prop | Type | What it does |
|---|---|---|
| `events` | `ReadonlyArray<T>` | Every event to show, in any shape: the accessors below read it. Replace the array to change what is shown. Blazor: `Events` (`IReadOnlyList<TEvent>`). |
| `eventKey` | `(event: T) => string` | The event's unique key: what `open` reports, and the `data-key` focus follows across re-renders. A repeated key throws. |
| `startOf` | `(event: T) => string` | The start, wall-clock: `YYYY-MM-DD` for an all-day event, `YYYY-MM-DDTHH:mm` (`:ss` and a fraction allowed) for a timed one. A `Z` or an offset throws; convert at your app's edge (`USAGE.md`, "Dates and time"). |
| `endOf?` | `(event: T) => string \| null` | The end, in the same forms: **inclusive** for an all-day event, **exclusive** for a timed one. `null`, or no `endOf`, is one day or a point in time. |
| `allDayOf?` | `(event: T) => boolean` | Whether the event is all-day. Default: whether `startOf` has no time. |
| `levelOf?` | `(event: T) => FdyCalendarLevel \| null` | `'success'`, `'warning'`, `'danger'` or `'info'`, the badge vocabulary; `null` is neutral. Any other value throws a `TypeError` naming the event. Blazor: `FdyCalendarLevel?`. |
| `lockedOf?` | `(event: T) => boolean` | Marks the event `data-locked`. Nothing reads it before rescheduling arrives in 3.38.0, which will never move a locked event. |
| `month` | `string` | The month shown, `'YYYY-MM'`; required and always controlled. Vue: `v-model:month`. React: with `onMonthChange`. Blazor: `@bind-Month`. |
| `onMonthChange?` | `(month: string) => void` | React only: a month was asked for. Vue emits `update:month`, Blazor raises `MonthChanged`. |
| `view?` | `FdyCalendarView` | `'month'` (the default) or `'agenda'`. React: controlled when given (without `onViewChange` it stays put), kept by the wrapper when left out. Vue: `v-model:view` makes the parent own it; `:view` without a listener only sets the starting view, which the wrapper then keeps (Vue's `defineModel` rule). Blazor: `View` with `ViewChanged` (`@bind-View`); without `ViewChanged` the component keeps the view, starting from `View`. |
| `onViewChange?` | `(view: FdyCalendarView) => void` | React only: a view was asked for. Vue emits `update:view`, Blazor raises `ViewChanged`. |
| `weekStart?` | `'monday' \| 'sunday'` | The grid's first column. Default `'monday'`. Blazor: `FdyWeekStart`. |
| `maxPerDay?` | `number` | Rows a day shows before "+N more", an integer of at least 2. Default 3. |
| `today?` | `string` | `'YYYY-MM-DD'`: the day marked, and where Today goes. Default: the browser's local date, see "Today" below. |
| `renderEvent?` | `(event: T) => ReactNode` | React only: the event's content. Vue uses the `event` slot, Blazor `EventContent`. Default: the key. |
| `onOpen?` | `(key: string) => void` | React only: an event was activated. Vue emits `open`, Blazor raises `OnOpen` (`EventCallback<string>`). |
| `onDay?` | `(request: FdyCalendarDayRequest) => void` | React only: a day click, with `request.date`; `request.preventDefault()` keeps the kit's day panel shut. Vue emits `day`, Blazor raises `OnDay`. |
| `id?` | `string` | React only: the calendar root's `id`. |

- **Month and view are controlled.** Previous, Next, Today, a keyboard step past the visible weeks and the view
  buttons only ask. The wrapper cancels `fdy-calendar-navigate` and reports the value asked for: Vue
  `v-model:month` and `v-model:view`, React `onMonthChange` and `onViewChange`, Blazor `@bind-Month` and
  `@bind-View`. Pass the new value back and the calendar renders it. Keep the old one and nothing changes, which is
  how an app refuses a month it cannot load yet. `month` is always yours. `view` is kept by the wrapper when you do
  not bind it (Vue without `v-model:view`, React without `view`, Blazor without `ViewChanged`).
- **Loading per month.** Watch the month you hold, fetch that month's events, and replace `events` when they
  arrive. A keyboard step into another month puts focus on the date it reached once your render shows that month.
- **Event content.** The Vue `#event="{ event }"` slot, React `renderEvent(event)` or Blazor `EventContent`
  (`RenderFragment<TEvent>`); the default is the key. It renders in three places, the row in the day cell, the day
  panel and the agenda, so it must not carry an `id`. It sits inside the event's button: keep it to text and inline
  elements, with no control of its own. A timed event's time is drawn before it by the kit.
- **Day clicks.** `day` (Vue), `onDay` (React) and `OnDay` (Blazor) receive `{ date, preventDefault }`. Left alone,
  the kit opens the day panel; call `preventDefault()` to open your own form instead. Blazor cannot cancel a DOM
  event from .NET, so with `OnDay` bound the bridge cancels the click in JS and the component opens the panel itself
  with `FreedayCalendar.openDay` once your handler returns, unless the handler called `PreventDefault()`. `OnDay` is
  wired when the component first renders; binding it later has no effect.
- **Opening an event.** `open` (Vue), `onOpen` (React) and `OnOpen` (Blazor) receive the event's key. The kit has no
  default action.
- **Today.** Leave `today` out and Vue and React use the browser's local date, read again each time the layout is
  computed. Blazor reads `FreedayBlazor.today()` after the first render, so the server's `DateTime.Today` never
  reaches the calendar; until it arrives no date is marked.
- **Strings.** Any `data-fdy-text-*` attribute on `FdyCalendar` reaches the calendar root: Vue passes it through,
  React types it (`data-fdy-text-${string}`), Blazor takes it as an unmatched attribute. `id` lands on the root too,
  and `class` merges with `fdy-calendar`.
- **Bad data throws.** A date that does not parse, a zone, a repeated key, an `end` before its `start` or an unknown
  level throws a `TypeError` naming the event (Blazor: an `ArgumentException`), as `render` does. `FdyKanban` hides a
  bad card and reports it; an event without a readable date has nowhere to be drawn, and hiding it would hide work.
  In Vue the error reaches `app.config.errorHandler`, in React the nearest error boundary, in Blazor the renderer.
- **Blazor is not render-once.** The markup is Blazor's, each week, day and event rendered with `@key`, and the
  enhancer only observes it. Re-render freely. The types are `FdyCalendarView` (`Month`, `Agenda`),
  `FdyCalendarLevel` (`Success`, `Warning`, `Danger`, `Info`), `FdyWeekStart` and `FdyCalendarDayRequest` (`Date`,
  `PreventDefault()`, `DefaultPrevented`). `FdyCalendarNavigate`, `FdyCalendarOpen` and `FdyCalendarDayClick` carry the
  bridge's payloads to the component's `[JSInvokable]` methods; an app does not need them.

```vue
<script setup lang="ts">
import { ref, watch } from 'vue';
import { FdyCalendar, type FdyCalendarView } from '@cahyo-dimas/freeday/vue';
import '@cahyo-dimas/freeday';

interface Leave { id: string; who: string; from: string; to: string; approved: boolean }
const month = ref('2026-12');
const view = ref<FdyCalendarView>('month');
const leave = ref<Leave[]>([]);
watch(month, async (m) => { leave.value = await api.leave(m); }, { immediate: true });
function openLeave(key: string): void { /* show the request */ }
</script>

<template>
  <FdyCalendar v-model:month="month" v-model:view="view" :events="leave" :event-key="(l) => l.id"
               :start-of="(l) => l.from" :end-of="(l) => l.to"
               :level-of="(l) => (l.approved ? 'success' : 'warning')" @open="openLeave">
    <template #event="{ event }">{{ event.who }}</template>
  </FdyCalendar>
</template>
```

```tsx
const [month, setMonth] = useState('2026-12');
<FdyCalendar<Leave> month={month} onMonthChange={setMonth} events={leave} eventKey={(l) => l.id}
                    startOf={(l) => l.from} endOf={(l) => l.to} renderEvent={(l) => l.who} onOpen={openLeave} />
```

```razor
<FdyCalendar TEvent="Leave" Events="_leave" EventKey="l => l.Id" StartOf="l => l.From" EndOf="l => l.To"
             LevelOf="l => l.Approved ? FdyCalendarLevel.Success : FdyCalendarLevel.Warning"
             @bind-Month="_month" @bind-Month:after="LoadMonth" OnOpen="OpenLeave">
    <EventContent Context="leave">@leave.Who</EventContent>
</FdyCalendar>

@code {
    private string _month = "2026-12";
    private IReadOnlyList<Leave> _leave = Array.Empty<Leave>();

    protected override Task OnInitializedAsync() => LoadMonth();

    private async Task LoadMonth() => _leave = await Api.LeaveAsync(_month);
}
```
````

- [ ] **Step 7: CHANGELOG `[Unreleased]` (Indonesian)**

Insert above `## [3.36.0] - 2026-12-05`:

```markdown
## [Unreleased]

**`FdyCalendar`, kalender acara bertipe.** Lanjutan fitur 2 dari daftar owner. Spec:
`docs/superpowers/specs/2026-12-05-event-calendar-design.md` §9. Wrapper ini merender markup kalender 3.36.0 dari
props lewat inti layout yang sama, lalu enhancer mengisi semua string kit dan menjalankan interaksinya. Seperti
`FdyChart` dan `FdyKanban`, ia butuh `import '@cahyo-dimas/freeday'` di Vue dan React.

### Added
- **`FdyCalendar<T>` di Vue, React dan Blazor.** Props data: `events`, `eventKey`, `startOf`, dan yang opsional
  `endOf`, `allDayOf`, `levelOf`, `lockedOf`. Opsi: `weekStart` (bawaan `monday`), `maxPerDay` (bawaan 3) dan `today`
  (bawaan tanggal browser). Isi acara lewat slot `event`, `renderEvent` atau `EventContent`, dengan key acara sebagai
  bawaan, dan isi itu tampil di sel, panel hari dan agenda. Event-nya `open(key)` dan `day({ date, preventDefault })`.
- **`month` dan `view` terkendali.** Navigasi dibatalkan di DOM lalu dilaporkan (`v-model:month` dan `v-model:view`,
  `onMonthChange` dan `onViewChange`, `@bind-Month` dan `@bind-View`). Kalau app tidak meneruskan nilai baru,
  kalender tetap di bulan dan tampilan yang sama. `view` yang tidak diikat disimpan oleh wrapper sendiri.
- **"Hari ini" di Blazor dibaca dari browser** lewat `FreedayBlazor.today()` setelah render pertama, tidak pernah
  dari `DateTime.Today`, yang di Blazor Server adalah tanggal server. Harness Blazor Server mengujinya dengan zona
  browser yang tanggalnya berbeda dari server.
- Tipe baru: `FdyCalendarLevel` (juga di `@cahyo-dimas/freeday/calendar-layout`), `FdyCalendarView` dan
  `FdyCalendarDayRequest`. Di Blazor: enum `FdyCalendarView` dan `FdyCalendarLevel`, kelas `FdyCalendarDayRequest`,
  serta record jembatan `FdyCalendarNavigate`, `FdyCalendarOpen` dan `FdyCalendarDayClick`.

### Catatan
- **Blok onboarding berubah.** `FdyCalendar` masuk daftar wrapper bertipe dan menjadi pengecualian impor di samping
  `FdyChart` dan `FdyKanban`. App yang menyalin blok itu ke CLAUDE.md-nya perlu menggantinya.
- Acara yang rusak (tanggal tak terbaca, zona, key ganda, level asing) melempar galat, sama seperti `render`.
  `FdyKanban` menyembunyikan kartu rusak dan melaporkannya; acara tanpa tanggal yang terbaca tidak punya tempat untuk
  digambar.
- Uji browser baru `browser/calendar-wrappers.mjs` membandingkan DOM wrapper Vue dan React dengan hasil
  `FreedayCalendar.render` untuk acara yang sama, di tampilan Bulan dan Agenda.

### Untuk app
- App yang menulis markup kalender sendiri lalu memanggil `FreedayCalendar.init` di Vue, React atau Blazor bisa
  menggantinya dengan `FdyCalendar`. Memindah acara lewat seret atau papan ketik datang di 3.38.0.
```

- [ ] **Step 8: Run all prose through the humanizer**

Invoke `/humanizer:humanizer` on every paragraph you added or changed in Steps 3 to 7 (not on code blocks, inline code, class or token names, paths or commands). Apply its edits without changing what the text says or any name in backticks. Keep the heading lines `## Event calendar (typed) — \`FdyCalendar\`` and `### Props — \`<FdyCalendar>\`` exactly as written: the docs test parses the second.

- [ ] **Step 9: Run every gate**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
npm run typecheck:react
npm run test:blazor 2>&1 | tail -3
for B in "$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  CHROME_BIN="$B" node --test browser/calendar-wrappers.mjs browser/calendar.mjs browser/calendar-blazor.mjs browser/kanban.mjs 2>&1 | grep -E "^# (pass|fail|skipped)"
  CHROME_BIN="$B" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
done
```

Expected: `dist/` unchanged; `node --test` prints `# pass 282` and `# fail 0` with no `not ok`; `typecheck:react` clean; `test:blazor` `Failed: 0`; for each binary, the browser run prints `# fail 0` and `# skipped 0`, and the Server run `# pass 10`, `# fail 0`, `# skipped 0`.

Then the full browser suite once (it takes several minutes; keep the machine awake):

```bash
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i npm run test:browser 2>&1 | grep -E "^not ok|^# (pass|fail|skipped)"
```

Expected: no `not ok`, `# fail 0`, `# skipped 0`.

- [ ] **Step 10: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add COMPONENTS.md USAGE.md docs/agent-onboarding.md docs/getting-started.md docs/integrations.md README.md README.id.md CHANGELOG.md
git status --short
git commit -m "$(cat <<'EOF'
docs: FdyCalendar, the typed event calendar

COMPONENTS.md documents its props on all three stacks, controlled month
and view, day clicks, today, and why bad data throws. Every list of the
typed wrappers names it, the onboarding block counts it among the
wrappers that need the enhancer import, and CHANGELOG has the
Unreleased entry.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

## Self-review against spec §9

| §9 item | Where |
|---|---|
| Generic in `T`, following `FdyKanban` | T1 `generic="T"`, T2 `FdyCalendar<T>`, T3 `FdyCalendar<TEvent>` |
| `events`, `eventKey`, `startOf` | T1-T3 props; parity and bUnit layout tests |
| `endOf`, `allDayOf` (default: no time in `startOf`), `levelOf`, `lockedOf` | T1-T3; the fixtures leave `allDayOf` out so its default is what the parity test checks; `levelOf` → modifier class; `lockedOf` → `data-locked` |
| Controlled `month` and `view` (`v-model`, `onXChange`, `@bind-X`); app that keeps the value refuses | T1/T2 test "navigation is cancelled and reported…", T3 bUnit navigation and view tests, T4 Server round trip |
| `weekStart` (monday), `maxPerDay` (3), `today` (browser's local date) | T1/T2 parity under Sunday-first and 2 rows, `#vd` defaults; T3 options test; T3/T4 Blazor today from `FreedayBlazor.today()` |
| `movable`, `canMove`, `move` | 3.38.0, deliberately absent |
| `open(key)` | T1/T2 "open and day…", T3 `HandleOpen`, T4 `OnOpen` on Server |
| `day({ date, preventDefault })` | T1/T2 "open and day…"; T3 `OnDay` + `FdyCalendarDayRequest` + `openDay` |
| Event content: slot / `renderEvent` / `EventContent`, default key, same content in cell, panel, agenda | T1/T2 "content renders…", T3 `EventContent` test |
| §11: bUnit for the wrapper, `blazor-server.mjs` for "today" from the browser | T3, T4 |
