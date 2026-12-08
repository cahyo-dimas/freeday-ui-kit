# Shell regions, page header, menu roles (4.1.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the three consumer notes `#146`, `#147` and `#148` as one minor release: four new `FdyAppShell` regions (optional title, no topbar with an app-owned toggle, banner and flush main, a resizable sidebar), a page header that wraps on a threshold and lines its actions up on the field baseline, and a menu enhancer that accepts all three item roles, plus a typed `FdyMenu` on Vue, React and Blazor.

**Architecture:** Nine tasks, each with its own browser proof in real Chrome over CDP. CSS first where a task has CSS, then the raw enhancer, then the typed wrappers, then docs. The raw enhancers (`src/freeday-app-shell.js`, `src/freeday-menu.js`) are the source of truth for the raw path and for Blazor, which binds to them through `adapters/blazor/freeday-blazor.js`. The Vue and React shells keep their own behaviour in `adapters/core/app-shell.js`, as they do today. `FdyMenu` follows `FdyPopover` exactly: the wrapper renders the markup, binds it with `FreedayMenu.init`, cancels every request, reports it, and applies the app's answer with `FreedayMenu.open/close`.

**Tech Stack:** CSS on Tier 2/3 tokens (`src/components/*.css`, built by `node tokens/build.mjs` into `dist/`), ES5 IIFE enhancers (`src/freeday-*.js`, copied byte-identical to `dist/` and concatenated into `dist/freeday.js`), ESM core with a `.d.ts` sidecar (`adapters/core/app-shell.js`), Vue 3.5 SFC, React 19 TSX, Blazor net8.0 RCL, node:test, xunit + bUnit, Chrome over CDP (`browser/harness.mjs`), the Blazor Server harness (`test/blazor-server`).

**Spec:** `docs/superpowers/specs/2026-12-08-v4-1-shell-page-menu-design.md` (agreed 2026-12-08; §10, the scrim knobs, added at the owner's request the same day). Do not edit it.

## Spec questions

These came out of reading the code. The plan follows the recommendation in each; the owner can overrule any of them before execution, and each one names what changes if the owner does.

1. **`--color-border-strong` fails the hairline's own contrast floor.** Spec §3.4 and §7 draw the resizer hairline in `--color-border-strong` over `--color-surface-raised` and `--color-surface-2` at the non-text minimum (3:1). Measured from `dist/freeday.tokens.css`: 1.55:1 on surface-raised and 1.46:1 on surface-2 (light), 1.85:1 and 1.69:1 (dark). `--color-control-border`, the token the kit already uses for a control's edge, measures 3.86:1 and 3.63:1 (light), 4.88:1 and 4.45:1 (dark). **Recommendation:** draw the hairline in `--color-control-border`, and add `add('--color-control-border', '--color-surface-raised', AA_UI, …)` to `test/contrast.test.mjs` (Task 4). The surface-2 pair is already asserted by the `SURF` loop at 3.25. If the owner keeps `--color-border-strong`, the contrast pair cannot be added, because it fails.
2. **Blazor does not go through `adapters/core/app-shell.js`.** Spec §3 says the core "serves the Vue and React wrappers and the Blazor bridge". In the code, `adapters/blazor/FdyAppShell.razor` renders `data-fdy-app` and hands the whole behaviour to `src/freeday-app-shell.js`, binding to it through `FreedayBlazor.on(…, 'fdy-app-nav', …)` and `FreedayAppShell.setVisible/isVisible/refresh`. **Recommendation:** keep that. Blazor gets the app toggle, banner, flush and resizer behaviour from the raw enhancer (Tasks 2 and 4); the core changes (Tasks 3 and 5) serve Vue and React only. Blazor subscribes to `fdy-app-resize` and drives `FreedayAppShell.setWidth`.
3. **React already has a `topbar` prop, and it is the topbar's content.** `FdyAppShellProps.topbar?: ReactNode` renders after the title. A boolean `topbar` cannot share the name, and `false` is a valid `ReactNode`, so `topbar={cond && <Search/>}` would silently remove the header. **Recommendation:** `showTopbar` (Vue, React) and `ShowTopbar` (Blazor) on all three stacks, so the three read the same. If the owner wants the spec's names where they do not collide, Vue becomes `topbar` (a prop beside the slot of the same name), Blazor `Topbar`, and only React keeps `showTopbar`; Tasks 3 and 8 change the prop name and its table row.
4. **Blazor region parameters end in `Content`.** `BrandContent`, `NavContent`, `TopbarContent`, `SkipContent`, `TitleContent`. Spec §3.3 names the new one `Banner`. **Recommendation:** `BannerContent`, matching its siblings. Vue and React keep `banner`.
5. **A toggle rendered after the last state change would miss its ARIA state.** Spec §3.2 asks the kit to keep `aria-expanded` and `aria-controls` on every `[data-fdy-app-toggle]`. The shells write those attributes when visibility changes. A chat header routed in later would carry neither until the next toggle. **Recommendation:** a `MutationObserver` (childList, subtree) on the shell root that re-applies the state only when an added node is or contains a toggle (and, from Task 4, the resize handle). Raw: inside `initShell`. Vue and React: `watchParts` in the core.
6. **The spec does not say how often a resize is reported.** **Recommendation:** report when the width settles: each key press, each reset, and the end of a drag. During a drag the kit writes the width straight to the root. That avoids a Blazor Server round trip per pointer move, and it means the app's echo never fights the pointer.
7. **"`aria-label` in markup" leaves the raw path without a default label.** **Recommendation:** with `data-fdy-app-resizable` and no `.fdy-app__resizer` child, the raw enhancer inserts the handle itself, labelled from a new `TEXT` key `resize` (`Resize navigation`, overridable with `data-fdy-text-resize` like every enhancer string). A handle the author wrote is adopted as written, label included. Blazor renders its own handle (Blazor addresses children by index, so the enhancer must not insert one into a Blazor-owned root).
8. **The scrim's literal line guards an engine the kit no longer meets.** Spec §10 keeps today's literal declarations before the `var()` line, for an engine that drops the `var()` line. Every engine on the kit's floor reads `var()`, and the `var()` fallback already carries the literal for an engine whose `::backdrop` does not inherit custom properties, so the first line changes nothing that a test can observe in Chrome. **Recommendation:** keep it as the owner asked; it costs three declarations per rule, and Task 8 holds it with a node test (`test/css.test.mjs`) because no browser test can. If the owner drops it, delete that node test and the literal-line mutation row in Task 8, and the node count stays 285.

## Global Constraints

Verbatim from the brief:

- Commit only on feat/v4.1-shell-page-menu. Never push, tag, publish or bump the version.
- Never edit test/token-snapshot.test.mjs. No new design tokens (component tokens `--fdy-page-heading-min` and `--fdy-app-topbar-h` only); if a task seems to need one, stop.
  - Added by the owner on 2026-12-08 (spec §10): the component tokens `--fdy-modal-scrim` and `--fdy-modal-scrim-blur` (Task 8). Still no design token, and `tokens/tokens.json` is not touched.
- Never stage improvement-notes/ or .superpowers/.
- No client or app names in any public file: cite note numbers only (#146, #147, #148). No `/Users/` paths.
- Components use only Tier 2/3 tokens, never raw hex/px. The resizer's px values are API numbers for widths, which are written as inline custom properties, and are fine.
- Prose in CHANGELOG, HANDOFF and NEXT-UP is Indonesian. COMPONENTS, USAGE, agent-onboarding and code comments are English. `doc-desc` in docs/index.html is Indonesian with EN entries. New prose follows the humanizer rules: no em or en dashes, no "not X but Y", no one-line closers.
- Commit trailer exactly `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, whatever model runs the task.
- Verify interactive behaviour with real CDP input, never synthetic .click(). After restoring a Blazor file in a mutation run, `touch` it.
- Leave no background processes running.

Operational, binding for every task:

- Repo root, written `<repo>` below: the folder that holds `package.json`. Its path has spaces and an `&`, so always quote it. Every command block starts with `cd "<repo>"`.
- `CHROME` below stands for `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)"`, written out in full in every command.
- **Baselines at plan time:** `node --test` `# pass 285` / `# fail 0`; `npm run test:blazor` 196 passed; `npm run test:blazor-server` `# pass 11`; `npm run test:browser` `# tests 687`, `# fail 0`, `# skipped 0`. Task 1 Step 1 re-reads them. If they differ, write the real values down and shift every later expected count by the same difference.
- **Expected counts after each task:**

  | After task | node | Blazor | blazor-server | browser |
  |---|---|---|---|---|
  | baseline | 285 | 196 | 11 | 687 |
  | 1 | 285 | 196 | 11 | 691 |
  | 2 | 285 | 196 | 11 | 702 |
  | 3 | 285 | 200 | 12 | 718 |
  | 4 | 285 | 200 | 12 | 729 |
  | 5 | 285 | 205 | 13 | 739 |
  | 6 | 285 | 205 | 13 | 751 |
  | 7 | 285 | 216 | 14 | 767 |
  | 8 | 286 | 216 | 14 | 773 |
  | 9 | 286 | 216 | 14 | 773 |

  `node --test` changes count once, in Task 8 (one new test in `test/css.test.mjs`). Every other node edit changes an existing test's data (the strings table, a contrast pair inside an existing per-theme test, the `delegating` map), never the number of tests.
- **Gates at the end of every task**, in this order. A task is done only when all of them print what the task says.
  1. `node tokens/build.mjs`, then `for f in src/freeday-*.js; do cmp -s "$f" "dist/${f#src/}" || echo "DIFF $f"; done; echo js-checked` prints only `js-checked`.
  2. `node --test 2>&1 | grep -E "^# (pass|fail)"`.
  3. `npm run test:blazor 2>&1 | tail -3`.
  4. `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"`.
  5. `npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean`.
  6. The task's own browser specs, then the full suite: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^# (tests|pass|fail|skipped)"`. A run that reports skipped tests is not a pass.
- macOS has no `timeout`: cap any long run with `perl -e 'alarm N; exec @ARGV' <cmd>`.
- Browser fixtures load `dist/`, so `node tokens/build.mjs` runs before every browser run, mutation runs included. The wrapper fixtures load `browser/.build/`, which `buildEntries()` rebuilds in each spec's `before` hook.
- **Mutation checks.** Set `SCRATCH` once per shell to your session scratchpad directory (`export SCRATCH=<scratchpad>`; temp files go nowhere else) and define this helper in the same shell:

  ```bash
  mutate() { python3 - "$1" "$2" "$3" <<'PY'
  import sys
  path, old, new = sys.argv[1], sys.argv[2], sys.argv[3]
  src = open(path, encoding='utf-8').read()
  n = src.count(old)
  assert n == 1, f'{path}: the mutation text must occur exactly once, found {n}'
  open(path, 'w', encoding='utf-8').write(src.replace(old, new))
  PY
  }
  ```

  Each mutation row gives the file, the exact text to replace, its replacement (empty means delete), and the test that must fail. For each row: `cp <file> "$SCRATCH/"`, `mutate <file> '<old>' '<new>'`, rebuild (`node tokens/build.mjs`; Blazor rows rebuild through the test command), run the named test with `--test-name-pattern`, see it **fail**, `cp "$SCRATCH/<basename>" <file>`, `touch <file>` when it is a Blazor file, rebuild, run again, see it **pass**, and confirm `git diff --stat` shows only the task's intended files.
- Staging by explicit path only; never `git add -A`, `git add .` or `-f`; never stage `improvement-notes/`, `.superpowers/`, `browser/.build/`, `bin/`, `obj/`. `jq` is absent: use `python3` for JSON.
- Code style (owner's rules): explicit types and return types, no `any`, no default parameter values on C# methods or positional records (`[Parameter]` defaults and `init` properties are fine), comments in English that describe the current state.
- The RTK hook may summarise `grep` output. If a result reads summarised, rerun it as `rtk proxy grep …`.
- Every commit message, and every piece of new prose (COMPONENTS rows included), goes through `/humanizer:humanizer` before commit. Code, inline code, class names, paths and commands are not touched by it. Before each commit run `dashcheck` (defined below); it must print nothing.
- **Dash check.** Define it in the same shell as `mutate`. It prints every added line that carries an em or an en dash, except the `### Props` and `### Parameters` headings in COMPONENTS.md, whose dash the `documentedProps` parser in `test/docs.test.mjs` requires:

  ```bash
  dashcheck() { git diff --cached -U0 | perl -CSD -ne 'print if /^\+/ && /[\x{2013}\x{2014}]/ && !/^\+### (Props|Parameters) \x{2014} `<Fdy/'; }
  ```
- Commit with a heredoc so the trailer is exact:

  ```bash
  git commit -F - <<'MSG'
  <subject>

  <body>

  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  MSG
  ```

## Decisions settled before execution

Do not reopen these. If the code contradicts one, stop and report.

| # | Decision | Why |
|---|---|---|
| 1 | Home and End on the resize handle go to the min and the max. | Spec §3.4, WAI-ARIA APG window splitter. |
| 2 | A double-click resets to the stylesheet default; Enter does nothing on the handle. | Spec §3.4: APG gives Enter the collapse job, and the shell's toggle already collapses the nav. |
| 3 | A radio select closes the menu; a checkbox select keeps it open with focus on the item. | Spec §5, APG: several checks in one visit. |
| 4 | The app stores the sidebar width; the kit only reports it. | Spec §3.4, owner decision 2026-12-08. |
| 5 | `FdyMenu` takes its items as a prop and offers an item slot (Vue `#item`, React `renderItem`, Blazor `ItemTemplate`) that replaces only what sits inside the item button. | Spec §6: role, `aria-checked`, `tabindex` and the check column stay the wrapper's. |
| 6 | `.fdy-page__actions` is `flex:0 1 auto`. | Spec §4: line breaking still uses the full width, and on its own line the block can still shrink and wrap its items. |
| 7 | The banner is sticky under the topbar (`top:var(--fdy-app-topbar-h,var(--space-16))`, `z-index:19`), `top:0` with `.fdy-app--no-topbar`, static with `--static`. | Spec §3.3. The topbar is 4rem including its border (`*{box-sizing:border-box}` in base.css), so the banner sits flush under it. |
| 8 | `mainFlush` bounds `__content` to `100vh` then `100dvh` through `:has(> .fdy-app__main--flush)`. | Spec §3.3. The flush rules sit after the `max-width:720px` block, or its `__main` padding wins below the breakpoint. `position:relative` is added because `test/css.test.mjs` requires a clipping rule to be positioned. |
| 9 | Prop names: `showTopbar` / `ShowTopbar`, `banner` / `BannerContent`, `mainFlush` / `MainFlush`, `resizable` / `Resizable`, `sidebarMin` `sidebarMax` / `SidebarMin` `SidebarMax`, `sidebarWidth` / `@bind-SidebarWidth` (`int?`), `resizeLabel` / `ResizeLabel`. | Spec §3, with Spec questions 3 and 4. |
| 10 | The hairline is `--color-control-border`. | Spec question 1. |
| 11 | Ownership: a shell acts on toggles whose nearest `.fdy-app` is itself, and on the handle found with `:scope > .fdy-app__resizer`. | The docs page nests a shell inside its own (`#sec-screen`). Task 2 proves a nested toggle leaves the outer shell alone. |
| 12 | Every toggle is handled by one delegated click listener on the shell root, on all paths. The built-in toggle loses its own listener. | Spec §3.2: "through the same path as the built-in toggle", and a toggle rendered later works without re-binding. |
| 13 | The sidebar gets an id when it has none (raw `fdy-app-sidebar-N`, Vue `useId`, React `useId`, Blazor a GUID), so `aria-controls` has a target. | Spec §3.2 asks for `aria-controls`. |
| 14 | Focus fallback when the opener is gone: the first own toggle that has client rects, then `#main`. | Spec §3.2. |
| 15 | The current width is read from a probe element sized `var(--fdy-app-sidebar-w,15.5rem)` and removed at once. | The sidebar is 0 wide while collapsed and mid-transition after a key press; the probe reads the target the stylesheet resolves. `15.5rem` must match `app-shell.css:10`, which `test/css.test.mjs` already pins. |
| 16 | `sidebarWidth` is applied only while `resizable` is on, and with `resizable` on the kit owns `--fdy-app-sidebar-w` on the root. Turning `resizable` off removes the inline value. | Keeps an app's own `--fdy-app-sidebar-w` intact on a shell that is not resizable. |
| 17 | Bounds are read when the handle is used (raw attributes, wrapper props), so changing them needs no re-init. | Smallest correct behaviour. |
| 18 | A reset reports `null` on the raw event, `undefined` in Vue and React, `null` (`int?`) in Blazor. | Spec §3.4: "`undefined` / `null` means the stylesheet default". |
| 19 | Without a title nothing pushes the topbar's content to the end; the docs show `.fdy-toolbar__spacer` for that. | `.fdy-app__title` carries `margin:0 auto 0 0` (`app-shell.css:124`), and the spec removes the element. |
| 20 | `FreedayMenu.init(root)` becomes the popover's explicit init: it returns a boolean, binds inside `data-fdy-ignore`, and stamps `data-fdy-menu-ready` only outside one. `initAll` still skips an ignored subtree. | A `FdyMenu` inside the Vue/React `FdyDrawer` must bind, exactly as `FdyPopover` does (`src/freeday-popover.js:220`). |
| 21 | One focus-on-close rule for the menu, the popover's: if focus is inside the menu, it moves to the trigger. Tab still closes, so Tab from an item lands after the trigger; Shift+Tab lands before it. | Spec §5 says the menu follows the popover pattern; the old enhancer had three different rules (`close(true)`, `close(false)`). |
| 22 | The menu remembers which item a refused keyboard open asked for (`ArrowUp` asks for the last) and focuses it when the host later calls `FreedayMenu.open(root)`. | Spec §6: the wrapper cancels the request and opens through the API, which must still land on the item the key asked for. |
| 23 | Escape on the trigger while the menu is open requests a close with reason `escape`. | The trigger keeps focus while open on a menu whose items are all disabled; without this Escape does nothing there. |
| 24 | The alignment (`.fdy-menu--end`) is re-read on every open. | The popover does the same (`src/freeday-popover.js:134`); a wrapper can change `align` while closed. |
| 25 | Blazor gets `FreedayBlazor.menuOn(root, dotNetRef, requestMethod, selectMethod)` and `menuOff(token)`. The bridge reads `data-key` from `e.detail.item` itself, because `safeDetail` drops DOM nodes. | Same shape as `popoverOn/popoverOff`. |
| 26 | The check mark is two borders in `currentColor` rotated 45deg, sized in rem like the item's 1rem icon column. | Spec §5: no icon file and no raw values; it inherits the item's tested text contrast. |
| 27 | The docs page's own shell becomes the live resizable demo. NEXT-UP §1 row 1 (`#146`) is removed in Task 9. | Spec §9 asks for a resizable shell demo; the docs page is the one full-viewport shell the docs have. |
| 28 | The types: `FdyMenuEntry` (an item that is not a separator) and `FdyMenuItem = FdyMenuEntry \| { separator: true }`, exported from Vue and React. Blazor: `record FdyMenuItem(string Key, string Label)` with `init` properties `Kind`, `Checked`, `Disabled`, `Danger`, the enum `FdyMenuItemKind { Action, Radio, Checkbox, Separator }`, and `FdyMenuItem.Separator()`. | Spec §6 types; `FdyMenuEntry` names the item the slot receives, which can never be a separator. |
| 29 | The scrim knobs are one pair, `--fdy-modal-scrim` and `--fdy-modal-scrim-blur`, read by both `.fdy-modal::backdrop` and `.fdy-drawer::backdrop`, after today's literal declarations. | Spec §10, owner request 2026-12-08: the drawer is a modal `<dialog>` too, so the two overlays must agree. |
| 30 | The scrim knobs are their own task (Task 8), before the docs task (Task 9). | They touch two stylesheets and a node test, which do not belong in a prose-only task; the CHANGELOG line goes in Task 9 with the rest of `[Unreleased]`. |

## File Map

| File | Change | Task |
|---|---|---|
| `src/components/composition.css` | page header rules (lines 28-31) | 1 |
| `browser/page-header.mjs`, `browser/fixtures/vanilla-page-header.html` | create | 1 |
| `package.json` | append each new spec to `scripts.test:browser` | 1, 2, 3, 4, 5, 6, 7, 8 |
| `src/components/app-shell.css` | banner, flush (T2); resizer (T4) | 2, 4 |
| `src/freeday-app-shell.js` | toggles, ownership, focus fallback, observer (T2); resizer, `TEXT`, `setWidth` (T4) | 2, 4 |
| `browser/shell-regions.mjs`, `browser/fixtures/vanilla-app-shell-regions.html` | create | 2 |
| `adapters/core/app-shell.js`, `adapters/core/app-shell.d.ts` | toggles, `watchParts`, fallback (T3); resizer functions (T5) | 3, 5 |
| `adapters/vue/components/FdyAppShell.vue`, `adapters/react/components/FdyAppShell.tsx` | title, `showTopbar`, `banner`, `mainFlush`, delegated toggle (T3); resizer (T5) | 3, 5 |
| `adapters/blazor/FdyAppShell.razor`, `adapters/blazor/FdyAppShell.razor.cs` | title, `ShowTopbar`, `BannerContent`, `MainFlush` (T3); resizer (T5) | 3, 5 |
| `test/blazor/FdyAppShellTests.cs` | 4 tests (T3), 5 tests (T5) | 3, 5 |
| `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` | app toggle (T3), resizer (T5), `FdyMenu` (T7) | 3, 5, 7 |
| `browser/shell-regions-wrappers.mjs`, `browser/entries/vue-shell-regions.js`, `browser/entries/react-shell-regions.tsx`, `browser/fixtures/vue-shell-regions.html`, `browser/fixtures/react-shell-regions.html` | create | 3 |
| `browser/harness.mjs` | register new entries in `buildEntries()` | 3, 5, 7 |
| `COMPONENTS.md` | shell props rows (T3, T5), `FdyMenu` tables (T7), scrim (T8), prose (T9) | 3, 5, 7, 8, 9 |
| `test/contrast.test.mjs` | hairline pair | 4 |
| `test/docs.test.mjs` | strings table entry (T4), `delegating` map (T7) | 4, 7 |
| `browser/shell-resize.mjs`, `browser/fixtures/vanilla-app-shell-resize.html` | create | 4 |
| `browser/shell-resize-wrappers.mjs`, `browser/entries/vue-shell-resize.js`, `browser/entries/react-shell-resize.tsx`, `browser/fixtures/vue-shell-resize.html`, `browser/fixtures/react-shell-resize.html` | create | 5 |
| `src/components/menu.css`, `src/freeday-menu.js` | roles, events, API, check column | 6 |
| `browser/menu-roles.mjs`, `browser/fixtures/vanilla-menu-roles.html` | create | 6 |
| `adapters/vue/components/FdyMenu.vue`, `adapters/react/components/FdyMenu.tsx`, `adapters/blazor/FdyMenu.razor`, `adapters/blazor/FdyMenu.razor.cs`, `adapters/blazor/FdyMenuItem.cs` | create | 7 |
| `adapters/blazor/freeday-blazor.js` | `menuOn`, `menuOff` | 7 |
| `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.js`, `adapters/react/index.d.ts` | export `FdyMenu` and its types | 7 |
| `test/blazor/FdyMenuTests.cs` | create | 7 |
| `browser/menu-wrappers.mjs`, `browser/entries/vue-menu.js`, `browser/entries/react-menu.tsx`, `browser/fixtures/vue-menu.html`, `browser/fixtures/react-menu.html` | create | 7 |
| `README.md`, `README.id.md`, `docs/getting-started.md`, `docs/integrations.md`, `docs/agent-onboarding.md` | add `FdyMenu` to every wrapper list; drop `menu` from the no-wrapper sentence | 7 |
| `src/components/modal.css`, `src/components/drawer.css`, `test/css.test.mjs`, `browser/scrim.mjs`, `browser/fixtures/vanilla-scrim.html` | scrim knobs and their tests | 8 |
| `USAGE.md` | scrim paragraph (T8); §7 shell notes, overlay line (T9) | 8, 9 |
| `docs/index.html`, `docs/agent-onboarding.md`, `CHANGELOG.md`, `NEXT-UP.md` | docs and release notes | 9 |

`HANDOFF.md` is not touched: this plan bumps no version, and HANDOFF describes the released state.

---

### Task 1: Page header threshold and baseline (`#147`, spec §4)

**Files:**
- Modify: `src/components/composition.css:28-31`
- Create: `browser/page-header.mjs`, `browser/fixtures/vanilla-page-header.html`
- Modify: `package.json` (`scripts.test:browser`)
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes: `withPage`, `findChrome`, `evalJS`, `waitFor` from `browser/harness.mjs`.
- Produces: the component token `--fdy-page-heading-min` (read with the fallback `16rem`, never defined by the kit).

**Existing assertions that change:** none. `grep -rn "fdy-page__header\|fdy-page__actions\|fdy-page__heading" test browser` finds no assertion on the header's layout.

- [ ] **Step 1: Read the baselines and install the Vue typecheck tools**

```bash
cd "<repo>"
git branch --show-current && git status --short
node --test 2>&1 | grep -E "^# (pass|fail)"
npm run test:blazor 2>&1 | tail -3
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
npm ci --prefix tools/vue-strict
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^# (tests|pass|fail|skipped)"
```

Expected: branch `feat/v4.1-shell-page-menu`, clean tree; `# pass 285`, `# fail 0`; `Passed!  - Failed: 0, Passed: 196`; `# pass 11`, `# fail 0`, `# skipped 0`; `typecheck-clean`; `# tests 687`, `# pass 687`, `# fail 0`, `# skipped 0`. Record the real numbers. If anything fails, stop and report.

- [ ] **Step 2: Write the fixture**

Create `browser/fixtures/vanilla-page-header.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>fixture: the page header wraps on a threshold (#147)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { margin: 0; padding: 24px; } #pane { width: 800px; }</style>
</head>
<body>
  <!-- The shape #147 measured: a two-sentence description beside a labelled field and a button. -->
  <div id="pane">
    <div class="fdy-page">
      <header class="fdy-page__header" id="header">
        <div class="fdy-page__heading" id="heading">
          <h1 class="fdy-title-page">Invoices</h1>
          <p class="fdy-page__desc">Unpaid invoices are listed first, oldest at the top. Pick a warehouse to see the invoices raised from one location only.</p>
        </div>
        <div class="fdy-page__actions" id="actions">
          <div class="fdy-field" style="width:14rem">
            <label class="fdy-label" for="q">Search invoices</label>
            <input class="fdy-input" id="q" type="search">
          </div>
          <button class="fdy-btn" type="button" id="new">New invoice</button>
        </div>
      </header>
    </div>
  </div>
<script>
  window.box = function (id) {
    var r = document.getElementById(id).getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
  };
  window.setPane = function (px) { document.getElementById('pane').style.width = px + 'px'; };
</script>
</body>
</html>
```

- [ ] **Step 3: Write the failing spec**

Create `browser/page-header.mjs`:

```js
/* Browser regression spec: the page header wraps on a threshold and lines its actions up on the
 * field baseline (#147). Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * Before 4.1.0 the heading's flex basis was its own content, a description up to 62ch, so the
 * actions dropped to their own line on any pane narrower than text plus actions, and the actions
 * were centred, so a labelled field sat half a label-height above the button beside it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-page-header.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const ready = (p) => p.waitFor('document.readyState === "complete" && typeof window.box === "function"');
const box = async (p, id) => JSON.parse(await p.evalJS(`JSON.stringify(window.box(${JSON.stringify(id)}))`));

test('at 800px a two-sentence description keeps the actions on its line, --space-6 apart', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    const heading = await box(p, 'heading');
    const actions = await box(p, 'actions');
    assert.ok(actions.top < heading.bottom,
      `the actions wrapped under the heading: actions.top ${actions.top}, heading.bottom ${heading.bottom}`);
    assert.equal(Math.round(actions.left - heading.right), 24, 'the column gap is --space-6 (24px)');
  });
});

test('a labelled field and a button in the actions share a bottom edge', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    const input = await box(p, 'q');
    const button = await box(p, 'new');
    assert.ok(Math.abs(input.bottom - button.bottom) <= 1,
      `input bottom ${input.bottom} and button bottom ${button.bottom} must line up`);
  });
});

test('a 300px pane wraps the actions under the heading without overflowing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    await p.evalJS('window.setPane(300)');
    await p.waitFor(`Math.round(document.getElementById('pane').getBoundingClientRect().width) === 300`);
    const overflow = await p.evalJS(`(() => { const h = document.getElementById('header'); return h.scrollWidth - h.clientWidth; })()`);
    assert.equal(overflow, 0, 'the header must not overflow its pane');
    const heading = await box(p, 'heading');
    const actions = await box(p, 'actions');
    assert.ok(actions.top >= heading.bottom, 'on a narrow pane the actions take their own line');
    assert.ok(actions.width <= 300, `the actions shrink to the pane, got ${actions.width}`);
  });
});

test('--fdy-page-heading-min moves the threshold, and the stacked gap is --space-3', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('header').style.setProperty('--fdy-page-heading-min', '40rem')`);
    await p.waitFor(`document.getElementById('actions').getBoundingClientRect().top >= document.getElementById('heading').getBoundingClientRect().bottom`);
    const heading = await box(p, 'heading');
    const actions = await box(p, 'actions');
    assert.equal(Math.round(actions.top - heading.bottom), 12, 'the row gap is --space-3 (12px)');
  });
});
```

- [ ] **Step 4: Register the spec and watch it fail**

In `package.json` `scripts.test:browser`, replace the tail `browser/button-tones.mjs browser/quiet-defaults.mjs` with `browser/button-tones.mjs browser/quiet-defaults.mjs browser/page-header.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/page-header.mjs 2>&1 | grep -E "^not ok|^ok|^# (pass|fail)"
```

Expected: `# pass 1`, `# fail 3`. The three failing are "at 800px…" (the actions wrap: the heading's basis is its 62ch description), "a labelled field…" (centred actions, about 14px apart) and "--fdy-page-heading-min…" (the old gap is 16px). "a 300px pane…" passes already; it guards Decision 6 against `flex:none`.

- [ ] **Step 5: Implement the CSS**

In `src/components/composition.css`, BEFORE (lines 27-31):

```css
/* ---- Page header: eyebrow + title + description on the left, primary action(s) on the right -- */
.fdy-page__header{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-4);flex-wrap:wrap;}
.fdy-page__heading{display:flex;flex-direction:column;gap:var(--space-2);min-width:0;}
.fdy-page__desc{font-size:var(--text-base);color:var(--color-text-muted);margin:0;max-width:62ch;line-height:var(--leading-normal);}
.fdy-page__actions{display:flex;align-items:center;gap:var(--space-2);flex-wrap:wrap;}
```

AFTER:

```css
/* ---- Page header: eyebrow + title + description on the left, primary action(s) on the right -- */
/* The heading's basis is the wrap threshold (#147): the actions drop to their own line only when the
 * text would get narrower than 16rem, and --fdy-page-heading-min moves that per page. The actions
 * keep their full width for line breaking and can still shrink and wrap their items once on a line
 * of their own. They sit on the bottom edge like .fdy-filterbar, so a labelled .fdy-field lines up
 * with the button beside it. The column gap is wider than the row gap: side by side the two blocks
 * need room, stacked the actions belong to their title. */
.fdy-page__header{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;row-gap:var(--space-3);column-gap:var(--space-6);}
.fdy-page__heading{display:flex;flex-direction:column;gap:var(--space-2);min-width:0;flex:1 1 var(--fdy-page-heading-min,16rem);}
.fdy-page__desc{font-size:var(--text-base);color:var(--color-text-muted);margin:0;max-width:62ch;line-height:var(--leading-normal);}
.fdy-page__actions{display:flex;align-items:flex-end;gap:var(--space-2);flex-wrap:wrap;flex:0 1 auto;min-width:0;}
```

- [ ] **Step 6: Run the spec green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/page-header.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 4`, `# fail 0`.

- [ ] **Step 7: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/components/composition.css` | `min-width:0;flex:1 1 var(--fdy-page-heading-min,16rem);}` | `min-width:0;}` | `at 800px` |
| `src/components/composition.css` | `column-gap:var(--space-6);}` | `column-gap:var(--space-4);}` | `at 800px` |
| `src/components/composition.css` | `.fdy-page__actions{display:flex;align-items:flex-end;` | `.fdy-page__actions{display:flex;align-items:center;` | `a labelled field` |
| `src/components/composition.css` | `flex-wrap:wrap;flex:0 1 auto;min-width:0;}` | `flex-wrap:wrap;flex:none;min-width:0;}` | `a 300px pane` |
| `src/components/composition.css` | `flex:1 1 var(--fdy-page-heading-min,16rem)` | `flex:1 1 16rem` | `--fdy-page-heading-min moves` |
| `src/components/composition.css` | `row-gap:var(--space-3);` | `row-gap:var(--space-4);` | `--fdy-page-heading-min moves` |

Run each with `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test --test-name-pattern='<pattern>' browser/page-header.mjs`.

- [ ] **Step 8: Gates**

Run the gates from the Operational list. Expected: `js-checked` only; `# pass 285`, `# fail 0`; Blazor `Passed: 196`; blazor-server `# pass 11`; `typecheck-clean`; full browser `# tests 691`, `# pass 691`, `# fail 0`, `# skipped 0`.

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add src/components/composition.css dist/freeday.css dist/freeday.bundle.css browser/page-header.mjs browser/fixtures/vanilla-page-header.html package.json
dashcheck
git commit -F - <<'MSG'
fix(page): the page header wraps on a threshold and aligns its actions (#147)

The heading's flex basis is now 16rem (--fdy-page-heading-min), so the actions drop to their own
line only when the text would get narrower than that. The actions sit on the bottom edge, so a
labelled field lines up with the button beside it, and flex:0 1 auto lets them shrink and wrap on
a narrow screen. Column gap --space-6, row gap --space-3.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

The dash check prints nothing.

---

### Task 2: Shell regions on the raw path (`#146` items 1-3, spec §3.2-3.3)

**Files:**
- Modify: `src/components/app-shell.css` (after line 125, after line 131, after the `max-width:720px` block ending line 165)
- Modify: `src/freeday-app-shell.js` (header comment, constants, `initShell`)
- Create: `browser/shell-regions.mjs`, `browser/fixtures/vanilla-app-shell-regions.html`
- Modify: `package.json` (`scripts.test:browser`)
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`, `dist/freeday-app-shell.js`, `dist/freeday.js`

**Interfaces:**
- Consumes: the existing enhancer (`isOverlayOpen`, `isCollapsed`, `isOverlayMode`, `navVisible`, `sync`, `open`, `close`); `withPage`, `findChrome`, `evalJS`, `waitFor`, `clickCenter`, `pressKey`, `setViewport`, `centerXY`, `cmd` from `browser/harness.mjs`.
- Produces:
  - CSS: `.fdy-app__banner`, `.fdy-app--no-topbar`, `.fdy-app__main--flush`, the component token `--fdy-app-topbar-h`.
  - Enhancer: the attribute `data-fdy-app-toggle`; the module-level constants `TOGGLE` (`'.fdy-app__navtoggle, [data-fdy-app-toggle]'`), `LATE` (`TOGGLE` in this task; Task 4 adds the handle) and `sidebarSeq`; inside `initShell` the functions `toggles(): Element[]`, `fallbackFocus(): Element | null`, `toggleNav(): void`. Task 4 extends `initShell` and reuses all of these names.

**Existing assertions that change:** none. `browser/app-shell.mjs` restores focus to `#toggle`, which stays the first visible toggle; `browser/adapter.mjs` drives the wrappers, which this task does not touch.

- [ ] **Step 1: Write the fixture**

Create `browser/fixtures/vanilla-app-shell-regions.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>fixture: app shell regions on the raw path (#146)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
</head>
<body>
  <div class="fdy-app" id="app" data-fdy-app>
    <aside class="fdy-app__sidebar">
      <a class="fdy-app__brand" href="#" id="brand">Acme</a>
      <nav class="fdy-nav">
        <a class="fdy-nav__item" href="#one" id="nav-one"><span class="fdy-nav__label">One</span></a>
      </nav>
    </aside>
    <div class="fdy-app__content" id="content">
      <header class="fdy-app__topbar" id="topbar">
        <button class="fdy-app__navtoggle" id="toggle" type="button" aria-label="Toggle navigation">&#9776;</button>
        <h1 class="fdy-app__title">Chat</h1>
      </header>
      <div class="fdy-app__banner" id="banner"><div class="fdy-alert" role="status">Offline: changes are queued.</div></div>
      <main class="fdy-app__main" id="main" tabindex="-1">
        <button class="fdy-btn fdy-btn--ghost" id="app-toggle" type="button" data-fdy-app-toggle aria-label="Conversations">Menu</button>
        <div id="body" style="height:2400px">Tall page</div>
      </main>
    </div>
    <div class="fdy-app__backdrop" id="backdrop"></div>
  </div>
<script>
  /* The query string picks the shape before the enhancer runs, so one page serves every case. The
     sidebar carries no id on purpose: the enhancer has to give it one for aria-controls. */
  (function () {
    var q = new URLSearchParams(location.search);
    var app = document.getElementById('app');
    if (q.has('notopbar')) {
      document.getElementById('topbar').remove();
      app.classList.add('fdy-app--no-topbar');
    }
    if (q.has('static')) app.classList.add('fdy-app--static');
    if (q.has('flush')) {
      document.getElementById('main').classList.add('fdy-app__main--flush');
      var log = document.getElementById('body');
      log.id = 'log';
      log.style.cssText = 'flex:1;min-height:0;overflow:auto';
      log.textContent = '';
      for (var i = 1; i <= 80; i++) {
        var line = document.createElement('p');
        line.textContent = 'Message ' + i;
        log.appendChild(line);
      }
    }
    if (q.has('nested')) {
      document.getElementById('body').insertAdjacentHTML('beforebegin',
        '<div class="fdy-app fdy-app--static" id="inner" data-fdy-app style="min-height:300px">'
        + '<aside class="fdy-app__sidebar" id="inner-sidebar"><nav class="fdy-nav"><a class="fdy-nav__item" href="#x">X</a></nav></aside>'
        + '<div class="fdy-app__content"><header class="fdy-app__topbar">'
        + '<button class="fdy-app__navtoggle" id="inner-toggle" type="button" aria-label="Inner navigation">&#9776;</button></header>'
        + '<main class="fdy-app__main">Inner</main></div><div class="fdy-app__backdrop"></div></div>');
    }
  })();
</script>
<script src="../../dist/freeday.js"></script>
<script>
  window.rect = function (selector) {
    var el = document.querySelector(selector);
    if (!el) return null;
    var r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, width: r.width };
  };
  window.attr = function (selector, name) {
    var el = document.querySelector(selector);
    return el ? el.getAttribute(name) : null;
  };
</script>
</body>
</html>
```

- [ ] **Step 2: Write the failing spec**

Create `browser/shell-regions.mjs`:

```js
/* Browser regression spec: the shell regions of #146 on the raw path. Run via `npm run test:browser`.
 * Auto-skips without Chrome.
 *
 * An app-owned toggle (data-fdy-app-toggle), a shell without a topbar, a banner that stays under
 * the topbar, and a flush <main> for a screen that scrolls inside itself. Every click, key and
 * wheel is trusted CDP input, and every viewport is a real one: the media query is what decides
 * overlay mode. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-app-shell-regions.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const WIDE = [1000, 900];
const NARROW = [420, 900];
const READY = `document.readyState === "complete" && document.getElementById('app').dataset.fdyAppShellReady === '1'`;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null');

/* Wait on the layout, never on a duration: a wide nav shrinks over --dur-slow and an overlay slides
   over --dur-base, and a click aimed mid-transition lands on whatever moved under the pointer. */
const COLLAPSED = `document.getElementById('app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('#app > .fdy-app__sidebar').getBoundingClientRect().width === 0`;
const EXPANDED = `!document.getElementById('app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('#app > .fdy-app__sidebar').getBoundingClientRect().width > 100`;
const OPEN = `document.getElementById('app').classList.contains('fdy-app--nav-open') && document.querySelector('#app > .fdy-app__sidebar').getBoundingClientRect().left === 0`;
const SHUT = `!document.getElementById('app').classList.contains('fdy-app--nav-open') && getComputedStyle(document.getElementById('backdrop')).visibility === 'hidden'`;

const start = async (p, [w, h]) => {
  await p.setViewport(w, h);
  await p.waitFor(READY);
  await p.waitFor(`window.matchMedia('(min-width: 721px)').matches === ${w >= 721}`);
};

/* A real wheel over a point: what a reader does, and the only input that proves which box scrolls. */
const wheel = async (p, x, y, dy) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy });
};

test('wide, no topbar: a [data-fdy-app-toggle] collapses and restores the column and carries aria-expanded and aria-controls', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, WIDE);
    const sidebarId = await p.evalJS(`document.querySelector('#app > .fdy-app__sidebar').id`);
    assert.match(sidebarId, /^fdy-app-sidebar-\d+$/, 'the enhancer gives the sidebar an id to point at');
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-controls')`), sidebarId);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'true');
    await p.clickCenter('#app-toggle');
    await p.waitFor(COLLAPSED);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'false');
    await p.clickCenter('#app-toggle');
    await p.waitFor(EXPANDED);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'true');
  });
});

test('narrow, no topbar: the app toggle opens the overlay; Escape closes it and focus returns to the app toggle', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, NARROW);
    assert.equal(await p.evalJS(`window.attr('#app-toggle', 'aria-expanded')`), 'false');
    await p.clickCenter('#app-toggle');
    await p.waitFor(OPEN);
    assert.equal(await active(p), 'brand', 'focus moves into the panel');
    await p.pressKey('Escape');
    await p.waitFor(SHUT);
    assert.equal(await active(p), 'app-toggle');
  });
});

test('a toggle rendered after init gets its ARIA state on arrival and works', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p, WIDE);
    await p.evalJS(`(() => { const b = document.createElement('button'); b.id = 'late'; b.type = 'button';
      b.className = 'fdy-btn'; b.setAttribute('data-fdy-app-toggle', ''); b.textContent = 'Late';
      document.getElementById('main').prepend(b); return true; })()`);
    await p.waitFor(`window.attr('#late', 'aria-expanded') === 'true'`);
    assert.equal(await p.evalJS(`window.attr('#late', 'aria-controls')`), await p.evalJS(`document.querySelector('#app > .fdy-app__sidebar').id`));
    await p.clickCenter('#late');
    await p.waitFor(COLLAPSED);
    assert.equal(await p.evalJS(`window.attr('#toggle', 'aria-expanded')`), 'false', 'every toggle reports the same state');
  });
});

test('focus falls back to #main when the control that opened the nav is gone and no toggle is visible', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, NARROW);
    await p.clickCenter('#app-toggle');
    await p.waitFor(OPEN);
    await p.evalJS(`document.getElementById('app-toggle').remove()`);
    await p.pressKey('Escape');
    await p.waitFor(SHUT);
    assert.equal(await active(p), 'main');
  });
});

test('focus falls back to the first visible toggle when the opener is gone', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p, NARROW);
    await p.clickCenter('#app-toggle');
    await p.waitFor(OPEN);
    await p.evalJS(`document.getElementById('app-toggle').remove()`);
    await p.pressKey('Escape');
    await p.waitFor(SHUT);
    assert.equal(await active(p), 'toggle');
  });
});

test('a nested shell keeps its own toggle; the outer shell ignores it', { skip }, async () => {
  await withPage(PAGE + '?nested', async (p) => {
    await start(p, WIDE);
    await p.waitFor(`document.getElementById('inner').dataset.fdyAppShellReady === '1'`);
    assert.equal(await p.evalJS(`window.attr('#inner-toggle', 'aria-controls')`), 'inner-sidebar');
    assert.notEqual(await p.evalJS(`window.attr('#toggle', 'aria-controls')`), 'inner-sidebar');
    await p.clickCenter('#inner-toggle');
    await p.waitFor(`document.getElementById('inner').classList.contains('fdy-app--nav-collapsed')`);
    assert.equal(await p.evalJS(`document.getElementById('app').classList.contains('fdy-app--nav-collapsed')`), false);
    assert.equal(await p.evalJS(`window.attr('#toggle', 'aria-expanded')`), 'true');
  });
});

test('the banner stays under the topbar while the page scrolls', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p, WIDE);
    await wheel(p, 600, 600, 800);
    await p.waitFor('window.scrollY > 300');
    const bar = await json(p, `window.rect('#topbar')`);
    const banner = await json(p, `window.rect('#banner')`);
    assert.equal(Math.round(bar.top), 0, 'the topbar is stuck at the top');
    assert.equal(Math.round(banner.top), Math.round(bar.bottom), 'the banner sits flush under the topbar');
  });
});

test('without a topbar the banner sticks at the top', { skip }, async () => {
  await withPage(PAGE + '?notopbar', async (p) => {
    await start(p, WIDE);
    await wheel(p, 600, 600, 800);
    await p.waitFor('window.scrollY > 300');
    assert.equal(Math.round((await json(p, `window.rect('#banner')`)).top), 0);
  });
});

test('in a --static shell the banner scrolls away with the page', { skip }, async () => {
  await withPage(PAGE + '?static', async (p) => {
    await start(p, WIDE);
    await wheel(p, 600, 600, 800);
    await p.waitFor('window.scrollY > 300');
    assert.ok((await json(p, `window.rect('#banner')`)).top < 0, 'a static shell sticks nothing');
  });
});

test('flush main: no padding, the page does not scroll, the inner log does', { skip }, async () => {
  await withPage(PAGE + '?flush', async (p) => {
    await start(p, WIDE);
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('main')).paddingTop`), '0px');
    const { x, y } = await p.centerXY('#log');
    await wheel(p, x, y, 600);
    await p.waitFor(`document.getElementById('log').scrollTop > 0`);
    assert.equal(await p.evalJS('window.scrollY'), 0, 'the page itself must not scroll');
    assert.ok(await p.evalJS('document.documentElement.scrollHeight <= window.innerHeight'),
      'the page is no taller than the viewport');
  });
});

test('flush main keeps zero padding below the nav breakpoint', { skip }, async () => {
  await withPage(PAGE + '?flush', async (p) => {
    await start(p, NARROW);
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('main')).paddingTop`), '0px');
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('main')).paddingLeft`), '0px');
  });
});
```

- [ ] **Step 3: Register the spec and watch it fail**

In `package.json` `scripts.test:browser`, append ` browser/shell-regions.mjs` after `browser/page-header.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-regions.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 1`, `# fail 10`. The enhancer returns before binding anything when the topbar toggle is missing, gives the sidebar no id, ignores `data-fdy-app-toggle`, and no banner or flush rule exists; the nested case fails on `aria-controls` being `null`. "in a --static shell the banner scrolls away" passes already, because a banner with no rule is an ordinary block; it guards the `--static` rule once the banner is sticky.

- [ ] **Step 4: CSS for the banner and flush main**

In `src/components/app-shell.css`, insert after line 125 (`.fdy-app__main{flex:1;padding:var(--space-8);}`):

```css
/* Banner (#146): a notice kept between the topbar and <main>, an offline or a trial notice. Sticky
 * under the topbar because the page scrolls. --fdy-app-topbar-h is for a topbar taller than the
 * default 4rem; the z-index is one below the topbar's, so the topbar's shadow and its own popups
 * are drawn over it. Without a topbar it sticks to the top. */
.fdy-app__banner{position:sticky;top:var(--fdy-app-topbar-h,var(--space-16));z-index:19;flex:none;}
.fdy-app--no-topbar .fdy-app__banner{top:0;}
```

Insert after line 131 (`.fdy-app--static .fdy-app__topbar{position:static;}`):

```css
.fdy-app--static .fdy-app__banner{position:static;}
```

Insert after the closing `}` of the `@media (max-width:720px){` block, the line after `  .fdy-app__topbar{padding:0 var(--space-4);}` (line 165 before these insertions):

```css
/* Flush main (#146): for a screen that runs its own scroller, a chat. <main> drops its padding and
 * its share of the page scroll, __content is bounded to the viewport so the page stops scrolling,
 * and the screen puts its scroller inside (flex:1;min-height:0;overflow:auto). Placed after the
 * narrow block above, whose __main padding would otherwise win below the breakpoint. Positioned
 * because it clips. */
.fdy-app__main--flush{position:relative;padding:0;min-height:0;overflow:hidden;display:flex;flex-direction:column;}
.fdy-app__content:has(> .fdy-app__main--flush){height:100vh;height:100dvh;}
```

- [ ] **Step 5: Enhancer, header comment**

In `src/freeday-app-shell.js`, BEFORE (lines 20-23):

```js
 * wrapper binding @bind-NavOpen, an app persisting the collapsed preference, has to be able to
 * hear the change and to drive it, without owning the behaviour twice.
 * FreedayAppShell.init(root) for late-mounted markup.
 */
```

AFTER:

```js
 * wrapper binding @bind-NavOpen, an app persisting the collapsed preference, has to be able to
 * hear the change and to drive it, without owning the behaviour twice.
 *
 * Toggles are `.fdy-app__navtoggle` and every `[data-fdy-app-toggle]` that belongs to this shell,
 * handled by one click listener on the root (#146). Only `__sidebar` is required, so a shell with
 * no topbar can put its toggle in a chat header, and a toggle rendered after init gets its ARIA
 * state on arrival.
 * FreedayAppShell.init(root) for late-mounted markup.
 */
```

- [ ] **Step 6: Enhancer, constants**

BEFORE (lines 30-31):

```js
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),'
    + ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
```

AFTER:

```js
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),'
    + ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /* Every nav toggle: the topbar's own button and any button the app marks. */
  var TOGGLE = '.fdy-app__navtoggle, [data-fdy-app-toggle]';
  /* What can mount after init and needs its ARIA state on arrival. */
  var LATE = TOGGLE;
  var sidebarSeq = 0;
```

- [ ] **Step 7: Enhancer, parts**

BEFORE (lines 52-56):

```js
    var toggle = app.querySelector('.fdy-app__navtoggle');
    var sidebar = app.querySelector('.fdy-app__sidebar');
    if (!toggle || !sidebar) return;
    var content = app.querySelector('.fdy-app__content');
    var backdrop = app.querySelector('.fdy-app__backdrop');
```

AFTER:

```js
    var sidebar = app.querySelector('.fdy-app__sidebar');
    if (!sidebar) return;
    var content = app.querySelector('.fdy-app__content');
    var backdrop = app.querySelector('.fdy-app__backdrop');
    /* aria-controls needs an id to point at. */
    if (!sidebar.id) sidebar.id = 'fdy-app-sidebar-' + (++sidebarSeq);
```

- [ ] **Step 8: Enhancer, own toggles and the focus fallback**

BEFORE (line 70):

```js
    function navVisible() { return isOverlayMode() ? isOverlayOpen() : !isCollapsed(); }
```

AFTER:

```js
    function navVisible() { return isOverlayMode() ? isOverlayOpen() : !isCollapsed(); }

    /* This shell's toggles. A shell nested inside it (the docs page embeds one) keeps its own. */
    function toggles() {
      return Array.prototype.filter.call(app.querySelectorAll(TOGGLE), function (el) {
        return el.closest('.fdy-app') === app;
      });
    }

    /* Where focus goes when the control that opened the panel is gone: the first toggle a reader
       can see, then the page. */
    function fallbackFocus() {
      var shown = toggles().filter(function (el) { return el.getClientRects().length > 0; });
      return shown.length > 0 ? shown[0] : app.querySelector('#main');
    }
```

- [ ] **Step 9: Enhancer, `sync()` writes every toggle**

BEFORE (line 76):

```js
      toggle.setAttribute('aria-expanded', String(visible));
```

AFTER:

```js
      toggles().forEach(function (el) {
        el.setAttribute('aria-expanded', String(visible));
        el.setAttribute('aria-controls', sidebar.id);
      });
```

- [ ] **Step 10: Enhancer, `close()` fallback**

BEFORE (lines 108-112):

```js
      /* Back to the control that opened it. document.body is where a keyboard user gets stranded,
         so anything that is gone, detached or the body itself falls back to the toggle. */
      var target = (restoreTo && restoreTo !== document.body && document.contains(restoreTo))
        ? restoreTo : toggle;
      if (typeof target.focus === 'function') target.focus();
```

AFTER:

```js
      /* Back to the control that opened it. document.body is where a keyboard user gets stranded,
         so anything that is gone, detached or the body itself falls back to a visible toggle, then
         to #main. */
      var target = (restoreTo && restoreTo !== document.body && document.contains(restoreTo))
        ? restoreTo : fallbackFocus();
      if (target && typeof target.focus === 'function') target.focus();
```

- [ ] **Step 11: Enhancer, one delegated click listener**

BEFORE (lines 115-124):

```js
    toggle.addEventListener('click', function () {
      if (!isOverlayMode()) {
        app.classList.toggle('fdy-app--nav-collapsed');
        sync();
      } else if (isOverlayOpen()) {
        close();
      } else {
        open();
      }
    });
```

AFTER:

```js
    function toggleNav() {
      if (!isOverlayMode()) {
        app.classList.toggle('fdy-app--nav-collapsed');
        sync();
      } else if (isOverlayOpen()) {
        close();
      } else {
        open();
      }
    }

    /* One listener for every toggle, a toggle rendered after init included. */
    app.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest(TOGGLE) : null;
      if (el && el.closest('.fdy-app') === app) toggleNav();
    });
```

- [ ] **Step 12: Enhancer, late toggles**

BEFORE (lines 171-173):

```js
    sync();

    /* The same handle the other enhancers expose (`_fdyCombo` and friends): a host that binds its
```

AFTER:

```js
    /* A toggle that mounts later, a routed chat header, gets aria-expanded and aria-controls now
       instead of at the next nav change. */
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        for (var j = 0; j < records[i].addedNodes.length; j++) {
          var node = records[i].addedNodes[j];
          if (node.nodeType === 1 && (node.matches(LATE) || node.querySelector(LATE))) {
            sync();
            return;
          }
        }
      }
    }).observe(app, { childList: true, subtree: true });

    sync();

    /* The same handle the other enhancers expose (`_fdyCombo` and friends): a host that binds its
```

`grep -n "toggle\b" src/freeday-app-shell.js` must now find no use of a variable named `toggle` (only `toggles`, `toggleNav`, comments).

- [ ] **Step 13: Run the spec green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-regions.mjs browser/app-shell.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# fail 0`, and `# pass` equal to 11 plus the test count of `browser/app-shell.mjs` (11), so `# pass 22`.

- [ ] **Step 14: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/freeday-app-shell.js` | `var TOGGLE = '.fdy-app__navtoggle, [data-fdy-app-toggle]';` | `var TOGGLE = '.fdy-app__navtoggle';` | `wide, no topbar` |
| `src/freeday-app-shell.js` | `    if (!sidebar) return;` | `    if (!sidebar \|\| !app.querySelector('.fdy-app__navtoggle')) return;` (no backslashes in the real text) | `narrow, no topbar` |
| `src/freeday-app-shell.js` | `        el.setAttribute('aria-controls', sidebar.id);` | (delete) | `wide, no topbar` |
| `src/freeday-app-shell.js` | `            sync();\n            return;` | `            return;` | `a toggle rendered after init` |
| `src/freeday-app-shell.js` | `return shown.length > 0 ? shown[0] : app.querySelector('#main');` | `return shown.length > 0 ? shown[0] : null;` | `focus falls back to #main` |
| `src/freeday-app-shell.js` | `var shown = toggles().filter(function (el) { return el.getClientRects().length > 0; });` | `var shown = [];` | `the first visible toggle` |
| `src/freeday-app-shell.js` | `if (el && el.closest('.fdy-app') === app) toggleNav();` | `if (el) toggleNav();` | `a nested shell` |
| `src/components/app-shell.css` | `.fdy-app__banner{position:sticky;` | `.fdy-app__banner{position:relative;` | `the banner stays under the topbar` |
| `src/components/app-shell.css` | `.fdy-app--no-topbar .fdy-app__banner{top:0;}` | (delete) | `without a topbar the banner` |
| `src/components/app-shell.css` | `.fdy-app--static .fdy-app__banner{position:static;}` | (delete) | `--static shell` |
| `src/components/app-shell.css` | `.fdy-app__content:has(> .fdy-app__main--flush){height:100vh;height:100dvh;}` | (delete) | `flush main: no padding` |

For the narrow-padding rule, move instead of replacing: cut the two flush rules and their comment from after the media block and paste them before `@media (max-width:720px){`; `flush main keeps zero padding below the nav breakpoint` must fail; restore from `$SCRATCH`.

For the row with `\n`, use `python3` directly: `python3 -c "import sys;p='src/freeday-app-shell.js';s=open(p).read();o='            sync();\n            return;';assert s.count(o)==1;open(p,'w').write(s.replace(o,'            return;'))"`.

- [ ] **Step 15: Gates**

Expected: `js-checked` only; `# pass 285`, `# fail 0`; Blazor `Passed: 196`; blazor-server `# pass 11` (its shell still has a topbar and is unbound by these changes); `typecheck-clean`; full browser `# tests 702`, `# pass 702`, `# fail 0`, `# skipped 0`.

- [ ] **Step 16: Commit**

```bash
cd "<repo>"
git add src/components/app-shell.css src/freeday-app-shell.js dist/freeday.css dist/freeday.bundle.css dist/freeday-app-shell.js dist/freeday.js browser/shell-regions.mjs browser/fixtures/vanilla-app-shell-regions.html package.json
dashcheck
git commit -F - <<'MSG'
feat(shell): app-owned toggles, banner and flush main on the raw path (#146)

Any [data-fdy-app-toggle] inside the shell toggles the nav like .fdy-app__navtoggle, through one
click listener on the root, and gets aria-expanded and aria-controls, also when it mounts after
init. The enhancer needs only __sidebar now, and focus that lost its opener goes to the first
visible toggle, then #main. .fdy-app__banner sticks under the topbar (--fdy-app-topbar-h), at the
top with .fdy-app--no-topbar, and scrolls with a --static shell. .fdy-app__main--flush bounds the
content to the viewport for a screen with its own scroller.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 3: Shell regions in the typed wrappers (`#146` items 1-3, spec §3.1-3.3)

**Files:**
- Modify: `adapters/core/app-shell.js`, `adapters/core/app-shell.d.ts`
- Modify: `adapters/vue/components/FdyAppShell.vue`, `adapters/react/components/FdyAppShell.tsx`
- Modify: `adapters/blazor/FdyAppShell.razor`, `adapters/blazor/FdyAppShell.razor.cs`
- Modify: `test/blazor/FdyAppShellTests.cs` (4 tests)
- Modify: `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` (1 test)
- Create: `browser/shell-regions-wrappers.mjs`, `browser/entries/vue-shell-regions.js`, `browser/entries/react-shell-regions.tsx`, `browser/fixtures/vue-shell-regions.html`, `browser/fixtures/react-shell-regions.html`
- Modify: `browser/harness.mjs` (`buildEntries`), `package.json` (`scripts.test:browser`), `COMPONENTS.md` (the `FdyAppShell` props table and the Blazor sentence under it)

**Interfaces:**
- Consumes: Task 2's raw enhancer (Blazor gets the app toggle, the late-toggle observer and the focus fallback from it, Spec question 2); the CSS classes `.fdy-app__banner`, `.fdy-app--no-topbar`, `.fdy-app__main--flush` from Task 2; `withPage`, `findChrome`, `buildEntries`, `evalJS`, `waitFor`, `clickCenter`, `pressKey`, `setViewport`, `centerXY`, `cmd` from `browser/harness.mjs`.
- Produces:
  - Core: `TOGGLE_SELECTOR: string`; `shellToggles(root: HTMLElement): HTMLElement[]`; `toggleFrom(root: HTMLElement, target: EventTarget | null): HTMLElement | null`; `watchParts(root: HTMLElement, onAdded: () => void): () => void`; the private `LATE_PARTS` (Task 5 adds the handle to it) and `fallbackFocus(root)`. `shellParts(root).toggle` becomes the first own toggle. `applyShellState` writes `aria-expanded` and `aria-controls` on every own toggle; `restoreFocus` falls back to the first visible own toggle, then `#main`.
  - Vue: props `showTopbar?: boolean` (default `true`), `mainFlush?: boolean` (default `false`); slot `banner`; `title` empty renders no `<h1>`.
  - React: props `showTopbar?: boolean`, `banner?: ReactNode`, `mainFlush?: boolean`; `title` absent renders no `<h1>`.
  - Blazor: `[Parameter] bool ShowTopbar = true`, `RenderFragment? BannerContent`, `bool MainFlush`; private `_sidebarId`, `MainClass`.

**Existing assertions that change:** none. `browser/adapter.mjs` and `browser/entries/*-app-shell.*` pass `title: 'Invoices'` and click `.fdy-app__navtoggle`, which keeps working through the root listener; `test/blazor/FdyAppShellTests.cs` `It_renders_the_shell_the_enhancer_expects_to_find` passes `Title`, so its `<h1>` still renders.

- [ ] **Step 1: Write the Vue entry**

Create `browser/entries/vue-shell-regions.js`:

```js
// A Vue app on FdyAppShell with the #146 regions. The query string picks the shape: ?notitle drops
// the title, ?notopbar drops the topbar, ?banner adds a banner, ?flush makes <main> flush around an
// inner log. An app-owned toggle (data-fdy-app-toggle) sits in the page in every shape;
// window.shell.addToggle() mounts a second one after the shell, and window.shell.dropToggle()
// removes the first one while the nav is open.
import { createApp, h, ref } from 'vue';
import { FdyAppShell } from '../../adapters/vue/index.js';

const q = new URLSearchParams(location.search);
const late = ref(false);
const own = ref(true);
window.shell = {
  addToggle: () => { late.value = true; },
  dropToggle: () => { own.value = false; },
};

createApp({
  setup() {
    return () => h(FdyAppShell, {
      title: q.has('notitle') ? '' : 'Chat',
      showTopbar: !q.has('notopbar'),
      mainFlush: q.has('flush'),
    }, {
      brand: () => h('a', { class: 'fdy-app__brand', href: '#', id: 'brand' }, 'Acme'),
      nav: () => h('nav', { class: 'fdy-nav' }, [h('a', { class: 'fdy-nav__item', href: '#one', id: 'nav-one' }, 'One')]),
      ...(q.has('banner')
        ? { banner: () => h('div', { class: 'fdy-alert', role: 'status', id: 'banner-body' }, 'Offline: changes are queued.') }
        : {}),
      default: () => [
        late.value ? h('button', { id: 'late', type: 'button', class: 'fdy-btn', 'data-fdy-app-toggle': '' }, 'Late') : null,
        own.value
          ? h('button', { id: 'app-toggle', type: 'button', class: 'fdy-btn fdy-btn--ghost', 'data-fdy-app-toggle': '', 'aria-label': 'Conversations' }, 'Menu')
          : null,
        q.has('flush')
          ? h('div', { id: 'log', style: 'flex:1;min-height:0;overflow:auto' },
            Array.from({ length: 80 }, (_, i) => h('p', null, `Message ${i + 1}`)))
          : h('div', { id: 'body', style: 'height:2400px' }, 'Tall page'),
      ],
    });
  },
}).mount('#app');
```

- [ ] **Step 2: Write the React entry**

Create `browser/entries/react-shell-regions.tsx`:

```tsx
// A React app on FdyAppShell with the #146 regions; mirrors vue-shell-regions.js (same ids, query
// switches and window.shell probe) so one suite asserts both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyAppShell } from '../../adapters/react/index.js';

interface ShellProbe { addToggle: () => void; dropToggle: () => void }
declare global { interface Window { shell: ShellProbe } }

const q = new URLSearchParams(location.search);
window.shell = { addToggle: () => undefined, dropToggle: () => undefined };

function App(): JSX.Element {
  const [late, setLate] = useState<boolean>(false);
  const [own, setOwn] = useState<boolean>(true);
  window.shell.addToggle = (): void => setLate(true);
  window.shell.dropToggle = (): void => setOwn(false);
  return (
    <FdyAppShell
      title={q.has('notitle') ? undefined : 'Chat'}
      showTopbar={!q.has('notopbar')}
      mainFlush={q.has('flush')}
      banner={q.has('banner') ? <div className="fdy-alert" role="status" id="banner-body">Offline: changes are queued.</div> : undefined}
      brand={<a className="fdy-app__brand" href="#" id="brand">Acme</a>}
      nav={<nav className="fdy-nav"><a className="fdy-nav__item" href="#one" id="nav-one">One</a></nav>}
    >
      {late ? <button id="late" type="button" className="fdy-btn" data-fdy-app-toggle="">Late</button> : null}
      {own ? <button id="app-toggle" type="button" className="fdy-btn fdy-btn--ghost" data-fdy-app-toggle="" aria-label="Conversations">Menu</button> : null}
      {q.has('flush')
        ? <div id="log" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{Array.from({ length: 80 }, (_, i) => <p key={i}>Message {i + 1}</p>)}</div>
        : <div id="body" style={{ height: 2400 }}>Tall page</div>}
    </FdyAppShell>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

- [ ] **Step 3: Write the fixtures and register the entries**

Create `browser/fixtures/vue-shell-regions.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>fixture: vue FdyAppShell regions (#146)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<div id="app"></div>
<script src="../.build/vue-shell-regions.js"></script>
```

Create `browser/fixtures/react-shell-regions.html`: the same file with `react` for `vue` in the title and the script name (`../.build/react-shell-regions.js`).

In `browser/harness.mjs` `buildEntries()`, BEFORE:

```js
      join(HERE, 'entries', 'vue-theme.js'),
      join(HERE, 'entries', 'react-theme.tsx'),
    ],
```

AFTER:

```js
      join(HERE, 'entries', 'vue-theme.js'),
      join(HERE, 'entries', 'react-theme.tsx'),
      join(HERE, 'entries', 'vue-shell-regions.js'),
      join(HERE, 'entries', 'react-shell-regions.tsx'),
    ],
```

- [ ] **Step 4: Write the failing wrapper spec**

Create `browser/shell-regions-wrappers.mjs`:

```js
/* Browser regression spec: the #146 shell regions in the Vue and React FdyAppShell. Run via
 * `npm run test:browser`. Auto-skips without Chrome.
 *
 * The same contract browser/shell-regions.mjs holds the raw enhancer to, asserted on the wrappers,
 * which keep their own behaviour in adapters/core/app-shell.js. Every click and key is trusted CDP
 * input; every viewport is real, because the media query decides overlay mode. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const WIDE = [1000, 900];
const NARROW = [420, 900];
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null');
const attr = (p, selector, name) => p.evalJS(`document.querySelector(${JSON.stringify(selector)}).getAttribute(${JSON.stringify(name)})`);
const sidebarId = (p) => p.evalJS(`document.querySelector('.fdy-app > .fdy-app__sidebar').id`);

const COLLAPSED = `document.querySelector('.fdy-app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().width === 0`;
const EXPANDED = `!document.querySelector('.fdy-app').classList.contains('fdy-app--nav-collapsed') && document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().width > 100`;
const OPEN = `document.querySelector('.fdy-app').classList.contains('fdy-app--nav-open') && document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().left === 0`;
const SHUT = `!document.querySelector('.fdy-app').classList.contains('fdy-app--nav-open') && getComputedStyle(document.querySelector('.fdy-app__backdrop')).visibility === 'hidden'`;

const start = async (p, [w, h]) => {
  await p.setViewport(w, h);
  await p.waitFor(`!!document.querySelector('.fdy-app > .fdy-app__sidebar')`);
  await p.waitFor(`window.matchMedia('(min-width: 721px)').matches === ${w >= 721}`);
};
const wheel = async (p, x, y, dy) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy });
};

for (const [stack, file] of [['Vue', 'vue-shell-regions.html'], ['React', 'react-shell-regions.html']]) {
  test(`${stack}: no title renders no <h1>, and the topbar keeps its toggle`, { skip }, async () => {
    await withPage(fixture(file) + '?notitle', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__title') === null`), true);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__topbar > .fdy-app__navtoggle') !== null`), true);
    });
  });

  test(`${stack}: showTopbar false renders no header, marks the root, and the app toggle points at the sidebar`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__topbar') === null`), true);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--no-topbar')`), true);
      const id = await sidebarId(p);
      assert.match(id, /^fdy-app-sidebar-/);
      assert.equal(await attr(p, '#app-toggle', 'aria-controls'), id);
      assert.equal(await attr(p, '#app-toggle', 'aria-expanded'), 'true');
    });
  });

  test(`${stack}: wide, the app toggle collapses and restores the column`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, WIDE);
      await p.clickCenter('#app-toggle');
      await p.waitFor(COLLAPSED);
      assert.equal(await attr(p, '#app-toggle', 'aria-expanded'), 'false');
      await p.clickCenter('#app-toggle');
      await p.waitFor(EXPANDED);
      assert.equal(await attr(p, '#app-toggle', 'aria-expanded'), 'true');
    });
  });

  test(`${stack}: narrow, the app toggle opens the overlay; Escape closes it and focus returns to the app toggle`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, NARROW);
      await p.clickCenter('#app-toggle');
      await p.waitFor(OPEN);
      assert.equal(await active(p), 'brand');
      await p.pressKey('Escape');
      await p.waitFor(SHUT);
      assert.equal(await active(p), 'app-toggle');
    });
  });

  test(`${stack}: with the opener gone and no topbar, focus falls back to #main`, { skip }, async () => {
    await withPage(fixture(file) + '?notopbar', async (p) => {
      await start(p, NARROW);
      await p.clickCenter('#app-toggle');
      await p.waitFor(OPEN);
      await p.evalJS('window.shell.dropToggle()');
      await p.waitFor(`document.getElementById('app-toggle') === null`);
      await p.pressKey('Escape');
      await p.waitFor(SHUT);
      assert.equal(await active(p), 'main');
    });
  });

  test(`${stack}: a toggle mounted after the shell gets its ARIA state on arrival and works`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p, WIDE);
      await p.evalJS('window.shell.addToggle()');
      await p.waitFor(`!!document.getElementById('late') && document.getElementById('late').getAttribute('aria-expanded') === 'true'`);
      assert.equal(await attr(p, '#late', 'aria-controls'), await sidebarId(p));
      await p.clickCenter('#late');
      await p.waitFor(COLLAPSED);
      assert.equal(await attr(p, '.fdy-app__navtoggle', 'aria-expanded'), 'false', 'every toggle reports the same state');
    });
  });

  test(`${stack}: the banner sits between the topbar and main and stays under the topbar`, { skip }, async () => {
    await withPage(fixture(file) + '?banner', async (p) => {
      await start(p, WIDE);
      assert.deepEqual(await json(p, `[...document.querySelector('.fdy-app__content').children].map((el) => el.className)`),
        ['fdy-app__topbar', 'fdy-app__banner', 'fdy-app__main']);
      await wheel(p, 600, 600, 800);
      await p.waitFor('window.scrollY > 300');
      const bar = await json(p, `document.querySelector('.fdy-app__topbar').getBoundingClientRect()`);
      const banner = await json(p, `document.querySelector('.fdy-app__banner').getBoundingClientRect()`);
      assert.equal(Math.round(bar.top), 0);
      assert.equal(Math.round(banner.top), Math.round(bar.bottom));
    });
  });

  test(`${stack}: mainFlush drops the padding and the page scroll; the inner log scrolls`, { skip }, async () => {
    await withPage(fixture(file) + '?flush', async (p) => {
      await start(p, WIDE);
      assert.equal(await p.evalJS(`document.querySelector('.fdy-app__main').classList.contains('fdy-app__main--flush')`), true);
      assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('.fdy-app__main')).paddingTop`), '0px');
      const { x, y } = await p.centerXY('#log');
      await wheel(p, x, y, 600);
      await p.waitFor(`document.getElementById('log').scrollTop > 0`);
      assert.equal(await p.evalJS('window.scrollY'), 0);
    });
  });
}
```

In `package.json` `scripts.test:browser`, append ` browser/shell-regions-wrappers.mjs` after `browser/shell-regions.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-regions-wrappers.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 0`, `# fail 16`. The wrappers render an empty `<h1>`, ignore `showTopbar`, `banner` and `mainFlush`, give the sidebar no id, and only the built-in toggle has a click handler.

- [ ] **Step 5: Core, the toggles, the observer and the fallback**

In `adapters/core/app-shell.js`, BEFORE (lines 3-4):

```js
// The focus trap, `inert` bookkeeping and focus restore shared by FdyAppShell in the Vue, React and
// Blazor adapters. Kept here, plain ESM with a .d.ts sidecar, for the same reason as
```

AFTER:

```js
// The focus trap, `inert` bookkeeping and focus restore shared by FdyAppShell in the Vue and React
// adapters (Blazor binds to src/freeday-app-shell.js instead). Kept here, plain ESM with a .d.ts
// sidecar, for the same reason as
```

BEFORE (lines 20-34):

```js
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),'
  + ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The shell's parts, or nulls. Callers pass the root element they rendered.
 * @param {HTMLElement} root
 */
export function shellParts(root) {
  return {
    sidebar: root.querySelector('.fdy-app__sidebar'),
    content: root.querySelector('.fdy-app__content'),
    toggle: root.querySelector('.fdy-app__navtoggle'),
    backdrop: root.querySelector('.fdy-app__backdrop'),
  };
}
```

AFTER:

```js
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),'
  + ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Every nav toggle: the topbar's own button and any button the app marks (#146). */
export const TOGGLE_SELECTOR = '.fdy-app__navtoggle, [data-fdy-app-toggle]';

/* What can mount after the shell and needs its ARIA state on arrival. */
const LATE_PARTS = TOGGLE_SELECTOR;

/**
 * This shell's toggles, in document order. A shell nested inside it keeps its own.
 * @param {HTMLElement} root
 * @returns {HTMLElement[]}
 */
export function shellToggles(root) {
  return Array.from(root.querySelectorAll(TOGGLE_SELECTOR)).filter((el) => el.closest('.fdy-app') === root);
}

/**
 * The toggle a click landed on, if it belongs to this shell.
 * @param {HTMLElement} root
 * @param {EventTarget|null} target
 * @returns {HTMLElement|null}
 */
export function toggleFrom(root, target) {
  if (!(target instanceof Element)) return null;
  const el = target.closest(TOGGLE_SELECTOR);
  return el !== null && el.closest('.fdy-app') === root ? el : null;
}

/**
 * Call `onAdded` when a toggle (or, from the resizer on, the handle) mounts inside the shell, so a
 * part rendered after the last state change still gets its ARIA state.
 * @param {HTMLElement} root
 * @param {() => void} onAdded
 * @returns {() => void} stops watching
 */
export function watchParts(root, onAdded) {
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof Element && (node.matches(LATE_PARTS) || node.querySelector(LATE_PARTS) !== null)) {
          onAdded();
          return;
        }
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/**
 * The shell's parts, or nulls. Callers pass the root element they rendered.
 * @param {HTMLElement} root
 */
export function shellParts(root) {
  return {
    sidebar: root.querySelector('.fdy-app__sidebar'),
    content: root.querySelector('.fdy-app__content'),
    toggle: shellToggles(root)[0] ?? null,
    backdrop: root.querySelector('.fdy-app__backdrop'),
  };
}
```

BEFORE (lines 58-63):

```js
export function applyShellState(root, state) {
  const { sidebar, content, toggle } = shellParts(root);
  if (toggle) toggle.setAttribute('aria-expanded', String(state.navVisible));
  setInert(sidebar, !state.navVisible);
  setInert(content, state.overlay && state.navVisible);
}
```

AFTER:

```js
export function applyShellState(root, state) {
  const { sidebar, content } = shellParts(root);
  for (const toggle of shellToggles(root)) {
    toggle.setAttribute('aria-expanded', String(state.navVisible));
    if (sidebar !== null && sidebar.id !== '') toggle.setAttribute('aria-controls', sidebar.id);
  }
  setInert(sidebar, !state.navVisible);
  setInert(content, state.overlay && state.navVisible);
}
```

BEFORE (lines 84-96):

```js
/**
 * Put focus back where it came from. Anything gone, detached, or the body itself falls back to the
 * toggle: document.body is where a keyboard user gets stranded with nothing to press.
 * @param {HTMLElement} root
 * @param {Element|null} previous
 */
export function restoreFocus(root, previous) {
  const { toggle } = shellParts(root);
  const usable = previous !== null && previous !== document.body && document.contains(previous)
    && typeof previous.focus === 'function';
  const target = usable ? previous : toggle;
  if (target !== null && typeof target.focus === 'function') target.focus();
}
```

AFTER:

```js
/**
 * Put focus back where it came from. Anything gone, detached, or the body itself falls back to the
 * first toggle a reader can see, then to #main: document.body is where a keyboard user gets
 * stranded with nothing to press.
 * @param {HTMLElement} root
 * @param {Element|null} previous
 */
export function restoreFocus(root, previous) {
  const usable = previous !== null && previous !== document.body && document.contains(previous)
    && typeof previous.focus === 'function';
  const target = usable ? previous : fallbackFocus(root);
  if (target !== null && typeof target.focus === 'function') target.focus();
}

/** @param {HTMLElement} root @returns {HTMLElement|null} */
function fallbackFocus(root) {
  const shown = shellToggles(root).find((el) => el.getClientRects().length > 0);
  return shown ?? root.querySelector('#main');
}
```

In `adapters/core/app-shell.d.ts`, BEFORE (lines 25-30):

```ts
export declare function shellParts(root: HTMLElement): FdyShellParts;
export declare function focusablesIn(el: HTMLElement): HTMLElement[];
export declare function applyShellState(root: HTMLElement, state: FdyShellState): void;
export declare function focusPanel(root: HTMLElement): Element | null;
export declare function restoreFocus(root: HTMLElement, previous: Element | null): void;
export declare function trapTab(root: HTMLElement, event: KeyboardEvent): boolean;
```

AFTER:

```ts
/** Every nav toggle: `.fdy-app__navtoggle` and `[data-fdy-app-toggle]` (#146). */
export declare const TOGGLE_SELECTOR: string;

export declare function shellParts(root: HTMLElement): FdyShellParts;
/** This shell's toggles; a shell nested inside it keeps its own. */
export declare function shellToggles(root: HTMLElement): HTMLElement[];
/** The toggle a click landed on, if it belongs to this shell. */
export declare function toggleFrom(root: HTMLElement, target: EventTarget | null): HTMLElement | null;
/** Calls `onAdded` when a toggle (or the resize handle) mounts inside the shell; returns the stop function. */
export declare function watchParts(root: HTMLElement, onAdded: () => void): () => void;
export declare function focusablesIn(el: HTMLElement): HTMLElement[];
export declare function applyShellState(root: HTMLElement, state: FdyShellState): void;
export declare function focusPanel(root: HTMLElement): Element | null;
export declare function restoreFocus(root: HTMLElement, previous: Element | null): void;
export declare function trapTab(root: HTMLElement, event: KeyboardEvent): boolean;
```

And BEFORE (line 8):

```ts
  toggle: HTMLElement | null;
```

AFTER:

```ts
  /** The first toggle that belongs to this shell. */
  toggle: HTMLElement | null;
```

- [ ] **Step 6: Vue**

In `adapters/vue/components/FdyAppShell.vue`, BEFORE (lines 2-9):

```ts
import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue';
import {
  NAV_QUERY,
  applyShellState,
  focusPanel,
  restoreFocus,
  trapTab,
} from '../../core/app-shell.js';
```

AFTER:

```ts
import { computed, onBeforeUnmount, onMounted, ref, useId, watch, type ComputedRef, type Ref } from 'vue';
import {
  NAV_QUERY,
  applyShellState,
  focusPanel,
  restoreFocus,
  toggleFrom,
  trapTab,
  watchParts,
} from '../../core/app-shell.js';
```

BEFORE (line 27):

```ts
  title?: string;
```

AFTER:

```ts
  /** The topbar's `<h1>`. Empty (the default) with no `title` slot renders no heading, for a topbar that carries a breadcrumb (#146). */
  title?: string;
```

BEFORE (lines 34-35):

```ts
  navMode?: 'push' | 'overlay';
}>(), { navOpen: undefined, title: '', toggleLabel: 'Toggle navigation', navMode: 'push' });
```

AFTER:

```ts
  navMode?: 'push' | 'overlay';
  /** `false` renders no topbar and marks the root `fdy-app--no-topbar`; put a button with `data-fdy-app-toggle` in the page instead (#146). */
  showTopbar?: boolean;
  /** `<main>` without padding and without a share of the page scroll, for a screen that scrolls inside itself (#146). */
  mainFlush?: boolean;
}>(), { navOpen: undefined, title: '', toggleLabel: 'Toggle navigation', navMode: 'push', showTopbar: true, mainFlush: false });
```

BEFORE (lines 41-41):

```ts
const root: Ref<HTMLElement | null> = ref(null);
```

AFTER:

```ts
const root: Ref<HTMLElement | null> = ref(null);
/* aria-controls on every toggle needs an id to point at. */
const sidebarId: string = `fdy-app-sidebar-${useId()}`;
let stopWatching: (() => void) | null = null;
```

BEFORE (lines 62-64):

```ts
  const mode: string = props.navMode === 'overlay' ? ' fdy-app--nav-overlay' : '';
  if (overlay.value) return `fdy-app${mode}${navVisible.value ? ' fdy-app--nav-open' : ''}`;
  return `fdy-app${mode}${navVisible.value ? '' : ' fdy-app--nav-collapsed'}`;
```

AFTER:

```ts
  const mode: string = props.navMode === 'overlay' ? ' fdy-app--nav-overlay' : '';
  const bar: string = props.showTopbar ? '' : ' fdy-app--no-topbar';
  if (overlay.value) return `fdy-app${mode}${bar}${navVisible.value ? ' fdy-app--nav-open' : ''}`;
  return `fdy-app${mode}${bar}${navVisible.value ? '' : ' fdy-app--nav-collapsed'}`;
```

BEFORE (lines 87-89):

```ts
function onToggle(): void {
  setVisible(!navVisible.value);
}
```

AFTER:

```ts
/* One listener on the root for every toggle, the topbar's and the app's, a toggle mounted later
   included (#146). */
function onRootClick(e: MouseEvent): void {
  const el: HTMLElement | null = root.value;
  if (el !== null && toggleFrom(el, e.target) !== null) setVisible(!navVisible.value);
}
```

BEFORE (lines 148-155):

```ts
  const el: HTMLElement | null = root.value;
  if (el !== null) applyShellState(el, { navVisible: navVisible.value, overlay: overlay.value });
});

onBeforeUnmount((): void => {
  if (media !== null) media.removeEventListener('change', onMediaChange);
  document.removeEventListener('keydown', onKeydown);
});
```

AFTER:

```ts
  const el: HTMLElement | null = root.value;
  if (el !== null) {
    applyShellState(el, { navVisible: navVisible.value, overlay: overlay.value });
    stopWatching = watchParts(el, (): void => applyShellState(el, { navVisible: navVisible.value, overlay: overlay.value }));
  }
});

onBeforeUnmount((): void => {
  if (media !== null) media.removeEventListener('change', onMediaChange);
  document.removeEventListener('keydown', onKeydown);
  if (stopWatching !== null) stopWatching();
});
```

Template, BEFORE (lines 159-186):

```vue
  <div ref="root" :class="shellClass">
    <slot name="skip" />

    <aside class="fdy-app__sidebar" @click="onSidebarClick">
      <slot name="brand" />
      <slot name="nav" />
    </aside>

    <div class="fdy-app__content">
      <header class="fdy-app__topbar">
        <button
          class="fdy-app__navtoggle"
          type="button"
          :aria-label="toggleLabel"
          @click="onToggle"
        ><slot name="toggle-icon">&#9776;</slot></button>

        <h1 class="fdy-app__title">
          <slot name="title">{{ title }}</slot>
        </h1>

        <slot name="topbar" />
      </header>

      <main class="fdy-app__main" id="main" tabindex="-1">
        <slot />
      </main>
    </div>
```

AFTER:

```vue
  <div ref="root" :class="shellClass" @click="onRootClick">
    <slot name="skip" />

    <aside :id="sidebarId" class="fdy-app__sidebar" @click="onSidebarClick">
      <slot name="brand" />
      <slot name="nav" />
    </aside>

    <div class="fdy-app__content">
      <header v-if="showTopbar" class="fdy-app__topbar">
        <button
          class="fdy-app__navtoggle"
          type="button"
          :aria-label="toggleLabel"
        ><slot name="toggle-icon">&#9776;</slot></button>

        <h1 v-if="title !== '' || $slots.title" class="fdy-app__title">
          <slot name="title">{{ title }}</slot>
        </h1>

        <slot name="topbar" />
      </header>

      <div v-if="$slots.banner" class="fdy-app__banner"><slot name="banner" /></div>

      <main :class="mainFlush ? 'fdy-app__main fdy-app__main--flush' : 'fdy-app__main'" id="main" tabindex="-1">
        <slot />
      </main>
    </div>
```

- [ ] **Step 7: React**

In `adapters/react/components/FdyAppShell.tsx`, BEFORE (lines 1-9):

```tsx
import type { JSX, ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  NAV_QUERY,
  applyShellState,
  focusPanel,
  restoreFocus,
  trapTab,
} from '../../core/app-shell.js';
```

AFTER:

```tsx
import type { JSX, ReactNode } from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FdyShellState } from '../../core/app-shell.js';
import {
  NAV_QUERY,
  applyShellState,
  focusPanel,
  restoreFocus,
  toggleFrom,
  trapTab,
  watchParts,
} from '../../core/app-shell.js';
```

BEFORE (line 26):

```tsx
  title?: ReactNode;
```

AFTER:

```tsx
  /** The topbar's `<h1>`. Leave it out for a topbar that carries a breadcrumb: no heading renders (#146). */
  title?: ReactNode;
```

BEFORE (lines 39-40):

```tsx
  navMode?: 'push' | 'overlay';
}
```

AFTER:

```tsx
  navMode?: 'push' | 'overlay';
  /** `false` renders no topbar and marks the root `fdy-app--no-topbar`; put a button with `data-fdy-app-toggle` in the page instead (#146). */
  showTopbar?: boolean;
  /** A notice between the topbar and `<main>`, sticky under the topbar (#146). */
  banner?: ReactNode;
  /** `<main>` without padding and without a share of the page scroll, for a screen that scrolls inside itself (#146). */
  mainFlush?: boolean;
}

/* An optional region renders only when it holds something: React renders nothing for these too,
   but an empty <h1> or banner box would still be in the page. */
function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== '';
}
```

BEFORE (lines 43-44):

```tsx
  const rootRef = useRef<HTMLDivElement>(null);
  const restoreToRef = useRef<Element | null>(null);
```

AFTER:

```tsx
  const rootRef = useRef<HTMLDivElement>(null);
  const restoreToRef = useRef<Element | null>(null);
  /* aria-controls on every toggle needs an id to point at. */
  const sidebarId: string = 'fdy-app-sidebar-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
```

BEFORE (lines 60-62):

```tsx
  const overlay: boolean = !wide || navMode === 'overlay';
  const controlled: boolean = props.navOpen !== undefined;
  const navVisible: boolean = controlled ? props.navOpen === true : uncontrolled;
```

AFTER:

```tsx
  const overlay: boolean = !wide || navMode === 'overlay';
  const controlled: boolean = props.navOpen !== undefined;
  const navVisible: boolean = controlled ? props.navOpen === true : uncontrolled;
  const showTopbar: boolean = props.showTopbar !== false;
  /* Read by the observer below, which subscribes once. */
  const stateRef = useRef<FdyShellState>({ navVisible, overlay });
  stateRef.current = { navVisible, overlay };
```

BEFORE (lines 134-135):

```tsx
  useEffect((): (() => void) => {
    const onKeydown = (e: KeyboardEvent): void => {
```

AFTER:

```tsx
  /* A toggle that mounts later, a routed chat header, gets its ARIA state on arrival (#146). */
  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el === null) return undefined;
    return watchParts(el, (): void => applyShellState(el, stateRef.current));
  }, []);

  useEffect((): (() => void) => {
    const onKeydown = (e: KeyboardEvent): void => {
```

BEFORE (lines 152-158):

```tsx
  const modeClass: string = navMode === 'overlay' ? ' fdy-app--nav-overlay' : '';
  const shellClass: string = overlay
    ? `fdy-app${modeClass}${navVisible ? ' fdy-app--nav-open' : ''}`
    : `fdy-app${modeClass}${navVisible ? '' : ' fdy-app--nav-collapsed'}`;

  return (
    <div ref={rootRef} className={shellClass}>
```

AFTER:

```tsx
  const modeClass: string = navMode === 'overlay' ? ' fdy-app--nav-overlay' : '';
  const barClass: string = showTopbar ? '' : ' fdy-app--no-topbar';
  const shellClass: string = overlay
    ? `fdy-app${modeClass}${barClass}${navVisible ? ' fdy-app--nav-open' : ''}`
    : `fdy-app${modeClass}${barClass}${navVisible ? '' : ' fdy-app--nav-collapsed'}`;

  return (
    <div
      ref={rootRef}
      className={shellClass}
      onClick={(e): void => {
        // One listener for every toggle, the topbar's and the app's, a toggle mounted later included (#146).
        const el: HTMLDivElement | null = rootRef.current;
        if (el !== null && toggleFrom(el, e.target) !== null) setVisible(!navVisible);
      }}
    >
```

BEFORE (lines 161-162):

```tsx
      <aside
        className="fdy-app__sidebar"
```

AFTER:

```tsx
      <aside
        id={sidebarId}
        className="fdy-app__sidebar"
```

BEFORE (lines 175-189):

```tsx
      <div className="fdy-app__content">
        <header className="fdy-app__topbar">
          <button
            className="fdy-app__navtoggle"
            type="button"
            aria-label={props.toggleLabel ?? 'Toggle navigation'}
            onClick={(): void => setVisible(!navVisible)}
          >{props.toggleIcon ?? '☰'}</button>

          <h1 className="fdy-app__title">{props.title}</h1>

          {props.topbar}
        </header>

        <main className="fdy-app__main" id="main" tabIndex={-1}>{props.children}</main>
      </div>
```

AFTER:

```tsx
      <div className="fdy-app__content">
        {showTopbar ? (
          <header className="fdy-app__topbar">
            <button
              className="fdy-app__navtoggle"
              type="button"
              aria-label={props.toggleLabel ?? 'Toggle navigation'}
            >{props.toggleIcon ?? '☰'}</button>

            {hasContent(props.title) ? <h1 className="fdy-app__title">{props.title}</h1> : null}

            {props.topbar}
          </header>
        ) : null}

        {hasContent(props.banner) ? <div className="fdy-app__banner">{props.banner}</div> : null}

        <main className={props.mainFlush === true ? 'fdy-app__main fdy-app__main--flush' : 'fdy-app__main'} id="main" tabIndex={-1}>{props.children}</main>
      </div>
```

- [ ] **Step 8: Run the wrapper spec green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-regions-wrappers.mjs browser/adapter.mjs 2>&1 | grep -E "^# (pass|fail)"
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
```

Expected: `# fail 0`; `typecheck-clean`.

- [ ] **Step 9: Blazor, write the failing bUnit tests**

Append to `test/blazor/FdyAppShellTests.cs`, before the class's closing `}`:

```cs
    [Fact]
    public void Without_a_title_there_is_no_h1()
    {
        // #146: a topbar that carries a breadcrumb has no page title, and an empty <h1> is a heading
        // a screen reader announces as nothing.
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>();

        Assert.Empty(cut.FindAll(".fdy-app__title"));
        cut.Find(".fdy-app__navtoggle");
    }

    [Fact]
    public void ShowTopbar_false_renders_no_header_and_marks_the_root()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.ShowTopbar, false));

        Assert.Empty(cut.FindAll(".fdy-app__topbar"));
        Assert.Contains("fdy-app--no-topbar", cut.Find(".fdy-app").ClassList);
        // The app's own [data-fdy-app-toggle] points its aria-controls here.
        Assert.StartsWith("fdy-app-sidebar-", cut.Find(".fdy-app__sidebar").Id);
    }

    [Fact]
    public void BannerContent_renders_between_the_topbar_and_main()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.Title, "Chat")
            .Add(c => c.BannerContent, (RenderFragment)(b => b.AddMarkupContent(0, "<div class=\"fdy-alert\" id=\"offline\">Offline</div>"))));

        var order = cut.Find(".fdy-app__content").Children.Select(c => c.ClassName).ToList();
        Assert.Equal(new[] { "fdy-app__topbar", "fdy-app__banner", "fdy-app__main" }, order);
        cut.Find(".fdy-app__banner > #offline");
    }

    [Fact]
    public void MainFlush_adds_the_flush_class_and_no_banner_renders_without_content()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.MainFlush, true));

        Assert.Contains("fdy-app__main--flush", cut.Find(".fdy-app__main").ClassList);
        Assert.Empty(cut.FindAll(".fdy-app__banner"));
    }
```

```bash
cd "<repo>"
npm run test:blazor 2>&1 | tail -3
```

Expected: the build fails with `CS0117`/`CS1061` on `ShowTopbar`, `BannerContent` and `MainFlush`. That is the red state for a new parameter.

- [ ] **Step 10: Blazor, implement**

In `adapters/blazor/FdyAppShell.razor`, BEFORE (lines 12-46):

```razor
    <aside class="fdy-app__sidebar">
        @BrandContent
        @NavContent
    </aside>

    <div class="fdy-app__content">
        <header class="fdy-app__topbar">
            <button class="fdy-app__navtoggle" type="button" aria-label="@ToggleLabel">
                @if (ToggleIcon is not null)
                {
                    @ToggleIcon
                }
                else
                {
                    <text>&#9776;</text>
                }
            </button>

            <h1 class="fdy-app__title">
                @if (TitleContent is not null)
                {
                    @TitleContent
                }
                else
                {
                    @Title
                }
            </h1>

            @TopbarContent
        </header>

        <main class="fdy-app__main" id="main" tabindex="-1">
            @ChildContent
        </main>
    </div>
```

AFTER:

```razor
    <aside class="fdy-app__sidebar" id="@_sidebarId">
        @BrandContent
        @NavContent
    </aside>

    <div class="fdy-app__content">
        @if (ShowTopbar)
        {
            <header class="fdy-app__topbar">
                <button class="fdy-app__navtoggle" type="button" aria-label="@ToggleLabel">
                    @if (ToggleIcon is not null)
                    {
                        @ToggleIcon
                    }
                    else
                    {
                        <text>&#9776;</text>
                    }
                </button>

                @if (TitleContent is not null || !string.IsNullOrEmpty(Title))
                {
                    <h1 class="fdy-app__title">
                        @if (TitleContent is not null)
                        {
                            @TitleContent
                        }
                        else
                        {
                            @Title
                        }
                    </h1>
                }

                @TopbarContent
            </header>
        }

        @if (BannerContent is not null)
        {
            <div class="fdy-app__banner">@BannerContent</div>
        }

        <main class="@MainClass" id="main" tabindex="-1">
            @ChildContent
        </main>
    </div>
```

In `adapters/blazor/FdyAppShell.razor.cs`, BEFORE (lines 22-24):

```cs
    /// <summary>Plain-text page title; ignored when <see cref="TitleContent"/> is supplied.</summary>
    [Parameter] public string Title { get; set; } = string.Empty;
    [Parameter] public RenderFragment? TitleContent { get; set; }
```

AFTER:

```cs
    /// <summary>Plain-text page title; ignored when <see cref="TitleContent"/> is supplied. Empty
    /// (the default) with no <see cref="TitleContent"/> renders no <c>&lt;h1&gt;</c>, for a topbar
    /// that carries a breadcrumb (#146).</summary>
    [Parameter] public string Title { get; set; } = string.Empty;
    [Parameter] public RenderFragment? TitleContent { get; set; }

    /// <summary>Render the topbar (the default). <c>false</c> drops it and marks the root
    /// <c>fdy-app--no-topbar</c>; put a button with <c>data-fdy-app-toggle</c> in the page
    /// instead, which the enhancer handles like the built-in toggle (#146).</summary>
    [Parameter] public bool ShowTopbar { get; set; } = true;

    /// <summary>A notice between the topbar and <c>&lt;main&gt;</c>, sticky under the topbar (#146).</summary>
    [Parameter] public RenderFragment? BannerContent { get; set; }

    /// <summary><c>&lt;main&gt;</c> without padding and without a share of the page scroll, for a
    /// screen that scrolls inside itself (#146).</summary>
    [Parameter] public bool MainFlush { get; set; }
```

BEFORE (lines 54-55):

```cs
    private string ShellClass =>
        NavMode == FdyNavMode.Overlay ? "fdy-app fdy-app--nav-overlay" : "fdy-app";
```

AFTER:

```cs
    private string ShellClass =>
        "fdy-app"
        + (NavMode == FdyNavMode.Overlay ? " fdy-app--nav-overlay" : "")
        + (ShowTopbar ? "" : " fdy-app--no-topbar");

    private string MainClass => MainFlush ? "fdy-app__main fdy-app__main--flush" : "fdy-app__main";

    /// <summary>The target of every toggle's <c>aria-controls</c>.</summary>
    private readonly string _sidebarId = "fdy-app-sidebar-" + Guid.NewGuid().ToString("N");
```

```bash
cd "<repo>"
npm run test:blazor 2>&1 | tail -3
```

Expected: `Passed!  - Failed: 0, Passed: 200`.

- [ ] **Step 11: Blazor Server, an app-owned toggle on the real runtime**

In `test/blazor-server/Components/Pages/Harness.razor`, BEFORE (lines 19-20):

```razor
        <div class="fdy-page">
            <FdyCombo TValue="string" @bind-Value="_pick" Options="_options" Id="cb" Placeholder="Pick one" />
```

AFTER:

```razor
        <div class="fdy-page">
            <button class="fdy-btn fdy-btn--ghost" type="button" id="app-toggle" data-fdy-app-toggle>Menu</button>
            <span id="nav-state">@(_navOpen?.ToString() ?? "unset")</span>
            <FdyCombo TValue="string" @bind-Value="_pick" Options="_options" Id="cb" Placeholder="Pick one" />
```

Append to `browser/blazor-server.mjs`:

```js
test('an app-owned [data-fdy-app-toggle] collapses the nav and @bind-NavOpen follows (#146)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.getElementById('nav-state').textContent === 'True'`);
    assert.equal(await p.evalJS(`document.getElementById('app-toggle').getAttribute('aria-expanded')`), 'true');
    assert.equal(await p.evalJS(`document.getElementById('app-toggle').getAttribute('aria-controls')`),
      await p.evalJS(`document.querySelector('[data-fdy-app] > .fdy-app__sidebar').id`));
    await p.clickCenter('#app-toggle');
    await p.waitFor(`document.getElementById('nav-state').textContent === 'False'`);
    assert.equal(await p.evalJS(`document.getElementById('app-toggle').getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.evalJS(`document.querySelector('[data-fdy-app]').classList.contains('fdy-app--nav-collapsed')`), true);
  });
});
```

```bash
cd "<repo>"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
```

Expected: `# pass 12`, `# fail 0`, `# skipped 0`. It passes on the first run because Task 2 gave the raw enhancer the toggle; it is the proof that Blazor, which binds to that enhancer, gets it too, and it fails under the raw-enhancer mutation in Step 13.

- [ ] **Step 12: COMPONENTS rows**

In `COMPONENTS.md`, the `### Props — \`<FdyAppShell>\`` table. BEFORE (the `toggleLabel?` row):

```markdown
| `toggleLabel?` | `string` | Accessible name for the nav toggle button. |
```

AFTER:

```markdown
| `toggleLabel?` | `string` | Accessible name for the nav toggle button. |
| `showTopbar?` | `boolean` | Default `true`. `false` renders no topbar and adds `fdy-app--no-topbar`; put a button with `data-fdy-app-toggle` in the page instead (a chat header), and the shell handles it like the built-in toggle. Blazor `ShowTopbar`. |
| `banner?` | `ReactNode` | React. A notice between the topbar and `<main>`, sticky under the topbar. Vue: the `banner` slot. Blazor `BannerContent`. |
| `mainFlush?` | `boolean` | `<main>` with no padding and no share of the page scroll, for a screen that scrolls inside itself. Blazor `MainFlush`. |
```

And in the `title?` row, BEFORE:

```markdown
| `title?` | `string` (Vue) · `ReactNode` | Topbar title, rendered as the document's `<h1>`:
```

AFTER:

```markdown
| `title?` | `string` (Vue) · `ReactNode` | Leave it empty and no `<h1>` renders, for a topbar that carries a breadcrumb. Otherwise the topbar title, rendered as the document's `<h1>`:
```

BEFORE (the two lines under the table):

```markdown
Blazor takes the regions as `RenderFragment`s — `BrandContent`, `NavContent`, `TopbarContent`,
`SkipContent`, `TitleContent`, `ChildContent` — and binds with `@bind-NavOpen`.
```

AFTER:

```markdown
Blazor takes the regions as `RenderFragment`s (`BrandContent`, `NavContent`, `TopbarContent`,
`SkipContent`, `TitleContent`, `BannerContent`, `ChildContent`), takes `ShowTopbar` and `MainFlush`
as parameters, and binds with `@bind-NavOpen`.
```

Run `/humanizer:humanizer` over the new row text and the sentence, then:

```bash
cd "<repo>"
node --test test/docs.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# fail 0` (the prop-parity guard reads `showTopbar`, `mainFlush` from Vue and `banner` from React).

- [ ] **Step 13: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/core/app-shell.js` | `export const TOGGLE_SELECTOR = '.fdy-app__navtoggle, [data-fdy-app-toggle]';` | `export const TOGGLE_SELECTOR = '.fdy-app__navtoggle';` | `wide, the app toggle` (both stacks) |
| `adapters/core/app-shell.js` | `    if (sidebar !== null && sidebar.id !== '') toggle.setAttribute('aria-controls', sidebar.id);` | (delete) | `showTopbar false renders no header` |
| `adapters/core/app-shell.js` | `  return shown ?? root.querySelector('#main');` | `  return shown ?? null;` | `focus falls back to #main` |
| `adapters/core/app-shell.js` | `          onAdded();` | (delete) | `a toggle mounted after the shell` |
| `adapters/vue/components/FdyAppShell.vue` | `<header v-if="showTopbar" class="fdy-app__topbar">` | `<header class="fdy-app__topbar">` | `Vue: showTopbar false` |
| `adapters/vue/components/FdyAppShell.vue` | `<h1 v-if="title !== '' \|\| $slots.title" class="fdy-app__title">` (no backslashes in the real text) | `<h1 class="fdy-app__title">` | `Vue: no title` |
| `adapters/vue/components/FdyAppShell.vue` | `<div v-if="$slots.banner" class="fdy-app__banner"><slot name="banner" /></div>` | (delete) | `Vue: the banner sits` |
| `adapters/vue/components/FdyAppShell.vue` | `  <div ref="root" :class="shellClass" @click="onRootClick">` | `  <div ref="root" :class="shellClass">` | `Vue: wide, the app toggle` |
| `adapters/vue/components/FdyAppShell.vue` | `<main :class="mainFlush ? 'fdy-app__main fdy-app__main--flush' : 'fdy-app__main'"` | `<main class="fdy-app__main"` | `Vue: mainFlush` |
| `adapters/react/components/FdyAppShell.tsx` | `    return watchParts(el, (): void => applyShellState(el, stateRef.current));` | `    return undefined;` | `React: a toggle mounted after the shell` |
| `adapters/react/components/FdyAppShell.tsx` | `        id={sidebarId}` | (delete) | `React: showTopbar false` |
| `adapters/react/components/FdyAppShell.tsx` | `{hasContent(props.banner) ? <div className="fdy-app__banner">{props.banner}</div> : null}` | (delete) | `React: the banner sits` |
| `adapters/blazor/FdyAppShell.razor` | `@if (TitleContent is not null \|\| !string.IsNullOrEmpty(Title))` (no backslashes in the real text) | `@if (true)` | `Without_a_title_there_is_no_h1` |
| `adapters/blazor/FdyAppShell.razor` | `        @if (ShowTopbar)` | `        @if (true)` | `ShowTopbar_false_renders_no_header_and_marks_the_root` |
| `adapters/blazor/FdyAppShell.razor.cs` | `    private string MainClass => MainFlush ? "fdy-app__main fdy-app__main--flush" : "fdy-app__main";` | `    private string MainClass => "fdy-app__main";` | `MainFlush_adds_the_flush_class` |
| `src/freeday-app-shell.js` | `var TOGGLE = '.fdy-app__navtoggle, [data-fdy-app-toggle]';` | `var TOGGLE = '.fdy-app__navtoggle';` | blazor-server `an app-owned [data-fdy-app-toggle]` |

Browser rows: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test --test-name-pattern='<pattern>' browser/shell-regions-wrappers.mjs`. bUnit rows: `npm run test:blazor -- --filter "FullyQualifiedName~<name>"`; `touch` the Blazor file after restoring it. The last row needs `node tokens/build.mjs` before and after, and runs `npm run test:blazor-server`.

- [ ] **Step 14: Gates**

Expected: `js-checked` only; `# pass 285`, `# fail 0`; Blazor `Passed: 200`; blazor-server `# pass 12`; `typecheck-clean`; full browser `# tests 718`, `# pass 718`, `# fail 0`, `# skipped 0`.

- [ ] **Step 15: Commit**

```bash
cd "<repo>"
git add adapters/core/app-shell.js adapters/core/app-shell.d.ts adapters/vue/components/FdyAppShell.vue adapters/react/components/FdyAppShell.tsx adapters/blazor/FdyAppShell.razor adapters/blazor/FdyAppShell.razor.cs test/blazor/FdyAppShellTests.cs test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs browser/shell-regions-wrappers.mjs browser/entries/vue-shell-regions.js browser/entries/react-shell-regions.tsx browser/fixtures/vue-shell-regions.html browser/fixtures/react-shell-regions.html browser/harness.mjs package.json COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(shell): optional title, showTopbar, banner and mainFlush in FdyAppShell (#146)

Vue, React and Blazor render no <h1> without a title, drop the topbar with showTopbar=false
(ShowTopbar), render a banner between the topbar and <main> (Vue slot, React banner, Blazor
BannerContent) and a flush <main> with mainFlush (MainFlush). The Vue and React shells handle every
[data-fdy-app-toggle] through one click listener on the root, give the sidebar an id for
aria-controls, watch for toggles that mount later, and send focus that lost its opener to the
first visible toggle, then #main. Blazor gets that behaviour from the raw enhancer.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 4: Resizable sidebar on the raw path (`#146` item 4, spec §3.4)

**Files:**
- Modify: `src/components/app-shell.css` (after Task 2's `.fdy-app--static .fdy-app__banner` line)
- Modify: `src/freeday-app-shell.js` (header comment, constants, `TEXT`, `initShell`, the handle, `window.FreedayAppShell`)
- Modify: `test/contrast.test.mjs` (one pair), `test/docs.test.mjs` (strings table)
- Create: `browser/shell-resize.mjs`, `browser/fixtures/vanilla-app-shell-resize.html`
- Modify: `package.json` (`scripts.test:browser`)
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`, `dist/freeday-app-shell.js`, `dist/freeday.js`

**Interfaces:**
- Consumes: Task 2's `TOGGLE`, `LATE`, `sidebarSeq`, `toggles()`, `fallbackFocus()`, `sync()`, `isOverlayMode()`, `navVisible()`; `withPage`, `findChrome`, `evalJS`, `waitFor`, `clickCenter`, `hoverCenter`, `dragFromTo`, `pressKey`, `pressEnter`, `setViewport`, `centerXY`, `axName`, `cmd` from `browser/harness.mjs`.
- Produces:
  - CSS: `.fdy-app__resizer`, the state class `.fdy-app--resizing`.
  - Markup API: `data-fdy-app-resizable`, `data-fdy-app-sidebar-min`, `data-fdy-app-sidebar-max` (px integers, read on every use), `data-fdy-text-resize`.
  - Event: `fdy-app-resize`, bubbling, `detail: { width: number | null }`.
  - API: `FreedayAppShell.setWidth(root: Element, px: number | null): void` (throws `TypeError` for anything else); handle method `app._fdyAppShell.setWidth(px)`.
  - Module constants `RESIZER = '.fdy-app__resizer'`, `SIDEBAR_MIN = 192`, `SIDEBAR_MAX = 480`, `STEP = 16`, `TEXT.resize`. Task 5's core copies the three numbers; Task 5's Blazor wrapper calls `FreedayAppShell.setWidth` and subscribes to `fdy-app-resize`.

**Existing assertions that change:**
- `test/docs.test.mjs` `the enhancers ship exactly these strings (#006)`: the expected object gains `'freeday-app-shell.js': { resize: 'Resize navigation' }`.
- `test/contrast.test.mjs`: one `add()` inside the existing per-theme pair list; the node test count stays 285.

- [ ] **Step 1: Write the fixture**

Create `browser/fixtures/vanilla-app-shell-resize.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>fixture: resizable app shell sidebar (#146)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
</head>
<body>
  <div class="fdy-app" id="app" data-fdy-app data-fdy-app-resizable>
    <aside class="fdy-app__sidebar">
      <a class="fdy-app__brand" href="#" id="brand">Acme</a>
      <nav class="fdy-nav">
        <a class="fdy-nav__item" href="#one" id="nav-one"><span class="fdy-nav__label">One</span></a>
      </nav>
    </aside>
    <div class="fdy-app__content">
      <header class="fdy-app__topbar">
        <button class="fdy-app__navtoggle" id="toggle" type="button" aria-label="Toggle navigation">&#9776;</button>
        <h1 class="fdy-app__title">Orders</h1>
      </header>
      <main class="fdy-app__main" id="main" tabindex="-1"><p>Page</p></main>
    </div>
    <div class="fdy-app__backdrop" id="backdrop"></div>
  </div>
<script>
  /* The query string shapes the root before the enhancer runs: ?min=&max= set the bounds, ?label=
     overrides the handle's label, ?authored writes the handle into the markup. */
  (function () {
    var q = new URLSearchParams(location.search);
    var app = document.getElementById('app');
    if (q.has('min')) app.setAttribute('data-fdy-app-sidebar-min', q.get('min'));
    if (q.has('max')) app.setAttribute('data-fdy-app-sidebar-max', q.get('max'));
    if (q.has('label')) app.setAttribute('data-fdy-text-resize', q.get('label'));
    if (q.has('authored')) {
      document.querySelector('.fdy-app__sidebar').insertAdjacentHTML('afterend',
        '<div class="fdy-app__resizer" id="authored" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Nav width"></div>');
    }
    window.resizes = [];
    app.addEventListener('fdy-app-resize', function (e) { window.resizes.push(e.detail.width); });
  })();
</script>
<script src="../../dist/freeday.js"></script>
<script>
  window.sidebarWidth = function () {
    return Math.round(document.querySelector('#app > .fdy-app__sidebar').getBoundingClientRect().width);
  };
  window.inlineWidth = function () {
    return document.getElementById('app').style.getPropertyValue('--fdy-app-sidebar-w');
  };
  /* A colour resolved the way the stylesheet resolves it, for comparing computed values. */
  window.resolved = function (token) {
    var probe = document.createElement('div');
    probe.style.background = 'var(' + token + ')';
    document.getElementById('main').appendChild(probe);
    var c = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return c;
  };
</script>
</body>
</html>
```

- [ ] **Step 2: Write the failing spec**

Create `browser/shell-resize.mjs`:

```js
/* Browser regression spec: the resizable sidebar on the raw path (#146 item 4). Run via
 * `npm run test:browser`. Auto-skips without Chrome.
 *
 * Drags, keys and double-clicks are trusted CDP input. The kit writes the width while it moves and
 * reports it when it settles (each key, each reset, the end of a drag), so every assertion on the
 * event reads window.resizes, the list the fixture collects. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-app-shell-resize.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const HANDLE = '#app > .fdy-app__resizer';
const READY = `document.readyState === "complete" && document.getElementById('app').dataset.fdyAppShellReady === '1'`;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const attr = (p, name) => p.evalJS(`document.querySelector('${HANDLE}').getAttribute(${JSON.stringify(name)})`);
const settled = (px) => `window.sidebarWidth() === ${px}`;

const start = async (p) => {
  await p.setViewport(1000, 900);
  await p.waitFor(READY);
  await p.waitFor(settled(248));
};

/* A real double-click: two press/release pairs at one point, clickCount 1 then 2. */
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};

test('data-fdy-app-resizable inserts a labelled separator after the sidebar', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const a = await json(p, `(() => { const r = document.querySelector('${HANDLE}'); const s = document.querySelector('#app > .fdy-app__sidebar');
      return { after: r.previousElementSibling === s, role: r.getAttribute('role'), orientation: r.getAttribute('aria-orientation'),
               tabindex: r.getAttribute('tabindex'), controls: r.getAttribute('aria-controls') === s.id, min: r.getAttribute('aria-valuemin'),
               max: r.getAttribute('aria-valuemax'), now: r.getAttribute('aria-valuenow'), hidden: r.hidden }; })()`);
    assert.deepEqual(a, { after: true, role: 'separator', orientation: 'vertical', tabindex: '0', controls: true,
      min: '192', max: '480', now: '248', hidden: false });
    assert.equal(await p.axName(HANDLE), 'Resize navigation');
  });
});

test('a drag resizes the sidebar live and reports once, on release', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x + 100, y, async () => {
      assert.equal(await p.evalJS(`document.getElementById('app').classList.contains('fdy-app--resizing')`), true);
      assert.equal(await p.evalJS('window.sidebarWidth()'), 348, 'the width follows the pointer with no transition');
      assert.deepEqual(await json(p, 'window.resizes'), [], 'nothing is reported mid-drag');
    });
    assert.deepEqual(await json(p, 'window.resizes'), [348]);
    assert.equal(await p.evalJS('window.inlineWidth()'), '348px');
    assert.equal(await attr(p, 'aria-valuenow'), '348');
    assert.equal(await p.evalJS(`document.getElementById('app').classList.contains('fdy-app--resizing')`), false);
  });
});

test('a drag past the bounds stops at the min and at the max', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    let { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x - 200, y);
    assert.equal(await p.evalJS('window.sidebarWidth()'), 192);
    ({ x, y } = await p.centerXY(HANDLE));
    await p.dragFromTo(x, y, x + 500, y);
    assert.equal(await p.evalJS('window.sidebarWidth()'), 480);
    assert.deepEqual(await json(p, 'window.resizes'), [192, 480]);
  });
});

test('arrow keys step 16px, Home and End go to the bounds, Enter does nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('ArrowRight');
    await p.pressKey('ArrowLeft');
    await p.pressKey('Home');
    await p.pressKey('End');
    await p.pressEnter();
    assert.deepEqual(await json(p, 'window.resizes'), [264, 248, 192, 480]);
    assert.equal(await attr(p, 'aria-valuenow'), '480');
    await p.waitFor(settled(480));
  });
});

test('a double-click resets to the stylesheet default and reports null', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('ArrowRight');
    await p.waitFor(settled(264));
    const { x, y } = await p.centerXY(HANDLE);
    await dblClickAt(p, x, y);
    await p.waitFor(`window.resizes.length === 2`);
    assert.deepEqual(await json(p, 'window.resizes'), [264, null]);
    assert.equal(await p.evalJS('window.inlineWidth()'), '');
    assert.equal(await attr(p, 'aria-valuenow'), '248');
  });
});

test('the handle is hidden while the nav is collapsed and while it floats', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.clickCenter('#toggle');
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
    await p.clickCenter('#toggle');
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === false`);
    await p.setViewport(420, 900);
    await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
  });
});

test('data-fdy-app-sidebar-min and -max set the bounds', { skip }, async () => {
  await withPage(PAGE + '?min=160&max=320', async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(READY);
    assert.equal(await attr(p, 'aria-valuemin'), '160');
    assert.equal(await attr(p, 'aria-valuemax'), '320');
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('Home');
    await p.pressKey('End');
    assert.deepEqual(await json(p, 'window.resizes'), [160, 320]);
  });
});

test('FreedayAppShell.setWidth applies a stored width, reports only a clamp, and null resets', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`FreedayAppShell.setWidth(document.getElementById('app'), 300)`);
    assert.equal(await p.evalJS('window.inlineWidth()'), '300px');
    assert.deepEqual(await json(p, 'window.resizes'), [], 'a width the host already holds is not reported back');
    await p.evalJS(`FreedayAppShell.setWidth(document.getElementById('app'), 900)`);
    assert.equal(await p.evalJS('window.inlineWidth()'), '480px');
    assert.deepEqual(await json(p, 'window.resizes'), [480], 'the clamp is reported so the host can follow');
    await p.evalJS(`FreedayAppShell.setWidth(document.getElementById('app'), null)`);
    assert.equal(await p.evalJS('window.inlineWidth()'), '');
    assert.equal(await p.evalJS(`(() => { try { FreedayAppShell.setWidth(document.getElementById('app'), '300'); return 'no throw'; } catch (e) { return e.name; } })()`),
      'TypeError');
  });
});

test('data-fdy-text-resize relabels the inserted handle; an authored handle is adopted as written', { skip }, async () => {
  await withPage(PAGE + '?label=Ubah%20lebar%20navigasi', async (p) => {
    await start(p);
    assert.equal(await p.axName(HANDLE), 'Ubah lebar navigasi');
  });
  await withPage(PAGE + '?authored', async (p) => {
    await start(p);
    assert.equal(await p.evalJS(`document.querySelectorAll('#app > .fdy-app__resizer').length`), 1);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').id`), 'authored');
    assert.equal(await p.axName(HANDLE), 'Nav width');
    assert.equal(await attr(p, 'aria-valuenow'), '248', 'the adopted handle gets its values');
  });
});

test('the hairline shows on hover in --color-control-border, in both themes', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const after = `getComputedStyle(document.querySelector('${HANDLE}'), '::after').backgroundColor`;
    assert.equal(await p.evalJS(after), 'rgba(0, 0, 0, 0)', 'no hairline at rest');
    await p.hoverCenter(HANDLE);
    await p.waitFor(`${after} === window.resolved('--color-control-border')`);
    await p.evalJS(`document.documentElement.setAttribute('data-theme', 'dark')`);
    await p.waitFor(`${after} === window.resolved('--color-control-border')`);
  });
});

test('Tab reaches the handle after the nav, and it shows the focus ring', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.getElementById('nav-one').focus()`);
    await p.pressKey('Tab');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${HANDLE}')`), true);
    assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('${HANDLE}'), '::before').outlineStyle`), 'solid');
  });
});
```

In `package.json` `scripts.test:browser`, append ` browser/shell-resize.mjs` after `browser/shell-regions-wrappers.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-resize.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 0`, `# fail 11`: there is no handle yet.

- [ ] **Step 3: Contrast pair and strings table**

In `test/contrast.test.mjs`, BEFORE (line 130):

```js
for (const s of SURF) add('--color-control-border', s, UI_MARGIN, `control border (input/select/checkbox…) on ${s}`);
```

AFTER:

```js
for (const s of SURF) add('--color-control-border', s, UI_MARGIN, `control border (input/select/checkbox…) on ${s}`);
/* The resize handle's hairline (#146) is drawn over the sidebar, which is surface-raised; the
   content side, surface-2, is covered by the loop above. */
add('--color-control-border', '--color-surface-raised', AA_UI, 'shell resize hairline over the sidebar (#146)');
```

In `test/docs.test.mjs` `the enhancers ship exactly these strings (#006)`, BEFORE:

```js
  assert.deepEqual(tables, {
    'freeday-board.js': {
```

AFTER:

```js
  assert.deepEqual(tables, {
    'freeday-app-shell.js': {
      resize: 'Resize navigation',
    },
    'freeday-board.js': {
```

```bash
cd "<repo>"
node --test test/contrast.test.mjs test/docs.test.mjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```

Expected: one `not ok` (`the enhancers ship exactly these strings (#006)`: the enhancer has no `TEXT` table yet). The contrast file passes: the pair measures 3.86:1 light and 4.88:1 dark (Spec question 1).

- [ ] **Step 4: CSS**

In `src/components/app-shell.css`, insert after Task 2's line `.fdy-app--static .fdy-app__banner{position:static;}`:

```css
/* Resize handle (#146): a zero-width flex item between the sidebar and the content, sticky like the
 * sidebar. ::before is the hit area, --space-1 each side of the edge, and carries the focus ring;
 * ::after is a hairline over the sidebar's own border, shown on hover, on focus and while dragging,
 * in --color-control-border (a control's edge, asserted at 3:1 on the sidebar). While a drag runs
 * the root carries --resizing: the width follows the pointer with no transition and no text gets
 * selected. The enhancer hides the handle while the nav is collapsed or floating. */
.fdy-app__resizer{position:sticky;top:0;align-self:flex-start;flex:none;width:0;height:100vh;height:100dvh;z-index:21;cursor:col-resize;touch-action:none;}
.fdy-app__resizer::before{content:"";position:absolute;top:0;bottom:0;left:calc(var(--space-1) * -1);right:calc(var(--space-1) * -1);}
.fdy-app__resizer::after{content:"";position:absolute;top:0;bottom:0;left:calc(var(--bw) * -1);width:var(--bw);background:transparent;transition:background var(--dur-fast) var(--ease-standard);}
.fdy-app__resizer:hover::after,.fdy-app__resizer:focus-visible::after,.fdy-app--resizing .fdy-app__resizer::after{background:var(--color-control-border);}
.fdy-app__resizer:focus-visible{outline:none;}
.fdy-app__resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--focus-ring);outline-offset:calc(var(--focus-ring-width) * -1);}
.fdy-app--resizing{cursor:col-resize;-webkit-user-select:none;user-select:none;}
.fdy-app--resizing .fdy-app__sidebar{transition:none;}
.fdy-app--static .fdy-app__resizer{position:relative;top:auto;height:auto;align-self:stretch;}
```

- [ ] **Step 5: Enhancer, header comment**

In `src/freeday-app-shell.js`, BEFORE (Task 2's paragraph):

```js
 * no topbar can put its toggle in a chat header, and a toggle rendered after init gets its ARIA
 * state on arrival.
 * FreedayAppShell.init(root) for late-mounted markup.
```

AFTER:

```js
 * no topbar can put its toggle in a chat header, and a toggle rendered after init gets its ARIA
 * state on arrival.
 *
 * data-fdy-app-resizable adds a drag handle on the sidebar's edge (#146): a `.fdy-app__resizer`
 * with role="separator", inserted after the sidebar unless the markup already has one, which is
 * adopted as written. Pointer, ArrowLeft/ArrowRight (16px), Home/End (the bounds) and a
 * double-click (the stylesheet's default) resize the sidebar between data-fdy-app-sidebar-min and
 * data-fdy-app-sidebar-max (192 and 480 by default). The width goes on the root as
 * --fdy-app-sidebar-w and is reported as a bubbling `fdy-app-resize` (detail {width}, null after a
 * reset) when it settles: each key, each reset, the end of a drag. The app stores it and gives it
 * back with FreedayAppShell.setWidth(root, px).
 * FreedayAppShell.init(root) for late-mounted markup.
```

- [ ] **Step 6: Enhancer, constants and strings**

BEFORE (Task 2's block):

```js
  /* Every nav toggle: the topbar's own button and any button the app marks. */
  var TOGGLE = '.fdy-app__navtoggle, [data-fdy-app-toggle]';
  /* What can mount after init and needs its ARIA state on arrival. */
  var LATE = TOGGLE;
  var sidebarSeq = 0;
```

AFTER:

```js
  /* Every nav toggle: the topbar's own button and any button the app marks. */
  var TOGGLE = '.fdy-app__navtoggle, [data-fdy-app-toggle]';
  /* The resize handle, a direct child of the root. */
  var RESIZER = '.fdy-app__resizer';
  /* What can mount after init and needs its ARIA state on arrival. */
  var LATE = TOGGLE + ',' + RESIZER;
  var sidebarSeq = 0;

  /* The sidebar's width range in px when the root sets none, and how far one arrow key moves it.
     The adapters' core (adapters/core/app-shell.js) holds the same three numbers. */
  var SIDEBAR_MIN = 192;
  var SIDEBAR_MAX = 480;
  var STEP = 16;

  /* User-facing strings, English by default and overridable per shell with data-fdy-text-<key>,
     like every enhancer string. */
  var TEXT = {
    resize: 'Resize navigation'
  };
  /* HTML lowercases attribute names, so the key is kebab-cased for the lookup; the run-together
     spelling still resolves. */
  function textAttr(root, key) {
    if (!root || !root.getAttribute) return null;
    var kebab = root.getAttribute('data-fdy-text-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    return kebab != null && kebab !== '' ? kebab : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key) {
    var custom = textAttr(root, key);
    return custom != null && custom !== '' ? custom : TEXT[key];
  }
```

- [ ] **Step 7: Enhancer, insert the handle**

BEFORE (Task 2's Step 7):

```js
    /* aria-controls needs an id to point at. */
    if (!sidebar.id) sidebar.id = 'fdy-app-sidebar-' + (++sidebarSeq);
```

AFTER:

```js
    /* aria-controls needs an id to point at. */
    if (!sidebar.id) sidebar.id = 'fdy-app-sidebar-' + (++sidebarSeq);

    /* A resizable shell without a handle in its markup gets one, labelled from TEXT. */
    if (app.hasAttribute('data-fdy-app-resizable') && !app.querySelector(':scope > ' + RESIZER)) {
      var handle = document.createElement('div');
      handle.className = 'fdy-app__resizer';
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('tabindex', '0');
      handle.setAttribute('aria-label', textOf(app, 'resize'));
      sidebar.insertAdjacentElement('afterend', handle);
    }
```

- [ ] **Step 8: Enhancer, width helpers**

BEFORE (end of Task 2's `fallbackFocus`):

```js
      return shown.length > 0 ? shown[0] : app.querySelector('#main');
    }
```

AFTER:

```js
      return shown.length > 0 ? shown[0] : app.querySelector('#main');
    }

    function resizer() { return app.querySelector(':scope > ' + RESIZER); }
    /* The bounds, read on every use so a host can change them without re-init. */
    function bound(name, fallback) {
      var n = parseInt(app.getAttribute('data-fdy-app-sidebar-' + name), 10);
      return n > 0 ? n : fallback;
    }
    function clamp(px) {
      return Math.min(bound('max', SIDEBAR_MAX), Math.max(bound('min', SIDEBAR_MIN), Math.round(px)));
    }
    /* The width the stylesheet resolves now, from a probe. The sidebar's own box is 0 wide while
       collapsed and mid-transition after a key press. 15.5rem matches app-shell.css. */
    function currentWidth() {
      var probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--fdy-app-sidebar-w,15.5rem)';
      app.appendChild(probe);
      var w = Math.round(probe.getBoundingClientRect().width);
      app.removeChild(probe);
      return w;
    }
    function syncResizer() {
      var r = resizer();
      if (!r) return;
      r.setAttribute('aria-controls', sidebar.id);
      r.setAttribute('aria-valuemin', String(bound('min', SIDEBAR_MIN)));
      r.setAttribute('aria-valuemax', String(bound('max', SIDEBAR_MAX)));
      r.setAttribute('aria-valuenow', String(currentWidth()));
      /* Nothing to resize while the nav floats or is hidden. */
      r.hidden = isOverlayMode() || !navVisible();
    }
    function writeWidth(px) {
      if (px === null) app.style.removeProperty('--fdy-app-sidebar-w');
      else app.style.setProperty('--fdy-app-sidebar-w', px + 'px');
      syncResizer();
    }
    /* Reported when the width settles, never per pointer move: a Blazor Server host would pay a
       round trip for every move, and its echo would fight the pointer. */
    function report(width) {
      app.dispatchEvent(new CustomEvent('fdy-app-resize', { bubbles: true, detail: { width: width } }));
    }
```

- [ ] **Step 9: Enhancer, `sync()` keeps the handle current**

BEFORE (in `sync()`):

```js
      setInert(sidebar, !visible);
      setInert(content, isOverlayMode() && visible);
```

AFTER:

```js
      setInert(sidebar, !visible);
      setInert(content, isOverlayMode() && visible);
      syncResizer();
```

- [ ] **Step 10: Enhancer, pointer, keys and double-click**

BEFORE (end of Task 2's delegated click listener):

```js
      if (el && el.closest('.fdy-app') === app) toggleNav();
    });
```

AFTER:

```js
      if (el && el.closest('.fdy-app') === app) toggleNav();
    });

    /* The handle, delegated like the toggles so an adopted or late handle needs no binding. A drag
       writes the width on every move and reports once, on release. */
    var drag = null;
    app.addEventListener('pointerdown', function (e) {
      var r = resizer();
      if (!r || e.target !== r || e.button !== 0) return;
      e.preventDefault();
      r.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, w: currentWidth(), moved: false };
      app.classList.add('fdy-app--resizing');
    });
    app.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.moved = true;
      writeWidth(clamp(drag.w + e.clientX - drag.x));
    });
    function endDrag() {
      if (!drag) return;
      var moved = drag.moved;
      drag = null;
      app.classList.remove('fdy-app--resizing');
      if (moved) report(currentWidth());
    }
    app.addEventListener('pointerup', endDrag);
    app.addEventListener('pointercancel', endDrag);
    /* WAI-ARIA APG window splitter: arrows step, Home and End go to the bounds. Enter is left alone:
       the splitter pattern gives it the collapse job, and the toggle already collapses the nav. */
    app.addEventListener('keydown', function (e) {
      var r = resizer();
      if (!r || e.target !== r) return;
      var next;
      if (e.key === 'ArrowLeft') next = currentWidth() - STEP;
      else if (e.key === 'ArrowRight') next = currentWidth() + STEP;
      else if (e.key === 'Home') next = bound('min', SIDEBAR_MIN);
      else if (e.key === 'End') next = bound('max', SIDEBAR_MAX);
      else return;
      e.preventDefault();
      writeWidth(clamp(next));
      report(currentWidth());
    });
    app.addEventListener('dblclick', function (e) {
      var r = resizer();
      if (!r || e.target !== r) return;
      writeWidth(null);
      report(null);
    });
```

- [ ] **Step 11: Enhancer, `setWidth` on the handle and on the global**

BEFORE:

```js
    app._fdyAppShell = {
      isVisible: navVisible,
```

AFTER:

```js
    app._fdyAppShell = {
      isVisible: navVisible,
      /* Apply a stored width. null goes back to the stylesheet's default; a number is clamped to the
         bounds, and the clamped value is reported when it differs, so the host's copy follows. */
      setWidth: function (px) {
        if (px === null) {
          writeWidth(null);
          return;
        }
        var w = clamp(px);
        writeWidth(w);
        if (w !== px) report(w);
      },
```

BEFORE:

```js
    /* Call after changing `--nav-overlay` from outside; see the note on the handle above. */
    refresh: function (root) {
      if (root && root._fdyAppShell) root._fdyAppShell.refresh();
    },
```

AFTER:

```js
    /* Call after changing `--nav-overlay` from outside; see the note on the handle above. */
    refresh: function (root) {
      if (root && root._fdyAppShell) root._fdyAppShell.refresh();
    },
    /* The sidebar width in px, or null for the stylesheet's default (#146). */
    setWidth: function (root, px) {
      if (px !== null && (typeof px !== 'number' || !isFinite(px))) {
        throw new TypeError('FreedayAppShell.setWidth: px must be a finite number or null, got ' + String(px));
      }
      if (root && root._fdyAppShell) root._fdyAppShell.setWidth(px);
    },
```

- [ ] **Step 12: Run green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-resize.mjs browser/shell-regions.mjs browser/app-shell.mjs 2>&1 | grep -E "^# (pass|fail)"
node --test 2>&1 | grep -E "^# (pass|fail)"
```

Expected: browser `# pass 33`, `# fail 0` (11 + 11 + 11); node `# pass 285`, `# fail 0`.

- [ ] **Step 13: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/freeday-app-shell.js` | `      if (moved) report(currentWidth());` | `      report(currentWidth());` | `a double-click resets` (the press pair reports twice) |
| `src/freeday-app-shell.js` | `      drag.moved = true;` | (delete) | `a drag resizes the sidebar live` |
| `src/freeday-app-shell.js` | `      writeWidth(clamp(drag.w + e.clientX - drag.x));` | `      writeWidth(drag.w + e.clientX - drag.x);` | `a drag past the bounds` |
| `src/freeday-app-shell.js` | `      else if (e.key === 'Home') next = bound('min', SIDEBAR_MIN);` | (delete) | `arrow keys step 16px` |
| `src/freeday-app-shell.js` | `      r.hidden = isOverlayMode() \|\| !navVisible();` (no backslashes in the real text) | `      r.hidden = false;` | `the handle is hidden` |
| `src/freeday-app-shell.js` | `      syncResizer();\n    }\n    /* Reported` | `    }\n    /* Reported` | `a drag resizes the sidebar live` (`aria-valuenow`) |
| `src/freeday-app-shell.js` | `        if (w !== px) report(w);` | (delete) | `FreedayAppShell.setWidth applies` |
| `src/freeday-app-shell.js` | `      handle.setAttribute('aria-label', textOf(app, 'resize'));` | `      handle.setAttribute('aria-label', TEXT.resize);` | `data-fdy-text-resize relabels` |
| `src/freeday-app-shell.js` | `    if (app.hasAttribute('data-fdy-app-resizable') && !app.querySelector(':scope > ' + RESIZER)) {` | `    if (app.hasAttribute('data-fdy-app-resizable')) {` | `data-fdy-text-resize relabels` (two handles) |
| `src/components/app-shell.css` | `.fdy-app__resizer:hover::after,` | `.fdy-app__resizer:active::after,` | `the hairline shows on hover` |
| `src/components/app-shell.css` | `.fdy-app__resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--focus-ring);` | `.fdy-app__resizer:focus-visible::before{` | `Tab reaches the handle` |
| `src/components/app-shell.css` | `.fdy-app--resizing .fdy-app__sidebar{transition:none;}` | (delete) | `a drag resizes the sidebar live` (the mid-drag width lags) |

The `\n` row uses `python3` as in Task 2 Step 14. Run each browser row with `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test --test-name-pattern='<pattern>' browser/shell-resize.mjs`, rebuilding before and after. The contrast pair is checked by the token itself: `node --test test/contrast.test.mjs` with the pair's foreground changed to `'--color-border-strong'` must fail in both themes (1.55:1 and 1.85:1, Spec question 1); put it back.

- [ ] **Step 14: Gates**

Expected: `js-checked` only; `# pass 285`, `# fail 0`; Blazor `Passed: 200`; blazor-server `# pass 12`; `typecheck-clean`; full browser `# tests 729`, `# pass 729`, `# fail 0`, `# skipped 0`.

- [ ] **Step 15: Commit**

```bash
cd "<repo>"
git add src/components/app-shell.css src/freeday-app-shell.js dist/freeday.css dist/freeday.bundle.css dist/freeday-app-shell.js dist/freeday.js test/contrast.test.mjs test/docs.test.mjs browser/shell-resize.mjs browser/fixtures/vanilla-app-shell-resize.html package.json
dashcheck
git commit -F - <<'MSG'
feat(shell): a resizable sidebar on the raw path (#146)

data-fdy-app-resizable adds a .fdy-app__resizer separator after the sidebar (or adopts one in the
markup). A drag, ArrowLeft and ArrowRight (16px), Home and End (the bounds) and a double-click (the
stylesheet's default) resize the sidebar between data-fdy-app-sidebar-min and -max, 192 and 480
by default. The width is written as --fdy-app-sidebar-w and reported as fdy-app-resize when it
settles; FreedayAppShell.setWidth gives a stored width back. The handle hides while the nav is
collapsed or floating, and its hairline is --color-control-border.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 5: Resizable sidebar in the typed wrappers (`#146` item 4, spec §3.4)

**Files:**
- Modify: `adapters/core/app-shell.js`, `adapters/core/app-shell.d.ts`
- Modify: `adapters/vue/components/FdyAppShell.vue`, `adapters/react/components/FdyAppShell.tsx`
- Modify: `adapters/blazor/FdyAppShell.razor`, `adapters/blazor/FdyAppShell.razor.cs`
- Modify: `test/blazor/FdyAppShellTests.cs` (5 tests)
- Modify: `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` (1 test)
- Create: `browser/shell-resize-wrappers.mjs`, `browser/entries/vue-shell-resize.js`, `browser/entries/react-shell-resize.tsx`, `browser/fixtures/vue-shell-resize.html`, `browser/fixtures/react-shell-resize.html`
- Modify: `browser/harness.mjs`, `package.json`, `COMPONENTS.md` (props rows, Blazor sentence)

**Interfaces:**
- Consumes: Task 3's `shellParts`, `applyShellState`, `watchParts`, `LATE_PARTS`, the Vue `stopWatching`/`onMounted` block and the React `stateRef`; Task 4's CSS, `fdy-app-resize` event and `FreedayAppShell.setWidth` (Blazor).
- Produces:
  - Core: `SIDEBAR_MIN = 192`, `SIDEBAR_MAX = 480`, `RESIZE_STEP = 16`; `clampWidth(px: number, bounds: FdyWidthBounds): number`; `sidebarWidth(root: HTMLElement): number`; `writeSidebarWidth(root: HTMLElement, px: number | null): void`; `syncResizer(root: HTMLElement, bounds: FdyWidthBounds): void`; `bindResizer(root: HTMLElement, options: FdyResizerOptions): () => void`; types `FdyWidthBounds { min: number; max: number }`, `FdyResizerOptions { bounds: () => FdyWidthBounds; onChange: (width: number | null) => void }`; `FdyShellParts.resizer`; `applyShellState` sets `resizer.hidden`.
  - Vue: props `resizable?: boolean` (false), `sidebarMin?: number` (192), `sidebarMax?: number` (480), `sidebarWidth?: number`, `resizeLabel?: string` (`'Resize navigation'`); emit `'update:sidebarWidth': [width: number | undefined]`.
  - React: the same props plus `onSidebarWidthChange?: (width: number | undefined) => void`.
  - Blazor: `Resizable`, `SidebarMin` (192), `SidebarMax` (480), `SidebarWidth` (`int?`), `SidebarWidthChanged` (`EventCallback<int?>`), `ResizeLabel`; `[JSInvokable] OnResized(ResizeDetail)`; `public sealed record ResizeDetail(int? Width)`.

**Existing assertions that change:** none. The new Blazor root attributes `data-fdy-app-sidebar-min/max` do not end in `-ready`, so the prerender test's `/data-fdy-[a-z-]+-ready/` check is unaffected.

- [ ] **Step 1: Write the entries and fixtures**

Create `browser/entries/vue-shell-resize.js`:

```js
// A Vue app on a resizable FdyAppShell bound with v-model:sidebarWidth. window.shell.reported
// collects every reported width ('default' for undefined), setWidth() stores a width the way an app
// restores a saved one, and setResizable() switches the handle.
import { createApp, h, ref } from 'vue';
import { FdyAppShell } from '../../adapters/vue/index.js';

const stored = ref(undefined);
const resizable = ref(true);
window.shell = {
  reported: [],
  width: () => (stored.value === undefined ? 'default' : stored.value),
  setWidth: (v) => { stored.value = v; },
  setResizable: (v) => { resizable.value = v; },
};

createApp({
  setup() {
    return () => h(FdyAppShell, {
      title: 'Orders',
      resizable: resizable.value,
      sidebarWidth: stored.value,
      'onUpdate:sidebarWidth': (v) => { window.shell.reported.push(v === undefined ? 'default' : v); stored.value = v; },
    }, {
      brand: () => h('a', { class: 'fdy-app__brand', href: '#', id: 'brand' }, 'Acme'),
      nav: () => h('nav', { class: 'fdy-nav' }, [h('a', { class: 'fdy-nav__item', href: '#one', id: 'nav-one' }, 'One')]),
      default: () => h('p', { id: 'body' }, 'Page'),
    });
  },
}).mount('#app');
```

Create `browser/entries/react-shell-resize.tsx`:

```tsx
// A React app on a resizable FdyAppShell; mirrors vue-shell-resize.js (same window.shell probe) so
// one suite asserts both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyAppShell } from '../../adapters/react/index.js';

interface ShellProbe {
  reported: (number | 'default')[];
  width: () => number | 'default';
  setWidth: (v: number | undefined) => void;
  setResizable: (v: boolean) => void;
}
declare global { interface Window { shell: ShellProbe } }

let current: number | undefined;
window.shell = { reported: [], width: () => (current === undefined ? 'default' : current), setWidth: () => undefined, setResizable: () => undefined };

function App(): JSX.Element {
  const [stored, setStored] = useState<number | undefined>(undefined);
  const [resizable, setResizable] = useState<boolean>(true);
  current = stored;
  window.shell.setWidth = (v: number | undefined): void => setStored(v);
  window.shell.setResizable = (v: boolean): void => setResizable(v);
  return (
    <FdyAppShell
      title="Orders"
      resizable={resizable}
      sidebarWidth={stored}
      onSidebarWidthChange={(v: number | undefined): void => { window.shell.reported.push(v === undefined ? 'default' : v); setStored(v); }}
      brand={<a className="fdy-app__brand" href="#" id="brand">Acme</a>}
      nav={<nav className="fdy-nav"><a className="fdy-nav__item" href="#one" id="nav-one">One</a></nav>}
    >
      <p id="body">Page</p>
    </FdyAppShell>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

Create `browser/fixtures/vue-shell-resize.html` and `browser/fixtures/react-shell-resize.html` as Task 3's two fixtures, with `resize` for `regions` in the title (`resizable sidebar (#146)`) and the script name.

In `browser/harness.mjs` `buildEntries()`, after Task 3's `join(HERE, 'entries', 'react-shell-regions.tsx'),` add:

```js
      join(HERE, 'entries', 'vue-shell-resize.js'),
      join(HERE, 'entries', 'react-shell-resize.tsx'),
```

- [ ] **Step 2: Write the failing wrapper spec**

Create `browser/shell-resize-wrappers.mjs`:

```js
/* Browser regression spec: the resizable sidebar in the Vue and React FdyAppShell (#146 item 4).
 * Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * The same contract browser/shell-resize.mjs holds the raw enhancer to, through the wrappers'
 * binding: the app stores the width, the kit reports it when it settles and applies what the app
 * hands back. Drags, keys and double-clicks are trusted CDP input. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const HANDLE = '.fdy-app > .fdy-app__resizer';
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const inline = (p) => p.evalJS(`document.querySelector('.fdy-app').style.getPropertyValue('--fdy-app-sidebar-w')`);
const width = `Math.round(document.querySelector('.fdy-app > .fdy-app__sidebar').getBoundingClientRect().width)`;
const start = async (p) => {
  await p.setViewport(1000, 900);
  await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
  await p.waitFor(`${width} === 248`);
};
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};

for (const [stack, file] of [['Vue', 'vue-shell-resize.html'], ['React', 'react-shell-resize.html']]) {
  test(`${stack}: resizable renders a labelled separator after the sidebar with its values`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const a = await json(p, `(() => { const r = document.querySelector('${HANDLE}'); const s = document.querySelector('.fdy-app > .fdy-app__sidebar');
        return { after: r.previousElementSibling === s, role: r.getAttribute('role'), orientation: r.getAttribute('aria-orientation'),
                 controls: r.getAttribute('aria-controls') === s.id, min: r.getAttribute('aria-valuemin'), max: r.getAttribute('aria-valuemax'),
                 now: r.getAttribute('aria-valuenow') }; })()`);
      assert.deepEqual(a, { after: true, role: 'separator', orientation: 'vertical', controls: true, min: '192', max: '480', now: '248' });
      assert.equal(await p.axName(HANDLE), 'Resize navigation');
    });
  });

  test(`${stack}: a drag reports once on release and the bound width follows`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY(HANDLE);
      await p.dragFromTo(x, y, x + 100, y, async () => {
        assert.equal(await p.evalJS(`document.querySelector('.fdy-app').classList.contains('fdy-app--resizing')`), true);
        assert.equal(await p.evalJS(width), 348);
        assert.deepEqual(await json(p, 'window.shell.reported'), []);
      });
      await p.waitFor('window.shell.width() === 348');
      assert.deepEqual(await json(p, 'window.shell.reported'), [348]);
      assert.equal(await inline(p), '348px');
    });
  });

  test(`${stack}: keys step and reach the bounds; a double-click resets to undefined`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
      await p.pressKey('ArrowRight');
      await p.pressKey('Home');
      await p.pressKey('End');
      await p.waitFor(`${width} === 480`);
      const { x, y } = await p.centerXY(HANDLE);
      await dblClickAt(p, x, y);
      await p.waitFor(`window.shell.width() === 'default'`);
      assert.deepEqual(await json(p, 'window.shell.reported'), [264, 192, 480, 'default']);
      assert.equal(await inline(p), '');
    });
  });

  test(`${stack}: a stored width is applied and clamped, and only the clamp is reported`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.shell.setWidth(300)');
      await p.waitFor(`document.querySelector('.fdy-app').style.getPropertyValue('--fdy-app-sidebar-w') === '300px'`);
      assert.deepEqual(await json(p, 'window.shell.reported'), []);
      await p.evalJS('window.shell.setWidth(900)');
      await p.waitFor(`document.querySelector('.fdy-app').style.getPropertyValue('--fdy-app-sidebar-w') === '480px'`);
      await p.waitFor('window.shell.width() === 480');
      assert.deepEqual(await json(p, 'window.shell.reported'), [480]);
    });
  });

  test(`${stack}: the handle hides while the nav is collapsed or floating; resizable off removes it and the width, on brings it back`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.shell.setWidth(300)');
      await p.waitFor(`${width} === 300`);
      await p.clickCenter('.fdy-app__navtoggle');
      await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
      await p.clickCenter('.fdy-app__navtoggle');
      await p.waitFor(`document.querySelector('${HANDLE}').hidden === false`);
      await p.setViewport(420, 900);
      await p.waitFor(`document.querySelector('${HANDLE}').hidden === true`);
      await p.setViewport(1000, 900);
      await p.evalJS('window.shell.setResizable(false)');
      await p.waitFor(`document.querySelector('${HANDLE}') === null`);
      assert.equal(await inline(p), '');
      await p.clickCenter('.fdy-app__navtoggle');
      await p.waitFor(`!document.querySelector('.fdy-app').classList.contains('fdy-app--nav-collapsed')`);
      await p.evalJS('window.shell.setResizable(true)');
      await p.waitFor(`!!document.querySelector('${HANDLE}') && document.querySelector('${HANDLE}').hidden === false`);
    });
  });
}
```

The last test reopens the nav before switching the handle back on: narrowing hid the nav, and widening leaves it hidden (`FdyAppShell` behaviour since 1.54.0, asserted in `browser/adapter.mjs`).

In `package.json` `scripts.test:browser`, append ` browser/shell-resize-wrappers.mjs` after `browser/shell-resize.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-resize-wrappers.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 0`, `# fail 10`: the wrappers render no handle.

- [ ] **Step 3: Core**

In `adapters/core/app-shell.js`, BEFORE (Task 3):

```js
/* What can mount after the shell and needs its ARIA state on arrival. */
const LATE_PARTS = TOGGLE_SELECTOR;
```

AFTER:

```js
/* What can mount after the shell and needs its ARIA state on arrival. */
const LATE_PARTS = `${TOGGLE_SELECTOR}, .fdy-app__resizer`;

/** The sidebar's width range in px when the app sets none, and how far one arrow key moves it.
 *  The same numbers as src/freeday-app-shell.js. */
export const SIDEBAR_MIN = 192;
export const SIDEBAR_MAX = 480;
export const RESIZE_STEP = 16;
```

BEFORE (Task 3's `shellParts` body):

```js
    toggle: shellToggles(root)[0] ?? null,
    backdrop: root.querySelector('.fdy-app__backdrop'),
  };
}
```

AFTER:

```js
    toggle: shellToggles(root)[0] ?? null,
    backdrop: root.querySelector('.fdy-app__backdrop'),
    resizer: root.querySelector(':scope > .fdy-app__resizer'),
  };
}
```

BEFORE (Task 3's `applyShellState`):

```js
  const { sidebar, content } = shellParts(root);
  for (const toggle of shellToggles(root)) {
```

AFTER:

```js
  const { sidebar, content, resizer } = shellParts(root);
  /* Nothing to resize while the nav floats or is hidden. */
  if (resizer !== null) resizer.hidden = state.overlay || !state.navVisible;
  for (const toggle of shellToggles(root)) {
```

BEFORE (the end of the file):

```js
function setInert(el, on) {
```

AFTER:

```js
/**
 * A width inside the bounds, in whole px.
 * @param {number} px
 * @param {{min: number, max: number}} bounds
 * @returns {number}
 */
export function clampWidth(px, bounds) {
  return Math.min(bounds.max, Math.max(bounds.min, Math.round(px)));
}

/**
 * The width the stylesheet resolves now, from a probe. The sidebar's own box is 0 wide while
 * collapsed and mid-transition after a key press. 15.5rem matches app-shell.css.
 * @param {HTMLElement} root
 * @returns {number}
 */
export function sidebarWidth(root) {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--fdy-app-sidebar-w,15.5rem)';
  root.appendChild(probe);
  const width = Math.round(probe.getBoundingClientRect().width);
  probe.remove();
  return width;
}

/**
 * Write the width on the root, or clear it back to the stylesheet's default with `null`.
 * @param {HTMLElement} root
 * @param {number|null} px
 */
export function writeSidebarWidth(root, px) {
  if (px === null) root.style.removeProperty('--fdy-app-sidebar-w');
  else root.style.setProperty('--fdy-app-sidebar-w', `${px}px`);
}

/**
 * The handle's ARIA values and its aria-controls, from the bounds and the current width.
 * @param {HTMLElement} root
 * @param {{min: number, max: number}} bounds
 */
export function syncResizer(root, bounds) {
  const { sidebar, resizer } = shellParts(root);
  if (resizer === null) return;
  if (sidebar !== null && sidebar.id !== '') resizer.setAttribute('aria-controls', sidebar.id);
  resizer.setAttribute('aria-valuemin', String(bounds.min));
  resizer.setAttribute('aria-valuemax', String(bounds.max));
  resizer.setAttribute('aria-valuenow', String(sidebarWidth(root)));
}

/**
 * Pointer, keys and double-click on the handle, delegated on the root. The width is written while it
 * moves and handed to `onChange` when it settles: each key, the end of a drag, and `null` after a
 * reset. WAI-ARIA APG window splitter: arrows step, Home and End go to the bounds, Enter is left to
 * the toggle.
 * @param {HTMLElement} root
 * @param {{bounds: () => {min: number, max: number}, onChange: (width: number|null) => void}} options
 * @returns {() => void} removes the listeners
 */
export function bindResizer(root, options) {
  /** @type {{x: number, w: number, moved: boolean}|null} */
  let drag = null;
  const onHandle = (target) => {
    const { resizer } = shellParts(root);
    return resizer !== null && target === resizer ? resizer : null;
  };
  const write = (px) => {
    writeSidebarWidth(root, px);
    syncResizer(root, options.bounds());
  };
  const onDown = (e) => {
    const handle = onHandle(e.target);
    if (handle === null || e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, w: sidebarWidth(root), moved: false };
    root.classList.add('fdy-app--resizing');
  };
  const onMove = (e) => {
    if (drag === null) return;
    drag.moved = true;
    write(clampWidth(drag.w + e.clientX - drag.x, options.bounds()));
  };
  const onUp = () => {
    if (drag === null) return;
    const moved = drag.moved;
    drag = null;
    root.classList.remove('fdy-app--resizing');
    if (moved) options.onChange(sidebarWidth(root));
  };
  const onKey = (e) => {
    if (onHandle(e.target) === null) return;
    const bounds = options.bounds();
    let next;
    if (e.key === 'ArrowLeft') next = sidebarWidth(root) - RESIZE_STEP;
    else if (e.key === 'ArrowRight') next = sidebarWidth(root) + RESIZE_STEP;
    else if (e.key === 'Home') next = bounds.min;
    else if (e.key === 'End') next = bounds.max;
    else return;
    e.preventDefault();
    write(clampWidth(next, bounds));
    options.onChange(sidebarWidth(root));
  };
  const onDouble = (e) => {
    if (onHandle(e.target) === null) return;
    write(null);
    options.onChange(null);
  };
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('keydown', onKey);
  root.addEventListener('dblclick', onDouble);
  return () => {
    root.removeEventListener('pointerdown', onDown);
    root.removeEventListener('pointermove', onMove);
    root.removeEventListener('pointerup', onUp);
    root.removeEventListener('pointercancel', onUp);
    root.removeEventListener('keydown', onKey);
    root.removeEventListener('dblclick', onDouble);
  };
}

function setInert(el, on) {
```

In `adapters/core/app-shell.d.ts`, BEFORE:

```ts
  backdrop: HTMLElement | null;
}
```

AFTER:

```ts
  backdrop: HTMLElement | null;
  /** The resize handle, a direct child of the root (#146). */
  resizer: HTMLElement | null;
}

/** The handle's bounds in px. */
export interface FdyWidthBounds {
  min: number;
  max: number;
}

/** What bindResizer needs: the bounds, read on every use, and where a settled width goes (`null` after a reset). */
export interface FdyResizerOptions {
  bounds: () => FdyWidthBounds;
  onChange: (width: number | null) => void;
}
```

And append at the end of the file:

```ts
/** The sidebar's width range in px when the app sets none (192 and 480), and one arrow key's step (16). */
export declare const SIDEBAR_MIN: number;
export declare const SIDEBAR_MAX: number;
export declare const RESIZE_STEP: number;
export declare function clampWidth(px: number, bounds: FdyWidthBounds): number;
/** The width the stylesheet resolves now, read from a probe. */
export declare function sidebarWidth(root: HTMLElement): number;
/** `null` clears the root's width back to the stylesheet's default. */
export declare function writeSidebarWidth(root: HTMLElement, px: number | null): void;
export declare function syncResizer(root: HTMLElement, bounds: FdyWidthBounds): void;
/** Binds the handle's pointer, keys and double-click; returns the unbind function. */
export declare function bindResizer(root: HTMLElement, options: FdyResizerOptions): () => void;
```

- [ ] **Step 4: Vue**

In `adapters/vue/components/FdyAppShell.vue`, BEFORE (Task 3's import):

```ts
import {
  NAV_QUERY,
  applyShellState,
  focusPanel,
  restoreFocus,
  toggleFrom,
  trapTab,
  watchParts,
} from '../../core/app-shell.js';
```

AFTER:

```ts
import {
  NAV_QUERY,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  applyShellState,
  bindResizer,
  clampWidth,
  focusPanel,
  restoreFocus,
  syncResizer,
  toggleFrom,
  trapTab,
  watchParts,
  writeSidebarWidth,
} from '../../core/app-shell.js';
import type { FdyWidthBounds } from '../../core/app-shell.js';
```

BEFORE (Task 3's props tail):

```ts
  mainFlush?: boolean;
}>(), { navOpen: undefined, title: '', toggleLabel: 'Toggle navigation', navMode: 'push', showTopbar: true, mainFlush: false });

const emit = defineEmits<{
  'update:navOpen': [boolean];
}>();
```

AFTER:

```ts
  mainFlush?: boolean;
  /** A drag handle on the sidebar's edge: pointer, arrow keys (16px), Home and End (the bounds), double-click (the stylesheet's default) (#146). */
  resizable?: boolean;
  /** The narrowest the handle makes the sidebar, in px. */
  sidebarMin?: number;
  /** The widest the handle makes the sidebar, in px. */
  sidebarMax?: number;
  /** The width in px; `undefined` is the stylesheet's default. Bind `v-model:sidebarWidth` to store it: the kit reports a width when it settles and stores none itself. */
  sidebarWidth?: number;
  /** The handle's accessible name. */
  resizeLabel?: string;
}>(), {
  navOpen: undefined, title: '', toggleLabel: 'Toggle navigation', navMode: 'push', showTopbar: true, mainFlush: false,
  resizable: false, sidebarMin: SIDEBAR_MIN, sidebarMax: SIDEBAR_MAX, sidebarWidth: undefined, resizeLabel: 'Resize navigation',
});

const emit = defineEmits<{
  'update:navOpen': [boolean];
  'update:sidebarWidth': [width: number | undefined];
}>();
```

BEFORE (Task 3):

```ts
let stopWatching: (() => void) | null = null;
```

AFTER:

```ts
let stopWatching: (() => void) | null = null;
let stopResizer: (() => void) | null = null;
const bounds = (): FdyWidthBounds => ({ min: props.sidebarMin, max: props.sidebarMax });

/* A stored width, applied only while the handle exists: with it the kit owns --fdy-app-sidebar-w on
   the root. A clamp the app did not ask for is reported back, so the app's copy follows. */
function applyWidth(): void {
  const el: HTMLElement | null = root.value;
  if (el === null || !props.resizable) return;
  if (props.sidebarWidth === undefined) {
    writeSidebarWidth(el, null);
  } else {
    const width: number = clampWidth(props.sidebarWidth, bounds());
    writeSidebarWidth(el, width);
    if (width !== props.sidebarWidth) emit('update:sidebarWidth', width);
  }
  syncResizer(el, bounds());
}

function attachResizer(): void {
  const el: HTMLElement | null = root.value;
  if (el === null) return;
  if (stopResizer !== null) {
    stopResizer();
    stopResizer = null;
  }
  if (!props.resizable) return;
  stopResizer = bindResizer(el, {
    bounds,
    onChange: (width: number | null): void => emit('update:sidebarWidth', width === null ? undefined : width),
  });
  applyWidth();
}

watch((): boolean => props.resizable, (on: boolean): void => {
  attachResizer();
  /* Off: drop the width the kit wrote, so the stylesheet (or the app's own value) applies again. */
  if (!on && root.value !== null) writeSidebarWidth(root.value, null);
}, { flush: 'post' });
watch((): number | undefined => props.sidebarWidth, applyWidth, { flush: 'post' });
watch([(): number => props.sidebarMin, (): number => props.sidebarMax], (): void => {
  const el: HTMLElement | null = root.value;
  if (el !== null && props.resizable) syncResizer(el, bounds());
}, { flush: 'post' });
```

BEFORE (Task 3's mount and unmount):

```ts
    stopWatching = watchParts(el, (): void => applyShellState(el, { navVisible: navVisible.value, overlay: overlay.value }));
  }
});

onBeforeUnmount((): void => {
  if (media !== null) media.removeEventListener('change', onMediaChange);
  document.removeEventListener('keydown', onKeydown);
  if (stopWatching !== null) stopWatching();
});
```

AFTER:

```ts
    stopWatching = watchParts(el, (): void => applyShellState(el, { navVisible: navVisible.value, overlay: overlay.value }));
    attachResizer();
  }
});

onBeforeUnmount((): void => {
  if (media !== null) media.removeEventListener('change', onMediaChange);
  document.removeEventListener('keydown', onKeydown);
  if (stopWatching !== null) stopWatching();
  if (stopResizer !== null) stopResizer();
});
```

Template, BEFORE (Task 3):

```vue
    <aside :id="sidebarId" class="fdy-app__sidebar" @click="onSidebarClick">
      <slot name="brand" />
      <slot name="nav" />
    </aside>
```

AFTER:

```vue
    <aside :id="sidebarId" class="fdy-app__sidebar" @click="onSidebarClick">
      <slot name="brand" />
      <slot name="nav" />
    </aside>

    <!-- `hidden` is static: the shell state owns it (adapters/core/app-shell.js). -->
    <div
      v-if="resizable"
      class="fdy-app__resizer"
      role="separator"
      aria-orientation="vertical"
      tabindex="0"
      :aria-label="resizeLabel"
      hidden
    />
```

- [ ] **Step 5: React**

In `adapters/react/components/FdyAppShell.tsx`, BEFORE (Task 3's imports):

```tsx
import type { FdyShellState } from '../../core/app-shell.js';
import {
  NAV_QUERY,
  applyShellState,
  focusPanel,
  restoreFocus,
  toggleFrom,
  trapTab,
  watchParts,
} from '../../core/app-shell.js';
```

AFTER:

```tsx
import type { FdyShellState, FdyWidthBounds } from '../../core/app-shell.js';
import {
  NAV_QUERY,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  applyShellState,
  bindResizer,
  clampWidth,
  focusPanel,
  restoreFocus,
  syncResizer,
  toggleFrom,
  trapTab,
  watchParts,
  writeSidebarWidth,
} from '../../core/app-shell.js';
```

BEFORE (Task 3's props tail):

```tsx
  mainFlush?: boolean;
}
```

AFTER:

```tsx
  mainFlush?: boolean;
  /** A drag handle on the sidebar's edge: pointer, arrow keys (16px), Home and End (the bounds), double-click (the stylesheet's default) (#146). */
  resizable?: boolean;
  /** The narrowest the handle makes the sidebar, in px. Default 192. */
  sidebarMin?: number;
  /** The widest the handle makes the sidebar, in px. Default 480. */
  sidebarMax?: number;
  /** The width in px; `undefined` is the stylesheet's default. The app stores it; the kit reports a width when it settles and stores none itself. */
  sidebarWidth?: number;
  /** The width settled: a drag ended, a key moved it, a double-click reset it (`undefined`), or a stored width was clamped. */
  onSidebarWidthChange?: (width: number | undefined) => void;
  /** The handle's accessible name. Default `Resize navigation`. */
  resizeLabel?: string;
}
```

BEFORE (Task 3):

```tsx
  const showTopbar: boolean = props.showTopbar !== false;
```

AFTER:

```tsx
  const showTopbar: boolean = props.showTopbar !== false;
  const resizable: boolean = props.resizable === true;
  const minWidth: number = props.sidebarMin ?? SIDEBAR_MIN;
  const maxWidth: number = props.sidebarMax ?? SIDEBAR_MAX;
  /* Read by the resizer's listeners, which bind once per `resizable`. */
  const boundsRef = useRef<FdyWidthBounds>({ min: minWidth, max: maxWidth });
  boundsRef.current = { min: minWidth, max: maxWidth };
  const onWidthRef = useRef<((width: number | undefined) => void) | undefined>(props.onSidebarWidthChange);
  onWidthRef.current = props.onSidebarWidthChange;
  const wasResizableRef = useRef<boolean>(false);
```

BEFORE (Task 3's observer effect):

```tsx
  /* A toggle that mounts later, a routed chat header, gets its ARIA state on arrival (#146). */
```

AFTER:

```tsx
  /* The handle's listeners, bound while `resizable` is on. Turning it off drops the width the kit
     wrote, so the stylesheet (or the app's own value) applies again. */
  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el === null) return undefined;
    if (!resizable) {
      if (wasResizableRef.current) writeSidebarWidth(el, null);
      wasResizableRef.current = false;
      return undefined;
    }
    wasResizableRef.current = true;
    return bindResizer(el, {
      bounds: (): FdyWidthBounds => boundsRef.current,
      onChange: (width: number | null): void => {
        if (onWidthRef.current !== undefined) onWidthRef.current(width === null ? undefined : width);
      },
    });
  }, [resizable]);

  /* A stored width, applied while the handle exists. A clamp the app did not ask for is reported
     back, so the app's copy follows. */
  useEffect((): void => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el === null || !resizable) return;
    if (props.sidebarWidth === undefined) {
      writeSidebarWidth(el, null);
    } else {
      const width: number = clampWidth(props.sidebarWidth, boundsRef.current);
      writeSidebarWidth(el, width);
      if (width !== props.sidebarWidth && onWidthRef.current !== undefined) onWidthRef.current(width);
    }
    syncResizer(el, boundsRef.current);
  }, [resizable, props.sidebarWidth]);

  useEffect((): void => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el !== null && resizable) syncResizer(el, boundsRef.current);
  }, [resizable, minWidth, maxWidth]);

  /* A toggle that mounts later, a routed chat header, gets its ARIA state on arrival (#146). */
```

BEFORE (Task 3's JSX):

```tsx
        {props.brand}
        {props.nav}
      </aside>
```

AFTER:

```tsx
        {props.brand}
        {props.nav}
      </aside>

      {/* `hidden` stays as rendered: the shell state owns it (adapters/core/app-shell.js). */}
      {resizable ? (
        <div
          className="fdy-app__resizer"
          role="separator"
          aria-orientation="vertical"
          tabIndex={0}
          aria-label={props.resizeLabel ?? 'Resize navigation'}
          hidden
        />
      ) : null}
```

- [ ] **Step 6: Run the wrapper spec green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/shell-resize-wrappers.mjs browser/shell-regions-wrappers.mjs browser/adapter.mjs 2>&1 | grep -E "^# (pass|fail)"
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
```

Expected: `# fail 0`; `typecheck-clean`.

- [ ] **Step 7: Blazor, write the failing bUnit tests**

Append to `test/blazor/FdyAppShellTests.cs`, before the class's closing `}`:

```cs
    private const string SetWidth = "FreedayAppShell.setWidth";

    [Fact]
    public void Resizable_renders_a_labelled_hidden_separator_after_the_sidebar()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true));

        var handle = cut.Find(".fdy-app > .fdy-app__resizer");
        Assert.Equal("separator", handle.GetAttribute("role"));
        Assert.Equal("vertical", handle.GetAttribute("aria-orientation"));
        Assert.Equal("0", handle.GetAttribute("tabindex"));
        Assert.Equal("Resize navigation", handle.GetAttribute("aria-label"));
        // Rendered hidden; the enhancer shows it once it knows the nav is a visible column.
        Assert.True(handle.HasAttribute("hidden"));
        Assert.Equal("ASIDE", handle.PreviousElementSibling!.TagName);
        var root = cut.Find(".fdy-app");
        Assert.Equal("192", root.GetAttribute("data-fdy-app-sidebar-min"));
        Assert.Equal("480", root.GetAttribute("data-fdy-app-sidebar-max"));
    }

    [Fact]
    public void Without_Resizable_there_is_no_handle_and_no_width_is_pushed()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.SidebarWidth, 300));

        Assert.Empty(cut.FindAll(".fdy-app__resizer"));
        Assert.Empty(JSInterop.Invocations[SetWidth]);
    }

    [Fact]
    public void A_stored_width_is_pushed_on_hydrate_and_turning_Resizable_off_drops_it()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, 300));

        var pushed = Assert.Single(JSInterop.Invocations[SetWidth]);
        Assert.Equal(300, pushed.Arguments[1]);

        cut.Render(p => p.Add(c => c.Resizable, false).Add(c => c.SidebarWidth, 300));

        Assert.Equal(2, JSInterop.Invocations[SetWidth].Count);
        Assert.Null(JSInterop.Invocations[SetWidth].Last().Arguments[1]);
    }

    [Fact]
    public async Task A_reported_width_reaches_the_binding_and_is_not_echoed_back()
    {
        // The width twin of An_event_is_not_echoed_back_down_to_the_enhancer: the enhancer reports,
        // the binding updates, the new parameter arrives, and nothing goes back down.
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);
        int? bound = null;
        var reported = new List<int?>();

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.Resizable, true)
            .Add(c => c.SidebarWidth, bound)
            .Add(c => c.SidebarWidthChanged, EventCallback.Factory.Create<int?>(this, v => { reported.Add(v); bound = v; })));

        await cut.InvokeAsync(() => cut.Instance.OnResized(new FdyAppShell.ResizeDetail(348)));
        cut.Render(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, bound));

        Assert.Equal(new int?[] { 348 }, reported);
        Assert.Empty(JSInterop.Invocations[SetWidth]);
    }

    [Fact]
    public void A_caller_change_is_pushed_including_a_reset_to_null()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, 300));
        cut.Render(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, 320));
        cut.Render(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, (int?)null));

        var pushes = JSInterop.Invocations[SetWidth];
        Assert.Equal(3, pushes.Count);
        Assert.Equal(320, pushes[1].Arguments[1]);
        Assert.Null(pushes[2].Arguments[1]);
    }
```

```bash
cd "<repo>"
npm run test:blazor 2>&1 | tail -3
```

Expected: the build fails on `Resizable`, `SidebarWidth`, `SidebarWidthChanged`, `OnResized` and `ResizeDetail`.

- [ ] **Step 8: Blazor, implement**

In `adapters/blazor/FdyAppShell.razor`, BEFORE (line 9):

```razor
<div @ref="Root" class="@ShellClass" data-fdy-app>
```

AFTER:

```razor
<div @ref="Root" class="@ShellClass" data-fdy-app data-fdy-app-sidebar-min="@SidebarMin" data-fdy-app-sidebar-max="@SidebarMax">
```

BEFORE (Task 3):

```razor
    <aside class="fdy-app__sidebar" id="@_sidebarId">
        @BrandContent
        @NavContent
    </aside>
```

AFTER:

```razor
    <aside class="fdy-app__sidebar" id="@_sidebarId">
        @BrandContent
        @NavContent
    </aside>

    @* Rendered here, never inserted by the enhancer: Blazor addresses this root's children by
       position. `hidden` is rendered once; the enhancer owns it from then on. *@
    @if (Resizable)
    {
        <div class="fdy-app__resizer" role="separator" aria-orientation="vertical" tabindex="0" aria-label="@ResizeLabel" hidden></div>
    }
```

In `adapters/blazor/FdyAppShell.razor.cs`, BEFORE (Task 3):

```cs
    [Parameter] public bool MainFlush { get; set; }
```

AFTER:

```cs
    [Parameter] public bool MainFlush { get; set; }

    /// <summary>A drag handle on the sidebar's edge (#146): pointer, arrow keys (16px), Home and End
    /// (the bounds) and a double-click (the stylesheet's default) resize the sidebar.</summary>
    [Parameter] public bool Resizable { get; set; }

    /// <summary>The narrowest the handle makes the sidebar, in px. The default matches
    /// freeday-app-shell.js.</summary>
    [Parameter] public int SidebarMin { get; set; } = 192;

    /// <summary>The widest the handle makes the sidebar, in px.</summary>
    [Parameter] public int SidebarMax { get; set; } = 480;

    /// <summary>The sidebar width in px; <c>null</c> is the stylesheet's default. Bind it with
    /// <c>@bind-SidebarWidth</c> to store it: the kit reports a width when it settles (a key, the
    /// end of a drag, <c>null</c> after a double-click) and stores none itself.</summary>
    [Parameter] public int? SidebarWidth { get; set; }
    [Parameter] public EventCallback<int?> SidebarWidthChanged { get; set; }

    /// <summary>The handle's accessible name.</summary>
    [Parameter] public string ResizeLabel { get; set; } = "Resize navigation";
```

BEFORE:

```cs
    private int _navToken;
    private bool? _lastNavOpen;
    private FdyNavMode _lastNavMode = FdyNavMode.Push;
```

AFTER:

```cs
    private int _navToken;
    private bool? _lastNavOpen;
    private FdyNavMode _lastNavMode = FdyNavMode.Push;

    private int _resizeToken;
    private bool _lastResizable;
    /// <summary>The width the enhancer holds: the last one pushed down or reported up.</summary>
    private int? _lastWidth;
    /// <summary>The SidebarWidth parameter as it last arrived, to tell a caller's change from a re-render.</summary>
    private int? _paramWidth;
```

BEFORE (the end of `HydrateAsync`):

```cs
            bool visible = await JS.InvokeAsync<bool>("FreedayAppShell.isVisible", Root);
            _lastNavOpen = visible;
            await SetNavOpenAsync(visible);
        }
    }
```

AFTER:

```cs
            bool visible = await JS.InvokeAsync<bool>("FreedayAppShell.isVisible", Root);
            _lastNavOpen = visible;
            await SetNavOpenAsync(visible);
        }

        _resizeToken = await JS.InvokeAsync<int>(
            "FreedayBlazor.on", Root, "fdy-app-resize", Self, nameof(OnResized));
        _lastResizable = Resizable;
        if (Resizable && SidebarWidth is int width)
        {
            // A stored width is the caller's: push it down, as a bound NavOpen is.
            _lastWidth = width;
            await JS.InvokeVoidAsync("FreedayAppShell.setWidth", Root, width);
        }
    }
```

BEFORE (the start of `OnParametersSetAsync`):

```cs
    protected override async Task OnParametersSetAsync()
    {
```

AFTER:

```cs
    protected override async Task OnParametersSetAsync()
    {
        bool widthChanged = SidebarWidth != _paramWidth;
        _paramWidth = SidebarWidth;

        // The handle switched on or off: on applies the stored width, off drops the kit's.
        if (_resizeToken != 0 && Resizable != _lastResizable)
        {
            _lastResizable = Resizable;
            _lastWidth = Resizable ? SidebarWidth : null;
            await JS.InvokeVoidAsync("FreedayAppShell.setWidth", Root, _lastWidth);
        }
        // The caller changed the width. A value the enhancer just reported is already on screen,
        // and pushing it back would make two owners take turns, so only a different one goes down.
        else if (_resizeToken != 0 && Resizable && widthChanged && SidebarWidth != _lastWidth)
        {
            _lastWidth = SidebarWidth;
            await JS.InvokeVoidAsync("FreedayAppShell.setWidth", Root, SidebarWidth);
        }

```

BEFORE:

```cs
    private async Task SetNavOpenAsync(bool visible)
```

AFTER:

```cs
    /// <summary>Invoked by the bridge when the width settles: a key, the end of a drag, a reset
    /// (<c>null</c>), or a stored width the enhancer clamped.</summary>
    [JSInvokable]
    public async Task OnResized(ResizeDetail detail)
    {
        _lastWidth = detail.Width;
        await SidebarWidthChanged.InvokeAsync(detail.Width);
    }

    private async Task SetNavOpenAsync(bool visible)
```

BEFORE (`CleanupAsync`):

```cs
        if (_navToken != 0)
        {
            await JS.InvokeVoidAsync("FreedayBlazor.off", _navToken);
        }
    }

    public sealed record NavDetail(bool Visible);
```

AFTER:

```cs
        if (_navToken != 0)
        {
            await JS.InvokeVoidAsync("FreedayBlazor.off", _navToken);
        }
        if (_resizeToken != 0)
        {
            await JS.InvokeVoidAsync("FreedayBlazor.off", _resizeToken);
        }
    }

    public sealed record NavDetail(bool Visible);

    public sealed record ResizeDetail(int? Width);
```

```bash
cd "<repo>"
npm run test:blazor 2>&1 | tail -3
```

Expected: `Passed!  - Failed: 0, Passed: 205`.

- [ ] **Step 9: Blazor Server, the width through the circuit**

In `test/blazor-server/Components/Pages/Harness.razor`, BEFORE (line 11):

```razor
<FdyAppShell @bind-NavOpen="_navOpen" Title="Harness">
```

AFTER:

```razor
<FdyAppShell @bind-NavOpen="_navOpen" Title="Harness" Resizable="true" @bind-SidebarWidth="_sidebarWidth">
```

BEFORE (Task 3):

```razor
            <span id="nav-state">@(_navOpen?.ToString() ?? "unset")</span>
```

AFTER:

```razor
            <span id="nav-state">@(_navOpen?.ToString() ?? "unset")</span>
            <span id="sidebar-width">@(_sidebarWidth?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "default")</span>
```

BEFORE:

```razor
    private bool? _navOpen;
```

AFTER:

```razor
    private bool? _navOpen;
    private int? _sidebarWidth;
```

Append to `browser/blazor-server.mjs`:

```js
test('a resizable FdyAppShell reports a key press and a reset through @bind-SidebarWidth (#146)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const HANDLE = '[data-fdy-app] > .fdy-app__resizer';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('ArrowRight');
    await p.waitFor(`document.getElementById('sidebar-width').textContent === '264'`);
    await p.waitFor(`Math.round(document.querySelector('[data-fdy-app] > .fdy-app__sidebar').getBoundingClientRect().width) === 264`);
    const { x, y } = await p.centerXY(HANDLE);
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (const clickCount of [1, 2]) {
      await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
    }
    await p.waitFor(`document.getElementById('sidebar-width').textContent === 'default'`);
    assert.equal(await p.evalJS(`document.querySelector('[data-fdy-app]').style.getPropertyValue('--fdy-app-sidebar-w')`), '');
  });
});
```

```bash
cd "<repo>"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
```

Expected: `# pass 13`, `# fail 0`, `# skipped 0`.

- [ ] **Step 10: COMPONENTS rows**

In the `### Props — \`<FdyAppShell>\`` table, after Task 3's `mainFlush?` row add:

```markdown
| `resizable?` | `boolean` | A drag handle on the sidebar's edge (`role="separator"`). Pointer, ArrowLeft and ArrowRight (16px), Home and End (the bounds), and a double-click back to the stylesheet's default. Hidden while the nav is collapsed or floating. Blazor `Resizable`. |
| `sidebarMin?` · `sidebarMax?` | `number` | The handle's bounds in px. Default 192 and 480. Blazor `SidebarMin`, `SidebarMax`. |
| `sidebarWidth?` | `number` | The width in px; `undefined` is the stylesheet's default. The app stores it and hands it back; the kit reports a width when it settles and clamps one outside the bounds. Vue binds `v-model:sidebarWidth`, Blazor `@bind-SidebarWidth` (`int?`). |
| `onSidebarWidthChange?` | `(width: number \| undefined) => void` | React. A drag ended, a key moved the width, a double-click reset it (`undefined`), or a stored width was clamped. Vue emits `update:sidebarWidth`. |
| `resizeLabel?` | `string` | The handle's accessible name. Default `Resize navigation`. Blazor `ResizeLabel`. |
```

BEFORE (Task 3's sentence):

```markdown
Blazor takes the regions as `RenderFragment`s (`BrandContent`, `NavContent`, `TopbarContent`,
`SkipContent`, `TitleContent`, `BannerContent`, `ChildContent`), takes `ShowTopbar` and `MainFlush`
as parameters, and binds with `@bind-NavOpen`.
```

AFTER:

```markdown
Blazor takes the regions as `RenderFragment`s (`BrandContent`, `NavContent`, `TopbarContent`,
`SkipContent`, `TitleContent`, `BannerContent`, `ChildContent`), takes `ShowTopbar`, `MainFlush`,
`Resizable`, `SidebarMin`, `SidebarMax` and `ResizeLabel` as parameters, and binds with
`@bind-NavOpen` and `@bind-SidebarWidth`.
```

Run `/humanizer:humanizer` over the new rows and the sentence, then `node --test test/docs.test.mjs 2>&1 | grep -E "^# (pass|fail)"`; expected `# fail 0`.

- [ ] **Step 11: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/core/app-shell.js` | `    if (moved) options.onChange(sidebarWidth(root));` | `    options.onChange(sidebarWidth(root));` | `keys step and reach the bounds` (the double-click's presses report) |
| `adapters/core/app-shell.js` | `    else if (e.key === 'Home') next = bounds.min;` | (delete) | `keys step and reach the bounds` |
| `adapters/core/app-shell.js` | `  if (resizer !== null) resizer.hidden = state.overlay \|\| !state.navVisible;` (no backslashes in the real text) | (delete) | `resizable renders a labelled separator` (stays hidden) |
| `adapters/core/app-shell.js` | ``const LATE_PARTS = `${TOGGLE_SELECTOR}, .fdy-app__resizer`;`` | `const LATE_PARTS = TOGGLE_SELECTOR;` | `the handle hides while the nav is collapsed` (the handle switched back on stays hidden) |
| `adapters/vue/components/FdyAppShell.vue` | `    if (width !== props.sidebarWidth) emit('update:sidebarWidth', width);` | (delete) | `Vue: a stored width is applied and clamped` |
| `adapters/vue/components/FdyAppShell.vue` | `  if (!on && root.value !== null) writeSidebarWidth(root.value, null);` | (delete) | `Vue: the handle hides` |
| `adapters/react/components/FdyAppShell.tsx` | `      if (width !== props.sidebarWidth && onWidthRef.current !== undefined) onWidthRef.current(width);` | (delete) | `React: a stored width is applied and clamped` |
| `adapters/react/components/FdyAppShell.tsx` | `      if (wasResizableRef.current) writeSidebarWidth(el, null);` | (delete) | `React: the handle hides` |
| `adapters/blazor/FdyAppShell.razor.cs` | `            await JS.InvokeVoidAsync("FreedayAppShell.setWidth", Root, width);` | (delete) | `A_stored_width_is_pushed_on_hydrate` |
| `adapters/blazor/FdyAppShell.razor.cs` | `        else if (_resizeToken != 0 && Resizable && widthChanged && SidebarWidth != _lastWidth)` | `        else if (_resizeToken != 0 && Resizable && widthChanged)` | `A_reported_width_reaches_the_binding_and_is_not_echoed_back` |
| `src/freeday-app-shell.js` | `      report(null);` | (delete) | blazor-server `a resizable FdyAppShell reports` |

The drag clamp in `bindResizer` has no row here: the same arithmetic on the raw path is held by Task 4's mutation table, and the wrapper drag test stays inside the bounds. Browser rows: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test --test-name-pattern='<pattern>' browser/shell-resize-wrappers.mjs`. bUnit rows: `npm run test:blazor -- --filter "FullyQualifiedName~<name>"`, then restore and `touch` the file. The last row rebuilds `dist/` before and after and runs `npm run test:blazor-server`.

- [ ] **Step 12: Gates**

Expected: `js-checked` only; `# pass 285`, `# fail 0`; Blazor `Passed: 205`; blazor-server `# pass 13`; `typecheck-clean`; full browser `# tests 739`, `# pass 739`, `# fail 0`, `# skipped 0`.

- [ ] **Step 13: Commit**

```bash
cd "<repo>"
git add adapters/core/app-shell.js adapters/core/app-shell.d.ts adapters/vue/components/FdyAppShell.vue adapters/react/components/FdyAppShell.tsx adapters/blazor/FdyAppShell.razor adapters/blazor/FdyAppShell.razor.cs test/blazor/FdyAppShellTests.cs test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs browser/shell-resize-wrappers.mjs browser/entries/vue-shell-resize.js browser/entries/react-shell-resize.tsx browser/fixtures/vue-shell-resize.html browser/fixtures/react-shell-resize.html browser/harness.mjs package.json COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(shell): resizable, sidebarMin/Max and a bound sidebarWidth in FdyAppShell (#146)

Vue, React and Blazor render the .fdy-app__resizer separator with resizable (Resizable). The Vue
and React shells drive it from adapters/core/app-shell.js (bindResizer, clampWidth, syncResizer);
Blazor renders the handle and lets the raw enhancer drive it. The width is bound:
v-model:sidebarWidth, sidebarWidth with onSidebarWidthChange, @bind-SidebarWidth. The kit
reports a width when it settles, applies and clamps a stored one, reports only a clamp, and
drops its own width when the handle is switched off.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 6: Menu item roles, events and API on the raw path (`#148`, spec §5)

**Files:**
- Modify: `src/freeday-menu.js` (rewritten whole), `src/components/menu.css`
- Create: `browser/menu-roles.mjs`, `browser/fixtures/vanilla-menu-roles.html`
- Modify: `package.json` (`scripts.test:browser`)
- Regenerate: `dist/freeday-menu.js`, `dist/freeday.js`, `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes: `FreedayPopover.attach(panel, trigger, opts)` (unchanged; `place` reads `opts.align` on every show).
- Produces:
  - Items: `role="menuitem"`, `"menuitemradio"`, `"menuitemcheckbox"`; a `role="group"` list inside the menu scopes a radio set; outside any group the menu's ungrouped radios are one set.
  - Events on the root, bubbling and cancelable, dispatched before anything changes: `fdy-menu-open` and `fdy-menu-close` with `detail: { reason }` (`'trigger' | 'key' | 'escape' | 'tab' | 'outside' | 'select'`), `fdy-menu-select` with `detail: { item: HTMLElement, role: string }`.
  - `window.FreedayMenu = { init(root): boolean, initAll(ctx?): void, open(root): void, close(root): void }`. `init` binds inside `data-fdy-ignore` and stamps `data-fdy-menu-ready` only outside one; `open` binds first and throws `TypeError` when there is nothing to bind; `open` and `close` dispatch nothing.
  - Task 7 relies on: the events, the API, `data-key` being free for the wrappers, and a cancelled `fdy-menu-select` changing nothing (no `aria-checked` flip, no close).

**Existing assertions that change:** none. `browser/menu-align.mjs` and `browser/root-init.mjs` drive `role="menuitem"` menus by click and must stay green unchanged (Step 6 runs them). `FreedayMenu.init` changes meaning (it was `initMenu`); `grep -rn "FreedayMenu.init\b" adapters browser docs test` finds no caller outside this task, and the Blazor bridge only calls `initAll`.

- [ ] **Step 1: Write the fixture**

Create `browser/fixtures/vanilla-menu-roles.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>Freeday: menu item roles, events and API (#148)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<script src="../../dist/freeday.js" defer></script>
<style>body { margin: 0; padding: 24px; } .row { display: flex; gap: 24px; align-items: flex-start; }</style>
</head>
<body>
  <div class="row">
    <!-- One ungrouped radio set. -->
    <div class="fdy-menu-wrap" id="wr" data-fdy-menu>
      <button class="fdy-btn fdy-btn--ghost" id="tr" type="button" aria-haspopup="menu" aria-expanded="false">Sort</button>
      <ul class="fdy-menu" role="menu" aria-labelledby="tr" hidden>
        <li role="none"><button class="fdy-menu__item" id="r-new" type="button" role="menuitemradio" aria-checked="true">Newest</button></li>
        <li role="none"><button class="fdy-menu__item" id="r-old" type="button" role="menuitemradio" aria-checked="false">Oldest</button></li>
        <li role="none"><button class="fdy-menu__item" id="r-big" type="button" role="menuitemradio" aria-checked="false">Largest</button></li>
      </ul>
    </div>

    <!-- Two radio groups, a checkbox and an action in one menu. -->
    <div class="fdy-menu-wrap" id="wg" data-fdy-menu>
      <button class="fdy-btn fdy-btn--ghost" id="tg" type="button" aria-haspopup="menu" aria-expanded="false">View</button>
      <ul class="fdy-menu" role="menu" aria-labelledby="tg" hidden>
        <li role="none"><ul role="group" aria-label="Density">
          <li role="none"><button class="fdy-menu__item" id="d-comf" type="button" role="menuitemradio" aria-checked="true">Comfortable</button></li>
          <li role="none"><button class="fdy-menu__item" id="d-comp" type="button" role="menuitemradio" aria-checked="false">Compact</button></li>
        </ul></li>
        <li role="none"><hr class="fdy-menu__sep"></li>
        <li role="none"><ul role="group" aria-label="Theme">
          <li role="none"><button class="fdy-menu__item" id="t-light" type="button" role="menuitemradio" aria-checked="true">Light</button></li>
          <li role="none"><button class="fdy-menu__item" id="t-dark" type="button" role="menuitemradio" aria-checked="false">Dark</button></li>
        </ul></li>
        <li role="none"><hr class="fdy-menu__sep"></li>
        <li role="none"><button class="fdy-menu__item" id="c-wh" type="button" role="menuitemcheckbox" aria-checked="false">Show warehouse</button></li>
        <li role="none"><button class="fdy-menu__item" id="a-reset" type="button" role="menuitem">Reset view</button></li>
      </ul>
    </div>

    <!-- Items rendered after init (window.addLate). -->
    <div class="fdy-menu-wrap" id="wl" data-fdy-menu>
      <button class="fdy-btn fdy-btn--ghost" id="tl" type="button" aria-haspopup="menu" aria-expanded="false">Late</button>
      <ul class="fdy-menu" id="ml" role="menu" aria-labelledby="tl" hidden></ul>
    </div>

    <!-- A plain action menu: no check column. -->
    <div class="fdy-menu-wrap" id="wp" data-fdy-menu>
      <button class="fdy-btn fdy-btn--ghost" id="tp" type="button" aria-haspopup="menu" aria-expanded="false">Plain</button>
      <ul class="fdy-menu" role="menu" aria-labelledby="tp" hidden>
        <li role="none"><button class="fdy-menu__item" id="p-one" type="button" role="menuitem">Edit</button></li>
      </ul>
    </div>

    <!-- Inside data-fdy-ignore: initAll skips it, FreedayMenu.init binds it. -->
    <div data-fdy-ignore>
      <div class="fdy-menu-wrap" id="wi" data-fdy-menu>
        <button class="fdy-btn fdy-btn--ghost" id="ti" type="button" aria-haspopup="menu" aria-expanded="false">Ignored</button>
        <ul class="fdy-menu" role="menu" aria-labelledby="ti" hidden>
          <li role="none"><button class="fdy-menu__item" id="i-one" type="button" role="menuitem">Inside</button></li>
        </ul>
      </div>
    </div>
  </div>
  <button class="fdy-btn" id="outside" type="button">Outside</button>

  <script>
    /* The spec's probe: every request the menus dispatch, in order, and two switches that refuse one. */
    window.log = [];
    window.veto = false;
    window.refuseSelect = false;
    document.addEventListener('fdy-menu-open', function (e) { window.log.push('open:' + e.detail.reason); if (window.veto) e.preventDefault(); });
    document.addEventListener('fdy-menu-close', function (e) { window.log.push('close:' + e.detail.reason); });
    document.addEventListener('fdy-menu-select', function (e) {
      window.log.push('select:' + e.detail.role + ':' + e.detail.item.id);
      if (window.refuseSelect) e.preventDefault();
    });
    window.checked = function (ids) {
      var out = {};
      ids.forEach(function (id) { out[id] = document.getElementById(id).getAttribute('aria-checked'); });
      return out;
    };
    window.addLate = function () {
      document.getElementById('ml').innerHTML =
        '<li role="none"><button class="fdy-menu__item" id="l-a" type="button" role="menuitemradio" aria-checked="false">Late radio</button></li>' +
        '<li role="none"><button class="fdy-menu__item" id="l-b" type="button" role="menuitemcheckbox" aria-checked="false">Late check</button></li>';
    };
  </script>
</body>
</html>
```

- [ ] **Step 2: Write the failing spec**

Create `browser/menu-roles.mjs`:

```js
/* Browser regression spec: menu item roles, request events and the API (#148).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 *
 * A menu used to know one role, menuitem, so a sort menu written with menuitemradio opened on
 * nothing and a check had to be hand-kept by the app. Radios and checkboxes are items now, every
 * request is a cancelable event before anything changes, and FreedayMenu.open/close apply an
 * answer. Keys and clicks are trusted CDP input; geometry and colours are measured. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const FILE = fixture('vanilla-menu-roles.html');

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement && document.activeElement.id');
const shown = (p, wrap) => p.evalJS(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
const ready = (p) => p.waitFor(`document.readyState === 'complete' && !!window.FreedayMenu && document.getElementById('wr').dataset.fdyMenuReady === '1'`);
const openByClick = async (p, trigger, wrap) => {
  await p.clickCenter(`#${trigger}`);
  await p.waitFor(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
};
const focus = (p, id) => p.evalJS(`document.getElementById('${id}').focus()`);

test('ArrowDown on the trigger opens on the first radio, and every item leaves the tab order', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await focus(p, 'tr');
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'r-new');
    assert.equal(await p.evalJS(`document.getElementById('tr').getAttribute('aria-expanded')`), 'true');
    assert.equal(await p.evalJS(`[...document.querySelectorAll('#wr [role^="menuitem"]')].every((i) => i.getAttribute('tabindex') === '-1')`), true);
  });
});

test('arrows wrap, Home and End reach the ends, across radio items', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await focus(p, 'tr');
    await p.pressKey('ArrowDown');
    await p.waitFor(`document.activeElement.id === 'r-new'`);
    await p.pressKey('End');
    assert.equal(await active(p), 'r-big');
    await p.pressKey('ArrowDown');
    assert.equal(await active(p), 'r-new');
    await p.pressKey('ArrowUp');
    assert.equal(await active(p), 'r-big');
    await p.pressKey('Home');
    assert.equal(await active(p), 'r-new');
  });
});

test('Escape in a radio menu closes it and puts focus back on the trigger', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tr', 'wr');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'tr');
    assert.equal(await p.evalJS(`document.getElementById('tr').getAttribute('aria-expanded')`), 'false');
  });
});

test('a radio in a group checks only within its group and closes the menu', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tg', 'wg');
    await p.clickCenter('#d-comp');
    await p.waitFor(`document.querySelector('#wg .fdy-menu').hidden`);
    assert.deepEqual(await json(p, `window.checked(['d-comf', 'd-comp', 't-light', 't-dark'])`),
      { 'd-comf': 'false', 'd-comp': 'true', 't-light': 'true', 't-dark': 'false' });
    assert.equal(await active(p), 'tg');
  });
});

test('ungrouped radios are one set', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#r-old');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    assert.deepEqual(await json(p, `window.checked(['r-new', 'r-old', 'r-big'])`), { 'r-new': 'false', 'r-old': 'true', 'r-big': 'false' });
  });
});

test('a checkbox flips by click and by Enter and keeps the menu open with focus on it', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tg', 'wg');
    await p.clickCenter('#c-wh');
    assert.equal(await p.evalJS(`document.getElementById('c-wh').getAttribute('aria-checked')`), 'true');
    assert.equal(await shown(p, 'wg'), true);
    assert.equal(await active(p), 'c-wh');
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.getElementById('c-wh').getAttribute('aria-checked')`), 'false');
    assert.equal(await shown(p, 'wg'), true);
    assert.deepEqual(await json(p, `window.checked(['d-comf', 't-light'])`), { 'd-comf': 'true', 't-light': 'true' });
  });
});

test('a cancelled fdy-menu-select changes nothing and keeps the menu open', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS('window.refuseSelect = true');
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#r-old');
    assert.deepEqual(await json(p, `window.checked(['r-new', 'r-old'])`), { 'r-new': 'true', 'r-old': 'false' });
    assert.equal(await shown(p, 'wr'), true);
    assert.deepEqual(await json(p, 'window.log'), ['open:trigger', 'select:menuitemradio:r-old']);
  });
});

test('items rendered after init are focusable, leave the tab order and act by role', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS('window.addLate()');
    await openByClick(p, 'tl', 'wl');
    assert.equal(await active(p), 'l-a');
    assert.equal(await p.evalJS(`['l-a', 'l-b'].every((id) => document.getElementById(id).getAttribute('tabindex') === '-1')`), true);
    await p.pressKey('ArrowDown');
    assert.equal(await active(p), 'l-b');
    await p.pressEnter();
    assert.equal(await p.evalJS(`document.getElementById('l-b').getAttribute('aria-checked')`), 'true');
    assert.equal(await shown(p, 'wl'), true);
    await p.pressKey('ArrowUp');
    await p.pressEnter();
    await p.waitFor(`document.querySelector('#wl .fdy-menu').hidden`);
    assert.equal(await p.evalJS(`document.getElementById('l-a').getAttribute('aria-checked')`), 'true');
    assert.equal(await active(p), 'tl');
  });
});

test('every request names its reason', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tr', 'wr');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wr .fdy-menu').hidden`);
    await p.pressKey('Tab');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#outside');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#tr');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    await openByClick(p, 'tr', 'wr');
    await p.clickCenter('#r-old');
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    // A menu with no items keeps focus on its trigger, and Escape there still closes it.
    await focus(p, 'tl');
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wl .fdy-menu').hidden`);
    assert.equal(await active(p), 'tl');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#wl .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.log'), [
      'open:trigger', 'close:escape', 'open:key', 'close:tab', 'open:trigger', 'close:outside',
      'open:trigger', 'close:trigger', 'open:trigger', 'select:menuitemradio:r-old', 'close:select',
      'open:key', 'close:escape',
    ]);
  });
});

test('a refused ArrowUp is remembered: FreedayMenu.open lands on the last item and dispatches nothing', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS('window.veto = true');
    await focus(p, 'tr');
    await p.pressKey('ArrowUp');
    assert.equal(await shown(p, 'wr'), false);
    await p.evalJS(`window.FreedayMenu.open(document.getElementById('wr'))`);
    await p.waitFor(`!document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'r-big');
    await p.evalJS(`window.FreedayMenu.close(document.getElementById('wr'))`);
    await p.waitFor(`document.querySelector('#wr .fdy-menu').hidden`);
    assert.equal(await active(p), 'tr');
    assert.deepEqual(await json(p, 'window.log'), ['open:key']);
    assert.equal(await p.evalJS(`(() => { try { window.FreedayMenu.open(document.getElementById('outside')); return 'opened'; } catch (e) { return e.name; } })()`), 'TypeError');
  });
});

test('FreedayMenu.init binds a menu inside data-fdy-ignore without stamping it', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    assert.equal(await p.evalJS(`'fdyMenuReady' in document.getElementById('wi').dataset`), false);
    assert.equal(await p.evalJS(`window.FreedayMenu.init(document.getElementById('wi'))`), true);
    assert.equal(await p.evalJS(`'fdyMenuReady' in document.getElementById('wi').dataset`), false);
    await openByClick(p, 'ti', 'wi');
    assert.equal(await active(p), 'i-one');
  });
});

test('a menu with radios or checkboxes lines every label up behind a currentColor check, in both themes', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p, 'tg', 'wg');
    const column = `(() => {
      const textLeft = (id) => { const r = document.createRange(); r.selectNodeContents(document.getElementById(id)); return Math.round(r.getBoundingClientRect().left); };
      const before = (id) => getComputedStyle(document.getElementById(id), '::before');
      return {
        lefts: new Set(['d-comf', 'd-comp', 'c-wh', 'a-reset'].map(textLeft)).size,
        checkedStyle: before('d-comf').borderRightStyle,
        checkedInk: before('d-comf').borderRightColor === getComputedStyle(document.getElementById('d-comf')).color,
        uncheckedStyle: before('d-comp').borderRightStyle,
        actionContent: before('a-reset').content,
      };
    })()`;
    for (const theme of ['light', 'dark']) {
      await p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}')`);
      assert.deepEqual(await json(p, column), { lefts: 1, checkedStyle: 'solid', checkedInk: true, uncheckedStyle: 'none', actionContent: '""' }, theme);
    }
    await p.pressKey('Escape');
    await openByClick(p, 'tp', 'wp');
    assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('p-one'), '::before').content`), 'none');
  });
});
```

In `package.json` `scripts.test:browser`, append ` browser/menu-roles.mjs` after `browser/shell-resize-wrappers.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-roles.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 0`, `# fail 12`. The current enhancer counts only `role="menuitem"`, so a radio menu opens on nothing; it dispatches no events, has no `open`/`close`, and its `init` skips an ignored root; no check rule exists.

- [ ] **Step 3: The stylesheet**

In `src/components/menu.css`, BEFORE:

```css
.fdy-menu__sep{height:0;margin:var(--space-1) 0;border:0;border-top:var(--bw) solid var(--color-border-muted);}
```

AFTER:

```css
.fdy-menu__sep{height:0;margin:var(--space-1) 0;border:0;border-top:var(--bw) solid var(--color-border-muted);}
/* Item roles (#148). A group is a plain list inside the menu; its radios form one set. */
.fdy-menu [role="group"]{margin:0;padding:0;list-style:none;}
/* A menu that holds a radio or a checkbox gives every item the same 1rem check column, so the labels
   line up; a plain action menu keeps its items as they were. */
.fdy-menu:has([role="menuitemradio"],[role="menuitemcheckbox"]) .fdy-menu__item::before{content:"";flex:none;width:1rem;height:1rem;}
/* The check: two borders in the item's own ink, turned 45deg, so it carries the item's tested text
   contrast in both themes. Width plus the two margins is the column's 1rem. */
.fdy-menu:has([role="menuitemradio"],[role="menuitemcheckbox"]) .fdy-menu__item[aria-checked="true"]::before{width:.375rem;height:.625rem;margin:0 .3125rem;border-right:calc(var(--bw) * 2) solid currentColor;border-bottom:calc(var(--bw) * 2) solid currentColor;transform:rotate(45deg);}
```

The checked rule repeats the `:has()` prefix on purpose: `.fdy-menu__item[aria-checked="true"]::before` alone is (0,2,1) and loses to the column rule's (0,3,1).

- [ ] **Step 4: The enhancer**

Replace the whole of `src/freeday-menu.js` with:

```js
/* Freeday, menu enhancer (optional, zero-dependency).
 * Menu-button pattern (WAI-ARIA APG): a trigger with aria-haspopup="menu" toggles a role="menu"
 * popup. Items are role="menuitem", "menuitemradio" or "menuitemcheckbox" buttons (#148). A
 * role="group" list inside the menu holds one radio set; outside any group the menu's radios are
 * one set. Also powers the split button (main action + attached caret toggle). Auto-inits
 * [data-fdy-menu].
 *
 * Markup: <div data-fdy-menu><button aria-haspopup="menu" aria-expanded="false">…</button>
 *   <ul class="fdy-menu" role="menu" hidden><li role="none">
 *     <button class="fdy-menu__item" role="menuitem">…</button></li>…</ul></div>
 * Keyboard: on the trigger ArrowDown, Enter and Space open on the first item and ArrowUp on the
 * last, and Escape closes an open menu; in the menu the arrows, Home and End move, Escape closes,
 * Tab closes. An action or a radio closes the menu; a checkbox flips and keeps it open.
 *
 * Every request is a cancelable event dispatched on the root BEFORE anything changes, the kit's
 * app-owns-the-state pattern (the popover's): `fdy-menu-open` and `fdy-menu-close` (detail.reason:
 * trigger, key, escape, tab, outside, select) and `fdy-menu-select` (detail {item, role}). The typed
 * wrappers cancel them all and apply the app's answer through FreedayMenu.open/close, which
 * dispatch nothing. Focus on close has one rule: if it is inside the menu, it goes back to the
 * trigger.
 */
(function () {
  'use strict';

  var ITEM = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';

  function request(root, type, detail) {
    return root.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail: detail }));
  }

  /* Read on every use: an app can render the items after init. */
  function menuItems(menu) {
    return Array.prototype.filter.call(menu.querySelectorAll(ITEM), function (i) { return !i.disabled && !i.hidden; });
  }

  /* Attached on first use: freeday-popover.js loads after this file in freeday.js. `.fdy-menu--end`
     is the kit's spelling for "line the right edges up", and the top layer drops the stylesheet's
     left:auto;right:0, so openMenu() re-reads it into opts.align before every show. */
  function popOf(s) {
    if (s.pop === null && window.FreedayPopover) s.pop = window.FreedayPopover.attach(s.menu, s.trigger, s.opts);
    return s.pop;
  }

  function focusAt(s, index) {
    var its = menuItems(s.menu);
    if (!its.length) return;
    its[(index + its.length) % its.length].focus();
  }

  /* A radio's set: the radios of its own role="group", or, outside any group, the menu's ungrouped radios. */
  function radioSet(menu, item) {
    var groupOf = function (el) {
      var g = el.closest('[role="group"]');
      return g && menu.contains(g) ? g : null;
    };
    var own = groupOf(item);
    return Array.prototype.filter.call(menu.querySelectorAll('[role="menuitemradio"]'), function (r) { return groupOf(r) === own; });
  }

  function hideMenu(root) {
    var s = root._fdyMenu;
    if (!s || s.menu.hidden) return;
    var p = popOf(s);
    if (p) p.hide(); else s.menu.hidden = true;
    s.trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', s.onDocClick, true);
  }

  function closeMenu(root) {
    var s = root._fdyMenu;
    if (!s || s.menu.hidden) return;
    var hadFocus = s.menu.contains(document.activeElement);
    hideMenu(root);
    if (hadFocus) s.trigger.focus();
  }

  /* Opens on the item a key asked for (s.pending: 0 the first, -1 the last), also when that key's
     request was refused and the host opens later through FreedayMenu.open. */
  function openMenu(root) {
    var s = root._fdyMenu;
    if (!s || !s.menu.hidden) return;
    Array.prototype.forEach.call(s.menu.querySelectorAll(ITEM), function (i) { i.setAttribute('tabindex', '-1'); });
    s.opts.align = s.menu.classList.contains('fdy-menu--end') ? 'end' : 'start';
    var p = popOf(s);
    if (p) p.show(); else s.menu.hidden = false;
    s.trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('click', s.onDocClick, true);
    focusAt(s, s.pending);
    s.pending = 0;
  }

  /* data-fdy-ignore stops auto-hydration (initMenu, so initAll) only; an explicit init/open binds the
     root anyway, without stamping the ready flag. Returns whether the root has a menu to drive. */
  function bindMenu(root) {
    if (root._fdyMenu) return true;
    var trigger = root.querySelector('[aria-haspopup="menu"]');
    var menu = root.querySelector('.fdy-menu, [role="menu"]');
    if (!trigger || !menu) return false;
    Array.prototype.forEach.call(menu.querySelectorAll(ITEM), function (i) { i.setAttribute('tabindex', '-1'); });
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    var s = { trigger: trigger, menu: menu, opts: { matchWidth: false, align: 'start' }, pop: null, pending: 0 };
    /* A click outside the root (trigger and menu together; the menu is a DOM child even in the top
       layer). A root that left the DOM while open drops its own listener on the next click. */
    s.onDocClick = function (e) {
      if (!document.documentElement.contains(root)) {
        hideMenu(root);
        return;
      }
      if (root.contains(e.target)) return;
      if (request(root, 'fdy-menu-close', { reason: 'outside' })) closeMenu(root);
    };
    root._fdyMenu = s;

    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      s.pending = 0;
      if (menu.hidden) {
        if (request(root, 'fdy-menu-open', { reason: 'trigger' })) openMenu(root);
      } else if (request(root, 'fdy-menu-close', { reason: 'trigger' })) {
        closeMenu(root);
      }
    });

    trigger.addEventListener('keydown', function (e) {
      /* The trigger keeps focus on a menu with no enabled item, so Escape has to work here too. */
      if (e.key === 'Escape') {
        if (menu.hidden) return;
        e.preventDefault();
        if (request(root, 'fdy-menu-close', { reason: 'escape' })) closeMenu(root);
        return;
      }
      var at = e.key === 'ArrowUp' ? -1 : (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') ? 0 : null;
      if (at === null) return;
      e.preventDefault();
      if (!menu.hidden) {
        focusAt(s, at);
        return;
      }
      s.pending = at;
      if (request(root, 'fdy-menu-open', { reason: 'key' })) openMenu(root);
    });

    menu.addEventListener('keydown', function (e) {
      var its = menuItems(menu);
      var cur = its.indexOf(document.activeElement);
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); focusAt(s, cur + 1); break;
        case 'ArrowUp': e.preventDefault(); focusAt(s, cur - 1); break;
        case 'Home': e.preventDefault(); focusAt(s, 0); break;
        case 'End': e.preventDefault(); focusAt(s, its.length - 1); break;
        case 'Escape':
          e.preventDefault();
          if (request(root, 'fdy-menu-close', { reason: 'escape' })) closeMenu(root);
          break;
        case 'Tab':
          if (request(root, 'fdy-menu-close', { reason: 'tab' })) closeMenu(root);
          break;
        default: break;
      }
    });

    menu.addEventListener('click', function (e) {
      var item = e.target.closest(ITEM);
      if (!item || item.disabled || !menu.contains(item)) return;
      var role = item.getAttribute('role');
      if (!request(root, 'fdy-menu-select', { item: item, role: role })) return;
      /* A checkbox stays open so several can be flipped in one visit (APG). */
      if (role === 'menuitemcheckbox') {
        item.setAttribute('aria-checked', String(item.getAttribute('aria-checked') !== 'true'));
        item.focus();
        return;
      }
      if (role === 'menuitemradio') {
        radioSet(menu, item).forEach(function (r) { r.setAttribute('aria-checked', String(r === item)); });
      }
      if (request(root, 'fdy-menu-close', { reason: 'select' })) closeMenu(root);
    });
    return true;
  }

  function initMenu(wrap) {
    if (wrap.dataset.fdyMenuReady === '1') return;
    if (wrap.closest('[data-fdy-ignore]')) return;
    if (bindMenu(wrap)) wrap.dataset.fdyMenuReady = '1';
  }

  function initAll(ctx) {
    var root = ctx || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches('[data-fdy-menu]')) initMenu(root);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fdy-menu]'), initMenu);
  }

  /* Explicit init: binds the root even inside a data-fdy-ignore subtree, and stamps the ready flag
     only outside one, so a working menu never trips the "never enhanced" warning. */
  function init(root) {
    if (!bindMenu(root)) return false;
    if (!root.closest('[data-fdy-ignore]')) root.dataset.fdyMenuReady = '1';
    return true;
  }

  function open(root) {
    if (!init(root)) throw new TypeError('FreedayMenu.open: [data-fdy-menu] needs one [aria-haspopup="menu"] trigger and one .fdy-menu or [role="menu"] list');
    openMenu(root);
  }
  function close(root) { closeMenu(root); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayMenu = { init: init, initAll: initAll, open: open, close: close };
})();
```

Notes for the implementer, all deliberate:
- `initMenu` now stamps `data-fdy-menu-ready` only when it bound something, as `initPanel` does. A `[data-fdy-menu]` without a trigger or a list therefore shows up in the un-hydrated warning, which is what that warning is for.
- The `throw` sits on one line ending `);`: `test/docs.test.mjs` strips a thrown message only in that shape, and would otherwise read it as untranslated prose.
- The stamp guard in `test/docs.test.mjs` (`every hook init skips a data-fdy-ignore subtree before it stamps`) passes for both stamps: each sits in a function whose body checks `.closest('[data-fdy-ignore]')` before it.

- [ ] **Step 5: Run the spec green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-roles.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 12`, `# fail 0`.

- [ ] **Step 6: The existing menu specs and the node gate**

```bash
cd "<repo>"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-align.mjs browser/root-init.mjs browser/unhydrated.mjs 2>&1 | grep -E "^# (pass|fail|skipped)"
node --test 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# fail 0`, `# skipped 0`; `# pass 285`, `# fail 0`. If `browser/unhydrated.mjs` does not exist under that name, run `ls browser | grep -i hydrat` and use the file it lists.

- [ ] **Step 7: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/freeday-menu.js` | `  var ITEM = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';` | `  var ITEM = '[role="menuitem"]';` | `ArrowDown on the trigger opens on the first radio` |
| `src/freeday-menu.js` | `    focusAt(s, s.pending);` | `    focusAt(s, 0);` | `a refused ArrowUp is remembered` |
| `src/freeday-menu.js` | `    Array.prototype.forEach.call(s.menu.querySelectorAll(ITEM), function (i) { i.setAttribute('tabindex', '-1'); });` | (delete) | `items rendered after init are focusable` |
| `src/freeday-menu.js` | `    return Array.prototype.filter.call(menu.querySelectorAll('[role="menuitemradio"]'), function (r) { return groupOf(r) === own; });` | `    return Array.prototype.slice.call(menu.querySelectorAll('[role="menuitemradio"]'));` | `a radio in a group checks only within its group` |
| `src/freeday-menu.js` | `      if (role === 'menuitemcheckbox') {` | `      if (role === 'menuitemcheckbox-off') {` | `a checkbox flips by click and by Enter` |
| `src/freeday-menu.js` | `      if (!request(root, 'fdy-menu-select', { item: item, role: role })) return;` | `      request(root, 'fdy-menu-select', { item: item, role: role });` | `a cancelled fdy-menu-select changes nothing` |
| `src/freeday-menu.js` | `        if (menu.hidden) return;` | `        return;` | `every request names its reason` (the last `close:escape` is missing) |
| `src/freeday-menu.js` | `      if (root.contains(e.target)) return;` | (delete) | `every request names its reason` |
| `src/freeday-menu.js` | `    if (!root.closest('[data-fdy-ignore]')) root.dataset.fdyMenuReady = '1';` | `    root.dataset.fdyMenuReady = '1';` | `FreedayMenu.init binds a menu inside data-fdy-ignore without stamping it`, and `node --test test/docs.test.mjs` (the stamp guard) |
| `src/components/menu.css` | `.fdy-menu:has([role="menuitemradio"],[role="menuitemcheckbox"]) .fdy-menu__item::before{content:"";flex:none;width:1rem;height:1rem;}` | (delete) | `a menu with radios or checkboxes lines every label up` |
| `src/components/menu.css` | `border-right:calc(var(--bw) * 2) solid currentColor;` | `border-right:calc(var(--bw) * 2) solid var(--color-primary);` | `a menu with radios or checkboxes lines every label up` (checkedInk) |

Run each browser row with `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test --test-name-pattern='<pattern>' browser/menu-roles.mjs`, rebuilding `dist/` before each run and after each restore.

- [ ] **Step 8: Gates**

Expected: `js-checked` only; `# pass 285`, `# fail 0`; Blazor `Passed: 205`; blazor-server `# pass 13`; `typecheck-clean`; full browser `# tests 751`, `# pass 751`, `# fail 0`, `# skipped 0`.

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add src/freeday-menu.js src/components/menu.css dist/freeday-menu.js dist/freeday.js dist/freeday.css dist/freeday.bundle.css browser/menu-roles.mjs browser/fixtures/vanilla-menu-roles.html package.json
dashcheck
git commit -F - <<'MSG'
feat(menu): radio and checkbox items, request events and FreedayMenu.open/close (#148)

The menu enhancer takes menuitemradio and menuitemcheckbox items. Radios form one set per
role="group" list, or one per menu outside a group, and close the menu; a checkbox flips and keeps
it open with focus on the item. A menu that holds either gets a 1rem check column, drawn in the
item's own ink.

Every request is now a cancelable event on the root: fdy-menu-open, fdy-menu-close (with a reason)
and fdy-menu-select. FreedayMenu.open and close apply an answer and dispatch nothing, and
FreedayMenu.init binds inside data-fdy-ignore without stamping, as the popover does. A refused key
open is remembered, so an open from the API still lands on the item the key asked for.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 7: Typed `FdyMenu` on Vue, React and Blazor (`#148` item 2, spec §6)

**Files:**
- Create: `adapters/vue/components/FdyMenu.vue`, `adapters/react/components/FdyMenu.tsx`
- Create: `adapters/blazor/FdyMenu.razor`, `adapters/blazor/FdyMenu.razor.cs`, `adapters/blazor/FdyMenuItem.cs`
- Modify: `adapters/blazor/freeday-blazor.js` (`menuOn`, `menuOff`, the exports line)
- Modify: `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.js`, `adapters/react/index.d.ts`
- Create: `test/blazor/FdyMenuTests.cs` (11 tests)
- Modify: `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` (1 test)
- Create: `browser/menu-wrappers.mjs`, `browser/entries/vue-menu.js`, `browser/entries/react-menu.tsx`, `browser/fixtures/vue-menu.html`, `browser/fixtures/react-menu.html`
- Modify: `browser/harness.mjs`, `package.json`, `test/docs.test.mjs` (the `delegating` map)
- Modify: `COMPONENTS.md` (typed wrapper subsection, Props and Parameters tables, the wrapper list), `README.md`, `README.id.md`, `docs/getting-started.md`, `docs/agent-onboarding.md`, `docs/integrations.md` (wrapper lists)

**Interfaces:**
- Consumes: Task 6's `FreedayMenu.init/open/close`, the three request events, and a cancelled `fdy-menu-select` changing nothing.
- Produces:
  - Vue/React types `FdyMenuEntry { key: string; label: string; kind?: 'action' | 'radio' | 'checkbox'; checked?: boolean; disabled?: boolean; danger?: boolean }` and `FdyMenuItem = FdyMenuEntry | { separator: true }`.
  - Vue `<FdyMenu>`: props `open`, `items`, `label?`, `triggerClass?` (`'fdy-btn fdy-btn--ghost'`), `align?` (`'start'`); emits `update:open` `[open: boolean]`, `select` `[key: string]`; slots `trigger`, `item({ item: FdyMenuEntry })`.
  - React `FdyMenu(props: FdyMenuProps)`: `open`, `onOpenChange`, `items`, `trigger`, `onSelect?`, `label?`, `triggerClass?`, `align?`, `renderItem?`, `id?`.
  - Blazor `FdyMenu`: `Open`, `OpenChanged`, `Items` (`IReadOnlyList<FdyMenuItem>`, `[EditorRequired]`), `OnSelect` (`EventCallback<string>`), `TriggerContent`, `Label`, `TriggerClass`, `Align`, `ItemTemplate` (`RenderFragment<FdyMenuItem>?`); `[JSInvokable] HandleRequest(bool)`, `[JSInvokable] HandleSelect(string)`. `record FdyMenuItem(string Key, string Label)` with `init` `Kind`, `Checked`, `Disabled`, `Danger` and `static FdyMenuItem Separator()`; `enum FdyMenuItemKind { Action, Radio, Checkbox, Separator }`.
  - Bridge: `FreedayBlazor.menuOn(root, dotNetRef, requestMethod, selectMethod): number`, `FreedayBlazor.menuOff(token): void`.

**Behaviour shared by the three wrappers (spec §6, Decisions 3 and 5):** every request is cancelled; open and close requests are reported as the boolean; a select is reported as the item's key, then a radio or an action asks to close (`update:open` false, `onOpenChange(false)`, `OpenChanged(false)`), and a checkbox keeps the menu open and gets focus back. The item's `aria-checked` comes from `items`, so the app's answer is what the reader sees.

**Existing assertions that change:** `test/docs.test.mjs` `a Vue/React wrapper that renders an enhancer hook ignores it or claims it` gains two `delegating` entries (data, not a new test). The wrapper-list tests (`every list of the typed wrappers names all of them`, `the list of components without a wrapper names none that has one`) start failing the moment `FdyMenu` is exported and pass again after Step 10.

- [ ] **Step 1: Entries and fixtures**

Create `browser/entries/vue-menu.js`:

```js
// A Vue app on FdyMenu: a "Sort" menu (two radios, a separator, a checkbox, an action and a
// disabled action) with an app-side veto (window.menu.lock) that keeps it open while "saving", a
// menu that fills its items through the item slot, and one inside a data-fdy-ignore element
// (standing in for a drawer) to prove it still binds.
import { createApp, h, ref } from 'vue';
import { FdyMenu } from '../../adapters/vue/index.js';

const open = ref(false);
const openSlot = ref(false);
const openInside = ref(false);
const sort = ref('new');
const showWh = ref(false);
window.menu = { lock: false, reported: [], selected: [] };

const items = () => [
  { key: 'new', label: 'Newest', kind: 'radio', checked: sort.value === 'new' },
  { key: 'old', label: 'Oldest', kind: 'radio', checked: sort.value === 'old' },
  { separator: true },
  { key: 'wh', label: 'Show warehouse', kind: 'checkbox', checked: showWh.value },
  { key: 'export', label: 'Export' },
  { key: 'purge', label: 'Purge', danger: true, disabled: true },
];
const onSelect = (key) => {
  window.menu.selected.push(key);
  if (key === 'new' || key === 'old') sort.value = key;
  if (key === 'wh') showWh.value = !showWh.value;
};

createApp({
  setup() {
    return () => h('div', null, [
      h(FdyMenu, {
        id: 'wm', items: items(), open: open.value, onSelect,
        'onUpdate:open': (v) => { window.menu.reported.push(v); if (!(window.menu.lock && v === false)) open.value = v; },
      }, { trigger: () => 'Sort' }),
      h(FdyMenu, {
        id: 'wm-slot', items: [{ key: 'a', label: 'Alpha' }], open: openSlot.value,
        'onUpdate:open': (v) => { openSlot.value = v; },
      }, {
        trigger: () => 'Slot',
        item: ({ item }) => h('span', { class: 'custom-label' }, `${item.label}!`),
      }),
      h('button', { id: 'after', type: 'button' }, 'After'),
      h('div', { 'data-fdy-ignore': '' }, [
        h(FdyMenu, {
          id: 'wm-in', items: [{ key: 'in', label: 'Inside item' }], open: openInside.value,
          'onUpdate:open': (v) => { openInside.value = v; },
        }, { trigger: () => 'Inside' }),
      ]),
    ]);
  },
}).mount('#app');
```

Create `browser/entries/react-menu.tsx`:

```tsx
// A React app on FdyMenu; mirrors vue-menu.js (same ids, same window.menu probe) so one suite asserts both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyMenu, type FdyMenuEntry, type FdyMenuItem } from '../../adapters/react/index.js';

interface MenuProbe { lock: boolean; reported: boolean[]; selected: string[] }
declare global { interface Window { menu: MenuProbe } }
window.menu = { lock: false, reported: [], selected: [] };

function App(): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const [openSlot, setOpenSlot] = useState<boolean>(false);
  const [openInside, setOpenInside] = useState<boolean>(false);
  const [sort, setSort] = useState<string>('new');
  const [showWh, setShowWh] = useState<boolean>(false);
  const items: FdyMenuItem[] = [
    { key: 'new', label: 'Newest', kind: 'radio', checked: sort === 'new' },
    { key: 'old', label: 'Oldest', kind: 'radio', checked: sort === 'old' },
    { separator: true },
    { key: 'wh', label: 'Show warehouse', kind: 'checkbox', checked: showWh },
    { key: 'export', label: 'Export' },
    { key: 'purge', label: 'Purge', danger: true, disabled: true },
  ];
  const onSelect = (key: string): void => {
    window.menu.selected.push(key);
    if (key === 'new' || key === 'old') setSort(key);
    if (key === 'wh') setShowWh((v: boolean): boolean => !v);
  };
  return (
    <div>
      <FdyMenu id="wm" open={open} items={items} trigger="Sort" onSelect={onSelect}
               onOpenChange={(v: boolean): void => { window.menu.reported.push(v); if (!(window.menu.lock && !v)) setOpen(v); }} />
      <FdyMenu id="wm-slot" open={openSlot} onOpenChange={setOpenSlot} items={[{ key: 'a', label: 'Alpha' }]} trigger="Slot"
               renderItem={(item: FdyMenuEntry): JSX.Element => <span className="custom-label">{`${item.label}!`}</span>} />
      <button id="after" type="button">After</button>
      <div data-fdy-ignore="">
        <FdyMenu id="wm-in" open={openInside} onOpenChange={setOpenInside} items={[{ key: 'in', label: 'Inside item' }]} trigger="Inside" />
      </div>
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

Create `browser/fixtures/vue-menu.html` (and `react-menu.html` the same with `react` for `vue`):

```html
<!doctype html>
<meta charset="utf-8">
<title>fixture: a vue app on FdyMenu (#148)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<div id="app"></div>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-menu.js"></script>
```

In `browser/harness.mjs` `buildEntries()`, after Task 5's `join(HERE, 'entries', 'react-shell-resize.tsx'),` add:

```js
      join(HERE, 'entries', 'vue-menu.js'),
      join(HERE, 'entries', 'react-menu.tsx'),
```

- [ ] **Step 2: The failing wrapper spec**

Create `browser/menu-wrappers.mjs`:

```js
/* Browser regression spec: FdyMenu for Vue and React (#148). The wrapper renders the markup from
 * `items`, cancels every request, reports it, and applies the app's answer through
 * FreedayMenu.open/close. Run via `npm run test:browser`. Auto-skips without Chrome. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => { if (skip === false) await buildEntries(); });

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const activeKey = (p) => p.evalJS('document.activeElement && document.activeElement.dataset.key');
const onTrigger = (p, wrap) => p.evalJS(`document.activeElement === document.querySelector('#${wrap} > button')`);
const shown = (p, wrap) => p.evalJS(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
const ready = (p) => p.waitFor(`!!document.querySelector('#wm[data-fdy-menu-ready]')`);
const openByClick = async (p, wrap) => {
  await p.clickCenter(`#${wrap} > button`);
  await p.waitFor(`!document.querySelector('#${wrap} .fdy-menu').hidden`);
};
const checkedOf = (p, key) => p.evalJS(`document.querySelector('#wm [data-key="${key}"]').getAttribute('aria-checked')`);

for (const [stack, file] of [['Vue', 'vue-menu.html'], ['React', 'react-menu.html']]) {
  test(`${stack}: renders the menu-button contract with roles and checked state from items`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      const a = await json(p, `(() => { const t = document.querySelector('#wm > button'); const m = document.querySelector('#wm .fdy-menu');
        const items = [...m.querySelectorAll('button')];
        return { popup: t.getAttribute('aria-haspopup'), controls: t.getAttribute('aria-controls') === m.id, role: m.getAttribute('role'),
                 labelled: m.getAttribute('aria-labelledby') === t.id, hidden: m.hidden,
                 roles: items.map((i) => i.getAttribute('role')), checked: items.map((i) => i.getAttribute('aria-checked')),
                 tabindex: items.every((i) => i.getAttribute('tabindex') === '-1'), seps: m.querySelectorAll('hr.fdy-menu__sep').length,
                 purge: [m.querySelector('[data-key="purge"]').disabled, m.querySelector('[data-key="purge"]').classList.contains('fdy-menu__item--danger')] }; })()`);
      assert.deepEqual(a, {
        popup: 'menu', controls: true, role: 'menu', labelled: true, hidden: true,
        roles: ['menuitemradio', 'menuitemradio', 'menuitemcheckbox', 'menuitem', 'menuitem'],
        checked: ['true', 'false', 'false', null, null], tabindex: true, seps: 1, purge: [true, true],
      });
      assert.equal(await p.axName('#wm > button'), 'Sort');
    });
  });

  test(`${stack}: the trigger reports true, the app opens it, and focus lands on the first item`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      assert.equal(await activeKey(p), 'new');
      assert.deepEqual(await json(p, 'window.menu.reported'), [true]);
    });
  });

  test(`${stack}: ArrowUp opens on the last enabled item`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`document.querySelector('#wm > button').focus()`);
      await p.pressKey('ArrowUp');
      await p.waitFor(`!document.querySelector('#wm .fdy-menu').hidden`);
      assert.equal(await activeKey(p), 'export');
      assert.deepEqual(await json(p, 'window.menu.reported'), [true]);
    });
  });

  test(`${stack}: a radio reports its key, the app moves the check, and the menu closes onto the trigger`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      await p.clickCenter('#wm [data-key="old"]');
      await p.waitFor(`document.querySelector('#wm .fdy-menu').hidden`);
      assert.deepEqual(await json(p, 'window.menu.selected'), ['old']);
      assert.equal(await checkedOf(p, 'old'), 'true');
      assert.equal(await checkedOf(p, 'new'), 'false');
      assert.equal(await onTrigger(p, 'wm'), true);
      assert.deepEqual(await json(p, 'window.menu.reported'), [true, false]);
    });
  });

  test(`${stack}: a checkbox reports its key and stays open with focus on it, by click and by Enter`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      await p.clickCenter('#wm [data-key="wh"]');
      await p.waitFor(`document.querySelector('#wm [data-key="wh"]').getAttribute('aria-checked') === 'true'`);
      assert.equal(await shown(p, 'wm'), true);
      assert.equal(await activeKey(p), 'wh');
      await p.pressEnter();
      await p.waitFor(`document.querySelector('#wm [data-key="wh"]').getAttribute('aria-checked') === 'false'`);
      assert.equal(await shown(p, 'wm'), true);
      assert.deepEqual(await json(p, 'window.menu.selected'), ['wh', 'wh']);
      assert.deepEqual(await json(p, 'window.menu.reported'), [true]);
    });
  });

  test(`${stack}: Escape reports false; a refusing app keeps the menu open, and the next Escape closes it`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await openByClick(p, 'wm');
      await p.evalJS('window.menu.lock = true');
      await p.pressKey('Escape');
      await p.waitFor('window.menu.reported.length === 2');
      assert.equal(await shown(p, 'wm'), true);
      await p.evalJS('window.menu.lock = false');
      await p.pressKey('Escape');
      await p.waitFor(`document.querySelector('#wm .fdy-menu').hidden`);
      assert.equal(await onTrigger(p, 'wm'), true);
      assert.deepEqual(await json(p, 'window.menu.reported'), [true, false, false]);
    });
  });

  test(`${stack}: the item slot fills the button and keeps its role`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await p.evalJS(`document.querySelector('#wm-slot button[role="menuitem"] > .custom-label').textContent`), 'Alpha!');
      await openByClick(p, 'wm-slot');
      assert.equal(await p.evalJS('document.activeElement.dataset.key'), 'a');
      assert.equal(await p.axName('#wm-slot [data-key="a"]'), 'Alpha!');
    });
  });

  test(`${stack}: a menu inside data-fdy-ignore binds without the ready stamp and opens`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await p.evalJS(`document.getElementById('wm-in').hasAttribute('data-fdy-menu-ready')`), false);
      await openByClick(p, 'wm-in');
      assert.equal(await p.evalJS('document.activeElement.dataset.key'), 'in');
    });
  });
}
```

In `package.json` `scripts.test:browser`, append ` browser/menu-wrappers.mjs` after `browser/menu-roles.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-wrappers.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 0`, `# fail 16`: `FdyMenu` is not exported, so the entries do not build.

- [ ] **Step 3: Vue**

Create `adapters/vue/components/FdyMenu.vue`:

```vue
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch, type ComputedRef, type Ref } from 'vue';
import { useFreeday } from '../useFreeday.js';

// A Vue wrapper over the kit's menu (freeday-menu.js, #148). The enhancer owns the behaviour (keys,
// focus, outside click); this renders the markup from `items`, cancels every request, reports it
// through v-model:open and `select`, and applies the app's answer with FreedayMenu.open/close.
// Needs `import '@cahyo-dimas/freeday'` once at app entry.

/** An item the menu can act on: an action (the default), a radio or a checkbox. */
export interface FdyMenuEntry {
  key: string;
  label: string;
  kind?: 'action' | 'radio' | 'checkbox';
  /** Radios and checkboxes: whether it is checked. The app owns it and updates `items` on `select`. */
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
}
/** One row of the menu: an item or a separator. */
export type FdyMenuItem = FdyMenuEntry | { separator: true };

interface FreedayMenuApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }
interface MenuSelectDetail { item: HTMLElement; role: string }
type MenuRow = { id: string; kind: 'separator' } | { id: string; kind: 'entry'; entry: FdyMenuEntry };

const props = withDefaults(defineProps<{
  open: boolean;
  items: FdyMenuItem[];
  /** aria-label for the trigger; needed when the trigger shows only an icon. */
  label?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
}>(), { label: undefined, triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start' });

const emit = defineEmits<{ 'update:open': [open: boolean]; select: [key: string] }>();
defineSlots<{ trigger?: () => unknown; item?: (scope: { item: FdyMenuEntry }) => unknown }>();

const root: Ref<HTMLElement | null> = ref(null);
useFreeday(root);
const menuId: string = `fdy-menu-${useId()}`;
const triggerId: string = `${menuId}-trigger`;

const rows: ComputedRef<MenuRow[]> = computed((): MenuRow[] => props.items.map((item: FdyMenuItem, index: number): MenuRow =>
  ('separator' in item) ? { id: `sep-${index}`, kind: 'separator' } : { id: `item-${item.key}`, kind: 'entry', entry: item }));

function roleOf(entry: FdyMenuEntry): string {
  if (entry.kind === 'radio') return 'menuitemradio';
  if (entry.kind === 'checkbox') return 'menuitemcheckbox';
  return 'menuitem';
}
function checkedOf(entry: FdyMenuEntry): 'true' | 'false' | undefined {
  if (entry.kind !== 'radio' && entry.kind !== 'checkbox') return undefined;
  return entry.checked === true ? 'true' : 'false';
}

function kit(): FreedayMenuApi {
  const found = (window as unknown as { FreedayMenu?: Partial<FreedayMenuApi> }).FreedayMenu;
  if (found === undefined || typeof found.init !== 'function' || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyMenu: window.FreedayMenu.init/open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayMenuApi;
}
function apply(open: boolean): void {
  const el = root.value;
  if (el === null) return;
  if (open) kit().open(el); else kit().close(el);
}
function onOpenRequest(e: Event): void { e.preventDefault(); emit('update:open', true); }
function onCloseRequest(e: Event): void { e.preventDefault(); emit('update:open', false); }
/* Cancelled, so the enhancer flips no aria-checked: the app's `items` decide. A checkbox keeps the
   menu open, so its item gets focus back; anything else asks to close. */
function onSelect(e: Event): void {
  e.preventDefault();
  const detail: MenuSelectDetail = (e as CustomEvent<MenuSelectDetail>).detail;
  const key: string | undefined = detail.item.dataset.key;
  if (key === undefined) {
    throw new TypeError('FdyMenu: the chosen item has no data-key; the item slot must render inside the item button.');
  }
  emit('select', key);
  if (detail.role === 'menuitemcheckbox') detail.item.focus();
  else emit('update:open', false);
}

/* Bind explicitly: inside a data-fdy-ignore subtree (a drawer) initAll skips this root. */
onMounted((): void => {
  const el = root.value;
  if (el === null) return;
  if (!kit().init(el)) {
    throw new TypeError('FdyMenu: the menu markup was not bound; the root has no trigger or list.');
  }
  if (props.open) apply(true);
});
watch((): boolean => props.open, apply, { flush: 'post' });
onBeforeUnmount((): void => apply(false));
</script>

<template>
  <div ref="root" class="fdy-menu-wrap" data-fdy-menu
       @fdy-menu-open="onOpenRequest" @fdy-menu-close="onCloseRequest" @fdy-menu-select="onSelect">
    <button :id="triggerId" :class="triggerClass" type="button" aria-haspopup="menu" aria-expanded="false"
            :aria-controls="menuId" :aria-label="label"><slot name="trigger" /></button>
    <ul :id="menuId" :class="align === 'end' ? 'fdy-menu fdy-menu--end' : 'fdy-menu'" role="menu"
        :aria-labelledby="triggerId" hidden>
      <li v-for="row in rows" :key="row.id" role="none">
        <hr v-if="row.kind === 'separator'" class="fdy-menu__sep">
        <button v-else type="button" tabindex="-1" :data-key="row.entry.key"
                :class="row.entry.danger === true ? 'fdy-menu__item fdy-menu__item--danger' : 'fdy-menu__item'"
                :role="roleOf(row.entry)" :aria-checked="checkedOf(row.entry)" :disabled="row.entry.disabled === true">
          <slot name="item" :item="row.entry">{{ row.entry.label }}</slot>
        </button>
      </li>
    </ul>
  </div>
</template>
```

In `adapters/vue/index.js`, BEFORE:

```js
export { default as FdyPopover } from './components/FdyPopover.vue';
```

AFTER:

```js
export { default as FdyPopover } from './components/FdyPopover.vue';
export { default as FdyMenu } from './components/FdyMenu.vue';
```

In `adapters/vue/index.d.ts`, BEFORE:

```ts
export { default as FdyPopover } from './components/FdyPopover.vue';
```

AFTER:

```ts
export { default as FdyPopover } from './components/FdyPopover.vue';
export { default as FdyMenu } from './components/FdyMenu.vue';
export type { FdyMenuEntry, FdyMenuItem } from './components/FdyMenu.vue';
```

- [ ] **Step 4: React**

Create `adapters/react/components/FdyMenu.tsx`:

```tsx
import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';

// A React wrapper over the kit's menu (freeday-menu.js, #148). The enhancer owns the behaviour; this
// renders the markup from `items`, cancels every request, reports it through onOpenChange and
// onSelect, and applies the app's answer with FreedayMenu.open/close. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** An item the menu can act on: an action (the default), a radio or a checkbox. */
export interface FdyMenuEntry {
  key: string;
  label: string;
  kind?: 'action' | 'radio' | 'checkbox';
  /** Radios and checkboxes: whether it is checked. The app owns it and updates `items` in onSelect. */
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
}
/** One row of the menu: an item or a separator. */
export type FdyMenuItem = FdyMenuEntry | { separator: true };

export interface FdyMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: FdyMenuItem[];
  trigger: ReactNode;
  /** An item was chosen. A radio or an action then asks to close; a checkbox keeps the menu open. */
  onSelect?: (key: string) => void;
  /** aria-label for the trigger; needed when the trigger shows only an icon. */
  label?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
  /** What sits inside an item button. Role, aria-checked, tabindex and the check column stay the wrapper's. */
  renderItem?: (item: FdyMenuEntry) => ReactNode;
  id?: string;
}

interface FreedayMenuApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }
interface MenuSelectDetail { item: HTMLElement; role: string }

function kit(): FreedayMenuApi {
  const found = (window as unknown as { FreedayMenu?: Partial<FreedayMenuApi> }).FreedayMenu;
  if (found === undefined || typeof found.init !== 'function' || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyMenu: window.FreedayMenu.init/open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayMenuApi;
}

function roleOf(entry: FdyMenuEntry): string {
  if (entry.kind === 'radio') return 'menuitemradio';
  if (entry.kind === 'checkbox') return 'menuitemcheckbox';
  return 'menuitem';
}
function checkedOf(entry: FdyMenuEntry): 'true' | 'false' | undefined {
  if (entry.kind !== 'radio' && entry.kind !== 'checkbox') return undefined;
  return entry.checked === true ? 'true' : 'false';
}

export function FdyMenu(props: FdyMenuProps): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const menuId: string = 'fdy-menu-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const triggerId: string = `${menuId}-trigger`;
  const latest = useRef<FdyMenuProps>(props);
  latest.current = props;

  /* Custom DOM events: native listeners reading the latest props through a ref. */
  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = root.current;
    if (el === null) return undefined;
    const onOpen = (e: Event): void => { e.preventDefault(); latest.current.onOpenChange(true); };
    const onClose = (e: Event): void => { e.preventDefault(); latest.current.onOpenChange(false); };
    /* Cancelled, so the enhancer flips no aria-checked: the app's `items` decide. A checkbox keeps
       the menu open, so its item gets focus back; anything else asks to close. */
    const onSelect = (e: Event): void => {
      e.preventDefault();
      const detail: MenuSelectDetail = (e as CustomEvent<MenuSelectDetail>).detail;
      const key: string | undefined = detail.item.dataset.key;
      if (key === undefined) {
        throw new TypeError('FdyMenu: the chosen item has no data-key; renderItem must render inside the item button.');
      }
      if (latest.current.onSelect !== undefined) latest.current.onSelect(key);
      if (detail.role === 'menuitemcheckbox') detail.item.focus();
      else latest.current.onOpenChange(false);
    };
    /* Bind explicitly: inside a data-fdy-ignore subtree (a drawer) initAll skips this root. */
    if (!kit().init(el)) {
      throw new TypeError('FdyMenu: the menu markup was not bound; the root has no trigger or list.');
    }
    el.addEventListener('fdy-menu-open', onOpen);
    el.addEventListener('fdy-menu-close', onClose);
    el.addEventListener('fdy-menu-select', onSelect);
    return (): void => {
      el.removeEventListener('fdy-menu-open', onOpen);
      el.removeEventListener('fdy-menu-close', onClose);
      el.removeEventListener('fdy-menu-select', onSelect);
      kit().close(el);
    };
  }, []);

  useEffect((): void => {
    const el: HTMLDivElement | null = root.current;
    if (el === null) return;
    if (props.open) kit().open(el); else kit().close(el);
  }, [props.open]);

  return (
    <div ref={root} id={props.id} className="fdy-menu-wrap" data-fdy-menu="">
      <button id={triggerId} className={props.triggerClass ?? 'fdy-btn fdy-btn--ghost'} type="button" aria-haspopup="menu"
              aria-expanded="false" aria-controls={menuId} aria-label={props.label}>{props.trigger}</button>
      <ul id={menuId} className={props.align === 'end' ? 'fdy-menu fdy-menu--end' : 'fdy-menu'} role="menu"
          aria-labelledby={triggerId} hidden>
        {props.items.map((item: FdyMenuItem, index: number): JSX.Element => ('separator' in item)
          ? <li key={`sep-${index}`} role="none"><hr className="fdy-menu__sep" /></li>
          : (
            <li key={`item-${item.key}`} role="none">
              <button type="button" tabIndex={-1} data-key={item.key}
                      className={item.danger === true ? 'fdy-menu__item fdy-menu__item--danger' : 'fdy-menu__item'}
                      role={roleOf(item)} aria-checked={checkedOf(item)} disabled={item.disabled === true}>
                {props.renderItem !== undefined ? props.renderItem(item) : item.label}
              </button>
            </li>
          ))}
      </ul>
    </div>
  );
}
```

In `adapters/react/index.js`, BEFORE:

```js
export { FdyPopover } from './components/FdyPopover.tsx';
```

AFTER:

```js
export { FdyPopover } from './components/FdyPopover.tsx';
export { FdyMenu } from './components/FdyMenu.tsx';
```

In `adapters/react/index.d.ts`, BEFORE:

```ts
export { FdyPopover, type FdyPopoverProps } from './components/FdyPopover';
```

AFTER:

```ts
export { FdyPopover, type FdyPopoverProps } from './components/FdyPopover';
export { FdyMenu, type FdyMenuProps, type FdyMenuEntry, type FdyMenuItem } from './components/FdyMenu';
```

In `test/docs.test.mjs`, BEFORE:

```js
    'FdyPopover.vue': ['[data-fdy-popover]'], 'FdyPopover.tsx': ['[data-fdy-popover]'] };
```

AFTER:

```js
    'FdyPopover.vue': ['[data-fdy-popover]'], 'FdyPopover.tsx': ['[data-fdy-popover]'],
    /* FdyMenu binds its root itself through FreedayMenu.init, which stamps the ready flag, as FdyPopover does. */
    'FdyMenu.vue': ['[data-fdy-menu]'], 'FdyMenu.tsx': ['[data-fdy-menu]'] };
```

- [ ] **Step 5: Run the wrapper spec green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-wrappers.mjs browser/popover-wrappers.mjs 2>&1 | grep -E "^# (pass|fail)"
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
```

Expected: `# fail 0`; `typecheck-clean`.

- [ ] **Step 6: Blazor, the failing bUnit tests**

Create `test/blazor/FdyMenuTests.cs`:

```cs
using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using Xunit;

namespace Freeday.Blazor.Tests;

public class FdyMenuTests : BunitContext
{
    public FdyMenuTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<bool>("FreedayMenu.init", _ => true).SetResult(true);
        JSInterop.Setup<int>("FreedayBlazor.menuOn", _ => true).SetResult(7);
    }

    private static readonly IReadOnlyList<FdyMenuItem> SortItems = new[]
    {
        new FdyMenuItem("new", "Newest") { Kind = FdyMenuItemKind.Radio, Checked = true },
        new FdyMenuItem("old", "Oldest") { Kind = FdyMenuItemKind.Radio },
        FdyMenuItem.Separator(),
        new FdyMenuItem("wh", "Show warehouse") { Kind = FdyMenuItemKind.Checkbox },
        new FdyMenuItem("export", "Export"),
        new FdyMenuItem("purge", "Purge") { Danger = true, Disabled = true },
    };

    private IRenderedComponent<FdyMenu> RenderMenu(bool open, string align, Action<bool> onOpen, Action<string> onSelect) => Render<FdyMenu>(p => p
        .Add(x => x.Items, SortItems)
        .Add(x => x.Open, open)
        .Add(x => x.Align, align)
        .Add(x => x.TriggerContent, (RenderFragment)(b => b.AddContent(0, "Sort")))
        .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, onOpen))
        .Add(x => x.OnSelect, EventCallback.Factory.Create<string>(this, onSelect)));

    [Fact]
    public void Renders_the_menu_button_contract()
    {
        var cut = RenderMenu(false, "end", _ => { }, _ => { });
        var trigger = cut.Find("[data-fdy-menu] > button");
        var menu = cut.Find("ul.fdy-menu");
        Assert.Equal("menu", trigger.GetAttribute("aria-haspopup"));
        Assert.Equal("false", trigger.GetAttribute("aria-expanded"));
        Assert.Equal(menu.Id, trigger.GetAttribute("aria-controls"));
        Assert.Equal(trigger.Id, menu.GetAttribute("aria-labelledby"));
        Assert.Equal("menu", menu.GetAttribute("role"));
        Assert.Contains("fdy-menu--end", menu.ClassList);
        Assert.Equal("fdy-btn fdy-btn--ghost", trigger.GetAttribute("class"));
        Assert.Equal("Sort", trigger.TextContent);
    }

    [Fact]
    public void Items_carry_their_role_checked_state_and_key()
    {
        var cut = RenderMenu(false, "start", _ => { }, _ => { });
        var items = cut.FindAll("ul.fdy-menu button");
        Assert.Equal(new[] { "menuitemradio", "menuitemradio", "menuitemcheckbox", "menuitem", "menuitem" }, items.Select(i => i.GetAttribute("role")));
        Assert.Equal(new string?[] { "true", "false", "false", null, null }, items.Select(i => i.GetAttribute("aria-checked")));
        Assert.Equal(new[] { "new", "old", "wh", "export", "purge" }, items.Select(i => i.GetAttribute("data-key")));
        Assert.All(items, i => Assert.Equal("-1", i.GetAttribute("tabindex")));
        Assert.Single(cut.FindAll("hr.fdy-menu__sep"));
        var purge = cut.Find("[data-key=\"purge\"]");
        Assert.True(purge.HasAttribute("disabled"));
        Assert.Contains("fdy-menu__item--danger", purge.ClassList);
    }

    [Fact]
    public void ItemTemplate_replaces_only_what_sits_inside_the_item()
    {
        var cut = Render<FdyMenu>(p => p
            .Add(x => x.Items, SortItems)
            .Add(x => x.ItemTemplate, (RenderFragment<FdyMenuItem>)(item => b => b.AddMarkupContent(0, $"<span class=\"custom\">{item.Label}!</span>"))));
        var first = cut.Find("[data-key=\"new\"]");
        Assert.Equal("menuitemradio", first.GetAttribute("role"));
        Assert.Equal("true", first.GetAttribute("aria-checked"));
        Assert.Equal("Newest!", first.QuerySelector(".custom")!.TextContent);
    }

    [Fact]
    public void Hidden_stays_static_when_Open_is_true_and_JS_is_asked_to_open()
    {
        var cut = RenderMenu(true, "start", _ => { }, _ => { });
        Assert.True(cut.Find("ul.fdy-menu").HasAttribute("hidden"), "visibility belongs to the enhancer");
        Assert.Contains(JSInterop.Invocations, i => i.Identifier == "FreedayMenu.open");
    }

    [Fact]
    public void Binds_the_markup_explicitly_before_subscribing_both_handlers()
    {
        RenderMenu(false, "start", _ => { }, _ => { });
        var ids = JSInterop.Invocations.Select(i => i.Identifier).ToList();
        Assert.True(ids.IndexOf("FreedayMenu.init") < ids.IndexOf("FreedayBlazor.menuOn"));
        var on = Assert.Single(JSInterop.Invocations["FreedayBlazor.menuOn"]);
        Assert.Equal("HandleRequest", on.Arguments[2]);
        Assert.Equal("HandleSelect", on.Arguments[3]);
    }

    [Fact]
    public void Throws_when_the_enhancer_did_not_bind_the_markup()
    {
        JSInterop.Setup<bool>("FreedayMenu.init", _ => true).SetResult(false);
        var ex = Record.Exception(() => RenderMenu(false, "start", _ => { }, _ => { }));
        Assert.NotNull(ex);
        Assert.Contains("has no trigger or list", ex!.ToString());
    }

    [Fact]
    public void Rejects_an_invalid_Align()
    {
        var ex = Record.Exception(() => RenderMenu(false, "middle", _ => { }, _ => { }));
        Assert.NotNull(ex);
        Assert.Contains("Align must be", ex!.ToString());
    }

    [Fact]
    public async Task A_radio_reports_its_key_then_asks_to_close()
    {
        var opened = new List<bool>();
        var chosen = new List<string>();
        var cut = RenderMenu(true, "start", opened.Add, chosen.Add);
        await cut.InvokeAsync(() => cut.Instance.HandleSelect("old"));
        Assert.Equal(new[] { "old" }, chosen);
        Assert.Equal(new[] { false }, opened);
    }

    [Fact]
    public async Task A_checkbox_reports_its_key_and_keeps_the_menu_open()
    {
        var opened = new List<bool>();
        var chosen = new List<string>();
        var cut = RenderMenu(true, "start", opened.Add, chosen.Add);
        await cut.InvokeAsync(() => cut.Instance.HandleSelect("wh"));
        Assert.Equal(new[] { "wh" }, chosen);
        Assert.Empty(opened);
    }

    [Fact]
    public async Task An_unknown_key_throws()
    {
        var cut = RenderMenu(true, "start", _ => { }, _ => { });
        var ex = await Record.ExceptionAsync(() => cut.InvokeAsync(() => cut.Instance.HandleSelect("nope")));
        Assert.IsType<InvalidOperationException>(ex);
        Assert.Contains("\"nope\"", ex!.Message);
    }

    [Fact]
    public async Task Dispose_closes_through_menuOff_and_never_by_the_removed_Root()
    {
        var cut = RenderMenu(true, "start", _ => { }, _ => { });
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.menuOff"], i => Equals(i.Arguments[0], 7));
        Assert.DoesNotContain(JSInterop.Invocations, i => i.Identifier == "FreedayMenu.close");
    }
}
```

```bash
cd "<repo>"
npm run test:blazor 2>&1 | tail -3
```

Expected: the build fails on `FdyMenu`, `FdyMenuItem` and `FdyMenuItemKind`.

- [ ] **Step 7: Blazor, implement**

Create `adapters/blazor/FdyMenuItem.cs`:

```cs
namespace Freeday.Blazor;

/// <summary>What an <see cref="FdyMenuItem"/> is: an action, a radio, a checkbox or a separator line.</summary>
public enum FdyMenuItemKind
{
    Action,
    Radio,
    Checkbox,
    Separator,
}

/// <summary>One row of an <see cref="FdyMenu"/> (#148). <see cref="Key"/> is what
/// <see cref="FdyMenu.OnSelect"/> reports; the app owns <see cref="Checked"/> and updates
/// <see cref="FdyMenu.Items"/> when it hears the key.</summary>
public sealed record FdyMenuItem(string Key, string Label)
{
    public FdyMenuItemKind Kind { get; init; } = FdyMenuItemKind.Action;
    /// <summary>Radios and checkboxes: whether it is checked.</summary>
    public bool Checked { get; init; }
    public bool Disabled { get; init; }
    public bool Danger { get; init; }

    /// <summary>A separator line between items.</summary>
    public static FdyMenuItem Separator() => new("", "") { Kind = FdyMenuItemKind.Separator };
}
```

Create `adapters/blazor/FdyMenu.razor`:

```razor
@namespace Freeday.Blazor
@inherits FreedayComponentBase<FdyMenu>

@* The kit's menu (freeday-menu.js, #148). The enhancer owns the keys, focus and outside click, and
   the menu's visibility: `hidden` and `aria-expanded` are rendered once and never bound. Every
   request is cancelled in JS (FreedayBlazor.menuOn) and raised as OpenChanged or OnSelect; the
   app's Open is applied through FreedayMenu.open/close after render, and its Items set aria-checked. *@
<div @ref="Root" class="fdy-menu-wrap" data-fdy-menu="">
    <button id="@_triggerId" class="@TriggerClass" type="button" aria-haspopup="menu" aria-expanded="false"
            aria-controls="@_menuId" aria-label="@Label">@TriggerContent</button>
    <ul id="@_menuId" class="@MenuClass" role="menu" aria-labelledby="@_triggerId" hidden>
        @for (int i = 0; i < Items.Count; i++)
        {
            FdyMenuItem item = Items[i];
            if (item.Kind == FdyMenuItemKind.Separator)
            {
                <li role="none" @key="@("sep-" + i)"><hr class="fdy-menu__sep"></li>
            }
            else
            {
                <li role="none" @key="@("item-" + item.Key)">
                    <button type="button" tabindex="-1" data-key="@item.Key" class="@ItemClass(item)" role="@RoleOf(item)"
                            aria-checked="@CheckedOf(item)" disabled="@item.Disabled">
                        @if (ItemTemplate is not null)
                        {
                            @ItemTemplate(item)
                        }
                        else
                        {
                            @item.Label
                        }
                    </button>
                </li>
            }
        }
    </ul>
</div>
```

Create `adapters/blazor/FdyMenu.razor.cs`:

```cs
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A menu button whose items are actions, radios or checkboxes (#148). Bind
/// <see cref="Open"/>; the kit asks through <see cref="OpenChanged"/>, reports a chosen item's key
/// through <see cref="OnSelect"/>, and the menu follows your answer.</summary>
public partial class FdyMenu
{
    /// <summary>Whether the menu is open. Bind it with <c>@bind-Open</c>.</summary>
    [Parameter] public bool Open { get; set; }
    /// <summary>The kit asks to open (<c>true</c>) or close (<c>false</c>). Leave <see cref="Open"/> as it is to refuse.</summary>
    [Parameter] public EventCallback<bool> OpenChanged { get; set; }
    /// <summary>The rows, in order. A radio's or checkbox's <c>Checked</c> is the app's.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<FdyMenuItem> Items { get; set; } = Array.Empty<FdyMenuItem>();
    /// <summary>An item was chosen, by its key. A radio or an action then asks to close through
    /// <see cref="OpenChanged"/>; a checkbox keeps the menu open.</summary>
    [Parameter] public EventCallback<string> OnSelect { get; set; }
    /// <summary>The trigger's content (text, an icon).</summary>
    [Parameter] public RenderFragment? TriggerContent { get; set; }
    /// <summary>The trigger's accessible name; needed when <see cref="TriggerContent"/> is only an icon.</summary>
    [Parameter] public string? Label { get; set; }
    /// <summary>The trigger's class. Default <c>fdy-btn fdy-btn--ghost</c>.</summary>
    [Parameter] public string TriggerClass { get; set; } = "fdy-btn fdy-btn--ghost";
    /// <summary><c>"start"</c> (default) or <c>"end"</c>: which trigger edge the menu lines up with.</summary>
    [Parameter] public string Align { get; set; } = "start";
    /// <summary>What sits inside an item button. Role, <c>aria-checked</c>, <c>tabindex</c> and the
    /// check column stay the component's.</summary>
    [Parameter] public RenderFragment<FdyMenuItem>? ItemTemplate { get; set; }

    private readonly string _menuId = "fdy-menu-" + Guid.NewGuid().ToString("N");
    private string _triggerId => _menuId + "-trigger";
    private string MenuClass => Align == "end" ? "fdy-menu fdy-menu--end" : "fdy-menu";
    private int _token;
    private bool _applied;
    private bool _disposed;

    private static string ItemClass(FdyMenuItem item) => item.Danger ? "fdy-menu__item fdy-menu__item--danger" : "fdy-menu__item";

    private static string RoleOf(FdyMenuItem item) => item.Kind switch
    {
        FdyMenuItemKind.Radio => "menuitemradio",
        FdyMenuItemKind.Checkbox => "menuitemcheckbox",
        _ => "menuitem",
    };

    private static string? CheckedOf(FdyMenuItem item) =>
        item.Kind is FdyMenuItemKind.Radio or FdyMenuItemKind.Checkbox ? (item.Checked ? "true" : "false") : null;

    protected override void OnParametersSet()
    {
        if (Align != "start" && Align != "end")
            throw new ArgumentException($"FdyMenu: Align must be \"start\" or \"end\", got \"{Align}\".", nameof(Align));
    }

    protected override async ValueTask OnHydratedAsync()
    {
        // Bind explicitly: FreedayBlazor.initAll skips a root inside a [data-fdy-ignore] subtree.
        bool bound = await JS.InvokeAsync<bool>("FreedayMenu.init", Root);
        if (!bound)
            throw new InvalidOperationException("FdyMenu: the menu root has no trigger or list, so FreedayMenu.init could not bind it.");
        if (_disposed) return;
        int token = await JS.InvokeAsync<int>("FreedayBlazor.menuOn", Root, Self, nameof(HandleRequest), nameof(HandleSelect));
        if (!_disposed) { _token = token; return; }
        try { await JS.InvokeVoidAsync("FreedayBlazor.menuOff", token); }
        catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!Hydrated || Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayMenu.open" : "FreedayMenu.close", Root);
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.menuOff", _token);
    }

    /// <summary>Called from JS with the requested state; raises <see cref="OpenChanged"/>.</summary>
    [JSInvokable] public Task HandleRequest(bool open) => OpenChanged.InvokeAsync(open);

    /// <summary>Called from JS with the chosen item's key; raises <see cref="OnSelect"/>, then asks to
    /// close unless the item is a checkbox (the bridge has already given it focus).</summary>
    [JSInvokable]
    public async Task HandleSelect(string key)
    {
        FdyMenuItem? item = Items.FirstOrDefault(i => i.Kind != FdyMenuItemKind.Separator && i.Key == key);
        if (item is null)
            throw new InvalidOperationException($"FdyMenu: no item has the key \"{key}\".");
        await OnSelect.InvokeAsync(key);
        if (item.Kind != FdyMenuItemKind.Checkbox) await OpenChanged.InvokeAsync(false);
    }
}
```

The `catch (JSDisconnectedException)` copies `FdyPopover.razor.cs` exactly: it covers only a subscription that raced a dispose after the circuit is gone, and the same pattern already ships there.

In `adapters/blazor/freeday-blazor.js`, BEFORE:

```js
  // Fire a .NET callback when a pointerdown lands outside `element`, or Escape is pressed,
```

AFTER:

```js
  // The menu twin of popoverOn (#148). Cancels fdy-menu-open/close and fdy-menu-select, forwards the
  // requested bool to requestMethod and the chosen item's data-key to selectMethod. The key is read
  // here because safeDetail drops DOM nodes. A checkbox keeps the menu open, so its item gets focus
  // back here, before .NET answers. Returns one token for menuOff().
  function menuOn(root, dotNetRef, requestMethod, selectMethod) {
    if (typeof requestMethod !== 'string' || requestMethod === '' || typeof selectMethod !== 'string' || selectMethod === '') {
      throw new TypeError('FreedayBlazor.menuOn: requestMethod and selectMethod must name [JSInvokable] methods');
    }
    var onOpen = function (e) { e.preventDefault(); dotNetRef.invokeMethodAsync(requestMethod, true); };
    var onClose = function (e) { e.preventDefault(); dotNetRef.invokeMethodAsync(requestMethod, false); };
    var onSelect = function (e) {
      e.preventDefault();
      var key = e.detail.item.getAttribute('data-key');
      if (key === null) throw new TypeError('FreedayBlazor.menuOn: the chosen item has no data-key');
      if (e.detail.role === 'menuitemcheckbox') e.detail.item.focus();
      dotNetRef.invokeMethodAsync(selectMethod, key);
    };
    root.addEventListener('fdy-menu-open', onOpen);
    root.addEventListener('fdy-menu-close', onClose);
    root.addEventListener('fdy-menu-select', onSelect);
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-menu-open', fn: onOpen, extra: [['fdy-menu-close', onClose], ['fdy-menu-select', onSelect]] };
    return token;
  }

  // Close a menu by its subscription token, then unsubscribe; the menu twin of popoverOff.
  function menuOff(token) {
    var s = subs[token];
    if (s) window.FreedayMenu.close(s.el);
    off(token);
  }

  // Fire a .NET callback when a pointerdown lands outside `element`, or Escape is pressed,
```

BEFORE (the exports line):

```js
popoverOn: popoverOn, popoverOff: popoverOff, chartUpdate: chartUpdate,
```

AFTER:

```js
popoverOn: popoverOn, popoverOff: popoverOff, menuOn: menuOn, menuOff: menuOff, chartUpdate: chartUpdate,
```

```bash
cd "<repo>"
npm run test:blazor 2>&1 | tail -3
```

Expected: `Passed!  - Failed: 0, Passed: 216`.

- [ ] **Step 8: Blazor Server, a radio by keyboard through the circuit**

In `test/blazor-server/Components/Pages/Harness.razor`, BEFORE:

```razor
            <span id="bp-state">@(_popOpen ? "open" : "closed")</span>
```

AFTER:

```razor
            <span id="bp-state">@(_popOpen ? "open" : "closed")</span>

            <div id="bm">
                <FdyMenu @bind-Open="_menuOpen" Items="SortItems" OnSelect="PickSort">
                    <TriggerContent>Sort</TriggerContent>
                </FdyMenu>
            </div>
            <span id="bm-sort">@_sort</span>
```

BEFORE:

```razor
    private bool _popShown = true;
```

AFTER:

```razor
    private bool _popShown = true;
    private bool _menuOpen;
    private string _sort = "new";

    private IReadOnlyList<FdyMenuItem> SortItems => new[]
    {
        new FdyMenuItem("new", "Newest") { Kind = FdyMenuItemKind.Radio, Checked = _sort == "new" },
        new FdyMenuItem("old", "Oldest") { Kind = FdyMenuItemKind.Radio, Checked = _sort == "old" },
    };

    private void PickSort(string key) => _sort = key;
```

Append to `browser/blazor-server.mjs`:

```js
test('FdyMenu: a radio chosen by keyboard reaches the app, and the menu closes on its answer (#148)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const TRIGGER = '#bm [aria-haspopup="menu"]';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.querySelector('#bm [data-fdy-menu]').dataset.fdyMenuReady === '1'`);
    await p.evalJS(`document.querySelector('${TRIGGER}').focus()`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#bm .fdy-menu').hidden`);
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 'new'`);
    await p.pressKey('ArrowDown');
    await p.pressEnter();
    await p.waitFor(`document.getElementById('bm-sort').textContent === 'old'`);
    await p.waitFor(`document.querySelector('#bm .fdy-menu').hidden`);
    assert.equal(await p.evalJS(`document.querySelector('#bm [data-key="old"]').getAttribute('aria-checked')`), 'true');
    assert.equal(await p.evalJS(`document.querySelector('#bm [data-key="new"]').getAttribute('aria-checked')`), 'false');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${TRIGGER}')`), true);
  });
});
```

```bash
cd "<repo>"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
```

Expected: `# pass 14`, `# fail 0`, `# skipped 0`.

- [ ] **Step 9: COMPONENTS, the typed wrapper**

In `COMPONENTS.md`, BEFORE (the end of the Menu section):

```markdown
to a constant inside the kit. For a control the kit does not ship, the same option is
`FreedayPopover.attach(panel, trigger, { align: 'end' })`.
```

AFTER:

````markdown
to a constant inside the kit. For a control the kit does not ship, the same option is
`FreedayPopover.attach(panel, trigger, { align: 'end' })`.

### Typed wrapper: `<FdyMenu>`
Vue (`v-model:open`, `@select`) · React (`open` + `onOpenChange`, `onSelect`) · Blazor (`@bind-Open`, `OnSelect`).
Each renders the markup above from `items`, with generated ids, a static `hidden` and `aria-checked` from the
items, and calls `FreedayMenu.init`, `open` and `close`. Vue and React render over the enhancer, so they need
`import '@cahyo-dimas/freeday'` once at app entry.

```vue
<FdyMenu v-model:open="sortOpen" :items="sortItems" @select="pickSort">
  <template #trigger>Sort</template>
</FdyMenu>
```

```tsx
<FdyMenu open={sortOpen} onOpenChange={setSortOpen} items={sortItems} onSelect={pickSort} trigger="Sort" />
```

```razor
<FdyMenu @bind-Open="_sortOpen" Items="SortItems" OnSelect="PickSort">
    <TriggerContent>Sort</TriggerContent>
</FdyMenu>
```

The app owns `checked`. A select reports the item's key and nothing else changes until the app updates
`items`; then a radio or an action asks to close, and a checkbox keeps the menu open with focus on it. Leaving
`open` unchanged refuses a request. Vue and React throw a `TypeError` naming the missing import when
`window.FreedayMenu` is not loaded. Blazor throws an `InvalidOperationException` when `FreedayMenu.init` returns
`false` or a reported key matches no item, and an `ArgumentException` for an `Align` other than `"start"` or
`"end"`.

### Props — `<FdyMenu>`

Vue (`v-model:open`, `@select`) · React (`open` + `onOpenChange`, `onSelect`). The wrapper cancels every request and applies the app's answer.

| Prop | Type | What it does |
|---|---|---|
| `open` | `boolean` | Controlled: whether the menu is shown. |
| `items` | `FdyMenuItem[]` | The rows: `{ key, label, kind?, checked?, disabled?, danger? }` or `{ separator: true }`. `kind` is `'action'` (default), `'radio'` or `'checkbox'`. |
| `onOpenChange` | `(open: boolean) => void` | React. Vue emits `update:open`. |
| `onSelect?` | `(key: string) => void` | React. An item was chosen. Vue emits `select`. |
| `trigger` | `ReactNode` | React. Vue: the `trigger` slot. |
| `label?` | `string` | Accessible name for the trigger button; needed when it shows only an icon. |
| `triggerClass?` | `string` | Classes for the trigger button. Default `fdy-btn fdy-btn--ghost`. |
| `align?` | `'start' \| 'end'` | Which edge of the trigger the menu lines up with. Default `'start'`. |
| `renderItem?` | `(item: FdyMenuEntry) => ReactNode` | React. What sits inside an item button. Vue: the `item` slot (`{ item }`). Role, `aria-checked`, `tabindex` and the check column stay the wrapper's. |
| `id?` | `string` | React. Lands on the root element. |

### Parameters — `<FdyMenu>` (Blazor)

| Parameter | Type | What it does |
|---|---|---|
| `Open` | `bool` | Whether the menu is open. Bind with `@bind-Open`. |
| `OpenChanged` | `EventCallback<bool>` | The kit asks to open (`true`) or close (`false`). Leave `Open` as it is to refuse. |
| `Items` | `IReadOnlyList<FdyMenuItem>` (`[EditorRequired]`) | `new FdyMenuItem(key, label) { Kind, Checked, Disabled, Danger }`, and `FdyMenuItem.Separator()`. `Kind` is `FdyMenuItemKind.Action` (default), `Radio` or `Checkbox`. |
| `OnSelect` | `EventCallback<string>` | An item was chosen, by its key. |
| `TriggerContent` | `RenderFragment?` | The trigger's content. |
| `Label` | `string?` | Accessible name for the trigger. |
| `TriggerClass` | `string` | Classes for the trigger button. Default `fdy-btn fdy-btn--ghost`. |
| `Align` | `string` | `"start"` (default) or `"end"`. |
| `ItemTemplate` | `RenderFragment<FdyMenuItem>?` | What sits inside an item button. |
````

- [ ] **Step 10: Every wrapper list names `FdyMenu`**

```bash
cd "<repo>"
python3 - <<'PY'
edits = [
    ('README.md', '`FdyPopover` ·', '`FdyPopover` · `FdyMenu` ·', 1),
    ('README.id.md', '`FdyPopover` ·', '`FdyPopover` · `FdyMenu` ·', 1),
    ('COMPONENTS.md', '`FdyPopover` · `FdyAppShell`', '`FdyPopover` · `FdyMenu` · `FdyAppShell`', 1),
    ('docs/getting-started.md', '`FdyPopover`, `FdyAppShell`', '`FdyPopover`, `FdyMenu`, `FdyAppShell`', 1),
    ('docs/getting-started.md', '`FdyCalendar` and `FdyPopover`, which', '`FdyCalendar`, `FdyPopover` and `FdyMenu`, which', 1),
    ('docs/getting-started.md', '**`FdyPopover`** ·', '**`FdyPopover`** · **`FdyMenu`** ·', 1),
    ('docs/agent-onboarding.md', 'FdyPopover · FdyAppShell', 'FdyPopover · FdyMenu · FdyAppShell', 1),
    ('docs/agent-onboarding.md', 'tree, tabs, menu, rating', 'tree, tabs, split button, rating', 1),
    ('docs/integrations.md', '`FdyPopover` /', '`FdyPopover` / `FdyMenu` /', 2),
]
for path, old, new, n in edits:
    src = open(path, encoding='utf-8').read()
    assert src.count(old) == n, f'{path}: expected {n} of {old!r}, found {src.count(old)}'
    open(path, 'w', encoding='utf-8').write(src.replace(old, new))
print('lists-updated')
PY
node --test test/docs.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `lists-updated`; `# fail 0`. Each edit asserts its exact count. If a count differs, stop and read the line instead of loosening the count.

Run `/humanizer:humanizer` over the new COMPONENTS prose (the subsection text and the table cells) before the commit.

- [ ] **Step 11: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/vue/components/FdyMenu.vue` | `  if (detail.role === 'menuitemcheckbox') detail.item.focus();` | (delete) | `Vue: a checkbox reports its key and stays open` (focus) |
| `adapters/vue/components/FdyMenu.vue` | `  else emit('update:open', false);` | (delete) | `Vue: a radio reports its key` |
| `adapters/vue/components/FdyMenu.vue` | `  if (!kit().init(el)) {` | `  if (!el.closest('[data-fdy-ignore]') && !kit().init(el)) {` | `Vue: a menu inside data-fdy-ignore binds` |
| `adapters/react/components/FdyMenu.tsx` | `      if (detail.role === 'menuitemcheckbox') detail.item.focus();` | (delete) | `React: a checkbox reports its key and stays open` (focus) |
| `adapters/react/components/FdyMenu.tsx` | `      else latest.current.onOpenChange(false);` | (delete) | `React: a radio reports its key` |
| `adapters/blazor/FdyMenu.razor.cs` | `        if (item.Kind != FdyMenuItemKind.Checkbox) await OpenChanged.InvokeAsync(false);` | `        await OpenChanged.InvokeAsync(false);` | `A_checkbox_reports_its_key_and_keeps_the_menu_open` |
| `adapters/blazor/FdyMenu.razor.cs` | `        if (item is null)` | `        if (false)` | `An_unknown_key_throws` |
| `adapters/blazor/freeday-blazor.js` | `      dotNetRef.invokeMethodAsync(selectMethod, key);` | (delete) | blazor-server `FdyMenu: a radio chosen by keyboard` (`bm-sort` never reads `old`) |

Browser rows run `node --test --test-name-pattern='<pattern>' browser/menu-wrappers.mjs` (with `CHROME_BIN` as everywhere); bUnit rows run `npm run test:blazor -- --filter "FullyQualifiedName~FdyMenuTests"` and `touch` the file after restoring it. The bridge row rebuilds nothing (the Server harness serves `adapters/blazor/freeday-blazor.js` through the RCL) and runs `npm run test:blazor-server`.

- [ ] **Step 12: Gates**

Expected: `js-checked` only; `# pass 285`, `# fail 0`; Blazor `Passed: 216`; blazor-server `# pass 14`; `typecheck-clean`; full browser `# tests 767`, `# pass 767`, `# fail 0`, `# skipped 0`.

- [ ] **Step 13: Commit**

```bash
cd "<repo>"
git add adapters/vue/components/FdyMenu.vue adapters/react/components/FdyMenu.tsx adapters/blazor/FdyMenu.razor adapters/blazor/FdyMenu.razor.cs adapters/blazor/FdyMenuItem.cs adapters/blazor/freeday-blazor.js adapters/vue/index.js adapters/vue/index.d.ts adapters/react/index.js adapters/react/index.d.ts test/blazor/FdyMenuTests.cs test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs browser/menu-wrappers.mjs browser/entries/vue-menu.js browser/entries/react-menu.tsx browser/fixtures/vue-menu.html browser/fixtures/react-menu.html browser/harness.mjs package.json test/docs.test.mjs COMPONENTS.md README.md README.id.md docs/getting-started.md docs/agent-onboarding.md docs/integrations.md
dashcheck
git commit -F - <<'MSG'
feat(menu): FdyMenu on Vue, React and Blazor (#148)

A typed menu button over freeday-menu.js. It renders the items (actions, radios, checkboxes,
separators) from props, binds the root itself so it works inside a drawer, cancels every request,
and applies the app's answer through FreedayMenu.open and close. A select reports the item's key;
the app owns checked, a radio or an action then asks to close, and a checkbox keeps the menu open
with focus on it. Vue offers an item slot, React renderItem, Blazor ItemTemplate.

Blazor binds through FreedayBlazor.menuOn and menuOff. Every wrapper list in the docs names FdyMenu.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 8: Scrim knobs for modal and drawer (owner request 2026-12-08, spec §10)

Its own task, after the menu and before the docs task: it touches two stylesheets and their docs, and nothing in Tasks 1-7 depends on it. Its `CHANGELOG.md` line is written in Task 9, where the `[Unreleased]` block is created.

**Files:**
- Modify: `src/components/modal.css:8`, `src/components/drawer.css:11`
- Modify: `test/css.test.mjs` (1 new test)
- Create: `browser/scrim.mjs`, `browser/fixtures/vanilla-scrim.html`
- Modify: `package.json` (`scripts.test:browser`), `COMPONENTS.md` (Modal and Drawer sections), `USAGE.md` (one paragraph)
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: the component tokens `--fdy-modal-scrim` (a colour, fallback `rgba(10,12,25,.5)`) and `--fdy-modal-scrim-blur` (a length, fallback `2px`), read by `.fdy-modal::backdrop` and `.fdy-drawer::backdrop` and defined nowhere in the kit.

**Existing assertions that change:** none. `test/baseline.test.mjs` requires a `-webkit-backdrop-filter` twin for every `backdrop-filter`; both new declarations carry it. `tokens/tokens.json` and `test/token-snapshot.test.mjs` are not touched; the `$comment` on `color.scrim` ("The literal matches the modal/drawer ::backdrop, which states it literally…") stays true, since both rules still state the literal as the fallback.

- [ ] **Step 1: The fixture**

Create `browser/fixtures/vanilla-scrim.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>Freeday: modal and drawer scrim knobs (spec §10)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { margin: 0; padding: 24px; }</style>
</head>
<body>
  <button class="fdy-btn" id="open-modal" type="button">Open modal</button>
  <button class="fdy-btn" id="open-drawer" type="button">Open drawer</button>
  <dialog class="fdy-modal" id="modal" aria-labelledby="modal-t">
    <div class="fdy-modal__header"><h2 class="fdy-modal__title" id="modal-t">Modal</h2></div>
  </dialog>
  <dialog class="fdy-drawer" id="drawer" aria-labelledby="drawer-t">
    <div class="fdy-drawer__header"><h2 class="fdy-drawer__title" id="drawer-t">Drawer</h2></div>
  </dialog>
  <script>
    document.getElementById('open-modal').addEventListener('click', function () { document.getElementById('modal').showModal(); });
    document.getElementById('open-drawer').addEventListener('click', function () { document.getElementById('drawer').showModal(); });
    /* The open dialog's ::backdrop as the engine resolved it. */
    window.scrim = function (id) {
      var s = getComputedStyle(document.getElementById(id), '::backdrop');
      return { background: s.backgroundColor, filter: s.backdropFilter };
    };
  </script>
</body>
</html>
```

- [ ] **Step 2: The failing tests**

Create `browser/scrim.mjs`:

```js
/* Browser regression spec: the modal and drawer scrim knobs (spec §10, owner request 2026-12-08).
 * Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * `--fdy-modal-scrim` and `--fdy-modal-scrim-blur` reach ::backdrop only if the engine lets the
 * pseudo-element inherit from its dialog, so the values are read from the open dialog's ::backdrop
 * in a real engine. The dialogs open by a trusted click. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILE = 'file://' + join(HERE, 'fixtures', 'vanilla-scrim.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const TODAY = { background: 'rgba(10, 12, 25, 0.5)', filter: 'blur(2px)' };
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const setKnobs = (p, target, colour, blur) => p.evalJS(`(() => { const el = ${target};
  el.style.setProperty('--fdy-modal-scrim', '${colour}'); el.style.setProperty('--fdy-modal-scrim-blur', '${blur}'); })()`);
const openAndRead = async (p, id) => {
  await p.clickCenter(`#open-${id}`);
  await p.waitFor(`document.getElementById('${id}').open`);
  return json(p, `window.scrim('${id}')`);
};

for (const id of ['modal', 'drawer']) {
  test(`${id}: with no knob set, the scrim is today's`, { skip }, async () => {
    await withPage(FILE, async (p) => {
      assert.deepEqual(await openAndRead(p, id), TODAY);
    });
  });

  test(`${id}: knobs set on :root reach the scrim`, { skip }, async () => {
    await withPage(FILE, async (p) => {
      await setKnobs(p, 'document.documentElement', 'rgba(0,0,0,.2)', '8px');
      assert.deepEqual(await openAndRead(p, id), { background: 'rgba(0, 0, 0, 0.2)', filter: 'blur(8px)' });
    });
  });

  test(`${id}: knobs set on the dialog win over :root`, { skip }, async () => {
    await withPage(FILE, async (p) => {
      await setKnobs(p, 'document.documentElement', 'rgba(0,0,0,.2)', '8px');
      await setKnobs(p, `document.getElementById('${id}')`, 'rgba(0,0,0,.3)', '4px');
      assert.deepEqual(await openAndRead(p, id), { background: 'rgba(0, 0, 0, 0.3)', filter: 'blur(4px)' });
    });
  });
}
```

Append to `test/css.test.mjs`:

```js
/* The scrim knobs (spec §10) come after today's literals in the same rule, so an engine that drops
 * the var() line keeps the scrim it always had. One pair serves both rules: the drawer is a modal
 * <dialog> too, and the two overlays must agree. */
test('modal and drawer scrims state the literal first, then the shared knobs', () => {
  const LITERAL = 'background:rgba(10,12,25,.5);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);';
  const KNOBS = 'background:var(--fdy-modal-scrim,rgba(10,12,25,.5));-webkit-backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));';
  for (const [file, selector] of [['src/components/modal.css', '.fdy-modal::backdrop{'], ['src/components/drawer.css', '.fdy-drawer::backdrop{']]) {
    const rule = readFileSync(join(root, file), 'utf8').split('\n').find((line) => line.startsWith(selector));
    assert.ok(rule !== undefined, `${file}: ${selector} not found`);
    const literal = rule.indexOf(LITERAL);
    const knobs = rule.indexOf(KNOBS);
    assert.ok(literal !== -1, `${file}: the literal scrim is gone`);
    assert.ok(knobs > literal, `${file}: the knobs must follow the literal in the same rule`);
  }
});
```

In `package.json` `scripts.test:browser`, append ` browser/scrim.mjs` after `browser/menu-wrappers.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/scrim.mjs 2>&1 | grep -E "^# (pass|fail)"
node --test test/css.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: browser `# pass 2`, `# fail 4` (the two default tests already hold; that is their job, to keep holding); css `# fail 1`.

- [ ] **Step 3: The stylesheets**

In `src/components/modal.css`, BEFORE (line 8, start of the rule):

```css
.fdy-modal::backdrop{background:rgba(10,12,25,.5);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);opacity:0;
```

AFTER:

```css
/* The scrim reads two component tokens, --fdy-modal-scrim and --fdy-modal-scrim-blur, set by an app on :root or on one dialog. The literal comes first so an engine that drops the var() line keeps this look; it is also the var() fallback, for an engine whose ::backdrop does not inherit custom properties. The drawer reads the same pair. */
.fdy-modal::backdrop{background:rgba(10,12,25,.5);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);background:var(--fdy-modal-scrim,rgba(10,12,25,.5));-webkit-backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));opacity:0;
```

In `src/components/drawer.css`, BEFORE (line 11, start of the rule):

```css
.fdy-drawer::backdrop{background:rgba(10,12,25,.5);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);opacity:0;
```

AFTER:

```css
/* The modal's scrim knobs (modal.css): the drawer is a modal <dialog> too, so one pair keeps the two overlays in agreement. */
.fdy-drawer::backdrop{background:rgba(10,12,25,.5);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);background:var(--fdy-modal-scrim,rgba(10,12,25,.5));-webkit-backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));opacity:0;
```

Only the start of each line changes; the rest of each rule (`transition-property` onwards) stays byte for byte.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/scrim.mjs browser/overlay-stack.mjs 2>&1 | grep -E "^# (pass|fail|skipped)"
node --test 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# fail 0`, `# skipped 0`; `# pass 286`, `# fail 0`.

- [ ] **Step 4: Docs**

In `COMPONENTS.md`, BEFORE (Modal section):

```markdown
`--wide`; `--cfl` for the choose-from-list dialog.
```

AFTER:

````markdown
`--wide`; `--cfl` for the choose-from-list dialog.

**Scrim.** The backdrop is `rgba(10,12,25,.5)` with a 2px blur. Two component tokens change it, set on
`:root` for every modal and drawer or on one `<dialog>` for that one: `--fdy-modal-scrim` (a colour) and
`--fdy-modal-scrim-blur` (a length). The drawer reads the same pair, so the two overlays agree. With neither
set, the scrim is the one above, and an engine whose `::backdrop` does not inherit custom properties keeps it.

```css
:root { --fdy-modal-scrim: rgba(0,0,0,.2); --fdy-modal-scrim-blur: 8px; }
```
````

In `COMPONENTS.md`, BEFORE (Drawer section):

```markdown
opacity: wait on its position, not on `opacity`, if you need to know when it has arrived.
```

AFTER:

```markdown
opacity: wait on its position, not on `opacity`, if you need to know when it has arrived.

Its scrim reads the modal's knobs, `--fdy-modal-scrim` and `--fdy-modal-scrim-blur` (see Modal → *Scrim*).
```

In `USAGE.md`, BEFORE:

```markdown
**Which overlay.** Choices the user changes several times in a row go in a popover (`.fdy-popover`); one action and done is a menu (`.fdy-menu`); navigation or a long form is a drawer; a decision that must block the page is a modal.
```

AFTER:

```markdown
**Which overlay.** Choices the user changes several times in a row go in a popover (`.fdy-popover`); one action and done is a menu (`.fdy-menu`); navigation or a long form is a drawer; a decision that must block the page is a modal.

**Lightening the scrim.** Lighten it (`--fdy-modal-scrim`, `--fdy-modal-scrim-blur`, COMPONENTS → Modal) when the page behind the dialog is part of the task, such as a drawer of filters over the list it filters. Keep the default for a blocking decision, where the dimmed page tells the reader nothing else can be done yet. The dialog's text sits on the dialog's own raised surface, so the scrim does not change its contrast; under `data-style="glass"` that surface is translucent, so check the dialog over the busiest screen it opens on.
```

Run `/humanizer:humanizer` over the three new paragraphs, then `node --test test/docs.test.mjs 2>&1 | grep -E "^# (pass|fail)"`; expected `# fail 0`.

- [ ] **Step 5: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/components/modal.css` | `background:var(--fdy-modal-scrim,rgba(10,12,25,.5));` | (delete) | `modal: knobs set on :root reach the scrim`, and css `modal and drawer scrims state the literal first` |
| `src/components/modal.css` | `;backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));` | `;backdrop-filter:blur(2px);` | `modal: knobs set on :root reach the scrim` (filter) |
| `src/components/drawer.css` | `background:var(--fdy-modal-scrim,rgba(10,12,25,.5));` | `background:var(--fdy-drawer-scrim,rgba(10,12,25,.5));` | `drawer: knobs set on :root reach the scrim` (the two overlays stop agreeing) |
| `src/components/drawer.css` | `;backdrop-filter:blur(var(--fdy-modal-scrim-blur,2px));` | `;backdrop-filter:blur(2px);` | `drawer: knobs set on the dialog win over :root` |
| `src/components/modal.css` | `.fdy-modal::backdrop{background:rgba(10,12,25,.5);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);` | `.fdy-modal::backdrop{` | css `modal and drawer scrims state the literal first` (the browser spec stays green, which is why the node test exists) |
| `src/components/drawer.css` | `background:var(--fdy-modal-scrim,rgba(10,12,25,.5));` | `background:var(--fdy-modal-scrim,rgba(10,12,25,.4));` | `drawer: with no knob set, the scrim is today's` |

Browser rows: rebuild, then `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test --test-name-pattern='<pattern>' browser/scrim.mjs`; css rows: `node --test --test-name-pattern='scrims state the literal' test/css.test.mjs`.

- [ ] **Step 6: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 216`; blazor-server `# pass 14`; `typecheck-clean`; full browser `# tests 773`, `# pass 773`, `# fail 0`, `# skipped 0`.

- [ ] **Step 7: Commit**

```bash
cd "<repo>"
git add src/components/modal.css src/components/drawer.css dist/freeday.css dist/freeday.bundle.css test/css.test.mjs browser/scrim.mjs browser/fixtures/vanilla-scrim.html package.json COMPONENTS.md USAGE.md
dashcheck
git commit -F - <<'MSG'
feat(overlay): scrim knobs for modal and drawer

.fdy-modal::backdrop and .fdy-drawer::backdrop read --fdy-modal-scrim and --fdy-modal-scrim-blur,
with today's rgba(10,12,25,.5) and 2px blur as the fallback and as a literal line before them. An
app sets the pair on :root or on one dialog. The drawer reads the modal's pair, so the two
overlays agree. With neither set the scrim looks exactly as before.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 9: Docs, demos and release notes (spec §9)

**Files:**
- Modify: `COMPONENTS.md` (app shell parts, modifiers and a regions subsection; the enhancers table; menu roles, events, API and a grouped example; the page header bullet)
- Modify: `USAGE.md` (§7 item 1, the "Which overlay" line)
- Modify: `docs/index.html` (the docs page's own shell becomes resizable; two menu demos; a page header in the business screen; translations)
- Modify: `docs/agent-onboarding.md` ("Reach for" rows)
- Modify: `CHANGELOG.md` (`## [Unreleased]`), `NEXT-UP.md` (§1 row 1 removed)

**Interfaces:**
- Consumes: every name Tasks 1-8 produced, exactly as spelled there.
- Produces: prose only. No code, test or count changes.

**Existing assertions that change:** none. `test/docs.test.mjs` reads these files (wrapper lists, count words, Props tables, the onboarding block); Step 8 runs it.

- [ ] **Step 1: COMPONENTS, the app shell**

BEFORE:

```markdown
  `__content` `__topbar` `__navtoggle` `__title` `__main` `__backdrop`
```

AFTER:

```markdown
  `__content` `__topbar` `__navtoggle` `__title` `__banner` `__main` (`--flush`) `__backdrop` `__resizer`
```

BEFORE:

```markdown
  toggle to the far side of the topbar) · `--has-bottomnav` (reserve room for `.fdy-bottomnav`)
```

AFTER:

```markdown
  toggle to the far side of the topbar) · `--has-bottomnav` (reserve room for `.fdy-bottomnav`) ·
  `--no-topbar` (the shell has no `__topbar`) · `--resizing` (set by the enhancer during a resize drag)
```

BEFORE (the end of the section, just above the next one):

````markdown
  <div class="fdy-app__backdrop"></div>
</div>
```

## Standalone frame — `.fdy-standalone`
````

AFTER (the code block, then the new subsection, then the next heading unchanged):

````markdown
  <div class="fdy-app__backdrop"></div>
</div>
```

### Regions: title, topbar, banner, flush main, resizable sidebar (`#146`)

- **Title.** `__title` renders only when there is one (`title`, the `title` slot, `TitleContent`), so the topbar
  can hold a breadcrumb instead. Nothing then pushes the topbar's content to the end: put a
  `.fdy-toolbar__spacer` where the gap belongs.
- **No topbar.** `showTopbar={false}` (Blazor `ShowTopbar="false"`) renders no `__topbar` and sets
  `--no-topbar`; on the raw path, leave the `__topbar` out and add the class yourself. Any button with
  `data-fdy-app-toggle` inside the shell is then a nav toggle, on every path: it collapses or opens the nav,
  carries `aria-expanded` and `aria-controls`, and gets focus back when the overlay closes. A toggle rendered
  later, such as a routed chat header, gets its state on arrival. A toggle belongs to its nearest `.fdy-app`,
  so a shell nested in another leaves the outer one alone. When the toggle that opened the overlay is gone,
  focus goes to the first visible toggle, then to `#main`.
- **Banner.** `.fdy-app__banner` (the `banner` slot, Blazor `BannerContent`) sits between the topbar and
  `__main` and sticks under the topbar while the page scrolls: at the top with `--no-topbar`, and it scrolls
  away in a `--static` shell. It sticks at `--fdy-app-topbar-h` (default `var(--space-16)`); set that if
  your topbar is taller.
- **Flush main.** `.fdy-app__main--flush` (`mainFlush`, Blazor `MainFlush`) drops the page padding and
  bounds the content to the viewport, so the page does not scroll and a scroller inside it does: a chat
  thread, a map, a board.
- **Resizable sidebar.** `data-fdy-app-resizable` on the root (`resizable`, Blazor `Resizable`) adds
  `.fdy-app__resizer`, a `role="separator"` handle on the sidebar's edge. A drag, ArrowLeft and ArrowRight
  (16px), Home and End (the bounds) and a double-click (back to the stylesheet's default) resize the
  sidebar. The bounds are `data-fdy-app-sidebar-min` and `data-fdy-app-sidebar-max` in px, default 192 and
  480 (`sidebarMin`, `sidebarMax`). The handle is hidden while the nav is collapsed or floating. The width is
  written as `--fdy-app-sidebar-w` on the root and reported when it settles (a key, the end of a drag, a
  reset) as a bubbling `fdy-app-resize` event, `detail {width}`, `null` after a reset. The kit stores
  nothing: keep the width and hand it back with `FreedayAppShell.setWidth(root, px)` (`null` resets), or
  bind `sidebarWidth`. The handle is named `Resize navigation`; `data-fdy-text-resize` on the root changes
  it (`resizeLabel`, Blazor `ResizeLabel`). A handle you write inside the root yourself is used as written.

## Standalone frame — `.fdy-standalone`
````

In the enhancers table, BEFORE:

```markdown
| `data-fdy-menu` | `freeday-menu.js` | `FreedayMenu` | — |
```

AFTER:

```markdown
| `data-fdy-menu` | `freeday-menu.js` | `FreedayMenu` | `fdy-menu-open`, `fdy-menu-close`, `fdy-menu-select` |
| `data-fdy-app` | `freeday-app-shell.js` | `FreedayAppShell` | `fdy-app-nav`, `fdy-app-resize` |
```

If `node --test test/docs.test.mjs` then reports a table guard that already lists `data-fdy-app` elsewhere, drop the second row and keep the first.

- [ ] **Step 2: COMPONENTS, the menu and the page header**

BEFORE:

```markdown
- A11y: trigger gets `aria-haspopup="menu"` + `aria-expanded="false"`; `<ul role="menu" hidden>`;
  each `<li role="none">` wraps a `<button role="menuitem">`.
```

AFTER:

```markdown
- A11y: trigger gets `aria-haspopup="menu"` + `aria-expanded="false"`; `<ul role="menu" hidden>`;
  each `<li role="none">` wraps a `<button>` with `role="menuitem"`, `role="menuitemradio"` or
  `role="menuitemcheckbox"` (`#148`), the last two with `aria-checked`.
- Radios: a `<ul role="group" aria-label="…">` inside the menu holds one set, and outside any group the
  menu's radios are one set. Choosing a radio checks it, unchecks the rest of its set and closes the menu.
  A checkbox flips and keeps the menu open with focus on it. A menu that holds either gives every item a
  1rem check column, so the labels line up; the check is drawn in the item's own colour.
- Events, on the root, bubbling and cancelable, before anything changes: `fdy-menu-open` and
  `fdy-menu-close` (`detail.reason`: `trigger`, `key`, `escape`, `tab`, `outside`, `select`) and
  `fdy-menu-select` (`detail {item, role}`). Cancel one to refuse it. `FreedayMenu.open(root)` and
  `FreedayMenu.close(root)` apply a state and dispatch nothing; `FreedayMenu.init(root)` binds one root,
  also inside `data-fdy-ignore`, stamps `data-fdy-menu-ready` only outside one, and returns whether it found
  a trigger and a list. Items rendered after init work without another init.
```

BEFORE:

```markdown

### Typed wrapper: `<FdyMenu>`
```

AFTER:

````markdown

A view menu with two radio sets and a checkbox:

```html
<div class="fdy-menu-wrap" data-fdy-menu>
  <button class="fdy-btn fdy-btn--ghost" id="view-t" aria-haspopup="menu" aria-expanded="false">View</button>
  <ul class="fdy-menu" role="menu" aria-labelledby="view-t" hidden>
    <li role="none"><ul role="group" aria-label="Density">
      <li role="none"><button class="fdy-menu__item" role="menuitemradio" aria-checked="true">Comfortable</button></li>
      <li role="none"><button class="fdy-menu__item" role="menuitemradio" aria-checked="false">Compact</button></li>
    </ul></li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none"><button class="fdy-menu__item" role="menuitemcheckbox" aria-checked="false">Show warehouse</button></li>
  </ul>
</div>
```

### Typed wrapper: `<FdyMenu>`
````

BEFORE:

```markdown
- `.fdy-page__header` holds `.fdy-page__heading` (eyebrow + page title + `.fdy-page__desc`) on the
  left, `.fdy-page__actions` (**one** primary button) on the right
```

AFTER:

```markdown
- `.fdy-page__header` holds `.fdy-page__heading` (eyebrow + page title + `.fdy-page__desc`) on the
  left, `.fdy-page__actions` (**one** primary button) on the right. The actions stay beside the heading
  while the heading keeps at least `--fdy-page-heading-min` (default `16rem`), and drop to a line of their
  own below that. They sit on the bottom edge, so a labelled `.fdy-field` among them lines its control up
  with the button beside it (`#147`).
```

- [ ] **Step 3: USAGE**

BEFORE (the end of §7 item 1):

```markdown
   with the keyboard is the usual result. Skeleton: `COMPONENTS.md` §App shell; a working screen:
   `docs/reference-screen.html`.
```

AFTER:

```markdown
   with the keyboard is the usual result. Skeleton: `COMPONENTS.md` §App shell; a working screen:
   `docs/reference-screen.html`.
   **Title or breadcrumb.** The topbar's `<h1>` names the current page. A screen deep in a hierarchy (a
   line inside a document inside a module) can put a `.fdy-breadcrumb` in the topbar instead and leave the
   title empty; the page's own `.fdy-title-page` is then the `<h1>`. One level deep, the title is enough.
   **Resizable sidebar.** Turn on `resizable` when the nav holds long labels or a long list the reader
   scans (customers, projects, chat threads) and the default width cuts them off. Store the width the
   shell reports and hand it back on the next visit; the kit keeps nothing.
```

BEFORE:

```markdown
**Which overlay.** Choices the user changes several times in a row go in a popover (`.fdy-popover`); one action and done is a menu (`.fdy-menu`); navigation or a long form is a drawer; a decision that must block the page is a modal.
```

AFTER:

```markdown
**Which overlay.** Choices the user changes several times in a row go in a popover (`.fdy-popover`); one action and done, a sort order or a few on/off options is a menu (`.fdy-menu`, with radio and checkbox items); navigation or a long form is a drawer; a decision that must block the page is a modal.
```

- [ ] **Step 4: docs/index.html**

BEFORE (line 203, the docs page's own shell):

```html
<div class="fdy-app" data-fdy-app>
```

AFTER:

```html
<div class="fdy-app" data-fdy-app data-fdy-app-resizable data-fdy-text-resize="Ubah lebar navigasi">
```

BEFORE (sec-menu's description):

```html
Split button = aksi utama + toggle menu. Butuh <code>freeday-menu.js</code>.</p>
```

AFTER:

```html
Split button = aksi utama + toggle menu. Item juga bisa <code>menuitemradio</code> (satu pilihan, menu menutup) atau <code>menuitemcheckbox</code> (menu tetap terbuka), dan kolom centangnya muncul sendiri. Butuh <code>freeday-menu.js</code>.</p>
```

BEFORE (sec-menu, before the split button):

```html
        <div class="fdy-btn-split" data-fdy-menu>
```

AFTER:

```html
        <div class="fdy-menu-wrap" data-fdy-menu>
          <button class="fdy-btn fdy-btn--ghost" id="demo-sort-t" type="button" aria-haspopup="menu" aria-expanded="false">Urutkan</button>
          <ul class="fdy-menu" role="menu" aria-labelledby="demo-sort-t" hidden>
            <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="true">Terbaru</button></li>
            <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="false">Terlama</button></li>
            <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="false">Nilai terbesar</button></li>
          </ul>
        </div>
        <div class="fdy-menu-wrap" data-fdy-menu>
          <button class="fdy-btn fdy-btn--ghost" id="demo-cols-t" type="button" aria-haspopup="menu" aria-expanded="false">Kolom</button>
          <ul class="fdy-menu" role="menu" aria-labelledby="demo-cols-t" hidden>
            <li role="none"><button class="fdy-menu__item" type="button" role="menuitemcheckbox" aria-checked="true">Pelanggan</button></li>
            <li role="none"><button class="fdy-menu__item" type="button" role="menuitemcheckbox" aria-checked="true">Jatuh tempo</button></li>
            <li role="none"><button class="fdy-menu__item" type="button" role="menuitemcheckbox" aria-checked="false">Gudang</button></li>
          </ul>
        </div>
        <div class="fdy-btn-split" data-fdy-menu>
```

BEFORE (sec-screen's description):

```html
      <p class="doc-desc">Semua komponen dirakit jadi layar faktur nyata.</p>
```

AFTER:

```html
      <p class="doc-desc">Semua komponen dirakit jadi layar faktur nyata.</p>
      <p class="doc-desc">Header halaman di bawah breadcrumb menaruh field berlabel dan tombol di satu garis bawah, dan aksinya turun ke baris sendiri begitu judul akan lebih sempit dari <code>--fdy-page-heading-min</code>.</p>
```

BEFORE (sec-screen, the end of the breadcrumb):

```html
                <li class="fdy-breadcrumb__item" aria-current="page">Faktur</li>
              </ol>
            </nav>
            <div class="fdy-table-wrap">
```

AFTER:

```html
                <li class="fdy-breadcrumb__item" aria-current="page">Faktur</li>
              </ol>
            </nav>
            <header class="fdy-page__header" style="margin-bottom:var(--space-4)">
              <div class="fdy-page__heading">
                <h4 class="fdy-title-section">Faktur bulan ini</h4>
              </div>
              <div class="fdy-page__actions">
                <div class="fdy-field">
                  <label class="fdy-label" for="screen-q">Cari faktur</label>
                  <input class="fdy-input" id="screen-q" type="search">
                </div>
                <button class="fdy-btn fdy-btn--ghost" type="button">Ekspor</button>
              </div>
            </header>
            <div class="fdy-table-wrap">
```

BEFORE (the EN description for sec-menu, inside `SEC`):

```js
Split button = primary action + menu toggle. Needs <code>freeday-menu.js</code>.' },
```

AFTER:

```js
Split button = primary action + menu toggle. Items can also be <code>menuitemradio</code> (one choice, the menu closes) or <code>menuitemcheckbox</code> (the menu stays open), and the check column appears on its own. Needs <code>freeday-menu.js</code>.' },
```

BEFORE (inside `SEC2`):

```js
  const SEC2 = {
```

AFTER:

```js
  const SEC2 = {
    'sec-screen': ['The page header under the breadcrumb puts a labelled field and a button on one bottom line, and its actions drop to their own line once the title would get narrower than <code>--fdy-page-heading-min</code>.'],
```

BEFORE (the last line of `TXT`):

```js
    'Preferensi': 'Preferences', 'Bahasa': 'Language', 'Tema': 'Theme', 'Terang': 'Light', 'Gelap': 'Dark', 'Selesai': 'Done',
```

AFTER:

```js
    'Preferensi': 'Preferences', 'Bahasa': 'Language', 'Tema': 'Theme', 'Terang': 'Light', 'Gelap': 'Dark', 'Selesai': 'Done',
    'Urutkan': 'Sort', 'Terbaru': 'Newest', 'Terlama': 'Oldest', 'Nilai terbesar': 'Largest amount', 'Kolom': 'Columns', 'Jatuh tempo': 'Due date', 'Cari faktur': 'Search invoices', 'Ubah lebar navigasi': 'Resize navigation',
```

BEFORE:

```js
    document.querySelectorAll('#sec-level .fdy-meter[aria-label]').forEach((el) => trAttr(el, 'aria-label', en));
```

AFTER:

```js
    document.querySelectorAll('#sec-level .fdy-meter[aria-label]').forEach((el) => trAttr(el, 'aria-label', en));
    document.querySelectorAll('.fdy-app__resizer[aria-label]').forEach((el) => trAttr(el, 'aria-label', en));
```

Check the page by hand in real Chrome, not by reading it: `node tokens/build.mjs`, open `docs/index.html`, then drag the sidebar edge, press ArrowRight on the focused handle, double-click it, open both new menus by keyboard and by click, switch to EN and back, and confirm the handle's accessible name follows the language (DevTools, Accessibility pane). Close the browser afterwards.

- [ ] **Step 5: agent-onboarding**

In `docs/agent-onboarding.md`, BEFORE:

```markdown
| `FdyMonthpicker` | `mode="month"` on `FdyDatepicker`, removed in 4.0.0 |
```

AFTER:

```markdown
| `FdyMonthpicker` | `mode="month"` on `FdyDatepicker`, removed in 4.0.0 |
| `kind: 'radio'` / `'checkbox'` items in `FdyMenu` (raw: `role="menuitemradio"` / `"menuitemcheckbox"`) | a menu of actions with hand-drawn ticks and your own "which one is on" bookkeeping |
| `resizable` on `FdyAppShell` (raw: `data-fdy-app-resizable`) | your own drag handle on the sidebar edge, with a mousemove listener and no keyboard path |
| `showTopbar={false}` plus a `[data-fdy-app-toggle]` button | a topbar kept only for its toggle, or a toggle wired to `setVisible` by hand |
| `.fdy-page__header` with `--fdy-page-heading-min` | a header row whose title is crushed or whose actions wrap at the wrong width |
```

`docs/integrations.md` keeps its Popover row as it is: its last cell ("Menu is for one action and done") sits on a line that also holds an existing em dash, so any edit there would trip `dashcheck` for a sentence that is still broadly true.

- [ ] **Step 6: CHANGELOG and NEXT-UP**

In `CHANGELOG.md`, BEFORE:

```markdown
## [4.0.0] - 2026-12-08
```

AFTER:

```markdown
## [Unreleased]

**Region shell, header halaman, peran item menu.** Rilis minor dari catatan `#146`, `#147` dan `#148`, ditambah satu
permintaan owner untuk scrim modal dan drawer. Spec: `docs/superpowers/specs/2026-12-08-v4-1-shell-page-menu-design.md`.

### Added
- **`FdyAppShell` tanpa judul** (`#146`). `<h1 class="fdy-app__title">` hanya dirender bila ada judul, jadi topbar bisa
  memuat breadcrumb. Isi topbar tidak lagi terdorong ke kanan dengan sendirinya; pakai `.fdy-toolbar__spacer`.
- **Shell tanpa topbar** (`#146`): `showTopbar` (Blazor `ShowTopbar`) dan `.fdy-app--no-topbar`. Tombol apa pun dengan
  `data-fdy-app-toggle` di dalam shell menjadi tombol nav di keempat jalur, lengkap dengan `aria-expanded`,
  `aria-controls` dan fokus yang kembali. Tombol yang dirender belakangan langsung mendapat state-nya.
- **Banner dan main tanpa padding** (`#146`). `.fdy-app__banner` (slot `banner`, Blazor `BannerContent`) menempel di
  bawah topbar pada tinggi `--fdy-app-topbar-h`. `.fdy-app__main--flush` (`mainFlush`, `MainFlush`) menahan halaman
  agar tidak bergulir, sehingga scroller di dalamnya yang bergulir.
- **Sidebar yang bisa dilebarkan** (`#146`). `data-fdy-app-resizable` (`resizable`, `Resizable`) memasang
  `.fdy-app__resizer` dengan `role="separator"`. Seret, panah (16px), Home dan End ke batas, klik ganda kembali ke
  bawaan. Batasnya `data-fdy-app-sidebar-min` dan `-max` (192 dan 480). Lebar dilaporkan lewat `fdy-app-resize` saat
  berhenti dan disimpan oleh app: `v-model:sidebarWidth`, `sidebarWidth` dengan `onSidebarWidthChange`,
  `@bind-SidebarWidth`, atau `FreedayAppShell.setWidth(root, px)`.
- **Item menu `menuitemradio` dan `menuitemcheckbox`** (`#148`). Radio membentuk satu set per `role="group"` (atau per
  menu) dan menutup menu; checkbox berbalik dan menu tetap terbuka. Menu yang memuat salah satunya mendapat kolom
  centang 1rem di setiap item.
- **Event dan API menu** (`#148`): `fdy-menu-open`, `fdy-menu-close` (dengan `reason`) dan `fdy-menu-select`, semuanya
  bisa dibatalkan, serta `FreedayMenu.open(root)` dan `FreedayMenu.close(root)`.
- **`FdyMenu`** di Vue, React dan Blazor (`#148`): item dari props (`FdyMenuItem`), `v-model:open`, `open` dengan
  `onOpenChange`, atau `@bind-Open`, dan key item lewat `select`, `onSelect` atau `OnSelect`. Isi item bisa diganti
  lewat slot `item`, `renderItem` atau `ItemTemplate`.
- **Knob scrim modal dan drawer** (permintaan owner 2026-12-08): `--fdy-modal-scrim` dan `--fdy-modal-scrim-blur`,
  dipasang di `:root` atau di satu dialog. Tanpa keduanya scrim persis seperti sebelumnya.

### Changed
- **`.fdy-page__header` membungkus di ambang** (`#147`). Aksi turun ke baris sendiri hanya bila judul akan lebih sempit
  dari `--fdy-page-heading-min` (bawaan `16rem`). Aksi duduk di garis bawah, jadi `.fdy-field` berlabel sejajar dengan
  tombol di sebelahnya.
- **`FreedayMenu.init(root)` kini init eksplisit** yang mengembalikan boolean, seperti `FreedayPopover.init`, dan
  mengikat juga di dalam `data-fdy-ignore`. `[data-fdy-menu]` tanpa trigger atau daftar tidak lagi dicap ready, jadi
  kini muncul di peringatan un-hydrated.
- Shell mentah tidak lagi berhenti total tanpa `.fdy-app__navtoggle`, dan sidebar mendapat `id` bila belum punya,
  untuk `aria-controls`.

### Untuk app
- Ganti shell tulisan sendiri dengan `FdyAppShell` atau `data-fdy-app`: breadcrumb di topbar, tanpa topbar, banner,
  main tanpa padding dan sidebar yang bisa dilebarkan kini ada di kit.
- Ganti header halaman tulisan sendiri dengan `.fdy-page__header`.
- Ganti `useMenu` atau menu centang buatan sendiri dengan `FdyMenu`, atau `data-fdy-menu` dengan item radio dan
  checkbox.

## [4.0.0] - 2026-12-08
```

In `NEXT-UP.md`:

```bash
cd "<repo>"
python3 - <<'PY'
path = 'NEXT-UP.md'
src = open(path, encoding='utf-8').read()
lines = src.split('\n')
row1 = [i for i, l in enumerate(lines) if l.startswith('| 1 | **`#146`')]
assert len(row1) == 1, f'expected one #146 row, found {len(row1)}'
del lines[row1[0]]
row2 = [i for i, l in enumerate(lines) if l.startswith('| 2 | **Fitur yang diminta owner (2026-11-20).**')]
assert len(row2) == 1, f'expected one owner-features row, found {len(row2)}'
lines[row2[0]] = '| 1 |' + lines[row2[0]][len('| 2 |'):]
open(path, 'w', encoding='utf-8').write('\n'.join(lines))
print('next-up-updated')
PY
```

Expected: `next-up-updated`. Then confirm the three notes are answered from the changelog, as NEXT-UP's "Catatan masuk" section says they are:

```bash
grep -c '`#146`\|`#147`\|`#148`' CHANGELOG.md
```

Expected: a number of at least `3`.

- [ ] **Step 7: Humanizer and dash check**

Run `/humanizer:humanizer` over every prose block this task added or changed (COMPONENTS, USAGE, agent-onboarding, the `doc-desc` texts and their EN entries, CHANGELOG). Code, inline code, class and token names, paths and commands stay as written. Then stage and run `dashcheck`; it must print nothing.

- [ ] **Step 8: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 216`; blazor-server `# pass 14`; `typecheck-clean`; full browser `# tests 773`, `# pass 773`, `# fail 0`, `# skipped 0`.

Also: `grep -rn '/Users/[A-Za-z]' COMPONENTS.md USAGE.md docs/index.html docs/agent-onboarding.md CHANGELOG.md NEXT-UP.md` prints nothing, and `git status --short` lists only this task's files (no `improvement-notes/`, no `.superpowers/`).

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add COMPONENTS.md USAGE.md docs/index.html docs/agent-onboarding.md CHANGELOG.md NEXT-UP.md
dashcheck
git commit -F - <<'MSG'
docs: shell regions, page header, menu roles and scrim knobs (#146, #147, #148)

COMPONENTS documents the shell regions (title, no topbar with an app toggle, banner, flush main,
resizable sidebar), the menu's item roles, events and API, and the page header threshold. USAGE
says when a breadcrumb replaces the title, when the sidebar should be resizable and when a menu
fits. The docs page's own shell is resizable, sec-menu has a radio and a checkbox menu, and the
business screen has a page header with a labelled field. CHANGELOG gets the [Unreleased] block;
NEXT-UP drops the #146 row.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

## Self-review

**Spec coverage.**

| Spec | Task |
|---|---|
| §3.1 optional title | 3 (Vue, React, Blazor); 9 (docs) |
| §3.2 no topbar, app-owned toggle, `aria-expanded`/`aria-controls`, focus restore | 2 (raw), 3 (wrappers, Blazor through the raw enhancer); 9 |
| §3.3 banner, `mainFlush` | 2 (CSS, raw), 3 (wrappers); 9 |
| §3.4 resizable sidebar: handle, keys, Home/End, double-click reset, bounds, hidden when collapsed or floating, app-stored width | 4 (raw), 5 (wrappers, Blazor); 9 |
| §4 page header threshold and baseline | 1; 9 |
| §5 menu roles, groups, check column, events, API | 6; 9 |
| §6 `FdyMenu` on three stacks, item slot | 7; 9 |
| §7 accessibility (contrast of the hairline, focus, roles) | 4 (contrast pair, Spec question 1), 6, 7 |
| §8 tests | every task's own spec, bUnit and Server cases |
| §9 docs | 3, 5, 7 (props tables, wrapper lists), 8 (scrim), 9 |
| §10 scrim knobs | 8 (CSS, tests, COMPONENTS, USAGE); 9 (CHANGELOG line) |

**Placeholder scan.** Every step names the file, the exact BEFORE text and the full AFTER text, or a script with asserted counts. Every mutation row names the text, its replacement and the test that must fail; rows that no test could hold were removed rather than left as notes. Two steps carry a contingency instead of a guess: Task 6 Step 6 (`ls browser | grep -i hydrat` if the spec file name differs) and Task 9 Step 1 (drop the new enhancer row if a table guard already covers it). Both say what to do.

**Type and name consistency.** Checked across tasks:
- `--fdy-app-sidebar-w`, `--fdy-app-topbar-h`, `--fdy-page-heading-min`, `--fdy-modal-scrim`, `--fdy-modal-scrim-blur`: component tokens, read with a fallback, defined nowhere.
- Raw constants 192, 480 and 16 (Task 4) equal the core's `SIDEBAR_MIN`, `SIDEBAR_MAX`, `RESIZE_STEP` (Task 5) and Blazor's `SidebarMin`/`SidebarMax` defaults.
- `fdy-app-resize` `detail.width` is `number | null` (raw), `number | undefined` (Vue, React), `int?` (Blazor), per Decision 18.
- `FdyMenuEntry`/`FdyMenuItem` are spelled the same in `FdyMenu.vue`, `FdyMenu.tsx`, both `index.d.ts` files and the COMPONENTS table; Blazor's `FdyMenuItem` record and `FdyMenuItemKind` enum match the bUnit tests and the Server harness.
- `menuOn(root, dotNetRef, requestMethod, selectMethod)` is called with `nameof(HandleRequest)`, `nameof(HandleSelect)`, which the bUnit test asserts by position.
- The `delegating` map keys `FdyMenu.vue`/`FdyMenu.tsx` match the new file names.

**Counts.** The table in Global Constraints is the sum of each task's new tests: Task 1 +4 browser, Task 2 +11, Task 3 +16 browser +4 bUnit +1 Server, Task 4 +11, Task 5 +10 browser +5 bUnit +1 Server, Task 6 +12, Task 7 +16 browser +11 bUnit +1 Server, Task 8 +6 browser +1 node, Task 9 none.

**Paths and dashes.** `grep -n '/Users/[A-Za-z]' docs/superpowers/plans/2026-12-08-v4-1-shell-page-menu.md` prints nothing. The only em or en dashes in this plan sit in text quoted from files that already contain them: BEFORE anchors (the Task 3 Blazor sentence, the enhancers-table row and a note in Task 9), unchanged neighbouring lines repeated in an AFTER for context (the `## Standalone frame` heading), and references to the `### Props` headings. `dashcheck` reads the staged diff, so none of them reaches a commit as an added line.
