# Freeday: event calendar (Design Spec)

- **Status:** Approved in brainstorming 2026-12-05.
- **Date:** 2026-12-05
- **Kit version at writing:** 3.35.0.
- **Feature 2 of the owner's four (NEXT-UP §5).** Feature 0 (move contract, 3.28.0) and feature 1 (kanban, 3.29.0
  to 3.34.0) shipped.
- **Three releases, designed together so none breaks the one before:**
  - **3.36.0, the raw calendar:** layout core (JS and C#), CSS, `freeday-calendar.js`, Month and Agenda views, the
    day panel, navigation, `fdy-calendar-open`, the Blazor bridge.
  - **3.37.0, `FdyCalendar`:** typed wrappers in Vue, React and Blazor (§9, contract fixed here).
  - **3.38.0, rescheduling:** pointer drag, keyboard lift, veto and `applyCalendarMove`, in all four stacks (§8,
    contract fixed here).
- **No consuming app yet.** Every choice a real app could want differently is an option with a default.

---

## 1. Problem

An app that shows dated work (leave, service bookings, deliveries, deadlines) writes a month grid by hand, and the
hard parts are the ones it gets wrong: an event spanning several days drawn as one bar that breaks at the week's
edge, a crowded day that collapses into "+N more" without hiding the wrong things, a keyboard path through a grid
of dozens of events, and dates that shift by a day because a time zone slipped in. The kit has a month grid for
picking a date (`freeday-datepicker.js`, `adapters/core/month-grid.js`) but nothing that shows events.

## 2. Owner decisions (2026-12-05)

1. **Scope C:** Month and Agenda views, all-day and timed events, multi-day bars, "+N more", a day panel, opening
   an event, and rescheduling by drag and by keyboard, in three releases.
2. **Clicking a date opens a day panel** listing all of that day's events, the same panel "+N more" opens. No Day
   view.
3. **Architecture B: a pure layout core shared by every stack.** Each stack renders markup from the core's output;
   the enhancer only adds interaction. The DOM stays owned by whoever rendered it.
4. **Wall-clock time only.** The kit accepts `YYYY-MM-DDTHH:mm` without a zone and refuses anything with `Z` or an
   offset. The app converts once, at its edge.
5. **Keyboard rescheduling lifts the event onto the month grid** (arrows pick the target day), the same model as the
   board's grip.

## 3. Dates and time

- **All-day event:** `start` and `end` are `YYYY-MM-DD`. `end` is **inclusive** and optional (null means one day):
  leave from the 3rd to the 5th is `start 2026-12-03, end 2026-12-05`.
- **Timed event:** `start` and `end` are `YYYY-MM-DDTHH:mm`, optionally with `:ss` and a fraction (`.fff`), which
  the kit keeps verbatim. `end` is **exclusive** and optional (null means a point in time). The event covers each
  date from its start date up to the date of its last minute: 22:00 to 00:00 the next day covers one date, 22:00 to
  02:00 covers two.
- **Refused with a `TypeError`** that names the event's key and the bad value: a value that does not parse, a zone
  (`Z`, `+07:00`, `-05:00`), a time on an all-day event, a date-only value on a timed event, `end` before `start`.
  Nothing is dropped silently.
- **Inside the kit there is no zone at all.** Every date computation uses day numbers (`Date.UTC` arithmetic in JS,
  `DateOnly` in C#), and times are formatted from a date built in UTC and formatted with `timeZone: 'UTC'`. The
  browser's zone, the server's zone and daylight saving time never move an event.
- **"Today" is an input** (`YYYY-MM-DD`). The raw path defaults it to the browser's local date. The Blazor wrapper
  reads it from the browser after the first render, never from `DateTime.Today`, which on Blazor Server is the
  server's date.
- **Why no zones:** on Blazor Server the kit would convert in the server's zone; JS and C# would disagree whenever
  their time zone databases differ; and SAP Business One's `DocDate` plus `DocTime` is already wall-clock time.
  `USAGE.md` gives the conversion at the app's edge in JS (`Intl.DateTimeFormat` with `timeZone`) and C#
  (`TimeZoneInfo.ConvertTime`), and the reverse for saving a move.

## 4. Layout core: `adapters/core/calendar-layout.js`

Pure, zero dependencies, with types in `calendar-layout.d.ts` and a C# mirror `FdyCalendarLayout` in
`adapters/blazor/`. Both run the **same JSON fixtures** (`test/fixtures/calendar/*.json`), so parity is tested.

- **One source for the raw path too.** The module is ESM; the raw enhancer is a classic script. `tokens/build.mjs`
  generates `src/freeday-calendar-layout.js` from it (the `export` keywords removed, wrapped in an IIFE that sets
  `window.FreedayCalendarLayout`, headed "generated, do not edit") before it copies `src/*.js` to `dist/` and
  bundles them. A test fails when the generated file differs from what the build would write, so a forgotten build
  cannot ship. The module may therefore use only syntax that runs in a classic script once `export` is removed.
- Exported as `@cahyo-dimas/freeday/calendar-layout` (`package.json` `exports`, like `./board-move`) and
  re-exported from the Vue and React entries.
- `maxPerDay` below 2 or not an integer, `weekStart` outside the two values, and a malformed `month` or `today`
  throw a `RangeError`. The C# mirror throws `ArgumentException` where the JS throws `TypeError` and
  `ArgumentOutOfRangeException` where it throws `RangeError`; years below 1000 are refused in both.

```ts
type FdyCalendarLevel = 'success' | 'warning' | 'danger' | 'info';
interface FdyCalendarEntry { key: string; start: string; end: string | null; allDay: boolean }

function layoutMonth(entries: readonly FdyCalendarEntry[], opts: {
  month: string;                     // 'YYYY-MM'
  weekStart: 'monday' | 'sunday';
  maxPerDay: number;                 // integer >= 2
  today: string | null;              // 'YYYY-MM-DD'
}): { weeks: FdyCalendarWeek[] };

interface FdyCalendarWeek { days: FdyCalendarDay[] }          // always 7
interface FdyCalendarDay {
  date: string; inMonth: boolean; today: boolean;
  rows: FdyCalendarRow[];   // visible rows, top to bottom
  hidden: string[];         // keys covering this date that no visible row shows
  all: string[];            // every key covering this date, in the Agenda's order (the day panel's list)
}
type FdyCalendarRow =
  | { kind: 'event'; key: string; span: number; continuesBefore: boolean; continuesAfter: boolean }
  | { kind: 'spacer' };

function agendaDays(entries: readonly FdyCalendarEntry[], opts: { from: string; to: string }):
  { date: string; items: { key: string; part: number; parts: number }[] }[];
```

- **Weeks:** only the weeks the month touches (4 to 6), starting on `weekStart`. Days outside the month are included
  with `inMonth: false` and carry their events.
- **Order:** multi-date events first (earlier start, then longer, then all-day before timed, then key), then
  single-date events (all-day first, then by start time, then key). The key is the last tie-break, so output is
  deterministic.
- **Lanes:** per week, multi-date events take the lowest lane free on every date they cover in that week; then
  single-date events take the lowest free lane on their date.
- **"+N more":** a date whose highest used lane fits in `maxPerDay` shows every lane. Otherwise it shows lanes
  `0` to `maxPerDay - 2` and the rest go to `hidden`; the stack renders "+N more" with `N = hidden.length`, so the
  "more" row always fits. A multi-date event is drawn only on dates where its lane is visible, so one event may
  become several runs; each run is one `event` row on the run's first date with `span` = the run's length.
  `continuesBefore` / `continuesAfter` say whether the event covers the date before or after the run (the week's
  edge, a hidden stretch, or the month's edge), so the bar shows a cut end.
- **Spacers:** a visible lane that a run started on an earlier date passes through, or an empty lane below a used
  one, is a `spacer` row, so rows line up across the week.
- **Agenda:** every date from `from` to `to` (inclusive) that has events, in date order. The Agenda view passes
  the month's first and last date. A multi-date event appears
  on each date with `part` (1-based) and `parts`. Within a date: all-day and continuing events first (by start, then
  key), then timed events starting that date (by time, then key).
- `applyCalendarMove` (§8) lives in the same module.

## 5. Markup contract

The raw renderer and the three wrappers produce the same markup. **Strings the kit owns are rendered empty and
filled by the enhancer** from its `TEXT` table, `data-fdy-text-*` and `Intl` (as the board's counts are): the title,
weekday names, date labels, "+N more", "Day 2 of 3", the empty state and announcements. One source of strings, in
every stack.

```html
<div class="fdy-calendar" data-fdy-calendar data-month="2026-12" data-view="month" data-today="2026-12-05">
  <div class="fdy-calendar__toolbar">
    <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button"></button>        <!-- kit: icon + aria-label -->
    <button class="fdy-btn fdy-calendar__today" type="button"></button>
    <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button"></button>
    <h2 class="fdy-calendar__title"></h2>                               <!-- kit: "December 2026" -->
    <div class="fdy-btn-group fdy-calendar__views" role="group">        <!-- kit: aria-label "View" -->
      <button class="fdy-btn" type="button" data-view="month" aria-pressed="true"></button>
      <button class="fdy-btn" type="button" data-view="agenda" aria-pressed="false"></button>
    </div>
  </div>

  <div class="fdy-calendar__month" role="grid">
    <div class="fdy-calendar__weekdays" role="row">
      <div class="fdy-calendar__weekday" role="columnheader" data-weekday="1"></div>   <!-- ×7, ISO 1 = Monday to 7 = Sunday; kit: <abbr title="Monday">Mon</abbr> -->
    </div>
    <div class="fdy-calendar__week" role="row">
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-03">   <!-- data-outside, data-today -->
        <button class="fdy-calendar__date" type="button" tabindex="-1" data-count="4">3</button>
        <ul class="fdy-calendar__rows">
          <li class="fdy-calendar__event fdy-calendar__event--warning" data-key="cuti-ani"
              data-all-day data-span="3" data-continues-after>
            <button class="fdy-calendar__open" type="button" tabindex="-1"><span class="fdy-calendar__label">Ani on leave</span></button>  <!-- app content -->
          </li>
          <li class="fdy-calendar__spacer" aria-hidden="true"></li>
        </ul>
        <button class="fdy-calendar__more" type="button" tabindex="-1" data-count="2"></button>
        <span class="fdy-calendar__dots" aria-hidden="true"></span>        <!-- kit: phone dots, filled from the panel's levels -->
        <div class="fdy-popover fdy-calendar__panel" role="dialog" hidden>   <!-- the day panel -->
          <h3 class="fdy-calendar__panel-title"></h3>
          <ul class="fdy-calendar__list">
            <li class="fdy-calendar__event …" data-key="…"><button class="fdy-calendar__open" type="button"><span class="fdy-calendar__label">…</span></button></li>
          </ul>
        </div>
      </div>
    </div>
  </div>

  <!-- Agenda view: this body replaces the __month body above; only one view is in the DOM. -->
  <div class="fdy-calendar__agenda">
    <section class="fdy-calendar__agenda-day" data-date="2026-12-03">
      <h3 class="fdy-calendar__agenda-date"></h3>
      <ul class="fdy-calendar__list">
        <li class="fdy-calendar__event …" data-key="…" data-part="1" data-parts="3">
          <button class="fdy-calendar__open" type="button"><span class="fdy-calendar__label">…</span><span class="fdy-calendar__part"></span></button>  <!-- kit: "Day 2 of 3" -->
        </li>
      </ul>
    </section>
  </div>
</div>
```

- A timed event's content starts with `<time class="fdy-calendar__time" datetime="09:00"></time>`, filled by the kit
  (`Intl`, page locale, hour and minute).
- **Level:** `fdy-calendar__event--success|warning|danger|info`, none for neutral: the 3.35.0 vocabulary.
  All-day events and bars are a soft fill with strong text; single-date timed events are a dot, the time, and the
  title in the text colour.
- **Each day with events carries its own panel**, rendered hidden, listing `day.all`. A day with no events renders no
  panel. The kit only shows, positions and dismisses it, so the panel's content stays owned by the stack that rendered
  it (slots included) and no node is cloned.
- **Two more kit-owned parts, rendered empty by every stack:** `<span class="fdy-calendar__dots" aria-hidden="true">`
  in each day cell (the phone dots, filled from the panel's levels) and `<span class="fdy-calendar__part">` inside the
  `__open` of an agenda event that has `data-parts`. A wrapper renders only `data-span` on a multi-day bar; the kit
  sets `--fdy-calendar-span` from it.
- Only the rendered view's body is in the DOM; the other is absent. A month with no events in Agenda renders
  `<div class="fdy-state fdy-calendar__empty"><p class="fdy-state__title"></p></div>` inside the agenda wrapper.
- **Bars overlap the next cells, so painting is part of the contract.** Day cells are `position:relative` (the
  panel's fallback anchor) and never create a stacking context (no `z-index`, `transform`, `opacity` below 1 or
  `filter`); an event row with a span above 1 is positioned with `z-index:1`, so later cells' backgrounds never
  cover it. The rows sit edge to edge across a week (no column gap, no horizontal padding around `__rows`), so a
  bar's width is `span × 100%` of its cell plus the borders between cells. No calendar element clips (`overflow`
  stays visible), which also keeps the fallback panel visible.
- Every `id` the kit needs (title, panel labels) is generated per calendar.

## 6. Views and interaction (3.36.0)

**Toolbar.** Previous, Today and Next change the month; Month / Agenda switch the view (`aria-pressed`). The title is
an `h2` the kit fills; a polite live region announces the new month after a navigation that changes it (a view switch stays silent).

**Month view.** A `role="grid"` labelled by the title.
- Roving `tabindex` on the date buttons: ←/→ ±1 day, ↑/↓ ±1 week, Home/End the week's edges, PageUp/PageDown
  ±1 month. Moving past the visible weeks changes the month and keeps focus on the date reached.
- The date button's name is the full date and its count ("Thursday, 3 December 2026, 4 events"); today's button has
  `aria-current="date"`.
- Events in a cell are clickable and readable by a screen reader but are `tabindex="-1"`: **the keyboard reaches
  every event through the day panel**, so Tab never walks through dozens of events.
- **Enter or Space on a date, a click on a date, or a click on "+N more"** dispatches `fdy-calendar-day`; unless
  cancelled, the day panel opens. On desktop only those targets are day clicks; below 600px a tap anywhere in the cell
  is. A click on the date of the day whose panel is open does nothing more. `fdy-calendar-day` fires for a day with no
  events too, and its default then does nothing, because that day has no panel.

**Day panel.** `role="dialog"`, labelled by its title (the full date), painted by `.fdy-popover`. It is placed with
`FreedayPopover.attach(panel, dateButton, { matchWidth: false })`, which puts it in the top layer, flips it above
when there is no room below and keeps it in the viewport (on iOS 15 it stays absolutely positioned in its cell). The
calendar therefore needs `freeday-popover.js`. It looks `FreedayPopover` up when it uses it (a render, `openDay`), like
the board, so `init` works without it and load order does not matter; a missing one throws a `TypeError` naming it. The panel has a `max-height` and its own scroll (it holds no absolutely positioned picker, so the scroll clips
nothing). Focus moves to the first event. Escape, a press outside, or Tab past its last element closes it and
returns focus to the date. Escape stops propagating, so a host modal stays open; modifier+arrow keys are left to the
browser. One panel is open at a time.

**Agenda view.** The month's dates that have events, each a `section` with an `h3` date. Events are buttons in the Tab
order. A multi-date event shows "Day 2 of 3". A month without events shows a `.fdy-state` empty state.

**Opening an event.** A click (or Enter) on `.fdy-calendar__open` dispatches `fdy-calendar-open`. The kit has no
default action; the app opens its detail.

**Phone (below 600px, viewport media query).** A day cell shows its date and up to three dots (the events' levels),
and the whole cell opens the day panel; event buttons in the grid take no pointer events there. Which view a phone
starts on is the app's choice.

**Events** (bubble from the root; detail shown):

| Event | Detail | Cancelable | Default |
|---|---|---|---|
| `fdy-calendar-navigate` | `{ month, view, reason }`, reason `prev`, `next`, `today`, `view`, `keyboard`, `drag` | yes | on a calendar `render` drew, re-render; on markup another stack drew, none (that stack re-renders, §9) |
| `fdy-calendar-day` | `{ date }` | yes | opens the day panel |
| `fdy-calendar-open` | `{ key }` | no | none |

**Focus across re-renders.** After any render (navigation, new data), the kit restores focus by identity: an event by
its `data-key`, else a date by its `data-date`, else the toolbar control that had it (so pressing Next repeatedly keeps
focus on Next), else the first date of the month, and only when focus was inside the calendar before the render. A
keyboard step past the visible weeks records the date reached as a pending target, and
the kit focuses it when a render shows it; on wrapper markup it notices renders by observing the root (a
`MutationObserver`, as the board does), which also re-fills kit strings whose inputs (`data-count`, `data-month`)
changed.

**Raw API.**
- `FreedayCalendar.render(el, events, opts)`: when `opts.today` is omitted, every render (navigation included)
  recomputes the browser's local date. `events` are `{ key, title, start, end?, allDay?, level?, locked? }`;
  `opts` are `{ month, view?, weekStart?, maxPerDay?, today?, renderEvent? }` with defaults `'month'`, `'monday'`,
  `3` and the browser's local date. `title` is written as text. `renderEvent(event,
  el)` may fill an event's content instead (the app owns those nodes); it runs once per place the event appears (cell
  row, day panel, agenda), so that content must not carry ids. A cancelled `fdy-calendar-navigate` leaves the
  month as it was; an uncancelled one re-renders with the last events, and the app that loads per month calls
  `render` again with the new ones.
- `FreedayCalendar.openDay(root, iso)` opens a day's panel and returns `false` for a day with no events, `true` when it
  opened or the panel is already open; `closeDay(root)` closes it.
- `FreedayCalendar.init(el)`: interaction only, on markup some other stack rendered. Idempotent through the ready
  flag `data-fdy-calendar-ready` (`dataset.fdyCalendarReady`). `render` calls it. `FreedayCalendar.initAll(ctx)`
  inits every `[data-fdy-calendar]`, and the selector joins the registry in `freeday-unhydrated.js`.
- Blazor: `FreedayBlazor.calendarOn(root, dotnetRef, { navigate, open, day? })` forwards those events to named .NET
  methods (`moveCheck` and `move` join in 3.38.0) and returns a token that the existing `FreedayBlazor.off(token)`
  releases; there is no `calendarOff`. `FreedayBlazor.today()` returns the browser's local date.

## 7. Accessibility contract

- Grid semantics as in §6; weekday headers are `<abbr>` with the full name as `title`.
- Days outside the month are muted but reachable; their label says the full date, so the month is never ambiguous.
- Level is never colour alone: the event's own text says what it is, and the dot view on phones sits behind a date
  label that states the count.
- The day panel is a labelled dialog with focus moved in and returned on close.
- `prefers-reduced-motion` drops the panel's and the drag's transitions.
- Every kit string is translatable through `data-fdy-text-*` on the root.

## 8. Rescheduling (3.38.0)

- **Opt-in:** `data-fdy-calendar-move` on the root (`movable` in the wrappers). An event with `data-locked`
  (`lockedOf` in the wrappers) never moves.
- **Only the date changes.** The shift is a whole number of days applied to `start` and `end`; times, `allDay` and a
  null `end` are kept verbatim. Changing times belongs to the app's own form.
- **Pointer, Month view:** press and move past `SLOP_PX` (6px) starts a drag; on touch, press and hold `HOLD_MS`
  (250ms), the sortable's values. A click without travel still opens the event. A multi-date bar is held by the date
  under the pointer: a bar from the 3rd to the 5th grabbed on the 4th and dropped on the 10th becomes 9th to 11th.
  The target cell is highlighted and a ghost follows the pointer. Holding over Previous or Next for `FLIP_MS`
  (700ms) changes the month (`fdy-calendar-navigate`, reason `drag`).
- **Keyboard and touch without drag:** the day panel and the Agenda give each movable event a "Move" button
  (`.fdy-calendar__move`, rendered by the stack). It closes the panel (from Agenda, switches to Month first) and
  **lifts** the event: arrows and PageUp/PageDown pick the target date, a tap on a date picks it too, Enter or a
  second tap drops, Escape cancels and returns focus to the origin. A live region announces the lift, each target
  ("To Monday, 7 December") and the result.
- **Veto, two phases (as sortable):**
  - `fdy-calendar-move-check` on every target change, detail `{ key, from, to, refuse(reason) }`. A refused date is
    marked closed and its reason is announced and shown on the cell.
  - `fdy-calendar-move` on drop, cancelable, detail `{ key, days, from: { start, end }, to: { start, end } }`, in the
    input's own string forms.
- **The kit never changes data, raw path included.** The app updates its events and renders again. The core gives
  `applyCalendarMove(events, move, { eventKey, withDates })`: a new array with the moved event replaced in place via
  `withDates(event, start, end)`, the input untouched; a missing key throws a `TypeError`. C# mirror:
  `FdyCalendar.ApplyMove`, on the same fixtures.
- **Focus after a move:** the moved event by its key after the next render; if the move was cancelled or the app does
  not render again, the origin.

## 9. Wrappers: `FdyCalendar` (3.37.0)

Generic in `T`, following `FdyKanban`:
- **Data:** `events: readonly T[]`, `eventKey: (e: T) => string`, `startOf: (e: T) => string`; optional
  `endOf: (e: T) => string | null`, `allDayOf: (e: T) => boolean` (default: whether `startOf` has no time),
  `levelOf: (e: T) => FdyCalendarLevel | null`, `lockedOf: (e: T) => boolean`.
- **Controlled:** `month` and `view` (`v-model:month` / `v-model:view`; `month` + `onMonthChange`, `view` +
  `onViewChange`; `@bind-Month` / `@bind-View`). An app that does not update the value refuses the navigation, as
  with the board's collapsed columns.
- **Options:** `weekStart` (default `'monday'`), `maxPerDay` (default `3`), `today` (default: the browser's local
  date), `movable` (3.38.0, default off).
- **Veto (3.38.0):** `canMove?: (event: T, to: { start: string; end: string | null }) => string | null`, null allows,
  a string refuses with that reason, like the board's `canMove`.
- **Events:** `open(key)`, `day({ date, preventDefault })`, `move(detail)` (3.38.0).
- **Event content:** `#event="{ event }"` slot (Vue), `renderEvent(event)` (React), `RenderFragment<T> EventContent`
  (Blazor). Default: the key. The same content renders in the cell, the day panel and the Agenda.

## 10. Files

**3.36.0:** create `adapters/core/calendar-layout.js` + `.d.ts`, `adapters/blazor/FdyCalendarLayout.cs`,
`src/components/calendar.css`, `src/freeday-calendar.js`, the generated `src/freeday-calendar-layout.js` (both copied
to `dist/` and bundled into `dist/freeday.js`), `test/calendar-layout.test.mjs`, `test/fixtures/calendar/*.json`,
`test/blazor/FdyCalendarLayoutTests.cs` (reads the same fixtures), `browser/calendar.mjs` +
`browser/fixtures/vanilla-calendar.html` (registered in `test:browser`); modify `tokens/build.mjs` (the generation
step), `package.json` (`exports`, `files`, `test:browser`), the Vue and React entries (re-export), the Blazor bridge
(`calendarOn` / `today`), `freeday-unhydrated.js` (registry), `COMPONENTS.md`, `USAGE.md` (the wall-clock
doctrine with both conversions), `docs/index.html` (a demo with its English entries), `CHANGELOG.md`.
**3.37.0:** the three `FdyCalendar` wrappers, their exports and tests, docs. **3.38.0:** the move layer in the
enhancer, `applyCalendarMove` / `FdyCalendar.ApplyMove`, the wrappers' `movable` / `canMove` / `move`, a WebKit tap
spec, docs.

## 11. Tests

- **Core (node):** every fixture through `layoutMonth`, `agendaDays` and `applyCalendarMove`, plus the `TypeError`
  cases. Fixtures cover: a bar crossing a week edge and the month edge, lanes with gaps, "+N more" with a bar split
  into runs, a timed event ending at 00:00, a timed event crossing midnight, `weekStart` both ways, a 4-week month.
- **Zones:** the core suite runs again in child processes with `TZ=Europe/Berlin` (a fixture on the DST change day),
  `TZ=America/New_York` and `TZ=Asia/Jakarta`; output must be identical to the default run.
- **C#:** the same fixtures through `FdyCalendarLayout` and `FdyCalendar.ApplyMove`.
- **Browser (CDP):** the rendered grid matches the core (bars, spans, cut ends, "+N"); keyboard grid and month change
  with focus kept; day panel focus in and back; Agenda parts and empty state; phone dots and the whole-cell tap; EN
  strings through `data-fdy-text-*`; focus restored after re-render. 3.38.0 adds drag, lift, veto with reason and
  focus after a move; WebKit covers touch hold.
- **Blazor:** bUnit for the wrapper (3.37.0) and `browser/blazor-server.mjs` for "today" read from the browser.
- **Contrast:** no new pair; level colours reuse the gated soft/strong and solid tokens.

## 12. Out of scope

Week and Day views with a time axis (the axis arrives with the resource scheduler, feature 3); recurring events (the
app expands them into occurrences with their own keys and decides "this one or the series" on a move); resizing an
event by dragging its edge; creating an event by clicking or dragging empty cells (an app can cancel
`fdy-calendar-day` to open its own form); time zone conversion; iCal import.
