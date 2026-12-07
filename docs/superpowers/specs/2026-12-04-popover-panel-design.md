# Freeday: `.fdy-popover` panel and `FdyPopover` (Design Spec)

**Status:** Approved in brainstorming 2026-12-04 (layer B: enhancer + typed wrappers) · **Note:** `#129`
(consumer app, Blazor WASM) · **Branch:** `feat/popover-panel`

## 1. Problem

An app wants a small panel that opens from a button and stays open while the user changes several
choices: the avatar in the consumer app opens *English | Indonesia* and *Light | Dark*. `.fdy-menu` is the
APG menu button; activating a `menuitem` closes it, so changing language and then theme means opening it
twice. `menuitemradio` is not supported by `freeday-menu.js` (it collects `[role="menuitem"]` only, so
radio items are unreachable by keyboard), and putting non-menu controls inside `role="menu"` is wrong
ARIA anyway. `FreedayPopover.attach` positions a panel, but there is no panel surface class and no
open/close/focus behaviour, so every app writes its own surface, Escape, outside click and focus return.
The consumer app shipped a hand-positioned `role="dialog"` panel with two `.fdy-btn-group`s.

## 2. Decisions

- Non-modal **dialog** (APG dialog pattern without `aria-modal`): free content, no focus trap.
- **One behaviour, written once**, in the enhancer. The typed wrappers render the markup and call the
  enhancer's API; they never reimplement focus or keyboard handling.
- **The app owns the state.** Requests to open or close are cancelable events dispatched before anything
  changes, the kit's existing pattern (`fdy-chip-remove`, `fdy-step-before-change`). A wrapper always
  cancels them and turns them into its `open` change; the app's new `open` value is then applied.
- **Visibility belongs to the enhancer in every stack.** Wrappers render a static `hidden` and never bind
  it; only `FreedayPopover.open/close` show or hide the panel, because showing also means joining the top
  layer (`showPopover`), which removing `hidden` does not do.

## 3. Anatomy

```html
<div data-fdy-popover>
  <button class="fdy-btn fdy-btn--ghost" type="button"
          aria-haspopup="dialog" aria-expanded="false" aria-controls="prefs" aria-label="Preferences">
    <span class="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span>
  </button>
  <div class="fdy-popover fdy-popover--end" id="prefs" role="dialog" aria-labelledby="prefs-title" hidden>
    <div class="fdy-popover__header"><h2 class="fdy-popover__title" id="prefs-title">Preferences</h2></div>
    <div class="fdy-popover__section"><!-- .fdy-btn-group, aria-pressed --></div>
    <div class="fdy-popover__section"><!-- .fdy-btn-group, aria-pressed --></div>
  </div>
</div>
```

- The root `[data-fdy-popover]` holds exactly one trigger (`[aria-haspopup="dialog"]`) and one panel
  (`.fdy-popover`). The trigger must be a `<button>`.
- If the panel has no `id`, the enhancer gives it one (`fdy-popover-<n>`) and sets the trigger's
  `aria-controls`. The panel must be named: `aria-labelledby` to its title (the wrappers always render
  one) or `aria-label`.
- CSS (`src/components/popover.css`): `.fdy-popover` paints `--color-surface-raised` (plus the
  `--surface-filter` / `--surface-inset` knobs, like other raised surfaces), `--bw` border in
  `--color-border`, `--radius-lg`, `--shadow-3`. Width `min(var(--fdy-popover-w, 20rem), 100vw - 2 *
  var(--space-4))`. `__header` and `__section` pad `--space-4 --space-5`; a section after another gets a
  `--bw` top border in `--color-border-muted`. `__title` uses `--text-base` semibold, margin 0.
  `--end` aligns the panel's right edge to the trigger's (read by the enhancer, like `.fdy-menu--end`).
  Entry: a short opacity fade inside `@media (prefers-reduced-motion:no-preference)`.

## 4. Behaviour

| Action | Result |
|---|---|
| Click, Enter or Space on the trigger (closed) | Request open (reason `trigger`). If not cancelled: panel shown in the top layer, `aria-expanded="true"`, focus to the first focusable control in the panel, or to the panel itself (`tabindex="-1"`) if it has none. |
| Click on the trigger (open) | Request close (reason `trigger`). |
| Change a choice inside the panel | Nothing: the panel stays open. The app applies and persists the choice. |
| Activate an element with `data-fdy-popover-close` inside the panel | Request close (reason `close-button`). |
| Escape while focus is in the panel or on the trigger | Request close (reason `escape`). Ignored if the event is already `defaultPrevented` (an inner combo, datepicker or menu handled it). When it closes the popover it calls `preventDefault`, so an enclosing modal `<dialog>` stays open. |
| Pointer press outside the panel and the trigger | Request close (reason `outside`). The trigger and the panel are excluded, so a click on the trigger toggles once. Focus is not moved. |
| Focus leaves the root (trigger and panel together), e.g. Tab past the last control or Shift+Tab past the trigger | Request close (reason `tab`). Focus continues where it went; there is no trap. Moving between the panel and the trigger is not leaving. A `focusout` with no `relatedTarget` is ignored: pointer presses are handled by the outside rule, and Safari on macOS does not focus a clicked button, so treating it as leaving would close the panel and let the same click reopen it. |
| Another popover opens with no press or focus leaving this one (from code, or through a wrapper) | Request close of this one (reason `other-opened`). Only one popover is open at a time unless the app cancels. A press on another popover's trigger is a press outside this one, so that case closes it with reason `outside`. |
| Scroll or resize while open | `FreedayPopover` repositions and flips above when there is no room below (existing behaviour). |
| Trigger `disabled` | Nothing happens. |
| Root removed from the DOM while open | Document-level listeners are removed (checked on the next event and on `close`). |

**Focus on close, one rule:** when the panel closes, if focus is inside the panel, it moves to the
trigger; otherwise focus is left alone. This covers Escape, the close button and a close the app
initiates (focus was inside), and outside click and Tab (focus already moved).

## 5. Events and API (`dist/freeday-popover.js`, extended)

`attach(panel, trigger, opts)` is unchanged; menu, combo, datepicker, timepicker, cascade and
autocomplete keep using it. Added:

- Auto-init of `[data-fdy-popover]` on DOMContentLoaded, and `FreedayPopover.initAll(ctx)` (root
  included, like every enhancer). `[data-fdy-ignore]` stops this automatic hydration only.
- `FreedayPopover.init(root)` binds one root explicitly and returns whether it found a trigger and a
  panel. It works inside an ignored subtree, so a typed `FdyPopover` inside the Vue/React `FdyDrawer`
  (whose root carries `data-fdy-ignore`) still works; it stamps `data-fdy-popover-ready` only outside
  an ignored subtree, so the unhydrated-markup warning stays quiet for every bound root it checks.
- `FreedayPopover.open(root)` and `FreedayPopover.close(root)`: apply the state, dispatch nothing. They are
  the app's decision. `open` binds the root first (as `init`) and throws a `TypeError` naming the missing
  part when there is no trigger or panel. `open` moves focus into the panel as in §4.
- Events on the root, `bubbles: true, cancelable: true`, dispatched before anything changes:
  `fdy-popover-open` (`detail: { reason: 'trigger' }`) and `fdy-popover-close`
  (`detail: { reason: 'trigger' | 'close-button' | 'escape' | 'outside' | 'tab' | 'other-opened' }`).
  Not cancelled: the enhancer applies it. Cancelled: nothing changes.
- Without the Popover API (support floor: iOS 15) `attach` already falls back to toggling `[hidden]`
  over the panel's own `position:absolute` CSS; `.fdy-popover` sets `position:absolute; top: calc(100% +
  var(--space-1))` and `right:0` under `--end`, on the root, which the stylesheet makes `position:relative; display:inline-block` through
  `:where([data-fdy-popover])` (zero specificity, so an app can override it). It can be clipped by an
  `overflow` ancestor there; documented.

## 6. Typed wrappers: `FdyPopover`

Same name, same shape in three stacks. Each renders the markup of §3 with generated ids, renders the
panel with a static `hidden`, initialises the root once after mount, listens for both events, always
cancels them and reports the requested state, and calls `FreedayPopover.open/close` when `open` changes.

| | Vue | React | Blazor |
|---|---|---|---|
| State | `v-model:open` (`open` prop, `update:open`) | `open` + `onOpenChange(open: boolean)` | `@bind-Open` (`Open`, `OpenChanged`) |
| Trigger content | slot `trigger` | `trigger: ReactNode` | `TriggerContent` |
| Trigger name | `triggerLabel?: string` (aria-label) | same | `TriggerLabel` |
| Trigger class | `triggerClass?: string`, default `fdy-btn fdy-btn--ghost` | same | `TriggerClass` |
| Panel title (required) | `title: string` | `title: ReactNode` | `Title` (string) |
| Alignment | `align?: 'start' \| 'end'` | same | `Align` (`"start"` / `"end"`, a string like `FdyDrawer.Side`) |
| Content | default slot | `children` | `ChildContent` |

- Wrappers expose the boolean only. `reason` stays on the DOM event for vanilla apps; the focus rule
  in §4 does not depend on it, so nothing is lost.
- A close button inside the content is any element with `data-fdy-popover-close`; no extra prop.
- Unmount while open: the wrapper closes the panel through `FreedayPopover.close` and removes its
  listeners.
- **Blazor bridge:** `FreedayBlazor.on` forwards events to .NET asynchronously, too late to
  `preventDefault`. Add `FreedayBlazor.popoverOn(root, dotNetRef, method)` (like `sortOn` / `boardOn`):
  it cancels both events synchronously in JS and invokes the .NET method with the requested `bool`;
  `FreedayBlazor.off(token)` removes it. `FdyPopover.razor` / `.razor.cs` (code-behind, typed
  parameters) wires it in `OnAfterRenderAsync(firstRender)`, calls `FreedayPopover.open/close` through
  `JS.InvokeVoidAsync` when `Open` changes after render, and implements `IAsyncDisposable`.
- Exports: `adapters/vue/index.js` + `index.d.ts`, `adapters/react/index.js` + `index.d.ts`, the
  Blazor RCL. The existing wrapper import and parity scanners cover the names.

## 7. Out of scope

A bottom-sheet form on phones (the panel stays anchored; its width is clamped), opening on hover, nested
popovers, and an uncontrolled wrapper mode.

## 8. Tests

- `browser/popover.mjs` + `browser/fixtures/vanilla-popover.html`: one test per row of §4 with real
  keyboard and pointer input through the harness; the focus-on-close rule in each closing path; every
  `reason`; a cancelled `fdy-popover-close` leaves the panel open; Escape inside an open
  `.fdy-combo`/datepicker in the panel closes only that control; Escape on a popover inside an open modal
  `<dialog>` leaves the dialog open; an id is generated when missing; and a run with
  `HTMLElement.prototype.showPopover` deleted before the kit loads, where the panel still opens, closes
  and returns focus through `[hidden]`.
- Vue and React through `browser/adapter.mjs`'s `buildEntries` pattern: clicking the trigger reports
  `true`; an app that keeps `open` false keeps the panel closed; Escape reports `false` and focus returns
  to the trigger once the app accepts; setting `open` from code opens and closes; unmount while open
  leaves no document listener (a later outside click throws nothing and dispatches nothing).
- Blazor: bUnit `test/blazor/FdyPopoverTests.cs` (trigger and panel ARIA, generated ids,
  `TriggerLabel`, `Title`, static `hidden`); one case in `browser/blazor-server.mjs` on the real runtime:
  click opens through `OpenChanged(true)`, Escape closes through `OpenChanged(false)`.
- Existing gates cover the rest: support floor (`test/baseline.test.mjs`, no `:has()`, popover features
  only in JS), wrapper imports and parity, COMPONENTS.md coverage. No new contrast pairs: the surface uses
  tokens already gated.

## 9. Docs

- `COMPONENTS.md`: a Popover section with the markup, the a11y contract (role, `aria-haspopup="dialog"`,
  `aria-expanded`, `aria-controls`, naming, keyboard table), the events and reasons, the cancel contract,
  the `[hidden]` fallback and its clipping limit, and the three wrapper APIs.
- `USAGE.md`: when to use which overlay. Choices changed several times: popover. One action and done:
  menu. Navigation or a long form: drawer. A blocking decision: modal.
- Canonical spec `docs/superpowers/specs/2026-07-21-freeday-ui-kit-design.md` §11.3: a Popover row.
- `docs/integrations.md`: `FdyPopover` usage per stack, next to the drawer.
- `docs/index.html`: a preferences demo (language + theme) with its English translation entries.
- `CHANGELOG.md` `[Unreleased]`: `#129` under Added; "Untuk app": the consumer app's hand-built
  `role="dialog"` panel can become `FdyPopover`. The intro sentence that says the preferences note is
  still open is updated.
- `improvement-notes/…-129-…`: status line (not committed).
- Release: a minor version, decided at release together with the rest of `[Unreleased]`.
