# Freeday 4.4.0: resizing without a drag (WCAG 2.5.7), one resizer primitive

Status: design agreed with the owner 2026-12-14. Source: the `NEXT-UP.md` §2 resizer row, after 4.3.0 gave both
handles a 24px hit area (2.5.8). New behaviour and three text keys, so the release is a minor.

## 1. Why

WCAG 2.2 SC 2.5.7 (Dragging Movements, AA): anything a drag does must also be possible with a single pointer and
no drag. Today the sidebar handle (`.fdy-app__resizer`) and the pane handle (`.fdy-resizer`) change size only by
dragging. The arrow keys do not count, because 2.5.7 is about a pointer, and a double-click only goes back to the
default size.

The kit already answers 2.5.7 elsewhere with "lift, then drop": the event calendar (3.39.0) and sortable lists lift
an item with a tap or a key and drop it with a tap on the target. The resizer follows the same model.

The two handles also carry their own copies of the same rules. `freeday-app-shell.js` and `adapters/core/app-shell.js`
implement drag, keys and double-click for the sidebar; `freeday-resizer.js` and `adapters/core/resizer.js` do it
again for panes. `NEXT-UP.md` set the trigger for merging them as "the third behaviour change that has to land on
both handles". This is that change, so the shell handle moves onto the primitive first and the new behaviour is
written once per path.

## 2. Interaction contract

A new state, **lifted**, marked by `data-lifted` on the handle (the calendar marks its root the same way).

| From | Action | Result |
|---|---|---|
| Idle | Press and move | A drag, as today. No lift. |
| Idle | Click or tap without moving | **Lifted.** The line and band paint as during a drag, focus moves to the handle, and the live region says the `resize-lifted` text. |
| Lifted, mouse | Pointer moves with no button held | The size follows the pointer live, as a drag does, clamped to the bounds. `aria-valuenow` follows. |
| Lifted | Press anywhere except the handle | **Placed.** The edge goes to the pointer's position on the handle's axis, clamped. One report (`fdy-resize`, `fdy-app-resize`, `onChange`) when the size changed, none when it did not. The press is swallowed: capture-phase `pointerdown` with `preventDefault`, and the `click` that follows is stopped, so a link or button under it does not fire. The live region says `resize-placed`. |
| Lifted | Press on the handle | **Cancelled.** The size goes back to its value at the lift, with no report. The live region says `resize-cancelled`. |
| Lifted | Escape, Tab, or focus leaving the handle | Cancelled, as above. |
| Lifted | Arrow, Home or End | Steps as today and reports. The lift ends at the new size. |
| Idle | Double-click | Back to the default size, as today. The first click lifts, the second press lands on the handle and cancels, then `dblclick` resets. The net result and the single `null` report are unchanged. |
| Lifted | The handle is removed or hidden (nav collapsed, overlay mode) | Cancelled without an announcement, and the document listeners are removed. |

A touch screen has no hover, so a tap lifts and the next tap places.

Not in this design:

- No event for the lift itself, and no veto on a position: the min and max bounds are the only rule.
- No ghost line separate from the live size. A drag writes the size live, so the preview and the result are the
  same thing.
- No lift from Enter or Space. The keys already satisfy the keyboard criteria, and Enter on the shell belongs to the
  nav toggle.
- No document cursor change for a lifted pane handle. The shell gets `col-resize` through `fdy-app--resizing`
  (§3.1); a pane handle changes only its own cursor. Add it when an app asks.

### 2.1 Text

Three keys join the resizer's `TEXT` table, English by default, overridable with `data-fdy-text-<key>` on the handle
or any ancestor, as every enhancer string is:

| Key | Default |
|---|---|
| `resize-lifted` | `Click where the edge should go, or press Escape to cancel.` |
| `resize-placed` | `Size {px} pixels.` |
| `resize-cancelled` | `Resize cancelled.` |

The live region is a visually hidden `aria-live="polite"` element marked `data-fdy-live="resizer"`, one per host
(`dialog[open]` or `<body>`), created on first use. This is the pattern `freeday-sortable.js` uses; there is no
shared announcer and this design does not add one.

## 3. Architecture

Two implementations of the handle rules instead of four: the raw primitive (`src/freeday-resizer.js`) and the core
primitive (`adapters/core/resizer.js`). That is the split every other component has, and
`browser/resizer-wrappers.mjs` keeps the two equal. Both handles are built on them.

### 3.1 The primitive takes two new options

On both paths:

- `measure()` returns the current size in px. The default is the pane's border box along the axis. The shell passes
  its probe of `--fdy-app-sidebar-w`, because the sidebar's own box is 0 wide while collapsed and mid-transition
  after a key.
- `onActive(on)` is called when a drag or a lift starts (`true`) and ends (`false`). The shell uses it to toggle
  `fdy-app--resizing` on the root, which its CSS needs: no sidebar transition, `user-select:none` and the
  `col-resize` cursor across the app. The pane handle keeps toggling `fdy-resizer--resizing` on itself.

The lifted state, its document listeners and the announcements live in the primitive.

The write target does not change for the shell: its handle is a direct child of `.fdy-app`, so "the handle's parent"
is the root, and the property is `--fdy-app-sidebar-w`.

### 3.2 Raw path

- `freeday-resizer.js` exposes `FreedayResizer.bindHandle(handle, options)`. It is internal, for
  `freeday-app-shell.js`, and not documented in `COMPONENTS.md`.
- `freeday-app-shell.js` drops its own pointer, key and double-click code and calls `bindHandle`, with `measure`,
  `onActive`, the bounds from `data-fdy-app-sidebar-min`/`-max` and its existing `fdy-app-resize` report.
- The shell looks `FreedayResizer` up when it binds, as `freeday-board.js` looks up `FreedaySortable`. When it is
  missing, the shell throws a `TypeError` that names the file:
  `FreedayAppShell needs freeday-resizer.js for data-fdy-app-resizable: load freeday.js, or freeday-resizer.js.`
- Listeners move from delegation on the root to the handle element. When a framework replaces the handle element on
  a re-render (Blazor), the shell binds the new element: its existing lookup of `:scope > .fdy-app__resizer` is
  where the check goes. The plan confirms where the shell already re-reads its parts.

Effect on apps: an app that loads `freeday-app-shell.js` file by file with `data-fdy-app-resizable` must also load
`freeday-resizer.js`. An app that loads `freeday.js`, the documented path for vanilla and Blazor, sees no change.

### 3.3 Core path

- `RESIZE_STEP`, `SIDEBAR_MIN`, `SIDEBAR_MAX` and `clampWidth` move from `app-shell.js` to `resizer.js`, which today
  imports them the other way. `app-shell.js` imports them back and re-exports them, so
  `@cahyo-dimas/freeday/app-shell` keeps its exports and their types.
- `bindResizer` in `app-shell.js` becomes a thin call to `bindPaneResizer`. `FdyAppShell` in Vue and React does not
  change.
- The core reads `data-fdy-text-*` from the handle or its ancestors with the same lookup as the raw path.
  `FdyResizer` React gains the index signature `` [text: `data-fdy-text-${string}`]: string | undefined `` that
  `FdyCalendar` has and spreads those props on the handle. Vue passes them through as attributes already.

### 3.4 Blazor

`FdyAppShell` and `FdyResizer` in Blazor bind the raw enhancers, so they follow without C# changes. The risk is the
handle element replaced on a re-render (§3.2), which `browser/blazor-server.mjs` covers.

### 3.5 CSS

`[data-lifted]` paints as the dragging state does:

- `.fdy-resizer[data-lifted]::after` and `::before` join the `:hover`, `:focus-visible` and `--resizing` rules in
  `resizer.css`.
- `.fdy-app__resizer[data-lifted]::after` and `::before` join the same rules in `app-shell.css`.

No new tokens and no new knobs.

## 4. Testing

Every interaction is driven with trusted CDP input through `browser/harness.mjs` (`NEXT-UP.md` §8 rule 3), and
every new guard is shown red by a mutation before it is trusted (rule 4).

- `browser/resizer.mjs`, raw path:
  - a click with no move lifts: `data-lifted` is set and the live region holds the `resize-lifted` text;
  - a mouse move while lifted writes the size live;
  - a press elsewhere places: the size equals the clamped pointer position, `fdy-resize` fires once, and a button
    under the press counts no `click`. The click count is asserted together with the changed size, because
    "nothing happened" alone is also the state before the press (rule 5);
  - a press on the handle, Escape, and Tab each cancel: the size is back to the lift value and nothing reports;
  - an arrow while lifted steps, reports, and ends the lift;
  - a double-click still resets with one `null` report;
  - a touch tap lifts and a second tap places (`Input.dispatchTouchEvent`).
- `browser/shell-resize.mjs`: the same core cases on the sidebar handle; collapsing the nav while lifted cancels;
  a shell page without `freeday-resizer.js` throws the `TypeError` above.
- `browser/resizer-wrappers.mjs` and `browser/shell-resize-wrappers.mjs`: lift, place and cancel in Vue and React,
  with the same assertions as the raw path.
- `browser/blazor-server.mjs`: one lift and place on the Blazor shell.
- Unchanged and still green: every existing drag, key, double-click, look and 24px hit-area test for both handles.
  That is the evidence the merge changed no old behaviour.

## 5. Docs

- `COMPONENTS.md`, Pane resizer and App shell: the lift and place contract, the three text keys, and the
  `freeday-resizer.js` dependency for file-by-file loading.
- `docs/index.html`: one sentence in the resizer demo.
- `NEXT-UP.md`: close the row "Pegangan sidebar shell belum memakai primitif `.fdy-resizer`"; the resizer row keeps
  only `aria-valuetext` and re-clamping on a changed `min`/`max`.
- `CHANGELOG.md` "Untuk app": the file-by-file dependency.

## 6. Out of scope

- `aria-valuetext` on either handle.
- Re-clamping a stored size when `sidebarMin`/`Max` or `min`/`max` change.
- A document cursor for a lifted pane handle.
