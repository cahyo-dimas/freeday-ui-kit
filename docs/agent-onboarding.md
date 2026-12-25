# Freeday — AI agent onboarding

For **a coding agent working in a project that consumes Freeday** (Claude Code, Codex, Cursor,
Copilot…). No model has Freeday in its training data, so an agent that is merely told "use Freeday"
will invent class names or silently fall back to Bootstrap/Tailwind conventions. This file is the
fix: paste the block below into the consuming project's agent instruction file, once.

> Working on **the kit itself**, not a consuming app? That's [`../CLAUDE.md`](../CLAUDE.md). This
> file is about *using* the published package.

---

## 1. Paste this into your project's agent instructions

Into `CLAUDE.md` (Claude Code) / `AGENTS.md` (Codex, others) / `.github/copilot-instructions.md` at
the **root of the consuming project**:

```markdown
## UI: Freeday design system (@cahyo-dimas/freeday)

This project's components and tokens come from Freeday: a **token-driven CSS kit** (`fdy-*` classes
on plain markup) with **typed components for Vue, React and Blazor** layered on top. How the app
looks (type, shape, depth, palette, neutral, and the shape of each screen) is decided for this app,
inside the contract in `USAGE.md` §0. Most of the kit is
markup + classes; the interactive components listed below also ship a typed wrapper, and in those three stacks
the wrapper is the correct way to use them.

**0. First decide which entry point this project uses. This is not an optimisation. Get it wrong
and the code looks correct and fails later.**

| This project's stack | Import the typed wrappers from | Binding |
|---|---|---|
| Vue 3 | `@cahyo-dimas/freeday/vue` | `v-model` |
| React 18/19 | `@cahyo-dimas/freeday/react` | `value` + `onChange` |
| Blazor (net8.0) | `@using Freeday.Blazor` (RCL) | `@bind-Value` |
| Static HTML, Svelte, server-rendered templates… | no wrapper: raw markup + the enhancer script | `fdy-*` DOM events |

The typed wrappers: **FdyCombo · FdyDatepicker · FdyMonthpicker · FdyDateRange · FdyTimepicker ·
FdyAutocomplete · FdyCascade · FdyCfl · FdyChart · FdyKanban · FdyCalendar · FdyTimeline · FdyTable · FdyModal · FdyDrawer · FdyPopover · FdyMenu · FdyResizer · FdyAppShell**. In
Vue/React/Blazor, **never hand-write the raw markup + enhancer for any of these.** The raw path *appears* to work: the enhancer auto-initialises
once on `DOMContentLoaded` and the first render is correct. Then it fails quietly: DOM your framework
renders later is never hydrated, and the widget's state lives in the DOM instead of in your
framework's state.

Everything else is the same in every stack: plain `fdy-*` markup (button, card, badge, alert,
table markup, layout…). For the *other* interactive components (chips, stepper, input mask, file
upload, tree, tabs, split button, rating, slider, form validation, carousel, datetimepicker) there is no
wrapper, use the raw markup and hydrate it:

- **Vue / React:** `useFreeday(rootRef)` from the same import path, plus `import '@cahyo-dimas/freeday'`
  once at app entry to register the enhancers. (The typed wrappers do **not** need this: they
  are native Vue/React implementations of the same markup, not wrappers over the enhancer. The
  exceptions are `FdyChart`, `FdyKanban`, `FdyCalendar`, `FdyTimeline`, `FdyPopover` and `FdyMenu`, which run on the
  enhancers and draw or move nothing without that import.)
- **Blazor:** `FreedayBlazor.initAll` interop. (Here the typed components *are* thin wrappers over
  the enhancers, so the enhancer script is always required.)

**Before writing or editing any markup/CSS, read these (they ship inside the package):**
- `node_modules/@cahyo-dimas/freeday/COMPONENTS.md` lists every class that exists, with minimal markup
  skeletons, enhancer hooks and the a11y contract per component. **The class list is closed:
  if a class is not in that file, it does not exist. Do not invent one.**
- `node_modules/@cahyo-dimas/freeday/USAGE.md` is the doctrine: which token/role/shadow to use when.
- `node_modules/@cahyo-dimas/freeday/docs/reference-screen.html` is one complete screen, assembled
  the intended way. Copy this structure for a new screen.
- `node_modules/@cahyo-dimas/freeday/docs/screen-states.md` lists the screens and states an app
  needs beyond its ideal screens: 404/403/session expired, the three kinds of empty, loading, load
  error, action feedback, account flows. **Starting a new app, build these with the first screens.**
- Before designing a screen's identity, check `node_modules/@cahyo-dimas/freeday/presets/README.md`
  for a preset that fits. A preset is a complete screen with its brief and `identity.css` filled in,
  in vanilla, Vue, React and Blazor, to copy rather than import. The first is `ledger`.
- **Starting a new app, decide the look before the first screen.** Write the design brief from
  `USAGE.md` §0 into this project's `DESIGN.md`, then `app.identity.css` from the template beside
  it, then set `data-primary`, `data-neutral`, `data-style`, the app's default `data-density` and the default theme on
  `<html>`. Keeping a default is allowed when the brief says why. Then pick each screen's
  archetype from `USAGE.md` §7b before writing its markup, and lay out phone screens by `USAGE.md` §8.

**Non-negotiables:**
1. No raw hex or px in app CSS. Use tokens: `var(--color-primary)`, `var(--space-4)` (4px scale),
   `var(--radius-md)`, `var(--shadow-1)`, `var(--dur-base)`. The one exception is `app.identity.css`,
   which gives the tokens listed in `USAGE.md` §0 their literal values. Overriding anything else takes the app outside the kit's guarantee (§0): prefer the sanctioned attribute, such as `data-density="touch"` or `data-primary-fill="deep"`, when one exists.
2. Components only touch semantic tokens (`--color-*`), never the primitive ramp (`--azure-600`).
3. `.fdy-btn` is already the primary action. `--primary` exists only together with `--ghost`, for an accent
   outline. One solid button per screen; everything else is `--ghost` or `--text`.
4. Three title roles only: `.fdy-title-page` (one `<h1>`; `<h2>` inside `.fdy-app`, whose topbar title
   is the `<h1>` and names the current page) / `.fdy-title-section` / `.fdy-title-card`.
   Never reuse a card title as a page title.
5. Assemble from the frame down: `.fdy-app` → `.fdy-page` → `.fdy-page-section` → components.
6. Form errors: `aria-invalid="true"` + `aria-describedby` → a `.fdy-help.fdy-help--error`.
   Icon-only buttons need `aria-label`. Status is never colour-only.
7. Interactive components need their enhancer script loaded (see the table in COMPONENTS.md); in an
   SPA, re-hydrate dynamic DOM with `useFreeday` / `FreedayBlazor.initAll`. This applies to the
   components **without** a typed wrapper. For the ones listed in step 0, use the wrapper instead.
8. Freeday owns components + tokens, **not layout**. Grids/stacks/one-off gaps come from our own
   layout layer. Build its theme on `var(--space-N)` so both systems stay in step. Each screen's
   shape comes from the archetype table in `USAGE.md` §7b. Screens do not all open with a stats
   row, a page is not a grid of identical cards, and an app with a few destinations puts a
   horizontal `.fdy-nav` in the app bar instead of a sidebar.
9. The enhancers render their own English UI strings (pager, filter dialog, validation). Never
   hand-translate one by rewriting the enhancer's nodes — set `data-fdy-text-<key>` on the
   component root, and `<html lang>` (or a region's own `lang`) for date names. Keys are in COMPONENTS.md.
```

Adjust the paths if the package lives somewhere else (a workspace, a vendored copy, `wwwroot/` for
Blazor). Then verify the agent can actually read those files. An agent that can't open
`node_modules` will keep guessing.

## 2. What ships in the package

| File | What it answers |
|---|---|
| `COMPONENTS.md` | The complete class surface: what exists, its modifiers, minimal markup, a11y. Also the typed wrappers' props — one `### Props — <FdyX>` table each, and the `FdyTableColumn` fields. |
| `USAGE.md` | The doctrine: which token/role/shadow/emphasis to use when. |
| `docs/getting-started.md` | Install + import + theme, per stack (Static HTML · Vue · React · Blazor). |
| `docs/integrations.md` | How to bridge third-party libraries (validation, charts, dates, i18n…). |
| `docs/reference-screen.html` | A full screen assembled from the shell down. Open it in a browser. |
| `presets/` | Identity presets: complete screens, each with its filled brief and `identity.css`, to copy. `presets/README.md` lists them and how to adopt one. |
| `docs/agent-onboarding.md` | This file. |
| `CHANGELOG.md` | **What changed between the version this project had and the one it has now.** Read it after every upgrade; each entry says what broke, what is new, and why. |
| `dist/` | Built CSS + enhancers. **`freeday.bundle.css` = tokens + components** (what `@cahyo-dimas/freeday/css` resolves to); `freeday.css` is components **only**, `freeday.tokens.css` tokens only, so linking `freeday.css` alone leaves every `var(--…)` unresolved. Plus `freeday-*.js` and the `.d.ts` files. |
| `dist/freeday.media.css` | The breakpoints as `@custom-media` (`@cahyo-dimas/freeday/media`), so a responsive rule in your CSS states the kit's condition instead of a retyped literal. Needs PostCSS; carries no rules, and is **not** in the bundle. |
| `src/components/*.css` | The authoritative source for every class, when a doc is ambiguous. |
| `tokens/tokens.json` | Every token in W3C DTCG format, machine-readable. |
| `adapters/vue` · `adapters/react` · `adapters/blazor` | Typed wrappers: the same set in each, listed in step 0, plus `FdyTableFooter`, which is a part of `FdyTable`. |

The live docs (with an interactive playground) are at
<https://cahyo-dimas.github.io/freeday-ui-kit/>, and the repo (including three complete example
apps under `examples/` (Vue, React, Blazor) that are **not** in the npm tarball) is at
<https://github.com/cahyo-dimas/freeday-ui-kit>.

### After an upgrade, read the changelog first

`npm i @cahyo-dimas/freeday@latest` does not tell you what you gained. Read
`node_modules/@cahyo-dimas/freeday/CHANGELOG.md` down to the version this project was on before,
it is written for exactly this moment, and it is the difference between adopting a new affordance
and re-implementing it locally.

Recent additions most likely to replace something an app hand-rolled (all detailed in
`COMPONENTS.md`):

| Reach for | Instead of |
|---|---|
| `fdy-btn--ghost fdy-btn--primary` | a bare `--ghost` relied on for an accent outline: since 4.0.0 a ghost is neutral |
| `fdy-badge--primary` / `fdy-avatar--primary` | a bare `.fdy-badge` or `.fdy-avatar` relied on for the accent tint: since 4.0.0 both are neutral |
| `hoverAll` on `FdyTable` (`.fdy-table--hover-all`) | `hoverActionable`, removed in 4.0.0: only activatable rows hover by default, and a row whose only actions are buttons gets no tint |
| `FdyMonthpicker` | `mode="month"` on `FdyDatepicker`, removed in 4.0.0 |
| `kind: 'radio'` / `'checkbox'` items in `FdyMenu` (raw: `role="menuitemradio"` / `"menuitemcheckbox"`) | a menu of actions with hand-drawn ticks and your own "which one is on" bookkeeping |
| the `header` slot or prop on `FdyMenu` (Blazor `HeaderContent`; raw: `.fdy-menu__header`) | an account menu hand-built on a popover to fit a name and an email above the items |
| `{ group, items }` rows in `FdyMenu` (Blazor `FdyMenuItem.Group`; raw: `.fdy-menu__label` over `role="group"`) | a scope label moved out of the menu because the typed rows had only one radio set |
| `triggerDisabled` on `FdyMenu` and on the popover wrapper (Blazor `TriggerDisabled`) | a lookalike disabled button rendered beside the menu while it is locked |
| `.fdy-resizer` with `freeday-resizer.js`, or the resizer wrapper of your stack | your own pane resizer on mouse listeners, and an override of `.fdy-app__resizer::after` to make the shell handle match it |
| `resizable` on `FdyAppShell` (raw: `data-fdy-app-resizable`) | your own drag handle on the sidebar edge, with a mousemove listener and no keyboard path |
| `showTopbar={false}` plus a `[data-fdy-app-toggle]` button | a topbar kept only for its toggle, or a toggle wired to `setVisible` by hand |
| `.fdy-page__header` with `--fdy-page-heading-min` | a header row whose title is crushed or whose actions wrap at the wrong width |
| `.fdy-board` | kanban columns hand-built from sortable lists, with your own counts, WIP limits and "Move to…" menu |
| `FdyKanban` + `applyBoardMove` (`FdyBoard.ApplyMove` on Blazor) | a hand-written board template and the index arithmetic that turns a `move` event into the next cards array |
| `FdyCalendar` over `.fdy-calendar` (raw: `FreedayCalendar.render`) | a hand-built month grid with your own multi-day bars, "+N more" and day popup, and date arithmetic in the browser's zone that moves an event by a day |
| `movable` on `FdyCalendar` (raw: `data-fdy-calendar-move`) + `applyCalendarMove` (`FdyCalendarLayout.ApplyMove` on Blazor) | your own drag-and-drop on a month grid, a keyboard path written for it, and shifting an event's start and end by hand |
| `data-fdy-sortable` + `.fdy-sortable__handle` | SortableJS plus a hand-written arrow-key path, or a number box for an `order` column |
| `data-fdy-ignore` | narrowing `useFreeday()` to dodge kit markup the app drives itself, which leaves every form outside the scope dead |
| `.fdy-btn--stretch` | a hand-rolled overlay to make a card or list row clickable |
| `[data-fdy-number]` | a bare `<input type="number">` with the browser's own spin buttons |
| `clearable` on `FdyCfl` / `FdyDatepicker` | a value that can be set but never unset |
| `row.waiting(label)` on an upload row | a second status line saying the server is still working |
| `.fdy-label--required` | a `<span>` asterisk you have to remember to `aria-hidden` |
| `.fdy-text-warning` / `-danger` / `-success` | a caption class on a line that should stand out |
| `.fdy-icon` | your own `width:1em;height:1em` rule, once per project |
| `data-density="comfortable"` | restating the default spacing tokens on a wrapper |
| `pageSizes` on `FdyTable` | a rows-per-page control bolted above the table, away from the pager |
| `FdyTableFooter` | rebuilding the range + pager to add a size control, on a responsive list |
| the calendar's month grid (press the title) | clicking "previous month" thirty times |
| `Freeday.busy()` / `Freeday.idle()` | a hand-rolled scrim, and a second one from the component that also thought it owned the screen |
| `selectable` + `selectedKeys` on `FdyTable` | a checkbox column bolted beside a controlled table, with its own bulk bar |
| `fdy-step-before-change` | a wizard whose Next cannot be stopped while the server is still deciding |
| `.fdy-table--striped` | a `:nth-child` rule of your own that turns out to be the same colour as hover |
| `FdyCfl` in a narrow surface | a hand-rolled card picker, because the kit's was a table — it stacks itself under a 30rem container, no prop to pass |
| `size="cfl"` on `FdyModal` | writing `.fdy-modal--cfl` by hand to reach the 46rem width |
| `dialogOnly` + `open()` on `FdyCfl` | a hand-rolled picker, because the trigger is a chip or a table cell and not a 22rem field |
| `.fdy-field--full` | `max-width: none` on the form container, once per form, because the fields are a flex column and not a `.fdy-form-grid` |
| `.fdy-page__columns` | a hand-rolled 8/4 or 3/6/3 grid per screen, with a summary rail that falls under every section on a phone |
| `.fdy-dl--grid` | a facts grid whose columns follow the window, so a side rail gets two 110px columns |
| `.fdy-card__head` | a card title row with its "View all" link at the bottom, moving every time the content grows |
| `settled` on `FdyDateRange` | reloading a list on each end of a range, the first time with the start alone |
| `{ filtered, clearFilters }` on `FdyTable`'s empty state | one "No data" sentence for both "nothing matches" and "nothing yet" |
| `Freeday.confirm()` | a confirm dialog assembled from a modal, two buttons and a flag so it answers only once |
| `[data-fdy-search]` | a search box that only searches on Enter, so emptying it leaves the old rows on screen |
| `[data-fdy-copy]` | selecting an ID by hand, or a copy button that silently does nothing over http |
| `.fdy-nav--flat` | undoing the caret, the pointer cursor and the group divider yourself, on a sidebar whose group labels never collapse |
| `--fdy-app-sidebar-w` | overriding `width` on `.fdy-app__sidebar`, which is also the rule that animates the collapse |
| `@media (--fdy-filterbar-stacked)` / `(--fdy-nav-drawer)`, from `@cahyo-dimas/freeday/media` | a literal `640px` or `720px` retyped into your stylesheet, which no longer matches the kit's rule the day the kit retunes it — and which you could only have found by reading `filterbar.css` |

## 3. Starting a new screen

The order matters; skipping to components is what produces flat, identical-card screens.

0. **Pick the screen shape first.** Which archetype is this: dashboard, master-detail, kanban,
   wizard, POS…? `USAGE.md` §7b maps 15 archetypes to the primitives that compose each one, and
   says plainly which shapes the kit has **no** component for (a week or day view with a time axis,
   chat bubbles, canvas), so you build the frame instead of inventing a class. A kanban board is
   `.fdy-board`, and an event calendar is `.fdy-calendar` (`FdyCalendar` in Vue, React and Blazor).
1. **Shell:** is `.fdy-app` already in place (usually once, in the app layout)? If not, copy it
   from `docs/getting-started.md` §The app shell.
2. **Theme:** `data-theme="light|dark"` + `data-density="comfortable|compact|touch"`, normally on
   `<html>`, set once at the root. Use `compact` for table-heavy back-office screens and `touch` for an app people use on a phone. Both attributes
   also work on **any ancestor**: `<section data-theme="dark">` inverts that region and every
   component inside it follows, so never hand-colour an inverted panel. `data-primary` and
   `data-neutral` are set once on `<html>`. An inverted region in an app with a non-default palette
   or neutral repeats both beside its `data-theme`, or its labels lose contrast. Never put either
   axis on a bare wrapper: it half-applies (`USAGE.md` §5b).
3. **Fonts:** the package ships **no** `@font-face`. Choose the families in `app.identity.css`
   (`USAGE.md` §0) and load them yourself; the defaults are Sora / IBM Plex Sans / JetBrains Mono.
   Skipping this reads as
   "unfinished design", not "missing dependency".
4. **Page frame:** `.fdy-page` + `.fdy-page__header` (eyebrow + `.fdy-title-page` + desc on the
   left, **one** primary action on the right).
5. **Sections:** one `.fdy-page-section` per region, each with a `.fdy-title-section`.
6. **Components:** from `COMPONENTS.md`, inside the sections.
7. **Verify:** the checklist in §5.

## 4. Migrating an existing UI to Freeday

Migration is a **class-and-structure swap**, not a rewrite. Keep the app's DOM semantics; replace
the styling layer. Rough equivalents, but always confirm the target class in `COMPONENTS.md`, and note
that Freeday deliberately has **no** layout/spacing utilities, so grid/flex/margin classes stay with
your own layout layer:

| Coming from | Freeday |
|---|---|
| `btn btn-primary` / `MudButton Variant=Filled` | `fdy-btn` |
| `btn btn-secondary` / `btn-outline-secondary` | `fdy-btn fdy-btn--ghost` |
| `btn-outline-primary` | `fdy-btn fdy-btn--ghost fdy-btn--primary` |
| `btn btn-danger` | `fdy-btn fdy-btn--danger` |
| `btn btn-link` | `fdy-btn fdy-btn--text` |
| `btn-sm` / `btn-lg` | `fdy-btn--sm` / `fdy-btn--lg` |
| `form-control` / `MudTextField` | `fdy-field` + `fdy-label` + `fdy-input` |
| `form-select` / `<select>` / `MudSelect` | `fdy-combo` + `data-fdy-combo` (+ `freeday-select.js`) |
| `invalid-feedback` / `is-invalid` | `aria-invalid="true"` + `fdy-help fdy-help--error` |
| `input-group` / `input-group-text` | `fdy-input-group` + `__addon` / `__btn` |
| `form-check` / `form-switch` | `fdy-check` / `fdy-radio` / `fdy-switch` |
| `card` / `card-body` / `card-title` | `fdy-card` / `__body` / `__title` |
| `table table-striped` / `MudTable` | `fdy-table` in `fdy-table-wrap`; interactive → `fdy-datatable` |
| `badge bg-success` / `MudChip` (status) | `fdy-badge fdy-badge--success` |
| `alert alert-danger` | `fdy-alert fdy-alert--danger` + `role="alert"` |
| `modal` / `MudDialog` | `<dialog class="fdy-modal">` (native, so drop the JS backdrop plumbing) |
| `offcanvas` / `MudDrawer` | `<dialog class="fdy-drawer">` + `data-fdy-drawer` |
| `nav nav-tabs` | `fdy-tabs` + `data-fdy-tabs` |
| `breadcrumb` / `pagination` | `fdy-breadcrumb` / `fdy-pagination` (same `<nav><ol>` structure) |
| `spinner-border` / `progress` | `fdy-spinner` / `fdy-progress` + `__bar` |
| `toast` container + JS | `Freeday.toast({…})`, imperative, no markup to author |
| `text-muted` | `fdy-text-muted` |
| `d-none` / `visually-hidden` | `fdy-hidden` / `fdy-visually-hidden` |
| `container` / `row` / `col-*` / `mb-3` / `gap-2` | **stays yours**: Freeday ships no layout utilities |

Order of work that avoids a half-migrated mess:

1. Load Freeday's CSS and **turn off the old framework's reset/preflight**, because `base.css` is the
   reset now. Two resets fighting is the usual source of "everything looks slightly off".
2. Shell + theme attributes first, so tokens resolve everywhere.
3. Then screen by screen: page frame → sections → controls. Convert a whole screen at a time;
   half-converted screens can't be reviewed visually.
4. Delete the old framework's CSS only when no screen references it, then grep for leftover class
   prefixes.
5. Replace hand-rolled modal/drawer/dropdown JS with the native-`<dialog>` components and the
   enhancers, which is usually where the most code disappears.

## 5. Verification checklist (before claiming a screen is done)

- Every `fdy-*` class used appears in `COMPONENTS.md`. Grep the diff for `fdy-` and check.
- No raw hex/rgb/px in the diff's CSS. Grep for `#` and `px`.
- Exactly one `.fdy-btn` without a variant modifier on the screen; one `.fdy-title-page`.
- Toggle `data-theme="dark"` on `<html>`: nothing becomes unreadable, no hard-coded white/black.
- Toggle `data-density="compact"`: the layout still holds.
- Keyboard: Tab reaches every control, focus is always visible, Esc closes overlays.
- Form errors carry `aria-invalid` + a linked message; icon-only buttons have `aria-label`.
- The interactive components on the screen have their enhancer loaded, and SPA-rendered DOM is
  re-hydrated. Click each one once with devtools open: a `Freeday: this [data-fdy-…] was never
  enhanced` warning means it sits outside every `initAll()` scope.
