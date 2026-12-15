# Freeday 4.5.0 and 4.6.0: activity timeline

Status: design agreed with the owner 2026-12-15. Source: owner feature 4 in `NEXT-UP.md` §5 ("Timeline aktivitas":
date grouping, items that open, an event-type filter, load more). New component, enhancer, layout core and wrappers,
so both releases are minors: 4.5.0 ships the vanilla path, 4.6.0 the Vue, React and Blazor wrappers, as the event
calendar did in 3.36.0 and 3.37.0.

## 1. Why

`.fdy-timeline` is a CSS-only list: marker, time, title, text and four status colours. An app that shows the history
of a record, or an activity feed across records, has to write everything else itself: the day headings, the filter,
paging, the busy state, focus after a load, and what a screen reader hears. Each app gets those wrong in its own way.

The component has to serve both screens equally (owner's answer):

- **one record's history**: tens to hundreds of events in a tab or a side pane, often loaded whole;
- **a global feed**: thousands of events on a page of their own, always paged, filtered on the server.

The kit owns interaction, accessibility and the event contract. The app owns the data and the queries.

## 2. Anatomy

`.fdy-timeline` stays exactly as it is, so existing markup and the docs demo keep working. The activity timeline is a
new block, **`.fdy-timeline-feed`**, that wraps one `.fdy-timeline` per day.

```html
<div class="fdy-timeline-feed" data-fdy-timeline data-filter="local" data-today="2026-12-15" data-heading-level="3">
  <div class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips data-label="Event types">
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="payment" aria-pressed="true">Payment</button>
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="status" aria-pressed="true">Status</button>
  </div>

  <section class="fdy-timeline-feed__day" data-date="2026-12-15" aria-labelledby="tl1-2026-12-15">
    <h3 class="fdy-timeline-feed__date" id="tl1-2026-12-15"></h3>            <!-- kit-owned: "Today" -->
    <ol class="fdy-timeline">
      <li class="fdy-timeline__item fdy-timeline__item--success" data-key="ev-9" data-type="payment">
        <span class="fdy-timeline__marker"></span>
        <time class="fdy-timeline__time" datetime="2026-12-15T09:12"></time>  <!-- kit-owned: "09:12" -->
        <p class="fdy-timeline__title">Payment received</p>
        <p class="fdy-timeline__text">INV-1042, Rp 1.240.000 by bank transfer.</p>
        <details class="fdy-timeline__details">
          <summary class="fdy-timeline__summary"></summary>                  <!-- kit-owned: "Details" -->
          <!-- app content -->
        </details>
      </li>
    </ol>
  </section>

  <p class="fdy-timeline-feed__empty" hidden></p>                            <!-- kit-owned -->
  <div class="fdy-timeline-feed__more">
    <p class="fdy-timeline-feed__error" hidden></p>                          <!-- kit-owned -->
    <button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button> <!-- kit-owned -->
  </div>
</div>
```

Rules:

- **Kit-owned elements are rendered empty** and filled by the enhancer: the day label, each time, each summary, the
  empty text, the error text and the load button. A framework re-render then never erases what the kit wrote. This is
  the calendar's rule.
- **One day per section, newest day first, newest event first inside a day.** Oldest-first is out of scope (§8).
- **The day label is a real heading.** Its level comes from `data-heading-level` (`headingLevel`), 2 to 6, default 3,
  so a page's heading order is the app's choice. The label is `Today`, `Yesterday`, or the full date from `Intl` in the
  page's `lang` (`Thu, Dec 10, 2026` in `en`). The time comes from `Intl` in the same locale, as the calendar
  formats it (`09:12 AM` in `en`).
- **`data-today`** (`today`) is the date the labels count from, default the browser's local date, recomputed on
  every render when left out. The calendar works the same way.
- **An item opens with a native `<details>`.** Keyboard and screen reader support come from the browser. An item with
  no details has no `<details>` element.
- **`data-type`** on each item names its event type. It is required when the feed has filter chips.
- **Status** keeps the existing item modifiers (`--success`, `--warning`, `--danger`, `--muted`). The title and text
  carry the meaning; the marker colour is never the only signal.
- **Ids** in `aria-labelledby` are prefixed per feed so two feeds on one page never collide.

## 3. Behaviour

The app hands the kit **async functions**. The kit owns the busy state for as long as the returned promise is
pending. The app never keeps its own `loading` flag, and a double press can never send two requests.

### 3.1 Load more

- The load button shows while `hasMore` is true. Pressing it calls `loadMore()`.
- While the promise is pending the button reads `Loading…`, ignores presses (`aria-disabled="true"`) and the feed
  carries `aria-busy="true"`.
- **Success:** the new events appear. When the press came from the button, focus moves to the first new item, which
  gets `tabindex="-1"`. Focus is not lost when the button disappears because `hasMore` turned false. The live region
  says `{n} more events loaded.` (`1 more event loaded.` for one). When nothing more remains, `All activity loaded.`
  follows it, or stands alone when the last page brought nothing. Under a local filter, `{n}` and the focus target
  count only the new events the filter shows; when it shows none, focus stays on the button.
- **Failure:** `Could not load more activity.` shows above the button and is announced, the button reads `Try again`,
  and the error is thrown again so the app's console and error reporting see it. Nothing fails silently.
- **`autoLoad`** watches the `__more` area with an `IntersectionObserver` and calls `loadMore()` under the same rules
  when it comes into view. An automatic load never moves focus. After one failure the automatic load stops and the
  button is the only way on, so a failing server is not hammered. The button stays in every case, because it is the
  keyboard path.
- No load starts while a remote filter is pending (§3.2).

### 3.2 Filter

The filter row is the existing `.fdy-chip--filter` group (`freeday-chip.js`). The kit listens for its
`fdy-chip-change`. The app sets the mode explicitly on each feed with `data-filter` (`filter`). The mode never changes
by itself, because switching on its own (say, "local once no page is left") would filter a set the server had
already narrowed and silently miss events that were never loaded.

- **`local`:**
  - The kit hides items whose type is not selected, hides a day left with no visible item, and shows
    `Nothing matches the filter.` when every item is hidden.
  - All chips off is an empty feed with that text.
  - The live region says `{n} events shown.` (`1 event shown.` for one).
  - An item whose `data-type` has no chip throws a `TypeError` naming the item, because no filter could ever hide it.
- **`remote`:**
  - A chip change calls `onFilter(types)` (wrappers: `filter`). The whole feed is busy until the promise settles.
  - **The latest change wins:** a result from an older promise is discarded.
  - On failure the chips go back to the last applied selection, `Could not apply the filter.` shows and is announced,
    and the error is thrown again. A wrapper's `selected` changes only once a selection is applied, so after a
    failure it still holds the old one and the chips render from it.
  - On success the live region says `{n} events shown.`
- Both modes dispatch `fdy-timeline-filter` (`detail.types`, a new array) on the feed once a selection is applied,
  so an app can keep it in the URL. It is not cancelable.

### 3.3 Details

`<details>` needs nothing from the kit. An app that loads detail content on demand listens for the native `toggle`
event. The kit adds no event of its own.

### 3.4 Text

Every string is a key in the enhancer's `TEXT` table, overridable with `data-fdy-text-<key>` on the feed (kebab-case,
with the run-together fallback the other enhancers accept):

| Key (`TEXT`) | Attribute | Default |
|---|---|---|
| `timelineToday` | `data-fdy-text-timeline-today` | `Today` |
| `timelineYesterday` | `data-fdy-text-timeline-yesterday` | `Yesterday` |
| `timelineFilter` | `data-fdy-text-timeline-filter` | `Event types` (the chip row's name) |
| `timelineDetails` | `data-fdy-text-timeline-details` | `Details` |
| `timelineMore` | `data-fdy-text-timeline-more` | `Load more` |
| `timelineLoading` | `data-fdy-text-timeline-loading` | `Loading…` |
| `timelineRetry` | `data-fdy-text-timeline-retry` | `Try again` |
| `timelineMoreFailed` | `data-fdy-text-timeline-more-failed` | `Could not load more activity.` |
| `timelineFilterFailed` | `data-fdy-text-timeline-filter-failed` | `Could not apply the filter.` |
| `timelineLoadedOne` | `data-fdy-text-timeline-loaded-one` | `1 more event loaded.` |
| `timelineLoaded` | `data-fdy-text-timeline-loaded` | `{n} more events loaded.` |
| `timelineAllLoaded` | `data-fdy-text-timeline-all-loaded` | `All activity loaded.` |
| `timelineShownOne` | `data-fdy-text-timeline-shown-one` | `1 event shown.` |
| `timelineShown` | `data-fdy-text-timeline-shown` | `{n} events shown.` |
| `timelineEmpty` | `data-fdy-text-timeline-empty` | `No activity yet.` |
| `timelineNoMatch` | `data-fdy-text-timeline-no-match` | `Nothing matches the filter.` |

No default contains an apostrophe: the `TEXT` snapshot in `test/docs.test.mjs` reads single-quoted values.

Announcements go to one polite live region per host, the pattern the resizer uses (a repeated sentence gets `\u00a0`
appended so it is read again).

### 3.5 Errors

Each throws and names the offending event or option; nothing is dropped:

- `TypeError`: a duplicate `key`; an `at` that is not `YYYY-MM-DDTHH:mm` (seconds and a fraction allowed) or that
  carries `Z` or an offset; an item type with no chip, in either mode, when the feed has chips (§3.2);
  `filter: 'remote'` without `onFilter`; `hasMore`
  without `loadMore`.
- `RangeError`: `headingLevel` outside 2 to 6; `filter` other than `local` or `remote`; a `level` outside the four
  modifiers.

## 4. Architecture

### 4.1 Layout core: `timeline-layout`

`adapters/core/timeline-layout.js` holds one pure function, exported as `@cahyo-dimas/freeday/timeline-layout`:
`groupByDay(events)` checks every event (the §3.5 event errors) and returns the days newest first, events newest
first inside a day, ties kept in input order. The local filter needs no core function: the kit hides rendered
items by `data-type`, on every stack.

Labels and times are not in the core. The enhancer formats them, so `Intl` and the `TEXT` table live in one place
and the C# mirror only has to group. `adapters/blazor/FdyTimelineLayout.cs` mirrors it. A shared
fixture set in `test/fixtures/timeline/` (`cases.json`, `expected.json`) holds them to the same answers, as
`test/fixtures/calendar/` does for the calendar.

The raw ES5 copy is `src/freeday-timeline-layout.js` (`window.FreedayTimelineLayout`), built into `dist/` like
`freeday-calendar-layout.js`.

### 4.2 Vanilla, 4.5.0

`src/freeday-timeline.js`, global `FreedayTimeline`, included in `freeday.js`:

- `FreedayTimeline.render(el, events, opts)` draws the whole feed. Options:
  - `types` (`[{ value, label }]`; no `types`, no filter row), `filter` (`'local'` or `'remote'`), `selected`
    (default all types);
  - `onFilter(types)`, required in remote mode, returns `Promise<{ events, hasMore }>`;
  - `hasMore` and `loadMore()`, required when `hasMore` is true, returns `Promise<{ events, hasMore }>`; the kit
    appends the events;
  - `autoLoad`, `headingLevel`, `today`;
  - `renderItem(event, el)` fills an item's body instead of title and text; `renderDetails(event, el)` fills its
    `<details>`; `hasDetails(event)` decides which items get one (default: all, when `renderDetails` is given).
- `FreedayTimeline.init(el, { loadMore, onFilter })` adds the behaviour to markup another stack drew. The wrappers
  use it. It returns `{ destroy }`, or `null` for a feed inside `data-fdy-ignore`. Calling it again on the same feed
  swaps the callbacks and returns the same handle. `render` returns what `init` returns.
- `FreedayTimeline.initAll(ctx)` inits every `[data-fdy-timeline]` that has no callbacks to wait for (a local filter,
  no paging).
- Events: `{ key, at, type, title, text?, level? }`. `title` and `text` are written as text.

`src/components/timeline.css` gains the `.fdy-timeline-feed` block and `.fdy-timeline__details` /
`__summary`. Tier 2 and 3 tokens only.

### 4.3 Wrappers, 4.6.0

Each wrapper renders the markup from the layout core and calls `init`:

- **Vue** `<FdyTimeline>`: `events`, `types`, `v-model:selected`, `filter-mode`, `has-more`, `load-more`
  (`() => Promise<void>`), `filter` (`(types) => Promise<void>`), `auto-load`, `heading-level`, `today`,
  `has-details`; slots `#item="{ event }"` and `#details="{ event }"`. `load-more` and `filter` are function props,
  not emits, because the kit has to wait on the promise. The app adds the new events to its own array.
- **React** `<FdyTimeline>`: the same props, `onSelectedChange`, `renderItem`, `renderDetails`.
- **Blazor** `FdyTimeline`: `IReadOnlyList<FdyTimelineEvent> Events`, `@bind-Selected`, `LoadMore` (`Func<Task>`),
  `Filter` (`Func<IReadOnlyList<string>, Task>`), `ItemTemplate`, `DetailsTemplate`, `HasDetails`. The enhancer
  awaits the C# `Task` through a `DotNetObjectReference`, as `FreedayBlazor.sortOn` does.

## 5. Testing

Every new guard is shown red before its code exists.

- **`node --test`:** the layout core (grouping, ties, filter, every §3.5 error) against the shared fixtures; the C#
  mirror against the same fixtures in 4.6.0; the `TEXT` snapshot in `test/docs.test.mjs`; the contrast gate and the
  token rules over the new CSS.
- **Browser, real CDP input:**
  - the local filter, its empty text and the hidden empty days;
  - the remote filter's latest-wins, with promises held open by the test;
  - load more by mouse and by keyboard, with focus on the first new item;
  - a double press that sends one request;
  - a failure: the error text, `Try again`, the error thrown again, and `autoLoad` stopping;
  - `autoLoad` from a real wheel scroll;
  - `<details>` from the keyboard;
  - the announcement text for each case;
  - a framework-style re-render that leaves the kit-owned text in place.
- **4.6.0:** wrapper specs for Vue and React, `test:blazor` (bUnit), and `test:blazor-server` for an awaited `Task`.

## 6. Docs

- `COMPONENTS.md`: a new "Activity timeline" section (markup, options, text, errors) after "Timeline", and the
  typed `FdyTimeline` section in 4.6.0.
- `docs/index.html`: a demo with a filter row and load more, in Indonesian and English.
- `USAGE.md` §7b: archetype 4 points at `.fdy-timeline-feed`.
- `NEXT-UP.md` §5: feature 4 marked shipped per release.

## 7. Release

- **4.5.0 (minor):** CSS, `freeday-timeline.js`, `freeday-timeline-layout.js`, the layout core and its export,
  the vanilla docs. No app notes: nothing existing changes.
- **4.6.0 (minor):** the three wrappers, `FdyTimelineLayout.cs`, the typed docs.

## 8. Out of scope

- Oldest-first order. Add it when an app asks.
- Grouping by anything other than the day (week, month, actor).
- Infinite scroll without a button.
- Editing or deleting events from the feed. The app puts its own actions inside an item or its details.
- Live updates pushed into the feed. An app renders again with the new events.
