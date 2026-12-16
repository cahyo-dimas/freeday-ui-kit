# Freeday 4.6.0: activity timeline wrappers

Typed `FdyTimeline` for Vue, React and Blazor over the vanilla activity timeline that shipped in 4.5.0
(`docs/superpowers/specs/2026-12-15-activity-timeline-design.md`, called "the 4.5.0 spec" below). The 4.5.0 spec
§4.3 sketched the wrappers. This spec settles what the final review of the 4.5.0 branch left open (`NEXT-UP.md` §5,
"Timeline aktivitas, keputusan yang ditunda"), changes the vanilla path where those decisions need it, and defines the
release. 4.6.0 also carries the resizer work already on `main`.

## 1. Why

The kit ships a typed component for every interactive feature in all three stacks. The timeline has only the
vanilla path. Four items were deferred to "before the 4.6.0 wrappers":

1. Whether each day is a landmark region. Owner decision: **no** (§2.1).
2. What a chip press does while a request is pending, on markup an app draws. Owner decision: **chips are off
   during load more, and remote filters get an `AbortSignal`** (§2.2, §2.3).
3. Whether the two animation frames in `settle` are enough under Blazor Server latency. Decision: the wrapper
   guarantees the DOM is drawn before its promise resolves, and a Blazor Server test proves it (§2.5, §3.4).
4. The error paths around `paint` (§2.4).

The `LOCALE` item (a page that switches `lang` without reloading) keeps its own trigger and is out of scope.

## 2. Changes to the vanilla path

These apply to every stack, because the wrappers run the same enhancer.

### 2.1 Days are not landmarks

`freeday-timeline.js` stops setting `aria-labelledby` on `.fdy-timeline-feed__day`, and stops writing the prefixed id on
the day heading that only that attribute read. A named `<section>` is a `region` landmark, so a feed of sixty days put
sixty entries in a screen reader's landmark list, next to `nav`, `main` and `search`. A day stays a `<section>` with
its heading (`h2` to `h6` from `data-heading-level`), so heading navigation still reaches every day. An app that wants
the whole feed as one landmark wraps it in its own named region.

This changes 4.5.0 output. CHANGELOG says so in its notes for apps.

### 2.2 Chips are off during load more

While a `loadMore()` promise is pending, every chip in the feed's filter row carries `aria-disabled="true"`. The kit
removes it when the promise settles, on success and on failure. A press on such a chip changes nothing.

`aria-disabled` keeps the chip focusable, so a reader whose focus sits on a chip when an automatic load starts keeps
it there; `disabled` would drop focus to `<body>`.

`freeday-chip.js` gains the general rule: a press (click, Space, Enter) on a `.fdy-chip--choice` or
`.fdy-chip--filter` with `aria-disabled="true"` changes nothing and fires no `fdy-chip-change`. `chip.css` already
draws that state.

Local mode is included, so the rule is the same in both modes.

### 2.3 Remote filters get an `AbortSignal`

- `onFilter(types, signal)`: the second argument is new, so an app that ignores it keeps working.
- A chip change while an earlier remote filter is pending aborts the earlier call's signal, and the latest change
  still wins (4.5.0 spec §3.2).
- `destroy()` aborts the pending call's signal.
- When a call the kit aborted rejects with an error whose `name` is `AbortError`, the kit drops it: no error text,
  no announcement, not thrown again. The abort was the kit's own request. Any other rejection, aborted or not, is
  shown when current and is always thrown again, as in 4.5.0.
- `loadMore()` gets no signal: chips are off while it runs (§2.2), so nothing can overtake it.

### 2.4 Error paths

- `check(root, s)` runs before `loading` or `filtering` is set, so markup that fails the check throws without leaving
  the feed busy.
- In the rejection handlers, the app's error is the one thrown again. If `paint` throws there (broken markup), the kit
  reports that error with `console.error` and still throws the app's error, which is never replaced by a markup
  `TypeError`. The announcement is made before `paint`'s error can stop it.

### 2.5 `settle` stays

`settle` keeps its two animation frames for markup another stack draws (htmx, server templates). The wrappers do not
rely on it: each resolves the promise it hands the kit only after its framework has drawn the answer (§3), so the
two frames run over a DOM that is already final.

## 3. Wrappers

Each wrapper draws the feed markup from the layout core (`groupByDay`), exactly as the 4.5.0 spec §2 shows, then
calls `FreedayTimeline.init(el, { loadMore, onFilter })`, and `destroy()` on unmount. Kit-owned elements are drawn
empty (the day label, each time, each summary, the empty and error text, the load button), so a framework re-render
never erases what the kit wrote. Text overrides (`data-fdy-text-timeline-*`) pass through to the feed root the way
`FdyCalendar` passes them in each stack.

Events are generic over the core's type, so templates get the app's own objects with any extra fields.

`loadMore` and `filter` are function props, not emits, because the kit waits on the promise. The app adds or
replaces events in its own array before its promise resolves. `selected` changes only when a selection is applied
(the kit's `fdy-timeline-filter`); after a failed remote filter it still holds the old selection and the chips render
from it.

### 3.1 Vue `<FdyTimeline>`

`adapters/vue/components/FdyTimeline.vue`, generic `T extends FdyTimelineEvent`.

| Prop | Type | Markup |
|---|---|---|
| `events` | `ReadonlyArray<T>` | the days and items |
| `types` | `ReadonlyArray<{ value: string; label: string }>` | the chip row; none, no row |
| `selected` (`v-model:selected`) | `ReadonlyArray<string>` | each chip's `aria-pressed`; default all types |
| `filterMode` | `'local' \| 'remote'` | `data-filter` |
| `hasMore` | `boolean` | `data-has-more` |
| `loadMore` | `() => Promise<void>` | the kit's `loadMore` |
| `filter` | `(types: string[], signal: AbortSignal) => Promise<void>` | the kit's `onFilter` |
| `autoLoad` | `boolean` | `data-auto-load` |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `data-heading-level` |
| `today` | `string` | `data-today` |
| `hasDetails` | `(event: T) => boolean` | which items get `<details>`; default all when `#details` is given |

Slots: `#item="{ event }"` replaces the title and text; `#details="{ event }"` fills `<details>`. Emits
`update:selected`. The function handed to the kit awaits the app's function, then `nextTick()`, then resolves.

### 3.2 React `<FdyTimeline>`

`adapters/react/components/FdyTimeline.tsx`, generic `T extends FdyTimelineEvent`. The same props, with
`onSelectedChange(types)`, `renderItem(event)` and `renderDetails(event)` in place of the model and the slots.

The function handed to the kit awaits the app's function, then forces one commit (a local state tick) and waits for a
`useLayoutEffect` that runs after every commit and releases the waiting resolvers. Forcing the commit means a load
that brought no events still resolves.

### 3.3 Blazor `FdyTimeline<TEvent>`

`adapters/blazor/FdyTimeline.razor` and `.razor.cs`, `where TEvent : FdyTimelineEvent`.

- Types in `adapters/blazor/FdyTimelineTypes.cs`:
  - `public record FdyTimelineEvent(string Key, string At, string Type, string Title)` with init-only `Text`
    (`string?`) and `Level` (`FdyTimelineLevel?`). It is not sealed, so an app's record can inherit it.
  - `enum FdyTimelineLevel { Success, Warning, Danger, Muted }`.
  - `sealed record FdyTimelineType(string Value, string Label)`.
  - `sealed record FdyTimelineFilterRequest(IReadOnlyList<string> Types, CancellationToken Cancellation)`, the
    argument of `Filter`.
- Parameters:

| Parameter | Type |
|---|---|
| `Events` | `IReadOnlyList<TEvent>` |
| `Types` | `IReadOnlyList<FdyTimelineType>?` |
| `Selected`, `SelectedChanged` (`@bind-Selected`) | `IReadOnlyList<string>?`; `null` means every type |
| `FilterMode` | `FdyTimelineFilterMode` (`Local`, `Remote`) |
| `HasMore` | `bool` |
| `LoadMore` | `EventCallback` |
| `Filter` | `EventCallback<FdyTimelineFilterRequest>` |
| `AutoLoad` | `bool` |
| `HeadingLevel` | `int`, default 3 |
| `Today` | `string?` |
| `ItemTemplate`, `DetailsTemplate` | `RenderFragment<TEvent>?` |
| `HasDetails` | `Func<TEvent, bool>?` |
| `AdditionalAttributes` | captured, onto the root |

- `adapters/blazor/FdyTimelineLayout.cs` mirrors `groupByDay`, with the exception types `FdyCalendarLayout` uses for
  the core's `TypeError` and `RangeError`.
- `FreedayBlazor.timelineOn(root, dotNetRef, hasLoadMore, hasFilter)` in `freeday-blazor.js` calls `init` with
  functions that invoke `[JSInvokable]` methods. The callbacks are `EventCallback`s because a plain `Func<Task>` does
  not re-render the page that owns the events: an `EventCallback` re-renders its receiver when its task completes,
  and the `[JSInvokable]` method returns after that. The render batch goes out before the method's result, under
  Server on the circuit too, so the DOM is in place when the kit counts new events. No `TaskCompletionSource` is
  needed.
- Each remote filter call gets an id. When the kit aborts its signal, `timelineOn` calls `HandleCancelFilter(id)`,
  which cancels that call's `CancellationTokenSource`.

### 3.4 Errors

The wrappers throw what the vanilla path throws (4.5.0 spec §3.5): the layout core rejects bad events, and `init`
rejects `hasMore` without `loadMore` and remote mode without `filter`. Nothing is dropped.

## 4. Testing

Every new guard is seen red before its code exists, or under a named mutation for a guard over existing behaviour.
Interaction tests use real CDP input.

- **`node --test`:** `FdyTimelineLayout.cs` against the shared `test/fixtures/timeline/` cases (through the Blazor
  suite); `test/wrapper-imports.test.mjs` with the new wrappers; the `TEXT` snapshot is unchanged (no new strings).
- **`browser/timeline.mjs`** (vanilla):
  - days carry no `aria-labelledby` and no region role;
  - chips are `aria-disabled` during load more, a press changes nothing, and they come back on success and on failure;
  - a second remote change aborts the first signal, its `AbortError` shows no error text, and a non-abort rejection
    still shows and is thrown;
  - `destroy()` aborts a pending remote filter;
  - broken markup does not leave the feed busy, and the app's error is not replaced by a markup error.
- **`freeday-chip.js`:** an `aria-disabled` chip ignores a click, Space and Enter, and fires no `fdy-chip-change`.
- **`browser/timeline-wrappers.mjs`** (Vue and React, the pattern of `calendar-wrappers.mjs`):
  - render, slots or render props, and `selected` round trips;
  - load more by a real click puts focus on the first new item and announces the right count, which proves the
    promise resolved after the DOM was drawn; a load that brings nothing still resolves;
  - remote filters in a row, with the signal aborted;
  - kit-owned text survives a framework re-render.
- **Blazor:**
  - bUnit `test/blazor/FdyTimelineTests.cs`: markup, templates, `@bind-Selected`, the errors, the layout mirror;
  - `browser/blazor-server.mjs`: load more under real Server puts focus on the first new item and announces the right
    count (the NEXT-UP §5 doubt), and a remote filter overtaken by another cancels its `CancellationToken`.
- **Full gate:** `node --test`, `npm run test:browser` with 0 skipped, Blazor with no warnings,
  `npm run test:blazor-server`.

## 5. Docs

- `COMPONENTS.md`:
  - the Activity timeline section: no day landmarks, chips off during load more, `onFilter(types, signal)`;
  - a typed `FdyTimeline` section for the three stacks, with the Blazor parameter table.
- The header comment of `freeday-timeline.js`.
- `docs/index.html`: wrapper usage in the timeline section, in Indonesian and English.
- `NEXT-UP.md` §5: feature 4 marked done, the three deferred decisions and the error path item closed, `LOCALE`
  left open.

## 6. Release: 4.6.0 (minor)

- The three wrappers, `FdyTimelineTypes.cs`, `FdyTimelineLayout.cs`, `timelineOn`.
- The vanilla changes in §2.
- The resizer work on `main`: the `--fdy-resizer-ring` knob, the `[data-lifted]` look, the Blazor lift text
  parameters, and the look tests.
- CHANGELOG notes for apps: days are no longer landmarks; chips are off during load more; a lifted resizer handle now
  paints the focus look. It does not claim that a tap leaves `:focus-visible` off: in Chrome the lift's `focus()`
  lights it.
- Every public version reference is updated, the Pages site included. Tag and publish only through
  `git tag -a v4.6.0` and a push, after the owner's go-ahead.

## 7. Out of scope

- `LOCALE` read once at load (its own NEXT-UP trigger).
- Oldest-first order.
- An `AbortSignal` for `loadMore`.
