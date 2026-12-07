# Calendar rescheduling (3.39.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a user move an event in the event calendar to another date, by pointer drag and by keyboard or tap lift, with a synchronous and an asynchronous veto, in all four stacks (raw, Vue, React, Blazor), while the kit itself never changes data.

**Architecture:** The pure core gains `shiftCalendarDates` and `applyCalendarMove` (JS, regenerated into the raw classic script) and their C# mirror `FdyCalendarLayout.ShiftDates` / `ApplyMove`, all held to one fixture file. `freeday-calendar.js` gains a move layer that keeps one gesture per calendar in its state (by key, never by node), so a gesture survives every re-render; it reports through three events (`fdy-calendar-lift` with `wait`, `fdy-calendar-move-check`, cancelable `fdy-calendar-move`) and watches the next render for the result. The wrappers render the movable markup (`data-start`, `data-end`, the Move button) and answer the veto: Vue and React on `fdy-calendar-move-check` with `canMove`, Blazor on `fdy-calendar-lift` through the bridge with `CanMove` evaluated once per lift in .NET.

**Tech Stack:** plain ES5-style IIFE enhancer (`src/freeday-calendar.js`), ESM core (`adapters/core/calendar-layout.js`) and its generated classic copy, CSS on Tier 2/3 tokens, Vue 3.5 SFC, React 19 TSX, Blazor net8.0 RCL, node:test, xunit + bUnit, Chrome over CDP (`browser/harness.mjs`), Playwright WebKit (CI only), the Blazor Server harness.

**Spec:** `docs/superpowers/specs/2026-12-05-event-calendar-design.md`. This work ships as **3.39.0**, and the spec says so (do not edit the spec). Binding for this plan: §2 decision 6, §4 (the typed block marked 3.39.0 and the paragraph after it), §5 "Movable calendars", §6 (the Blazor bridge line: `lift` and `move` join `calendarOn`), §8 entirely, §9 the Veto / Events / Types bullets, §10 the rescheduling file list, §11 the rescheduling test lists, §12. Read §3, §5, §6 and §7 too: the move layer sits on the roving date buttons, the day panel (`FreedayPopover`), focus restore by `data-key` / `data-date`, the `MutationObserver` on wrapper markup, the live region `[data-fdy-live="calendar"]` and the rule that kit-owned strings are rendered empty and filled by the enhancer.

## Global Constraints

- Repo root: `/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT` (spaces: always quote it). Branch `feat/calendar-move`, rebased onto `main` at 3.38.0 (b860414: neutral and success buttons, the primary veil token; released and published). Do not touch the 3.38.0 files (`src/components/button.css`, `appbar.css`, tokens) beyond what this plan lists. Commit on `feat/calendar-move`. Never push, tag, publish or bump the version: the owner releases separately.
- **Baselines are re-read at Task 1 Step 1, not trusted.** At plan time they were: `node --test` `# pass 282` / `# fail 0`; `npm run test:blazor` 165 passed; `npm run test:browser` 609 tests; `npm run test:blazor-server` 10 tests; `browser/calendar-wrappers.mjs` 16, `browser/calendar-blazor.mjs` 11. After the rebase they will differ. Task 1 Step 1 records the real values as **N_node**, **N_blazor**, **N_browser**, **N_server**, and every later "Expected" is written relative to them. CHANGELOG's top entry will be `## [3.38.0]` after the rebase, not `## [3.37.0]`: Task 6 inserts `## [Unreleased]` above whatever the topmost `## [x.y.z]` heading is.
- Scope is the rescheduling release only: §8 and its listed parts of §4, §5, §6, §9, §10, §11. **Out of scope (§12), add nothing for them:** Week and Day views, recurring events, resizing by an edge, creating events by click or drag, time zone conversion, iCal. No HANDOFF.md / NEXT-UP.md / README changes, no version stamps.
- **Files that may change** are exactly those in the File Map. If a task seems to need another file, stop and report BLOCKED with the evidence. Never edit `test/token-snapshot.test.mjs`, the spec, `src/freeday-sortable.js` or `src/freeday-board.js`.
- **A calendar without `data-fdy-calendar-move` renders exactly the 3.37.0 markup and behaves exactly as before.** Every existing test (`browser/calendar.mjs`, `browser/calendar-blazor.mjs`, `browser/calendar-wrappers.mjs`, `test/blazor/FdyCalendarTests.cs`, `browser/blazor-server.mjs`) stays green **unchanged**.
- Kit-owned strings stay rendered empty by every stack: the Move button is `<button class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>`, written on one line with nothing inside. The kit fills its text and its `aria-label`. New strings live in the enhancer's `TEXT` table and are overridable through `data-fdy-text-*` (kebab-case).
- Never assume script load order: the enhancer looks `FreedayCalendarLayout` and `FreedayPopover` up at use time through its existing `need(name)`, which throws a `TypeError` naming the missing file. Wrappers reach the enhancer only through the DOM events and `useFreeday` / JS interop.
- Code style (owner's rules): strict typing (explicit return types, no `any`, no untyped collections), no default parameter values on C# methods (component `[Parameter]` defaults are allowed), comments in English, specific error types (JS `TypeError` / `RangeError`; C# `ArgumentException` / `ArgumentOutOfRangeException`), no silent catch (a caught error is reported through `reportError` or rethrown), pure functions that never mutate their inputs.
- Kit CSS: only Tier 2/3 tokens (`--color-*`, `--space-*`, `--radius-*`, `--shadow-*`, `--dur-*`, `--ease-*`, `--focus-ring-width`, `--bw`), no raw hex, no raw `px`; `rem` max-widths and plain `z-index` numbers follow the existing sheets. A day cell must never form a stacking context (no `z-index`, `transform`, `opacity` below 1 or `filter` on `.fdy-calendar__day`): target marks are inset `box-shadow` rings and an `outline`. No new contrast pair: rings use `--color-primary` / `--color-danger` on the surface, the ghost uses the level's soft/strong pair the bars already use.
- `src/freeday-*.js` (including the generated `src/freeday-calendar-layout.js`) is scanned by `test/docs.test.mjs` "an enhancer string is overridable": any **single-quoted** literal that reads as prose and is not in `TEXT` fails it, unless it sits in a `throw new …Error('…');` statement. Developer-only messages that are not thrown (built for `reportError`, or returned) use **double quotes or template literals**.
- Browser tests: run `node tokens/build.mjs` first (fixtures load `dist/`); `git status --short dist/` must show only the files the task changed under `src/` mirrored to `dist/` (Task 1: the generated layout file; Tasks 2 and 3: `freeday-calendar.js`, `freeday.js`, `freeday.css`, `freeday.bundle.css`). `dist/` is committed with its sources. A run that reports skipped tests is not a pass. Focus comes from real input first (`p.clickCenter`, `p.clickAt`, `p.pressKey`, `p.pressEnter`, CDP mouse and touch); a synthetic `.click()` or scripted `focus()` is never the proof. Every new or changed spec runs under **both** binaries:
  - `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)"` (chrome-headless-shell)
  - `CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"` (full Chrome 158.0.8127.108 under `--headless=new`). Known and not ours: that binary drops a `<dialog>`'s `close` event after an Escape-closed modal; it affects only confirm/modal-locked specs, none of this plan's. CI runs headful Chrome under Xvfb (`CHROME_HEADFUL=1`, three shards).
- macOS has no `timeout`: cap a long run with `perl -e 'alarm 600; exec @ARGV' <cmd>`. Keep the machine awake for the full suite with `caffeinate -i`.
- The WebKit suite (`webkit/`, Playwright) runs only in CI's `webkit` job: Playwright's WebKit for mac14-arm64 is frozen and cannot open a page (see `playwright.config.mjs`). Locally only check its syntax with `node --check`.
- Every guarding test gets a mutation check: break the guarded line, run, see the **named** test fail, restore, see it pass. `git diff` on the file must show only the intended change afterwards.
- Expected failures between tasks: from Task 4 until Task 6, exactly one `node --test` failure is expected, `test/docs.test.mjs` "COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)" (Vue and React declare `movable` / `canMove` / `onMove` before COMPONENTS.md documents them). Any other failure is real.
- Prose (COMPONENTS.md, USAGE.md, docs, CHANGELOG, commit messages, comments meant for readers) follows the `/humanizer:humanizer` rules and goes through that skill before commit: no em or en dashes in new prose, no "not X but Y" staging, no one-line closers. CHANGELOG is Indonesian; every other document English (the Indonesian `doc-desc` and `TEXT_ID` of `docs/index.html` stay Indonesian, as they are now). The heading forms `## X — \`Y\`` and `### Props — \`<FdyX>\`` stay exactly as they are: `test/docs.test.mjs` parses the second.
- Commit hygiene: stage by explicit path; never `git add -A`, `git add .` or `-f`; never commit `improvement-notes/`, `.superpowers/`, `browser/.build/`, `webkit/.report/`, `bin/`, `obj/`. Temp files only in the session scratchpad. `jq` is absent: use `python3` for JSON. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (or the implementing model's own line).

## Decisions settled before execution

These were settled by the coordinator or forced by the code. Do not reopen them; if the code contradicts one, stop and report.

1. **Blazor veto.** `CanMove` is `Func<TEvent, FdyCalendarDates, string?>?` and runs in .NET once per `fdy-calendar-lift`, over all targets: the bridge calls `[JSInvokable] HandleLift(FdyCalendarLift)`, which returns `IReadOnlyDictionary<string, string>` (refused date to reason), and passes that promise to `e.detail.wait(…)`. Records: `FdyCalendarDates(string Start, string? End)`, `FdyCalendarMove(string Key, int Days, FdyCalendarDates From, FdyCalendarDates To)`, `FdyCalendarTarget(string Date, FdyCalendarDates To)`, `FdyCalendarLift(string Key, FdyCalendarDates From, IReadOnlyList<FdyCalendarTarget> Targets)`. `lift` is wired only when `CanMove` is non-null and `move` whenever `Movable` is true, both when the component first renders (as `OnDay` is).
2. **The C# mirror lives on `FdyCalendarLayout`** (`ShiftDates`, `ApplyMove`), not on a static class `FdyCalendar`, which would sit beside the generic component `FdyCalendar<TEvent>`. Spec §11's "`FdyCalendar.ApplyMove`" is superseded by this.
3. **Wrappers forward `move` and never cancel it.** Vue and React re-export `applyCalendarMove` and `shiftCalendarDates` (both are public core exports) next to `layoutMonth` / `agendaDays`, plus the types `FdyCalendarDates` and `FdyCalendarMove`.
4. **Raw opt-in is the root attribute.** `FreedayCalendar.render` reads `data-fdy-calendar-move` from the element it draws into (put it there before the first `render`; `render` never removes it). There is no new `opts` key: spec §6 lists the options and §8 names the attribute as the switch.
5. **The calendar copies the sortable's mechanics instead of calling `FreedaySortable`.** `FreedaySortable`'s public API is `{ init, initAll, move, refusal }`; its slop, hold timer, pill placement and live region are private and bound to list items and pointer capture on an item, while the calendar's targets are day cells. Calling it would mean widening its API. The calendar copies the two constants (`SLOP_PX = 6`, `HOLD_MS = 250`), the pill's placement and clamping (including the containing-block correction for a fixed box inside a transformed dialog), the touch scroll block and the click swallow, each with a comment naming `freeday-sortable.js` as the source.
6. **Move fixtures live in `test/fixtures/calendar/moves.json`**, not in `cases.json`: the existing zone test and the C# `Names()` run every entry of `cases.json` through `layoutMonth` / `agendaDays`. Expected values are hand-written (a shift is checkable by hand), not golden.
7. **`tokens/build.mjs` must change** (code fact: `calendarLayoutScript` hard-codes the exported names in `window.FreedayCalendarLayout = { … }`), and with it the key list asserted in `test/build.test.mjs`. Spec §10 does not list these two files.
8. **A refusal without a reason** (a `refuse('')`, a wrapper's `canMove` that throws, or a cancelled `fdy-calendar-move`) marks the cell `is-drop-refused`, shows no pill, is announced as the plain "To {date}" on the target change, and a drop attempt on it announces "{event} was not moved". The spec's string list has no default refusal text and this plan adds none.
9. **"The gesture stays on" for a drag.** A drag released on a refused date, or on one whose `wait` answer is still out, becomes a lift on that date: the ghost goes, focus goes to that date's button, and a tap or the keyboard picks another date (a second tap on the same date drops). Released on its own date (home) or outside the grid, it cancels.
10. **Home** (the date the event already has: the start date for a lift, the grabbed date for a drag) is never checked by `fdy-calendar-move-check`, never refused and never announced; a drop there cancels.
11. **Timers:** `FLIP_MS = 700`. `WAIT_MS = 2000` bounds both the wait for the Month render after a Move from Agenda and the wait for the app's render after a drop: the sortable's `FOCUS_WAIT_MS`. A render after that window changes nothing.
12. **During a lift,** focus on the toolbar (Previous, Next, Today, the view buttons) keeps the lift on, so a tap user can change month; switching to Agenda cancels it on the render that draws Agenda. Focus the user moves anywhere else in the calendar, or out of it, cancels it with "Move cancelled". While a lift is on, a month change is not announced by title: the target announcement names the month.
13. **"{event} moved to {date}"** uses the date the user dropped on; for a lift that is the new start date.
14. **WebKit cannot test the touch hold** (code fact: `webkit/board.spec.mjs` header, "Playwright's WebKit has no real touch-drag input, and its synthetic TouchEvents produce neither pointer events nor scrolling"). The WebKit spec covers a mouse drag, a bar held by its middle date (pointer capture and `elementsFromPoint` in WebKit) and a tap that opens without lifting. The touch hold is proven by CDP touch in `browser/calendar-move.mjs`.
15. **A stale `fdy-calendar-lift` answer** (the gesture ended, or a newer month was asked) is dropped; a stale rejection is still reported through `reportError`. Several listeners may each call `wait`; the answers merge and the first reason per date stands.
16. **A wrapper's `canMove` that throws fails closed** (`refuse('')`) and is reported once per calendar instance, as `FdyKanban` does.
17. **The observer gains `characterData`**, and `data-start` plus the two Move string attributes join its `attributeFilter`, so a renamed event's Move button name and an in-place `data-start` patch are seen. `paint` writes only what differs, so this cannot loop.

## File Map

| File | Change | Responsibility | Task |
|---|---|---|---|
| `adapters/core/calendar-layout.js` | modify | `shiftCalendarDates`, `applyCalendarMove`; `refuse`/`readDay`/`readWall` take a message prefix | 1 |
| `adapters/core/calendar-layout.d.ts` | modify | `FdyCalendarDates`, `FdyCalendarMove`, the two functions | 1 |
| `tokens/build.mjs` | modify | expose the two functions on `window.FreedayCalendarLayout` | 1 |
| `src/freeday-calendar-layout.js`, `dist/freeday-calendar-layout.js`, `dist/freeday.js` | regenerate | `node tokens/build.mjs` | 1, 2, 3 |
| `test/build.test.mjs` | modify | the classic copy's key list | 1 |
| `test/fixtures/calendar/moves.json` | create | shift and apply fixtures, JS and C# | 1 |
| `test/calendar-layout.test.mjs` | modify | shift, apply, zone re-run for moves | 1 |
| `adapters/blazor/FdyCalendarLayout.cs` | modify | records `FdyCalendarDates`, `FdyCalendarMove`; `ShiftDates`, `ApplyMove` | 1 |
| `test/blazor/FdyCalendarMoveLayoutTests.cs` | create | xunit on `moves.json` | 1 |
| `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.js`, `adapters/react/index.d.ts` | modify | re-export the two functions and two types | 1 |
| `src/freeday-calendar.js` (+ `dist/` copy, bundle) | modify | movable markup in `render`, Move strings, lift, veto, pill, result (T2); pointer drag, ghost, month flip (T3) | 2, 3 |
| `src/components/calendar.css` (+ `dist/` bundles) | modify | Move button layout, target marks, ghost, pill | 2, 3 |
| `test/docs.test.mjs` | modify | `freeday-calendar.js` string snapshot | 2 |
| `browser/fixtures/vanilla-calendar-move.html` | create | movable raw calendar with an app that applies moves | 2 |
| `browser/calendar-move.mjs` | create | lift, veto, result (T2); drag, flip, touch (T3) | 2, 3 |
| `package.json` | modify | `browser/calendar-move.mjs` in `test:browser` | 2 |
| `webkit/calendar-move.spec.mjs` | create | WebKit mouse drag, bar by middle date, tap | 3 |
| `adapters/vue/components/FdyCalendar.vue` | modify | `movable`, `canMove`, `move`, movable markup | 4 |
| `adapters/react/components/FdyCalendar.tsx` | modify | `movable`, `canMove`, `onMove`, movable markup | 4 |
| `browser/entries/vue-calendar-move.js`, `browser/entries/react-calendar-move.tsx`, `browser/fixtures/vue-calendar-move.html`, `browser/fixtures/react-calendar-move.html` | create | movable wrapper fixtures | 4 |
| `browser/harness.mjs` | modify | register the two entries in `buildEntries` | 4 |
| `browser/calendar-wrappers.mjs` | modify | `calendarMoveSuite(stack, file)` | 4 |
| `adapters/blazor/FdyCalendarTypes.cs` | modify | `FdyCalendarTarget`, `FdyCalendarLift`; `drag` in the navigate reasons | 5 |
| `adapters/blazor/FdyCalendar.razor`, `adapters/blazor/FdyCalendar.razor.cs` | modify | `Movable`, `CanMove`, `OnMove`, markup, `HandleLift`, `HandleMove` | 5 |
| `adapters/blazor/freeday-blazor.js` | modify | `lift` and `move` in `calendarOn` | 5 |
| `test/blazor/FdyCalendarMoveTests.cs` | create | bUnit | 5 |
| `browser/fixtures/blazor-calendar-move.html` | create | bridge on movable foreign markup | 5 |
| `browser/calendar-blazor.mjs` | modify | two bridge tests | 5 |
| `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` | modify | a movable calendar on the Server harness, one round-trip test | 5 |
| `COMPONENTS.md`, `USAGE.md`, `docs/index.html`, `docs/agent-onboarding.md`, `CHANGELOG.md` | modify | docs and `## [Unreleased]` | 6 |

`adapters/` ships as a whole directory and `package.json` `exports` already maps `./calendar-layout`, `./vue`, `./react`: no `files` or `exports` change.

---

### Task 1: The core: `shiftCalendarDates`, `applyCalendarMove` and their C# mirror

**Files:**
- Create: `test/fixtures/calendar/moves.json`, `test/blazor/FdyCalendarMoveLayoutTests.cs`
- Modify: `adapters/core/calendar-layout.js` (the `refuse` / `readDay` / `readWall` / `readEntry` block, lines 53-94; append after `agendaDays`), `adapters/core/calendar-layout.d.ts` (append), `tokens/build.mjs` (`calendarLayoutScript`, line 640), `test/build.test.mjs` (line 365), `test/calendar-layout.test.mjs` (imports; append three tests), `adapters/blazor/FdyCalendarLayout.cs` (records after `FdyAgendaDay`; `Refuse` / `ReadDay` / `ReadWall` / `ReadEntry`; append two methods), `adapters/vue/index.js` + `.d.ts`, `adapters/react/index.js` + `.d.ts` (the calendar-layout lines)
- Regenerate: `src/freeday-calendar-layout.js`, `dist/freeday-calendar-layout.js`, `dist/freeday.js`

**Interfaces:**
- Consumes: the core's private `readDay`, `readWall`, `dayNumber`, `isoOf`, `DAY_MS`; C# `FdyCalendarLayout`'s private `ReadDay`, `ReadWall`, `DayNumber`, `IsoOf`.
- Produces (every later task relies on these exact names):
  - JS (ESM and `window.FreedayCalendarLayout`): `shiftCalendarDates(dates: FdyCalendarDates, days: number): FdyCalendarDates` (throws `TypeError` naming a bad value, `RangeError` for a non-integer `days` or a result outside the years 1000 to 9999); `applyCalendarMove<T>(events: readonly T[], move: FdyCalendarMove, opts: { eventKey: (e: T) => string; withDates: (e: T, start: string, end: string | null) => T }): T[]` (throws `TypeError` for a missing key, an inconsistent move or bad arguments).
  - Types in `adapters/core/calendar-layout.d.ts`: `interface FdyCalendarDates { start: string; end: string | null }`, `interface FdyCalendarMove { key: string; days: number; from: FdyCalendarDates; to: FdyCalendarDates }`; re-exported from `@cahyo-dimas/freeday/vue` and `/react`.
  - C# in `adapters/blazor/FdyCalendarLayout.cs`: `public sealed record FdyCalendarDates(string Start, string? End)`, `public sealed record FdyCalendarMove(string Key, int Days, FdyCalendarDates From, FdyCalendarDates To)`, `FdyCalendarLayout.ShiftDates(FdyCalendarDates dates, int days): FdyCalendarDates`, `FdyCalendarLayout.ApplyMove<T>(IReadOnlyList<T> events, FdyCalendarMove move, Func<T, string> eventKey, Func<T, string, string?, T> withDates): IReadOnlyList<T>` (`ArgumentException` where JS throws `TypeError`, `ArgumentOutOfRangeException` where it throws `RangeError`).
  - `test/fixtures/calendar/moves.json`: `{ shift: [{ name, dates, days, expect? , error?, jsOnly? }], apply: [{ name, events, move, expect?, error? }] }`.

- [ ] **Step 1: Read the baselines on this branch (after the rebase)**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git log --oneline -3 && git status --short
head -20 CHANGELOG.md | grep -n "^## \["
node --test 2>&1 | grep -E "^# (pass|fail)"
npm run test:blazor 2>&1 | tail -3
grep -o "browser/[a-z0-9-]*\.mjs" package.json | sort -u | wc -l
```

Expected: a clean tree. Write down **N_node** (`# pass`, with `# fail 0`), **N_blazor** (the `Passed:` count, `Failed: 0`) and the top CHANGELOG version. Then the browser and Server counts, which take a few minutes:

```bash
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^# (tests|pass|fail|skipped)"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (tests|pass|fail|skipped)"
```

Expected: `# fail 0`, `# skipped 0` in both. Write down **N_browser** and **N_server** (the `# tests` values). If anything fails here, stop and report: the rebase, not this plan, broke it.

- [ ] **Step 2: The fixtures**

Create `test/fixtures/calendar/moves.json`:

```json
{
  "shift": [
    { "name": "a date across the month and the year", "dates": { "start": "2026-12-31", "end": null }, "days": 1, "expect": { "start": "2027-01-01", "end": null } },
    { "name": "a range backwards across the year", "dates": { "start": "2027-01-01", "end": "2027-01-03" }, "days": -3, "expect": { "start": "2026-12-29", "end": "2026-12-31" } },
    { "name": "onto a leap day", "dates": { "start": "2028-02-28", "end": "2028-02-29" }, "days": 1, "expect": { "start": "2028-02-29", "end": "2028-03-01" } },
    { "name": "a leap day a year on", "dates": { "start": "2024-02-29", "end": null }, "days": 365, "expect": { "start": "2025-02-28", "end": null } },
    { "name": "a timed event keeps its seconds and fraction", "dates": { "start": "2026-12-10T22:00:05.120", "end": "2026-12-11T02:00" }, "days": 7, "expect": { "start": "2026-12-17T22:00:05.120", "end": "2026-12-18T02:00" } },
    { "name": "a point in time keeps its null end", "dates": { "start": "2026-12-03T16:00", "end": null }, "days": -2, "expect": { "start": "2026-12-01T16:00", "end": null } },
    { "name": "zero days changes nothing", "dates": { "start": "2026-12-03", "end": "2026-12-05" }, "days": 0, "expect": { "start": "2026-12-03", "end": "2026-12-05" } },
    { "name": "over the Berlin DST change", "dates": { "start": "2026-03-29T01:30", "end": "2026-03-29T03:30" }, "days": 1, "expect": { "start": "2026-03-30T01:30", "end": "2026-03-30T03:30" } },
    { "name": "onto the last day there is", "dates": { "start": "9999-12-30", "end": null }, "days": 1, "expect": { "start": "9999-12-31", "end": null } },
    { "name": "a zone (Z)", "dates": { "start": "2026-12-03T09:00Z", "end": null }, "days": 1, "error": "TypeError" },
    { "name": "an offset", "dates": { "start": "2026-12-03T09:00+07:00", "end": null }, "days": 1, "error": "TypeError" },
    { "name": "a time on an all-day end", "dates": { "start": "2026-12-03", "end": "2026-12-04T10:00" }, "days": 1, "error": "TypeError" },
    { "name": "a date-only end on a timed event", "dates": { "start": "2026-12-03T09:00", "end": "2026-12-04" }, "days": 1, "error": "TypeError" },
    { "name": "an end before the start", "dates": { "start": "2026-12-05", "end": "2026-12-03" }, "days": 1, "error": "TypeError" },
    { "name": "a date that does not exist", "dates": { "start": "2026-02-30", "end": null }, "days": 1, "error": "TypeError" },
    { "name": "before year 1000", "dates": { "start": "1000-01-01", "end": null }, "days": -1, "error": "RangeError" },
    { "name": "after year 9999", "dates": { "start": "9999-12-31", "end": null }, "days": 1, "error": "RangeError" },
    { "name": "days that are not an integer", "dates": { "start": "2026-12-03", "end": null }, "days": 1.5, "error": "RangeError", "jsOnly": true },
    { "name": "a start that is not a string", "dates": { "start": 20261203, "end": null }, "days": 1, "error": "TypeError", "jsOnly": true }
  ],
  "apply": [
    {
      "name": "the moved event is replaced in place",
      "events": [
        { "key": "a", "start": "2026-12-01", "end": null },
        { "key": "b", "start": "2026-12-03", "end": "2026-12-05" },
        { "key": "c", "start": "2026-12-07T09:00", "end": "2026-12-07T10:00" }
      ],
      "move": { "key": "b", "days": 2, "from": { "start": "2026-12-03", "end": "2026-12-05" }, "to": { "start": "2026-12-05", "end": "2026-12-07" } },
      "expect": [
        { "key": "a", "start": "2026-12-01", "end": null },
        { "key": "b", "start": "2026-12-05", "end": "2026-12-07" },
        { "key": "c", "start": "2026-12-07T09:00", "end": "2026-12-07T10:00" }
      ]
    },
    {
      "name": "a timed event keeps its time and its null end",
      "events": [{ "key": "p", "start": "2026-12-03T16:00", "end": null }],
      "move": { "key": "p", "days": -2, "from": { "start": "2026-12-03T16:00", "end": null }, "to": { "start": "2026-12-01T16:00", "end": null } },
      "expect": [{ "key": "p", "start": "2026-12-01T16:00", "end": null }]
    },
    {
      "name": "no event has the key",
      "events": [{ "key": "a", "start": "2026-12-01", "end": null }],
      "move": { "key": "zz", "days": 1, "from": { "start": "2026-12-01", "end": null }, "to": { "start": "2026-12-02", "end": null } },
      "error": "TypeError"
    },
    {
      "name": "to is not from shifted by days",
      "events": [{ "key": "a", "start": "2026-12-01", "end": null }],
      "move": { "key": "a", "days": 1, "from": { "start": "2026-12-01", "end": null }, "to": { "start": "2026-12-03", "end": null } },
      "error": "TypeError"
    },
    {
      "name": "a from with a zone",
      "events": [{ "key": "z", "start": "2026-12-01T09:00", "end": null }],
      "move": { "key": "z", "days": 1, "from": { "start": "2026-12-01T09:00Z", "end": null }, "to": { "start": "2026-12-02T09:00Z", "end": null } },
      "error": "TypeError"
    }
  ]
}
```

The csproj already copies `../fixtures/calendar/*.json` into the test output (`test/blazor/Freeday.Blazor.Tests.csproj` line 35), so the C# tests find the new file without a project change.

- [ ] **Step 3: Write the failing node tests**

In `test/calendar-layout.test.mjs`, BEFORE:

```js
import { layoutMonth, agendaDays } from '../adapters/core/calendar-layout.js';
```

AFTER:

```js
import { layoutMonth, agendaDays, shiftCalendarDates, applyCalendarMove } from '../adapters/core/calendar-layout.js';
```

BEFORE:

```js
const cases = JSON.parse(readFileSync(join(FIX, 'cases.json'), 'utf8'));
```

AFTER:

```js
const cases = JSON.parse(readFileSync(join(FIX, 'cases.json'), 'utf8'));
const moves = JSON.parse(readFileSync(join(FIX, 'moves.json'), 'utf8'));
const withDates = (e, start, end) => ({ ...e, start, end });
```

Append at the end of the file:

```js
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
```

In `test/build.test.mjs`, BEFORE:

```js
  assert.deepEqual(Object.keys(window.FreedayCalendarLayout).sort(), ['DAY_MS', 'agendaDays', 'dayNumber', 'isoOf', 'layoutMonth']);
```

AFTER:

```js
  assert.deepEqual(Object.keys(window.FreedayCalendarLayout).sort(),
    ['DAY_MS', 'agendaDays', 'applyCalendarMove', 'dayNumber', 'isoOf', 'layoutMonth', 'shiftCalendarDates']);
  assert.deepEqual(window.FreedayCalendarLayout.shiftCalendarDates({ start: '2026-12-31', end: null }, 1), { start: '2027-01-01', end: null });
```

- [ ] **Step 4: Run them and see them fail**

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && node --test test/calendar-layout.test.mjs test/build.test.mjs 2>&1 | grep -E "^not ok|SyntaxError|does not provide" | head`

Expected: `calendar-layout.test.mjs` fails to load with `SyntaxError: The requested module '../adapters/core/calendar-layout.js' does not provide an export named 'applyCalendarMove'`, and `not ok … the classic copy runs as a script and exposes the core`.

- [ ] **Step 5: The JS core**

In `adapters/core/calendar-layout.js`, BEFORE (lines 53-94, from the comment above `refuse` to the end of `readEntry`):

```js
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
```

AFTER (the messages an event gets are unchanged: `who` is the prefix, `calendar: event "<key>"` for an event and `shiftCalendarDates:` for a move):

```js
/* The reasons below are double-quoted on purpose: test/docs.test.mjs reads every single-quoted literal in the
   generated src/freeday-calendar-layout.js as possible UI text, and these go to a developer's console only.
   `who` opens the message: `calendar: event "<key>"` for an event, `shiftCalendarDates:` for a move. */
function refuse(who, field, value, why) {
  return new TypeError(`${who} ${field} ${JSON.stringify(value)} ${why}`);
}

function readDay(who, field, value) {
  if (typeof value !== 'string') throw refuse(who, field, value, "must be a string.");
  if (value.indexOf('T') !== -1) throw refuse(who, field, value, "is not a date: an all-day event takes YYYY-MM-DD, without a time.");
  const day = dayNumber(value);
  if (day === null) throw refuse(who, field, value, "is not a valid YYYY-MM-DD date.");
  return day;
}

function readWall(who, field, value) {
  if (typeof value !== 'string') throw refuse(who, field, value, "must be a string.");
  if (ZONE_RE.test(value)) throw refuse(who, field, value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
  if (DATE_RE.test(value)) throw refuse(who, field, value, "has no time: a timed event takes YYYY-MM-DDTHH:mm.");
  const m = WALL_RE.exec(value);
  const day = m ? dayOf(Number(m[1]), Number(m[2]), Number(m[3])) : null;
  const h = m ? Number(m[4]) : 0;
  const min = m ? Number(m[5]) : 0;
  const s = m && m[6] ? Number(m[6]) : 0;
  if (day === null || h > 23 || min > 59 || s > 59) throw refuse(who, field, value, "is not a valid YYYY-MM-DDTHH:mm time.");
  const ms = m[7] ? Number((m[7] + '00').slice(0, 3)) : 0;
  return day * DAY_MS + h * 3600000 + min * 60000 + s * 1000 + ms;
}

/* One entry as numbers: the first and last date it covers, and its start instant for ordering. */
function readEntry(e) {
  const key = e && e.key;
  if (typeof key !== 'string' || key === '') throw new TypeError('calendar: every event needs a non-empty string key.');
  const who = `calendar: event "${key}"`;
  const end = e.end == null ? null : e.end;
  if (e.allDay) {
    const startDay = readDay(who, 'start', e.start);
    const lastDay = end === null ? startDay : readDay(who, 'end', end);
    if (lastDay < startDay) throw new TypeError(`calendar: event "${key}" ends (${end}) before it starts (${e.start}).`);
    return { key, allDay: true, startDay, lastDay, at: startDay * DAY_MS };
  }
  const at = readWall(who, 'start', e.start);
  const endAt = end === null ? at : readWall(who, 'end', end);
  if (endAt < at) throw new TypeError(`calendar: event "${key}" ends (${end}) before it starts (${e.start}).`);
  const startDay = Math.floor(at / DAY_MS);
  return { key, allDay: false, startDay, lastDay: endAt === at ? startDay : Math.floor((endAt - 1) / DAY_MS), at };
}
```

Append at the end of `adapters/core/calendar-layout.js` (after `agendaDays`):

```js

/* The first and last day a moved date may land on: the years the core reads (dayOf refuses years below 1000). */
const MIN_DAY = Date.UTC(1000, 0, 1) / DAY_MS;
const MAX_DAY = Date.UTC(9999, 11, 31) / DAY_MS;

/**
 * The dates an event gets when it moves by `days` whole days (spec 2026-12-05 §8): start and end shift together, each
 * value keeps its own time (seconds and fraction included) as written, and a null end stays null. The input is
 * validated as an event's dates are (§3): a start with a time makes both timed, one without makes both all-day.
 * @throws {TypeError} for dates that do not parse (the message names the value), mix the two forms, or end first
 * @throws {RangeError} for a `days` that is not an integer, or a result before year 1000 or after 9999
 */
export function shiftCalendarDates(dates, days) {
  if (dates === null || typeof dates !== 'object') throw new TypeError(`shiftCalendarDates: dates must be an object { start, end }, got ${JSON.stringify(dates)}.`);
  if (!Number.isInteger(days)) throw new RangeError(`shiftCalendarDates: days must be an integer, got ${JSON.stringify(days)}.`);
  const who = "shiftCalendarDates:";
  const end = dates.end == null ? null : dates.end;
  const timed = typeof dates.start === 'string' && dates.start.indexOf('T') !== -1;
  const read = timed ? readWall : readDay;
  const first = read(who, 'start', dates.start);
  const last = end === null ? first : read(who, 'end', end);
  if (last < first) throw new TypeError(`shiftCalendarDates: end ${JSON.stringify(end)} is before start ${JSON.stringify(dates.start)}.`);
  const move = (value) => {
    const day = dayNumber(value.slice(0, 10)) + days;
    if (day < MIN_DAY || day > MAX_DAY) throw new RangeError(`shiftCalendarDates: moving ${JSON.stringify(value)} by ${days} days leaves the years 1000 to 9999.`);
    return isoOf(day) + value.slice(10);
  };
  return { start: move(dates.start), end: end === null ? null : move(end) };
}

/**
 * The events after a move (spec §8): a new array in which the event whose key is `move.key` is replaced, in place, by
 * `withDates(event, to.start, to.end)`. The input array and every other event are untouched.
 * @throws {TypeError} for bad arguments, a `move.to` that is not `move.from` shifted by `move.days`, or a key no event has
 * @throws {RangeError} for a `move.days` that is not an integer
 */
export function applyCalendarMove(events, move, opts) {
  if (!Array.isArray(events)) throw new TypeError(`applyCalendarMove: events must be an array.`);
  if (move === null || typeof move !== 'object' || typeof move.key !== 'string' || move.to === null || typeof move.to !== 'object') {
    throw new TypeError(`applyCalendarMove: move must be { key, days, from, to }, got ${JSON.stringify(move)}.`);
  }
  if (!opts || typeof opts.eventKey !== 'function' || typeof opts.withDates !== 'function') {
    throw new TypeError(`applyCalendarMove: opts needs the functions eventKey and withDates.`);
  }
  const want = shiftCalendarDates(move.from, move.days);
  const toEnd = move.to.end == null ? null : move.to.end;
  if (want.start !== move.to.start || want.end !== toEnd) {
    throw new TypeError(`applyCalendarMove: move "${move.key}" goes to ${JSON.stringify(move.to)}, but ${JSON.stringify(move.from)} moved by ${move.days} days is ${JSON.stringify(want)}.`);
  }
  const at = events.findIndex((e) => opts.eventKey(e) === move.key);
  if (at === -1) throw new TypeError(`applyCalendarMove: no event has the key "${move.key}".`);
  return events.map((e, i) => (i === at ? opts.withDates(e, want.start, want.end) : e));
}
```

Append at the end of `adapters/core/calendar-layout.d.ts`:

```ts

/** An event's dates as the move layer reports them, in the input's own string forms (spec §8). */
export interface FdyCalendarDates {
  start: string;
  end: string | null;
}

/** `fdy-calendar-move`'s detail: `to` is `from` moved by `days` whole days. */
export interface FdyCalendarMove {
  key: string;
  days: number;
  from: FdyCalendarDates;
  to: FdyCalendarDates;
}

/** The dates moved by `days` whole days, times and a null end kept as written. Throws TypeError for dates that do
 *  not parse (naming the value) and RangeError for a non-integer `days` or a result outside the years 1000 to 9999. */
export declare function shiftCalendarDates(dates: FdyCalendarDates, days: number): FdyCalendarDates;

/** A new array with the moved event replaced in place by `withDates(event, to.start, to.end)`, the input untouched.
 *  Throws TypeError for a key no event has, or a `to` that is not `from` moved by `days`. */
export declare function applyCalendarMove<T>(events: readonly T[], move: FdyCalendarMove, opts: {
  eventKey: (event: T) => string;
  withDates: (event: T, start: string, end: string | null) => T;
}): T[];
```

In `tokens/build.mjs`, BEFORE:

```js
    + 'window.FreedayCalendarLayout = { layoutMonth: layoutMonth, agendaDays: agendaDays, isoOf: isoOf, dayNumber: dayNumber, DAY_MS: DAY_MS };\n'
```

AFTER:

```js
    + 'window.FreedayCalendarLayout = { layoutMonth: layoutMonth, agendaDays: agendaDays, isoOf: isoOf, dayNumber: dayNumber, DAY_MS: DAY_MS,'
    + ' shiftCalendarDates: shiftCalendarDates, applyCalendarMove: applyCalendarMove };\n'
```

Re-exports. In `adapters/vue/index.js` and in `adapters/react/index.js`, BEFORE:

```js
export { layoutMonth, agendaDays } from '../core/calendar-layout.js';
```

AFTER:

```js
export { layoutMonth, agendaDays, shiftCalendarDates, applyCalendarMove } from '../core/calendar-layout.js';
```

In `adapters/vue/index.d.ts` and in `adapters/react/index.d.ts`, BEFORE:

```ts
export { layoutMonth, agendaDays } from '../core/calendar-layout';
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarLevel, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay } from '../core/calendar-layout';
```

AFTER:

```ts
export { layoutMonth, agendaDays, shiftCalendarDates, applyCalendarMove } from '../core/calendar-layout';
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarLevel, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay, FdyCalendarDates, FdyCalendarMove } from '../core/calendar-layout';
```

- [ ] **Step 6: Regenerate and run the node gate**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/ src/
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
npm run typecheck:react
```

Expected: `git status` lists `src/freeday-calendar-layout.js`, `dist/freeday-calendar-layout.js` and `dist/freeday.js` as modified, nothing else under `dist/` or `src/`. `node --test`: `# pass` is **N_node + 3**, `# fail 0`, no `not ok` (the zone tests, the golden test and "an enhancer string is overridable" stay green; the event messages did not change). `typecheck:react` exits 0.

- [ ] **Step 7: Write the failing C# tests**

Create `test/blazor/FdyCalendarMoveLayoutTests.cs`:

```cs
using System.Text.Json.Nodes;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendarLayout.ShiftDates and ApplyMove against test/fixtures/calendar/moves.json, the cases the JS
/// core's shiftCalendarDates and applyCalendarMove are held to.</summary>
public class FdyCalendarMoveLayoutTests
{
    private sealed record Ev(string Key, string Start, string? End);

    private static readonly string FixturePath = Path.Combine(AppContext.BaseDirectory, "fixtures", "calendar", "moves.json");

    private static JsonObject Fixtures() => JsonNode.Parse(File.ReadAllText(FixturePath))!.AsObject();

    private static JsonNode Case(string list, string name) =>
        Fixtures()[list]!.AsArray().First(c => c!["name"]!.GetValue<string>() == name)!;

    private static IEnumerable<object[]> NamesOf(string list) => Fixtures()[list]!.AsArray()
        .Where(c => c!["jsOnly"]?.GetValue<bool>() != true)
        .Select(c => new object[] { c!["name"]!.GetValue<string>() });

    public static IEnumerable<object[]> ShiftNames() => NamesOf("shift");

    public static IEnumerable<object[]> ApplyNames() => NamesOf("apply");

    private static FdyCalendarDates Dates(JsonNode n) => new(n["start"]!.GetValue<string>(), n["end"]?.GetValue<string>());

    private static JsonNode DatesJson(FdyCalendarDates d) => new JsonObject { ["start"] = d.Start, ["end"] = d.End };

    private static FdyCalendarMove MoveOf(JsonNode n) =>
        new(n["key"]!.GetValue<string>(), n["days"]!.GetValue<int>(), Dates(n["from"]!), Dates(n["to"]!));

    private static List<Ev> Events(JsonNode c) => c["events"]!.AsArray()
        .Select(e => new Ev(e!["key"]!.GetValue<string>(), e["start"]!.GetValue<string>(), e["end"]?.GetValue<string>()))
        .ToList();

    private static IReadOnlyList<Ev> Apply(IReadOnlyList<Ev> events, FdyCalendarMove move) =>
        FdyCalendarLayout.ApplyMove<Ev>(events, move, e => e.Key, (e, start, end) => e with { Start = start, End = end });

    private static JsonNode EventsJson(IReadOnlyList<Ev> events) => new JsonArray(events
        .Select(e => (JsonNode)new JsonObject { ["key"] = e.Key, ["start"] = e.Start, ["end"] = e.End }).ToArray());

    [Theory]
    [MemberData(nameof(ShiftNames))]
    public void ShiftDates_matches_the_js_core(string name)
    {
        JsonNode c = Case("shift", name);
        FdyCalendarDates dates = Dates(c["dates"]!);
        int days = c["days"]!.GetValue<int>();
        string? error = c["error"]?.GetValue<string>();
        if (error == "TypeError") { Assert.Throws<ArgumentException>(() => FdyCalendarLayout.ShiftDates(dates, days)); return; }
        if (error == "RangeError") { Assert.Throws<ArgumentOutOfRangeException>(() => FdyCalendarLayout.ShiftDates(dates, days)); return; }
        JsonNode actual = DatesJson(FdyCalendarLayout.ShiftDates(dates, days));
        Assert.True(JsonNode.DeepEquals(c["expect"], actual), $"{name}\nexpected {c["expect"]!.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Theory]
    [MemberData(nameof(ApplyNames))]
    public void ApplyMove_matches_the_js_core(string name)
    {
        JsonNode c = Case("apply", name);
        List<Ev> events = Events(c);
        FdyCalendarMove move = MoveOf(c["move"]!);
        string? error = c["error"]?.GetValue<string>();
        if (error == "TypeError") { Assert.Throws<ArgumentException>(() => Apply(events, move)); return; }
        JsonNode actual = EventsJson(Apply(events, move));
        Assert.True(JsonNode.DeepEquals(c["expect"], actual), $"{name}\nexpected {c["expect"]!.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Fact]
    public void ApplyMove_returns_a_new_list_and_leaves_the_input_untouched()
    {
        JsonNode c = Case("apply", "the moved event is replaced in place");
        List<Ev> input = Events(c);
        List<Ev> copy = input.ToList();
        IReadOnlyList<Ev> output = Apply(input, MoveOf(c["move"]!));
        Assert.NotSame(input, output);
        Assert.Equal(copy, input);
        Assert.Same(input[0], output[0]);
        Assert.Equal(new Ev("b", "2026-12-05", "2026-12-07"), output[1]);
    }
}
```

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && npm run test:blazor 2>&1 | grep -E "error CS" | head -5`

Expected: build errors `CS0246: The type or namespace name 'FdyCalendarDates' could not be found` and `CS0117: 'FdyCalendarLayout' does not contain a definition for 'ShiftDates'`. A build error is this step's RED.

- [ ] **Step 8: The C# mirror**

In `adapters/blazor/FdyCalendarLayout.cs`, BEFORE:

```cs
public sealed record FdyAgendaDay(string Date, IReadOnlyList<FdyAgendaItem> Items);
```

AFTER:

```cs
public sealed record FdyAgendaDay(string Date, IReadOnlyList<FdyAgendaItem> Items);

/// <summary>An event's dates as the move layer reports them, in the input's own string forms: <c>YYYY-MM-DD</c>, or
/// <c>YYYY-MM-DDTHH:mm</c> with seconds and fraction kept as written. A null <see cref="End"/> is one day or a point in time.</summary>
public sealed record FdyCalendarDates(string Start, string? End);

/// <summary><c>fdy-calendar-move</c>: <see cref="To"/> is <see cref="From"/> moved by <see cref="Days"/> whole days.
/// Apply it with <see cref="FdyCalendarLayout.ApplyMove{T}"/>.</summary>
public sealed record FdyCalendarMove(string Key, int Days, FdyCalendarDates From, FdyCalendarDates To);
```

BEFORE (the three helpers and `ReadEntry`):

```cs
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
        if (e is null) throw new ArgumentException("calendar: every event must be an object.");
        if (string.IsNullOrEmpty(e.Key)) throw new ArgumentException("calendar: every event needs a non-empty string key.");
        if (e.Start is null) throw Refuse(e.Key, "start", "", "must be a string.");
        if (e.AllDay)
        {
            var startDay = ReadDay(e.Key, "start", e.Start);
            var lastDay = e.End is null ? startDay : ReadDay(e.Key, "end", e.End);
```

AFTER:

```cs
    /// <summary>A refused value. <paramref name="who"/> opens the message: <c>calendar: event "key"</c> for an event,
    /// <c>shiftCalendarDates:</c> for a move, the same words as the JS core.</summary>
    private static ArgumentException Refuse(string who, string field, string value, string why)
        => new($"{who} {field} \"{value}\" {why}");

    private static long ReadDay(string who, string field, string value)
    {
        if (value.Contains('T')) throw Refuse(who, field, value, "is not a date: an all-day event takes YYYY-MM-DD, without a time.");
        return DayNumber(value) ?? throw Refuse(who, field, value, "is not a valid YYYY-MM-DD date.");
    }

    private static long ReadWall(string who, string field, string value)
    {
        if (ZoneRe.IsMatch(value)) throw Refuse(who, field, value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
        if (DateRe.IsMatch(value)) throw Refuse(who, field, value, "has no time: a timed event takes YYYY-MM-DDTHH:mm.");
        var m = WallRe.Match(value);
        var day = m.Success ? DayOf(Num(m.Groups[1]), Num(m.Groups[2]), Num(m.Groups[3])) : null;
        var h = m.Success ? Num(m.Groups[4]) : 0;
        var min = m.Success ? Num(m.Groups[5]) : 0;
        var s = m.Success && m.Groups[6].Success ? Num(m.Groups[6]) : 0;
        if (day is null || h > 23 || min > 59 || s > 59) throw Refuse(who, field, value, "is not a valid YYYY-MM-DDTHH:mm time.");
        var ms = m.Groups[7].Success ? int.Parse((m.Groups[7].Value + "00")[..3], NumberStyles.None, CultureInfo.InvariantCulture) : 0;
        return day.Value * DayMs + h * 3_600_000L + min * 60_000L + s * 1000L + ms;
    }

    private static Item ReadEntry(FdyCalendarEntry e)
    {
        if (e is null) throw new ArgumentException("calendar: every event must be an object.");
        if (string.IsNullOrEmpty(e.Key)) throw new ArgumentException("calendar: every event needs a non-empty string key.");
        string who = $"calendar: event \"{e.Key}\"";
        if (e.Start is null) throw Refuse(who, "start", "", "must be a string.");
        if (e.AllDay)
        {
            var startDay = ReadDay(who, "start", e.Start);
            var lastDay = e.End is null ? startDay : ReadDay(who, "end", e.End);
```

Still in `ReadEntry`, BEFORE:

```cs
        var at = ReadWall(e.Key, "start", e.Start);
        var endAt = e.End is null ? at : ReadWall(e.Key, "end", e.End);
```

AFTER:

```cs
        var at = ReadWall(who, "start", e.Start);
        var endAt = e.End is null ? at : ReadWall(who, "end", e.End);
```

Add after the `Spacer` field (line 46, `private static readonly FdyCalendarRow Spacer = …;`):

```cs
    /// <summary>The first and last day a moved date may land on: the years <see cref="DayOf"/> reads.</summary>
    private static readonly long MinDay = new DateOnly(1000, 1, 1).DayNumber;
    private static readonly long MaxDay = new DateOnly(9999, 12, 31).DayNumber;
```

Append inside the class, after `AgendaDays`:

```cs

    /// <summary>The dates an event gets when it moves by <paramref name="days"/> whole days: start and end shift
    /// together, each keeps its own time as written, and a null End stays null. Mirrors <c>shiftCalendarDates</c>.</summary>
    /// <exception cref="ArgumentException">Dates that do not parse (the message names the value), mix the two forms, or end first.</exception>
    /// <exception cref="ArgumentOutOfRangeException">The result falls before year 1000 or after 9999.</exception>
    public static FdyCalendarDates ShiftDates(FdyCalendarDates dates, int days)
    {
        ArgumentNullException.ThrowIfNull(dates);
        const string who = "shiftCalendarDates:";
        if (dates.Start is null) throw Refuse(who, "start", "", "must be a string.");
        bool timed = dates.Start.Contains('T');
        long first = timed ? ReadWall(who, "start", dates.Start) : ReadDay(who, "start", dates.Start);
        long last = dates.End is null ? first : timed ? ReadWall(who, "end", dates.End) : ReadDay(who, "end", dates.End);
        if (last < first) throw new ArgumentException($"shiftCalendarDates: end \"{dates.End}\" is before start \"{dates.Start}\".", nameof(dates));
        return new FdyCalendarDates(MoveValue(dates.Start, days), dates.End is null ? null : MoveValue(dates.End, days));
    }

    /// <summary>A validated date or wall-clock value moved by whole days, its time kept as written.</summary>
    private static string MoveValue(string value, int days)
    {
        long day = DayNumber(value[..10])!.Value + days;
        if (day < MinDay || day > MaxDay)
        {
            throw new ArgumentOutOfRangeException(nameof(days), days, $"shiftCalendarDates: moving \"{value}\" by {days} days leaves the years 1000 to 9999.");
        }
        return IsoOf(day) + value[10..];
    }

    /// <summary>The events after <paramref name="move"/>: a new list in which the event whose key is
    /// <c>move.Key</c> is replaced, in place, by <paramref name="withDates"/>(event, To.Start, To.End). The input list
    /// and every other event are untouched. Mirrors <c>applyCalendarMove</c>.</summary>
    /// <exception cref="ArgumentException">move.To is not move.From moved by move.Days, or no event has move.Key.</exception>
    public static IReadOnlyList<T> ApplyMove<T>(IReadOnlyList<T> events, FdyCalendarMove move,
        Func<T, string> eventKey, Func<T, string, string?, T> withDates)
    {
        ArgumentNullException.ThrowIfNull(events);
        ArgumentNullException.ThrowIfNull(move);
        ArgumentNullException.ThrowIfNull(eventKey);
        ArgumentNullException.ThrowIfNull(withDates);
        FdyCalendarDates want = ShiftDates(move.From, move.Days);
        if (want.Start != move.To.Start || want.End != move.To.End)
        {
            throw new ArgumentException($"FdyCalendarLayout.ApplyMove: move \"{move.Key}\" goes to {move.To}, but {move.From} moved by {move.Days} days is {want}.", nameof(move));
        }
        int at = -1;
        for (int i = 0; i < events.Count; i++)
        {
            if (eventKey(events[i]) == move.Key) { at = i; break; }
        }
        if (at == -1) throw new ArgumentException($"FdyCalendarLayout.ApplyMove: no event has the key \"{move.Key}\".", nameof(move));
        List<T> result = new(events);
        result[at] = withDates(events[at], want.Start, want.End);
        return result;
    }
```

- [ ] **Step 9: Run the C# tests**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
npm run test:blazor 2>&1 | tail -3
dotnet test test/blazor -v quiet --nologo --filter "FullyQualifiedName~FdyCalendarMoveLayoutTests|FullyQualifiedName~FdyCalendarLayoutTests" 2>&1 | tail -3
```

Expected: `Failed: 0`, `Passed:` **N_blazor + 23** (17 shift rows, 5 apply rows, 1 fact). The filtered run shows `Failed: 0`: the layout tests prove the event messages kept their text.

- [ ] **Step 10: Mutation checks (each: change, run the named command, see the named test fail, restore, see it pass)**

1. In `shiftCalendarDates`, change `return isoOf(day) + value.slice(10);` to `return isoOf(day);` → `node --test test/calendar-layout.test.mjs` fails `shift: every move fixture…` on `a timed event keeps its seconds and fraction`.
2. In `shiftCalendarDates`, delete `if (day < MIN_DAY || day > MAX_DAY) throw …;` → the same test fails on `before year 1000`.
3. In `applyCalendarMove`, replace the `want.start !== move.to.start || want.end !== toEnd` check's `throw` line with nothing (delete the `if` block) → `apply: …` fails on `to is not from shifted by days`.
4. In `applyCalendarMove`, change `events.map(…)` to `events.splice(at, 1, opts.withDates(events[at], want.start, want.end)) && events` → `apply: …` fails on `the input array is untouched`.
5. In `tokens/build.mjs`, drop ` shiftCalendarDates: shiftCalendarDates,` and run `node tokens/build.mjs && node --test test/build.test.mjs` → `the classic copy runs as a script and exposes the core` fails. Restore and run `node tokens/build.mjs` again.
6. In C# `MoveValue`, change `return IsoOf(day) + value[10..];` to `return IsoOf(day);` → `dotnet test test/blazor --filter "FullyQualifiedName~FdyCalendarMoveLayoutTests"` fails `ShiftDates_matches_the_js_core(name: "a timed event keeps its seconds and fraction")`.
7. In C# `ApplyMove`, change `List<T> result = new(events);` to `List<T> result = (List<T>)events;` → `ApplyMove_returns_a_new_list_and_leaves_the_input_untouched` fails.

Restore all; `node --test` back to **N_node + 3** pass, `npm run test:blazor` back to **N_blazor + 23**, `git status --short dist/` shows only the three regenerated files.

- [ ] **Step 11: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add adapters/core/calendar-layout.js adapters/core/calendar-layout.d.ts tokens/build.mjs \
  src/freeday-calendar-layout.js dist/freeday-calendar-layout.js dist/freeday.js \
  test/build.test.mjs test/calendar-layout.test.mjs test/fixtures/calendar/moves.json \
  adapters/blazor/FdyCalendarLayout.cs test/blazor/FdyCalendarMoveLayoutTests.cs \
  adapters/vue/index.js adapters/vue/index.d.ts adapters/react/index.js adapters/react/index.d.ts
git status --short
git commit -m "$(cat <<'EOF'
feat(calendar): shiftCalendarDates and applyCalendarMove in the core

A move shifts start and end by whole days and keeps every time as it was
written, so JS and C# agree across month, year and leap-day edges. Both
cores run test/fixtures/calendar/moves.json, and the zone test re-runs
the moves under Berlin, New York and Jakarta. Vue and React re-export
both functions with FdyCalendarDates and FdyCalendarMove.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

Expected: `git status --short` before the commit lists only the staged paths.

---

### Task 2: The enhancer, part 1: movable markup, the lift, the veto and the result

**Files:**
- Create: `browser/fixtures/vanilla-calendar-move.html`, `browser/calendar-move.mjs`
- Modify: `src/freeday-calendar.js` (header comment; `TEXT`; constants after `MONDAY`; `eventItem`; `render`; the end of `paint`; `announceMonth`; `navigate`; `init`; `onGridKey`; `wire`; a new move section before `/* ---------- wiring ---------- */`), `src/components/calendar.css` (append), `test/docs.test.mjs` (the `'freeday-calendar.js'` entry of "the enhancers ship exactly these strings"), `package.json` (`scripts.test:browser`)
- Regenerate: `dist/freeday-calendar.js`, `dist/freeday.js`, `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes (Task 1): `window.FreedayCalendarLayout.shiftCalendarDates(dates, days)` and `.applyCalendarMove(events, move, opts)`, looked up through the enhancer's existing `need('FreedayCalendarLayout')`. Existing enhancer internals: `state` (WeakMap of per-root state), `store` (what `render` drew), `need`, `q`, `el`, `esc`, `dayNum`, `utc`, `fmtFull`, `textOf`, `setText`, `setAttr`, `cellOf`, `rove`, `kitFocus`, `restoreFocus`, `applyPending`, `markOf`, `hideDay`, `focusDate`, `shiftMonthDay`, `addMonths`.
- Produces (Task 3 extends these; Tasks 4 and 5 rely on the DOM contract):
  - Markup: with `data-fdy-calendar-move` on the root, `render` writes `data-start` (and `data-end` unless null) on every `.fdy-calendar__event`, and `<button class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>` after `__open` on every unlocked event in a panel or the agenda. `paint` fills each Move button's text (`TEXT.move`) and `aria-label` (`TEXT.moveLabel` with the event's `__label` text).
  - Events on the root: `fdy-calendar-lift` (not cancelable) `{ key, from: { start, end }, targets: { date, to: { start, end } }[], wait(promise) }`; `fdy-calendar-move-check` (not cancelable) `{ key, from, to, date, refuse(reason) }`; `fdy-calendar-move` (cancelable) `{ key, days, from, to }`; `fdy-calendar-navigate` gains no new reason here (`drag` comes in Task 3).
  - Root attribute `data-lifted` while a gesture is on; cell classes `is-drop-target`, `is-drop-refused`, `is-drop-checking`; the pill `.fdy-calendar__refusal` (child of `<body>` or of the open modal `<dialog>`, `aria-hidden="true"`).
  - Internal functions Task 3 calls or edits: `gestureOf(li)` (returns the gesture object `{ kind, key, label, level, from, grab, origin, target, reason, check, want, dropWaiting, toldChecking }`), `askLift(root)`, `setTarget(root, iso)`, `paintTarget(root)`, `sayTarget(root)`, `drop(root)`, `endGesture(root)`, `cancelGesture(root, message)`, `settle(root)`, `announce(root, message)`, `dateBtn(root, iso)`, `movable(root)`, `clearLiftWait(s)`, `rove`, `kitFocus`, constants `MOVE`, `WAIT_MS`, `MARKS`.
  - Fixture contract (`browser/fixtures/vanilla-calendar-move.html`, also used by Task 3 and the WebKit spec): `#cal` (movable, drawn by `window.draw(month, view)`, today 2026-12-05), `#plain` (same events, no attribute), `window.events`, `window.apply` (default `true`: apply each move with `applyCalendarMove` and draw again inside the listener), `window.refuse` (date to reason, answered on `fdy-calendar-move-check`), `window.waitMode` (`'none'` or `'manual'`: hand `wait` a promise the spec settles through `window.answer.resolve` / `.reject`), `window.lateWait` (the last `wait`), `window.cancelMove`, `window.keepAgenda` (cancel a navigate whose reason is `view`), `window.log` (`{ type, detail, prevented }`, `wait` and `refuse` dropped), `window.reports` (`"Name: message"` from `reportError`), `window.ready`.

- [ ] **Step 1: The fixture**

Create `browser/fixtures/vanilla-calendar-move.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday, event calendar, rescheduling on the raw path</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; } #plain { margin-top: 48px; }</style>
<script src="../../dist/freeday.js" defer></script>
</head>
<body>
<!-- Movable: the attribute is on the element before the first render, which keeps it. -->
<div id="cal" data-fdy-calendar-move></div>
<!-- The same events without the attribute: exactly the 3.37.0 markup. -->
<div id="plain"></div>
<script>
  /* The app around the calendar. It owns the events: on fdy-calendar-move it applies the move with the core and draws
     again inside the listener. The switches below make it the app a case needs: one that refuses, checks on a
     server, cancels, ignores the move or keeps Agenda. */
  window.log = [];
  window.reports = [];
  window.reportError = function (e) { window.reports.push(e.name + ': ' + e.message); };
  window.events = [
    { key: 'cuti', title: 'Ani on leave', start: '2026-12-03', end: '2026-12-05', level: 'warning' },
    { key: 'proyek', title: 'Warehouse move', start: '2026-12-06', end: '2026-12-09', level: 'info' },
    { key: 'rapat', title: 'Standup', start: '2026-12-03T09:00', end: '2026-12-03T10:00' },
    { key: 'audit', title: 'Stock audit', start: '2026-12-03T13:30', end: '2026-12-03T15:00', level: 'danger' },
    { key: 'demo', title: 'Vendor demo', start: '2026-12-03T16:00' },
    { key: 'malam', title: 'Night shift', start: '2026-12-10T22:00', end: '2026-12-11T02:00' },
    { key: 'libur', title: 'Christmas', start: '2026-12-25', level: 'success', locked: true },
    { key: 'tahun', title: 'Year end', start: '2026-12-31', end: '2027-01-01' }
  ];
  window.apply = true;
  window.refuse = {};
  window.waitMode = 'none';
  window.answer = null;
  window.lateWait = null;
  window.cancelMove = false;
  window.keepAgenda = false;
  window.draw = function (month, view) {
    FreedayCalendar.render(document.getElementById('cal'), window.events, { month: month, view: view, today: '2026-12-05' });
  };
  document.addEventListener('DOMContentLoaded', function () {
    var cal = document.getElementById('cal');
    cal.addEventListener('fdy-calendar-navigate', function (e) {
      if (window.keepAgenda && e.detail.reason === 'view') e.preventDefault();
    });
    cal.addEventListener('fdy-calendar-lift', function (e) {
      window.lateWait = e.detail.wait;
      if (window.waitMode === 'manual') {
        e.detail.wait(new Promise(function (resolve, reject) { window.answer = { resolve: resolve, reject: reject }; }));
      }
    });
    cal.addEventListener('fdy-calendar-move-check', function (e) {
      var reason = window.refuse[e.detail.date];
      if (reason !== undefined) e.detail.refuse(reason);
    });
    cal.addEventListener('fdy-calendar-move', function (e) {
      if (window.cancelMove) { e.preventDefault(); return; }
      if (!window.apply) return;
      window.events = FreedayCalendarLayout.applyCalendarMove(window.events, e.detail, {
        eventKey: function (x) { return x.key; },
        withDates: function (x, start, end) { return Object.assign({}, x, { start: start, end: end }); }
      });
      window.draw(cal.getAttribute('data-month'), 'month');
    });
    /* The log listens on the document, after the app's listeners on the root, so it sees each event's final state
       (defaultPrevented included). JSON drops wait() and refuse(). */
    ['fdy-calendar-navigate', 'fdy-calendar-day', 'fdy-calendar-open', 'fdy-calendar-lift', 'fdy-calendar-move-check', 'fdy-calendar-move'].forEach(function (type) {
      document.addEventListener(type, function (e) {
        if (!cal.contains(e.target)) return;
        window.log.push({ type: type, detail: JSON.parse(JSON.stringify(e.detail)), prevented: e.defaultPrevented });
      });
    });
    window.draw('2026-12', 'month');
    FreedayCalendar.render(document.getElementById('plain'), window.events, { month: '2026-12', today: '2026-12-05' });
    window.ready = true;
  });
</script>
</body>
</html>
```

- [ ] **Step 2: Write the failing browser suite**

Create `browser/calendar-move.mjs`:

```js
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
    assert.equal((await pill(p)).hidden, true);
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
    assert.equal((await pill(p)).hidden, true, 'no reason, no pill');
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
```

In `package.json`, `scripts.test:browser`, BEFORE (substring):

```
browser/calendar-wrappers.mjs browser/modal-phone.mjs
```

AFTER:

```
browser/calendar-wrappers.mjs browser/calendar-move.mjs browser/modal-phone.mjs
```

- [ ] **Step 3: Run it and see it fail**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/calendar-move.mjs 2>&1 | grep -E "^(not )?ok|^# (tests|pass|fail|skipped)"
```

Expected: `dist/` unchanged. `# tests 10`, every test `not ok` (the first fails on `data-start` being `null`), `# fail 10`.

- [ ] **Step 4: The enhancer: strings, constants and markup**

All edits are in `src/freeday-calendar.js`.

Header comment, BEFORE:

```js
 * Needs freeday-popover.js (the day panel) and, for render, freeday-calendar-layout.js.
 * Exposes window.FreedayCalendar { render, init, initAll, openDay, closeDay }.
```

AFTER:

```js
 * With data-fdy-calendar-move on the root (3.39.0, spec §8) an event can be moved to another date: dragged in the
 * Month view, or lifted with its Move button and steered with the arrow keys and taps. The kit reports the move
 * (fdy-calendar-lift, fdy-calendar-move-check, fdy-calendar-move) and changes no data: the app applies it and renders.
 *
 * Needs freeday-popover.js (the day panel) and, for render and for rescheduling, freeday-calendar-layout.js.
 * Exposes window.FreedayCalendar { render, init, initAll, openDay, closeDay }.
```

`TEXT`, BEFORE:

```js
    part: 'Day {part} of {parts}',
    empty: 'No events this month'
  };
```

AFTER:

```js
    part: 'Day {part} of {parts}',
    empty: 'No events this month',
    move: 'Move',
    moveLabel: 'Move {event}',
    lifted: '{event} lifted. Arrow keys pick a date, Enter drops, Escape cancels.',
    target: 'To {date}',
    targetRefused: 'To {date}: {reason}',
    checking: 'Checking',
    moved: '{event} moved to {date}',
    notMoved: '{event} was not moved',
    cancelled: 'Move cancelled',
    checkFailed: 'Could not check where {event} can go'
  };
```

Constants, BEFORE:

```js
  var MONDAY = Date.UTC(2024, 0, 1) / DAY_MS; // a known Monday
```

AFTER:

```js
  var MONDAY = Date.UTC(2024, 0, 1) / DAY_MS; // a known Monday
  /* Rescheduling (spec §8). WAIT_MS bounds two waits: a Move from Agenda for the render that draws Month, and a drop
     for the app's render (freeday-sortable.js waits FOCUS_WAIT_MS, the same 2s, for its moved item). */
  var MOVE = 'data-fdy-calendar-move';
  var WAIT_MS = 2000;
  var MARKS = ['is-drop-target', 'is-drop-refused', 'is-drop-checking'];
```

`eventItem`, BEFORE:

```js
    btn.appendChild(label);
    li.appendChild(btn);
    return li;
  }
```

AFTER:

```js
    btn.appendChild(label);
    li.appendChild(btn);
    /* A movable calendar (spec §5): the dates as given, and in the panel and the agenda (the places Tab reaches) a Move
       button after __open, rendered empty, unless the event is locked. */
    if (o.movable) {
      li.setAttribute('data-start', String(ev.start));
      if (ev.end != null) li.setAttribute('data-end', String(ev.end));
      if (tabbable && !ev.locked) li.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move', { type: 'button' }));
    }
    return li;
  }
```

`render`, BEFORE:

```js
      today: opts.today == null ? localToday() : opts.today,
      renderEvent: typeof opts.renderEvent === 'function' ? opts.renderEvent : null
    };
```

AFTER:

```js
      today: opts.today == null ? localToday() : opts.today,
      renderEvent: typeof opts.renderEvent === 'function' ? opts.renderEvent : null,
      /* The opt-in is the root's attribute (spec §8), put there before the first render; render never removes it. */
      movable: root.hasAttribute(MOVE)
    };
```

`render`, BEFORE (its last lines):

```js
    /* A keyboard step into another month already chose where focus goes; the old mark must not undo it. */
    if (!applyPending(root) && mark) restoreFocus(root, mark);
  }
```

AFTER:

```js
    /* A keyboard step into another month already chose where focus goes; the old mark must not undo it. */
    if (!applyPending(root) && mark) restoreFocus(root, mark);
    settle(root);
  }
```

`paint`, BEFORE (its last lines):

```js
    q(root, '.fdy-calendar__empty .fdy-state__title').forEach(function (t) { setText(t, textOf(root, 'empty')); });
    rove(root);
  }
```

AFTER:

```js
    q(root, '.fdy-calendar__empty .fdy-state__title').forEach(function (t) { setText(t, textOf(root, 'empty')); });
    q(root, '.fdy-calendar__move').forEach(function (b) {
      var li = b.closest('.fdy-calendar__event');
      setText(b, textOf(root, 'move'));
      setAttr(b, 'aria-label', textOf(root, 'moveLabel', { event: li !== null ? labelOf(li) : '' }));
    });
    rove(root);
  }
```

- [ ] **Step 5: The enhancer: announce, navigate, init, the grid step**

Replace the whole `announceMonth` function. BEFORE:

```js
  /* Polite live region for the new month: in the open modal <dialog> that holds the calendar (everything outside it
     is inert), else in <body>; created on first use, shared per page, like the board's. Nothing is added to the
     calendar's own markup. */
  function announceMonth(root) {
    var title = root.querySelector('.fdy-calendar__title');
    if (!title || title.textContent === '') return;
    var message = title.textContent;
    var host = root.closest('dialog[open]') || document.body;
```

AFTER:

```js
  /* The calendar's polite live region: in the open modal <dialog> that holds the calendar (everything outside it is
     inert), else in <body>; created on first use, shared per page, like the board's. Nothing is added to the
     calendar's own markup. It says the new month and every step of a move. */
  function announceMonth(root) {
    var title = root.querySelector('.fdy-calendar__title');
    if (!title || title.textContent === '') return;
    announce(root, title.textContent);
  }

  function announce(root, message) {
    var host = root.closest('dialog[open]') || document.body;
```

(The rest of the old body, from `var live = host.querySelector(…)` to the closing `}`, stays as it is and is now the body of `announce`.)

Replace the whole `navigate` function with:

```js
  /* Dispatch fdy-calendar-navigate and, on a calendar render drew, draw the answer. True when it drew it now. */
  function navigate(root, month, view, reason) {
    var s = state.get(root);
    /* Only a keyboard step wants its date focused later; any other navigation forgets it. */
    if (s && reason !== 'keyboard') s.pending = null;
    var ok = root.dispatchEvent(new CustomEvent('fdy-calendar-navigate', {
      bubbles: true, cancelable: true, detail: { month: month, view: view, reason: reason }
    }));
    var drawn = store.get(root);
    if (!ok) {
      /* Only kit-rendered roots have a default to undo. On markup another stack draws, the date reached stays
         pending until that stack draws it, and the redrawn month is announced then. */
      if (s && drawn) s.pending = null;
      else if (s && month !== root.getAttribute('data-month')) s.awaitMonth = true;
      return false;
    }
    if (!drawn) {
      if (s && month !== root.getAttribute('data-month')) s.awaitMonth = true;
      return false; // markup another stack drew: that stack renders the answer
    }
    var next = {};
    for (var k in drawn.opts) if (Object.prototype.hasOwnProperty.call(drawn.opts, k)) next[k] = drawn.opts[k];
    if (!drawn.todayGiven) delete next.today; // the viewer's date moves on; an explicit today stays
    next.month = month;
    next.view = view;
    var before = root.getAttribute('data-month');
    render(root, drawn.events, next);
    /* A lift's target announcement names the month; the title read after it would hide it. */
    if (month !== before && !(s && s.move !== null && s.move.kind === 'lift')) announceMonth(root);
    return true;
  }
```

Replace the whole `init` function with:

```js
  function init(root) {
    if (root.dataset.fdyCalendarReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    root.dataset.fdyCalendarReady = '1';
    state.set(root, {
      active: null, pending: null, open: null, inside: false, mark: null, awaitMonth: false, kitFocusing: false, month: root.getAttribute('data-month'),
      /* Rescheduling: the gesture (lift or drag), a drop's result being watched, a Move from Agenda waiting for Month. */
      move: null, result: null, liftWait: null
    });
    paint(root);
    new MutationObserver(function (records) {
      /* FreedayPopover.attach rewrites the panel's inline style on show, scroll and resize: only a bar's own
         style (its span) is worth a repaint. */
      var relevant = records.some(function (r) {
        return r.type !== 'attributes' || r.attributeName !== 'style' || r.target.matches('.fdy-calendar__rows .fdy-calendar__event[data-span]');
      });
      var cur = state.get(root);
      if (cur.open && !cur.open.panel.isConnected) hideDay(root);
      if (!relevant) return;
      paint(root);
      applyPending(root);
      var s = state.get(root);
      var month = root.getAttribute('data-month');
      if (month !== s.month) {
        s.month = month;
        if (s.awaitMonth) {
          s.awaitMonth = false;
          /* A lift's target announcement names the month; the title read after it would hide it. */
          if (s.move === null || s.move.kind !== 'lift') announceMonth(root);
        }
      }
      /* Only focus lost with its removed node is rescued; focus the app put on another live element stays. */
      var active = document.activeElement;
      if (s.inside && s.mark && (active === null || active === document.body)) restoreFocus(root, s.mark);
      settle(root);
    }).observe(root, {
      /* characterData: a renamed event changes the text its Move button is named after. */
      childList: true, subtree: true, attributes: true, characterData: true,
      attributeFilter: ['data-month', 'data-view', 'data-count', 'data-today', 'data-date', 'data-part', 'data-parts', 'data-span', 'style', 'datetime',
        'data-start', 'data-fdy-text-previous', 'data-fdy-text-next', 'data-fdy-text-today', 'data-fdy-text-views', 'data-fdy-text-month',
        'data-fdy-text-agenda', 'data-fdy-text-more', 'data-fdy-text-date-one', 'data-fdy-text-date-many', 'data-fdy-text-part',
        'data-fdy-text-empty', 'data-fdy-text-move', 'data-fdy-text-move-label']
    });
    wire(root);
  }
```

Replace the whole `onGridKey` function with:

```js
  /* The date a grid key reaches from the focused date, and whether it is a month step; null for any other key. */
  function gridStep(root, e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return null;
    if (e.target.closest('.fdy-calendar__panel')) return null;
    var btn = e.target.closest('.fdy-calendar__date');
    if (!btn) return null;
    var iso = btn.closest('[data-date]').getAttribute('data-date');
    var n = dayNum(iso);
    var head = root.querySelector('.fdy-calendar__weekdays [data-weekday]');
    var sundayFirst = head !== null && head.getAttribute('data-weekday') === '7';
    var wd = new Date(n * DAY_MS).getUTCDay();
    var col = sundayFirst ? wd : (wd + 6) % 7;
    switch (e.key) {
      case 'ArrowLeft': return { target: isoDay(n - 1), paged: false };
      case 'ArrowRight': return { target: isoDay(n + 1), paged: false };
      case 'ArrowUp': return { target: isoDay(n - 7), paged: false };
      case 'ArrowDown': return { target: isoDay(n + 7), paged: false };
      case 'Home': return { target: isoDay(n - col), paged: false };
      case 'End': return { target: isoDay(n + 6 - col), paged: false };
      case 'PageUp': return { target: shiftMonthDay(iso, -1), paged: true };
      case 'PageDown': return { target: shiftMonthDay(iso, 1), paged: true };
      default: return null;
    }
  }

  function onGridKey(root, e) {
    var step = gridStep(root, e);
    if (step === null) return;
    e.preventDefault();
    focusDate(root, step.target, step.paged);
  }
```

- [ ] **Step 6: The enhancer: the move layer**

Insert this section immediately before the line `  /* ---------- wiring ---------- */`:

```js
  /* ---------- rescheduling (3.39.0, spec §8): lift, veto, result ---------- */

  function movable(root) { return root.hasAttribute(MOVE); }
  function fullDate(iso) { return fmtFull.format(utc(iso)); }
  function dateBtn(root, iso) {
    var cell = iso === null ? null : cellOf(root, iso);
    return cell === null ? null : cell.querySelector('.fdy-calendar__date');
  }
  function labelOf(li) {
    var label = li.querySelector('.fdy-calendar__label');
    return (label !== null ? label.textContent : li.getAttribute('data-key') || '').replace(/\s+/g, ' ').trim();
  }
  function levelOf(li) {
    for (var i = 0; i < LEVELS.length; i++) if (li.classList.contains('fdy-calendar__event--' + LEVELS[i])) return LEVELS[i];
    return null;
  }
  /* An error that must not unwind the caller (a promise callback, a listener): reportError, else an async throw. */
  function report(err) {
    if (typeof window.reportError === 'function') window.reportError(err);
    else setTimeout(function () { throw err; }, 0);
  }

  /* One lift or drag, kept in state.move across every render: it names the event by key, never by node. `from` are
     the dates data-start / data-end carry; `grab` is the date the shift counts from (the start date for a lift, the
     date under the pointer for a drag); `origin` is where focus goes back to; `target` is the date picked now;
     `reason` is the synchronous refusal of that target (null none, '' refused without a reason); `check` is the
     fdy-calendar-lift answer for the drawn month; `want` is a target waiting for its month to be drawn. */
  function gestureOf(li) {
    var from = { start: li.getAttribute('data-start'), end: li.getAttribute('data-end') };
    /* A bad data-start or data-end throws its TypeError here, at the start, not halfway through the gesture. */
    need('FreedayCalendarLayout').shiftCalendarDates(from, 0);
    var startDate = from.start.slice(0, 10);
    return {
      kind: 'lift', key: li.getAttribute('data-key'), label: labelOf(li), level: levelOf(li), from: from,
      grab: startDate, origin: startDate, target: null, reason: null, check: null, want: null,
      dropWaiting: false, toldChecking: false
    };
  }

  /* fdy-calendar-lift for the month drawn now (spec §8, decision 6): one target per day cell, with the dates the event
     would get there. A listener's wait(promise) is an async veto: until it settles every cell is is-drop-checking and
     a drop waits. Asked once per drawn month; an answer for a month no longer drawn, or a gesture that ended, is
     dropped (a rejection is still reported). */
  function askLift(root) {
    var s = state.get(root);
    var g = s.move;
    var month = root.getAttribute('data-month');
    if (g.check !== null && g.check.month === month) return;
    var layout = need('FreedayCalendarLayout');
    var targets = q(root, '.fdy-calendar__day[data-date]').map(function (cell) {
      var date = cell.getAttribute('data-date');
      return { date: date, to: layout.shiftCalendarDates(g.from, dayNum(date) - dayNum(g.grab)) };
    });
    var check = { month: month, pending: false, refused: {} };
    g.check = check;
    var waits = [];
    var open = true;
    root.dispatchEvent(new CustomEvent('fdy-calendar-lift', {
      bubbles: true, cancelable: false,
      detail: {
        key: g.key, from: g.from, targets: targets,
        wait: function (promise) {
          if (!open) throw new TypeError('FreedayCalendar: wait() was called after fdy-calendar-lift was dispatched; call it inside the listener.');
          waits.push(promise);
        }
      }
    }));
    open = false;
    if (waits.length === 0) return;
    check.pending = true;
    Promise.all(waits).then(function (answers) {
      if (s.move !== g || g.check !== check) return;
      var refused = mergeAnswers(answers);
      if (refused instanceof Error) { failLift(root, g, month, refused); return; }
      check.pending = false;
      check.refused = refused;
      paintTarget(root);
      if (g.toldChecking) sayTarget(root);
      if (g.dropWaiting) { g.dropWaiting = false; drop(root); }
    }, function (cause) {
      if (s.move !== g || g.check !== check) { report(liftError(g, month, cause)); return; }
      failLift(root, g, month, cause);
    });
  }

  /* The refused dates the listeners' answers name, the first reason per date standing; a TypeError when an answer is
     not an object of strings. Double-quoted: developer text, read by test/docs.test.mjs as code, not UI. */
  function mergeAnswers(answers) {
    var refused = {};
    for (var i = 0; i < answers.length; i++) {
      var a = answers[i];
      if (a === null || typeof a !== 'object' || Array.isArray(a)) {
        return new TypeError("fdy-calendar-lift: wait() resolved to " + JSON.stringify(a) + ", not an object mapping refused dates to reasons.");
      }
      for (var date in a) {
        if (!Object.prototype.hasOwnProperty.call(a, date)) continue;
        if (typeof a[date] !== 'string') return new TypeError("fdy-calendar-lift: the reason for " + date + " is " + JSON.stringify(a[date]) + ", not a string.");
        if (!Object.prototype.hasOwnProperty.call(refused, date)) refused[date] = a[date];
      }
    }
    return refused;
  }

  function liftError(g, month, cause) {
    var err = new Error("FreedayCalendar: the fdy-calendar-lift check for \"" + g.key + "\" in " + month + " failed: " + (cause instanceof Error ? cause.message : String(cause)));
    err.cause = cause;
    return err;
  }

  /* The async veto failed: the gesture cannot know where the event may go, so it ends, says so, and reports why. */
  function failLift(root, g, month, cause) {
    cancelGesture(root, textOf(root, 'checkFailed', { event: g.label }));
    report(liftError(g, month, cause));
  }

  /* Where the gesture stands on its target: 'none', 'home' (the date the event already has), 'refused', 'checking'
     (the lift's answer is still out) or 'open'. A synchronous refusal stands even while the answer is out. */
  function verdictOf(g) {
    if (g.target === null) return 'none';
    if (g.target === g.grab) return 'home';
    if (g.reason !== null) return 'refused';
    if (g.check !== null && g.check.pending) return 'checking';
    if (g.check !== null && Object.prototype.hasOwnProperty.call(g.check.refused, g.target)) return 'refused';
    return 'open';
  }
  /* The reason a refused target shows ('' when it has none: no pill, and "not moved" on a drop). */
  function reasonOf(g) {
    if (g.reason !== null) return g.reason;
    return g.check !== null && Object.prototype.hasOwnProperty.call(g.check.refused, g.target) ? g.check.refused[g.target] : '';
  }

  /* Pick a target date (null: none) and, unless it is home, ask fdy-calendar-move-check; refuse() keeps the first
     reason. Then paint. */
  function setTarget(root, iso) {
    var g = state.get(root).move;
    if (g.target === iso) return;
    g.target = iso;
    g.reason = null;
    g.dropWaiting = false;
    if (iso !== null && iso !== g.grab) {
      var reason = null;
      root.dispatchEvent(new CustomEvent('fdy-calendar-move-check', {
        bubbles: true, cancelable: false,
        detail: {
          key: g.key, from: g.from, to: need('FreedayCalendarLayout').shiftCalendarDates(g.from, dayNum(iso) - dayNum(g.grab)), date: iso,
          refuse: function (why) { if (reason === null) reason = typeof why === 'string' ? why : ''; }
        }
      }));
      g.reason = reason;
    }
    paintTarget(root);
  }

  /* The gesture on the cells: all is-drop-checking while the lift's answer is out, the target is-drop-target or
     is-drop-refused, and a refusal with a reason in the pill. Classes only: no stacking context on a day cell. */
  function paintTarget(root) {
    var g = state.get(root).move;
    var checking = g.check !== null && g.check.pending;
    var verdict = verdictOf(g);
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) {
      var date = cell.getAttribute('data-date');
      cell.classList.toggle('is-drop-checking', checking);
      cell.classList.toggle('is-drop-target', date === g.target && verdict !== 'refused');
      cell.classList.toggle('is-drop-refused', date === g.target && verdict === 'refused');
    });
    var cell = g.target === null ? null : cellOf(root, g.target);
    if (verdict === 'refused' && reasonOf(g) !== '' && cell !== null) showPill(root, cell, reasonOf(g));
    else hidePill();
  }

  /* Say where the gesture is: "To {date}", "To {date}: {reason}", or "Checking" while the answer is out. Home is not
     said: during a lift, focus on its date already says it. */
  function sayTarget(root) {
    var g = state.get(root).move;
    var verdict = verdictOf(g);
    g.toldChecking = verdict === 'checking';
    if (verdict === 'none' || verdict === 'home') return;
    if (verdict === 'checking') { announce(root, textOf(root, 'checking')); return; }
    var date = fullDate(g.target);
    var why = verdict === 'refused' ? reasonOf(g) : '';
    announce(root, why !== '' ? textOf(root, 'targetRefused', { date: date, reason: why }) : textOf(root, 'target', { date: date }));
  }

  /* The refusal's reason where a pointer user is looking, placed and clamped as freeday-sortable.js places its pill:
     at the cell's corner, kept in the viewport, inside the open modal <dialog> when the calendar is in one. Spoken
     through the live region, so aria-hidden; pointer-events:none in CSS, or a hit test would find it. */
  function showPill(root, cell, reason) {
    var host = root.closest('dialog[open]') || document.body;
    var pill = host.querySelector(':scope > .fdy-calendar__refusal');
    if (pill === null) {
      pill = el('div', 'fdy-calendar__refusal', { 'aria-hidden': 'true' });
      host.appendChild(pill);
    }
    pill.textContent = reason;
    pill.hidden = false;
    var rect = cell.getBoundingClientRect();
    var left = Math.min(Math.max(rect.left, 0), Math.max(0, window.innerWidth - pill.offsetWidth));
    var top = Math.min(Math.max(rect.top, 0), Math.max(0, window.innerHeight - pill.offsetHeight));
    pill.style.left = left + 'px';
    pill.style.top = top + 'px';
    /* An ancestor with a transform or a backdrop-filter (a glass dialog) is the containing block of a fixed box, so
       those offsets land relative to it: shift the pill by however far it missed. */
    var placed = pill.getBoundingClientRect();
    if (Math.abs(placed.left - left) > 0.5 || Math.abs(placed.top - top) > 0.5) {
      pill.style.left = (left + left - placed.left) + 'px';
      pill.style.top = (top + top - placed.top) + 'px';
    }
  }
  function hidePill() {
    q(document, '.fdy-calendar__refusal').forEach(function (pill) { pill.hidden = true; });
  }

  /* Start a lift (spec §8): say it, ask fdy-calendar-lift, and put the target on the start date. */
  function beginLift(root, g) {
    var s = state.get(root);
    if (s.move !== null) endGesture(root);
    s.move = g;
    root.setAttribute('data-lifted', '');
    announce(root, textOf(root, 'lifted', { event: g.label }));
    askLift(root);
    liftTo(root, g.grab, false);
  }

  /* Move a lift's target: focus the date when it is drawn, else ask for its month as a keyboard step does; settle()
     takes the target when that month is drawn. */
  function liftTo(root, iso, paged) {
    var s = state.get(root);
    var g = s.move;
    var btn = dateBtn(root, iso);
    if (btn !== null && !paged) {
      g.want = null;
      s.active = iso;
      rove(root);
      kitFocus(root, btn);
      setTarget(root, iso);
      sayTarget(root);
      return;
    }
    g.want = iso;
    s.pending = iso;
    if (!navigate(root, iso.slice(0, 7), 'month', 'keyboard') && store.get(root) && s.move === g) g.want = null;
  }

  /* Keys while lifted (spec §8): Escape and Tab cancel; arrows, Home, End and the Page keys move the target as they
     move focus. Enter and Space are left to the date button, whose click picks or drops (pickDate). */
  function liftKey(root, e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelGesture(root, textOf(root, 'cancelled'));
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      cancelGesture(root, textOf(root, 'cancelled'));
      return;
    }
    var step = gridStep(root, e);
    if (step === null) return;
    e.preventDefault();
    liftTo(root, step.target, step.paged);
  }

  /* A click or tap on a date while lifted: on the target it drops, on any other date it makes that the target. */
  function pickDate(root, btn) {
    var s = state.get(root);
    var iso = btn.closest('[data-date]').getAttribute('data-date');
    if (iso === s.move.target) { drop(root); return; }
    s.active = iso;
    rove(root);
    kitFocus(root, btn);
    setTarget(root, iso);
    sayTarget(root);
  }

  /* The Move button (spec §8). In a day panel it closes the panel and lifts the event, the panel's date being the
     origin. In Agenda it asks for the Month view first; the lift starts on the render that draws Month, and a render
     that keeps Agenda (or none within WAIT_MS) cancels it. */
  function startMove(root, btn) {
    var li = btn.closest('.fdy-calendar__event[data-key]');
    if (li === null || li.hasAttribute('data-locked')) return;
    var s = state.get(root);
    var g = gestureOf(li);
    var panel = btn.closest('.fdy-calendar__panel');
    if (panel !== null) {
      g.origin = panel.closest('.fdy-calendar__day[data-date]').getAttribute('data-date');
      hideDay(root);
      beginLift(root, g);
      return;
    }
    if (s.move !== null) endGesture(root);
    clearLiftWait(s);
    var wait = { g: g, timer: 0 };
    s.liftWait = wait;
    wait.timer = setTimeout(function () {
      if (s.liftWait !== wait) return;
      s.liftWait = null;
      announce(root, textOf(root, 'cancelled'));
    }, WAIT_MS);
    if (!navigate(root, root.getAttribute('data-month'), 'month', 'view') && store.get(root) && s.liftWait === wait) {
      clearLiftWait(s);
      announce(root, textOf(root, 'cancelled'));
    }
  }
  function clearLiftWait(s) {
    if (s.liftWait === null) return;
    clearTimeout(s.liftWait.timer);
    s.liftWait = null;
  }

  /* Drop on the target (spec §8). Home or nowhere cancels. A refused target does nothing and the gesture stays on; one
     whose lift answer is still out waits for it. An allowed one dispatches the cancelable fdy-calendar-move: a cancel
     refuses the target with no reason shown; otherwise the gesture ends, focus goes to the origin date and
     checkResult watches WAIT_MS for the app's render (a render inside a listener is seen at once). */
  function drop(root) {
    var s = state.get(root);
    var g = s.move;
    var verdict = verdictOf(g);
    if (verdict === 'none' || verdict === 'home') { cancelGesture(root, textOf(root, 'cancelled')); return; }
    if (verdict === 'checking') { g.dropWaiting = true; return; }
    if (verdict === 'refused') {
      var why = reasonOf(g);
      announce(root, why !== '' ? textOf(root, 'targetRefused', { date: fullDate(g.target), reason: why }) : textOf(root, 'notMoved', { event: g.label }));
      return;
    }
    var days = dayNum(g.target) - dayNum(g.grab);
    var detail = { key: g.key, days: days, from: g.from, to: need('FreedayCalendarLayout').shiftCalendarDates(g.from, days) };
    if (s.result !== null) clearTimeout(s.result.timer);
    var watch = {
      key: g.key, from: g.from, to: detail.to, date: g.target, label: g.label, origin: g.origin,
      seen: q(root, '.fdy-calendar__event[data-key="' + esc(g.key) + '"]'), focused: null, timer: 0
    };
    s.result = watch;
    if (!root.dispatchEvent(new CustomEvent('fdy-calendar-move', { bubbles: true, cancelable: true, detail: detail }))) {
      if (s.result === watch) s.result = null;
      g.reason = '';
      paintTarget(root);
      announce(root, textOf(root, 'notMoved', { event: g.label }));
      return;
    }
    endGesture(root);
    if (s.result !== watch) return;
    var back = dateBtn(root, g.origin);
    if (back !== null) {
      s.active = g.origin;
      rove(root);
      kitFocus(root, back);
      watch.focused = back;
    }
    watch.timer = setTimeout(function () { if (s.result === watch) s.result = null; }, WAIT_MS);
  }

  /* The first render after a drop that draws the event says whether the app applied the move. Drawn with the new
     data-start: focus goes to it (its row in a cell, else the date) and the move is announced. Drawn afresh with the
     old one: focus goes back to the origin date and "not moved" is announced. Focus moves only while it is where the
     kit left it, or was lost to the re-render. */
  function checkResult(root) {
    var s = state.get(root);
    var r = s.result;
    if (r === null) return;
    var lis = q(root, '.fdy-calendar__event[data-key="' + esc(r.key) + '"]');
    var moved = lis.filter(function (li) { return li.getAttribute('data-start') === r.to.start; });
    var stale = lis.filter(function (li) { return r.seen.indexOf(li) === -1 && li.getAttribute('data-start') === r.from.start; });
    if (moved.length === 0 && stale.length === 0) return;
    s.result = null;
    clearTimeout(r.timer);
    var now = document.activeElement;
    var free = r.focused === null || !r.focused.isConnected || now === r.focused || now === null || now === document.body;
    if (moved.length > 0) {
      var row = moved.filter(function (li) { return li.closest('.fdy-calendar__rows') !== null; })[0];
      var target = row !== undefined ? row.querySelector('.fdy-calendar__open') : dateBtn(root, r.date);
      if (free && target !== null) { s.active = r.date; rove(root); kitFocus(root, target); }
      announce(root, textOf(root, 'moved', { event: r.label, date: fullDate(r.date) }));
      return;
    }
    var back = dateBtn(root, r.origin);
    if (free && back !== null) { s.active = r.origin; rove(root); kitFocus(root, back); }
    announce(root, textOf(root, 'notMoved', { event: r.label }));
  }

  /* Take the gesture off the page: marks, pill, data-lifted. Returns it, or null when none was on. */
  function endGesture(root) {
    var s = state.get(root);
    var g = s.move;
    if (g === null) return null;
    s.move = null;
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) { cell.classList.remove.apply(cell.classList, MARKS); });
    hidePill();
    root.removeAttribute('data-lifted');
    return g;
  }

  /* End the gesture, put focus back on the origin date when it is drawn, and say why. */
  function cancelGesture(root, message) {
    var s = state.get(root);
    var g = endGesture(root);
    if (g === null) return;
    var back = dateBtn(root, g.origin);
    if (back !== null) { s.active = g.origin; rove(root); kitFocus(root, back); }
    announce(root, message);
  }

  /* After every render (render() itself, or the observer on markup another stack draws): start a lift that waited
     for Month, carry the gesture onto the new DOM (a new month is asked again), and look for a drop's result. */
  function settle(root) {
    var s = state.get(root);
    if (s.liftWait !== null) {
      var w = s.liftWait;
      clearLiftWait(s);
      if (root.querySelector('.fdy-calendar__month') !== null) beginLift(root, w.g);
      else announce(root, textOf(root, 'cancelled'));
    }
    var g = s.move;
    if (g !== null) {
      if (root.querySelector('.fdy-calendar__month') === null) {
        cancelGesture(root, textOf(root, 'cancelled'));
      } else {
        askLift(root);
        if (g.want !== null && dateBtn(root, g.want) !== null) {
          var want = g.want;
          g.want = null;
          setTarget(root, want);
          sayTarget(root);
        }
        paintTarget(root);
      }
    }
    checkResult(root);
  }

```

- [ ] **Step 7: The enhancer: wiring**

Replace the whole `wire` function with:

```js
  function wire(root) {
    root.addEventListener('focusin', function (e) {
      var s = state.get(root);
      s.inside = true;
      s.mark = markOf(e.target, root);
      /* The user moved focus on their own: a date a keyboard step was waiting for is no longer wanted. */
      if (!s.kitFocusing) s.pending = null;
      /* A lift lives on the dates, and the toolbar may serve it (Previous, Next). Focus the user puts anywhere else
         in the calendar ends it. */
      if (s.move !== null && s.move.kind === 'lift' && !s.kitFocusing && !e.target.closest('.fdy-calendar__date, .fdy-calendar__toolbar')) {
        endGesture(root);
        announce(root, textOf(root, 'cancelled'));
      }
    });
    /* Focus that leaves for something outside clears the rescue and ends a lift. Focus lost because its element was
       removed (a framework re-render) keeps both, so the observer can put focus back on the same event or date. */
    root.addEventListener('focusout', function (e) {
      if (e.relatedTarget && root.contains(e.relatedTarget)) return;
      if (e.relatedTarget) {
        var now = state.get(root);
        now.inside = false;
        now.pending = null;
        if (now.move !== null && now.move.kind === 'lift') {
          endGesture(root);
          announce(root, textOf(root, 'cancelled'));
        }
        return;
      }
      var left = e.target;
      setTimeout(function () { if (left.isConnected) { var st = state.get(root); st.inside = false; st.pending = null; } }, 0);
    });

    root.addEventListener('click', function (e) {
      var t = e.target;
      var s = state.get(root);
      /* While lifted, a date is a pick (or, already the target, the drop), never a day click. */
      var picked = s.move !== null && s.move.kind === 'lift' ? t.closest('.fdy-calendar__date') : null;
      if (picked !== null) { pickDate(root, picked); return; }
      var moveBtn = t.closest('.fdy-calendar__move');
      if (moveBtn !== null) { if (movable(root)) startMove(root, moveBtn); return; }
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
      if (!cell) return;
      /* Spec section 6: on desktop only the date and "+N more" are day clicks; on a phone the whole cell is. */
      if (t.closest('.fdy-calendar__date, .fdy-calendar__more') || window.matchMedia(PHONE).matches) requestDay(root, cell.getAttribute('data-date'));
    });

    root.addEventListener('keydown', function (e) {
      var s = state.get(root);
      if (s.move !== null && s.move.kind === 'lift') { liftKey(root, e); return; }
      if (s.open && e.target.closest('.fdy-calendar__panel')) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDay(root); return; }
        if (e.key === 'Tab') {
          var items = q(s.open.panel, 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])').filter(function (n) { return !n.disabled && n.getClientRects().length > 0; });
          var edge = e.shiftKey ? items[0] : items[items.length - 1];
          if (e.target === edge) { e.preventDefault(); closeDay(root); }
        }
        return;
      }
      var date = e.target.closest('.fdy-calendar__date');
      if (e.key === 'Escape' && s.open && date && date.closest('[data-date]').getAttribute('data-date') === s.open.iso) {
        e.preventDefault(); e.stopPropagation(); closeDay(root); return;
      }
      onGridKey(root, e);
    });
  }
```

- [ ] **Step 8: CSS**

Append to `src/components/calendar.css`:

```css

/* Rescheduling (3.39.0, data-fdy-calendar-move on the root; freeday-calendar.js drives it). In the panel and the
 * agenda an event's Move button sits after its open button. A target is marked with an inset ring, and every cell
 * with a dashed outline while the app checks where the event may go: never opacity or a transform, since a day cell
 * must not form a stacking context (see the top of this file). The refusal pill is the sortable's, kit-owned and
 * fixed in <body> or the open modal dialog, and never a hit-test target. */
.fdy-calendar[data-fdy-calendar-move] .fdy-calendar__list .fdy-calendar__event{display:flex;align-items:center;gap:var(--space-1);}
.fdy-calendar[data-fdy-calendar-move] .fdy-calendar__list .fdy-calendar__open{flex:1 1 auto;}
.fdy-calendar__move{flex:none;}
.fdy-calendar[data-lifted]{-webkit-user-select:none;user-select:none;}
.fdy-calendar__day.is-drop-checking{outline:var(--bw) dashed var(--color-border-strong);outline-offset:calc(-1 * var(--space-1));}
.fdy-calendar__day.is-drop-target{box-shadow:inset 0 0 0 var(--focus-ring-width) var(--color-primary);}
.fdy-calendar__day.is-drop-refused{box-shadow:inset 0 0 0 var(--focus-ring-width) var(--color-danger);cursor:not-allowed;}
@media (prefers-reduced-motion:no-preference){.fdy-calendar[data-lifted] .fdy-calendar__day{transition:box-shadow var(--dur-fast) var(--ease-standard);}}
.fdy-calendar__refusal{position:fixed;z-index:150;max-width:16rem;padding:var(--space-1) var(--space-2);border-radius:var(--radius-sm);font-size:var(--text-xs);font-weight:var(--weight-medium);line-height:var(--leading-snug);color:var(--color-inverse-text);background:var(--color-inverse-surface);box-shadow:var(--shadow-2);pointer-events:none;}
```

- [ ] **Step 9: The string snapshot**

In `test/docs.test.mjs`, "the enhancers ship exactly these strings (#006)", BEFORE:

```js
      part: 'Day {part} of {parts}',
      empty: 'No events this month',
    },
    'freeday-carousel.js': {
```

AFTER:

```js
      part: 'Day {part} of {parts}',
      empty: 'No events this month',
      move: 'Move',
      moveLabel: 'Move {event}',
      lifted: '{event} lifted. Arrow keys pick a date, Enter drops, Escape cancels.',
      target: 'To {date}',
      targetRefused: 'To {date}: {reason}',
      checking: 'Checking',
      moved: '{event} moved to {date}',
      notMoved: '{event} was not moved',
      cancelled: 'Move cancelled',
      checkFailed: 'Could not check where {event} can go',
    },
    'freeday-carousel.js': {
```

- [ ] **Step 10: Build and run every gate this task touches, under both binaries**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
for B in "$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  CHROME_BIN="$B" node --test browser/calendar-move.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
  CHROME_BIN="$B" node --test browser/calendar.mjs browser/calendar-blazor.mjs browser/calendar-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
done
```

Expected: `git status --short dist/` lists `dist/freeday-calendar.js`, `dist/freeday.js`, `dist/freeday.css`, `dist/freeday.bundle.css`. `node --test`: **N_node + 3** pass, `# fail 0` ("an enhancer string is overridable" and the string snapshot pass). For each binary: `calendar-move.mjs` `# tests 10`, `# pass 10`, `# fail 0`, `# skipped 0`; the three existing calendar specs `# fail 0`, `# skipped 0` with the same test count as before this task (59 at plan time: 32 + 11 + 16).

If a lift test fails on focus under full Chrome only, check it began with a real click (`liftFromPanel` does); never replace one with a scripted `focus()`.

- [ ] **Step 11: Mutation checks (each: change, run `node --test browser/calendar-move.mjs` with headless-shell, see the named test fail, restore, see it pass)**

1. `eventItem`: delete `li.setAttribute('data-start', String(ev.start));` → `markup: a movable calendar carries data-start…` fails on the first `data-start`.
2. `paint`: delete the `q(root, '.fdy-calendar__move').forEach(…)` block → `markup: …` fails on `'Move'`.
3. `askLift`: delete `if (g.check !== null && g.check.month === month) return;` → `lift: PageDown past the drawn month…` fails on `asked again for the new month, once`.
4. `setTarget`: delete `g.reason = reason;` → `move-check: a refused target…` fails on `is-drop-refused`.
5. `drop`: change `if (verdict === 'checking') { g.dropWaiting = true; return; }` to `if (verdict === 'checking') return;` → `lift: while wait() is pending…` fails (the move never comes).
6. `askLift`: in the rejection handler, delete `failLift(root, g, month, cause);` → `lift: a rejected or malformed wait()…` fails (the lift never ends).
7. `checkResult`: delete `kitFocus(root, target);` (keep the rest of that line's block) → `lift from the day panel…` fails on `focus on the moved event, in its cell`.
8. `drop`: delete `g.reason = '';` → `move: a cancelled fdy-calendar-move…` fails on `is-drop-refused`.
9. `settle`: delete the whole `if (s.liftWait !== null) { … }` block → `lift from Agenda…` fails (`data-lifted` never appears).
10. `wire`, `focusin`: delete the lift-ending `if (s.move !== null && … ) { … }` block → `move: a cancelled fdy-calendar-move…` fails on `focus on an event, off the dates, ends the lift`.
11. `navigate`: change the last condition to `if (month !== before) announceMonth(root);` → `lift: PageDown…` fails on `the target, not the month title`.

Run `node tokens/build.mjs` after each change and after each restore (the fixture loads `dist/`). Restore all; `git diff src/freeday-calendar.js` shows only this task's edits; the suite is green again.

- [ ] **Step 12: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add src/freeday-calendar.js src/components/calendar.css dist/freeday-calendar.js dist/freeday.js dist/freeday.css dist/freeday.bundle.css \
  test/docs.test.mjs browser/fixtures/vanilla-calendar-move.html browser/calendar-move.mjs package.json
git status --short
git commit -m "$(cat <<'EOF'
feat(calendar): lift an event to another date, with a sync and an async veto

With data-fdy-calendar-move on the root, events carry data-start and
data-end, and the panel and agenda get a Move button. It lifts the event
onto its start date; arrows, Page keys and taps pick the target, Enter or
a second tap drops, Escape or Tab cancels. fdy-calendar-lift hands the app
wait() for rules on a server, fdy-calendar-move-check takes refuse() for
the rest, and fdy-calendar-move reports the drop. The kit changes no data
and watches the next render to say whether the move landed.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: The enhancer, part 2: the pointer drag, the ghost, the month flip and touch

**Files:**
- Create: `webkit/calendar-move.spec.mjs`
- Modify: `src/freeday-calendar.js` (constants; `init`'s state; `endGesture`; `settle`; a drag section after `settle`; three listeners at the end of `wire`), `src/components/calendar.css` (append), `browser/calendar-move.mjs` (append helpers and seven tests)
- Regenerate: `dist/freeday-calendar.js`, `dist/freeday.js`, `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes (Task 2): `gestureOf(li)`, `askLift(root)`, `setTarget(root, iso)`, `paintTarget(root)`, `sayTarget(root)`, `drop(root)`, `endGesture(root)`, `cancelGesture(root, message)`, `settle(root)`, `dateBtn(root, iso)`, `movable(root)`, `clearLiftWait(s)`, `navigate(root, month, view, reason)` (returns whether it drew), `addMonths`, `hideDay`, `rove`, `kitFocus`, `el`, `textOf`, `PHONE`; the fixture contract of Task 2 (`window.log`, `window.refuse`, `window.apply`, `window.draw`).
- Produces: `fdy-calendar-navigate` with reason `drag`; the ghost `.fdy-calendar__ghost` (`aria-hidden="true"`, `position: fixed`, classes `fdy-calendar__ghost fdy-calendar__event` plus the level modifier, text = the event's label); gesture fields `kind: 'drag'`, `id`, `touch`, `x`, `y`, `dx`, `dy`, `width`, `host`, `ghost`, `ox`, `oy`, `flip`, `flipDir`, `unbind`; state fields `press`, `blockTouch`. Tasks 4 and 5 use the drag only through real gestures in their browser specs.

- [ ] **Step 1: Write the failing drag tests**

Append to `browser/calendar-move.mjs`:

```js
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
    /* The pointer rests on Next: the render after the flip tracks it again and starts the next FLIP_MS. */
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'February 2027'`, { timeout: 3000 });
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

    const bar = await centerOf(p, `${cell('2026-12-03')} .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open`);
    const far = await centerOf(p, cell('2026-12-17'));
    await p.touchDrag(bar.x, bar.y, far.x, far.y, 0);
    assert.equal((await logOf(p, 'fdy-calendar-lift')).length, 1, 'the swipe started no gesture');
    assert.equal((await logOf(p, 'fdy-calendar-move')).length, 1);
  });
});
```

- [ ] **Step 2: Run them and see them fail**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/calendar-move.mjs 2>&1 | grep -E "^(not )?ok|^# (tests|pass|fail)"
```

Expected: `dist/` unchanged by the build. `# tests 17`: the ten Task 2 tests `ok`; `drag: a click without travel…` passes already (no drag exists, so nothing lifts) and the other six `not ok` (no `data-lifted` after the glide). `# fail 6`.

- [ ] **Step 3: The drag**

All edits in `src/freeday-calendar.js`.

Constants, BEFORE:

```js
  var MOVE = 'data-fdy-calendar-move';
  var WAIT_MS = 2000;
```

AFTER:

```js
  var MOVE = 'data-fdy-calendar-move';
  var WAIT_MS = 2000;
  /* The drag (spec §8). SLOP_PX and HOLD_MS are freeday-sortable.js's values, so a drag starts the same way in every
     kit list: past 6px of travel with a mouse or pen, after a 250ms hold with a finger. FLIP_MS is how long a drag
     rests on Previous or Next before the month changes. */
  var SLOP_PX = 6;
  var HOLD_MS = 250;
  var FLIP_MS = 700;
```

`init`, BEFORE:

```js
    state.set(root, {
      active: null, pending: null, open: null, inside: false, mark: null, awaitMonth: false, kitFocusing: false, month: root.getAttribute('data-month'),
      /* Rescheduling: the gesture (lift or drag), a drop's result being watched, a Move from Agenda waiting for Month. */
      move: null, result: null, liftWait: null
    });
```

AFTER:

```js
    var st = {
      active: null, pending: null, open: null, inside: false, mark: null, awaitMonth: false, kitFocusing: false, month: root.getAttribute('data-month'),
      /* Rescheduling: the gesture (lift or drag), a drop's result being watched, a Move from Agenda waiting for Month,
         a pointer press that may become a drag, and the touch listener that keeps a held finger from scrolling. */
      move: null, result: null, liftWait: null, press: null, blockTouch: null
    };
    /* Once a held finger has become a drag, its touchmoves are cancelled so the engine never pans and never sends
       pointercancel (freeday-sortable.js does the same). Non-passive by necessity, registered at the press. */
    st.blockTouch = function (ev) { if (st.move !== null && st.move.kind === 'drag' && ev.cancelable) ev.preventDefault(); };
    state.set(root, st);
```

`endGesture`, BEFORE:

```js
    if (g === null) return null;
    s.move = null;
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) { cell.classList.remove.apply(cell.classList, MARKS); });
```

AFTER:

```js
    if (g === null) return null;
    s.move = null;
    if (g.unbind) g.unbind();
    if (g.ghost) g.ghost.remove();
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) { cell.classList.remove.apply(cell.classList, MARKS); });
```

`settle`, BEFORE:

```js
          setTarget(root, want);
          sayTarget(root);
        }
        paintTarget(root);
      }
```

AFTER:

```js
          setTarget(root, want);
          sayTarget(root);
        }
        /* A drag's target is whichever cell the pointer is over in the new DOM. */
        if (g.kind === 'drag') track(root);
        else paintTarget(root);
      }
```

Insert after the end of `settle` (before `  /* ---------- wiring ---------- */`):

```js
  /* ---------- rescheduling: the pointer drag (Month view, 600px and wider) ---------- */

  /* The day cell under a point. A bar overlaps the cells after its first, so the topmost element there is often the
     bar, inside an earlier cell: walk the whole stack and take the cell whose own box holds the point. */
  function dateAt(root, x, y) {
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i++) {
      var n = stack[i];
      if (!n.matches('.fdy-calendar__day[data-date]') || !root.contains(n)) continue;
      var r = n.getBoundingClientRect();
      if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return n.getAttribute('data-date');
    }
    return null;
  }

  /* -1 over Previous, 1 over Next, 0 anywhere else. The ghost and the pill take no pointer events. */
  function flipAt(root, x, y) {
    var hit = document.elementFromPoint(x, y);
    var b = hit && hit.closest ? hit.closest('.fdy-calendar__prev, .fdy-calendar__next') : null;
    if (b === null || !root.contains(b)) return 0;
    return b.classList.contains('fdy-calendar__prev') ? -1 : 1;
  }

  /* A press on an event in a day cell (spec §8). It becomes a drag past SLOP_PX of travel with a mouse or pen, or
     after HOLD_MS with a finger; otherwise it stays a click, which still opens the event. The press listens on the
     document, so travel that leaves the calendar still counts, and takes no pointer capture, which would retarget
     that click. Locked events, the phone layout and a calendar without the attribute never press. */
  function pressEvent(root, e) {
    var s = state.get(root);
    if (s.press !== null) dropPress(root);
    if (e.button !== 0 || !e.isPrimary || !movable(root) || window.matchMedia(PHONE).matches) return;
    if (s.move !== null && s.move.kind === 'drag') return;
    var open = e.target.closest ? e.target.closest('.fdy-calendar__rows .fdy-calendar__event[data-key] > .fdy-calendar__open') : null;
    if (open === null || !root.contains(open) || open.parentElement.hasAttribute('data-locked')) return;
    var grab = dateAt(root, e.clientX, e.clientY);
    if (grab === null) return;
    var p = { li: open.parentElement, open: open, id: e.pointerId, x: e.clientX, y: e.clientY, grab: grab, touch: e.pointerType === 'touch', timer: 0, off: null };
    var onMove = function (ev) { if (ev.pointerId === p.id && s.press === p) pressMove(root, ev); };
    var onEnd = function (ev) { if (ev.pointerId === p.id && s.press === p) dropPress(root); };
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onEnd, true);
    document.addEventListener('pointercancel', onEnd, true);
    p.off = function () {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onEnd, true);
      document.removeEventListener('pointercancel', onEnd, true);
    };
    s.press = p;
    if (p.touch) {
      /* Registered at the press, not the drag: the engine decides at touchstart whether a move may be cancelled. */
      document.addEventListener('touchmove', s.blockTouch, { passive: false });
      p.timer = setTimeout(function () { if (s.press === p) beginDrag(root, p.x, p.y); }, HOLD_MS);
    }
  }

  function pressMove(root, e) {
    var p = state.get(root).press;
    var far = Math.abs(e.clientX - p.x) > SLOP_PX || Math.abs(e.clientY - p.y) > SLOP_PX;
    /* A finger that travels before the hold completes is scrolling: leave it to the engine. */
    if (p.touch) { if (far) dropPress(root); return; }
    /* The release happened where this press never heard it: no button is held, so no press. */
    if ((e.buttons & 1) === 0) { dropPress(root); return; }
    if (far) beginDrag(root, e.clientX, e.clientY);
  }

  function dropPress(root) {
    var s = state.get(root);
    var p = s.press;
    if (p === null) return;
    s.press = null;
    clearTimeout(p.timer);
    p.off();
    if (p.touch) document.removeEventListener('touchmove', s.blockTouch, { passive: false });
  }

  /* The press became a drag: the pointer is captured on the root (which outlives a re-render, while the event's own
     button does not), the ghost appears, fdy-calendar-lift is asked, and the pointer is followed. */
  function beginDrag(root, x, y) {
    var s = state.get(root);
    var p = s.press;
    s.press = null;
    clearTimeout(p.timer);
    p.off();
    if (!p.li.isConnected) {
      if (p.touch) document.removeEventListener('touchmove', s.blockTouch, { passive: false });
      return;
    }
    if (s.move !== null) endGesture(root);
    if (s.open) hideDay(root);
    clearLiftWait(s);
    var g = gestureOf(p.li);
    var r = p.open.getBoundingClientRect();
    g.kind = 'drag';
    g.grab = p.grab;
    g.origin = p.grab;
    g.id = p.id;
    g.touch = p.touch;
    g.x = x;
    g.y = y;
    g.dx = p.x - r.left;
    g.dy = p.y - r.top;
    g.width = r.width;
    g.host = root.closest('dialog[open]') || document.body;
    g.ghost = null;
    g.ox = 0;
    g.oy = 0;
    g.flip = 0;
    g.flipDir = 0;
    s.move = g;
    root.setAttribute('data-lifted', '');
    root.setPointerCapture(g.id);
    var onMove = function (ev) {
      if (ev.pointerId !== g.id) return;
      g.x = ev.clientX;
      g.y = ev.clientY;
      track(root);
    };
    var onUp = function (ev) { if (ev.pointerId === g.id) releaseDrag(root); };
    var onCancel = function (ev) { if (ev.pointerId === g.id) cancelGesture(root, textOf(root, 'cancelled')); };
    var onKey = function (ev) {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      cancelGesture(root, textOf(root, 'cancelled'));
    };
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onCancel);
    root.addEventListener('lostpointercapture', onCancel);
    document.addEventListener('keydown', onKey, true);
    g.unbind = function () {
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onCancel);
      root.removeEventListener('lostpointercapture', onCancel);
      document.removeEventListener('keydown', onKey, true);
      if (g.touch) document.removeEventListener('touchmove', s.blockTouch, { passive: false });
      clearTimeout(g.flip);
      if (root.hasPointerCapture(g.id)) root.releasePointerCapture(g.id);
    };
    askLift(root);
    track(root);
  }

  /* Follow the pointer: move the ghost, make the cell under it the target, and over Previous or Next start the
     FLIP_MS timer that changes the month. After a flip the new render calls this again (settle), so a pointer
     still resting on Next flips once more after another FLIP_MS. */
  function track(root) {
    var s = state.get(root);
    var g = s.move;
    showGhost(g);
    var flip = flipAt(root, g.x, g.y);
    if (flip !== g.flipDir) {
      clearTimeout(g.flip);
      g.flip = 0;
      g.flipDir = flip;
      if (flip !== 0) {
        g.flip = setTimeout(function () {
          if (s.move !== g) return;
          g.flip = 0;
          g.flipDir = 0;
          navigate(root, addMonths(root.getAttribute('data-month'), flip), 'month', 'drag');
        }, FLIP_MS);
      }
    }
    var date = dateAt(root, g.x, g.y);
    if (date !== g.target) {
      setTarget(root, date);
      sayTarget(root);
    } else {
      paintTarget(root);
    }
  }

  /* The ghost (spec §8): kit-owned, aria-hidden, fixed, the event's level class and its label's text, no cloned
     nodes, following the pointer with no transition. */
  function showGhost(g) {
    if (g.ghost === null) {
      g.ghost = el('div', 'fdy-calendar__ghost fdy-calendar__event' + (g.level !== null ? ' fdy-calendar__event--' + g.level : ''), { 'aria-hidden': 'true' });
      g.ghost.textContent = g.label;
      g.ghost.style.width = g.width + 'px';
      g.ghost.style.left = (g.x - g.dx) + 'px';
      g.ghost.style.top = (g.y - g.dy) + 'px';
      g.host.appendChild(g.ghost);
      /* An ancestor with a transform or a backdrop-filter (a glass dialog) is the containing block of a fixed box:
         measure how far the first placement missed and correct every one after it. */
      var placed = g.ghost.getBoundingClientRect();
      g.ox = (g.x - g.dx) - placed.left;
      g.oy = (g.y - g.dy) - placed.top;
    }
    g.ghost.style.left = (g.x - g.dx + g.ox) + 'px';
    g.ghost.style.top = (g.y - g.dy + g.oy) + 'px';
  }

  /* The pointer is up. The drag becomes a lift on the date it was released over, and drops: an allowed target moves,
     home or nowhere cancels, and a refused or still-checking target keeps the event lifted on that date with focus on
     it (the gesture stays on, spec §8), so a tap or the keyboard can pick another. */
  function releaseDrag(root) {
    var s = state.get(root);
    var g = s.move;
    g.unbind();
    g.unbind = null;
    if (g.ghost !== null) { g.ghost.remove(); g.ghost = null; }
    g.kind = 'lift';
    drop(root);
    if (s.move !== g) return;
    var btn = dateBtn(root, g.target);
    if (btn !== null) { s.active = g.target; rove(root); kitFocus(root, btn); }
  }

```

At the end of `wire`, BEFORE:

```js
      onGridKey(root, e);
    });
  }
```

AFTER:

```js
      onGridKey(root, e);
    });

    root.addEventListener('pointerdown', function (e) { pressEvent(root, e); });
    /* A long press opens the browser's menu on a touch screen: not while it is becoming a drag. */
    root.addEventListener('contextmenu', function (e) {
      var s = state.get(root);
      if (s.press !== null || (s.move !== null && s.move.kind === 'drag')) e.preventDefault();
    });
    /* The browser's own drag (of a selection or an image in event content) would cancel the pointer stream. */
    root.addEventListener('dragstart', function (e) {
      if (movable(root) && e.target.closest && e.target.closest('.fdy-calendar__rows .fdy-calendar__event')) e.preventDefault();
    });
  }
```

Note for the implementer: there is no click swallow after a drag. The pointer is captured on the root, so the click that follows the release targets the common ancestor of the press and the release (the root), and the click handler finds nothing there to act on. The first drag test asserts that no `fdy-calendar-open` follows a drag, and the WebKit spec asserts it again in WebKit. If either fails, report it rather than adding a swallow on a guess.

- [ ] **Step 4: CSS**

Append to `src/components/calendar.css`:

```css
/* The pointer drag. An event in a day cell can be pressed and dragged, so it selects no text and opens no iOS
 * callout. The ghost follows the pointer with no transition: the event's soft fill and strong text (the pair its bar
 * uses, through the level class it carries) and its label's text, fixed in <body> or the open modal dialog, never a
 * hit-test target. */
.fdy-calendar[data-fdy-calendar-move] .fdy-calendar__rows .fdy-calendar__event:not([data-locked]) > .fdy-calendar__open{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}
.fdy-calendar__ghost{
  position:fixed;z-index:150;display:flex;align-items:center;box-sizing:border-box;max-width:16rem;
  min-height:var(--fdy-calendar-row-h,var(--space-5));padding:0 var(--space-2);border-radius:var(--radius-sm);
  background:var(--_fdy-calendar-soft);color:var(--_fdy-calendar-strong);box-shadow:var(--shadow-3);
  font-size:var(--text-xs);font-weight:var(--weight-medium);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;
}
```

- [ ] **Step 5: The WebKit spec**

Create `webkit/calendar-move.spec.mjs`:

```js
/* Freeday. Rescheduling in the event calendar on WebKit: a mouse drag of an event to another day, and of a bar held
 * by its middle date, under WebKit's pointer capture and elementsFromPoint; and a tap on an event that opens it and
 * lifts nothing. Press-and-hold on touch is not testable here: Playwright's WebKit has no real touch-drag input, and
 * its synthetic TouchEvents produce neither pointer events nor scrolling (see webkit/board.spec.mjs). The hold is
 * covered by CDP touch in browser/calendar-move.mjs. The viewport is widened to 1024px, since below 600px the grid
 * shows dots and a drag never starts. Runs only in CI's WebKit job (see webkit/engine.spec.mjs for why not on a
 * mac14-arm64 laptop). */
import { test, expect } from '@playwright/test';

const PAGE = '/browser/fixtures/vanilla-calendar-move.html';
const RAPAT = '#cal .fdy-calendar__day[data-date="2026-12-03"] .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open';

async function ready(page) {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(PAGE);
  await page.waitForFunction(() => window.ready === true && document.querySelector('#cal[data-fdy-calendar-ready]'));
}
async function center(page, selector) {
  const box = await page.locator(selector).boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
const logOf = (page, type) => page.evaluate((t) => window.log.filter((e) => e.type === t).map((e) => e.detail), type);

test('a mouse drag moves an event by whole days', async ({ page }) => {
  await ready(page);
  const from = await center(page, RAPAT);
  const to = await center(page, '#cal .fdy-calendar__day[data-date="2026-12-10"]');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  expect(await logOf(page, 'fdy-calendar-move')).toEqual([
    { key: 'rapat', days: 7, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-10T09:00', end: '2026-12-10T10:00' } },
  ]);
  expect(await logOf(page, 'fdy-calendar-open')).toEqual([]);
});

test('a bar is held by the date under the pointer', async ({ page }) => {
  await ready(page);
  const bar = await page.locator('#cal .fdy-calendar__day[data-date="2026-12-03"] .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open').boundingBox();
  const fourth = await page.locator('#cal .fdy-calendar__day[data-date="2026-12-04"]').boundingBox();
  const to = await center(page, '#cal .fdy-calendar__day[data-date="2026-12-10"]');
  await page.mouse.move(fourth.x + fourth.width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  expect(await logOf(page, 'fdy-calendar-move')).toEqual([
    { key: 'cuti', days: 6, from: { start: '2026-12-03', end: '2026-12-05' }, to: { start: '2026-12-09', end: '2026-12-11' } },
  ]);
});

test('a tap on an event opens it and lifts nothing', async ({ page }) => {
  await ready(page);
  await page.locator(RAPAT).tap();
  await expect.poll(() => logOf(page, 'fdy-calendar-open')).toEqual([{ key: 'rapat' }]);
  expect(await logOf(page, 'fdy-calendar-lift')).toEqual([]);
});
```

Check its syntax locally (the run itself is CI's `webkit` job):

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && node --check webkit/calendar-move.spec.mjs && echo syntax-ok`

Expected: `syntax-ok`.

- [ ] **Step 6: Build and run, under both binaries**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
for B in "$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  CHROME_BIN="$B" node --test browser/calendar-move.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
  CHROME_BIN="$B" node --test browser/calendar.mjs browser/calendar-blazor.mjs browser/calendar-wrappers.mjs browser/sortable-group.mjs browser/board.mjs 2>&1 | grep -E "^not ok|^# (fail|skipped)"
done
```

Expected: `dist/` shows the four enhancer and CSS files modified. `node --test` **N_node + 3** pass, `# fail 0`. Each binary: `calendar-move.mjs` `# tests 17`, `# pass 17`, `# fail 0`, `# skipped 0`; the other specs `# fail 0`, `# skipped 0` (the sortable and board specs prove the copied mechanics did not touch theirs).

- [ ] **Step 7: Mutation checks (each: change, `node tokens/build.mjs`, run `node --test browser/calendar-move.mjs` with headless-shell, see the named test fail, restore, rebuild, see it pass)**

1. `pressEvent`: replace `var grab = dateAt(root, e.clientX, e.clientY);` with `var grab = open.closest('[data-date]').getAttribute('data-date');` → `drag: a bar is held by the date under the pointer` fails (`days` 7, not 6).
2. `track`: delete the line `navigate(root, addMonths(root.getAttribute('data-month'), flip), 'month', 'drag');` → `drag: resting on Next…` fails (the title never becomes January).
3. `releaseDrag`: delete `g.kind = 'lift';` → `drag: released on a refused date…` fails (the tap on the 11th is a day click, not a pick).
4. `settle`: change `if (g.kind === 'drag') track(root); else paintTarget(root);` to `paintTarget(root);` → `drag: resting on Next changes the month, and again…` fails waiting for `February 2027` (nothing tracks the resting pointer after the first flip, so no second timer starts).
5. `pressEvent`: delete `p.timer = setTimeout(function () { if (s.press === p) beginDrag(root, p.x, p.y); }, HOLD_MS);` → `touch: a press held HOLD_MS drags…` fails (no move).
6. `pressEvent`: delete `|| open.parentElement.hasAttribute('data-locked')` → `drag: a click without travel opens the event; a locked event never lifts` fails on `lifted`.
7. `beginDrag`: in `onKey`, delete `cancelGesture(root, textOf(root, 'cancelled'));` → `drag: a release outside the grid cancels; Escape cancels mid-drag` fails after the Escape.

Restore all; `git diff src/freeday-calendar.js` shows only this task's edits; 17 pass again.

- [ ] **Step 8: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add src/freeday-calendar.js src/components/calendar.css dist/freeday-calendar.js dist/freeday.js dist/freeday.css dist/freeday.bundle.css \
  browser/calendar-move.mjs webkit/calendar-move.spec.mjs
git status --short
git commit -m "$(cat <<'EOF'
feat(calendar): drag an event to another date

In the Month view at 600px and wider, an event moves past 6px of travel
with a mouse or after a 250ms hold with a finger, the sortable's values.
A bar is held by the date under the pointer, a ghost follows it, and
resting on Previous or Next for 700ms changes the month while the drag
carries on. A release outside the grid cancels; one on a refused date
leaves the event lifted there for a tap or the keyboard.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 4: Vue and React: `movable`, `canMove`, `move`

**Files:**
- Modify: `adapters/vue/components/FdyCalendar.vue` (whole file below), `adapters/react/components/FdyCalendar.tsx` (whole file below), `browser/harness.mjs` (`buildEntries`, after `join(HERE, 'entries', 'react-calendar.tsx'),`), `browser/calendar-wrappers.mjs` (a new suite before the last two lines; two calls at the end)
- Create: `browser/entries/vue-calendar-move.js`, `browser/entries/react-calendar-move.tsx`, `browser/fixtures/vue-calendar-move.html`, `browser/fixtures/react-calendar-move.html`

**Interfaces:**
- Consumes (Tasks 1-2): types `FdyCalendarDates`, `FdyCalendarMove` and `applyCalendarMove` from the core (re-exported by `@cahyo-dimas/freeday/vue` and `/react` since Task 1); the enhancer's markup contract (`data-fdy-calendar-move` on the root, `data-start` / `data-end` on every event, the empty Move button after `__open` on unlocked panel and agenda events) and its events `fdy-calendar-move-check` (`{ key, from, to, date, refuse(reason) }`) and `fdy-calendar-move` (`{ key, days, from, to }`, cancelable). The existing `calendarSuite` helpers in `browser/calendar-wrappers.mjs`: `SHAPE`, `body(p, sel)`, `frames(p)`, `focusedDate(p)`, `json(p, expr)`, `fixture(name)`, `skip`.
- Produces (Task 6 documents these exact names):
  - Vue `FdyCalendar`: props `movable?: boolean`, `canMove?: (event: T, to: FdyCalendarDates) => string | null`; emit `move: [move: FdyCalendarMove]`.
  - React `FdyCalendarProps<T>`: `movable?: boolean`, `canMove?: (event: T, to: FdyCalendarDates) => string | null`, `onMove?: (move: FdyCalendarMove) => void`.
  - Both: the wrapper never cancels `fdy-calendar-move`; `canMove` answers `fdy-calendar-move-check` (null allows, a string refuses with that reason); a `canMove` that throws refuses with no reason and is reported once per calendar through `reportError`.
  - `calendarMoveSuite(stack: string, file: string): void` in `browser/calendar-wrappers.mjs`; fixture contract `#vm`, `#rawm`, `window.mcal = { moves, checked, prevented, apply, throws, events, rename }`, `window.renderRawMove(month, view)`, `window.reports`.

- [ ] **Step 1: The Vue fixture**

Create `browser/entries/vue-calendar-move.js`:

```js
// A Vue app on a movable FdyCalendar for browser/calendar-wrappers.mjs (calendarMoveSuite). #vm is movable, with a
// canMove that refuses the 10th ("Stocktake day") and a move handler that applies the move with applyCalendarMove;
// #rawm is FreedayCalendar.render on the same events with data-fdy-calendar-move, the markup #vm must match.
// window.mcal is the probe the suite drives.
import { createApp, h, ref } from 'vue';
import { FdyCalendar, applyCalendarMove } from '../../adapters/vue/index.js';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

const events = ref(EVENTS);
const view = ref('month');

window.mcal = {
  moves: [], checked: [], prevented: [], apply: true, throws: false,
  get events() { return events.value; },
  rename: (id, title) => { events.value = events.value.map((e) => (e.id === id ? { ...e, title } : e)); },
};
window.renderRawMove = (m, v) => window.FreedayCalendar.render(document.getElementById('rawm'), asRaw(events.value),
  { month: m, view: v, today: '2026-12-05' });

const canMove = (event, to) => {
  window.mcal.checked.push(event.id + '>' + to.start);
  if (window.mcal.throws) throw new Error('canMove broke');
  return to.start.slice(0, 10) === '2026-12-10' ? 'Stocktake day' : null;
};
const onMove = (move) => {
  window.mcal.moves.push(move);
  if (!window.mcal.apply) return;
  events.value = applyCalendarMove(events.value, move, {
    eventKey: (e) => e.id,
    withDates: (e, start, end) => ({ ...e, from: start, to: end === null ? undefined : end }),
  });
};

createApp({
  setup() {
    return () => h(FdyCalendar, {
      id: 'vm', events: events.value, ...ACCESSORS, today: '2026-12-05', month: '2026-12', movable: true, canMove,
      view: view.value, 'onUpdate:view': (v) => { view.value = v; }, onMove,
    }, { event: ({ event }) => event.title });
  },
}).mount('#app');
/* On the document, after the wrapper's own listener on the root: did anything cancel the move? */
document.addEventListener('fdy-calendar-move', (e) => window.mcal.prevented.push(e.defaultPrevented));
window.renderRawMove('2026-12', 'month');
```

Create `browser/fixtures/vue-calendar-move.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<title>fixture: a Vue app on a movable FdyCalendar</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; display: grid; gap: 32px; }</style>
<div id="app"></div>
<div id="rawm" data-fdy-calendar-move></div>
<script>window.reports = []; window.reportError = function (e) { window.reports.push(e.name + ': ' + e.message); };</script>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-calendar-move.js"></script>
</html>
```

- [ ] **Step 2: The React fixture**

Create `browser/entries/react-calendar-move.tsx`:

```tsx
// A React app on a movable FdyCalendar: mirrors vue-calendar-move.js (same events, probe and fixture contract), so
// browser/calendar-wrappers.mjs runs one move suite on both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyCalendar, applyCalendarMove } from '../../adapters/react/index.js';
import type { FdyCalendarDates, FdyCalendarMove, FdyCalendarView } from '../../adapters/react/index';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

interface CalEvent { id: string; title: string; from: string; to?: string; level?: 'success' | 'warning' | 'danger' | 'info'; locked?: boolean }
interface MoveProbe {
  moves: FdyCalendarMove[]; checked: string[]; prevented: boolean[]; apply: boolean; throws: boolean;
  readonly events: CalEvent[]; rename: (id: string, title: string) => void;
}
declare global {
  interface Window {
    mcal: MoveProbe; reports: string[];
    renderRawMove: (month: string, view: FdyCalendarView) => void;
    FreedayCalendar: { render: (el: HTMLElement, events: unknown[], opts: object) => void };
  }
}

let current: CalEvent[] = EVENTS;
window.mcal = {
  moves: [], checked: [], prevented: [], apply: true, throws: false,
  get events() { return current; },
  rename: () => undefined,
};
window.renderRawMove = (m, v) => window.FreedayCalendar.render(document.getElementById('rawm') as HTMLElement, asRaw(current),
  { month: m, view: v, today: '2026-12-05' });

const canMove = (event: CalEvent, to: FdyCalendarDates): string | null => {
  window.mcal.checked.push(event.id + '>' + to.start);
  if (window.mcal.throws) throw new Error('canMove broke');
  return to.start.slice(0, 10) === '2026-12-10' ? 'Stocktake day' : null;
};

function App(): JSX.Element {
  const [events, setEvents] = useState<CalEvent[]>(EVENTS);
  const [view, setView] = useState<FdyCalendarView>('month');
  current = events;
  window.mcal.rename = (id, title) => setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, title } : e)));
  const onMove = (move: FdyCalendarMove): void => {
    window.mcal.moves.push(move);
    if (!window.mcal.apply) return;
    setEvents((prev) => applyCalendarMove(prev, move, {
      eventKey: (e) => e.id,
      withDates: (e, start, end) => ({ ...e, from: start, to: end === null ? undefined : end }),
    }));
  };
  return (
    <FdyCalendar<CalEvent> id="vm" events={events} {...ACCESSORS} today="2026-12-05" month="2026-12" movable canMove={canMove}
      view={view} onViewChange={setView} onMove={onMove} renderEvent={(e) => e.title} />
  );
}

createRoot(document.getElementById('app') as HTMLElement, {
  onUncaughtError: (err: unknown) => { const e = err as Error; window.reports.push(e.name + ': ' + e.message); },
}).render(<App />);
document.addEventListener('fdy-calendar-move', (e) => window.mcal.prevented.push(e.defaultPrevented));
window.renderRawMove('2026-12', 'month');
```

Create `browser/fixtures/react-calendar-move.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<title>fixture: a React app on a movable FdyCalendar</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; display: grid; gap: 32px; }</style>
<div id="app"></div>
<div id="rawm" data-fdy-calendar-move></div>
<script>window.reports = []; window.reportError = function (e) { window.reports.push(e.name + ': ' + e.message); };</script>
<script src="../../dist/freeday.js"></script>
<script src="../.build/react-calendar-move.js"></script>
</html>
```

In `browser/harness.mjs`, `buildEntries`, BEFORE:

```js
      join(HERE, 'entries', 'react-calendar.tsx'),
```

AFTER:

```js
      join(HERE, 'entries', 'react-calendar.tsx'),
      join(HERE, 'entries', 'vue-calendar-move.js'),
      join(HERE, 'entries', 'react-calendar-move.tsx'),
```

- [ ] **Step 3: Write the failing suite**

In `browser/calendar-wrappers.mjs`, BEFORE (the last two lines):

```js
calendarSuite('Vue', 'vue-calendar.html');
calendarSuite('React', 'react-calendar.html');
```

AFTER:

```js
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
```

- [ ] **Step 4: Run it and see it fail**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/calendar-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
```

Expected: `dist/` unchanged. `# tests 22`: the 16 existing tests `ok`; the six new `not ok` (the parity assertion fails: `#vm` has no `data-start` and no Move buttons). `# fail 6`.

- [ ] **Step 5: The Vue wrapper**

Replace the whole of `adapters/vue/components/FdyCalendar.vue` with:

```vue
<script setup lang="ts" generic="T">
import { computed, ref } from 'vue';
import { useFreeday } from '../useFreeday.js';
import { DAY_MS, agendaDays, isoOf, layoutMonth } from '../../core/calendar-layout.js';
import type { FdyAgendaDay, FdyCalendarDates, FdyCalendarEntry, FdyCalendarLevel, FdyCalendarMonth, FdyCalendarMove, FdyCalendarWeekStart } from '../../core/calendar-layout';

// A Vue wrapper over the kit's event calendar (freeday-calendar.js), as FdyKanban is over the board. It renders the
// markup of spec 2026-12-05-event-calendar-design.md §5 from the shared layout core, leaves every kit-owned element
// empty, and lets the enhancer fill the strings and run the keyboard grid, the day panel and focus. Every navigation
// is cancelled and reported, so the month and the view change only when the app passes them back. With `movable`,
// the enhancer runs rescheduling (§8): `canMove` answers its synchronous check and `move` reports a drop, which the
// wrapper never cancels; the app applies it (applyCalendarMove) and passes the new events back. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** The two views the calendar draws. */
export type FdyCalendarView = 'month' | 'agenda';

/** A day click: a date, "+N more", Enter or Space on a date, or a tap on a phone cell. preventDefault() keeps the
 *  kit's day panel shut, so the app can open its own form instead. */
export interface FdyCalendarDayRequest { date: string; preventDefault: () => void }

/** What one event renders with, wherever it appears. `start` and `end` become data-start / data-end when movable. */
interface CalendarItem<E> { event: E; cls: string; allDay: boolean; locked: boolean; time: string | null; start: string; end: string | null }
interface CalendarModel<E> { items: Map<string, CalendarItem<E>>; month: FdyCalendarMonth; agenda: FdyAgendaDay[]; today: string }
/** `fdy-calendar-move-check`'s detail: the kit asks on every target of a lift or drag. */
interface MoveCheckDetail { key: string; from: FdyCalendarDates; to: FdyCalendarDates; date: string; refuse: (reason: string) => void }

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
  movable?: boolean;
  canMove?: (event: T, to: FdyCalendarDates) => string | null;
}>();

/* Bound with v-model:view, the parent owns the view and may keep the old one; unbound, the wrapper keeps it. */
const view = defineModel<FdyCalendarView>('view', { default: 'month' });

const emit = defineEmits<{
  'update:month': [month: string];
  open: [key: string];
  day: [request: FdyCalendarDayRequest];
  move: [move: FdyCalendarMove];
}>();

defineSlots<{ event?: (scope: { event: T }) => unknown }>();

const root = ref<HTMLElement | null>(null);
useFreeday(root);
let canMoveReported = false;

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
    const end = props.endOf ? (props.endOf(event) ?? null) : null;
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
      start,
      end,
    });
    return { key, start, end, allDay };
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
/** canMove answers the kit's synchronous check: null allows, a string refuses with that reason. A rule that throws,
 *  or a key the layout no longer has, fails closed (refused with no reason shown), and a throw is reported once per
 *  calendar: dispatchEvent would swallow it and let the move through. */
function onMoveCheck(e: Event): void {
  if (!props.canMove) return;
  const detail = (e as CustomEvent<MoveCheckDetail>).detail;
  const found = model.value.items.get(detail.key);
  if (found === undefined) { detail.refuse(''); return; }
  let reason: string | null;
  try { reason = props.canMove(found.event, detail.to); }
  catch (err) { reportOnce(err); detail.refuse(''); return; }
  if (reason !== null) detail.refuse(reason);
}
function reportOnce(err: unknown): void {
  if (canMoveReported) return;
  canMoveReported = true;
  if (typeof window.reportError === 'function') window.reportError(err);
  else setTimeout(() => { throw err; }, 0);
}
/** Forwarded, never cancelled: the kit changes no data, the app applies the move and passes the new events back. */
function onMove(e: Event): void {
  emit('move', (e as CustomEvent<FdyCalendarMove>).detail);
}
</script>

<template>
  <div ref="root" class="fdy-calendar" data-fdy-calendar :data-month="month" :data-view="view" :data-today="model.today"
       :data-fdy-calendar-move="movable ? '' : undefined"
       @fdy-calendar-navigate="onNavigate" @fdy-calendar-open="onOpen" @fdy-calendar-day="onDay"
       @fdy-calendar-move-check="onMoveCheck" @fdy-calendar-move="onMove">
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
                  :data-continues-before="row.continuesBefore ? '' : undefined" :data-continues-after="row.continuesAfter ? '' : undefined"
                  :data-start="movable ? item(row.key).start : undefined" :data-end="movable && item(row.key).end !== null ? item(row.key).end : undefined">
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
                  :data-all-day="item(k).allDay ? '' : undefined" :data-locked="item(k).locked ? '' : undefined"
                  :data-start="movable ? item(k).start : undefined" :data-end="movable && item(k).end !== null ? item(k).end : undefined">
                <button class="fdy-calendar__open" type="button">
                  <time v-if="item(k).time !== null" class="fdy-calendar__time" :datetime="item(k).time"></time>
                  <span class="fdy-calendar__label"><slot name="event" :event="item(k).event">{{ k }}</slot></span>
                </button>
                <button v-if="movable && !item(k).locked" class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>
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
              :data-part="it.parts > 1 ? it.part : undefined" :data-parts="it.parts > 1 ? it.parts : undefined"
              :data-start="movable ? item(it.key).start : undefined" :data-end="movable && item(it.key).end !== null ? item(it.key).end : undefined">
            <button class="fdy-calendar__open" type="button">
              <time v-if="item(it.key).time !== null" class="fdy-calendar__time" :datetime="item(it.key).time"></time>
              <span class="fdy-calendar__label"><slot name="event" :event="item(it.key).event">{{ it.key }}</slot></span>
              <span v-if="it.parts > 1" class="fdy-calendar__part"></span>
            </button>
            <button v-if="movable && !item(it.key).locked" class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
```

Notes for the implementer: the only changes against the 3.37.0 file are the `FdyCalendarDates` / `FdyCalendarMove` imports, the header comment's rescheduling sentence, `start` / `end` on `CalendarItem` (and `end` computed once), `MoveCheckDetail`, the two props, the `move` emit, `canMoveReported`, `onMoveCheck` / `reportOnce` / `onMove`, and in the template the root's `data-fdy-calendar-move` and two listeners, `data-start` / `data-end` on the three `<li>`s, and the Move button in the panel and the agenda. Diff against `git show HEAD:adapters/vue/components/FdyCalendar.vue` and confirm nothing else moved. If the `test/docs.test.mjs` `vueProps` regex cannot parse a prop line, change the layout (one prop per line, two-space indent), never the test.

- [ ] **Step 6: The React wrapper**

Replace the whole of `adapters/react/components/FdyCalendar.tsx` with:

```tsx
import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';
import { DAY_MS, agendaDays, isoOf, layoutMonth } from '../../core/calendar-layout.js';
import type { FdyAgendaDay, FdyCalendarDates, FdyCalendarEntry, FdyCalendarLevel, FdyCalendarMonth, FdyCalendarMove, FdyCalendarWeekStart } from '../../core/calendar-layout';

// A React wrapper over the kit's event calendar (freeday-calendar.js), as FdyKanban is over the board. It renders the
// markup of spec 2026-12-05-event-calendar-design.md §5 from the shared layout core, leaves every kit-owned element
// empty, and lets the enhancer fill the strings and run the keyboard grid, the day panel and focus. Every navigation
// is cancelled and reported, so the month and the view change only when the app passes them back. With `movable`,
// the enhancer runs rescheduling (§8): `canMove` answers its synchronous check and `onMove` reports a drop, which the
// wrapper never cancels; the app applies it (applyCalendarMove) and passes the new events back. Needs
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
  movable?: boolean;
  /** Answers each target of a lift or drag: null allows, a string refuses with that reason. */
  canMove?: (event: T, to: FdyCalendarDates) => string | null;
  /** An allowed drop. The wrapper never cancels it: apply it (applyCalendarMove) and pass the new events back. */
  onMove?: (move: FdyCalendarMove) => void;
  renderEvent?: (event: T) => ReactNode;
  onOpen?: (key: string) => void;
  /** Called on a day click; preventDefault() works only when called synchronously inside this handler. */
  onDay?: (request: FdyCalendarDayRequest) => void;
  id?: string;
  /** Text overrides for the calendar (e.g. `data-fdy-text-today`); they land on the root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

/** What one event renders with, wherever it appears. `start` and `end` become data-start / data-end when movable. */
interface CalendarItem<E> { event: E; cls: string; allDay: boolean; locked: boolean; time: string | null; start: string; end: string | null }
interface CalendarModel<E> { items: Map<string, CalendarItem<E>>; month: FdyCalendarMonth; agenda: FdyAgendaDay[]; today: string }
/** Where one event is drawn: a row in a day cell, a line in a day panel, or a line in the agenda (`inList`: the
 *  panel and the agenda, where a movable event carries its Move button). */
interface EventPlace {
  key: string;
  tabIndex: number | undefined;
  span: number | undefined;
  before: boolean;
  after: boolean;
  part: number | undefined;
  parts: number | undefined;
  inList: boolean;
}
/** `fdy-calendar-move-check`'s detail: the kit asks on every target of a lift or drag. */
interface MoveCheckDetail { key: string; from: FdyCalendarDates; to: FdyCalendarDates; date: string; refuse: (reason: string) => void }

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
  const canMoveReported = useRef<boolean>(false);

  const model = useMemo<CalendarModel<T>>(() => {
    const items = new Map<string, CalendarItem<T>>();
    const entries: FdyCalendarEntry[] = props.events.map((event: T): FdyCalendarEntry => {
      const key = props.eventKey(event);
      const start = props.startOf(event);
      const end = props.endOf ? (props.endOf(event) ?? null) : null;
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
        start,
        end,
      });
      return { key, start, end, allDay };
    });
    const today = props.today ?? localToday();
    /* The month layout runs in both views, so a bad event, month, weekStart, maxPerDay or today throws here, as
       FreedayCalendar.render does: nothing is dropped silently (spec §3). */
    const month = layoutMonth(entries, { month: props.month, weekStart: props.weekStart ?? 'monday', maxPerDay: props.maxPerDay ?? 3, today });
    const agenda = view === 'agenda' ? agendaDays(entries, { from: props.month + '-01', to: lastOfMonth(props.month) }) : [];
    return { items, month, agenda, today };
  }, [props.events, props.eventKey, props.startOf, props.endOf, props.allDayOf, props.levelOf, props.lockedOf,
    props.month, props.weekStart, props.maxPerDay, props.today, view]);
  const modelNow = useRef<CalendarModel<T>>(model);
  modelNow.current = model;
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
    const reportOnce = (err: unknown): void => {
      if (canMoveReported.current) return;
      canMoveReported.current = true;
      if (typeof window.reportError === 'function') window.reportError(err);
      else setTimeout(() => { throw err; }, 0);
    };
    /* canMove answers the kit's synchronous check: null allows, a string refuses with that reason. A rule that
       throws, or a key the layout no longer has, fails closed (refused with no reason shown), and a throw is
       reported once per calendar: dispatchEvent would swallow it and let the move through. */
    const onMoveCheck = (e: Event): void => {
      const canMove = latest.current.canMove;
      if (!canMove) return;
      const detail = (e as CustomEvent<MoveCheckDetail>).detail;
      const found = modelNow.current.items.get(detail.key);
      if (found === undefined) { detail.refuse(''); return; }
      let reason: string | null;
      try { reason = canMove(found.event, detail.to); }
      catch (err) { reportOnce(err); detail.refuse(''); return; }
      if (reason !== null) detail.refuse(reason);
    };
    /* Forwarded, never cancelled: the kit changes no data, the app applies the move and passes the new events back. */
    const onMove = (e: Event): void => { latest.current.onMove?.((e as CustomEvent<FdyCalendarMove>).detail); };
    el.addEventListener('fdy-calendar-navigate', onNavigate);
    el.addEventListener('fdy-calendar-open', onOpen);
    el.addEventListener('fdy-calendar-day', onDay);
    el.addEventListener('fdy-calendar-move-check', onMoveCheck);
    el.addEventListener('fdy-calendar-move', onMove);
    return () => {
      el.removeEventListener('fdy-calendar-navigate', onNavigate);
      el.removeEventListener('fdy-calendar-open', onOpen);
      el.removeEventListener('fdy-calendar-day', onDay);
      el.removeEventListener('fdy-calendar-move-check', onMoveCheck);
      el.removeEventListener('fdy-calendar-move', onMove);
    };
  }, []);

  /** The render data of one event. The layout only names keys it was given, so a miss is a bug, reported as one. */
  const item = (key: string): CalendarItem<T> => {
    const found = model.items.get(key);
    if (found === undefined) throw new TypeError(`FdyCalendar: the layout named the key "${key}", which no event has.`);
    return found;
  };
  const movable = props.movable === true;
  const content = (key: string): ReactNode => (props.renderEvent ? props.renderEvent(item(key).event) : key);
  const eventItem = (place: EventPlace): JSX.Element => {
    const it = item(place.key);
    return (
      <li key={place.key} className={it.cls} data-key={place.key} data-all-day={flag(it.allDay)} data-locked={flag(it.locked)}
          data-span={place.span} data-continues-before={flag(place.before)} data-continues-after={flag(place.after)}
          data-part={place.part} data-parts={place.parts}
          data-start={movable ? it.start : undefined} data-end={movable && it.end !== null ? it.end : undefined}>
        <button className="fdy-calendar__open" type="button" tabIndex={place.tabIndex}>
          {it.time !== null ? <time className="fdy-calendar__time" dateTime={it.time} /> : null}
          <span className="fdy-calendar__label">{content(place.key)}</span>
          {place.parts !== undefined ? <span className="fdy-calendar__part" /> : null}
        </button>
        {movable && place.inList && !it.locked ? <button className="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button" /> : null}
      </li>
    );
  };
  const weekdays = (props.weekStart ?? 'monday') === 'monday' ? MONDAY_FIRST : SUNDAY_FIRST;

  return (
    <div ref={root} {...texts} id={props.id} className="fdy-calendar" data-fdy-calendar="" data-month={props.month}
         data-view={view} data-today={model.today} data-fdy-calendar-move={movable ? '' : undefined}>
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
      {/* The keys keep React from reusing the month's element for the agenda, which would keep the aria-labelledby the kit wrote on it. */}
      {view === 'month' ? (
        <div key="month" className="fdy-calendar__month" role="grid">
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
                        after: row.continuesAfter, part: undefined, parts: undefined, inList: false })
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
                        {day.all.map((k) => eventItem({ key: k, tabIndex: undefined, span: undefined, before: false, after: false, part: undefined, parts: undefined, inList: true }))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div key="agenda" className="fdy-calendar__agenda">
          {model.agenda.length === 0 ? <div className="fdy-state fdy-calendar__empty"><p className="fdy-state__title" /></div> : null}
          {model.agenda.map((d) => (
            <section key={d.date} className="fdy-calendar__agenda-day" data-date={d.date}>
              <h3 className="fdy-calendar__agenda-date" />
              <ul className="fdy-calendar__list">
                {d.items.map((it) => eventItem({ key: it.key, tabIndex: undefined, span: undefined, before: false, after: false,
                  part: it.parts > 1 ? it.part : undefined, parts: it.parts > 1 ? it.parts : undefined, inList: true }))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
```

Diff against `git show HEAD:adapters/react/components/FdyCalendar.tsx`: the only changes are the imports, the header's rescheduling sentence, the three props with their comments, `start` / `end` on `CalendarItem` (and `end` computed once), `inList` on `EventPlace` and at its three call sites, `MoveCheckDetail`, `canMoveReported`, `modelNow`, `reportOnce` / `onMoveCheck` / `onMove` with their listeners, `movable`, `data-start` / `data-end` and the Move button in `eventItem`, and `data-fdy-calendar-move` on the root.

- [ ] **Step 7: Run the gates under both binaries**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
npm run typecheck:react
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
for B in "$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  CHROME_BIN="$B" node --test browser/calendar-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
done
```

Expected: `typecheck:react` exits 0. `node --test`: `# pass` **N_node + 2**, `# fail 1`, the one `not ok` being `COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)` (its message lists `movable` and `canMove` as Vue props and `movable`, `canMove`, `onMove` as React props absent from the table: expected until Task 6). Each binary: `# tests 22`, `# pass 22`, `# fail 0`, `# skipped 0`.

If a parity assertion fails, the message shows both bodies: fix the wrapper to match `render()` (`eventItem` in `src/freeday-calendar.js`), never the enhancer.

- [ ] **Step 8: Mutation checks (each: change, run `node --test browser/calendar-wrappers.mjs` with headless-shell, see the named test fail, restore, see it pass)**

Vue:
1. In the cell row `<li>`, delete `:data-start="movable ? item(row.key).start : undefined"` → `Vue: a movable calendar is the raw renderer's markup…` fails on `the wrapper renders what render() renders, movable`.
2. In `onMoveCheck`, delete `if (reason !== null) detail.refuse(reason);` → `Vue: canMove refuses a target…` fails waiting for `is-drop-refused`.
3. In `onMove`, add `e.preventDefault();` as its first line → `Vue: canMove refuses a target…` fails on `the wrapper never cancels the move`.
4. In `onMoveCheck`, change the catch to `catch (err) { reportOnce(err); return; }` → `Vue: a canMove that throws…` fails on `is-drop-refused`.
5. In the panel's Move button, change `v-if="movable && !item(k).locked"` to `v-if="movable"` → `Vue: a movable calendar is the raw renderer's markup…` fails.

React:
6. In `eventItem`, delete `data-start={movable ? it.start : undefined}` → `React: a movable calendar is the raw renderer's markup…` fails.
7. In `onMoveCheck`, delete `if (reason !== null) detail.refuse(reason);` → `React: canMove refuses a target…` fails.
8. In `reportOnce`, delete `canMoveReported.current = true;` → `React: a canMove that throws…` fails on `reported once per calendar`.

Restore all; 22 pass again.

- [ ] **Step 9: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add adapters/vue/components/FdyCalendar.vue adapters/react/components/FdyCalendar.tsx \
  browser/entries/vue-calendar-move.js browser/entries/react-calendar-move.tsx \
  browser/fixtures/vue-calendar-move.html browser/fixtures/react-calendar-move.html browser/harness.mjs browser/calendar-wrappers.mjs
git status --short
git commit -m "$(cat <<'EOF'
feat(vue,react): movable FdyCalendar with canMove and move

movable renders data-start, data-end and the Move button exactly as the
raw renderer does. canMove answers the kit's per-target check and fails
closed when it throws, reported once. move is forwarded and never
cancelled: the app applies it with applyCalendarMove.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 5: Blazor: `Movable`, `CanMove`, `OnMove`, the bridge, bUnit and the Server round trip

**Files:**
- Modify: `adapters/blazor/FdyCalendarTypes.cs` (the `FdyCalendarNavigate` comment; append two records), `adapters/blazor/FdyCalendar.razor` (whole file below), `adapters/blazor/FdyCalendar.razor.cs` (the `LockedOf` comment; three parameters after `OnDay`; the two private records; one line in `Recompute`; the start of `OnHydratedAsync`; two methods after `HandleDay`), `adapters/blazor/freeday-blazor.js` (`calendarOn`), `browser/calendar-blazor.mjs` (append two tests), `test/blazor-server/Components/Pages/Harness.razor` (a second calendar after `#server-today`; `@code` after `OpenCalendarEvent`), `browser/blazor-server.mjs` (append one test)
- Create: `test/blazor/FdyCalendarMoveTests.cs`, `browser/fixtures/blazor-calendar-move.html`

**Interfaces:**
- Consumes (Task 1): `FdyCalendarDates(string Start, string? End)`, `FdyCalendarMove(string Key, int Days, FdyCalendarDates From, FdyCalendarDates To)`, `FdyCalendarLayout.ApplyMove<T>(events, move, eventKey, withDates)`. (Tasks 2-3): the markup contract and the events `fdy-calendar-lift` (`detail.wait(promise)`, the promise resolving to an object of refused dates), `fdy-calendar-move`. The existing component internals: `_items` (key to `CalendarItem`), `FreedayComponentBase` (`JS`, `Root`, `Self`, `OnHydratedAsync`), `HandleDay`.
- Produces (Task 6 documents these exact names):
  - `adapters/blazor/FdyCalendarTypes.cs`: `public sealed record FdyCalendarTarget(string Date, FdyCalendarDates To)`, `public sealed record FdyCalendarLift(string Key, FdyCalendarDates From, IReadOnlyList<FdyCalendarTarget> Targets)`.
  - `FdyCalendar<TEvent>` parameters `Movable` (`bool`), `CanMove` (`Func<TEvent, FdyCalendarDates, string?>?`), `OnMove` (`EventCallback<FdyCalendarMove>`); `[JSInvokable] public IReadOnlyDictionary<string, string> HandleLift(FdyCalendarLift lift)` (throws `ArgumentException` for a key no event has); `[JSInvokable] public Task HandleMove(FdyCalendarMove move)`.
  - `FreedayBlazor.calendarOn(root, dotNetRef, { navigate, open, day?, lift?, move? })`: `lift` passes `invokeMethodAsync(lift, detail)` to `e.detail.wait`; `move` forwards `fdy-calendar-move` without cancelling it; both are released by the same `off(token)`.
  - Server harness elements `#mcal` (the movable calendar) and `#mcal-moved` (`<key>:<to.Start>` of the last move `OnMove` applied).

- [ ] **Step 1: Write the failing bUnit tests**

Create `test/blazor/FdyCalendarMoveTests.cs`:

```cs
using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using System.Text.Json;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyCalendar rescheduling (3.39.0): the Movable markup, CanMove answering a lift once for every target,
/// and OnMove. The gestures themselves are the enhancer's (browser/calendar-move.mjs) and the round trip is the
/// Server harness's (browser/blazor-server.mjs).</summary>
public class FdyCalendarMoveTests : BunitContext
{
    private sealed record Ev(string Id, string Title, string From, string? To, bool Locked);

    private static readonly IReadOnlyList<Ev> December = new List<Ev>
    {
        new("cuti", "Ani on leave", "2026-12-03", "2026-12-05", false),
        new("audit", "Stock audit", "2026-12-03T13:30", "2026-12-03T15:00", false),
        new("demo", "Vendor demo", "2026-12-03T16:00", null, false),
        new("libur", "Christmas", "2026-12-25", null, true),
    };

    private static readonly FdyCalendarDates AuditDates = new("2026-12-03T13:30", "2026-12-03T15:00");

    public FdyCalendarMoveTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.calendarOn", _ => true).SetResult(9);
    }

    private IRenderedComponent<FdyCalendar<Ev>> Calendar(Action<ComponentParameterCollectionBuilder<FdyCalendar<Ev>>> more)
        => Render<FdyCalendar<Ev>>(p =>
        {
            p.Add(c => c.Events, December).Add(c => c.EventKey, e => e.Id).Add(c => c.StartOf, e => e.From)
             .Add(c => c.EndOf, e => e.To).Add(c => c.LockedOf, e => e.Locked)
             .Add(c => c.Month, "2026-12").Add(c => c.Today, "2026-12-05");
            more(p);
        });

    /// <summary>The methods object the n-th calendarOn call handed the bridge, as JSON.</summary>
    private string Methods(int call) => JsonSerializer.Serialize(JSInterop.Invocations["FreedayBlazor.calendarOn"][call].Arguments[2]);

    [Fact]
    public void Movable_marks_every_event_with_its_dates_and_puts_a_Move_button_on_unlocked_panel_events()
    {
        var cut = Calendar(p => p.Add(c => c.Movable, true));
        Assert.Equal("", cut.Find(".fdy-calendar").GetAttribute("data-fdy-calendar-move"));
        var cuti = cut.FindAll(".fdy-calendar__event[data-key='cuti']");
        Assert.NotEmpty(cuti);
        Assert.All(cuti, li =>
        {
            Assert.Equal("2026-12-03", li.GetAttribute("data-start"));
            Assert.Equal("2026-12-05", li.GetAttribute("data-end"));
        });
        Assert.All(cut.FindAll(".fdy-calendar__event[data-key='demo']"), li =>
        {
            Assert.Equal("2026-12-03T16:00", li.GetAttribute("data-start"));
            Assert.False(li.HasAttribute("data-end"));
        });
        Assert.Empty(cut.FindAll(".fdy-calendar__rows .fdy-calendar__move"));
        var panelCuti = cut.Find(".fdy-calendar__day[data-date='2026-12-03'] .fdy-calendar__panel [data-key='cuti']");
        Assert.Equal(new[] { "fdy-calendar__open", "fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" },
            panelCuti.Children.Select(c => c.GetAttribute("class")));
        var move = panelCuti.Children[1];
        Assert.Equal("button", move.GetAttribute("type"));
        Assert.Equal("", move.TextContent);
        Assert.Null(move.GetAttribute("aria-label"));
        Assert.Equal(3, cut.FindAll(".fdy-calendar__day[data-date='2026-12-03'] .fdy-calendar__panel .fdy-calendar__move").Count);
        Assert.Empty(cut.FindAll(".fdy-calendar__day[data-date='2026-12-25'] .fdy-calendar__move"));
    }

    [Fact]
    public void Movable_agenda_events_carry_the_Move_button_after_open()
    {
        var cut = Calendar(p => p.Add(c => c.Movable, true).Add(c => c.View, FdyCalendarView.Agenda));
        var cuti = cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-04'] [data-key='cuti']");
        Assert.Equal(new[] { "fdy-calendar__open", "fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" },
            cuti.Children.Select(c => c.GetAttribute("class")));
        Assert.NotNull(cuti.QuerySelector(".fdy-calendar__open > .fdy-calendar__part"));
        Assert.Equal("2026-12-03", cuti.GetAttribute("data-start"));
        Assert.Null(cut.Find(".fdy-calendar__agenda-day[data-date='2026-12-25'] [data-key='libur']").QuerySelector(".fdy-calendar__move"));
    }

    [Fact]
    public void Without_Movable_the_markup_and_the_bridge_methods_are_the_3_37_ones()
    {
        var cut = Calendar(p => { });
        Assert.False(cut.Find(".fdy-calendar").HasAttribute("data-fdy-calendar-move"));
        Assert.Empty(cut.FindAll("[data-start], [data-end], .fdy-calendar__move"));
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null}", Methods(0));
    }

    [Fact]
    public void Movable_wires_move_and_wires_lift_only_with_CanMove()
    {
        Calendar(p => p.Add(c => c.Movable, true).Add(c => c.CanMove, (Ev e, FdyCalendarDates to) => (string?)null));
        Calendar(p => p.Add(c => c.Movable, true));
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null,\"lift\":\"HandleLift\",\"move\":\"HandleMove\"}", Methods(0));
        Assert.Equal("{\"navigate\":\"HandleNavigate\",\"open\":\"HandleOpen\",\"day\":null,\"lift\":null,\"move\":\"HandleMove\"}", Methods(1));
    }

    [Fact]
    public void CanMove_answers_a_lift_once_for_every_target_with_the_refused_dates()
    {
        List<string> asked = new();
        var cut = Calendar(p => p.Add(c => c.Movable, true).Add(c => c.CanMove, (Ev e, FdyCalendarDates to) =>
        {
            asked.Add(e.Id + ">" + to.Start);
            return to.Start.StartsWith("2026-12-10", StringComparison.Ordinal) ? "Stocktake day" : null;
        }));
        FdyCalendarLift lift = new("audit", AuditDates, new[]
        {
            new FdyCalendarTarget("2026-12-09", new FdyCalendarDates("2026-12-09T13:30", "2026-12-09T15:00")),
            new FdyCalendarTarget("2026-12-10", new FdyCalendarDates("2026-12-10T13:30", "2026-12-10T15:00")),
        });
        IReadOnlyDictionary<string, string> refused = cut.Instance.HandleLift(lift);
        KeyValuePair<string, string> only = Assert.Single(refused);
        Assert.Equal("2026-12-10", only.Key);
        Assert.Equal("Stocktake day", only.Value);
        Assert.Equal(new[] { "audit>2026-12-09T13:30", "audit>2026-12-10T13:30" }, asked);
    }

    [Fact]
    public void A_lift_for_a_key_no_event_has_throws()
    {
        var cut = Calendar(p => p.Add(c => c.Movable, true).Add(c => c.CanMove, (Ev e, FdyCalendarDates to) => (string?)null));
        var ex = Assert.Throws<ArgumentException>(() => cut.Instance.HandleLift(new FdyCalendarLift("gone", AuditDates, Array.Empty<FdyCalendarTarget>())));
        Assert.Contains("\"gone\"", ex.Message);
    }

    [Fact]
    public async Task OnMove_receives_the_move_from_JS()
    {
        FdyCalendarMove? got = null;
        var cut = Calendar(p => p.Add(c => c.Movable, true)
            .Add(c => c.OnMove, EventCallback.Factory.Create<FdyCalendarMove>(this, m => got = m)));
        FdyCalendarMove move = new("audit", 8, AuditDates, new FdyCalendarDates("2026-12-11T13:30", "2026-12-11T15:00"));
        await cut.InvokeAsync(() => cut.Instance.HandleMove(move));
        Assert.Equal(move, got);
    }
}
```

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && npm run test:blazor 2>&1 | grep -E "error CS" | head -5`

Expected: build errors `CS0117: 'FdyCalendar<FdyCalendarMoveTests.Ev>' does not contain a definition for 'Movable'` (and for `CanMove`, `OnMove`, `HandleLift`) and `CS0246` for `FdyCalendarLift` / `FdyCalendarTarget`.

- [ ] **Step 2: The types**

In `adapters/blazor/FdyCalendarTypes.cs`, BEFORE:

```cs
/// <summary><c>fdy-calendar-navigate</c> as it crosses from JS, already cancelled by <c>FreedayBlazor.calendarOn</c>.
/// <see cref="View"/> is <c>month</c> or <c>agenda</c>; <see cref="Reason"/> is <c>prev</c>, <c>next</c>, <c>today</c>,
/// <c>view</c> or <c>keyboard</c>.</summary>
```

AFTER:

```cs
/// <summary><c>fdy-calendar-navigate</c> as it crosses from JS, already cancelled by <c>FreedayBlazor.calendarOn</c>.
/// <see cref="View"/> is <c>month</c> or <c>agenda</c>; <see cref="Reason"/> is <c>prev</c>, <c>next</c>, <c>today</c>,
/// <c>view</c>, <c>keyboard</c> or <c>drag</c> (a drag resting on Previous or Next).</summary>
```

Append at the end of the file:

```cs

/// <summary>One date a lifted event could be dropped on, with the dates it would get there.</summary>
public sealed record FdyCalendarTarget(string Date, FdyCalendarDates To);

/// <summary><c>fdy-calendar-lift</c> as it crosses from JS: the lifted event's key and dates, and every date the grid
/// shows. The component runs <c>CanMove</c> once for each target and answers with the refused ones.</summary>
public sealed record FdyCalendarLift(string Key, FdyCalendarDates From, IReadOnlyList<FdyCalendarTarget> Targets);
```

- [ ] **Step 3: The component**

Replace the whole of `adapters/blazor/FdyCalendar.razor` with:

```razor
@namespace Freeday.Blazor
@typeparam TEvent
@inherits FreedayComponentBase<FdyCalendar<TEvent>>

@* The kit's event calendar (freeday-calendar.js) fills every kit string and runs the keyboard grid, the day panel
   and focus. This renders the markup of spec 2026-12-05-event-calendar-design.md §5 from FdyCalendarLayout, with
   every kit-owned element empty. It is NOT render-once: the markup is Blazor's, keyed, and the enhancer only
   observes it. Navigation is cancelled in JS (FreedayBlazor.calendarOn) and raised as MonthChanged / ViewChanged.
   With Movable the kit runs rescheduling (§8): CanMove answers each lift from .NET, OnMove reports a drop. *@
@* @attributes comes FIRST so the attributes the component sets itself win; class is merged by hand. *@
<div @attributes="AdditionalAttributes" @ref="Root" class="@RootClass" data-fdy-calendar="" data-month="@Month"
     data-view="@ViewName" data-today="@TodayIso" data-fdy-calendar-move="@(Movable ? "" : null)">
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
            data-continues-after="@(place.ContinuesAfter ? "" : null)" data-part="@place.Part" data-parts="@place.Parts"
            data-start="@(Movable ? Item(place.Key).Start : null)" data-end="@(Movable ? Item(place.Key).End : null)">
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
        @if (Movable && place.InList && !Item(place.Key).Locked)
        {
            <button class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>
        }
    </li>;
}
```

In `adapters/blazor/FdyCalendar.razor.cs`, BEFORE:

```cs
    /// <summary>Marks the event <c>data-locked</c>; rescheduling (3.38.0) never moves such an event.</summary>
```

AFTER:

```cs
    /// <summary>Marks the event <c>data-locked</c>: with <see cref="Movable"/> it gets no Move button and never starts a drag.</summary>
```

BEFORE:

```cs
    [Parameter] public EventCallback<FdyCalendarDayRequest> OnDay { get; set; }
```

AFTER:

```cs
    [Parameter] public EventCallback<FdyCalendarDayRequest> OnDay { get; set; }

    /// <summary>Turns rescheduling on (<c>data-fdy-calendar-move</c>): events can be dragged to another date, and each
    /// one in the day panel and the agenda gets a Move button the keyboard reaches. Only the date changes; the move
    /// reaches <see cref="OnMove"/> and changes nothing until you apply it.</summary>
    [Parameter] public bool Movable { get; set; }

    /// <summary>The veto: null allows a date, a string refuses it with that reason, shown in a pill and announced. It
    /// runs in .NET once per lift, for every date the grid shows (<see cref="HandleLift"/>), because .NET cannot answer
    /// a drag synchronously; until the answer arrives the cells show that they are being checked. Wired when the
    /// component first renders, like <see cref="OnDay"/>.</summary>
    [Parameter] public Func<TEvent, FdyCalendarDates, string?>? CanMove { get; set; }

    /// <summary>An allowed drop. Apply it with <see cref="FdyCalendarLayout.ApplyMove{T}"/> and pass the new events back:
    /// the kit then puts focus on the moved event and announces it.</summary>
    [Parameter] public EventCallback<FdyCalendarMove> OnMove { get; set; }
```

BEFORE:

```cs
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
```

AFTER:

```cs
    private sealed record CalendarItem(TEvent Event, string Class, bool AllDay, bool Locked, string? Time, string Start, string? End);

    /// <summary>Where one event is drawn: a row in a day cell, a line in a day panel, or a line in the agenda.
    /// <see cref="InList"/>: the panel and the agenda, where a movable event carries its Move button.</summary>
    private sealed record EventPlace(string Key, string? TabIndex, int? Span, bool ContinuesBefore, bool ContinuesAfter, int? Part, int? Parts, bool InList)
    {
        public static EventPlace Cell(FdyCalendarRow row) =>
            new(row.Key!, "-1", row.Span > 1 ? row.Span : (int?)null, row.ContinuesBefore, row.ContinuesAfter, null, null, false);

        public static EventPlace Panel(string key) => new(key, null, null, false, false, null, null, true);

        public static EventPlace Agenda(FdyAgendaItem item) =>
            new(item.Key, null, null, false, false, item.Parts > 1 ? item.Part : (int?)null, item.Parts > 1 ? item.Parts : (int?)null, true);
    }
```

In `Recompute`, BEFORE:

```cs
            items[entry.Key] = new CalendarItem(Events[i], ClassOf(level), entry.AllDay, LockedOf?.Invoke(Events[i]) ?? false,
                entry.AllDay ? null : entry.Start[11..16]);
```

AFTER:

```cs
            items[entry.Key] = new CalendarItem(Events[i], ClassOf(level), entry.AllDay, LockedOf?.Invoke(Events[i]) ?? false,
                entry.AllDay ? null : entry.Start[11..16], entry.Start, entry.End);
```

In `OnHydratedAsync`, BEFORE:

```cs
        int token = await JS.InvokeAsync<int>("FreedayBlazor.calendarOn", Root, Self,
            new { navigate = nameof(HandleNavigate), open = nameof(HandleOpen), day = OnDay.HasDelegate ? nameof(HandleDay) : null });
```

AFTER:

```cs
        string? day = OnDay.HasDelegate ? nameof(HandleDay) : null;
        /* Movable adds move, and lift when CanMove is set (.NET answers the veto once per lift). A calendar that is not
           movable hands the bridge exactly the 3.37.0 methods. */
        object methods = Movable
            ? new { navigate = nameof(HandleNavigate), open = nameof(HandleOpen), day, lift = CanMove is null ? null : nameof(HandleLift), move = nameof(HandleMove) }
            : new { navigate = nameof(HandleNavigate), open = nameof(HandleOpen), day };
        int token = await JS.InvokeAsync<int>("FreedayBlazor.calendarOn", Root, Self, methods);
```

After the end of `HandleDay` (the last method of the class), add:

```cs

    /// <summary>Called from JS on <c>fdy-calendar-lift</c> (wired only when <see cref="CanMove"/> is set): runs CanMove for
    /// every target and returns the refused dates with their reasons. The bridge hands this answer to the kit's
    /// <c>wait</c>, so a refused date shows closed while the gesture is on.</summary>
    /// <exception cref="ArgumentException">No event has the lifted key (the events changed under the gesture); the kit
    /// then cancels the gesture and reports this error.</exception>
    [JSInvokable]
    public IReadOnlyDictionary<string, string> HandleLift(FdyCalendarLift lift)
    {
        Dictionary<string, string> refused = new(StringComparer.Ordinal);
        if (CanMove is null) return refused;
        if (!_items.TryGetValue(lift.Key, out CalendarItem? item))
        {
            throw new ArgumentException($"FdyCalendar: fdy-calendar-lift names the key \"{lift.Key}\", which no event has.", nameof(lift));
        }
        foreach (FdyCalendarTarget target in lift.Targets)
        {
            string? reason = CanMove(item.Event, target.To);
            if (reason is not null) refused[target.Date] = reason;
        }
        return refused;
    }

    /// <summary>Called from JS on an allowed drop; raises <see cref="OnMove"/>. The bridge never cancels the event.</summary>
    [JSInvokable]
    public Task HandleMove(FdyCalendarMove move) => OnMove.InvokeAsync(move);
```

- [ ] **Step 4: Run the bUnit tests**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
npm run test:blazor 2>&1 | tail -3
dotnet test test/blazor -v quiet --nologo --filter "FullyQualifiedName~FdyCalendarMoveTests|FullyQualifiedName~FdyCalendarTests" 2>&1 | tail -3
```

Expected: `Failed: 0`, `Passed:` **N_blazor + 30** (23 from Task 1, 7 here). The filtered run is green too: the 3.37.0 `FdyCalendarTests` pass unchanged, which proves a calendar without `Movable` renders and wires exactly as before. If the Razor compiler rejects the conditional `data-start="@(Movable ? … : null)"`, keep the semantics and change only the syntax; say so in your report.

- [ ] **Step 5: The bridge**

In `adapters/blazor/freeday-blazor.js`, replace the whole `calendarOn` function and the comment above it with:

```js
  // A calendar's events to .NET. fdy-calendar-navigate is CANCELLED in the same turn: the markup is Blazor's, and
  // .NET answers by rendering the month and view it accepts. open is forwarded as it is. When `day` is named,
  // fdy-calendar-day is cancelled too and { date } forwarded, and .NET opens the panel with FreedayCalendar.openDay;
  // without it the kit opens the panel itself. For a movable calendar (3.39.0): .NET cannot answer a drag in the same
  // turn, so `lift` names the method that answers fdy-calendar-lift once per gesture and month, and the promise of its
  // answer (refused date -> reason) goes to the kit's wait(); `move` forwards fdy-calendar-move, never cancelled (the
  // kit changes no data, .NET applies the move and renders it). methods: { navigate, open, day?, lift?, move? }.
  // Returns one token for off().
  function calendarOn(root, dotNetRef, methods) {
    ['navigate', 'open'].forEach(function (k) {
      if (!methods || typeof methods[k] !== 'string' || methods[k] === '') {
        throw new TypeError('FreedayBlazor.calendarOn: methods.' + k + ' must name a [JSInvokable] method');
      }
    });
    ['day', 'lift', 'move'].forEach(function (k) {
      if (methods[k] != null && (typeof methods[k] !== 'string' || methods[k] === '')) {
        throw new TypeError('FreedayBlazor.calendarOn: methods.' + k + ' must name a [JSInvokable] method');
      }
    });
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
    if (methods.lift != null) {
      /* wait() must be called while the event is dispatched: invokeMethodAsync returns its promise at once. safeDetail
         drops wait itself from what crosses to .NET. */
      var onLift = function (e) { e.detail.wait(dotNetRef.invokeMethodAsync(methods.lift, safeDetail(e.detail))); };
      root.addEventListener('fdy-calendar-lift', onLift);
      extra.push(['fdy-calendar-lift', onLift]);
    }
    if (methods.move != null) {
      var onMove = function (e) { dotNetRef.invokeMethodAsync(methods.move, safeDetail(e.detail)); };
      root.addEventListener('fdy-calendar-move', onMove);
      extra.push(['fdy-calendar-move', onMove]);
    }
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-calendar-navigate', fn: onNavigate, extra: extra };
    return token;
  }
```

- [ ] **Step 6: The bridge's browser tests**

Create `browser/fixtures/blazor-calendar-move.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday, event calendar, Blazor bridge on movable foreign markup</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<script src="../../dist/freeday.js" defer></script>
<script src="../../adapters/blazor/freeday-blazor.js" defer></script>
</head>
<body>
<!-- One week of a movable calendar, written the way FdyCalendar renders it: kit strings empty, no ids, no ready flag. -->
<div class="fdy-calendar" id="cal" data-fdy-calendar data-month="2026-12" data-view="month" data-today="2026-12-09" data-fdy-calendar-move>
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
    <div class="fdy-calendar__week" role="row">
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-07"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">7</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-08"><button class="fdy-calendar__date" type="button" tabindex="-1" data-count="0">8</button><ul class="fdy-calendar__rows"></ul><span class="fdy-calendar__dots" aria-hidden="true"></span></div>
      <div class="fdy-calendar__day" role="gridcell" data-date="2026-12-09" data-today>
        <button class="fdy-calendar__date" type="button" tabindex="-1" data-count="2">9</button>
        <ul class="fdy-calendar__rows">
          <li class="fdy-calendar__event fdy-calendar__event--danger" data-key="audit" data-start="2026-12-09T13:30" data-end="2026-12-09T15:00"><button class="fdy-calendar__open" type="button" tabindex="-1" id="oAudit"><time class="fdy-calendar__time" datetime="13:30"></time><span class="fdy-calendar__label">Stock audit</span></button></li>
        </ul>
        <button class="fdy-calendar__more" type="button" tabindex="-1" data-count="1"></button>
        <span class="fdy-calendar__dots" aria-hidden="true"></span>
        <div class="fdy-popover fdy-calendar__panel" role="dialog" hidden>
          <h3 class="fdy-calendar__panel-title"></h3>
          <ul class="fdy-calendar__list">
            <li class="fdy-calendar__event fdy-calendar__event--danger" data-key="audit" data-start="2026-12-09T13:30" data-end="2026-12-09T15:00"><button class="fdy-calendar__open" type="button"><time class="fdy-calendar__time" datetime="13:30"></time><span class="fdy-calendar__label">Stock audit</span></button><button class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button></li>
            <li class="fdy-calendar__event" data-key="demo" data-start="2026-12-09T16:00"><button class="fdy-calendar__open" type="button"><time class="fdy-calendar__time" datetime="16:00"></time><span class="fdy-calendar__label">Vendor demo</span></button><button class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button></li>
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
  /* A stand-in for the .NET reference: it records each call, and answers OnLift the way FdyCalendar.HandleLift does
     when CanMove refuses the 10th. */
  window.calls = [];
  window.answers = { OnLift: { '2026-12-10': 'Stocktake day' } };
  window.ref = {
    invokeMethodAsync: function (method, detail) {
      window.calls.push({ method: method, detail: detail });
      return Promise.resolve(window.answers[method] === undefined ? null : window.answers[method]);
    }
  };
  document.addEventListener('DOMContentLoaded', function () {
    FreedayBlazor.initAll(document);
    window.ready = true;
  });
</script>
</body>
</html>
```

Append to `browser/calendar-blazor.mjs`:

```js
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
```

- [ ] **Step 7: A movable calendar on the Server harness, and its test**

In `test/blazor-server/Components/Pages/Harness.razor`, BEFORE:

```razor
            <span id="server-today">@DateTime.Today.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)</span>
```

AFTER:

```razor
            <span id="server-today">@DateTime.Today.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)</span>

            @* Movable FdyCalendar: CanMove refuses the 10th in .NET, OnMove applies the move with FdyCalendarLayout.ApplyMove. *@
            <FdyCalendar TEvent="CalEvent" Events="_moveEvents" EventKey="e => e.Id" StartOf="e => e.Start" EndOf="e => e.End"
                         @bind-Month="_moveMonth" Today="2026-12-05" Movable="true" CanMove="CanMoveTo" OnMove="MoveCalendarEvent" id="mcal">
                <EventContent Context="ev">@ev.Title</EventContent>
            </FdyCalendar>
            <span id="mcal-moved">@_moved</span>
```

In the same file's `@code` block, BEFORE:

```cs
    private void OpenCalendarEvent(string key) => _calOpened = key;
```

AFTER:

```cs
    private void OpenCalendarEvent(string key) => _calOpened = key;

    private List<CalEvent> _moveEvents = new()
    {
        new("cuti", "Ani on leave", "2026-12-03", "2026-12-05"),
        new("audit", "Stock audit", "2026-12-03T13:30", "2026-12-03T15:00"),
    };
    private string _moveMonth = "2026-12";
    private string _moved = "";

    private static string? CanMoveTo(CalEvent ev, FdyCalendarDates to) =>
        to.Start.StartsWith("2026-12-10", StringComparison.Ordinal) ? "Stocktake day" : null;

    private void MoveCalendarEvent(FdyCalendarMove move)
    {
        _moveEvents = FdyCalendarLayout.ApplyMove<CalEvent>(_moveEvents, move, e => e.Id, (e, start, end) => e with { Start = start, End = end }).ToList();
        _moved = move.Key + ":" + move.To.Start;
    }
```

Append to `browser/blazor-server.mjs`:

```js
/* 3.39.0: a drag in a movable FdyCalendar. CanMove runs in .NET once per lift (fdy-calendar-lift through the bridge),
   so a date it refuses can show closed only after a real round trip over the circuit; an allowed drop reaches OnMove,
   which applies it with FdyCalendarLayout.ApplyMove, and the moved event takes focus in Blazor's re-render. */
test('FdyCalendar under Server: a drag shows a CanMove-refused date closed, and an allowed drop round-trips through OnMove (#calendar-move)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.setViewport(1280, 900);
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('#mcal[data-fdy-calendar-ready]') && document.querySelector('#mcal .fdy-calendar__title').textContent === 'December 2026'`);
    await p.evalJS(`document.getElementById('mcal').scrollIntoView({ block: 'start' })`);
    await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    const center = async (sel) => JSON.parse(await p.evalJS(`JSON.stringify((() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })())`));
    const mouse = (type, at) => p.cmd('Input.dispatchMouseEvent', type === 'mouseMoved'
      ? { type, x: at.x, y: at.y, button: 'left', buttons: 1 }
      : { type, x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    const glide = async (a, b) => {
      for (let i = 1; i <= 8; i++) {
        await mouse('mouseMoved', { x: Math.round(a.x + ((b.x - a.x) * i) / 8), y: Math.round(a.y + ((b.y - a.y) * i) / 8) });
        await new Promise((r) => setTimeout(r, 16));
      }
    };
    const from = await center('#mcal [data-date="2026-12-03"] .fdy-calendar__rows [data-key="audit"] .fdy-calendar__open');
    const d10 = await center('#mcal .fdy-calendar__day[data-date="2026-12-10"]');
    const d11 = await center('#mcal .fdy-calendar__day[data-date="2026-12-11"]');
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x, y: from.y });
    await mouse('mousePressed', from);
    await glide(from, d10);
    assert.ok(await p.waitFor(`document.querySelector('#mcal [data-date="2026-12-10"]').classList.contains('is-drop-refused')`),
      'CanMove\'s refusal never came back from .NET');
    assert.equal(await p.evalJS(`document.querySelector('body > .fdy-calendar__refusal').textContent`), 'Stocktake day');
    await glide(d10, d11);
    await p.waitFor(`document.querySelector('#mcal [data-date="2026-12-11"]').classList.contains('is-drop-target')`);
    await mouse('mouseReleased', d11);
    assert.ok(await p.waitFor(`document.getElementById('mcal-moved').textContent === 'audit:2026-12-11T13:30'`), 'the move never reached OnMove');
    await p.waitFor(`document.activeElement === document.querySelector('#mcal [data-date="2026-12-11"] .fdy-calendar__rows [data-key="audit"] .fdy-calendar__open')`);
    assert.equal(await p.evalJS(`document.querySelector('#mcal [data-date="2026-12-11"] .fdy-calendar__rows [data-key="audit"]').getAttribute('data-start')`), '2026-12-11T13:30');
  });
});
```

- [ ] **Step 8: Run every Blazor gate, under both binaries**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
npm run test:blazor 2>&1 | tail -3
for B in "$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  CHROME_BIN="$B" node --test browser/calendar-blazor.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
  CHROME_BIN="$B" npm run test:blazor-server 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
done
```

Expected: `dist/` unchanged by the build (the bridge is not under `src/`). `test:blazor` `Failed: 0`, **N_blazor + 30** passed. For each binary: `calendar-blazor.mjs` `# tests 13` (11 at plan time + 2), `# fail 0`, `# skipped 0`; `test:blazor-server` `# tests` **N_server + 1**, `# fail 0`, `# skipped 0` (the prerender test stays green: `#mcal` prerenders with `data-fdy-calendar-move=""` and no ready flag).

- [ ] **Step 9: Mutation checks (each: change, run the named command, see the named test fail, restore, see it pass)**

1. `FdyCalendar.razor`: delete `data-start="@(Movable ? Item(place.Key).Start : null)"` → `dotnet test test/blazor --filter "FullyQualifiedName~FdyCalendarMoveTests"` fails `Movable_marks_every_event_with_its_dates…`.
2. `FdyCalendar.razor`: change `@if (Movable && place.InList && !Item(place.Key).Locked)` to `@if (Movable && place.InList)` → the same test fails on the 25th.
3. `OnHydratedAsync`: change `lift = CanMove is null ? null : nameof(HandleLift)` to `lift = nameof(HandleLift)` → `Movable_wires_move_and_wires_lift_only_with_CanMove` fails.
4. `HandleLift`: change `if (reason is not null) refused[target.Date] = reason;` to `refused[target.Date] = reason ?? "";` → `CanMove_answers_a_lift_once_for_every_target…` fails.
5. `HandleMove`: change the body to `=> Task.CompletedTask;` → `OnMove_receives_the_move_from_JS` fails.
6. `freeday-blazor.js`, `onLift`: change to `function (e) { dotNetRef.invokeMethodAsync(methods.lift, safeDetail(e.detail)); }` (no `wait`) → `node --test browser/calendar-blazor.mjs` fails `calendarOn with lift and move…` waiting for `is-drop-refused`, and `npm run test:blazor-server` fails `FdyCalendar under Server: a drag shows a CanMove-refused date closed…` on `CanMove's refusal never came back from .NET`.
7. `freeday-blazor.js`, `onMove`: add `e.preventDefault();` before the forward → `calendarOn with lift and move…` fails on `the bridge never cancels the move`.

Restore all; `git diff adapters/blazor/` shows only this task's edits; every gate in Step 8 is green again.

- [ ] **Step 10: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add adapters/blazor/FdyCalendarTypes.cs adapters/blazor/FdyCalendar.razor adapters/blazor/FdyCalendar.razor.cs adapters/blazor/freeday-blazor.js \
  test/blazor/FdyCalendarMoveTests.cs browser/fixtures/blazor-calendar-move.html browser/calendar-blazor.mjs \
  test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs
git status --short
git commit -m "$(cat <<'EOF'
feat(blazor): movable FdyCalendar with CanMove and OnMove

.NET cannot answer a drag in the same turn, so CanMove runs once per lift
for every date the grid shows: the bridge sends fdy-calendar-lift to
HandleLift and hands its answer to the kit's wait(). OnMove receives the
drop, never cancelled; apply it with FdyCalendarLayout.ApplyMove. The
Server harness drags over a date CanMove refuses and drops on the next.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

Expected: `git status --short` before the commit lists only the staged paths (no `bin/` or `obj/`).

---

### Task 6: Docs, the demo and CHANGELOG `[Unreleased]`

**Files:**
- Modify: `COMPONENTS.md` (the "Event calendar — `.fdy-calendar`" section and the "Event calendar (typed) — `FdyCalendar`" section), `USAGE.md` ("Dates and time"), `docs/index.html` (`#sec-calendar`, the demo script, the EN `sec-calendar` entry), `docs/agent-onboarding.md` ("Recent additions" table), `CHANGELOG.md` (a new `## [Unreleased]` above the topmost `## [x.y.z]`)

**Interfaces:**
- Consumes, verbatim: Task 1 (`shiftCalendarDates`, `applyCalendarMove`, `FdyCalendarDates`, `FdyCalendarMove`, `FdyCalendarLayout.ShiftDates` / `ApplyMove`), Tasks 2-3 (the attribute `data-fdy-calendar-move`, the Move button markup, the events `fdy-calendar-lift` / `fdy-calendar-move-check` / `fdy-calendar-move`, the reason `drag`, `data-lifted`, the classes `is-drop-target` / `is-drop-refused` / `is-drop-checking`, `.fdy-calendar__refusal`, `.fdy-calendar__ghost`, the ten `TEXT` keys), Task 4 (Vue `movable`, `canMove`, emit `move`; React `movable`, `canMove`, `onMove`), Task 5 (Blazor `Movable`, `CanMove`, `OnMove`, `FdyCalendarTarget`, `FdyCalendarLift`, `calendarOn`'s `lift` / `move`).
- `test/docs.test.mjs` "COMPONENTS.md documents the typed wrappers' props" requires the first column of `### Props — \`<FdyCalendar>\`` to equal the union of the Vue `defineProps` and React `FdyCalendarProps` names: one backticked name per row, nothing else backticked in that cell. Emits and slots are prose, not rows.

- [ ] **Step 1: See the one expected docs failure**

Run: `cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT" && node --test test/docs.test.mjs 2>&1 | grep -A6 "^not ok"`

Expected: exactly `COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)`, naming `movable` and `canMove` (Vue) and `movable`, `canMove`, `onMove` (React).

- [ ] **Step 2: COMPONENTS.md, the raw calendar section**

BEFORE (substring of the `allDay` bullet):

```markdown
vocabulary; none is neutral). `locked` sets `data-locked`, which the move layer of 3.38.0 reads.
```

AFTER:

```markdown
vocabulary; none is neutral). `locked` sets `data-locked`: a locked event never moves (see "Rescheduling").
```

In the **Events** table, BEFORE:

```markdown
| `fdy-calendar-navigate` | `{ month, view, reason }`; `reason` is `prev`, `next`, `today`, `view` or `keyboard` | yes | on a calendar `render` drew, it renders again with the last events; on markup another stack drew, nothing (that stack renders) |
| `fdy-calendar-day` | `{ date }` | yes | opens the day panel |
| `fdy-calendar-open` | `{ key }` | no | none: open your detail |
```

AFTER:

```markdown
| `fdy-calendar-navigate` | `{ month, view, reason }`; `reason` is `prev`, `next`, `today`, `view`, `keyboard` or `drag` | yes | on a calendar `render` drew, it renders again with the last events; on markup another stack drew, nothing (that stack renders) |
| `fdy-calendar-day` | `{ date }` | yes | opens the day panel |
| `fdy-calendar-open` | `{ key }` | no | none: open your detail |
| `fdy-calendar-lift` | `{ key, from, targets, wait(promise) }`; `targets` is `{ date, to: { start, end } }[]`, one per drawn day | no | none |
| `fdy-calendar-move-check` | `{ key, from, to, date, refuse(reason) }` | no | none |
| `fdy-calendar-move` | `{ key, days, from: { start, end }, to: { start, end } }` | yes | none: apply it and render; cancelling it refuses the drop |
```

Insert this block immediately before the line that starts `**Text.** Every string lives in the enhancer's`:

````markdown
**Rescheduling.** Put `data-fdy-calendar-move` on the calendar root (before `render`, which keeps it; a wrapper's
`movable`) and an event can be moved to another date with the pointer or the keyboard. Only the date changes: start
and end shift by whole days, and times, `allDay` and a null `end` stay as written. The kit changes no data. It reports
the move, you apply it with `applyCalendarMove` and render again.

- Every event then carries `data-start` and, unless its end is null, `data-end`, in your own string forms. Each
  event in the day panel and the agenda gets a Move button after its `__open`, rendered empty; the kit writes "Move"
  and the name "Move Ani on leave". A `data-locked` event gets no button and never starts a drag.

  ```html
  <li class="fdy-calendar__event" data-key="cuti-ani" data-all-day data-start="2026-12-03" data-end="2026-12-05">
    <button class="fdy-calendar__open" type="button"><span class="fdy-calendar__label">Ani on leave</span></button>
    <button class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>  <!-- kit-owned: render it EMPTY -->
  </li>
  ```
- **Drag** (Month view, 600px and wider): press an event in a day cell and move it past 6px, or hold it for 250ms on
  touch. A click without travel still opens the event. A bar is held by the date under the pointer: grabbed on the
  4th and dropped on the 10th, a bar from the 3rd to the 5th becomes the 9th to the 11th. The day cell under the
  pointer is the target, outside days included, and a ghost (`.fdy-calendar__ghost`) follows the pointer. A release
  anywhere else cancels. Resting on Previous or Next for 700ms changes the month (`fdy-calendar-navigate`, reason
  `drag`) and the drag carries on.
- **Lift** (the keyboard, and touch on a phone, where the grid shows dots): the Move button closes the day panel and
  lifts the event onto its start date. From Agenda it switches to Month first (`fdy-calendar-navigate`, reason
  `view`); an app that keeps Agenda gets "Move cancelled". Arrows, Home, End and the Page keys pick the target as they
  move focus, a tap on a date picks it, and Enter, Space or a second tap on the same date drops. Escape or Tab
  cancels, as does moving focus anywhere but the dates and the toolbar. The root carries `data-lifted` while a lift
  or a drag is on.
- **Veto.** `fdy-calendar-move-check` asks on every target: call `detail.refuse(reason)` for a rule you can answer at
  once. `fdy-calendar-lift` fires when a gesture starts and whenever the drawn month changes during it, with every
  drawn date and the dates the event would get there. For a rule that lives on a server, call
  `detail.wait(promise)` inside the listener with a promise of `{ 'YYYY-MM-DD': reason }` (a date left out is
  allowed). Until it settles the cells are `is-drop-checking` and a drop waits. A rejected promise, or one that
  resolves to anything else, cancels the gesture, says "Could not check where Ani on leave can go" and reports the
  cause through `reportError`. Called after the listener returned, `wait` throws a `TypeError`.
- A refused target is `is-drop-refused`; its reason shows in a pill (`.fdy-calendar__refusal`, in `<body>` or the open
  modal `<dialog>`) and in the live region. A drop there does nothing and the gesture stays on, so the user can pick
  another date. A drag released on a refused date stays lifted on it. Cancelling `fdy-calendar-move` refuses the
  drop the same way, with no reason shown.
- **Result.** After an allowed drop focus goes to the origin date (the panel's date, the start date from Agenda, the
  grabbed date for a drag) and the kit watches your next render for 2 seconds. Drawn with its new `data-start`, the
  event takes focus and the region says "Ani on leave moved to Monday, December 7, 2026". Drawn again with the old
  one, the region says "Ani on leave was not moved". With no render, focus stays on the origin date.
- Under `prefers-reduced-motion` the target marks do not animate; the ghost never does.
- `FreedayCalendarLayout.shiftCalendarDates(dates, days)` and `applyCalendarMove(events, move, { eventKey, withDates })`
  (also `@cahyo-dimas/freeday/calendar-layout`) do the date arithmetic. `applyCalendarMove` returns a new array with
  the moved event replaced in place by `withDates(event, to.start, to.end)`, and throws a `TypeError` for a key no
  event has or a `to` that is not `from` moved by `days`.

```js
cal.addEventListener('fdy-calendar-move', (e) => {
  events = FreedayCalendarLayout.applyCalendarMove(events, e.detail, {
    eventKey: (x) => x.key,
    withDates: (x, start, end) => ({ ...x, start, end }),
  });
  FreedayCalendar.render(cal, events, { month: cal.getAttribute('data-month') });
});
```

````

**Text** paragraph, BEFORE (substring):

```markdown
`date-many` (`{date}, {count} events`), `part` (`Day {part} of {parts}`) and `empty`.
```

AFTER:

```markdown
`date-many` (`{date}, {count} events`), `part` (`Day {part} of {parts}`), `empty`, and for rescheduling `move`,
`move-label` (`Move {event}`), `lifted`, `target` (`To {date}`), `target-refused` (`To {date}: {reason}`),
`checking`, `moved` (`{event} moved to {date}`), `not-moved`, `cancelled` and `check-failed`.
```

**Blazor** paragraph, BEFORE (its first sentence):

```markdown
**Blazor.** `FreedayBlazor.calendarOn(root, dotNetRef, { navigate, open, day? })` forwards the three events to named
`[JSInvokable]` methods and returns a token that `FreedayBlazor.off(token)` releases (there is no `calendarOff`).
```

AFTER:

```markdown
**Blazor.** `FreedayBlazor.calendarOn(root, dotNetRef, { navigate, open, day?, lift?, move? })` forwards the events to
named `[JSInvokable]` methods and returns a token that `FreedayBlazor.off(token)` releases (there is no `calendarOff`).
`lift` hands the promise of the method's answer (refused date to reason) to `wait`, since .NET cannot answer a drag in
the same turn; `move` forwards the drop and never cancels it.
```

Same paragraph, BEFORE (its last sentence):

```markdown
On Vue, React and Blazor use `FdyCalendar`, below. Rescheduling arrives in 3.38.0.
```

AFTER:

```markdown
On Vue, React and Blazor use `FdyCalendar`, below.
```

- [ ] **Step 3: COMPONENTS.md, the `FdyCalendar` section**

In `### Props — \`<FdyCalendar>\``, BEFORE:

```markdown
| `lockedOf?` | `(event: T) => boolean` | Marks the event `data-locked`. Nothing reads it before rescheduling arrives in 3.38.0, which will never move a locked event. |
```

AFTER:

```markdown
| `lockedOf?` | `(event: T) => boolean` | Marks the event `data-locked`: with `movable` it gets no Move button and never starts a drag. |
```

BEFORE:

```markdown
| `today?` | `string` | `'YYYY-MM-DD'`: the day marked, and where Today goes. Default: the browser's local date, see "Today" below. |
```

AFTER:

```markdown
| `today?` | `string` | `'YYYY-MM-DD'`: the day marked, and where Today goes. Default: the browser's local date, see "Today" below. |
| `movable?` | `boolean` | Turns rescheduling on: drag in the Month view, a Move button in the day panel and the agenda. Default off, which renders the markup of a calendar without rescheduling. Blazor: `Movable`. |
| `canMove?` | `(event: T, to: FdyCalendarDates) => string \| null` | The veto for each date a gesture reaches: `null` allows, a string refuses with that reason. A rule that throws refuses and is reported once. Blazor: `CanMove` (`Func<TEvent, FdyCalendarDates, string?>`), run in .NET once per lift for every date the grid shows. |
| `onMove?` | `(move: FdyCalendarMove) => void` | React only: an allowed drop, `{ key, days, from, to }`. Vue emits `move`, Blazor raises `OnMove` (`EventCallback<FdyCalendarMove>`). The wrapper never cancels it. |
```

After the bullet that starts `- **Opening an event.**` (and its continuation line), insert:

```markdown
- **Rescheduling.** With `movable` (Blazor `Movable`) an event can be dragged to another date or lifted with its Move
  button, as the raw section above describes. `canMove(event, to)` refuses a date with a reason. Blazor's `CanMove`
  is asked from .NET once per lift for every date the grid shows, since .NET cannot answer a drag in the same turn;
  until it answers, the cells show they are being checked. The drop arrives as `move` (Vue), `onMove` (React) or
  `OnMove` (Blazor) with `{ key, days, from, to }`. Nothing changes until you apply it with `applyCalendarMove`
  (re-exported from the Vue and React entries) or `FdyCalendarLayout.ApplyMove` and pass the new events back; focus
  then goes to the moved event. `CanMove` and `OnMove` are wired when the component first renders, so bind them from
  the start.
```

In the bullet that starts `- **Blazor is not render-once.**`, BEFORE (substring):

```markdown
`PreventDefault()`, `DefaultPrevented`). `FdyCalendarNavigate`, `FdyCalendarOpen` and `FdyCalendarDayClick` carry the
  bridge's payloads to the component's `[JSInvokable]` methods; an app does not need them.
```

AFTER:

```markdown
`PreventDefault()`, `DefaultPrevented`), `FdyCalendarDates` (`Start`, `End`) and `FdyCalendarMove` (`Key`, `Days`,
  `From`, `To`). `FdyCalendarNavigate`, `FdyCalendarOpen`, `FdyCalendarDayClick`, `FdyCalendarTarget` and
  `FdyCalendarLift` carry the bridge's payloads to the component's `[JSInvokable]` methods; an app does not need them.
```

Insert immediately before the line `## Avatar — \`.fdy-avatar\``:

````markdown
A movable calendar, the move applied and passed back:

```vue
<script setup lang="ts">
import { applyCalendarMove, type FdyCalendarMove } from '@cahyo-dimas/freeday/vue';

function onMove(m: FdyCalendarMove): void {
  leave.value = applyCalendarMove(leave.value, m, { eventKey: (l) => l.id, withDates: (l, from, to) => ({ ...l, from, to: to ?? from }) });
}
</script>

<template>
  <FdyCalendar v-model:month="month" :events="leave" :event-key="(l) => l.id" :start-of="(l) => l.from" :end-of="(l) => l.to"
               movable :can-move="(l, to) => (l.approved ? 'Approved leave cannot move' : null)" @move="onMove" />
</template>
```

```tsx
<FdyCalendar<Leave> month={month} onMonthChange={setMonth} events={leave} eventKey={(l) => l.id}
                    startOf={(l) => l.from} endOf={(l) => l.to} movable
                    canMove={(l, to) => (l.approved ? 'Approved leave cannot move' : null)}
                    onMove={(m) => setLeave((prev) => applyCalendarMove(prev, m, {
                      eventKey: (l) => l.id, withDates: (l, from, to) => ({ ...l, from, to: to ?? from }) }))} />
```

```razor
<FdyCalendar TEvent="Leave" Events="_leave" EventKey="l => l.Id" StartOf="l => l.From" EndOf="l => l.To"
             @bind-Month="_month" Movable="true" CanMove="RefuseApproved" OnMove="ApplyMove">
    <EventContent Context="leave">@leave.Who</EventContent>
</FdyCalendar>

@code {
    private static string? RefuseApproved(Leave leave, FdyCalendarDates to) => leave.Approved ? "Approved leave cannot move" : null;

    private void ApplyMove(FdyCalendarMove move) => _leave = FdyCalendarLayout.ApplyMove(_leave, move, l => l.Id,
        (l, from, to) => l with { From = from, To = to ?? from });
}
```

````

- [ ] **Step 4: USAGE.md, saving a move**

In "Dates and time", BEFORE:

```markdown
"Today" is also an input. The raw path and the Vue and React `FdyCalendar` default it to the browser's own date. The
```

AFTER:

````markdown
A move from the event calendar (`fdy-calendar-move`; `move` in Vue, `onMove` in React, `OnMove` in Blazor) carries
`to.start` and `to.end` in the same wall-clock forms the event came in with: the kit shifted the dates by whole days
and kept every time as written. Apply it to your own list with `applyCalendarMove` (C#: `FdyCalendarLayout.ApplyMove`),
render the new list, and go back through the user's zone only to save. An all-day event's dates are dates: save them
as they are. A timed one goes back as instants:

```js
import { applyCalendarMove } from '@cahyo-dimas/freeday/calendar-layout';

// The raw path; in Vue the same body goes in @move, in React in onMove.
cal.addEventListener('fdy-calendar-move', async (e) => {
  const move = e.detail;
  events = applyCalendarMove(events, move, { eventKey: (x) => x.key, withDates: (x, start, end) => ({ ...x, start, end }) });
  FreedayCalendar.render(cal, events, { month: cal.getAttribute('data-month') });
  await api.reschedule(move.key, utc(move.to.start, zone), move.to.end === null ? null : utc(move.to.end, zone));
});
```

```csharp
private async Task OnMove(FdyCalendarMove move)
{
    _events = FdyCalendarLayout.ApplyMove(_events, move, e => e.Id, (e, start, end) => e with { Start = start, End = end }).ToList();
    await Api.RescheduleAsync(move.Key, Utc(move.To.Start), move.To.End is null ? (DateTimeOffset?)null : Utc(move.To.End));
}
```

Apply first and save after: the kit gives focus to the moved event on the render that draws it, within 2 seconds of
the drop. A save that fails can render the old list again, and the calendar then says the event was not moved.

"Today" is also an input. The raw path and the Vue and React `FdyCalendar` default it to the browser's own date. The
````

- [ ] **Step 5: docs/index.html, a movable demo**

BEFORE:

```html
        <div id="demo-calendar"></div>
```

AFTER:

```html
        <div id="demo-calendar" data-fdy-calendar-move></div>
```

In the Indonesian `doc-desc` of `#sec-calendar`, BEFORE (substring):

```html
dan <code>fdy-calendar-open</code>. Waktu selalu jam dinding tanpa zona.
```

AFTER:

```html
dan <code>fdy-calendar-open</code>. Dengan <code>data-fdy-calendar-move</code> acara bisa dipindah ke tanggal lain: diseret di tampilan Bulan, atau diangkat dengan tombol Pindah di panel hari dan Agenda lalu ditaruh dengan panah dan Enter. Kit melaporkan <code>fdy-calendar-move</code> tanpa mengubah data; demo ini menerapkannya dengan <code>applyCalendarMove</code>, menggambar ulang, dan menolak hari libur bengkel. Waktu selalu jam dinding tanpa zona.
```

In the EN `'sec-calendar'` entry, BEFORE (substring):

```js
and <code>fdy-calendar-open</code>. Time is always wall-clock, with no zone.
```

AFTER:

```js
and <code>fdy-calendar-open</code>. With <code>data-fdy-calendar-move</code> an event can move to another date: dragged in the Month view, or lifted with its Move button in the day panel or the Agenda and placed with the arrow keys and Enter. The kit reports <code>fdy-calendar-move</code> and changes no data; this demo applies it with <code>applyCalendarMove</code>, draws again, and refuses the day the workshop is closed. Time is always wall-clock, with no zone.
```

In the demo script, BEFORE:

```js
      part: 'Hari {part} dari {parts}', empty: 'Tidak ada acara bulan ini'
    };
```

AFTER:

```js
      part: 'Hari {part} dari {parts}', empty: 'Tidak ada acara bulan ini',
      move: 'Pindah', 'move-label': 'Pindahkan {event}', lifted: '{event} diangkat. Panah memilih tanggal, Enter menaruh, Escape membatalkan.',
      target: 'Ke {date}', 'target-refused': 'Ke {date}: {reason}', checking: 'Memeriksa', moved: '{event} dipindah ke {date}',
      'not-moved': '{event} tidak dipindah', cancelled: 'Pemindahan dibatalkan', 'check-failed': 'Tidak bisa memeriksa ke mana {event} boleh pindah'
    };
```

BEFORE:

```js
      { key: 'libur', title: 'Libur bengkel', start: date(28), level: 'danger' }
```

AFTER:

```js
      { key: 'libur', title: 'Libur bengkel', start: date(28), level: 'danger', locked: true }
```

BEFORE:

```js
    /* tr turns an Indonesian title into the page language: the identity, or the TXT lookup of the EN toggle. */
    var draw = function (en, tr) {
      Object.keys(TEXT_ID).forEach(function (k) {
```

AFTER:

```js
    /* tr turns an Indonesian title into the page language: the identity, or the TXT lookup of the EN toggle. The
       language last drawn is kept, so a move draws again in it. */
    var lang = { en: false, tr: function (t) { return t; } };
    var draw = function (en, tr) {
      lang = { en: en, tr: tr };
      Object.keys(TEXT_ID).forEach(function (k) {
```

BEFORE:

```js
    window.demoCalendar = { draw: draw };
    draw(false, function (t) { return t; });
```

AFTER:

```js
    /* Rescheduling: the kit reports a move and changes nothing. The page refuses the day the workshop is closed,
       applies an allowed move to its own list with the core, and draws again. */
    host.addEventListener('fdy-calendar-move-check', function (e) {
      if (e.detail.date === date(28)) e.detail.refuse(lang.tr('Libur bengkel'));
    });
    host.addEventListener('fdy-calendar-move', function (e) {
      EVENTS = FreedayCalendarLayout.applyCalendarMove(EVENTS, e.detail, {
        eventKey: function (x) { return x.key; },
        withDates: function (x, start, end) { return Object.assign({}, x, { start: start, end: end }); }
      });
      draw(lang.en, lang.tr);
    });
    window.demoCalendar = { draw: draw };
    draw(false, lang.tr);
```

(`'Libur bengkel'` already has its EN entry, `'Workshop closed'`, in the page's `TXT` table.)

- [ ] **Step 6: docs/agent-onboarding.md**

In the "Recent additions" table, BEFORE:

```markdown
| `FdyCalendar` over `.fdy-calendar` (raw: `FreedayCalendar.render`) | a hand-built month grid with your own multi-day bars, "+N more" and day popup, and date arithmetic in the browser's zone that moves an event by a day |
```

AFTER:

```markdown
| `FdyCalendar` over `.fdy-calendar` (raw: `FreedayCalendar.render`) | a hand-built month grid with your own multi-day bars, "+N more" and day popup, and date arithmetic in the browser's zone that moves an event by a day |
| `movable` on `FdyCalendar` (raw: `data-fdy-calendar-move`) + `applyCalendarMove` (`FdyCalendarLayout.ApplyMove` on Blazor) | your own drag-and-drop on a month grid, a keyboard path written for it, and shifting an event's start and end by hand |
```

- [ ] **Step 7: CHANGELOG `[Unreleased]` (Indonesian)**

Insert immediately above the topmost `## [x.y.z] - …` heading (after the rebase that is `## [3.38.0]`):

```markdown
## [Unreleased]

**Memindah acara di kalender.** Fitur 2 dari daftar owner, rilis ketiga dan terakhirnya. Spec:
`docs/superpowers/specs/2026-12-05-event-calendar-design.md` §8. Dengan `data-fdy-calendar-move` di root (`movable` di
Vue dan React, `Movable` di Blazor), acara bisa dipindah ke tanggal lain lewat seret atau papan ketik. Yang berubah
hanya tanggalnya: jam, `allDay` dan `end` yang null tetap seperti ditulis. Kit tidak mengubah data. Ia melaporkan
perpindahan, lalu app menerapkannya dan merender ulang.

### Added
- **Seret** di tampilan Bulan pada lebar 600px ke atas: geser lebih dari 6px dengan mouse, atau tahan 250ms dengan
  jari (nilai yang sama dengan sortable). Bar beberapa hari dipegang pada tanggal di bawah pointer. Ghost mengikuti
  pointer, dan diam di atas Sebelumnya atau Berikutnya selama 700ms mengganti bulan sementara seretan berlanjut. Klik
  tanpa pergeseran tetap membuka acara.
- **Angkat lewat papan ketik atau ketukan.** Tombol Pindah di panel hari dan Agenda mengangkat acara ke tanggal
  mulainya. Panah dan PageUp/PageDown memilih tujuan; Enter, Spasi atau ketukan kedua menaruh; Escape atau Tab
  membatalkan. Dari Agenda, kalender pindah ke tampilan Bulan dulu.
- **Veto dalam tiga event:** `fdy-calendar-lift` dengan `wait(promise)` untuk aturan yang tinggal di server,
  `fdy-calendar-move-check` dengan `refuse(reason)` untuk aturan sinkron, dan `fdy-calendar-move` yang bisa
  dibatalkan. Tanggal yang ditolak ditandai `is-drop-refused`, alasannya tampil di pil dan dibacakan.
- **Hasil dan fokus.** Begitu app merender acara di tanggal barunya, fokus pindah ke acara itu dan perpindahannya
  dibacakan. Kalau app merender tanggal lama, kalender bilang acara tidak dipindah.
- **Inti:** `shiftCalendarDates` dan `applyCalendarMove` di `@cahyo-dimas/freeday/calendar-layout`, diekspor ulang dari
  entri Vue dan React, dengan cermin C# `FdyCalendarLayout.ShiftDates` dan `ApplyMove`. Keduanya menjalankan fixture
  yang sama, `test/fixtures/calendar/moves.json`.
- **Wrapper:** `movable`, `canMove(event, to)` dan `move` di Vue dan React; `Movable`, `CanMove` dan `OnMove` di
  Blazor. Tipe baru `FdyCalendarDates` dan `FdyCalendarMove`; di C# record `FdyCalendarDates`, `FdyCalendarMove`,
  `FdyCalendarTarget` dan `FdyCalendarLift`. `FreedayBlazor.calendarOn` menerima `lift` dan `move`.

### Catatan
- `CanMove` di Blazor dijalankan di .NET sekali per angkatan untuk semua tanggal yang tampil, karena .NET tidak bisa
  menjawab seretan secara sinkron. Selama jawabannya belum datang, sel ditandai `is-drop-checking`.
- Kalender tanpa `data-fdy-calendar-move` merender markup yang sama persis dengan 3.37.0.
- String baru di tabel `TEXT`, bisa diganti lewat `data-fdy-text-*`: `move`, `move-label`, `lifted`, `target`,
  `target-refused`, `checking`, `moved`, `not-moved`, `cancelled`, `check-failed`.
- Tahan-sentuh tidak bisa diuji di WebKit (Playwright WebKit tidak punya input seret sentuh sungguhan). Jalur itu diuji
  lewat sentuhan CDP di `browser/calendar-move.mjs`; spec WebKit menguji seret mouse dan ketukan.

### Untuk app
- App yang membuat drag-and-drop sendiri di grid bulan, atau menggeser tanggal mulai dan selesai sendiri, bisa
  memakai `movable` dan `applyCalendarMove` (`FdyCalendarLayout.ApplyMove` di Blazor). Cara menyimpan perpindahan lewat
  zona waktu pengguna ada di `USAGE.md`, "Dates and time".
```

- [ ] **Step 8: Run all prose through the humanizer**

Invoke `/humanizer:humanizer` on every paragraph added or changed in Steps 2 to 7, the two `doc-desc` strings and the new comments in code written in Tasks 1 to 5 that read as prose. Not on code, inline code, class or token names, paths or commands. Apply its edits without changing what the text says or any name in backticks. Keep the headings `## Event calendar — \`.fdy-calendar\``, `## Event calendar (typed) — \`FdyCalendar\`` and `### Props — \`<FdyCalendar>\`` exactly as they are.

- [ ] **Step 9: Run every gate**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
node tokens/build.mjs && git status --short dist/
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
npm run typecheck:react
npm run test:blazor 2>&1 | tail -3
for B in "$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  CHROME_BIN="$B" node --test browser/calendar-move.mjs browser/calendar.mjs browser/calendar-wrappers.mjs browser/calendar-blazor.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
  CHROME_BIN="$B" npm run test:blazor-server 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
done
```

Expected: `dist/` unchanged. `node --test` `# pass` **N_node + 3**, `# fail 0`, no `not ok`. `typecheck:react` clean. `test:blazor` `Failed: 0`, **N_blazor + 30**. Each binary: the four calendar specs `# tests 84` at plan-time counts (17 + 32 + 22 + 13), `# fail 0`, `# skipped 0`; the Server run **N_server + 1**, `# fail 0`, `# skipped 0`.

The demo, in a real Chrome:

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --input-type=module -e "
import { pathToFileURL } from 'node:url';
const root = process.cwd();
const { withPage } = await import(pathToFileURL(root + '/browser/harness.mjs').href);
await withPage(pathToFileURL(root + '/docs/index.html').href, async (p) => {
  await p.setViewport(1280, 900);
  await p.waitFor('document.querySelector(\"#demo-calendar[data-fdy-calendar-ready]\")');
  console.log(await p.evalJS('JSON.stringify([document.getElementById(\"demo-calendar\").hasAttribute(\"data-fdy-calendar-move\"), document.querySelector(\"#demo-calendar .fdy-calendar__move\").textContent, document.querySelectorAll(\"#demo-calendar [data-key=libur] .fdy-calendar__move\").length])'));
});
"
```

Expected: `[true,"Pindah",0]`.

Then the full browser suite once (several minutes; keep the machine awake):

```bash
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected: no `not ok`, `# tests` **N_browser + 25** (17 + 6 + 2), `# fail 0`, `# skipped 0`.

- [ ] **Step 10: Commit**

```bash
cd "/Users/cahyo.d.kurnianto/Data/Project/User Interface Template & Kit/UI KIT"
git add COMPONENTS.md USAGE.md docs/index.html docs/agent-onboarding.md CHANGELOG.md
git status --short
git commit -m "$(cat <<'EOF'
docs: rescheduling in the event calendar

COMPONENTS.md covers the movable markup, the drag and the lift, the
three veto events and the result, and the typed props on all three
stacks. USAGE.md shows how a move goes back through the user's zone to
be saved, the demo moves events and refuses the workshop's closed day,
and CHANGELOG has the Unreleased entry.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```

---

## Self-review against the spec

| Spec item | Where |
|---|---|
| §2 decision 6: Blazor's veto asked once per lift, again on a month change; a generic async hook | T2 `askLift` (once per drawn month, `wait`), T5 `HandleLift` + bridge `lift`; tests T2 "PageDown…" (asked again), T5 bUnit and Server |
| §4 `FdyCalendarDates`, `FdyCalendarMove`, `shiftCalendarDates`, `applyCalendarMove`; validation, `RangeError` for non-integer days and years outside 1000-9999 | T1 core + `.d.ts` + fixtures + C# mirror |
| §4 `applyCalendarMove` in the same module; exported and re-exported | T1 (core, `window.FreedayCalendarLayout`, Vue/React entries) |
| §5 movable markup: `data-start`, `data-end`, the empty Move button after `__open` in panel and agenda, not for locked; 3.37.0 markup without the attribute | T2 `eventItem` + `paint`; T4 Vue/React; T5 Razor; parity tests T4, bUnit T5, unchanged 3.37.0 suites |
| §6 Blazor bridge: `lift` and `move` join `calendarOn` | T5 |
| §8 opt-in, `data-locked` never moves | T2 (attribute, no Move button), T3 (no press) |
| §8 only the date changes, core arithmetic | T1 fixtures (times, fraction, null end, leap day, year edge) |
| §8 pointer: slop, hold, click still opens, bar held by the date under the pointer (`elementsFromPoint`), outside days, release elsewhere cancels, target marks, ghost, `FLIP_MS` flip with reason `drag`, below 600px no drag | T3 `pressEvent` / `beginDrag` / `dateAt` / `track` / `showGhost`; tests D1-D7 and WebKit |
| §8 lift: panel closes, Agenda switches first, arrows and Page keys, tap picks, Enter/Space/second tap drops, Escape/Tab cancels, kept Agenda says "Move cancelled", `data-lifted` | T2 `startMove` / `beginLift` / `liftTo` / `liftKey` / `pickDate` / `settle`; tests "lift from…", "move-check…", "PageDown…" |
| §8 origin date per path | T2 `gestureOf` / `startMove`, T3 `beginDrag`; asserted after cancel and after an ignored move |
| §8 live region sentences | T2 `TEXT`, `sayTarget`, `checkResult`, `failLift`; asserted word for word |
| §8 veto: lift with `wait` (checking state, "Checking", drop waits, reject or bad value cancels + `reportError`, late `wait` throws), move-check with `refuse`, pill placement in a modal, cancelable move | T2 `askLift` / `mergeAnswers` / `failLift` / `setTarget` / `showPill` / `drop`; tests T2 5-8 |
| §8 kit never changes data; `applyCalendarMove` missing key and inconsistent move throw | T2 (no DOM change on drop), T1 |
| §8 result and focus, no render, cancelled gesture | T2 `drop` / `checkResult` / `cancelGesture`; tests "lift from the day panel", "result…" |
| §8 motion | T2/T3 CSS (transition only under `no-preference`; ghost has none) |
| §8 strings via `TEXT` and `data-fdy-text-*` | T2 `TEXT`, docs snapshot, markup test overriding `move` / `move-label` |
| §9 Vue/React `movable`, `canMove`, `move`; Blazor `Movable`, `CanMove`, `OnMove`; types; never cancel; re-export | T4, T5, T1 |
| §10 files | File Map (plus `tokens/build.mjs` and `test/build.test.mjs`, decision 7) |
| §11 core, zones, C#, browser cases, wrappers, bUnit, Server | T1, T2, T3, T4, T5 (WebKit touch hold replaced, decision 14) |
| §12 out of scope | nothing added |

Known deviations from the spec text, all recorded in "Decisions settled before execution": the C# helper lives on `FdyCalendarLayout` (2), the raw opt-in is the root attribute with no `opts` key (4), `tokens/build.mjs` and `test/build.test.mjs` change (7), a refusal without a reason has no text of its own (8), a drag released on a refused date becomes a lift (9), and WebKit cannot test the touch hold (14).
