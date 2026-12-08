# Menu header, labelled groups, disabled triggers, pane resizer (4.2.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship consumer notes `#149` and `#150` as one minor release: a header block and labelled radio groups in the menu, `triggerDisabled` on `FdyMenu` and `FdyPopover`, resizer look knobs with an accent variant shared by the shell handle, and a resizer for any pane edge (`.fdy-resizer`, `freeday-resizer.js`, `FdyResizer` on Vue, React and Blazor).

**Architecture:** Nine tasks, each with its own proof in real Chrome over CDP (plus bUnit for Blazor). `#149` first (Tasks 1 to 4): CSS and the raw proof, then the Vue and React wrappers, then Blazor, then `triggerDisabled` on all three. `#150` next (Tasks 5 to 8): the CSS knobs and the pane resizer's stylesheet, then the raw enhancer, then the Blazor wrapper over that enhancer, then the Vue and React wrappers over a new core module. Task 9 writes the cross-cutting docs and release notes for both notes. `src/freeday-menu.js` and `src/freeday-popover.js` do not change. The shell's handle code (`src/freeday-app-shell.js`, `adapters/core/app-shell.js`) does not change either: only `app-shell.css` reads the knobs, with fallbacks that keep the 4.1.0 rendering.

**Tech Stack:** CSS on Tier 2/3 tokens (`src/components/*.css`, built by `node tokens/build.mjs` into `dist/`), ES5 IIFE enhancers (`src/freeday-*.js`, copied byte-identical to `dist/` and concatenated into `dist/freeday.js`), ESM core with a `.d.ts` sidecar (`adapters/core/`), Vue 3.5 SFC, React 19 TSX, Blazor net8.0 RCL, node:test, xunit + bUnit v2, Chrome over CDP (`browser/harness.mjs`), the Blazor Server harness (`test/blazor-server`).

**Spec:** `docs/superpowers/specs/2026-12-08-v4-2-menu-header-design.md` (agreed 2026-12-08; §9, `#150`, added by the owner the same day and committed together with this plan). Do not edit it.

## Spec questions

These came out of reading the code and measuring it. The plan follows the recommendation in each; the owner can overrule any of them before execution, and each one names what changes if the owner does.

1. **Widening `FdyMenuItem` would be a breaking type change.** Spec §4.2 writes `type FdyMenuItem = FdyMenuEntry | { separator: true } | FdyMenuGroup`. The CHANGELOG type policy (since 2.1.0) counts a widened public type as BREAKING (types), and that one is real: an app that walks its own `FdyMenuItem[]` and reads `item.key` after ruling out separators stops compiling, because a group has no `key`. **Recommendation:** keep `FdyMenuItem` as 4.1 shipped it, add `FdyMenuGroup` and `FdyMenuRow = FdyMenuItem | FdyMenuGroup`, and type `items` as `FdyMenuRow[]`. Widening an input prop breaks no caller. If the owner wants the spec's literal type, Tasks 2 and 9 rename `FdyMenuRow` to `FdyMenuItem`, and the CHANGELOG entry moves under `### Changed: BREAKING (types)`, which makes the release a major.
2. **The accent line fails its own contrast floor under lime.** Spec §9.1 has `.fdy-resizer--accent` paint the line in `--color-primary` over a `--color-primary-soft` band, and asks the plan to gate it at 3:1 under every palette and neutral. Measured with the gate's own compositing (`test/contrast.test.mjs`): lime light 2.98:1, amber light 3.07:1, green light 3.15:1, everything else higher. **Recommendation:** the accent line is `--color-primary-strong` (the ink role), which measures 4.79:1 or more over the band in every palette, neutral and theme. The band stays `--color-primary-soft`. If the owner keeps `--color-primary`, the gate in Task 5 cannot be added as written: lime light fails it.
3. **Focus after a forced close.** Spec §4.3 says a disabled trigger "cannot take focus back, so without this an Escape would drop focus to the body". Measured in Chrome: closing a menu whose focus is inside it, after its trigger turned disabled, drops focus to the body either way, because the enhancer's close tries `trigger.focus()` and a disabled button refuses it. The close still matters (the menu would otherwise stay open behind a dead trigger), so the plan keeps it; the tests assert only that focus is no longer inside the menu.
4. **Only the turn counts.** `triggerDisabled` turning `true` while open closes and reports `false`. A menu the app opens while its trigger is already disabled, or mounts open behind one, is the app's call and stays open. Vue gets this for free from `watch`; React and Blazor keep the previous value. Tasks 4 tests both.
5. **`FdyPopover` does not apply a request for the value the app already holds.** `FdyMenu` does since 4.1. With `triggerDisabled`, an app that refuses the forced `false` keeps `open` true while the panel is hidden, and the next trigger click asks for `true`, which changes nothing, so the panel does not open until `open` changes. **Recommendation:** out of scope here, recorded in `NEXT-UP.md` (Task 9). The popover test in Task 4 does not reopen after a refused close.
6. **Blazor renders a header whenever `HeaderContent` is set.** A `RenderFragment` cannot be inspected for emptiness. Vue and React render it only when the slot or node shows something.
7. **A whitespace-only group label is empty.** The error names the group by its row index, since it has no text to name it by.
8. **Blazor duplicate keys.** In 4.1 a duplicate top-level key threw from the renderer (two sibling `@key`s). The group rows render entries through a template delegate, which puts each entry in its own render region, so the renderer would no longer see a repeat. `FdyMenu` now checks keys itself in `OnParametersSet` and throws `ArgumentException` for top-level repeats too.
9. **Test placement.** Raw `#149` tests go in a new `browser/menu-header.mjs`; header and group wrapper tests are appended to `browser/menu-wrappers.mjs` with their own entries, so the 4.1 entries stay as shipped; the `triggerDisabled` tests go in a new `browser/trigger-disabled.mjs`, because they cover two components.
10. **The muted-on-raised pair was not in the gate.** `test/contrast.test.mjs` loops muted text over `SURF` only. Task 1 adds `--color-text-muted` over `--color-surface-raised` (measured 7.23 to 7.46).
11. **`FreedayResizer` needs `initAll`.** Spec §9.2 names `init(root)`. `test/docs.test.mjs` requires every enhancer that queries kit markup to expose `initAll`, the one name `useFreeday()` and `FreedayBlazor.initAll` look for. Both names point at the same scan, as `FreedayAppShell` does.
12. **A missing Blazor `Edge` must be detectable.** An enum parameter left unset is its zero value. `FdyResizerEdge` starts at 1 (`Left = 1`), so an unset `Edge` is undefined and throws, as spec §9.3 asks.
13. **Vue and React `FdyResizer` render no `data-fdy-resizer`.** They drive the handle through `adapters/core/resizer.js`. With the raw hook on it, a page-wide `useFreeday()` would bind the enhancer to the same handle (the double owner `test/docs.test.mjs` refuses). Blazor renders the hook, because it is a thin wrapper over the enhancer.
14. **Task order inside `#150`: Blazor before Vue and React.** `test/docs.test.mjs` requires every list of six or more wrapper names in the docs to name every Vue export. Exporting `FdyResizer` from Vue first would make the Blazor lists claim a Blazor component that does not exist yet.
15. **NEXT-UP row "Uji `FdyMenu` Blazor …" fires.** Its trigger is "menyentuh FdyMenu lagi", and this release touches `FdyMenu`. The spec does not include it. Controller decision: it joins 4.2.0 as Task 4b, and Task 9 removes the row.
16. **The stylesheet and enhancer counts in `CLAUDE.md`** become 57 and 35. No test reads them, so the plan does not edit `CLAUDE.md`.

## Global Constraints

Verbatim from the brief:

- Commit only on `feat/v4.2-menu-header`. Never push, tag, publish or bump the version.
- Never edit `test/token-snapshot.test.mjs`. No new design tokens. The only component tokens are the three resizer knobs of spec §9.1 (`--fdy-resizer-color`, `--fdy-resizer-w`, `--fdy-resizer-band`), read with fallbacks and never defined by the kit except by `.fdy-resizer--accent`; `tokens/tokens.json` is not touched. If a task seems to need another, stop.
- Never stage `improvement-notes/` or `.superpowers/`.
- No client or app names in any public file: cite note numbers only (`#149`, `#150`). No absolute home-directory paths.
- Components use only Tier 2/3 tokens, never raw hex or px. Bounds in px (192, 480, 16) are API numbers and are fine.
- Prose in CHANGELOG, HANDOFF and NEXT-UP is Indonesian. COMPONENTS, USAGE, agent-onboarding and code comments are English. `doc-desc` in `docs/index.html` is Indonesian with EN entries. New prose follows the humanizer rules: no em or en dashes, no "not X but Y", no one-line closers.
- Commit trailer exactly `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, whatever model runs the task.
- Verify interactive behaviour with real CDP input, never synthetic `.click()`. After restoring a Blazor file in a mutation run, `touch` it.
- Leave no background processes running.

Operational, binding for every task:

- Repo root, written `<repo>` below: the folder that holds `package.json`. Its path has spaces and an `&`, so always quote it. Every command block starts with `cd "<repo>"`.
- **Baselines at plan time:** `node --test` `# pass 286` / `# fail 0`; `npm run test:blazor` `Passed: 217`; `npm run test:blazor-server` `# pass 18`; `npm run test:browser` `# tests 809`, `# fail 0`, `# skipped 0`; `typecheck:react` and `typecheck:vue` clean; `npm pack --dry-run` `total files: 245`. Task 1 Step 1 re-reads them. If they differ, write the real values down and shift every later expected count by the same difference.
- **Expected counts after each task:**

  | After task | node | Blazor | blazor-server | browser | pack files |
  |---|---|---|---|---|---|
  | baseline | 286 | 217 | 18 | 809 | 245 |
  | 1 | 286 | 217 | 18 | 814 | 245 |
  | 2 | 286 | 217 | 18 | 830 | 247 |
  | 3 | 286 | 224 | 18 | 830 | 247 |
  | 4 | 286 | 232 | 19 | 840 | 247 |
  | 5 | 286 | 232 | 19 | 844 | 248 |
  | 6 | 286 | 232 | 19 | 851 | 249 |
  | 7 | 286 | 238 | 20 | 851 | 252 |
  | 8 | 286 | 238 | 20 | 869 | 256 |
  | 9 | 286 | 238 | 20 | 869 | 256 |

  `node --test` never changes count: every node edit changes the data of an existing test (contrast pairs, the enhancer strings snapshot). Pack grows by the shipped files each task creates: `adapters/vue/slotShows.ts` and `adapters/react/hasContent.ts` (Task 2); `src/components/resizer.css` (Task 5); `dist/freeday-resizer.js` (Task 6; `src/*.js` is not shipped); `adapters/blazor/FdyResizer.razor`, `FdyResizer.razor.cs`, `FdyResizerEdge.cs` (Task 7); `adapters/core/resizer.js`, `resizer.d.ts`, `adapters/vue/components/FdyResizer.vue`, `adapters/react/components/FdyResizer.tsx` (Task 8). If a pack count differs, list the files (`rtk proxy npm pack --dry-run 2>&1 | grep -E "notice [0-9.]+[kMG]?B "`) and confirm the difference is exactly these.
- **Gates at the end of every task**, in this order. A task is done only when all of them print what the task says.
  1. `node tokens/build.mjs`, then `for f in src/freeday-*.js; do cmp -s "$f" "dist/${f#src/}" || echo "DIFF $f"; done; echo js-checked` prints only `js-checked`.
  2. `node --test 2>&1 | grep -E "^# (pass|fail)"`.
  3. `npm run test:blazor 2>&1 | tail -3`.
  4. `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"`.
  5. `npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean`.
  6. The task's own browser specs, then the full suite: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^# (tests|pass|fail|skipped)"`. A run that reports skipped tests is not a pass.
  7. `rtk proxy npm pack --dry-run 2>&1 | grep -E "total files"`.
  8. The privacy grep, which must print nothing: `git grep -n -i -E "IDU[_][A-Z]|kea[m]anan|r[o]nda|approval[-]web|ma[c]ca|/User[s]/[A-Za-z]"`.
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

  Each mutation row gives the file, the exact text to replace, its replacement (empty means delete), and the test that must fail. For each row: `cp <file> "$SCRATCH/"`, `mutate <file> '<old>' '<new>'`, rebuild (`node tokens/build.mjs`; Blazor rows rebuild through the test command), run the named test (browser: `node --test --test-name-pattern='<pattern>' <spec>`; Blazor: `npm run test:blazor -- --filter "FullyQualifiedName~<Class>"`), see it **fail**, `cp "$SCRATCH/<basename>" <file>`, `touch <file>` when it is a Blazor file, rebuild, run again, see it **pass**, and confirm `git diff --stat` shows only the task's intended files. A mutation text that holds a single quote is passed with each `'` written as `'\''`.
- Staging by explicit path only; never `git add -A`, `git add .` or `-f`; never stage `improvement-notes/`, `.superpowers/`, `browser/.build/`, `bin/`, `obj/`. `jq` is absent: use `python3` for JSON.
- Code style (owner's rules): explicit types and return types, no `any`, no default parameter values on C# methods or positional records (`[Parameter]` defaults and `init` properties are fine), comments in English that describe the current state.
- The RTK hook may summarise `grep` output. If a result reads summarised, rerun it as `rtk proxy grep …`.
- Every commit message, and every piece of new prose (COMPONENTS rows included), goes through `/humanizer:humanizer` before commit. Code, inline code, class names, paths and commands are not touched by it. Before each commit run `dashcheck` (below); it must print nothing.
- **Dash check.** Define it in the same shell as `mutate`. It prints every added line that carries an em or an en dash, except the Props and Parameters headings in COMPONENTS.md, whose dash the `documentedProps` parser in `test/docs.test.mjs` requires:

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
- The Props and Parameters headings in COMPONENTS.md carry an em dash that the docs parser needs. This plan writes them as `### Props <EMDASH> \`<FdyX>\``; type the real em dash (U+2014) where `<EMDASH>` stands. The same placeholder marks the existing `## Standalone frame` heading quoted as an anchor in Tasks 5, 6 and 7: match it with the real U+2014.

## Decisions settled before execution

Do not reopen these. If the code contradicts one, stop and report.

| # | Decision | Why |
|---|---|---|
| 1 | Types: `FdyMenuEntry` and `FdyMenuItem` unchanged; new `FdyMenuGroup { group: string; items: FdyMenuEntry[] }` and `FdyMenuRow = FdyMenuItem \| FdyMenuGroup`; `items: FdyMenuRow[]`. All four exported from Vue and React. | Spec question 1. |
| 2 | Header ids: `${menuId}-header`; group label ids: `${menuId}-group-${rowIndex}`. | Stable per render, unique per menu. |
| 3 | Rule errors (Vue and React `Error`, Blazor `ArgumentException`): `FdyMenu: duplicate item key "K". Every item needs its own key.`, `FdyMenu: duplicate item key "K" in group "G". Every item needs its own key.`, `FdyMenu: group "G" may hold only items; a separator or a nested group cannot sit inside it.`, `FdyMenu: the group at row N has an empty label; a group needs a label that names it.` | Spec §4.2: each names the group; the 4.1 top-level message is kept so its test still passes. |
| 4 | Vue's "slot renders something" helper moves to `adapters/vue/slotShows.ts` (`slotShows(slot: Slot \| undefined)`); React's `hasContent` moves to `adapters/react/hasContent.ts`. Both shells and both menus import them. | Spec §4.1; extensionless imports of a `.ts` sibling already exist (`../usePopover`, `../rangeField`). |
| 5 | `triggerDisabled` turning true while open: the wrapper calls `close` itself, then reports `false`. Blazor leaves `_applied` as it was, so an unrelated render does not reopen the menu behind the app's back. | Spec §4.3 and §5; spec question 4. |
| 6 | The accent line is `--color-primary-strong`, the band `--color-primary-soft`. | Spec question 2. |
| 7 | Shell handle: the 4.1 rules stay, with `var(--fdy-resizer-color,var(--color-control-border))` for the painted line, `var(--fdy-resizer-w,var(--bw))` for its width and offset, and a `::before` band `var(--fdy-resizer-band,transparent)` painted in the same three states. | Spec §9.1: no knob set renders exactly as 4.1.0. |
| 8 | The pane handle's line sits on the far side of the edge the same way the shell's does: `left:calc(w * -1)` for a vertical splitter, `top:calc(w * -1)` for a horizontal one. | One look for both handles. |
| 9 | `FreedayResizer = { init, initAll, setSize }`, `init` and `initAll` the same scan (root included). | Spec question 11. |
| 10 | `fdy-resize` detail `{ size }` is dispatched on the handle and bubbles. | Spec §9.2. |
| 11 | `adapters/core/resizer.js` reuses `clampWidth`, `SIDEBAR_MIN`, `SIDEBAR_MAX` and `RESIZE_STEP` from `adapters/core/app-shell.js` (imported, not copied); the shell module itself is not edited. | Same numbers by spec; no refactor of the shell. |
| 12 | `FdyResizer` (Vue, React) re-syncs the ARIA bounds when `min` or `max` change and does not re-clamp a stored size, as `FdyAppShell` does. | Parity with the shell; the re-clamp question is the existing NEXT-UP row. |
| 13 | Blazor `FdyResizer` subscribes with the base class's `SubscribeAsync("fdy-resize", …)` and applies `Size` with `FreedayResizer.setSize`. No new function in `freeday-blazor.js`: the generic `on` carries `detail.size`. | Smallest bridge; same pattern as the shell's `fdy-app-resize`. |
| 14 | `FdyResizerEdge { Left = 1, Right, Top, Bottom }`. | Spec question 12. |

## File Map

| File | Change | Task |
|---|---|---|
| `src/components/menu.css` | header and label rules | 1 |
| `test/contrast.test.mjs` | muted on raised (T1); accent line over its band (T5) | 1, 5 |
| `browser/menu-header.mjs`, `browser/fixtures/vanilla-menu-header.html` | create | 1 |
| `package.json` | append each new spec to `scripts.test:browser` | 1, 4, 5, 8 |
| `adapters/vue/slotShows.ts`, `adapters/react/hasContent.ts` | create (moved helpers) | 2 |
| `adapters/vue/components/FdyAppShell.vue`, `adapters/react/components/FdyAppShell.tsx` | import the moved helper | 2 |
| `adapters/vue/components/FdyMenu.vue`, `adapters/react/components/FdyMenu.tsx` | header, groups (T2); `triggerDisabled` (T4) | 2, 4 |
| `adapters/vue/index.d.ts`, `adapters/react/index.d.ts` | menu types (T2); `FdyResizer` (T8) | 2, 8 |
| `adapters/vue/index.js`, `adapters/react/index.js` | export `FdyResizer` | 8 |
| `browser/menu-wrappers.mjs`, `browser/entries/vue-menu-header.js`, `browser/entries/react-menu-header.tsx`, `browser/fixtures/vue-menu-header.html`, `browser/fixtures/react-menu-header.html` | append, create | 2 |
| `browser/harness.mjs` | register entries in `buildEntries()` | 2, 4, 8 |
| `adapters/blazor/FdyMenuItem.cs`, `FdyMenu.razor`, `FdyMenu.razor.cs` | groups, header (T3); `TriggerDisabled` (T4) | 3, 4 |
| `test/blazor/FdyMenuTests.cs` | 7 tests (T3), 4 tests (T4) | 3, 4 |
| `adapters/vue/components/FdyPopover.vue`, `adapters/react/components/FdyPopover.tsx`, `adapters/blazor/FdyPopover.razor`, `FdyPopover.razor.cs`, `test/blazor/FdyPopoverTests.cs` | `triggerDisabled` | 4 |
| `browser/trigger-disabled.mjs`, `browser/entries/vue-trigger-disabled.js`, `browser/entries/react-trigger-disabled.tsx`, `browser/fixtures/vue-trigger-disabled.html`, `browser/fixtures/react-trigger-disabled.html` | create | 4 |
| `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` | `TriggerDisabled` case (T4), `FdyResizer` case (T7) | 4, 7 |
| `src/components/app-shell.css` | knobs on the shell handle | 5 |
| `src/components/resizer.css` | create | 5 |
| `browser/resizer.mjs`, `browser/fixtures/vanilla-resizer.html` | create (T5), append (T6) | 5, 6 |
| `src/freeday-resizer.js` | create | 6 |
| `src/freeday-unhydrated.js` | hook row | 6 |
| `test/docs.test.mjs` | enhancer strings snapshot entry | 6 |
| `adapters/blazor/FdyResizer.razor`, `FdyResizer.razor.cs`, `FdyResizerEdge.cs`, `test/blazor/FdyResizerTests.cs` | create | 7 |
| `adapters/core/resizer.js`, `adapters/core/resizer.d.ts`, `adapters/vue/components/FdyResizer.vue`, `adapters/react/components/FdyResizer.tsx` | create | 8 |
| `browser/resizer-wrappers.mjs`, `browser/entries/vue-resizer.js`, `browser/entries/react-resizer.tsx`, `browser/fixtures/vue-resizer.html`, `browser/fixtures/react-resizer.html` | create | 8 |
| `README.md`, `README.id.md`, `COMPONENTS.md` (wrapper list), `docs/getting-started.md`, `docs/integrations.md`, `docs/agent-onboarding.md` (wrapper list) | add `FdyResizer` to every wrapper list | 8 |
| `COMPONENTS.md` | props rows (T2 to T4), Resizer section (T5 to T8), prose (T9) | 2 to 9 |
| `docs/index.html`, `docs/agent-onboarding.md`, `USAGE.md`, `CHANGELOG.md`, `NEXT-UP.md` | docs and release notes | 9 |

`HANDOFF.md` and `CLAUDE.md` are not touched: this plan bumps no version (spec question 16).

---

### Task 1: Menu header and group label on the raw path (`#149`, spec §3)

**Files:**
- Modify: `src/components/menu.css` (after line 17), `test/contrast.test.mjs` (after line 133), `package.json` (`scripts.test:browser`)
- Create: `browser/menu-header.mjs`, `browser/fixtures/vanilla-menu-header.html`
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes: `withPage`, `findChrome`, `evalJS`, `waitFor`, `clickCenter`, `pressKey`, `axName`, `axDescription` from `browser/harness.mjs`.
- Produces: the classes `.fdy-menu__header` and `.fdy-menu__label`. No enhancer change.

**Existing assertions that change:** none. The contrast pair is a new row in the existing `req` data.

- [ ] **Step 1: Read the baselines**

```bash
cd "<repo>"
git branch --show-current && git status --short
node --test 2>&1 | grep -E "^# (pass|fail)"
npm run test:blazor 2>&1 | tail -3
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
test -d tools/vue-strict/node_modules || npm ci --prefix tools/vue-strict
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^# (tests|pass|fail|skipped)"
rtk proxy npm pack --dry-run 2>&1 | grep -E "total files"
```

Expected: branch `feat/v4.2-menu-header`, clean tree; `# pass 286`, `# fail 0`; `Passed!  - Failed: 0, Passed: 217`; `# pass 18`, `# fail 0`, `# skipped 0`; `typecheck-clean`; `# tests 809`, `# pass 809`, `# fail 0`, `# skipped 0`; `total files: 245`. Record the real numbers. If anything fails, stop and report.

- [ ] **Step 2: Write the fixture**

Create `browser/fixtures/vanilla-menu-header.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>fixture: a menu header and a labelled group (#149)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<script src="../../dist/freeday.js" defer></script>
<style>
  body { margin: 0; padding: 24px; }
  /* Computed colours are read right after a theme switch. */
  *, *::before, *::after { transition: none !important; animation: none !important; }
</style>
</head>
<body>
  <!-- An account menu: a header, a labelled radio group, an ungrouped radio set, an action. -->
  <div class="fdy-menu-wrap" id="wh" data-fdy-menu>
    <button class="fdy-btn fdy-btn--ghost" id="th" type="button" aria-haspopup="menu" aria-expanded="false">Account</button>
    <ul class="fdy-menu" role="menu" aria-labelledby="th" aria-describedby="hh" hidden>
      <li role="none" class="fdy-menu__header" id="hh"><strong>Ani Wijaya</strong> <span class="fdy-badge">Admin</span><div class="fdy-text-muted">ani@example.com</div></li>
      <li role="none"><hr class="fdy-menu__sep"></li>
      <li role="none">
        <span class="fdy-menu__label" id="gl">Customer scope</span>
        <ul role="group" aria-labelledby="gl" id="gg">
          <li role="none"><button class="fdy-menu__item" id="g-all" type="button" role="menuitemradio" aria-checked="true">All customers</button></li>
          <li role="none"><button class="fdy-menu__item" id="g-mine" type="button" role="menuitemradio" aria-checked="false">My customers</button></li>
        </ul>
      </li>
      <li role="none"><hr class="fdy-menu__sep"></li>
      <li role="none"><button class="fdy-menu__item" id="u-new" type="button" role="menuitemradio" aria-checked="true">Newest first</button></li>
      <li role="none"><button class="fdy-menu__item" id="u-old" type="button" role="menuitemradio" aria-checked="false">Oldest first</button></li>
      <li role="none"><hr class="fdy-menu__sep"></li>
      <li role="none"><button class="fdy-menu__item" id="a-out" type="button" role="menuitem">Sign out</button></li>
    </ul>
  </div>
<script>
  window.log = [];
  var wh = document.getElementById('wh');
  wh.addEventListener('fdy-menu-select', function (e) { window.log.push('select:' + e.detail.item.id); });
  wh.addEventListener('fdy-menu-close', function (e) { window.log.push('close:' + e.detail.reason); });
  window.checked = function () {
    return Array.prototype.map.call(document.querySelectorAll('#wh [aria-checked]'), function (el) {
      return el.id + '=' + el.getAttribute('aria-checked');
    });
  };
  /* What a declaration resolves to inside the menu, read from a probe that is removed at once. */
  window.resolved = function (prop, value) {
    var probe = document.createElement('span');
    probe.style.setProperty(prop, value);
    document.querySelector('#wh .fdy-menu').appendChild(probe);
    var out = getComputedStyle(probe).getPropertyValue(prop);
    probe.remove();
    return out;
  };
</script>
</body>
</html>
```

- [ ] **Step 3: Write the failing spec**

Create `browser/menu-header.mjs`:

```js
/* Browser regression spec: a menu header and a labelled group on the raw path (#149).
 * Run via `npm run test:browser`; NOT part of the default `node --test` gate. Auto-skips without Chrome.
 *
 * An account menu needs an identity block above its items, and a scope picker needs a label over its
 * radios. Neither is an item: the arrows skip both, a click on either does nothing, the header is the
 * menu's description and the label is its group's name. Keys and clicks are trusted CDP input. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILE = 'file://' + join(HERE, 'fixtures', 'vanilla-menu-header.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const active = (p) => p.evalJS('document.activeElement && document.activeElement.id');
const ready = (p) => p.waitFor(`document.readyState === 'complete' && document.getElementById('wh').dataset.fdyMenuReady === '1'`);
const shown = (p) => p.evalJS(`!document.querySelector('#wh .fdy-menu').hidden`);
const openByClick = async (p) => {
  await p.clickCenter('#th');
  await p.waitFor(`!document.querySelector('#wh .fdy-menu').hidden`);
};

test('the arrows, Home and End move over the items only, never the header or the label', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await p.evalJS(`document.getElementById('th').focus()`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#wh .fdy-menu').hidden`);
    const visited = [await active(p)];
    for (let i = 0; i < 5; i += 1) {
      await p.pressKey('ArrowDown');
      visited.push(await active(p));
    }
    assert.deepEqual(visited, ['g-all', 'g-mine', 'u-new', 'u-old', 'a-out', 'g-all']);
    await p.pressKey('End');
    assert.equal(await active(p), 'a-out');
    await p.pressKey('Home');
    assert.equal(await active(p), 'g-all');
    await p.pressKey('ArrowUp');
    assert.equal(await active(p), 'a-out');
  });
});

test('a click on the header or the label keeps the menu open and dispatches nothing', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    await p.clickCenter('#hh');
    await p.clickCenter('#gl');
    await p.evalJS('new Promise((r) => setTimeout(r, 200))');
    assert.equal(await shown(p), true);
    assert.deepEqual(await json(p, 'window.log'), []);
    assert.deepEqual(await json(p, 'window.checked()'), ['g-all=true', 'g-mine=false', 'u-new=true', 'u-old=false']);
  });
});

test('the group is named by its label and the menu is described by its header', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    assert.equal(await p.axName('#gg'), 'Customer scope');
    assert.equal((await p.axDescription('#wh .fdy-menu')).replace(/\s+/g, ' ').trim(), 'Ani Wijaya Admin ani@example.com');
  });
});

test('the group radios and the ungrouped radios are separate sets', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    await p.clickCenter('#u-old');
    await p.waitFor(`document.querySelector('#wh .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.checked()'), ['g-all=true', 'g-mine=false', 'u-new=false', 'u-old=true']);
    await openByClick(p);
    await p.clickCenter('#g-mine');
    await p.waitFor(`document.querySelector('#wh .fdy-menu').hidden`);
    assert.deepEqual(await json(p, 'window.checked()'), ['g-all=false', 'g-mine=true', 'u-new=false', 'u-old=true']);
  });
});

test('the label reads muted, xs and semibold, the header body text sm, both inset like an item, in both themes', { skip }, async () => {
  await withPage(FILE, async (p) => {
    await ready(p);
    await openByClick(p);
    for (const theme of ['light', 'dark']) {
      await p.evalJS(`document.documentElement.dataset.theme = '${theme}'`);
      const s = await json(p, `(() => {
        const l = getComputedStyle(document.getElementById('gl'));
        const h = getComputedStyle(document.getElementById('hh'));
        return { labelInk: l.color, labelSize: l.fontSize, labelWeight: l.fontWeight, labelInset: l.paddingLeft,
                 headerInk: h.color, headerSize: h.fontSize, headerInset: h.paddingLeft,
                 muted: window.resolved('color', 'var(--color-text-muted)'), text: window.resolved('color', 'var(--color-text)'),
                 xs: window.resolved('font-size', 'var(--text-xs)'), sm: window.resolved('font-size', 'var(--text-sm)'),
                 inset: window.resolved('padding-left', 'var(--space-3)') }; })()`);
      assert.notEqual(s.muted, s.text, `${theme}: muted and body ink must differ, or the colour check proves nothing`);
      assert.deepEqual(
        { labelInk: s.labelInk, labelSize: s.labelSize, labelWeight: s.labelWeight, labelInset: s.labelInset,
          headerInk: s.headerInk, headerSize: s.headerSize, headerInset: s.headerInset },
        { labelInk: s.muted, labelSize: s.xs, labelWeight: '600', labelInset: s.inset,
          headerInk: s.text, headerSize: s.sm, headerInset: s.inset }, theme);
    }
  });
});
```

- [ ] **Step 4: Register the spec and watch it fail**

In `package.json` `scripts.test:browser`, replace the tail `browser/menu-wrappers.mjs browser/scrim.mjs` with `browser/menu-wrappers.mjs browser/scrim.mjs browser/menu-header.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-header.mjs 2>&1 | grep -E "^not ok|^ok|^# (pass|fail)"
```

Expected: `# pass 4`, `# fail 1`. Only "the label reads muted…" fails: without the rules the label inherits the menu's body ink and the header has no inset. The other four pass already; they hold the enhancer to spec §3 (no change expected there) and are proven by the mutation rows in Step 7.

- [ ] **Step 5: Implement the CSS and the contrast pair**

In `src/components/menu.css`, BEFORE (line 17):

```css
.fdy-menu [role="group"]{margin:0;padding:0;list-style:none;}
```

AFTER:

```css
.fdy-menu [role="group"]{margin:0;padding:0;list-style:none;}
/* Header and group label (#149). Neither is an item, so the arrows skip both and a click on either
   does nothing. The header holds free content (a name, an email, a role badge) and is what the
   menu's aria-describedby points at; the label names the role="group" that follows it. */
.fdy-menu__header{display:block;padding:var(--space-2) var(--space-3);font-size:var(--text-sm);color:var(--color-text);white-space:normal;}
.fdy-menu__label{display:block;padding:var(--space-2) var(--space-3) var(--space-1);font-size:var(--text-xs);font-weight:var(--weight-semibold);color:var(--color-text-muted);}
```

In `test/contrast.test.mjs`, BEFORE (line 133):

```js
add('--color-control-border', '--color-surface-raised', AA_UI, 'shell resize hairline over the sidebar (#146)');
```

AFTER:

```js
add('--color-control-border', '--color-surface-raised', AA_UI, 'shell resize hairline over the sidebar (#146)');
/* A menu group's label (#149) is muted text on the menu panel, which is surface-raised. */
add('--color-text-muted', '--color-surface-raised', AA_TEXT, 'menu group label over the menu panel (#149)');
```

- [ ] **Step 6: Run the spec green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-header.mjs 2>&1 | grep -E "^# (pass|fail)"
node --test test/contrast.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

Expected: `# pass 5`, `# fail 0`; the contrast file `# fail 0`.

- [ ] **Step 7: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/freeday-menu.js` | `[role="menuitemcheckbox"]';` | `[role="menuitemcheckbox"], .fdy-menu__header, .fdy-menu__label';` | `the arrows, Home and End` and `a click on the header` |
| `src/freeday-menu.js` | `return groupOf(r) === own;` | `return true;` | `separate sets` |
| `src/components/menu.css` | `font-weight:var(--weight-semibold);color:var(--color-text-muted);}` | `font-weight:var(--weight-semibold);color:var(--color-text);}` | `the label reads muted` |
| `src/components/menu.css` | `var(--space-1);font-size:var(--text-xs);` | `var(--space-1);font-size:var(--text-sm);` | `the label reads muted` |
| `src/components/menu.css` | `font-weight:var(--weight-semibold);color` | `color` | `the label reads muted` |
| `src/components/menu.css` | `.fdy-menu__label{display:block;padding:var(--space-2) var(--space-3)` | `.fdy-menu__label{display:block;padding:var(--space-2) var(--space-1)` | `the label reads muted` |
| `src/components/menu.css` | `.fdy-menu__header{display:block;padding:var(--space-2) var(--space-3);` | `.fdy-menu__header{display:block;padding:var(--space-2) var(--space-1);` | `the label reads muted` |
| `src/components/menu.css` | `font-size:var(--text-sm);color:var(--color-text);white-space` | `font-size:var(--text-xs);color:var(--color-text-muted);white-space` | `the label reads muted` |
| `test/contrast.test.mjs` | `'--color-surface-raised', AA_TEXT, 'menu group label` | `'--color-surface-raised', 99, 'menu group label` | `WCAG contrast` (`node --test --test-name-pattern='WCAG contrast' test/contrast.test.mjs`) |
| `browser/fixtures/vanilla-menu-header.html` | ` aria-describedby="hh"` | (empty) | `the group is named by its label` |

The last row checks the test, not product code: the description is markup the docs publish, and the enhancer adds neither attribute. `display:block` on both rules and `white-space:normal` on the header have no row: a span before a block list already sits on its own line, and the menu panel does not set `nowrap` (only `.fdy-menu__item` does), so no test can see them; they state the intent for a header placed in another context.

- [ ] **Step 8: Gates**

Run the gates. Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 217`; blazor-server `# pass 18`; `typecheck-clean`; full browser `# tests 814`, `# pass 814`, `# fail 0`, `# skipped 0`; `total files: 245`; privacy grep empty.

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add src/components/menu.css dist/freeday.css dist/freeday.bundle.css test/contrast.test.mjs browser/menu-header.mjs browser/fixtures/vanilla-menu-header.html package.json
dashcheck
git commit -F - <<'MSG'
feat(menu): a header block and a group label (#149)

.fdy-menu__header holds free content at the top of a menu, and the menu's
aria-describedby points at it. .fdy-menu__label names the role="group"
after it through aria-labelledby. Neither is an item, so the arrows skip
both and a click on either does nothing; the enhancer is unchanged. The
contrast gate gains muted text over the menu panel.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 2: Header slot and group rows in Vue and React `FdyMenu` (`#149`, spec §4.1, §4.2)

**Files:**
- Create: `adapters/vue/slotShows.ts`, `adapters/react/hasContent.ts`
- Modify: `adapters/vue/components/FdyAppShell.vue` (lines 2-5, 74-88, 291, 298), `adapters/react/components/FdyAppShell.tsx` (imports, lines 70-75)
- Replace: `adapters/vue/components/FdyMenu.vue`, `adapters/react/components/FdyMenu.tsx`
- Modify: `adapters/vue/index.d.ts` (line 106), `adapters/react/index.d.ts` (line 124), `browser/harness.mjs` (`buildEntries`), `browser/menu-wrappers.mjs` (append), `COMPONENTS.md` (FdyMenu Props table)
- Create: `browser/entries/vue-menu-header.js`, `browser/entries/react-menu-header.tsx`, `browser/fixtures/vue-menu-header.html`, `browser/fixtures/react-menu-header.html`

**Interfaces:**
- Produces: `slotShows(slot: Slot | undefined): boolean` (Vue), `hasContent(node: ReactNode): boolean` (React); the types `FdyMenuGroup`, `FdyMenuRow`; the Vue slot `header`, the React prop `header?: ReactNode`; `items: FdyMenuRow[]`.
- Consumes: Task 1's classes.

**Existing assertions that change:** none. The 4.1 duplicate-key message is kept word for word (`menu-wrappers.mjs` matches `/duplicate.*"x"/i`), and the shell tests for an empty title or banner slot keep passing through the moved helpers.

- [ ] **Step 1: Write the entries and fixtures**

Create `browser/entries/vue-menu-header.js`:

```js
// A Vue app on FdyMenu with a header and labelled groups (#149): an account menu (#mh) whose header
// names the user above two radio groups and an action, a menu whose header slot renders nothing
// (#mh-empty, standing in for a `v-if` that is false), and one whose items turn invalid on demand
// (window.mh.setBad) to prove each group rule throws.
import { createApp, h, ref } from 'vue';
import { FdyMenu } from '../../adapters/vue/index.js';

const open = ref(false);
const openEmpty = ref(false);
const scope = ref('all');
const bad = ref('none');
const showEmptyHeader = ref(false);
window.mh = { reported: [], selected: [], errors: [], setBad: (v) => { bad.value = v; } };

const BAD = {
  none: [{ key: 'x', label: 'One' }],
  dup: [{ key: 'a', label: 'Top A' }, { group: 'Scope', items: [{ key: 'a', label: 'Group A' }] }],
  sep: [{ group: 'Scope', items: [{ key: 'a', label: 'A' }, { separator: true }] }],
  nest: [{ group: 'Scope', items: [{ group: 'Inner', items: [{ key: 'a', label: 'A' }] }] }],
  blank: [{ key: 'x', label: 'One' }, { group: '  ', items: [{ key: 'a', label: 'A' }] }],
};

const items = () => [
  { separator: true },
  { group: 'Customer scope', items: [
    { key: 'all', label: 'All customers', kind: 'radio', checked: scope.value === 'all' },
    { key: 'mine', label: 'My customers', kind: 'radio', checked: scope.value === 'mine' },
  ] },
  { group: 'Warehouse', items: [
    { key: 'main', label: 'Main warehouse', kind: 'radio', checked: true },
    { key: 'north', label: 'North warehouse', kind: 'radio', checked: false },
  ] },
  { separator: true },
  { key: 'out', label: 'Sign out' },
];

const app = createApp({
  setup() {
    return () => h('div', null, [
      h(FdyMenu, {
        id: 'mh', items: items(), open: open.value,
        onSelect: (key) => { window.mh.selected.push(key); if (key === 'all' || key === 'mine') scope.value = key; },
        'onUpdate:open': (v) => { window.mh.reported.push(v); open.value = v; },
      }, {
        trigger: () => 'Account',
        header: () => [h('strong', null, 'Ani Wijaya'), ' ', h('span', { class: 'fdy-badge' }, 'Admin'), h('div', { class: 'fdy-text-muted' }, 'ani@example.com')],
      }),
      h(FdyMenu, {
        id: 'mh-empty', items: [{ key: 'e', label: 'Edit' }], open: openEmpty.value,
        'onUpdate:open': (v) => { openEmpty.value = v; },
      }, { trigger: () => 'Empty', header: () => (showEmptyHeader.value ? h('strong', null, 'Never shown') : null) }),
      h(FdyMenu, { id: 'mh-bad', items: BAD[bad.value], open: false, 'onUpdate:open': () => {} }, { trigger: () => 'Bad' }),
    ]);
  },
});
app.config.errorHandler = (err) => { window.mh.errors.push(String(err && err.message)); };
app.mount('#app');
```

Create `browser/entries/react-menu-header.tsx`:

```tsx
// A React app on FdyMenu with a header and labelled groups (#149); mirrors vue-menu-header.js (same ids,
// same window.mh probe) so one suite asserts both stacks.
import { Component, useState, type JSX, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyMenu, type FdyMenuRow } from '../../adapters/react/index.js';

type BadCase = 'none' | 'dup' | 'sep' | 'nest' | 'blank';
interface HeaderProbe { reported: boolean[]; selected: string[]; errors: string[]; setBad: (v: BadCase) => void }
declare global { interface Window { mh: HeaderProbe } }
window.mh = { reported: [], selected: [], errors: [], setBad: (): void => {} };

/* Rows a typed app cannot write; the casts stand for a JS caller or rows from a server. */
const BAD: Record<BadCase, FdyMenuRow[]> = {
  none: [{ key: 'x', label: 'One' }],
  dup: [{ key: 'a', label: 'Top A' }, { group: 'Scope', items: [{ key: 'a', label: 'Group A' }] }],
  sep: [{ group: 'Scope', items: [{ key: 'a', label: 'A' }, { separator: true }] }] as unknown as FdyMenuRow[],
  nest: [{ group: 'Scope', items: [{ group: 'Inner', items: [{ key: 'a', label: 'A' }] }] }] as unknown as FdyMenuRow[],
  blank: [{ key: 'x', label: 'One' }, { group: '  ', items: [{ key: 'a', label: 'A' }] }],
};

/* Records what a render throws, so a rule test can read it instead of losing the whole app. */
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(err: Error): void { window.mh.errors.push(err.message); }
  render(): ReactNode { return this.state.failed ? null : this.props.children; }
}

function App(): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const [openEmpty, setOpenEmpty] = useState<boolean>(false);
  const [scope, setScope] = useState<string>('all');
  const [bad, setBad] = useState<BadCase>('none');
  window.mh.setBad = setBad;
  const showEmptyHeader: boolean = false;
  const items: FdyMenuRow[] = [
    { separator: true },
    { group: 'Customer scope', items: [
      { key: 'all', label: 'All customers', kind: 'radio', checked: scope === 'all' },
      { key: 'mine', label: 'My customers', kind: 'radio', checked: scope === 'mine' },
    ] },
    { group: 'Warehouse', items: [
      { key: 'main', label: 'Main warehouse', kind: 'radio', checked: true },
      { key: 'north', label: 'North warehouse', kind: 'radio', checked: false },
    ] },
    { separator: true },
    { key: 'out', label: 'Sign out' },
  ];
  return (
    <div>
      <FdyMenu id="mh" open={open} items={items} trigger="Account"
               header={<><strong>Ani Wijaya</strong> <span className="fdy-badge">Admin</span><div className="fdy-text-muted">ani@example.com</div></>}
               onSelect={(key: string): void => { window.mh.selected.push(key); if (key === 'all' || key === 'mine') setScope(key); }}
               onOpenChange={(v: boolean): void => { window.mh.reported.push(v); setOpen(v); }} />
      <FdyMenu id="mh-empty" open={openEmpty} onOpenChange={setOpenEmpty} items={[{ key: 'e', label: 'Edit' }]} trigger="Empty"
               header={showEmptyHeader && <strong>Never shown</strong>} />
      <Catch>
        <FdyMenu id="mh-bad" open={false} onOpenChange={(): void => {}} trigger="Bad" items={BAD[bad]} />
      </Catch>
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

Create `browser/fixtures/vue-menu-header.html` and `browser/fixtures/react-menu-header.html`, identical except for the title stack name and the script name:

```html
<!doctype html>
<meta charset="utf-8">
<title>fixture: a vue app on FdyMenu with a header and groups (#149)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; }</style>
<div id="app"></div>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-menu-header.js"></script>
```

(React: `a react app` in the title and `../.build/react-menu-header.js`.)

In `browser/harness.mjs` `buildEntries()`, BEFORE:

```js
      join(HERE, 'entries', 'react-menu.tsx'),
```

AFTER:

```js
      join(HERE, 'entries', 'react-menu.tsx'),
      join(HERE, 'entries', 'vue-menu-header.js'),
      join(HERE, 'entries', 'react-menu-header.tsx'),
```

- [ ] **Step 2: Append the failing tests**

Append to `browser/menu-wrappers.mjs`:

```js

/* #149: a header slot and group rows, on a page of their own so the 4.1 fixture stays as it shipped. */
const readyOn = (p, id) => p.waitFor(`!!document.querySelector('#${id}[data-fdy-menu-ready]')`);
const badThrows = (file, setting, pattern) => async () => {
  await withPage(fixture(file), async (p) => {
    await readyOn(p, 'mh-bad');
    await p.evalJS(`window.mh.setBad('${setting}')`);
    await p.waitFor('window.mh.errors.length > 0');
    assert.match(await p.evalJS('window.mh.errors[0]'), pattern);
  });
};

for (const [stack, file] of [['Vue', 'vue-menu-header.html'], ['React', 'react-menu-header.html']]) {
  test(`${stack}: a header renders first, outside the focus order, and describes the menu`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh');
      await openByClick(p, 'mh');
      const a = await json(p, `(() => { const m = document.querySelector('#mh .fdy-menu'); const h = m.firstElementChild;
        return { cls: h.className, role: h.getAttribute('role'), described: h.id !== '' && m.getAttribute('aria-describedby') === h.id,
                 focusable: h.querySelectorAll('[tabindex], button, a, input').length }; })()`);
      assert.deepEqual(a, { cls: 'fdy-menu__header', role: 'none', described: true, focusable: 0 });
      assert.equal(await activeKey(p), 'all');
      assert.equal((await p.axDescription('#mh .fdy-menu')).replace(/\s+/g, ' ').trim(), 'Ani Wijaya Admin ani@example.com');
    });
  });

  test(`${stack}: an empty header slot renders no header and no description`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh-empty');
      assert.deepEqual(await json(p, `(() => { const m = document.querySelector('#mh-empty .fdy-menu');
        return { header: m.querySelector('.fdy-menu__header') === null, described: m.hasAttribute('aria-describedby') }; })()`),
        { header: true, described: false });
    });
  });

  test(`${stack}: a group row renders a label and a group named by it`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh');
      const groups = await json(p, `[...document.querySelectorAll('#mh .fdy-menu [role="group"]')].map((g) => {
        const l = document.getElementById(g.getAttribute('aria-labelledby'));
        return { label: l !== null && l.className === 'fdy-menu__label' ? l.textContent : null, before: l === g.previousElementSibling,
                 roles: [...g.querySelectorAll('button')].map((b) => b.getAttribute('role')) }; })`);
      assert.deepEqual(groups, [
        { label: 'Customer scope', before: true, roles: ['menuitemradio', 'menuitemradio'] },
        { label: 'Warehouse', before: true, roles: ['menuitemradio', 'menuitemradio'] },
      ]);
      await openByClick(p, 'mh');
      assert.equal(await p.axName('#mh .fdy-menu [role="group"]'), 'Customer scope');
    });
  });

  test(`${stack}: a radio in a group reports its key and the app moves the check within that set`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await readyOn(p, 'mh');
      await openByClick(p, 'mh');
      await p.clickCenter('#mh [data-key="mine"]');
      await p.waitFor(`document.querySelector('#mh .fdy-menu').hidden`);
      assert.deepEqual(await json(p, 'window.mh.selected'), ['mine']);
      assert.deepEqual(await json(p, `['all', 'mine', 'main', 'north'].map((k) => document.querySelector('#mh [data-key="' + k + '"]').getAttribute('aria-checked'))`),
        ['false', 'true', 'true', 'false']);
    });
  });

  test(`${stack}: a key repeated inside a group throws an Error naming the key and the group`, { skip },
    badThrows(file, 'dup', /duplicate item key "a" in group "Scope"/));
  test(`${stack}: a separator inside a group throws an Error naming the group`, { skip },
    badThrows(file, 'sep', /group "Scope" may hold only items/));
  test(`${stack}: a group inside a group throws an Error naming the outer group`, { skip },
    badThrows(file, 'nest', /group "Scope" may hold only items/));
  test(`${stack}: a group with an empty label throws an Error naming its row`, { skip },
    badThrows(file, 'blank', /the group at row 1 has an empty label/));
}
```

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
```

Expected: `# tests 42`, `# pass 27`, `# fail 15`. All 26 existing tests pass. `Vue: an empty header slot renders no header and no description` passes already (the 4.1 wrapper renders no header at all) and is held by the `slotShows` mutation row. Every other new test fails: the 4.1 wrapper reads each group row as an item with an `undefined` key, so `#mh` throws a duplicate key in both stacks, and React unmounts its whole root on that throw. If the split differs, check that no existing test is among the failures before going on.

- [ ] **Step 3: Move the "renders something" helpers**

Create `adapters/vue/slotShows.ts`:

```ts
import { Comment, Fragment, Text, type Slot, type VNode } from 'vue';

/* A vnode that shows something: not a comment (what `v-if="false"` compiles to), not whitespace, and
   a fragment counts through its children. */
function vnodeShows(vnode: VNode): boolean {
  if (vnode.type === Comment) return false;
  if (vnode.type === Text) return typeof vnode.children === 'string' && vnode.children.trim() !== '';
  if (vnode.type === Fragment) return Array.isArray(vnode.children) && (vnode.children as VNode[]).some(vnodeShows);
  return true;
}

/**
 * Whether a slot is present and renders something. A slot that is present but renders nothing,
 * `<template #banner><Alert v-if="offline" /></template>` while `offline` is false, must not leave an
 * empty box, an empty heading or an aria-describedby that points at nothing. Call it during render,
 * as the slot itself is called.
 */
export function slotShows(slot: Slot | undefined): boolean {
  return slot !== undefined && slot().some(vnodeShows);
}
```

In `adapters/vue/components/FdyAppShell.vue`, BEFORE (lines 2-5):

```ts
import {
  Comment, Fragment, Text, computed, onBeforeUnmount, onMounted, ref, useId, useSlots, watch,
  type ComputedRef, type Ref, type Slots, type VNode,
} from 'vue';
```

AFTER:

```ts
import {
  computed, onBeforeUnmount, onMounted, ref, useId, useSlots, watch,
  type ComputedRef, type Ref, type Slots,
} from 'vue';
import { slotShows } from '../slotShows';
```

BEFORE (lines 74-88, delete the whole block):

```ts
/* A vnode that shows something: not a comment (what `v-if="false"` compiles to), not whitespace, and
   a fragment counts through its children. */
function vnodeShows(vnode: VNode): boolean {
  if (vnode.type === Comment) return false;
  if (vnode.type === Text) return typeof vnode.children === 'string' && vnode.children.trim() !== '';
  if (vnode.type === Fragment) return Array.isArray(vnode.children) && (vnode.children as VNode[]).some(vnodeShows);
  return true;
}

/* A slot that is present but renders nothing, `<template #banner><Alert v-if="offline" /></template>`
   while `offline` is false, must not leave an empty banner box or an empty <h1>. */
function slotShows(name: 'banner' | 'title'): boolean {
  const slot: Slots[string] | undefined = slots[name];
  return slot !== undefined && slot().some(vnodeShows);
}
```

AFTER: (nothing; keep the blank line between `const slots: Slots = useSlots();` and the next declaration)

In the same file, replace `slotShows('title')` (line 291) with `slotShows(slots.title)` and `slotShows('banner')` (line 298) with `slotShows(slots.banner)`.

Create `adapters/react/hasContent.ts`:

```ts
import type { ReactNode } from 'react';

/**
 * Whether an optional region holds something. React renders nothing for `null`, `undefined`, `false`,
 * `''` and an array of those, but an empty heading, banner box or menu header would still be in the
 * page, and an aria-describedby would point at it.
 */
export function hasContent(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(hasContent);
  return node !== undefined && node !== null && node !== false && node !== '';
}
```

In `adapters/react/components/FdyAppShell.tsx`, BEFORE (end of the core import block):

```ts
  writeSidebarWidth,
} from '../../core/app-shell.js';
```

AFTER:

```ts
  writeSidebarWidth,
} from '../../core/app-shell.js';
import { hasContent } from '../hasContent';
```

BEFORE (lines 70-75, delete):

```ts
/* An optional region renders only when it holds something: React renders nothing for these too,
   but an empty <h1> or banner box would still be in the page. */
function hasContent(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(hasContent);
  return node !== undefined && node !== null && node !== false && node !== '';
}
```

AFTER: (nothing). `ReactNode` stays imported: the props interface uses it.

- [ ] **Step 4: Replace the Vue `FdyMenu`**

Replace `adapters/vue/components/FdyMenu.vue` with:

```vue
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, useSlots, watch, type ComputedRef, type Ref, type Slots } from 'vue';
import { slotShows } from '../slotShows';
import { useFreeday } from '../useFreeday.js';

// A Vue wrapper over the kit's menu (freeday-menu.js, #148). The enhancer owns the behaviour (keys,
// focus, outside click); this renders the markup from `items`, cancels every request except a close
// for `tab` (the enhancer applies that one so focus leaves naturally), reports each through
// v-model:open and `select`, and applies the app's answer with FreedayMenu.open/close. The `header`
// slot and group rows (#149) add markup the enhancer already skips, since neither is an item.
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
/** Items under a label (#149). The label names the group, and the group's radios form one set. */
export interface FdyMenuGroup {
  group: string;
  items: FdyMenuEntry[];
}
/** What `items` takes: an item, a separator or a group. */
export type FdyMenuRow = FdyMenuItem | FdyMenuGroup;

interface FreedayMenuApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }
interface MenuSelectDetail { item: HTMLElement; role: string }
type RenderRow =
  | { id: string; kind: 'separator' }
  | { id: string; kind: 'entry'; entry: FdyMenuEntry }
  | { id: string; kind: 'group'; label: string; labelId: string; entries: FdyMenuEntry[] };
interface ItemAttrs {
  type: 'button';
  tabindex: string;
  'data-key': string;
  class: string;
  role: string;
  'aria-checked': 'true' | 'false' | undefined;
  disabled: boolean;
}

const props = withDefaults(defineProps<{
  open: boolean;
  items: FdyMenuRow[];
  /** aria-label for the trigger; needed when the trigger shows only an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
}>(), { triggerLabel: undefined, triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start' });

const emit = defineEmits<{ 'update:open': [open: boolean]; select: [key: string] }>();
defineSlots<{ trigger?: () => unknown; header?: () => unknown; item?: (scope: { item: FdyMenuEntry }) => unknown }>();
const slots: Slots = useSlots();

const root: Ref<HTMLElement | null> = ref(null);
useFreeday(root);
const menuId: string = `fdy-menu-${useId()}`;
const triggerId: string = `${menuId}-trigger`;
const headerId: string = `${menuId}-header`;

/* The keys identify items to the app and to Vue, so a repeat anywhere, groups included, is a bug in
   `items`. A group holds items only, and its label is what names it to assistive tech. */
function assertValidItems(items: FdyMenuRow[]): void {
  const seen: Set<string> = new Set<string>();
  const claim = (key: string, where: string): void => {
    if (seen.has(key)) throw new Error(`FdyMenu: duplicate item key "${key}"${where}. Every item needs its own key.`);
    seen.add(key);
  };
  items.forEach((row: FdyMenuRow, index: number): void => {
    if ('separator' in row) return;
    if (!('group' in row)) {
      claim(row.key, '');
      return;
    }
    if (row.group.trim() === '') throw new Error(`FdyMenu: the group at row ${index} has an empty label; a group needs a label that names it.`);
    const inner: FdyMenuRow[] = row.items;
    for (const entry of inner) {
      if ('separator' in entry || 'group' in entry) throw new Error(`FdyMenu: group "${row.group}" may hold only items; a separator or a nested group cannot sit inside it.`);
      claim(entry.key, ` in group "${row.group}"`);
    }
  });
}

const rows: ComputedRef<RenderRow[]> = computed((): RenderRow[] => (assertValidItems(props.items), props.items).map((row: FdyMenuRow, index: number): RenderRow => {
  if ('separator' in row) return { id: `sep-${index}`, kind: 'separator' };
  if ('group' in row) return { id: `group-${index}`, kind: 'group', label: row.group, labelId: `${menuId}-group-${index}`, entries: row.items };
  return { id: `item-${row.key}`, kind: 'entry', entry: row };
}));

function roleOf(entry: FdyMenuEntry): string {
  if (entry.kind === 'radio') return 'menuitemradio';
  if (entry.kind === 'checkbox') return 'menuitemcheckbox';
  return 'menuitem';
}
function checkedOf(entry: FdyMenuEntry): 'true' | 'false' | undefined {
  if (entry.kind !== 'radio' && entry.kind !== 'checkbox') return undefined;
  return entry.checked === true ? 'true' : 'false';
}
/* One item button's attributes, shared by top-level and grouped items so both render alike. */
function itemAttrs(entry: FdyMenuEntry): ItemAttrs {
  return {
    type: 'button',
    tabindex: '-1',
    'data-key': entry.key,
    class: entry.danger === true ? 'fdy-menu__item fdy-menu__item--danger' : 'fdy-menu__item',
    role: roleOf(entry),
    'aria-checked': checkedOf(entry),
    disabled: entry.disabled === true,
  };
}
/* A header slot that renders nothing leaves no empty block and no dangling aria-describedby. */
function hasHeader(): boolean {
  return slotShows(slots.header);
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
/* The requests bubble, so a raw menu nested in an item slot reaches this root too: only answer
   events dispatched on the root itself. */
function isOwn(e: Event): boolean { return e.target === root.value; }
/* A request for the value the app already holds changes no model, so nothing would re-apply it
   (a menu hidden behind the app's back, as <KeepAlive> can do): apply it directly. */
function onOpenRequest(e: Event): void {
  if (!isOwn(e)) return;
  e.preventDefault();
  emit('update:open', true);
  if (props.open) apply(true);
}
/* Tab is not cancelled: the enhancer hides the menu without moving focus, so the browser's Tab
   leaves from the item. The app's `false` then finds the menu closed and moves nothing. */
function onCloseRequest(e: Event): void {
  if (!isOwn(e)) return;
  const reason: string = (e as CustomEvent<{ reason: string }>).detail.reason;
  if (reason === 'tab') {
    emit('update:open', false);
    return;
  }
  e.preventDefault();
  emit('update:open', false);
  if (!props.open) apply(false);
}
/* Cancelled, so the enhancer flips no aria-checked: the app's `items` decide. A checkbox keeps the
   menu open, so its item gets focus back; anything else asks to close. */
function onSelect(e: Event): void {
  if (!isOwn(e)) return;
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
            :aria-controls="menuId" :aria-label="triggerLabel"><slot name="trigger" /></button>
    <ul :id="menuId" :class="align === 'end' ? 'fdy-menu fdy-menu--end' : 'fdy-menu'" role="menu"
        :aria-labelledby="triggerId" :aria-describedby="hasHeader() ? headerId : undefined" hidden>
      <li v-if="hasHeader()" :id="headerId" role="none" class="fdy-menu__header"><slot name="header" /></li>
      <li v-for="row in rows" :key="row.id" role="none">
        <hr v-if="row.kind === 'separator'" class="fdy-menu__sep">
        <template v-else-if="row.kind === 'group'">
          <span :id="row.labelId" class="fdy-menu__label">{{ row.label }}</span>
          <ul role="group" :aria-labelledby="row.labelId">
            <li v-for="entry in row.entries" :key="`item-${entry.key}`" role="none">
              <button v-bind="itemAttrs(entry)"><slot name="item" :item="entry">{{ entry.label }}</slot></button>
            </li>
          </ul>
        </template>
        <button v-else v-bind="itemAttrs(row.entry)"><slot name="item" :item="row.entry">{{ row.entry.label }}</slot></button>
      </li>
    </ul>
  </div>
</template>
```

- [ ] **Step 5: Replace the React `FdyMenu`**

Replace `adapters/react/components/FdyMenu.tsx` with:

```tsx
import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { hasContent } from '../hasContent';
import { useFreeday } from '../useFreeday.js';

// A React wrapper over the kit's menu (freeday-menu.js, #148). The enhancer owns the behaviour; this
// renders the markup from `items`, cancels every request except a close for `tab` (the enhancer
// applies that one so focus leaves naturally), reports each through onOpenChange and onSelect, and
// applies the app's answer with FreedayMenu.open/close. `header` and group rows (#149) add markup the
// enhancer already skips, since neither is an item. Needs `import '@cahyo-dimas/freeday'` once at
// app entry.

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
/** Items under a label (#149). The label names the group, and the group's radios form one set. */
export interface FdyMenuGroup {
  group: string;
  items: FdyMenuEntry[];
}
/** What `items` takes: an item, a separator or a group. */
export type FdyMenuRow = FdyMenuItem | FdyMenuGroup;

export interface FdyMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: FdyMenuRow[];
  trigger: ReactNode;
  /** Free content at the top of the menu (#149); the menu's aria-describedby points at it. Not a focus stop. */
  header?: ReactNode;
  /** An item was chosen. A radio or an action then asks to close; a checkbox keeps the menu open. */
  onSelect?: (key: string) => void;
  /** aria-label for the trigger; needed when the trigger shows only an icon. */
  triggerLabel?: string;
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

/* The keys identify items to the app and to React, so a repeat anywhere, groups included, is a bug in
   `items`. A group holds items only, and its label is what names it to assistive tech. */
function assertValidItems(items: FdyMenuRow[]): void {
  const seen: Set<string> = new Set<string>();
  const claim = (key: string, where: string): void => {
    if (seen.has(key)) throw new Error(`FdyMenu: duplicate item key "${key}"${where}. Every item needs its own key.`);
    seen.add(key);
  };
  items.forEach((row: FdyMenuRow, index: number): void => {
    if ('separator' in row) return;
    if (!('group' in row)) {
      claim(row.key, '');
      return;
    }
    if (row.group.trim() === '') throw new Error(`FdyMenu: the group at row ${index} has an empty label; a group needs a label that names it.`);
    const inner: FdyMenuRow[] = row.items;
    for (const entry of inner) {
      if ('separator' in entry || 'group' in entry) throw new Error(`FdyMenu: group "${row.group}" may hold only items; a separator or a nested group cannot sit inside it.`);
      claim(entry.key, ` in group "${row.group}"`);
    }
  });
}

export function FdyMenu(props: FdyMenuProps): JSX.Element {
  assertValidItems(props.items);
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const menuId: string = 'fdy-menu-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const triggerId: string = `${menuId}-trigger`;
  const headerId: string = `${menuId}-header`;
  const showHeader: boolean = hasContent(props.header);
  /* True while a Tab close is being answered: the enhancer has not hidden the menu yet, and an
     app that flushes its state inside the event would re-apply `false` too early and refocus. */
  const tabClosing = useRef<boolean>(false);
  const latest = useRef<FdyMenuProps>(props);
  latest.current = props;

  /* Custom DOM events: native listeners reading the latest props through a ref. */
  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = root.current;
    if (el === null) return undefined;
    /* The requests bubble, so a raw menu nested in renderItem reaches this root too: only answer
       events dispatched on the root itself. */
    /* A request for the value the app already holds changes no state, so nothing would re-apply it
       (a menu hidden behind the app's back): apply it directly. */
    const onOpen = (e: Event): void => {
      if (e.target !== el) return;
      e.preventDefault();
      latest.current.onOpenChange(true);
      if (latest.current.open) kit().open(el);
    };
    /* Tab is not cancelled: the enhancer hides the menu without moving focus, so the browser's Tab
       leaves from the item. The app's `false` then finds the menu closed and moves nothing. */
    const onClose = (e: Event): void => {
      if (e.target !== el) return;
      if ((e as CustomEvent<{ reason: string }>).detail.reason === 'tab') {
        tabClosing.current = true;
        queueMicrotask((): void => { tabClosing.current = false; });
        latest.current.onOpenChange(false);
        return;
      }
      e.preventDefault();
      latest.current.onOpenChange(false);
      if (!latest.current.open) kit().close(el);
    };
    /* Cancelled, so the enhancer flips no aria-checked: the app's `items` decide. A checkbox keeps
       the menu open, so its item gets focus back; anything else asks to close. */
    const onSelect = (e: Event): void => {
      if (e.target !== el) return;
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
    if (props.open) kit().open(el);
    else if (!tabClosing.current) kit().close(el);
  }, [props.open]);

  /* One item row, top-level or inside a group, so both render alike. */
  const entryRow = (entry: FdyMenuEntry): JSX.Element => (
    <li key={`item-${entry.key}`} role="none">
      <button type="button" tabIndex={-1} data-key={entry.key}
              className={entry.danger === true ? 'fdy-menu__item fdy-menu__item--danger' : 'fdy-menu__item'}
              role={roleOf(entry)} aria-checked={checkedOf(entry)} disabled={entry.disabled === true}>
        {props.renderItem !== undefined ? props.renderItem(entry) : entry.label}
      </button>
    </li>
  );

  return (
    <div ref={root} id={props.id} className="fdy-menu-wrap" data-fdy-menu="">
      <button id={triggerId} className={props.triggerClass ?? 'fdy-btn fdy-btn--ghost'} type="button" aria-haspopup="menu"
              aria-expanded="false" aria-controls={menuId} aria-label={props.triggerLabel}>{props.trigger}</button>
      <ul id={menuId} className={props.align === 'end' ? 'fdy-menu fdy-menu--end' : 'fdy-menu'} role="menu"
          aria-labelledby={triggerId} aria-describedby={showHeader ? headerId : undefined} hidden>
        {showHeader ? <li id={headerId} role="none" className="fdy-menu__header">{props.header}</li> : null}
        {props.items.map((row: FdyMenuRow, index: number): JSX.Element => {
          if ('separator' in row) return <li key={`sep-${index}`} role="none"><hr className="fdy-menu__sep" /></li>;
          if ('group' in row) {
            const labelId: string = `${menuId}-group-${index}`;
            return (
              <li key={`group-${index}`} role="none">
                <span className="fdy-menu__label" id={labelId}>{row.group}</span>
                <ul role="group" aria-labelledby={labelId}>{row.items.map(entryRow)}</ul>
              </li>
            );
          }
          return entryRow(row);
        })}
      </ul>
    </div>
  );
}
```

- [ ] **Step 6: Export the types and document the props**

`adapters/vue/index.d.ts`, BEFORE (line 106):

```ts
export type { FdyMenuEntry, FdyMenuItem } from './components/FdyMenu.vue';
```

AFTER:

```ts
export type { FdyMenuEntry, FdyMenuGroup, FdyMenuItem, FdyMenuRow } from './components/FdyMenu.vue';
```

`adapters/react/index.d.ts`, BEFORE (line 124):

```ts
export { FdyMenu, type FdyMenuProps, type FdyMenuEntry, type FdyMenuItem } from './components/FdyMenu';
```

AFTER:

```ts
export { FdyMenu, type FdyMenuProps, type FdyMenuEntry, type FdyMenuGroup, type FdyMenuItem, type FdyMenuRow } from './components/FdyMenu';
```

In the `FdyMenu` Props table of `COMPONENTS.md`, BEFORE:

```markdown
| `items` | `FdyMenuItem[]` | The rows: `{ key, label, kind?, checked?, disabled?, danger? }` or `{ separator: true }`. `kind` is `'action'` (default), `'radio'` or `'checkbox'`. The radios in `items` form one set for the whole menu; for several sets, write the raw markup with `role="group"`. |
```

AFTER:

```markdown
| `items` | `FdyMenuRow[]` | The rows: an item `{ key, label, kind?, checked?, disabled?, danger? }` (`FdyMenuEntry`), a separator `{ separator: true }`, or a group `{ group, items }` (`FdyMenuGroup`, `#149`) whose `items` are items shown under the label `group`. `kind` is `'action'` (default), `'radio'` or `'checkbox'`. The ungrouped radios form one set and each group's radios form another. |
```

And BEFORE:

```markdown
| `trigger` | `ReactNode` | React. Vue: the `trigger` slot. |
```

(the `FdyPopover` Props table has the same row: edit the one in the `FdyMenu` table, which sits right after the `onSelect?` row)

AFTER:

```markdown
| `trigger` | `ReactNode` | React. Vue: the `trigger` slot. |
| `header?` | `ReactNode` | React. Free content at the top of the menu (a name, an email, a role badge), rendered only when it holds something; the menu's `aria-describedby` points at it. Vue: the `header` slot. It is not a focus stop, so it holds no controls. |
```

- [ ] **Step 7: Run green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/menu-wrappers.mjs browser/shell-regions-wrappers.mjs browser/adapter.mjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
node --test test/docs.test.mjs test/wrapper-imports.test.mjs 2>&1 | grep -E "^# (pass|fail)"
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
```

Expected: no `not ok`, `# fail 0` on both runs, `typecheck-clean`. The shell specs prove the moved helpers behave as before.

- [ ] **Step 8: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/vue/components/FdyMenu.vue` | `<li v-if="hasHeader()" :id="headerId"` | `<li v-if="true" :id="headerId"` | `Vue: an empty header slot` |
| `adapters/vue/components/FdyMenu.vue` | ` :aria-describedby="hasHeader() ? headerId : undefined"` | (empty) | `Vue: a header renders first` |
| `adapters/vue/components/FdyMenu.vue` | `<ul role="group" :aria-labelledby="row.labelId">` | `<ul role="group">` | `Vue: a group row renders` |
| `adapters/vue/components/FdyMenu.vue` | `if (seen.has(key)) throw` | `if (false) throw` | `Vue: a key repeated inside a group` |
| `adapters/vue/components/FdyMenu.vue` | `if ('separator' in entry \|\| 'group' in entry) throw` | `if (false) throw` | `Vue: a separator inside a group` and `Vue: a group inside a group` |
| `adapters/vue/components/FdyMenu.vue` | `if (row.group.trim() === '') throw` | `if (false) throw` | `Vue: a group with an empty label` |
| `adapters/vue/slotShows.ts` | `if (vnode.type === Comment) return false;` | `if (vnode.type === Comment) return true;` | `Vue: an empty header slot` (and `browser/shell-regions-wrappers.mjs` `a banner or title slot that renders nothing`) |
| `adapters/react/components/FdyMenu.tsx` | `{showHeader ? <li id={headerId}` | `{true ? <li id={headerId}` | `React: an empty header slot` |
| `adapters/react/components/FdyMenu.tsx` | ` aria-describedby={showHeader ? headerId : undefined}` | (empty) | `React: a header renders first` |
| `adapters/react/components/FdyMenu.tsx` | `<ul role="group" aria-labelledby={labelId}>` | `<ul role="group">` | `React: a group row renders` |
| `adapters/react/components/FdyMenu.tsx` | `if (seen.has(key)) throw` | `if (false) throw` | `React: a key repeated inside a group` |
| `adapters/react/components/FdyMenu.tsx` | `if ('separator' in entry \|\| 'group' in entry) throw` | `if (false) throw` | `React: a separator inside a group` and `React: a group inside a group` |
| `adapters/react/components/FdyMenu.tsx` | `if (row.group.trim() === '') throw` | `if (false) throw` | `React: a group with an empty label` |
| `adapters/react/hasContent.ts` | `node !== false && ` | (empty) | `React: an empty header slot` |

(The `\|` in two rows is the table's escape; the text in the file has a plain `||`.) Run each with `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test --test-name-pattern='<pattern>' browser/menu-wrappers.mjs`.

- [ ] **Step 9: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 217`; blazor-server `# pass 18`; `typecheck-clean`; full browser `# tests 830`, `# pass 830`, `# fail 0`, `# skipped 0`; `total files: 247`; privacy grep empty.

- [ ] **Step 10: Commit**

```bash
cd "<repo>"
git add adapters/vue/slotShows.ts adapters/react/hasContent.ts adapters/vue/components/FdyAppShell.vue adapters/react/components/FdyAppShell.tsx adapters/vue/components/FdyMenu.vue adapters/react/components/FdyMenu.tsx adapters/vue/index.d.ts adapters/react/index.d.ts browser/entries/vue-menu-header.js browser/entries/react-menu-header.tsx browser/fixtures/vue-menu-header.html browser/fixtures/react-menu-header.html browser/harness.mjs browser/menu-wrappers.mjs COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(menu): header slot and labelled groups in FdyMenu for Vue and React (#149)

A header slot (Vue) or header prop (React) renders a .fdy-menu__header
first in the menu when it holds something, and the menu's
aria-describedby points at it. A { group, items } row renders a label
and a role="group" named by it. Keys must be unique across the whole
menu, a group holds items only, and its label cannot be blank; each
rule throws an Error naming the key or the group. items is now
FdyMenuRow[]; FdyMenuItem is unchanged. The "slot renders something"
helpers move to shared modules for the shells and the menus.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 3: Header and group rows in Blazor `FdyMenu` (`#149`, spec §4.1, §4.2)

**Files:**
- Replace: `adapters/blazor/FdyMenuItem.cs`, `adapters/blazor/FdyMenu.razor`, `adapters/blazor/FdyMenu.razor.cs`
- Modify: `test/blazor/FdyMenuTests.cs` (append 7 tests), `COMPONENTS.md` (FdyMenu Parameters table)

**Interfaces:**
- Produces: `FdyMenuItemKind.Group`, `FdyMenuItem.Items` (`IReadOnlyList<FdyMenuItem>`), `FdyMenuItem.Group(string label, params FdyMenuItem[] items)`, the parameter `HeaderContent` (`RenderFragment?`).
- Consumes: Task 1's classes; `FreedayBlazor.menuOn` unchanged.

**Existing assertions that change:** none. No 4.1 test asserts what a duplicate Blazor key throws.

- [ ] **Step 1: Write the failing tests**

Append inside the `FdyMenuTests` class in `test/blazor/FdyMenuTests.cs`, before its closing brace:

```cs
    private static readonly IReadOnlyList<FdyMenuItem> ScopeItems = new[]
    {
        FdyMenuItem.Separator(),
        FdyMenuItem.Group("Customer scope",
            new FdyMenuItem("all", "All customers") { Kind = FdyMenuItemKind.Radio, Checked = true },
            new FdyMenuItem("mine", "My customers") { Kind = FdyMenuItemKind.Radio }),
        new FdyMenuItem("out", "Sign out"),
    };

    private IRenderedComponent<FdyMenu> RenderItems(IReadOnlyList<FdyMenuItem> items) => Render<FdyMenu>(p => p.Add(x => x.Items, items));

    [Fact]
    public void HeaderContent_renders_first_and_describes_the_menu()
    {
        var cut = Render<FdyMenu>(p => p
            .Add(x => x.Items, ScopeItems)
            .Add(x => x.HeaderContent, (RenderFragment)(b => b.AddMarkupContent(0, "<strong>Ani Wijaya</strong>"))));
        var menu = cut.Find("ul.fdy-menu");
        var header = menu.Children[0];
        Assert.Equal("li", header.LocalName);
        Assert.Contains("fdy-menu__header", header.ClassList);
        Assert.Equal("none", header.GetAttribute("role"));
        Assert.False(string.IsNullOrEmpty(header.Id));
        Assert.Equal(header.Id, menu.GetAttribute("aria-describedby"));
        Assert.Equal("Ani Wijaya", header.TextContent);
    }

    [Fact]
    public void No_HeaderContent_renders_no_header_and_no_description()
    {
        var cut = RenderItems(ScopeItems);
        Assert.Empty(cut.FindAll(".fdy-menu__header"));
        Assert.False(cut.Find("ul.fdy-menu").HasAttribute("aria-describedby"));
    }

    [Fact]
    public void A_group_renders_its_label_and_a_group_named_by_it()
    {
        var cut = RenderItems(ScopeItems);
        var label = cut.Find(".fdy-menu__label");
        var group = cut.Find("ul[role=\"group\"]");
        Assert.Equal("Customer scope", label.TextContent);
        Assert.Equal(label.Id, group.GetAttribute("aria-labelledby"));
        Assert.Equal(new[] { "span", "ul" }, group.ParentElement!.Children.Select(c => c.LocalName));
        Assert.Equal("none", group.ParentElement!.GetAttribute("role"));
        var items = group.QuerySelectorAll("button");
        Assert.Equal(new[] { "all", "mine" }, items.Select(i => i.GetAttribute("data-key")));
        Assert.All(items, i => Assert.Equal("menuitemradio", i.GetAttribute("role")));
        Assert.Equal(new string?[] { "true", "false" }, items.Select(i => i.GetAttribute("aria-checked")));
        Assert.Equal("out", Assert.Single(cut.FindAll("ul.fdy-menu > li > button")).GetAttribute("data-key"));
    }

    [Fact]
    public void A_separator_or_a_nested_group_inside_a_group_throws_naming_it()
    {
        var withSeparator = new[] { FdyMenuItem.Group("Scope", new FdyMenuItem("a", "A"), FdyMenuItem.Separator()) };
        var nested = new[] { FdyMenuItem.Group("Scope", FdyMenuItem.Group("Inner", new FdyMenuItem("a", "A"))) };
        foreach (var items in new[] { withSeparator, nested })
        {
            var ex = Record.Exception(() => RenderItems(items));
            Assert.NotNull(ex);
            Assert.Contains("System.ArgumentException", ex!.ToString());
            Assert.Contains("group \"Scope\" may hold only items", ex.ToString());
        }
    }

    [Fact]
    public void A_group_without_a_label_throws()
    {
        var ex = Record.Exception(() => RenderItems(new[] { new FdyMenuItem("x", "One"), FdyMenuItem.Group("  ", new FdyMenuItem("a", "A")) }));
        Assert.NotNull(ex);
        Assert.Contains("System.ArgumentException", ex!.ToString());
        Assert.Contains("the group at row 1 has an empty label", ex.ToString());
    }

    [Fact]
    public void A_key_repeated_anywhere_in_the_menu_throws_naming_it()
    {
        var inGroup = Record.Exception(() => RenderItems(new[] { new FdyMenuItem("a", "Top"), FdyMenuItem.Group("Scope", new FdyMenuItem("a", "Inner")) }));
        Assert.NotNull(inGroup);
        Assert.Contains("System.ArgumentException", inGroup!.ToString());
        Assert.Contains("duplicate item key \"a\" in group \"Scope\"", inGroup.ToString());
        var topLevel = Record.Exception(() => RenderItems(new[] { new FdyMenuItem("x", "One"), new FdyMenuItem("x", "Two") }));
        Assert.NotNull(topLevel);
        Assert.Contains("System.ArgumentException", topLevel!.ToString());
        Assert.Contains("duplicate item key \"x\"", topLevel.ToString());
    }

    [Fact]
    public async Task A_radio_inside_a_group_reports_its_key_then_asks_to_close()
    {
        var opened = new List<bool>();
        var chosen = new List<string>();
        var cut = Render<FdyMenu>(p => p
            .Add(x => x.Items, ScopeItems)
            .Add(x => x.Open, true)
            .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, opened.Add))
            .Add(x => x.OnSelect, EventCallback.Factory.Create<string>(this, chosen.Add)));
        await cut.InvokeAsync(() => cut.Instance.HandleSelect("mine"));
        Assert.Equal(new[] { "mine" }, chosen);
        Assert.Equal(new[] { false }, opened);
    }
```

```bash
cd "<repo>"
npm run test:blazor -- --filter "FullyQualifiedName~FdyMenuTests" 2>&1 | tail -5
```

Expected: the build fails with `error CS0117: 'FdyMenuItem' does not contain a definition for 'Group'` (and `HeaderContent` not found). That is the red step.

- [ ] **Step 2: Replace `FdyMenuItem.cs`**

```cs
namespace Freeday.Blazor;

/// <summary>What an <see cref="FdyMenuItem"/> is: an action, a radio, a checkbox, a separator line, or a
/// labelled group of items (#149).</summary>
public enum FdyMenuItemKind
{
    Action,
    Radio,
    Checkbox,
    Separator,
    Group,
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
    /// <summary>A group's items, in order (#149). Empty on every other kind.</summary>
    public IReadOnlyList<FdyMenuItem> Items { get; init; } = Array.Empty<FdyMenuItem>();

    /// <summary>A separator line between items.</summary>
    public static FdyMenuItem Separator() => new("", "") { Kind = FdyMenuItemKind.Separator };

    /// <summary>Items under a label (#149). The label names the group, and the group's radios form one
    /// set. A group holds items only: no separator, no nested group.</summary>
    public static FdyMenuItem Group(string label, params FdyMenuItem[] items) =>
        new("", label) { Kind = FdyMenuItemKind.Group, Items = items };
}
```

- [ ] **Step 3: Replace `FdyMenu.razor`**

```razor
@namespace Freeday.Blazor
@inherits FreedayComponentBase<FdyMenu>

@* The kit's menu (freeday-menu.js, #148). The enhancer owns the keys, focus and outside click, and
   the menu's visibility: `hidden` and `aria-expanded` are rendered once and never bound. Every
   request except a close for `tab` (the enhancer applies that one so focus leaves naturally) is
   cancelled in JS (FreedayBlazor.menuOn) and raised as OpenChanged or OnSelect; the
   app's Open is applied through FreedayMenu.open/close after render, and its Items set aria-checked.
   The header and group labels (#149) are not items, so the enhancer skips them. *@
<div @ref="Root" class="fdy-menu-wrap" data-fdy-menu="">
    <button id="@_triggerId" class="@TriggerClass" type="button" aria-haspopup="menu" aria-expanded="false"
            aria-controls="@_menuId" aria-label="@TriggerLabel">@TriggerContent</button>
    <ul id="@_menuId" class="@MenuClass" role="menu" aria-labelledby="@_triggerId" aria-describedby="@DescribedBy" hidden>
        @if (HeaderContent is not null)
        {
            <li id="@_headerId" role="none" class="fdy-menu__header">@HeaderContent</li>
        }
        @for (int i = 0; i < Items.Count; i++)
        {
            FdyMenuItem item = Items[i];
            if (item.Kind == FdyMenuItemKind.Separator)
            {
                <li role="none" @key="@("sep-" + i)"><hr class="fdy-menu__sep"></li>
            }
            else if (item.Kind == FdyMenuItemKind.Group)
            {
                <li role="none" @key="@("group-" + i)">
                    <span class="fdy-menu__label" id="@LabelId(i)">@item.Label</span>
                    <ul role="group" aria-labelledby="@LabelId(i)">
                        @foreach (FdyMenuItem entry in item.Items)
                        {
                            @EntryRow(entry)
                        }
                    </ul>
                </li>
            }
            else
            {
                @EntryRow(item)
            }
        }
    </ul>
</div>

@code {
    /* One item row, top-level or inside a group, so both render alike. */
    private RenderFragment EntryRow(FdyMenuItem item) => @<li role="none" @key="@("item-" + item.Key)">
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
    </li>;
}
```

- [ ] **Step 4: Replace `FdyMenu.razor.cs`**

```cs
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A menu button whose items are actions, radios or checkboxes (#148), with an optional
/// header and labelled groups (#149). Bind <see cref="Open"/>; the kit asks through
/// <see cref="OpenChanged"/>, reports a chosen item's key through <see cref="OnSelect"/>, and the menu
/// follows your answer.</summary>
public partial class FdyMenu
{
    /// <summary>Whether the menu is open. Bind it with <c>@bind-Open</c>.</summary>
    [Parameter] public bool Open { get; set; }
    /// <summary>The kit asks to open (<c>true</c>) or close (<c>false</c>). Leave <see cref="Open"/> as it is to refuse.</summary>
    [Parameter] public EventCallback<bool> OpenChanged { get; set; }
    /// <summary>The rows, in order: items, separators and groups (<see cref="FdyMenuItem.Group"/>). A
    /// radio's or checkbox's <c>Checked</c> is the app's. A key appears once in the whole menu.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<FdyMenuItem> Items { get; set; } = Array.Empty<FdyMenuItem>();
    /// <summary>An item was chosen, by its key. A radio or an action then asks to close through
    /// <see cref="OpenChanged"/>; a checkbox keeps the menu open.</summary>
    [Parameter] public EventCallback<string> OnSelect { get; set; }
    /// <summary>The trigger's content (text, an icon).</summary>
    [Parameter] public RenderFragment? TriggerContent { get; set; }
    /// <summary>The trigger's accessible name; needed when <see cref="TriggerContent"/> is only an icon.</summary>
    [Parameter] public string? TriggerLabel { get; set; }
    /// <summary>The trigger's class. Default <c>fdy-btn fdy-btn--ghost</c>.</summary>
    [Parameter] public string TriggerClass { get; set; } = "fdy-btn fdy-btn--ghost";
    /// <summary><c>"start"</c> (default) or <c>"end"</c>: which trigger edge the menu lines up with.</summary>
    [Parameter] public string Align { get; set; } = "start";
    /// <summary>What sits inside an item button. Role, <c>aria-checked</c>, <c>tabindex</c> and the
    /// check column stay the component's.</summary>
    [Parameter] public RenderFragment<FdyMenuItem>? ItemTemplate { get; set; }
    /// <summary>Free content at the top of the menu (a name, an email, a role badge), rendered whenever it
    /// is set (#149). The menu's <c>aria-describedby</c> points at it. It is not a focus stop, so it
    /// holds no controls.</summary>
    [Parameter] public RenderFragment? HeaderContent { get; set; }

    private readonly string _menuId = "fdy-menu-" + Guid.NewGuid().ToString("N");
    private string _triggerId => _menuId + "-trigger";
    private string _headerId => _menuId + "-header";
    private string? DescribedBy => HeaderContent is null ? null : _headerId;
    private string MenuClass => Align == "end" ? "fdy-menu fdy-menu--end" : "fdy-menu";
    private int _token;
    private bool _applied;
    private bool _disposed;

    private string LabelId(int row) => $"{_menuId}-group-{row}";

    private static string ItemClass(FdyMenuItem item) => item.Danger ? "fdy-menu__item fdy-menu__item--danger" : "fdy-menu__item";

    private static string RoleOf(FdyMenuItem item) => item.Kind switch
    {
        FdyMenuItemKind.Radio => "menuitemradio",
        FdyMenuItemKind.Checkbox => "menuitemcheckbox",
        _ => "menuitem",
    };

    private static string? CheckedOf(FdyMenuItem item) =>
        item.Kind is FdyMenuItemKind.Radio or FdyMenuItemKind.Checkbox ? (item.Checked ? "true" : "false") : null;

    /// <summary>The keys name items to the app, so a repeat anywhere, groups included, is a bug in
    /// <see cref="Items"/>. A group holds items only, and its label names it to assistive tech.</summary>
    private static void ValidateItems(IReadOnlyList<FdyMenuItem> items)
    {
        HashSet<string> seen = new();
        for (int i = 0; i < items.Count; i++)
        {
            FdyMenuItem row = items[i];
            if (row.Kind == FdyMenuItemKind.Separator) continue;
            if (row.Kind != FdyMenuItemKind.Group)
            {
                Claim(seen, row.Key, "");
                continue;
            }
            if (string.IsNullOrWhiteSpace(row.Label))
                throw new ArgumentException($"FdyMenu: the group at row {i} has an empty label; a group needs a label that names it.", nameof(Items));
            foreach (FdyMenuItem inner in row.Items)
            {
                if (inner.Kind is FdyMenuItemKind.Separator or FdyMenuItemKind.Group)
                    throw new ArgumentException($"FdyMenu: group \"{row.Label}\" may hold only items; a separator or a nested group cannot sit inside it.", nameof(Items));
                Claim(seen, inner.Key, $" in group \"{row.Label}\"");
            }
        }
    }

    private static void Claim(HashSet<string> seen, string key, string where)
    {
        if (!seen.Add(key))
            throw new ArgumentException($"FdyMenu: duplicate item key \"{key}\"{where}. Every item needs its own key.", nameof(Items));
    }

    /// <summary>Every row a key can name: the top-level items and the items of each group.</summary>
    private IEnumerable<FdyMenuItem> Entries() =>
        Items.SelectMany(i => i.Kind == FdyMenuItemKind.Group ? i.Items : new[] { i })
             .Where(i => i.Kind != FdyMenuItemKind.Separator);

    protected override void OnParametersSet()
    {
        if (Align != "start" && Align != "end")
            throw new ArgumentException($"FdyMenu: Align must be \"start\" or \"end\", got \"{Align}\".", nameof(Align));
        ValidateItems(Items);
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

    /// <summary>Called from JS with the requested state; raises <see cref="OpenChanged"/>, and applies
    /// the request itself when the app already holds that value.</summary>
    [JSInvokable]
    public async Task HandleRequest(bool open)
    {
        bool held = open == Open;
        await OpenChanged.InvokeAsync(open);
        // A request for the value the app already holds changes no parameter, so nothing would
        // re-apply it (a menu hidden behind the app's back): apply it directly.
        if (held) await JS.InvokeVoidAsync(open ? "FreedayMenu.open" : "FreedayMenu.close", Root);
    }

    /// <summary>Called from JS with the chosen item's key; raises <see cref="OnSelect"/>, then asks to
    /// close unless the item is a checkbox (the bridge has already given it focus).</summary>
    [JSInvokable]
    public async Task HandleSelect(string key)
    {
        FdyMenuItem? item = Entries().FirstOrDefault(i => i.Key == key);
        if (item is null)
            throw new InvalidOperationException($"FdyMenu: no item has the key \"{key}\".");
        await OnSelect.InvokeAsync(key);
        if (item.Kind != FdyMenuItemKind.Checkbox) await OpenChanged.InvokeAsync(false);
    }
}
```

- [ ] **Step 5: Document the parameters**

In the `FdyMenu` Parameters table (Blazor) of `COMPONENTS.md`, BEFORE:

```markdown
| `Items` | `IReadOnlyList<FdyMenuItem>` (`[EditorRequired]`) | `new FdyMenuItem(key, label) { Kind, Checked, Disabled, Danger }`, and `FdyMenuItem.Separator()`. `Kind` is `FdyMenuItemKind.Action` (default), `Radio` or `Checkbox`. |
```

AFTER:

```markdown
| `Items` | `IReadOnlyList<FdyMenuItem>` (`[EditorRequired]`) | `new FdyMenuItem(key, label) { Kind, Checked, Disabled, Danger }`, `FdyMenuItem.Separator()`, and `FdyMenuItem.Group(label, items…)` (`#149`), whose items show under the label. `Kind` is `FdyMenuItemKind.Action` (default), `Radio` or `Checkbox`. A key appears once in the whole menu. |
```

And BEFORE:

```markdown
| `ItemTemplate` | `RenderFragment<FdyMenuItem>?` | What sits inside an item button. |
```

AFTER:

```markdown
| `ItemTemplate` | `RenderFragment<FdyMenuItem>?` | What sits inside an item button. |
| `HeaderContent` | `RenderFragment?` | Free content at the top of the menu, rendered whenever it is set; the menu's `aria-describedby` points at it. |
```

- [ ] **Step 6: Run green**

```bash
cd "<repo>"
npm run test:blazor -- --filter "FullyQualifiedName~FdyMenuTests" 2>&1 | tail -3
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
```

Expected: `Passed: 19` (12 existing, 7 new), `Failed: 0`; blazor-server `# pass 18`, which re-proves the existing Blazor menu cases through the new template delegate.

- [ ] **Step 7: Mutation checks** (run with `npm run test:blazor -- --filter "FullyQualifiedName~FdyMenuTests"`; `touch` the file after restoring it)

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/blazor/FdyMenu.razor.cs` | `        ValidateItems(Items);` | (empty) | `A_separator_or_a_nested_group`, `A_group_without_a_label`, `A_key_repeated_anywhere` |
| `adapters/blazor/FdyMenu.razor.cs` | `FdyMenuItemKind.Separator or FdyMenuItemKind.Group)` | `FdyMenuItemKind.Group)` | `A_separator_or_a_nested_group` |
| `adapters/blazor/FdyMenu.razor.cs` | `if (string.IsNullOrWhiteSpace(row.Label))` | `if (row.Label == "")` | `A_group_without_a_label` |
| `adapters/blazor/FdyMenu.razor.cs` | `Claim(seen, inner.Key, $" in group \"{row.Label}\"");` | (empty) | `A_key_repeated_anywhere` |
| `adapters/blazor/FdyMenu.razor.cs` | `Claim(seen, row.Key, "");` | (empty) | `A_key_repeated_anywhere` |
| `adapters/blazor/FdyMenu.razor.cs` | `FdyMenuItem? item = Entries().FirstOrDefault(` | `FdyMenuItem? item = Items.FirstOrDefault(` | `A_radio_inside_a_group` |
| `adapters/blazor/FdyMenu.razor` | ` aria-describedby="@DescribedBy"` | (empty) | `HeaderContent_renders_first` |
| `adapters/blazor/FdyMenu.razor` | `@if (HeaderContent is not null)` | `@if (true)` | `No_HeaderContent_renders_no_header` |
| `adapters/blazor/FdyMenu.razor` | `<ul role="group" aria-labelledby="@LabelId(i)">` | `<ul role="group">` | `A_group_renders_its_label` |

- [ ] **Step 8: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 224`; blazor-server `# pass 18`; `typecheck-clean`; full browser `# tests 830`, `# pass 830`, `# fail 0`, `# skipped 0`; `total files: 247`; privacy grep empty.

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add adapters/blazor/FdyMenuItem.cs adapters/blazor/FdyMenu.razor adapters/blazor/FdyMenu.razor.cs test/blazor/FdyMenuTests.cs COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(menu): HeaderContent and FdyMenuItem.Group in Blazor FdyMenu (#149)

HeaderContent renders a .fdy-menu__header first in the menu, and the
menu's aria-describedby points at it. FdyMenuItem.Group(label, items)
renders a label and a role="group" named by it, and a key chosen inside
a group is found and reported. The item rules are checked in
OnParametersSet and throw ArgumentException: unique keys across the
whole menu (top level included, which the renderer used to catch), items
only inside a group, and a label that is not blank.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 4: `triggerDisabled` on `FdyMenu` and `FdyPopover` in every stack (`#149`, spec §4.3, §5)

**Files:**
- Modify: `adapters/vue/components/FdyMenu.vue`, `adapters/react/components/FdyMenu.tsx` (as Task 2 left them), `adapters/vue/components/FdyPopover.vue`, `adapters/react/components/FdyPopover.tsx`
- Modify: `adapters/blazor/FdyMenu.razor`, `adapters/blazor/FdyMenu.razor.cs` (as Task 3 left them), `adapters/blazor/FdyPopover.razor`, `adapters/blazor/FdyPopover.razor.cs`
- Modify: `test/blazor/FdyMenuTests.cs`, `test/blazor/FdyPopoverTests.cs` (append 4 tests each), `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` (append 1 test), `browser/harness.mjs` (`buildEntries`), `package.json` (`scripts.test:browser`), `COMPONENTS.md` (four props and parameters tables)
- Create: `browser/trigger-disabled.mjs`, `browser/entries/vue-trigger-disabled.js`, `browser/entries/react-trigger-disabled.tsx`, `browser/fixtures/vue-trigger-disabled.html`, `browser/fixtures/react-trigger-disabled.html`

**Interfaces:**
- Produces: `triggerDisabled?: boolean` on the Vue and React `FdyMenu` and `FdyPopover`; `[Parameter] public bool TriggerDisabled` on the Blazor `FdyMenu` and `FdyPopover`.
- Consumes: `FreedayMenu.close` and `FreedayPopover.close`, which dispatch nothing (`src/freeday-menu.js` header comment), so the forced close raises no request of its own.

**Rule, the same in all six places:** the trigger renders the native `disabled` attribute. When the value turns from false to true while the app holds `open` true, the wrapper calls the kit's `close` and then reports `false` once. Mounting with it already true, or the app opening while it is true, is the app's call and does nothing (spec question 4). Blazor leaves `_applied` as it was (Decision 5).

**Existing assertions that change:** none.

- [ ] **Step 1: Write the entries and fixtures**

Create `browser/entries/vue-trigger-disabled.js`:

```js
// A Vue app on FdyMenu and FdyPopover with triggerDisabled (#149). One flag (window.td.setLock) disables
// both triggers, so a test can turn it on while either is open; window.td.mount renders a third
// wrapper (#td-start) that mounts open behind a trigger that is already disabled.
import { createApp, h, ref } from 'vue';
import { FdyMenu, FdyPopover } from '../../adapters/vue/index.js';

const menuOpen = ref(false);
const popOpen = ref(false);
const lock = ref(false);
const start = ref('none');
window.td = {
  menuReported: [], popReported: [], startReported: [],
  setLock: (v) => { lock.value = v; },
  mount: (which) => { start.value = which; },
};

const startWrapper = () => {
  const report = (v) => { window.td.startReported.push(v); };
  if (start.value === 'menu') {
    return h(FdyMenu, { id: 'td-start', items: [{ key: 's', label: 'Start item' }], open: true, triggerDisabled: true, 'onUpdate:open': report },
      { trigger: () => 'Start' });
  }
  if (start.value === 'pop') {
    return h(FdyPopover, { id: 'td-start', title: 'Start', open: true, triggerDisabled: true, 'onUpdate:open': report },
      { trigger: () => 'Start', default: () => h('div', { class: 'fdy-popover__section' }, h('button', { type: 'button' }, 'Inside')) });
  }
  return null;
};

createApp({
  setup() {
    return () => h('div', null, [
      h('button', { id: 'td-before', type: 'button' }, 'Before'),
      h(FdyMenu, {
        id: 'td-menu', items: [{ key: 'e', label: 'Edit' }], open: menuOpen.value, triggerDisabled: lock.value,
        'onUpdate:open': (v) => { window.td.menuReported.push(v); menuOpen.value = v; },
      }, { trigger: () => 'Company' }),
      h('button', { id: 'td-mid', type: 'button' }, 'Middle'),
      h(FdyPopover, {
        id: 'td-pop', title: 'Filters', open: popOpen.value, triggerDisabled: lock.value,
        'onUpdate:open': (v) => { window.td.popReported.push(v); popOpen.value = v; },
      }, { trigger: () => 'Filters', default: () => h('div', { class: 'fdy-popover__section' }, h('button', { id: 'td-pop-btn', type: 'button' }, 'Apply')) }),
      h('button', { id: 'td-after', type: 'button' }, 'After'),
      startWrapper(),
    ]);
  },
}).mount('#app');
```

Create `browser/entries/react-trigger-disabled.tsx`:

```tsx
// A React app on FdyMenu and FdyPopover with triggerDisabled (#149); mirrors vue-trigger-disabled.js
// (same ids, same window.td probe) so one suite asserts both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyMenu, FdyPopover } from '../../adapters/react/index.js';

type StartCase = 'none' | 'menu' | 'pop';
interface DisabledProbe {
  menuReported: boolean[]; popReported: boolean[]; startReported: boolean[];
  setLock: (v: boolean) => void; mount: (which: StartCase) => void;
}
declare global { interface Window { td: DisabledProbe } }
window.td = { menuReported: [], popReported: [], startReported: [], setLock: (): void => {}, mount: (): void => {} };

function App(): JSX.Element {
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [popOpen, setPopOpen] = useState<boolean>(false);
  const [lock, setLock] = useState<boolean>(false);
  const [start, setStart] = useState<StartCase>('none');
  window.td.setLock = setLock;
  window.td.mount = setStart;
  const report = (v: boolean): void => { window.td.startReported.push(v); };
  return (
    <div>
      <button id="td-before" type="button">Before</button>
      <FdyMenu id="td-menu" open={menuOpen} items={[{ key: 'e', label: 'Edit' }]} trigger="Company" triggerDisabled={lock}
               onOpenChange={(v: boolean): void => { window.td.menuReported.push(v); setMenuOpen(v); }} />
      <button id="td-mid" type="button">Middle</button>
      <FdyPopover id="td-pop" open={popOpen} title="Filters" trigger="Filters" triggerDisabled={lock}
                  onOpenChange={(v: boolean): void => { window.td.popReported.push(v); setPopOpen(v); }}>
        <div className="fdy-popover__section"><button id="td-pop-btn" type="button">Apply</button></div>
      </FdyPopover>
      <button id="td-after" type="button">After</button>
      {start === 'menu' && <FdyMenu id="td-start" open={true} items={[{ key: 's', label: 'Start item' }]} trigger="Start" triggerDisabled={true} onOpenChange={report} />}
      {start === 'pop' && (
        <FdyPopover id="td-start" open={true} title="Start" trigger="Start" triggerDisabled={true} onOpenChange={report}>
          <div className="fdy-popover__section"><button type="button">Inside</button></div>
        </FdyPopover>
      )}
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

Create `browser/fixtures/vue-trigger-disabled.html` and `browser/fixtures/react-trigger-disabled.html`, identical except for the stack name in the title and the script name:

```html
<!doctype html>
<meta charset="utf-8">
<title>fixture: a vue app on FdyMenu and FdyPopover with triggerDisabled (#149)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; } #app > div { display: flex; gap: 16px; align-items: flex-start; }</style>
<div id="app"></div>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-trigger-disabled.js"></script>
```

(React: `a react app` in the title and `../.build/react-trigger-disabled.js`.)

In `browser/harness.mjs` `buildEntries()`, BEFORE:

```js
      join(HERE, 'entries', 'react-menu-header.tsx'),
```

AFTER:

```js
      join(HERE, 'entries', 'react-menu-header.tsx'),
      join(HERE, 'entries', 'vue-trigger-disabled.js'),
      join(HERE, 'entries', 'react-trigger-disabled.tsx'),
```

- [ ] **Step 2: Write the failing browser spec**

Create `browser/trigger-disabled.mjs`:

```js
/* Browser regression spec: triggerDisabled on FdyMenu and FdyPopover for Vue and React (#149). The
 * trigger is a native disabled button, and turning it on while the panel is open closes the panel and
 * reports false, because a disabled button cannot take focus back. Run via `npm run test:browser`.
 * Auto-skips without Chrome. */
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
const PANEL = { menu: '.fdy-menu', pop: '.fdy-popover' };
const READY = { menu: 'fdyMenuReady', pop: 'fdyPopoverReady' };
const ready = (p, id, kind) => p.waitFor(`!!document.getElementById('${id}') && document.getElementById('${id}').dataset.${READY[kind]} !== undefined`);
const hidden = (p, id, kind) => p.evalJS(`document.querySelector('#${id} ${PANEL[kind]}').hidden`);
const state = (p, id, kind) => json(p, `(() => { const t = document.querySelector('#${id} > button'); const panel = document.querySelector('#${id} ${PANEL[kind]}');
  return { disabled: t.disabled, expanded: t.getAttribute('aria-expanded'), hidden: panel.hidden, focusInside: panel.contains(document.activeElement) }; })()`);
const pause = (p) => p.evalJS('new Promise((r) => setTimeout(r, 300))');

/* A disabled trigger: a real click opens nothing and reports nothing, Tab passes over it, and
   focus() is refused, so no key can reach it. */
const nativeDisabled = (file, id, kind, from, to, log) => async () => {
  await withPage(fixture(file), async (p) => {
    await ready(p, id, kind);
    await p.evalJS('window.td.setLock(true)');
    await p.waitFor(`document.querySelector('#${id} > button').disabled`);
    await p.clickCenter(`#${id} > button`);
    await pause(p);
    assert.equal(await hidden(p, id, kind), true);
    assert.deepEqual(await json(p, `window.td.${log}`), []);
    await p.evalJS(`document.getElementById('${from}').focus()`);
    await p.pressKey('Tab');
    assert.equal(await p.evalJS('document.activeElement.id'), to);
    assert.equal(await p.evalJS(`(() => { const t = document.querySelector('#${id} > button'); t.focus(); return document.activeElement === t; })()`), false);
  });
};

/* Open, then disable: the wrapper closes the panel and reports false once. Enabling again lets the
   trigger open it as before. */
const turnedWhileOpen = (file, id, kind, log) => async () => {
  await withPage(fixture(file), async (p) => {
    await ready(p, id, kind);
    await p.clickCenter(`#${id} > button`);
    await p.waitFor(`!document.querySelector('#${id} ${PANEL[kind]}').hidden`);
    await p.evalJS('window.td.setLock(true)');
    await p.waitFor(`document.querySelector('#${id} ${PANEL[kind]}').hidden`);
    await pause(p);
    assert.deepEqual(await state(p, id, kind), { disabled: true, expanded: 'false', hidden: true, focusInside: false });
    assert.deepEqual(await json(p, `window.td.${log}`), [true, false]);
    await p.evalJS('window.td.setLock(false)');
    await p.waitFor(`!document.querySelector('#${id} > button').disabled`);
    await p.clickCenter(`#${id} > button`);
    await p.waitFor(`!document.querySelector('#${id} ${PANEL[kind]}').hidden`);
    assert.deepEqual(await json(p, `window.td.${log}`), [true, false, true]);
  });
};

for (const [stack, file] of [['Vue', 'vue-trigger-disabled.html'], ['React', 'react-trigger-disabled.html']]) {
  test(`${stack}: a disabled menu trigger takes no click, no Tab stop and no focus`, { skip },
    nativeDisabled(file, 'td-menu', 'menu', 'td-before', 'td-mid', 'menuReported'));
  test(`${stack}: triggerDisabled turning on while the menu is open closes it and reports false`, { skip },
    turnedWhileOpen(file, 'td-menu', 'menu', 'menuReported'));
  test(`${stack}: a disabled popover trigger takes no click, no Tab stop and no focus`, { skip },
    nativeDisabled(file, 'td-pop', 'pop', 'td-mid', 'td-after', 'popReported'));
  test(`${stack}: triggerDisabled turning on while the popover is open closes it and reports false`, { skip },
    turnedWhileOpen(file, 'td-pop', 'pop', 'popReported'));

  test(`${stack}: a menu or a popover mounted open behind a disabled trigger stays open and reports nothing`, { skip }, async () => {
    for (const kind of ['menu', 'pop']) {
      await withPage(fixture(file), async (p) => {
        await p.evalJS(`window.td.mount('${kind}')`);
        await ready(p, 'td-start', kind);
        await p.waitFor(`!document.querySelector('#td-start ${PANEL[kind]}').hidden`);
        await pause(p);
        assert.equal(await p.evalJS(`document.querySelector('#td-start > button').disabled`), true, kind);
        assert.equal(await hidden(p, 'td-start', kind), false, kind);
        assert.deepEqual(await json(p, 'window.td.startReported'), [], kind);
      });
    }
  });
}
```

Append ` browser/trigger-disabled.mjs` to the end of `scripts.test:browser` in `package.json`, after `browser/menu-header.mjs` (Task 1).

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/trigger-disabled.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
```

Expected: `# tests 10`, `# pass 0`, `# fail 10`. No wrapper knows the prop yet: Vue passes `triggerDisabled` through to the root `div` as an attribute and React drops it, so every trigger stays enabled.

- [ ] **Step 3: Write the failing bUnit tests**

Append inside the `FdyMenuTests` class in `test/blazor/FdyMenuTests.cs`:

```cs
    private IRenderedComponent<FdyMenu> RenderLockable(bool open, bool disabled, Action<bool> onOpen) => Render<FdyMenu>(p => p
        .Add(x => x.Items, SortItems)
        .Add(x => x.Open, open)
        .Add(x => x.TriggerDisabled, disabled)
        .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, onOpen)));

    [Fact]
    public void TriggerDisabled_renders_a_natively_disabled_trigger()
    {
        var cut = RenderLockable(false, false, _ => { });
        Assert.False(cut.Find("[data-fdy-menu] > button").HasAttribute("disabled"));
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.True(cut.Find("[data-fdy-menu] > button").HasAttribute("disabled"));
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_open_closes_and_reports_false()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(true, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Single(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Equal(new[] { false }, opened);
        cut.Render(p => p.Add(x => x.TriggerLabel, "Sort order"));
        Assert.Single(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Single(JSInterop.Invocations["FreedayMenu.open"]);
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_closed_reports_nothing()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Empty(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Empty(opened);
    }

    [Fact]
    public void TriggerDisabled_already_true_leaves_opening_to_the_app()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, true, opened.Add);
        cut.Render(p => p.Add(x => x.Open, true));
        Assert.Single(JSInterop.Invocations["FreedayMenu.open"]);
        cut.Render(p => p.Add(x => x.TriggerLabel, "Sort order"));
        Assert.Empty(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Empty(opened);
    }
```

Append inside the `FdyPopoverTests` class in `test/blazor/FdyPopoverTests.cs`:

```cs
    private IRenderedComponent<FdyPopover> RenderLockable(bool open, bool disabled, Action<bool> onOpen) => Render<FdyPopover>(p => p
        .Add(x => x.Title, "Filters")
        .Add(x => x.Open, open)
        .Add(x => x.TriggerDisabled, disabled)
        .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, onOpen)));

    [Fact]
    public void TriggerDisabled_renders_a_natively_disabled_trigger()
    {
        var cut = RenderLockable(false, false, _ => { });
        Assert.False(cut.Find("[data-fdy-popover] > button").HasAttribute("disabled"));
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.True(cut.Find("[data-fdy-popover] > button").HasAttribute("disabled"));
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_open_closes_and_reports_false()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(true, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Single(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Equal(new[] { false }, opened);
        cut.Render(p => p.Add(x => x.Title, "Other"));
        Assert.Single(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Single(JSInterop.Invocations["FreedayPopover.open"]);
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_closed_reports_nothing()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Empty(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Empty(opened);
    }

    [Fact]
    public void TriggerDisabled_already_true_leaves_opening_to_the_app()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, true, opened.Add);
        cut.Render(p => p.Add(x => x.Open, true));
        Assert.Single(JSInterop.Invocations["FreedayPopover.open"]);
        cut.Render(p => p.Add(x => x.Title, "Other"));
        Assert.Empty(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Empty(opened);
    }
```

```bash
cd "<repo>"
npm run test:blazor -- --filter "FullyQualifiedName~FdyMenuTests|FullyQualifiedName~FdyPopoverTests" 2>&1 | tail -5
```

Expected: the build fails with `CS1061`/`CS0117` on `TriggerDisabled`. That is the red step.

- [ ] **Step 4: Write the failing Blazor Server case**

In `test/blazor-server/Components/Pages/Harness.razor`, BEFORE:

```razor
            <button class="fdy-btn" type="button" id="open-modal" @onclick="() => _modalOpen = true">Open modal</button>
```

AFTER:

```razor
            <div id="bd">
                <FdyMenu @bind-Open="_lockOpen" Items="LockItems" OnSelect="PickLock" TriggerDisabled="_locked">
                    <TriggerContent>Company</TriggerContent>
                </FdyMenu>
            </div>
            <span id="bd-state">@(_lockOpen ? "open" : "closed")</span>

            <button class="fdy-btn" type="button" id="open-modal" @onclick="() => _modalOpen = true">Open modal</button>
```

And in its `@code` block, BEFORE:

```cs
    private void PickSort(string key) => _sort = key;
```

AFTER:

```cs
    private void PickSort(string key) => _sort = key;

    /* A checkbox keeps the menu open, so choosing it disables the trigger while the menu is still open. */
    private bool _lockOpen;
    private bool _locked;
    private IReadOnlyList<FdyMenuItem> LockItems => new[]
    {
        new FdyMenuItem("lock", "Lock the company") { Kind = FdyMenuItemKind.Checkbox, Checked = _locked },
    };
    private void PickLock(string key) => _locked = true;
```

Append to `browser/blazor-server.mjs`:

```js

test('FdyMenu: TriggerDisabled turning on while the menu is open closes it and reports false (#149)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const TRIGGER = '#bd [aria-haspopup="menu"]';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.querySelector('#bd [data-fdy-menu]').dataset.fdyMenuReady === '1'`);
    await p.clickCenter(TRIGGER);
    await p.waitFor(`document.getElementById('bd-state').textContent === 'open'`);
    await p.waitFor(`!document.querySelector('#bd .fdy-menu').hidden`);
    await p.clickCenter('#bd [data-key="lock"]');
    await p.waitFor(`document.querySelector('${TRIGGER}').disabled`);
    await p.waitFor(`document.querySelector('#bd .fdy-menu').hidden`);
    await p.waitFor(`document.getElementById('bd-state').textContent === 'closed'`);
    assert.equal(await p.evalJS(`document.querySelector('${TRIGGER}').getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.evalJS(`document.querySelector('#bd .fdy-menu').contains(document.activeElement)`), false);
  });
});
```

Expected before Step 6: this case fails (the page cannot render a `TriggerDisabled` parameter that does not exist yet). The 18 existing cases are unaffected once the component compiles.

- [ ] **Step 5: Implement in Vue and React**

`adapters/vue/components/FdyMenu.vue`, BEFORE:

```ts
  triggerClass?: string;
  align?: 'start' | 'end';
}>(), { triggerLabel: undefined, triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start' });
```

AFTER:

```ts
  triggerClass?: string;
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the menu is open closes the menu and reports false. */
  triggerDisabled?: boolean;
}>(), { triggerLabel: undefined, triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start', triggerDisabled: false });
```

BEFORE:

```ts
watch((): boolean => props.open, apply, { flush: 'post' });
```

AFTER:

```ts
watch((): boolean => props.open, apply, { flush: 'post' });
/* A disabled trigger cannot take focus back, so a menu left open would be stranded behind it: close
   it and report false. Only the turn counts; a menu opened behind a trigger that is already disabled
   is the app's call. */
watch((): boolean => props.triggerDisabled, (disabled: boolean): void => {
  if (disabled && props.open) {
    apply(false);
    emit('update:open', false);
  }
}, { flush: 'post' });
```

BEFORE:

```vue
            :aria-controls="menuId" :aria-label="triggerLabel"><slot name="trigger" /></button>
```

AFTER:

```vue
            :aria-controls="menuId" :aria-label="triggerLabel" :disabled="triggerDisabled"><slot name="trigger" /></button>
```

`adapters/vue/components/FdyPopover.vue`, BEFORE:

```ts
  align?: 'start' | 'end';
}>(), { triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start' });
```

AFTER:

```ts
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the panel is open closes the panel and reports false. */
  triggerDisabled?: boolean;
}>(), { triggerClass: 'fdy-btn fdy-btn--ghost', align: 'start', triggerDisabled: false });
```

BEFORE:

```ts
watch((): boolean => props.open, apply, { flush: 'post' });
```

AFTER:

```ts
watch((): boolean => props.open, apply, { flush: 'post' });
/* A disabled trigger cannot take focus back, so a panel left open would be stranded behind it: close
   it and report false. Only the turn counts. */
watch((): boolean => props.triggerDisabled, (disabled: boolean): void => {
  if (disabled && props.open) {
    apply(false);
    emit('update:open', false);
  }
}, { flush: 'post' });
```

BEFORE:

```vue
            :aria-controls="panelId" :aria-label="triggerLabel"><slot name="trigger" /></button>
```

AFTER:

```vue
            :aria-controls="panelId" :aria-label="triggerLabel" :disabled="triggerDisabled"><slot name="trigger" /></button>
```

`adapters/react/components/FdyMenu.tsx`, BEFORE (in `FdyMenuProps`):

```tsx
  align?: 'start' | 'end';
```

AFTER:

```tsx
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the menu is open closes the menu and reports false. */
  triggerDisabled?: boolean;
```

BEFORE:

```tsx
    if (props.open) kit().open(el);
    else if (!tabClosing.current) kit().close(el);
  }, [props.open]);
```

AFTER:

```tsx
    if (props.open) kit().open(el);
    else if (!tabClosing.current) kit().close(el);
  }, [props.open]);

  /* A disabled trigger cannot take focus back, so a menu left open would be stranded behind it: close
     it and report false. Only the turn counts; a menu mounted or opened behind a trigger that is
     already disabled is the app's call. */
  const wasDisabled = useRef<boolean>(props.triggerDisabled === true);
  useEffect((): void => {
    const disabled: boolean = props.triggerDisabled === true;
    const turned: boolean = disabled && !wasDisabled.current;
    wasDisabled.current = disabled;
    const el: HTMLDivElement | null = root.current;
    if (turned && el !== null && props.open) {
      kit().close(el);
      props.onOpenChange(false);
    }
  }, [props.triggerDisabled]);
```

BEFORE:

```tsx
              aria-expanded="false" aria-controls={menuId} aria-label={props.triggerLabel}>{props.trigger}</button>
```

AFTER:

```tsx
              aria-expanded="false" aria-controls={menuId} aria-label={props.triggerLabel}
              disabled={props.triggerDisabled === true}>{props.trigger}</button>
```

`adapters/react/components/FdyPopover.tsx`, BEFORE (in `FdyPopoverProps`):

```tsx
  align?: 'start' | 'end';
```

AFTER:

```tsx
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the panel is open closes the panel and reports false. */
  triggerDisabled?: boolean;
```

BEFORE:

```tsx
    if (props.open) kit().open(el); else kit().close(el);
  }, [props.open]);
```

AFTER:

```tsx
    if (props.open) kit().open(el); else kit().close(el);
  }, [props.open]);

  /* A disabled trigger cannot take focus back, so a panel left open would be stranded behind it: close
     it and report false. Only the turn counts. */
  const wasDisabled = useRef<boolean>(props.triggerDisabled === true);
  useEffect((): void => {
    const disabled: boolean = props.triggerDisabled === true;
    const turned: boolean = disabled && !wasDisabled.current;
    wasDisabled.current = disabled;
    const el: HTMLDivElement | null = root.current;
    if (turned && el !== null && props.open) {
      kit().close(el);
      props.onOpenChange(false);
    }
  }, [props.triggerDisabled]);
```

BEFORE:

```tsx
              aria-expanded="false" aria-controls={panelId} aria-label={props.triggerLabel}>{props.trigger}</button>
```

AFTER:

```tsx
              aria-expanded="false" aria-controls={panelId} aria-label={props.triggerLabel}
              disabled={props.triggerDisabled === true}>{props.trigger}</button>
```

- [ ] **Step 6: Implement in Blazor**

`adapters/blazor/FdyMenu.razor`, BEFORE:

```razor
            aria-controls="@_menuId" aria-label="@TriggerLabel">@TriggerContent</button>
```

AFTER:

```razor
            aria-controls="@_menuId" aria-label="@TriggerLabel" disabled="@TriggerDisabled">@TriggerContent</button>
```

`adapters/blazor/FdyPopover.razor`, BEFORE:

```razor
            aria-controls="@_panelId" aria-label="@TriggerLabel">@TriggerContent</button>
```

AFTER:

```razor
            aria-controls="@_panelId" aria-label="@TriggerLabel" disabled="@TriggerDisabled">@TriggerContent</button>
```

`adapters/blazor/FdyMenu.razor.cs`, BEFORE:

```cs
    [Parameter] public RenderFragment? HeaderContent { get; set; }
```

AFTER:

```cs
    [Parameter] public RenderFragment? HeaderContent { get; set; }
    /// <summary>The trigger's native <c>disabled</c> (#149). Turning it on while the menu is open closes
    /// the menu and reports <c>false</c> through <see cref="OpenChanged"/>.</summary>
    [Parameter] public bool TriggerDisabled { get; set; }
```

BEFORE:

```cs
    private bool _disposed;

    private string LabelId(int row) => $"{_menuId}-group-{row}";
```

AFTER:

```cs
    private bool _disposed;
    private bool _triggerWasDisabled;

    private string LabelId(int row) => $"{_menuId}-group-{row}";
```

BEFORE:

```cs
        await base.OnAfterRenderAsync(firstRender);
        if (!Hydrated || Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayMenu.open" : "FreedayMenu.close", Root);
```

AFTER:

```cs
        await base.OnAfterRenderAsync(firstRender);
        bool turnedDisabled = TriggerDisabled && !_triggerWasDisabled;
        _triggerWasDisabled = TriggerDisabled;
        if (!Hydrated) return;
        // A disabled trigger cannot take focus back, so an open menu would be stranded behind it: close
        // it and report false. Only the turn counts. _applied stays as it was, so an unrelated render
        // does not reopen the menu while the app decides.
        if (turnedDisabled && _applied && Open)
        {
            await JS.InvokeVoidAsync("FreedayMenu.close", Root);
            await OpenChanged.InvokeAsync(false);
            return;
        }
        if (Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayMenu.open" : "FreedayMenu.close", Root);
```

`adapters/blazor/FdyPopover.razor.cs`, BEFORE:

```cs
    [Parameter] public RenderFragment? ChildContent { get; set; }
```

AFTER:

```cs
    [Parameter] public RenderFragment? ChildContent { get; set; }
    /// <summary>The trigger's native <c>disabled</c> (#149). Turning it on while the panel is open closes
    /// the panel and reports <c>false</c> through <see cref="OpenChanged"/>.</summary>
    [Parameter] public bool TriggerDisabled { get; set; }
```

BEFORE:

```cs
    private bool _disposed;
```

AFTER:

```cs
    private bool _disposed;
    private bool _triggerWasDisabled;
```

BEFORE:

```cs
        await base.OnAfterRenderAsync(firstRender);
        if (!Hydrated || Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayPopover.open" : "FreedayPopover.close", Root);
```

AFTER:

```cs
        await base.OnAfterRenderAsync(firstRender);
        bool turnedDisabled = TriggerDisabled && !_triggerWasDisabled;
        _triggerWasDisabled = TriggerDisabled;
        if (!Hydrated) return;
        // A disabled trigger cannot take focus back, so an open panel would be stranded behind it: close
        // it and report false. Only the turn counts. _applied stays as it was, so an unrelated render
        // does not reopen the panel while the app decides.
        if (turnedDisabled && _applied && Open)
        {
            await JS.InvokeVoidAsync("FreedayPopover.close", Root);
            await OpenChanged.InvokeAsync(false);
            return;
        }
        if (Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayPopover.open" : "FreedayPopover.close", Root);
```

- [ ] **Step 7: Document the prop and parameter**

`COMPONENTS.md`, `FdyMenu` Props table. BEFORE:

```markdown
| `align?` | `'start' \| 'end'` | Which edge of the trigger the menu lines up with. Default `'start'`. |
```

AFTER:

```markdown
| `align?` | `'start' \| 'end'` | Which edge of the trigger the menu lines up with. Default `'start'`. |
| `triggerDisabled?` | `boolean` | The trigger's native `disabled`: no click, no Tab stop, no keys. Turning it on while the menu is open closes the menu and reports `false`. Default `false`. |
```

`FdyMenu` Parameters table. BEFORE:

```markdown
| `ItemTemplate` | `RenderFragment<FdyMenuItem>?` | What sits inside an item button. |
```

AFTER:

```markdown
| `TriggerDisabled` | `bool` | The trigger's native `disabled`. Turning it on while the menu is open closes the menu and raises `OpenChanged(false)`. |
| `ItemTemplate` | `RenderFragment<FdyMenuItem>?` | What sits inside an item button. |
```

`FdyPopover` Props table. BEFORE:

```markdown
| `align?` | `'start' \| 'end'` | Which edge of the trigger the panel lines up with. Default `'start'` (Blazor `Align`: `"start"`). |
```

AFTER:

```markdown
| `align?` | `'start' \| 'end'` | Which edge of the trigger the panel lines up with. Default `'start'` (Blazor `Align`: `"start"`). |
| `triggerDisabled?` | `boolean` | The trigger's native `disabled`: no click, no Tab stop, no keys. Turning it on while the panel is open closes the panel and reports `false`. Default `false`. |
```

`FdyPopover` Parameters table. BEFORE:

```markdown
| `Align` | `string` | `"start"` (default) or `"end"`: which trigger edge the panel lines up with. |
```

AFTER:

```markdown
| `Align` | `string` | `"start"` (default) or `"end"`: which trigger edge the panel lines up with. |
| `TriggerDisabled` | `bool` | The trigger's native `disabled`. Turning it on while the panel is open closes the panel and raises `OpenChanged(false)`. |
```

- [ ] **Step 8: Run green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/trigger-disabled.mjs browser/menu-wrappers.mjs browser/popover-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
npm run test:blazor -- --filter "FullyQualifiedName~FdyMenuTests|FullyQualifiedName~FdyPopoverTests" 2>&1 | tail -3
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
```

Expected: every browser test passes (`trigger-disabled.mjs` 10 of 10, the two wrapper specs unchanged); bUnit `Passed: 41` (19 menu and 10 popover before, 8 new), `Failed: 0`; blazor-server `# pass 19`.

- [ ] **Step 9: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/vue/components/FdyMenu.vue` | ` :disabled="triggerDisabled"` | (empty) | `Vue: a disabled menu trigger` |
| `adapters/vue/components/FdyMenu.vue` | `if (disabled && props.open) {` | `if (false) {` | `Vue: triggerDisabled turning on while the menu is open` |
| `adapters/vue/components/FdyPopover.vue` | `if (disabled && props.open) {` | `if (false) {` | `Vue: triggerDisabled turning on while the popover is open` |
| `adapters/react/components/FdyMenu.tsx` | `disabled={props.triggerDisabled === true}` | `disabled={false}` | `React: a disabled menu trigger` |
| `adapters/react/components/FdyMenu.tsx` | `const turned: boolean = disabled && !wasDisabled.current;` | `const turned: boolean = disabled;` | `React: a menu or a popover mounted open` |
| `adapters/react/components/FdyPopover.tsx` | `if (turned && el !== null && props.open) {` | `if (false) {` | `React: triggerDisabled turning on while the popover is open` |
| `adapters/blazor/FdyMenu.razor` | ` disabled="@TriggerDisabled"` | (empty) | `FdyMenuTests.TriggerDisabled_renders_a_natively_disabled_trigger` |
| `adapters/blazor/FdyMenu.razor.cs` | `bool turnedDisabled = TriggerDisabled && !_triggerWasDisabled;` | `bool turnedDisabled = TriggerDisabled;` | `FdyMenuTests.TriggerDisabled_already_true_leaves_opening_to_the_app` |
| `adapters/blazor/FdyMenu.razor.cs` | `if (turnedDisabled && _applied && Open)` | `if (false)` | `FdyMenuTests.TriggerDisabled_turning_true_while_open` and the blazor-server `TriggerDisabled` case |
| `adapters/blazor/FdyPopover.razor.cs` | `if (turnedDisabled && _applied && Open)` | `if (false)` | `FdyPopoverTests.TriggerDisabled_turning_true_while_open` |

- [ ] **Step 10: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 232`; blazor-server `# pass 19`; `typecheck-clean`; full browser `# tests 840`, `# pass 840`, `# fail 0`, `# skipped 0`; `total files: 247`; privacy grep empty.

- [ ] **Step 11: Commit**

```bash
cd "<repo>"
git add adapters/vue/components/FdyMenu.vue adapters/vue/components/FdyPopover.vue adapters/react/components/FdyMenu.tsx adapters/react/components/FdyPopover.tsx adapters/blazor/FdyMenu.razor adapters/blazor/FdyMenu.razor.cs adapters/blazor/FdyPopover.razor adapters/blazor/FdyPopover.razor.cs test/blazor/FdyMenuTests.cs test/blazor/FdyPopoverTests.cs test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs browser/trigger-disabled.mjs browser/entries/vue-trigger-disabled.js browser/entries/react-trigger-disabled.tsx browser/fixtures/vue-trigger-disabled.html browser/fixtures/react-trigger-disabled.html browser/harness.mjs package.json COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(menu, popover): triggerDisabled on FdyMenu and FdyPopover (#149)

The trigger renders the native disabled attribute, so it takes no
click, no Tab stop and no keys. When it turns on while the panel is
open, the wrapper closes the panel and reports false, because a
disabled button cannot take focus back. Mounting open behind a trigger
that is already disabled is left to the app. Vue, React and Blazor
behave the same way.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 4b: `FdyMenu` test hardening from NEXT-UP (owner's trigger "menyentuh FdyMenu lagi" fired)

Controller decision 2026-12-08: the NEXT-UP row "Uji `FdyMenu` Blazor: Tab ... ; React: baca nilai yang dipegang
sebelum `onOpenChange`" fires with this release, so it joins 4.2.0. Tests plus one React readability change; no
behaviour change in any stack.

**Files:**
- Modify: `browser/blazor-server.mjs` (the test "FdyMenu: Shift+Tab from an item lands on the trigger, and the app's false finds the menu closed (#148)", and one new test)
- Modify: `adapters/react/components/FdyMenu.tsx` (`onOpen` and `onClose` inside the binding effect)
- Possibly modify: the blazor-server harness page that renders `#bm` (find it with `grep -rn 'id="bm"' browser/ adapters/ test/`)

**Requirements:**
1. **Blazor Tab test must fail when the fix is reversed.** The existing test passes even with the Tab fix in
   `adapters/blazor/FdyMenu.razor.cs` / `freeday-blazor.js` reverted. Strengthen it: before pressing Tab, install
   `document.addEventListener('fdy-menu-close', (e) => { window.__tabPrevented = e.defaultPrevented; })` (document
   level, bubble phase, so it reads the final state after the wrapper's own listener ran) and assert
   `window.__tabPrevented === false` for a Tab close (the wrapper must let the enhancer's Tab close through). Keep the
   existing focus assertions.
2. **Blazor equal-value request.** New test: with the menu closed and the app holding `false`, hide/close it through
   the raw API from the harness (`FreedayMenu.open(root)` while .NET holds false is a request for a value the app
   does not hold; use `FreedayMenu.close(root)` while the app already holds `false` after first forcing it open with
   `FreedayMenu.open`) and assert the menu ends in the state the app holds (`hidden === true`, `aria-expanded="false"`
   on the trigger, and the harness's state text still reads closed). Read how `FdyMenu.razor.cs` handles a request
   equal to the held value before writing the assertion, and assert that documented behaviour.
3. **React held value read before `onOpenChange`.** In `onOpen` and `onClose`, read `latest.current.open` into a
   `const held: boolean` BEFORE calling `latest.current.onOpenChange(...)`, and use `held` in the `if` that follows.
   Today the code reads it after the call, which only works because React has not re-rendered yet. Comment the
   reason in one line.
4. **Mutation check** each test: revert the guarded behaviour locally (Blazor: let the wrapper `preventDefault` the
   Tab close; equal-value: skip the direct apply), see the test fail, restore. Record both in the report.

**Run:** `npm run test:blazor-server` (count +1), `npm run typecheck:react`, and
`node --test browser/menu-wrappers.mjs` with the CHROME_BIN prefix from Global Constraints. Every later expected
blazor-server count in this plan shifts by +1.

**NEXT-UP:** Task 9 removes the row "Uji `FdyMenu` Blazor ..." from `NEXT-UP.md` (it is done).

**Commit:** `test(menu): Blazor Tab and equal-request guards fail when reverted; React reads the held value first`

### Task 5: Resizer look knobs, the accent, and the pane resizer's stylesheet (`#150`, spec §9.1)

**Files:**
- Modify: `src/components/app-shell.css` (the comment ending at line 144, lines 146 to 148), `test/contrast.test.mjs` (after line 133, and inside `paletteFails`), `package.json` (`scripts.test:browser`), `COMPONENTS.md` (a new section after the shell section, and one sentence in the "Resizable sidebar" bullet)
- Create: `src/components/resizer.css`, `browser/resizer.mjs`, `browser/fixtures/vanilla-resizer.html`

**Interfaces:**
- Produces: the knobs `--fdy-resizer-color`, `--fdy-resizer-w`, `--fdy-resizer-band` (read with fallbacks, never defined by the kit outside `.fdy-resizer--accent`); the classes `.fdy-resizer`, `.fdy-resizer--resizing`, `.fdy-resizer--accent`; the attribute `data-fdy-resizer-edge` read by CSS.
- Consumes: nothing new. `src/freeday-app-shell.js` and `adapters/core/app-shell.js` are not touched.

**Existing assertions that change:** none. The shell's 4.1 look is now asserted by test 1 below, which passes before and after this task.

- [ ] **Step 1: Write the fixture**

Create `browser/fixtures/vanilla-resizer.html`. Tasks 6 and 8 reuse it, so it already carries the raw hooks the enhancer will read; until Task 6 they do nothing.

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>fixture: resizer look knobs and the raw pane resizer (#150)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>
  /* Colours are read the moment a class lands, so nothing may tween. */
  *, *::before, *::after { transition: none !important; }
  .split { display: flex; height: 160px; margin-bottom: 24px; border: var(--bw) solid var(--color-border); }
  .split--col { flex-direction: column; height: 360px; }
  .pane-main { flex: 1; min-width: 0; min-height: 0; }
  #p-left { width: var(--left-w, 300px); }
  #p-right { width: var(--right-w, 300px); }
  #p-top { height: var(--top-h, 150px); }
  #p-bottom { height: var(--bottom-h, 150px); }
</style>
</head>
<body>
  <div class="fdy-app" id="app" data-fdy-app data-fdy-app-resizable>
    <aside class="fdy-app__sidebar">
      <a class="fdy-app__brand" href="#" id="brand">Acme</a>
      <nav class="fdy-nav"><a class="fdy-nav__item" href="#one"><span class="fdy-nav__label">One</span></a></nav>
    </aside>
    <div class="fdy-app__content">
      <main class="fdy-app__main" id="main" tabindex="-1">
        <div class="split" id="s-left">
          <div class="pane-main">Chat</div>
          <div class="fdy-resizer" id="h-left" data-fdy-resizer aria-controls="p-left" data-fdy-resizer-edge="left"
               data-fdy-resizer-var="--left-w" data-fdy-resizer-min="200" data-fdy-resizer-max="400"></div>
          <aside id="p-left">Left-edge pane</aside>
        </div>
        <div class="split" id="s-right">
          <aside id="p-right">Right-edge pane</aside>
          <div class="fdy-resizer" id="h-right" data-fdy-resizer aria-controls="p-right" data-fdy-resizer-edge="right"
               data-fdy-resizer-var="--right-w" data-fdy-resizer-min="200" data-fdy-resizer-max="400"
               data-fdy-text-resize="Resize the list"></div>
          <div class="pane-main">Detail</div>
        </div>
        <div class="split split--col" id="s-top">
          <div class="pane-main">Editor</div>
          <div class="fdy-resizer" id="h-top" data-fdy-resizer aria-controls="p-top" data-fdy-resizer-edge="top"
               data-fdy-resizer-var="--top-h" data-fdy-resizer-min="100" data-fdy-resizer-max="300"
               aria-label="Resize the console"></div>
          <section id="p-top">Top-edge pane</section>
        </div>
        <div class="split split--col" id="s-bottom">
          <section id="p-bottom">Bottom-edge pane</section>
          <div class="fdy-resizer" id="h-bottom" data-fdy-resizer aria-controls="p-bottom" data-fdy-resizer-edge="bottom"
               data-fdy-resizer-var="--bottom-h" data-fdy-resizer-min="100" data-fdy-resizer-max="300"></div>
          <div class="pane-main">Rest</div>
        </div>
      </main>
    </div>
    <div class="fdy-app__backdrop"></div>
  </div>
<script>
  /* Every settled size, as [handle id, size]. */
  window.resizes = [];
  document.addEventListener('fdy-resize', function (e) { window.resizes.push([e.target.id, e.detail.size]); });
</script>
<script src="../../dist/freeday.js"></script>
<script>
  /* A colour or a length resolved the way the stylesheet resolves it, for comparing computed values. */
  window.resolved = function (token) {
    var probe = document.createElement('div');
    probe.style.background = 'var(' + token + ')';
    document.getElementById('main').appendChild(probe);
    var c = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return c;
  };
  window.resolvedWidth = function (expr) {
    var probe = document.createElement('div');
    probe.style.width = expr;
    document.getElementById('main').appendChild(probe);
    var w = getComputedStyle(probe).width;
    probe.remove();
    return w;
  };
  window.sizeOf = function (id) {
    var r = document.getElementById(id).getBoundingClientRect();
    return Math.round(/^p-(left|right)$/.test(id) ? r.width : r.height);
  };
</script>
</body>
</html>
```

- [ ] **Step 2: Write the failing look tests**

Create `browser/resizer.mjs`:

```js
/* Browser regression spec: the resizer look knobs and the pane resizer (#150). The shell handle and
 * .fdy-resizer read the same three knobs; with none set, the shell handle renders exactly as in
 * 4.1.0. Task 6 appends the raw enhancer's behaviour to this file. Run via `npm run test:browser`.
 * Auto-skips without Chrome. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-resizer.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const SHELL = '#app > .fdy-app__resizer';
const PANES = ['#h-left', '#h-right', '#h-top', '#h-bottom'];
const VERTICAL = new Set(['#h-left', '#h-right']);
const THEMES = ['light', 'dark'];
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const READY = `document.readyState === 'complete' && document.getElementById('app').dataset.fdyAppShellReady === '1'`;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));

const start = async (p) => {
  await p.setViewport(1200, 1400);
  await p.waitFor(READY);
};
const setTheme = (p, theme) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}')`);
/* The painted state without a pointer: the class a drag sets, on the shell root and on every pane handle. */
const paint = (p, on) => p.evalJS(`(() => {
  document.getElementById('app').classList.toggle('fdy-app--resizing', ${on});
  document.querySelectorAll('.fdy-resizer').forEach((h) => h.classList.toggle('fdy-resizer--resizing', ${on}));
  return true; })()`);
const look = (p, sel) => json(p, `(() => { const el = document.querySelector('${sel}');
  const a = getComputedStyle(el, '::after'); const b = getComputedStyle(el, '::before');
  return { line: a.backgroundColor, w: a.width, h: a.height, left: a.left, top: a.top,
           band: b.backgroundColor, bandW: b.width, bandH: b.height, cursor: getComputedStyle(el).cursor }; })()`);
/* The line's thickness and offset, along the axis the handle splits. */
const lineOf = (sel, l) => (sel === SHELL || VERTICAL.has(sel) ? { t: l.w, at: l.left } : { t: l.h, at: l.top });

test('the shell handle with no knob set renders as 4.1.0 in both themes', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const bw = await p.evalJS(`window.resolvedWidth('var(--bw)')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const rest = await look(p, SHELL);
      assert.deepEqual({ line: rest.line, band: rest.band }, { line: TRANSPARENT, band: TRANSPARENT }, theme);
      await paint(p, true);
      const on = await look(p, SHELL);
      assert.deepEqual({ line: on.line, w: on.w, left: on.left, band: on.band },
        { line: await p.evalJS(`window.resolved('--color-control-border')`), w: bw, left: `-${bw}`, band: TRANSPARENT }, theme);
      await paint(p, false);
    }
  });
});

test('a pane handle paints the default line on a transparent band, on the axis its edge names', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const bw = await p.evalJS(`window.resolvedWidth('var(--bw)')`);
    const hit = await p.evalJS(`window.resolvedWidth('calc(var(--space-1) * 2)')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const border = await p.evalJS(`window.resolved('--color-control-border')`);
      for (const sel of PANES) {
        const rest = await look(p, sel);
        assert.equal(rest.line, TRANSPARENT, `${sel} ${theme}`);
        assert.equal(rest.cursor, VERTICAL.has(sel) ? 'col-resize' : 'row-resize', sel);
        assert.equal(VERTICAL.has(sel) ? rest.bandW : rest.bandH, hit, `${sel} hit area`);
      }
      await paint(p, true);
      for (const sel of PANES) {
        const on = await look(p, sel);
        assert.deepEqual({ line: on.line, band: on.band, ...lineOf(sel, on) },
          { line: border, band: TRANSPARENT, t: bw, at: `-${bw}` }, `${sel} ${theme}`);
      }
      await paint(p, false);
    }
  });
});

test('fdy-resizer--accent on an ancestor paints both handles primary-strong over primary-soft', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.getElementById('app').classList.add('fdy-resizer--accent')`);
    await paint(p, true);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const want = { line: await p.evalJS(`window.resolved('--color-primary-strong')`), band: await p.evalJS(`window.resolved('--color-primary-soft')`) };
      for (const sel of [SHELL, ...PANES]) {
        const on = await look(p, sel);
        assert.deepEqual({ line: on.line, band: on.band }, want, `${sel} ${theme}`);
      }
    }
  });
});

test('a knob set on the root element restyles the shell handle and every pane handle', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`(() => { const s = document.documentElement.style;
      s.setProperty('--fdy-resizer-color', 'var(--color-danger-strong)');
      s.setProperty('--fdy-resizer-w', 'calc(var(--bw) * 3)');
      s.setProperty('--fdy-resizer-band', 'var(--color-danger-soft)'); return true; })()`);
    await paint(p, true);
    const t = await p.evalJS(`window.resolvedWidth('calc(var(--bw) * 3)')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const want = { line: await p.evalJS(`window.resolved('--color-danger-strong')`), band: await p.evalJS(`window.resolved('--color-danger-soft')`), t, at: `-${t}` };
      for (const sel of [SHELL, ...PANES]) {
        const on = await look(p, sel);
        assert.deepEqual({ line: on.line, band: on.band, ...lineOf(sel, on) }, want, `${sel} ${theme}`);
      }
    }
  });
});
```

Append ` browser/resizer.mjs` to the end of `scripts.test:browser` in `package.json`, after `browser/trigger-disabled.mjs` (Task 4).

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/resizer.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
```

Expected: `# tests 4`, `# pass 1`, `# fail 3`. The shell test passes already: it pins the 4.1.0 rendering this task must keep. The other three fail (no `.fdy-resizer` rules, and the shell ignores the knobs).

- [ ] **Step 3: Read the knobs on the shell handle**

`src/components/app-shell.css`, BEFORE:

```css
 * selected. The enhancer hides the handle while the nav is collapsed or floating. */
```

AFTER:

```css
 * selected. The enhancer hides the handle while the nav is collapsed or floating. The line, its
 * thickness and a band behind it read the look knobs shared with .fdy-resizer (resizer.css, #150);
 * with none set, the handle renders as it did in 4.1.0. */
```

BEFORE (lines 146 to 148):

```css
.fdy-app__resizer::before{content:"";position:absolute;top:0;bottom:0;left:calc(var(--space-1) * -1);right:calc(var(--space-1) * -1);}
.fdy-app__resizer::after{content:"";position:absolute;top:0;bottom:0;left:calc(var(--bw) * -1);width:var(--bw);background:transparent;transition:background var(--dur-fast) var(--ease-standard);}
.fdy-app__resizer:hover::after,.fdy-app__resizer:focus-visible::after,.fdy-app--resizing .fdy-app__resizer::after{background:var(--color-control-border);}
```

AFTER:

```css
.fdy-app__resizer::before{content:"";position:absolute;top:0;bottom:0;left:calc(var(--space-1) * -1);right:calc(var(--space-1) * -1);background:transparent;transition:background var(--dur-fast) var(--ease-standard);}
.fdy-app__resizer::after{content:"";position:absolute;top:0;bottom:0;left:calc(var(--fdy-resizer-w,var(--bw)) * -1);width:var(--fdy-resizer-w,var(--bw));background:transparent;transition:background var(--dur-fast) var(--ease-standard);}
.fdy-app__resizer:hover::after,.fdy-app__resizer:focus-visible::after,.fdy-app--resizing .fdy-app__resizer::after{background:var(--fdy-resizer-color,var(--color-control-border));}
.fdy-app__resizer:hover::before,.fdy-app__resizer:focus-visible::before,.fdy-app--resizing .fdy-app__resizer::before{background:var(--fdy-resizer-band,transparent);}
```

- [ ] **Step 4: Create `src/components/resizer.css`**

```css
/* Pane resizer (#150): a drag handle on any edge of a pane, driven by freeday-resizer.js or
 * FdyResizer. A zero-size flex or grid item beside the pane it resizes. ::before is the hit area,
 * --space-1 each side of the edge, and carries the focus ring and the band; ::after is the line, on
 * the far side of the edge as the shell handle draws it. data-fdy-resizer-edge sets the axis (left
 * and right split vertically, top and bottom horizontally), so the cursor is right before the
 * enhancer runs. The look knobs are shared with .fdy-app__resizer, so one setting restyles both:
 * --fdy-resizer-color (the line, default the control border), --fdy-resizer-w (its thickness,
 * default --bw) and --fdy-resizer-band (the band, default transparent). Both are painted on hover,
 * on focus and while a drag runs (--resizing). --accent sets the line to the primary ink over a
 * primary-soft band; it only sets inherited knobs, so it works on a handle or on any ancestor. */
.fdy-resizer{position:relative;flex:none;align-self:stretch;width:0;z-index:1;cursor:col-resize;touch-action:none;}
.fdy-resizer::before{content:"";position:absolute;top:0;bottom:0;left:calc(var(--space-1) * -1);right:calc(var(--space-1) * -1);background:transparent;transition:background var(--dur-fast) var(--ease-standard);}
.fdy-resizer::after{content:"";position:absolute;top:0;bottom:0;left:calc(var(--fdy-resizer-w,var(--bw)) * -1);width:var(--fdy-resizer-w,var(--bw));background:transparent;transition:background var(--dur-fast) var(--ease-standard);}
.fdy-resizer[data-fdy-resizer-edge="top"],.fdy-resizer[data-fdy-resizer-edge="bottom"]{width:auto;height:0;cursor:row-resize;}
.fdy-resizer[data-fdy-resizer-edge="top"]::before,.fdy-resizer[data-fdy-resizer-edge="bottom"]::before{left:0;right:0;top:calc(var(--space-1) * -1);bottom:calc(var(--space-1) * -1);}
.fdy-resizer[data-fdy-resizer-edge="top"]::after,.fdy-resizer[data-fdy-resizer-edge="bottom"]::after{left:0;right:0;bottom:auto;width:auto;top:calc(var(--fdy-resizer-w,var(--bw)) * -1);height:var(--fdy-resizer-w,var(--bw));}
.fdy-resizer:hover::after,.fdy-resizer:focus-visible::after,.fdy-resizer--resizing::after{background:var(--fdy-resizer-color,var(--color-control-border));}
.fdy-resizer:hover::before,.fdy-resizer:focus-visible::before,.fdy-resizer--resizing::before{background:var(--fdy-resizer-band,transparent);}
.fdy-resizer:focus-visible{outline:none;}
.fdy-resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--focus-ring);outline-offset:calc(var(--focus-ring-width) * -1);}
.fdy-resizer--resizing{-webkit-user-select:none;user-select:none;}
.fdy-resizer--accent{--fdy-resizer-color:var(--color-primary-strong);--fdy-resizer-band:var(--color-primary-soft);}
```

- [ ] **Step 5: Gate the accent line over its band**

The gate already holds `--color-primary-strong` over `--color-primary-soft` composited on `--color-surface`, `-2` and `-3` at 4.5:1, in `req` and in `paletteFails`. The one surface a handle sits on that it does not cover is the sidebar, `--color-surface-raised`. The line is a state indicator, so its floor is 3:1.

`test/contrast.test.mjs`, BEFORE:

```js
add('--color-control-border', '--color-surface-raised', AA_UI, 'shell resize hairline over the sidebar (#146)');
```

AFTER:

```js
add('--color-control-border', '--color-surface-raised', AA_UI, 'shell resize hairline over the sidebar (#146)');
/* The accent resizer (#150): its primary-strong line over its primary-soft band, on the sidebar. The
   band over the plain surfaces is the primary-strong on primary-soft loop above, at 4.5. */
add('--color-primary-strong', { soft: '--color-primary-soft', on: '--color-surface-raised' }, AA_UI, 'accent resizer line over its band on the sidebar (#150)');
```

Inside `paletteFails`, BEFORE:

```js
  check('--color-text-muted', { soft: '--color-primary-soft', on: '--color-surface' }, AA_TEXT, 'muted text on the current list row');
```

AFTER:

```js
  check('--color-text-muted', { soft: '--color-primary-soft', on: '--color-surface' }, AA_TEXT, 'muted text on the current list row');
  /* The accent resizer's line over its band on the sidebar (#150). The line is primary-strong, not
     primary: lime's light primary measures 2.98 over this band. */
  check('--color-primary-strong', { soft: '--color-primary-soft', on: '--color-surface-raised' }, AA_UI, 'accent resizer line over its band on the sidebar');
```

- [ ] **Step 6: Start the COMPONENTS section**

The stylesheet coverage test in `test/docs.test.mjs` needs `fdy-resizer` in `COMPONENTS.md` as soon as `resizer.css` exists. The heading carries no dash (the dash check allows one only in Props and Parameters headings). Insert before `## Standalone frame` (BEFORE):

```markdown
## Standalone frame <EMDASH> `.fdy-standalone`
```

AFTER:

````markdown
## Pane resizer: `.fdy-resizer` (`#150`)

A drag handle on any edge of a pane: a list beside a detail, an artifact panel beside a chat, a console
under an editor. It sits as a zero-size flex or grid item next to the pane it resizes, and draws an 8px
hit area around the edge.

```html
<div class="chat-split">                    <!-- display:flex; the panel reads var(--art-w, 420px) -->
  <section class="chat">…</section>
  <div class="fdy-resizer" data-fdy-resizer aria-controls="art"
       data-fdy-resizer-edge="left" data-fdy-resizer-var="--art-w"
       data-fdy-resizer-min="320" data-fdy-resizer-max="720"></div>
  <aside id="art" class="art" style="width:var(--art-w, 420px)">…</aside>
</div>
```

- **Edge.** `data-fdy-resizer-edge` names the pane edge the handle sits on. `left` and `right` make a
  vertical splitter (`col-resize`), `top` and `bottom` a horizontal one (`row-resize`). The stylesheet reads
  it, so the axis is right before any script runs.
- **Look.** Three knobs, read by `.fdy-resizer` and the shell's `.fdy-app__resizer` alike, so one setting
  restyles both: `--fdy-resizer-color` (the line, default `--color-control-border`), `--fdy-resizer-w` (its
  thickness, default `--bw`) and `--fdy-resizer-band` (a band behind it over the hit area, default
  `transparent`). Both are painted on hover, on focus and while a drag runs (`.fdy-resizer--resizing`).
- **Accent.** `.fdy-resizer--accent` paints the line in `--color-primary-strong` over a
  `--color-primary-soft` band. It only sets the knobs, which inherit, so put it on a handle, on `.fdy-app` for
  the shell handle, or on the root element for every handle on the page.

## Standalone frame <EMDASH> `.fdy-standalone`
````

In the shell section's "Resizable sidebar" bullet, BEFORE:

```markdown
  handle in the markup; setting the attribute later adds none.
```

AFTER:

```markdown
  handle in the markup; setting the attribute later adds none. Restyle the handle with the resizer look
  knobs or `.fdy-resizer--accent` (see Pane resizer), never by reaching into `.fdy-app__resizer::after`.
```

(The BEFORE line occurs once in `COMPONENTS.md`; check with `grep -c` before editing.)

- [ ] **Step 7: Run green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/resizer.mjs browser/shell-resize.mjs browser/shell-resize-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
node --test test/contrast.test.mjs test/docs.test.mjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```

Expected: every browser test passes (`resizer.mjs` 4 of 4, the two shell resize specs unchanged); the contrast and docs files pass.

- [ ] **Step 8: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/components/app-shell.css` | `background:var(--fdy-resizer-color,var(--color-control-border));` | `background:var(--color-control-border);` | `a knob set on the root element` |
| `src/components/app-shell.css` | `{background:var(--fdy-resizer-band,transparent);}` | `{background:var(--color-primary-soft);}` | `the shell handle with no knob set` |
| `src/components/app-shell.css` | `left:calc(var(--fdy-resizer-w,var(--bw)) * -1);width:var(--fdy-resizer-w,var(--bw))` | `left:calc(var(--bw) * -1);width:var(--bw)` | `a knob set on the root element` |
| `src/components/resizer.css` | `--fdy-resizer-color:var(--color-primary-strong);` | `--fdy-resizer-color:var(--color-primary);` | `fdy-resizer--accent on an ancestor` |
| `src/components/resizer.css` | `width:auto;height:0;cursor:row-resize;` | `width:auto;height:0;` | `a pane handle paints the default line` |
| `src/components/resizer.css` | `top:calc(var(--fdy-resizer-w,var(--bw)) * -1);height:var(--fdy-resizer-w,var(--bw));` | `top:0;height:var(--fdy-resizer-w,var(--bw));` | `a pane handle paints the default line` |
| `test/contrast.test.mjs` | `check('--color-primary-strong', { soft: '--color-primary-soft', on: '--color-surface-raised' }` | `check('--color-primary', { soft: '--color-primary-soft', on: '--color-surface-raised' }` | `node --test test/contrast.test.mjs`: the palette test fails naming `lime` (light), which proves the gate refuses the colour the spec first named |

The last row mutates the test's own data, not the stylesheet: it shows the gate would have caught `--color-primary` as the accent line.

- [ ] **Step 9: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 232`; blazor-server `# pass 19`; `typecheck-clean`; full browser `# tests 844`, `# pass 844`, `# fail 0`, `# skipped 0`; `total files: 248`; privacy grep empty.

- [ ] **Step 10: Commit**

```bash
cd "<repo>"
git add src/components/app-shell.css src/components/resizer.css dist/freeday.css dist/freeday.bundle.css test/contrast.test.mjs browser/resizer.mjs browser/fixtures/vanilla-resizer.html package.json COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(resizer): look knobs, an accent, and the pane resizer stylesheet (#150)

--fdy-resizer-color, --fdy-resizer-w and --fdy-resizer-band restyle
the line, its thickness and a band behind it. The shell handle reads
them with fallbacks, so with none set it renders as in 4.1.0.
.fdy-resizer is a zero-size handle for any pane edge, with its axis
taken from data-fdy-resizer-edge. .fdy-resizer--accent paints a
primary-strong line over a primary-soft band, and the contrast gate now
holds that line at 3:1 on the sidebar under every palette and neutral.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 6: The raw pane resizer enhancer, `freeday-resizer.js` (`#150`, spec §9.2)

**Files:**
- Create: `src/freeday-resizer.js` (copied by the build to `dist/freeday-resizer.js` and concatenated into `dist/freeday.js`)
- Modify: `src/freeday-unhydrated.js` (one `HOOKS` row), `test/docs.test.mjs` (the enhancer strings snapshot), `browser/resizer.mjs` (append 7 tests), `COMPONENTS.md` (the Pane resizer section)

**Interfaces:**
- Produces: `window.FreedayResizer = { init(root?), initAll(root?), setSize(handle, px) }`; the ready flag `data-fdy-resizer-ready`; the bubbling event `fdy-resize` with `detail { size: number | null }`; `handle._fdyResizer.setSize(px)` (internal, read by `FreedayResizer.setSize`).
- Consumes: the markup and CSS of Task 5.

**Existing assertions that change:** `test/docs.test.mjs`, `the enhancers ship exactly these strings (#006)`: the snapshot gains `'freeday-resizer.js': { resize: 'Resize panel' }`. Nothing else moves; the registry tests (`un-hydrated warning table`, `exposes initAll`, `skips a data-fdy-ignore subtree before it stamps`) pass because the new file follows the contract.

- [ ] **Step 1: Append the failing behaviour tests**

Append to `browser/resizer.mjs`:

```js

/* ---- The raw enhancer (Task 6). Drags, keys and double-clicks are trusted CDP input. ---- */

const HANDLES = { left: '#h-left', right: '#h-right', top: '#h-top', bottom: '#h-bottom' };
const PANE = { left: 'p-left', right: 'p-right', top: 'p-top', bottom: 'p-bottom' };
const SPLIT = { left: 's-left', right: 's-right', top: 's-top', bottom: 's-bottom' };
const PROP = { left: '--left-w', right: '--right-w', top: '--top-h', bottom: '--bottom-h' };
const ENHANCED = `${READY} && [...document.querySelectorAll('[data-fdy-resizer]')].every((h) => h.dataset.fdyResizerReady === '1')`;
const begin = async (p) => {
  await p.setViewport(1200, 1400);
  await p.waitFor(ENHANCED);
};
const sizeOf = (p, edge) => p.evalJS(`window.sizeOf('${PANE[edge]}')`);
const written = (p, edge) => p.evalJS(`document.getElementById('${SPLIT[edge]}').style.getPropertyValue('${PROP[edge]}')`);
const focusHandle = (p, edge) => p.evalJS(`document.querySelector('${HANDLES[edge]}').focus()`);
/* A real double-click: two press/release pairs at one point, clickCount 1 then 2. */
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};

test('init turns each handle into a labelled separator with its bounds and size', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const a = await json(p, `['#h-left', '#h-right', '#h-top', '#h-bottom'].map((s) => { const h = document.querySelector(s);
      return [h.getAttribute('role'), h.getAttribute('tabindex'), h.getAttribute('aria-orientation'),
              h.getAttribute('aria-valuemin'), h.getAttribute('aria-valuemax'), h.getAttribute('aria-valuenow'), h.getAttribute('aria-label')]; })`);
    assert.deepEqual(a, [
      ['separator', '0', 'vertical', '200', '400', '300', 'Resize panel'],
      ['separator', '0', 'vertical', '200', '400', '300', 'Resize the list'],
      ['separator', '0', 'horizontal', '100', '300', '150', 'Resize the console'],
      ['separator', '0', 'horizontal', '100', '300', '150', 'Resize panel'],
    ]);
    assert.equal(await p.axName('#h-right'), 'Resize the list');
    assert.equal(await p.evalJS(`window.FreedayResizer.init === window.FreedayResizer.initAll`), true);
    /* A second init binds nothing twice: one key press still reports once. */
    await p.evalJS(`window.FreedayResizer.init(document)`);
    await focusHandle(p, 'left');
    await p.pressKey('ArrowLeft');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 316]]);
  });
});

test('a drag on each edge grows the pane away from the handle, writes the property on the parent, and reports once', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const away = { left: [-50, 0], right: [50, 0], top: [0, -50], bottom: [0, 50] };
    const want = { left: 350, right: 350, top: 200, bottom: 200 };
    for (const edge of ['left', 'right', 'top', 'bottom']) {
      const { x, y } = await p.centerXY(HANDLES[edge]);
      await p.dragFromTo(x, y, x + away[edge][0], y + away[edge][1], async () => {
        assert.equal(await p.evalJS(`document.querySelector('${HANDLES[edge]}').classList.contains('fdy-resizer--resizing')`), true, edge);
      });
      assert.equal(await sizeOf(p, edge), want[edge], edge);
      assert.equal(await written(p, edge), `${want[edge]}px`, edge);
      assert.equal(await p.evalJS(`document.querySelector('${HANDLES[edge]}').getAttribute('aria-valuenow')`), String(want[edge]), edge);
      assert.equal(await p.evalJS(`document.querySelector('${HANDLES[edge]}').classList.contains('fdy-resizer--resizing')`), false, edge);
    }
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 350], ['h-right', 350], ['h-top', 200], ['h-bottom', 200]]);
    /* A press and release without a move reports nothing. */
    const { x, y } = await p.centerXY(HANDLES.left);
    await p.dragFromTo(x, y, x, y);
    assert.equal(await json(p, 'window.resizes.length'), 4);
  });
});

test('the axis arrows step 16px, Home and End go to the bounds, and only a change reports', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    await focusHandle(p, 'left');
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'Home', 'End']) await p.pressKey(key);
    await focusHandle(p, 'bottom');
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'End', 'End']) await p.pressKey(key);
    assert.deepEqual(await json(p, 'window.resizes'), [
      ['h-left', 316], ['h-left', 300], ['h-left', 200], ['h-left', 400],
      ['h-bottom', 166], ['h-bottom', 150], ['h-bottom', 300],
    ]);
    assert.equal(await sizeOf(p, 'left'), 400);
    assert.equal(await sizeOf(p, 'bottom'), 300);
  });
});

test('a double-click removes the property and reports null, and reports nothing when none was set', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    let { x, y } = await p.centerXY(HANDLES.left);
    await p.dragFromTo(x, y, x - 50, y);
    ({ x, y } = await p.centerXY(HANDLES.left));
    await dblClickAt(p, x, y);
    await p.waitFor(`window.resizes.length === 2`);
    assert.equal(await written(p, 'left'), '');
    assert.equal(await sizeOf(p, 'left'), 300);
    ({ x, y } = await p.centerXY(HANDLES.left));
    await dblClickAt(p, x, y);
    await p.evalJS('new Promise((r) => setTimeout(r, 200))');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 350], ['h-left', null]]);
  });
});

test('a changed data-fdy-resizer-max applies without re-init, and the ARIA values follow', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    await p.evalJS(`document.getElementById('h-left').setAttribute('data-fdy-resizer-max', '320')`);
    await p.waitFor(`document.getElementById('h-left').getAttribute('aria-valuemax') === '320'`);
    const { x, y } = await p.centerXY(HANDLES.left);
    await p.dragFromTo(x, y, x - 200, y);
    assert.equal(await sizeOf(p, 'left'), 320);
    assert.equal(await p.evalJS(`document.getElementById('h-left').getAttribute('aria-valuenow')`), '320');
    await focusHandle(p, 'left');
    await p.pressKey('Home');
    assert.equal(await sizeOf(p, 'left'), 200);
    await p.pressKey('End');
    /* A drag that cannot take the pane past its bound changes nothing, so it reports nothing. */
    const again = await p.centerXY(HANDLES.left);
    await p.dragFromTo(again.x, again.y, again.x - 100, again.y);
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 320], ['h-left', 200], ['h-left', 320]]);
  });
});

test('init throws a TypeError naming the attribute when a handle is misconfigured', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const initError = (attrs) => p.evalJS(`(() => {
      const box = document.createElement('div');
      box.innerHTML = '<div id="h-bad" data-fdy-resizer ${attrs}></div><div id="p-bad"></div>';
      document.getElementById('main').appendChild(box);
      try { window.FreedayResizer.init(box); return 'no error'; }
      catch (e) { return e.constructor.name + ': ' + e.message; }
      finally { box.remove(); } })()`);
    const ok = `aria-controls="p-bad" data-fdy-resizer-edge="left" data-fdy-resizer-var="--bad-w"`;
    assert.match(await initError(ok.replace('p-bad', 'nope')), /^TypeError: .*aria-controls="nope" names no element/);
    assert.match(await initError(ok.replace('"left"', '"middle"')), /^TypeError: .*data-fdy-resizer-edge .*"middle"/);
    assert.match(await initError(ok.replace('--bad-w', 'bad-w')), /^TypeError: .*data-fdy-resizer-var .*"bad-w"/);
    assert.equal(await initError(ok), 'no error');
  });
});

test('FreedayResizer.setSize clamps and writes a number, removes the property for null, and reports nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const set = (v) => p.evalJS(`(() => { try { window.FreedayResizer.setSize(document.getElementById('h-left'), ${v}); return 'ok'; }
      catch (e) { return e.constructor.name; } })()`);
    assert.equal(await set('250'), 'ok');
    assert.deepEqual([await sizeOf(p, 'left'), await p.evalJS(`document.getElementById('h-left').getAttribute('aria-valuenow')`)], [250, '250']);
    assert.equal(await set('999'), 'ok');
    assert.equal(await sizeOf(p, 'left'), 400);
    assert.equal(await set('null'), 'ok');
    assert.deepEqual([await written(p, 'left'), await sizeOf(p, 'left')], ['', 300]);
    assert.equal(await set(`'300'`), 'TypeError');
    assert.equal(await set('NaN'), 'TypeError');
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});
```

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/resizer.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
```

Expected: `# tests 11`, `# pass 4`, `# fail 7`: the four look tests of Task 5 pass, and every new test fails (no handle ever gets its ready flag).

- [ ] **Step 2: Write the enhancer**

Create `src/freeday-resizer.js`:

```js
/* Freeday, pane resizer enhancer (optional, zero-dependency, #150).
 * A drag handle on any edge of a pane, with the shell handle's rules (WAI-ARIA APG window splitter).
 * Auto-inits [data-fdy-resizer].
 *
 * Markup: <div class="fdy-resizer" data-fdy-resizer aria-controls="art" data-fdy-resizer-edge="left"
 *   data-fdy-resizer-var="--art-w" data-fdy-resizer-min="320" data-fdy-resizer-max="720"></div>
 *
 * The handle sits beside the pane it resizes. data-fdy-resizer-edge names the pane edge it sits on:
 * left and right split vertically, top and bottom horizontally. The size is written, in px, as the
 * custom property data-fdy-resizer-var names, on the handle's PARENT, which both the container and the
 * pane can read; the pane's CSS gives the default as the property's fallback. The current size is the
 * pane's border box. The bounds (default 192 and 480, the shell's) are read on every use, so the app
 * can change them without re-init.
 *
 * A drag writes on every move. The arrows of the splitter's axis step 16px, and the pane grows when
 * the handle moves away from it (for `left`, ArrowLeft grows it). Home goes to the minimum, End to the
 * maximum, a double-click removes the property. Enter is left alone. A bubbling `fdy-resize`
 * (detail {size}, null after a reset) reports a size once it settles: each key that changed it, the
 * end of a drag that changed it, a reset that removed a property. Never per pointer move.
 *
 * A handle whose aria-controls names no element, whose edge is not one of the four, or whose property
 * does not start with -- throws a TypeError at init: a handle that silently does nothing is the bug
 * #150 reported.
 *
 * API: window.FreedayResizer.init(root?) for late markup (initAll is the same scan), and
 * setSize(handle, px): a finite number is clamped and written, null removes the property, anything
 * else throws a TypeError. setSize reports nothing. */
(function () {
  'use strict';

  var SIZE_MIN = 192;
  var SIZE_MAX = 480;
  var STEP = 16;
  /* Which axis each edge splits, and the arrow that moves the handle away from the pane. */
  var EDGES = { left: 'vertical', right: 'vertical', top: 'horizontal', bottom: 'horizontal' };
  var GROW = { left: 'ArrowLeft', right: 'ArrowRight', top: 'ArrowUp', bottom: 'ArrowDown' };
  var SHRINK = { left: 'ArrowRight', right: 'ArrowLeft', top: 'ArrowDown', bottom: 'ArrowUp' };

  /* User-facing strings, English by default and overridable per handle with data-fdy-text-<key>,
     like every enhancer string. */
  var TEXT = {
    resize: 'Resize panel'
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

  /* One guard for the public and the per-handle setSize: a stored size is a finite number or null. */
  function assertSize(px) {
    if (px !== null && (typeof px !== 'number' || !isFinite(px))) {
      throw new TypeError('FreedayResizer.setSize: px must be a finite number or null, got ' + String(px));
    }
  }

  /* The handle's configuration, checked once, before the handle is stamped. */
  function config(handle) {
    var paneId = handle.getAttribute('aria-controls');
    var pane = paneId ? document.getElementById(paneId) : null;
    if (!pane) {
      throw new TypeError('FreedayResizer: aria-controls="' + String(paneId) + '" names no element; it must be the id of the pane the handle resizes.');
    }
    var edge = handle.getAttribute('data-fdy-resizer-edge');
    if (!Object.prototype.hasOwnProperty.call(EDGES, edge)) {
      throw new TypeError('FreedayResizer: data-fdy-resizer-edge must be left, right, top or bottom, got "' + String(edge) + '".');
    }
    var prop = handle.getAttribute('data-fdy-resizer-var');
    if (!prop || prop.indexOf('--') !== 0) {
      throw new TypeError('FreedayResizer: data-fdy-resizer-var must name a custom property starting with --, got "' + String(prop) + '".');
    }
    return { pane: pane, edge: edge, prop: prop, vertical: EDGES[edge] === 'vertical' };
  }

  function initHandle(handle) {
    if (handle.dataset.fdyResizerReady === '1') return;
    if (handle.closest('[data-fdy-ignore]')) return;
    var c = config(handle);
    handle.dataset.fdyResizerReady = '1';
    var parent = handle.parentElement;

    handle.setAttribute('role', 'separator');
    handle.setAttribute('tabindex', '0');
    handle.setAttribute('aria-orientation', c.vertical ? 'vertical' : 'horizontal');
    if (!handle.hasAttribute('aria-label') && !handle.hasAttribute('aria-labelledby')) {
      handle.setAttribute('aria-label', textOf(handle, 'resize'));
    }

    function bound(name, fallback) {
      var n = parseInt(handle.getAttribute('data-fdy-resizer-' + name), 10);
      return n > 0 ? n : fallback;
    }
    function clamp(px) {
      return Math.min(bound('max', SIZE_MAX), Math.max(bound('min', SIZE_MIN), Math.round(px)));
    }
    function size() {
      var r = c.pane.getBoundingClientRect();
      return Math.round(c.vertical ? r.width : r.height);
    }
    function sync() {
      handle.setAttribute('aria-valuemin', String(bound('min', SIZE_MIN)));
      handle.setAttribute('aria-valuemax', String(bound('max', SIZE_MAX)));
      handle.setAttribute('aria-valuenow', String(size()));
    }
    function write(px) {
      if (px === null) parent.style.removeProperty(c.prop);
      else parent.style.setProperty(c.prop, px + 'px');
      sync();
    }
    function report(value) {
      handle.dispatchEvent(new CustomEvent('fdy-resize', { bubbles: true, detail: { size: value } }));
    }
    /* How much the pane grows for a pointer move of (dx, dy): it grows as the handle moves away. */
    function growth(dx, dy) {
      if (c.edge === 'left') return -dx;
      if (c.edge === 'right') return dx;
      if (c.edge === 'top') return -dy;
      return dy;
    }

    /* A drag writes the size on every move and reports once, on release, if it changed. */
    var drag = null;
    handle.addEventListener('pointerdown', function (e) {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      /* The start size is read once here, so a move only does arithmetic. */
      var from = size();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: from, moved: false };
      handle.classList.add('fdy-resizer--resizing');
    });
    handle.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.moved = true;
      var px = clamp(drag.from + growth(e.clientX - drag.x, e.clientY - drag.y));
      parent.style.setProperty(c.prop, px + 'px');
      handle.setAttribute('aria-valuenow', String(px));
    });
    function endDrag() {
      var d = drag;
      drag = null;
      handle.classList.remove('fdy-resizer--resizing');
      if (!d || !d.moved) return;
      var settled = size();
      handle.setAttribute('aria-valuenow', String(settled));
      if (settled !== d.from) report(settled);
    }
    function endOwnDrag(e) { if (drag && e.pointerId === drag.id) endDrag(); }
    handle.addEventListener('pointerup', endOwnDrag);
    handle.addEventListener('pointercancel', endOwnDrag);
    /* Capture can be lost without a pointerup: the handle removed or hidden, or the browser
       releasing it. Without this the handle would stay in --resizing. */
    handle.addEventListener('lostpointercapture', endOwnDrag);

    handle.addEventListener('keydown', function (e) {
      var before = size();
      var next;
      if (e.key === GROW[c.edge]) next = before + STEP;
      else if (e.key === SHRINK[c.edge]) next = before - STEP;
      else if (e.key === 'Home') next = bound('min', SIZE_MIN);
      else if (e.key === 'End') next = bound('max', SIZE_MAX);
      else return;
      e.preventDefault();
      write(clamp(next));
      var after = size();
      if (after !== before) report(after);
    });
    handle.addEventListener('dblclick', function () {
      var overridden = parent.style.getPropertyValue(c.prop) !== '';
      write(null);
      if (overridden) report(null);
    });

    /* The bounds are read on every use; this keeps their ARIA copy in step when the app changes them. */
    new MutationObserver(sync).observe(handle, { attributes: true, attributeFilter: ['data-fdy-resizer-min', 'data-fdy-resizer-max'] });

    handle._fdyResizer = {
      /* Apply a stored size: null goes back to the stylesheet's default, a number is clamped. */
      setSize: function (px) {
        assertSize(px);
        write(px === null ? null : clamp(px));
      },
    };
    sync();
  }

  function initAll(context) {
    var ctx = context || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON
       the handle. */
    if (ctx.matches && ctx.matches('[data-fdy-resizer]')) initHandle(ctx);
    Array.prototype.forEach.call(ctx.querySelectorAll('[data-fdy-resizer]'), initHandle);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayResizer = {
    init: initAll,
    initAll: initAll,
    /* The pane size in px, or null for the stylesheet's default. An un-initialised handle is a
       no-op, as FreedayAppShell.setWidth is for a root: a host may race the enhancer on first render. */
    setSize: function (handle, px) {
      assertSize(px);
      if (handle && handle._fdyResizer) handle._fdyResizer.setSize(px);
    },
  };
})();
```

- [ ] **Step 3: Register the hook**

`src/freeday-unhydrated.js`, BEFORE:

```js
    ['[data-fdy-rating]', 'fdyRatingReady', 'FreedayRating'],
```

AFTER:

```js
    ['[data-fdy-rating]', 'fdyRatingReady', 'FreedayRating'],
    ['[data-fdy-resizer]', 'fdyResizerReady', 'FreedayResizer'],
```

`test/docs.test.mjs`, in `the enhancers ship exactly these strings (#006)`, BEFORE:

```js
    'freeday-app-shell.js': {
      resize: 'Resize navigation',
    },
```

AFTER:

```js
    'freeday-app-shell.js': {
      resize: 'Resize navigation',
    },
    'freeday-resizer.js': {
      resize: 'Resize panel',
    },
```

- [ ] **Step 4: Document the behaviour**

`COMPONENTS.md`, in the Pane resizer section, BEFORE:

```markdown
  the shell handle, or on the root element for every handle on the page.

## Standalone frame <EMDASH> `.fdy-standalone`
```

AFTER:

```markdown
  the shell handle, or on the root element for every handle on the page.
- **Size.** `freeday-resizer.js` writes the custom property named in `data-fdy-resizer-var` (it must start
  with `--`) on the handle's parent, in px. The parent is the element both the container and the pane can
  read; give the default size as the property's fallback in the pane's CSS. The current size is the border
  box of the pane `aria-controls` names: its width for `left` and `right`, its height for `top` and
  `bottom`.
- **Bounds.** `data-fdy-resizer-min` and `data-fdy-resizer-max` in px, default 192 and 480. They are read on
  every use, so change them whenever you like; the ARIA values follow.
- **Input.** A drag writes the size on every move. The arrow keys of the splitter's axis move the handle
  16px, and the pane grows when the handle moves away from it: on a `left` handle ArrowLeft grows the pane,
  on a `bottom` handle ArrowDown does. Home goes to the minimum, End to the maximum, and a double-click
  removes the property, which gives the stylesheet's default back. Enter does nothing.
- **Event.** A bubbling `fdy-resize` on the handle, `detail {size}` (`null` after a reset), reports a size
  once it settles: a key that changed it, the end of a drag that changed it, or a reset that removed a
  property. It never fires per pointer move. The kit stores nothing: keep the size and hand it back with
  `FreedayResizer.setSize(handle, px)`, which clamps a number, removes the property for `null`, throws a
  `TypeError` for anything else, and reports nothing.
- **ARIA.** The enhancer sets `role="separator"`, `tabindex="0"`, `aria-orientation`, `aria-valuemin`,
  `aria-valuemax` and `aria-valuenow`. A handle without `aria-label` or `aria-labelledby` is named
  `Resize panel`; `data-fdy-text-resize` on the handle changes that.
- **Errors.** Init throws a `TypeError` naming the attribute when `aria-controls` names no element, the edge
  is not one of the four, or the property does not start with `--`.
- **Late markup.** `FreedayResizer.init(root)` binds every `[data-fdy-resizer]` inside `root` (and `root`
  itself) once, marking each `data-fdy-resizer-ready`.

## Standalone frame <EMDASH> `.fdy-standalone`
```

- [ ] **Step 5: Run green**

```bash
cd "<repo>"
node tokens/build.mjs
for f in src/freeday-*.js; do cmp -s "$f" "dist/${f#src/}" || echo "DIFF $f"; done; echo js-checked
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/resizer.mjs browser/shell-resize.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
node --test test/docs.test.mjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```

Expected: `js-checked` only; `resizer.mjs` 11 of 11 and `shell-resize.mjs` unchanged, all passing; `docs.test.mjs` passes.

- [ ] **Step 6: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `src/freeday-resizer.js` | `if (c.edge === 'left') return -dx;` | `if (c.edge === 'left') return dx;` | `a drag on each edge` |
| `src/freeday-resizer.js` | `if (c.edge === 'top') return -dy;` | `if (c.edge === 'top') return dy;` | `a drag on each edge` |
| `src/freeday-resizer.js` | `if (settled !== d.from) report(settled);` | `report(settled);` | `a changed data-fdy-resizer-max applies` (the drag held at the bound reports) |
| `src/freeday-resizer.js` | `      if (after !== before) report(after);` | `      report(after);` | `the axis arrows step 16px` |
| `src/freeday-resizer.js` | `if (overridden) report(null);` | `report(null);` | `a double-click removes the property` |
| `src/freeday-resizer.js` | `new MutationObserver(sync).observe(` | `new MutationObserver(function () {}).observe(` | `a changed data-fdy-resizer-max applies` |
| `src/freeday-resizer.js` | `if (!prop \|\| prop.indexOf('--') !== 0) {` | `if (!prop) {` | `init throws a TypeError naming the attribute` |
| `src/freeday-resizer.js` | `write(px === null ? null : clamp(px));` | `write(px);` | `FreedayResizer.setSize clamps` |
| `src/freeday-resizer.js` | `if (handle.dataset.fdyResizerReady === '1') return;` | (empty) | `init turns each handle into a labelled separator` (a second init binds twice, so one key reports twice) |
| `src/freeday-unhydrated.js` | `    ['[data-fdy-resizer]', 'fdyResizerReady', 'FreedayResizer'],` | (empty) | `node --test test/docs.test.mjs`: `every hook flag an enhancer stamps is in the un-hydrated warning table` |

The `\|` in the seventh row is the Markdown escape of `|`: the mutation text is `if (!prop || prop.indexOf('--') !== 0) {`.

- [ ] **Step 7: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 232`; blazor-server `# pass 19`; `typecheck-clean`; full browser `# tests 851`, `# pass 851`, `# fail 0`, `# skipped 0`; `total files: 249`; privacy grep empty.

- [ ] **Step 8: Commit**

```bash
cd "<repo>"
git add src/freeday-resizer.js src/freeday-unhydrated.js dist/freeday-resizer.js dist/freeday-unhydrated.js dist/freeday.js test/docs.test.mjs browser/resizer.mjs COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(resizer): freeday-resizer.js, a resize handle for any pane edge (#150)

A [data-fdy-resizer] handle resizes the pane its aria-controls names
by writing the custom property in data-fdy-resizer-var on its parent.
It follows the shell handle's rules: a drag, the arrows of its axis in
16px steps, Home and End to the bounds, a double-click to reset, and
one bubbling fdy-resize when the size settles. The bounds are read on
every use. A handle with a missing pane, an unknown edge or a property
without -- throws a TypeError at init. FreedayResizer.setSize applies a
stored size.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 7: Blazor `FdyResizer` over the enhancer (`#150`, spec §9.3)

**Files:**
- Create: `adapters/blazor/FdyResizerEdge.cs`, `adapters/blazor/FdyResizer.razor`, `adapters/blazor/FdyResizer.razor.cs`, `test/blazor/FdyResizerTests.cs`
- Modify: `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` (append 1 test), `COMPONENTS.md` (a typed wrapper subsection with the Parameters table)

**Interfaces:**
- Produces: `enum FdyResizerEdge { Left = 1, Right, Top, Bottom }`; component `FdyResizer` with `Controls` (`string`, required), `Edge` (`FdyResizerEdge`, required), `Property` (`string`, required), `Min` (`int`, 192), `Max` (`int`, 480), `Size` (`int?`), `SizeChanged` (`EventCallback<int?>`), `Label` (`string`, `"Resize panel"`), `Accent` (`bool`); the nested record `FdyResizer.ResizeDetail(int? Size)`.
- Consumes: `FreedayResizer.init`, `FreedayResizer.setSize`, the `fdy-resize` event (Task 6) through the base class's `SubscribeAsync`; no change to `freeday-blazor.js` (Decision 13).

**Why Blazor comes before Vue and React:** spec question 14.

**Existing assertions that change:** none.

- [ ] **Step 1: Write the failing bUnit tests**

Create `test/blazor/FdyResizerTests.cs`:

```cs
using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using Xunit;

namespace Freeday.Blazor.Tests;

public class FdyResizerTests : BunitContext
{
    public FdyResizerTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.on", _ => true).SetResult(3);
    }

    private IRenderedComponent<FdyResizer> RenderHandle(int? size, Action<int?> onSize) => Render<FdyResizer>(p => p
        .Add(x => x.Controls, "art")
        .Add(x => x.Edge, FdyResizerEdge.Left)
        .Add(x => x.Property, "--art-w")
        .Add(x => x.Min, 320)
        .Add(x => x.Max, 720)
        .Add(x => x.Size, size)
        .Add(x => x.SizeChanged, EventCallback.Factory.Create<int?>(this, onSize)));

    [Fact]
    public void Renders_the_raw_hook_with_its_attributes()
    {
        var handle = RenderHandle(null, _ => { }).Find("div");
        Assert.True(handle.HasAttribute("data-fdy-resizer"));
        Assert.Equal("fdy-resizer", handle.GetAttribute("class"));
        Assert.Equal("art", handle.GetAttribute("aria-controls"));
        Assert.Equal("left", handle.GetAttribute("data-fdy-resizer-edge"));
        Assert.Equal("--art-w", handle.GetAttribute("data-fdy-resizer-var"));
        Assert.Equal("320", handle.GetAttribute("data-fdy-resizer-min"));
        Assert.Equal("720", handle.GetAttribute("data-fdy-resizer-max"));
        Assert.Equal("Resize panel", handle.GetAttribute("aria-label"));
    }

    [Fact]
    public void Accent_Label_and_Edge_reach_the_markup()
    {
        var handle = Render<FdyResizer>(p => p
            .Add(x => x.Controls, "console")
            .Add(x => x.Edge, FdyResizerEdge.Bottom)
            .Add(x => x.Property, "--console-h")
            .Add(x => x.Label, "Resize the console")
            .Add(x => x.Accent, true)).Find("div");
        Assert.Equal("fdy-resizer fdy-resizer--accent", handle.GetAttribute("class"));
        Assert.Equal("bottom", handle.GetAttribute("data-fdy-resizer-edge"));
        Assert.Equal("Resize the console", handle.GetAttribute("aria-label"));
        Assert.Equal("192", handle.GetAttribute("data-fdy-resizer-min"));
        Assert.Equal("480", handle.GetAttribute("data-fdy-resizer-max"));
    }

    [Fact]
    public void Binds_the_enhancer_then_subscribes_to_fdy_resize_and_pushes_no_size_when_none_is_set()
    {
        RenderHandle(null, _ => { });
        var ids = JSInterop.Invocations.Select(i => i.Identifier).ToList();
        Assert.True(ids.IndexOf("FreedayResizer.init") < ids.IndexOf("FreedayBlazor.on"));
        var on = Assert.Single(JSInterop.Invocations["FreedayBlazor.on"]);
        Assert.Equal("fdy-resize", on.Arguments[1]);
        Assert.Equal("OnResized", on.Arguments[3]);
        Assert.Empty(JSInterop.Invocations["FreedayResizer.setSize"]);
    }

    [Fact]
    public void A_stored_Size_is_clamped_pushed_down_and_the_clamped_value_reported()
    {
        var reported = new List<int?>();
        RenderHandle(900, reported.Add);
        Assert.Equal(720, Assert.Single(JSInterop.Invocations["FreedayResizer.setSize"]).Arguments[1]);
        Assert.Equal(new int?[] { 720 }, reported);

        var inBounds = new List<int?>();
        RenderHandle(400, inBounds.Add);
        Assert.Contains(JSInterop.Invocations["FreedayResizer.setSize"], i => Equals(i.Arguments[1], 400));
        Assert.Empty(inBounds);
    }

    [Fact]
    public async Task OnResized_raises_SizeChanged_and_the_echoed_Size_is_not_pushed_back()
    {
        var reported = new List<int?>();
        var cut = RenderHandle(null, reported.Add);
        await cut.InvokeAsync(() => cut.Instance.OnResized(new FdyResizer.ResizeDetail(500)));
        cut.Render(p => p.Add(x => x.Size, 500));
        Assert.Empty(JSInterop.Invocations["FreedayResizer.setSize"]);
        await cut.InvokeAsync(() => cut.Instance.OnResized(new FdyResizer.ResizeDetail(null)));
        Assert.Equal(new int?[] { 500, null }, reported);
        cut.Render(p => p.Add(x => x.Size, 600));
        Assert.Equal(600, Assert.Single(JSInterop.Invocations["FreedayResizer.setSize"]).Arguments[1]);
    }

    [Fact]
    public void A_missing_or_invalid_parameter_throws_naming_it()
    {
        var noControls = Record.Exception(() => Render<FdyResizer>(p => p.Add(x => x.Edge, FdyResizerEdge.Left).Add(x => x.Property, "--w")));
        var noEdge = Record.Exception(() => Render<FdyResizer>(p => p.Add(x => x.Controls, "art").Add(x => x.Property, "--w")));
        var badProperty = Record.Exception(() => Render<FdyResizer>(p => p.Add(x => x.Controls, "art").Add(x => x.Edge, FdyResizerEdge.Top).Add(x => x.Property, "art-w")));
        foreach (var (ex, name) in new[] { (noControls, "Controls"), (noEdge, "Edge"), (badProperty, "Property") })
        {
            Assert.NotNull(ex);
            Assert.Contains("System.ArgumentException", ex!.ToString());
            Assert.Contains($"FdyResizer: {name} ", ex.ToString());
        }
    }
}
```

```bash
cd "<repo>"
npm run test:blazor -- --filter "FullyQualifiedName~FdyResizerTests" 2>&1 | tail -5
```

Expected: the build fails (`FdyResizer` and `FdyResizerEdge` do not exist). That is the red step.

- [ ] **Step 2: Write the Blazor Server case**

`test/blazor-server/Components/Pages/Harness.razor`, BEFORE (added in Task 4):

```razor
            <span id="bd-state">@(_lockOpen ? "open" : "closed")</span>
```

AFTER:

```razor
            <span id="bd-state">@(_lockOpen ? "open" : "closed")</span>

            <div id="br" style="display:flex;height:120px">
                <div style="flex:1">Chat</div>
                <FdyResizer Controls="br-pane" Edge="FdyResizerEdge.Left" Property="--br-w" Min="200" Max="400" @bind-Size="_paneSize" />
                <aside id="br-pane" style="width:var(--br-w, 300px)">Pane</aside>
            </div>
            <span id="br-size">@(_paneSize?.ToString() ?? "none")</span>
```

In its `@code` block, BEFORE (added in Task 4):

```cs
    private void PickLock(string key) => _locked = true;
```

AFTER:

```cs
    private void PickLock(string key) => _locked = true;

    private int? _paneSize;
```

Append to `browser/blazor-server.mjs`:

```js

test('FdyResizer: a drag reaches @bind-Size (#150)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const HANDLE = '#br > .fdy-resizer';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && document.querySelector('${HANDLE}').dataset.fdyResizerReady === '1'`);
    assert.equal(await p.evalJS(`document.getElementById('br-size').textContent`), 'none');
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x - 60, y);
    await p.waitFor(`document.getElementById('br-size').textContent === '360'`);
    assert.equal(await p.evalJS(`Math.round(document.getElementById('br-pane').getBoundingClientRect().width)`), 360);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuenow')`), '360');
  });
});
```

Expected before Step 4: the harness does not compile, so `npm run test:blazor-server` fails. That is its red step.

- [ ] **Step 3: Write the component**

Create `adapters/blazor/FdyResizerEdge.cs`:

```cs
namespace Freeday.Blazor;

/// <summary>The pane edge an <see cref="FdyResizer"/> sits on (#150). <c>Left</c> and <c>Right</c> split
/// vertically, <c>Top</c> and <c>Bottom</c> horizontally. It starts at 1, so an <c>Edge</c> left unset is
/// not a member and throws.</summary>
public enum FdyResizerEdge
{
    Left = 1,
    Right,
    Top,
    Bottom,
}
```

Create `adapters/blazor/FdyResizer.razor`:

```razor
@namespace Freeday.Blazor
@inherits FreedayComponentBase<FdyResizer>

@* The kit's pane resizer (freeday-resizer.js, #150). The enhancer owns the pointer, the keys and the
   ARIA values; this renders the hook, pushes the app's Size down through FreedayResizer.setSize, and
   raises SizeChanged from the bubbling fdy-resize. The app places it beside the pane it resizes. *@
<div @ref="Root" class="@HandleClass" data-fdy-resizer="" aria-controls="@Controls" aria-label="@Label"
     data-fdy-resizer-edge="@EdgeName" data-fdy-resizer-var="@Property"
     data-fdy-resizer-min="@Min" data-fdy-resizer-max="@Max"></div>
```

Create `adapters/blazor/FdyResizer.razor.cs`:

```cs
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A drag handle on one edge of a pane (#150), over freeday-resizer.js. Place it beside the pane
/// whose id is <see cref="Controls"/>; the size is written as <see cref="Property"/> on the handle's
/// parent. Bind <see cref="Size"/> with <c>@bind-Size</c> to keep it.</summary>
public partial class FdyResizer
{
    /// <summary>The id of the pane the handle resizes.</summary>
    [Parameter, EditorRequired] public string Controls { get; set; } = "";
    /// <summary>The pane edge the handle sits on.</summary>
    [Parameter, EditorRequired] public FdyResizerEdge Edge { get; set; }
    /// <summary>The custom property the size is written to, starting with <c>--</c>. The pane's CSS
    /// reads it, with its default size as the fallback.</summary>
    [Parameter, EditorRequired] public string Property { get; set; } = "";
    /// <summary>The smallest size in px. Default 192.</summary>
    [Parameter] public int Min { get; set; } = 192;
    /// <summary>The largest size in px. Default 480.</summary>
    [Parameter] public int Max { get; set; } = 480;
    /// <summary>The size in px, or <c>null</c> for the stylesheet's default. Bind it with
    /// <c>@bind-Size</c>. A value outside the bounds is clamped, and the clamped value is reported.</summary>
    [Parameter] public int? Size { get; set; }
    /// <summary>The size settled: a key, the end of a drag, or <c>null</c> after a double-click reset.</summary>
    [Parameter] public EventCallback<int?> SizeChanged { get; set; }
    /// <summary>The handle's accessible name. Default <c>Resize panel</c>.</summary>
    [Parameter] public string Label { get; set; } = "Resize panel";
    /// <summary>Adds <c>fdy-resizer--accent</c>: a primary line over a primary-soft band.</summary>
    [Parameter] public bool Accent { get; set; }

    /* The Size value this component last pushed down or heard back, so an echo is not pushed again. */
    private int? _seen;
    private string HandleClass => Accent ? "fdy-resizer fdy-resizer--accent" : "fdy-resizer";
    /* OnParametersSet has refused an undefined Edge before any render reads this. */
    private string EdgeName => Edge.ToString().ToLowerInvariant();

    protected override void OnParametersSet()
    {
        if (string.IsNullOrWhiteSpace(Controls))
            throw new ArgumentException("FdyResizer: Controls must be the id of the pane the handle resizes.", nameof(Controls));
        if (!Enum.IsDefined(Edge))
            throw new ArgumentException($"FdyResizer: Edge must be Left, Right, Top or Bottom, got {(int)Edge}.", nameof(Edge));
        if (!Property.StartsWith("--", StringComparison.Ordinal))
            throw new ArgumentException($"FdyResizer: Property must name a custom property starting with --, got \"{Property}\".", nameof(Property));
    }

    /// <summary>Binds this handle only, not every enhancer under it.</summary>
    protected override ValueTask HydrateAsync() => JS.InvokeVoidAsync("FreedayResizer.init", Root);

    protected override async ValueTask OnHydratedAsync()
    {
        await SubscribeAsync("fdy-resize", nameof(OnResized));
        if (Size is not null) await ApplySizeAsync();
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!firstRender && Hydrated && Size != _seen) await ApplySizeAsync();
    }

    /// <summary>Push the app's size down: <c>null</c> removes the property, a number is clamped, and the
    /// clamped value is reported when it differs, so the bound copy follows.</summary>
    private async Task ApplySizeAsync()
    {
        _seen = Size;
        int? clamped = Size is int px ? Math.Clamp(px, Min, Max) : null;
        await JS.InvokeVoidAsync("FreedayResizer.setSize", Root, clamped);
        if (clamped != Size) await SizeChanged.InvokeAsync(clamped);
    }

    /// <summary>Invoked by the bridge when the size settles: a key, the end of a drag, or a reset
    /// (<c>null</c>).</summary>
    [JSInvokable]
    public async Task OnResized(ResizeDetail detail)
    {
        _seen = detail.Size;
        await SizeChanged.InvokeAsync(detail.Size);
    }

    public sealed record ResizeDetail(int? Size);
}
```

- [ ] **Step 4: Document the parameters**

`COMPONENTS.md`, Pane resizer section, BEFORE (added in Task 6):

```markdown
  itself) once, marking each `data-fdy-resizer-ready`.

## Standalone frame <EMDASH> `.fdy-standalone`
```

AFTER (type a real U+2014 where `<EMDASH>` stands):

````markdown
  itself) once, marking each `data-fdy-resizer-ready`.

### Typed wrapper: `<FdyResizer>`

Renders the handle only; place it between your panes, and give the pane its default size as the property's
fallback. Blazor (`@bind-Size`) renders the raw hook above and binds `freeday-resizer.js`.

```razor
<div class="chat-split">
    <section class="chat">…</section>
    <FdyResizer Controls="art" Edge="FdyResizerEdge.Left" Property="--art-w" Min="320" Max="720" @bind-Size="_artWidth" />
    <aside id="art" class="art">…</aside>
</div>
```

`Size` reports when the size settles: a key, the end of a drag, and `null` after a double-click reset. A
`Size` outside the bounds is clamped when it is applied, and the clamped value is reported back. An empty
`Controls`, an `Edge` left unset, or a `Property` without `--` throws an `ArgumentException` naming it.

### Parameters <EMDASH> `<FdyResizer>` (Blazor)

| Parameter | Type | What it does |
|---|---|---|
| `Controls` | `string` (`[EditorRequired]`) | The id of the pane the handle resizes. |
| `Edge` | `FdyResizerEdge` (`[EditorRequired]`) | `Left`, `Right`, `Top` or `Bottom`: the pane edge the handle sits on. |
| `Property` | `string` (`[EditorRequired]`) | The custom property the size is written to, on the handle's parent. Starts with `--`. |
| `Min` | `int` | The smallest size in px. Default 192. |
| `Max` | `int` | The largest size in px. Default 480. |
| `Size` | `int?` | The size in px; `null` is the stylesheet's default. Bind with `@bind-Size`. |
| `SizeChanged` | `EventCallback<int?>` | The size settled. |
| `Label` | `string` | The handle's accessible name. Default `Resize panel`. |
| `Accent` | `bool` | Adds `fdy-resizer--accent`. |

## Standalone frame <EMDASH> `.fdy-standalone`
````

- [ ] **Step 5: Run green**

```bash
cd "<repo>"
npm run test:blazor -- --filter "FullyQualifiedName~FdyResizerTests" 2>&1 | tail -3
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" npm run test:blazor-server 2>&1 | grep -E "^# (pass|fail|skipped)"
```

Expected: `Passed: 6`, `Failed: 0`; blazor-server `# pass 20`.

- [ ] **Step 6: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/blazor/FdyResizer.razor.cs` | `int? clamped = Size is int px ? Math.Clamp(px, Min, Max) : null;` | `int? clamped = Size;` | `A_stored_Size_is_clamped` |
| `adapters/blazor/FdyResizer.razor.cs` | `        _seen = detail.Size;` | (empty) | `OnResized_raises_SizeChanged_and_the_echoed_Size_is_not_pushed_back` |
| `adapters/blazor/FdyResizer.razor.cs` | `if (!firstRender && Hydrated && Size != _seen)` | `if (false)` | `OnResized_raises_SizeChanged` (600 is never pushed) |
| `adapters/blazor/FdyResizer.razor.cs` | `if (!Enum.IsDefined(Edge))` | `if (false)` | `A_missing_or_invalid_parameter_throws_naming_it` |
| `adapters/blazor/FdyResizer.razor.cs` | `if (!Property.StartsWith("--", StringComparison.Ordinal))` | `if (false)` | `A_missing_or_invalid_parameter_throws_naming_it` |
| `adapters/blazor/FdyResizer.razor.cs` | `await SubscribeAsync("fdy-resize", nameof(OnResized));` | (empty) | `Binds_the_enhancer_then_subscribes` and the blazor-server `FdyResizer` case |
| `adapters/blazor/FdyResizer.razor` | ` data-fdy-resizer-min="@Min"` | (empty) | `Renders_the_raw_hook_with_its_attributes` |


- [ ] **Step 7: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 238`; blazor-server `# pass 20`; `typecheck-clean`; full browser `# tests 851`, `# pass 851`, `# fail 0`, `# skipped 0`; `total files: 252`; privacy grep empty.

- [ ] **Step 8: Commit**

```bash
cd "<repo>"
git add adapters/blazor/FdyResizerEdge.cs adapters/blazor/FdyResizer.razor adapters/blazor/FdyResizer.razor.cs test/blazor/FdyResizerTests.cs test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs COMPONENTS.md
dashcheck
git commit -F - <<'MSG'
feat(resizer): FdyResizer for Blazor (#150)

A thin wrapper over freeday-resizer.js. It renders the raw hook from
Controls, Edge, Property, Min, Max, Label and Accent, binds the
enhancer on its own handle, and raises SizeChanged from fdy-resize.
A stored Size is clamped and pushed down through
FreedayResizer.setSize, and the clamped value is reported back. An
empty Controls, an unset Edge or a Property without -- throws an
ArgumentException naming it.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 8: Vue and React `FdyResizer` over a new core module (`#150`, spec §9.3)

**Files:**
- Create: `adapters/core/resizer.js`, `adapters/core/resizer.d.ts`, `adapters/vue/components/FdyResizer.vue`, `adapters/react/components/FdyResizer.tsx`
- Create: `browser/resizer-wrappers.mjs`, `browser/entries/vue-resizer.js`, `browser/entries/react-resizer.tsx`, `browser/fixtures/vue-resizer.html`, `browser/fixtures/react-resizer.html`
- Modify: `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.js`, `adapters/react/index.d.ts`, `browser/harness.mjs` (`buildEntries`), `package.json` (`scripts.test:browser`), `COMPONENTS.md` (the typed wrapper subsection, a Props table, the wrapper list at line 44), `README.md`, `README.id.md`, `docs/getting-started.md`, `docs/agent-onboarding.md`, `docs/integrations.md` (the wrapper lists)

**Interfaces:**
- Produces (core): `RESIZER_MIN` (192), `RESIZER_MAX` (480), `clampWidth` (re-exported), `assertResizerProps(props)`, `orientationOf(edge)`, `paneOf(controls)`, `paneSize(pane, edge)`, `writeSize(handle, property, px)`, `syncPaneResizer(handle, config)`, `bindPaneResizer(handle, options)`; types `FdyResizerEdge`, `FdyPaneConfig`, `FdyPaneResizerOptions`, `FdyResizerRequired`. The name `FdyResizerOptions` is taken by `app-shell.d.ts`, so the pane's options type is `FdyPaneResizerOptions`.
- Produces (wrappers): Vue `FdyResizer` (`v-model:size`), React `FdyResizer` (`size` + `onSizeChange`), both exported with the type `FdyResizerEdge`; React also exports `FdyResizerProps`.
- Consumes: `clampWidth`, `SIDEBAR_MIN`, `SIDEBAR_MAX`, `RESIZE_STEP` from `adapters/core/app-shell.js` (imported; that module is not edited, Decision 11); the stylesheet of Task 5.

**Rules the wrappers follow:** the raw enhancer's (Task 6), with three differences that come from being a wrapper. They render no `data-fdy-resizer` (spec question 13), so the ARIA values are written by `syncPaneResizer`. A prop change applies without rebinding, because the listeners read a fresh `config()` on every use. A missing or invalid `controls`, `edge` or `property` throws an `Error` during render, naming the prop.

**Existing assertions that change:** none. `test/docs.test.mjs` `every list of the typed wrappers names all of them` fails the moment `FdyResizer` is exported until Step 6 adds it to every list, and `COMPONENTS.md documents the typed wrappers' props` fails until Step 6 adds the Props table; both are green again at the end of the task.

- [ ] **Step 1: Write the entries and fixtures**

Create `browser/entries/vue-resizer.js`:

```js
// A Vue app on FdyResizer (#150): a left-edge handle (#rz, accent) beside a pane (#rz-pane) bound with
// v-model:size, bounds 200 and 400 (window.rz.setMax changes the maximum), and a second handle
// (#rz-bad) on a top edge whose props turn invalid on demand (window.rz.setBad) to prove each throws.
import { createApp, h, ref } from 'vue';
import { FdyResizer } from '../../adapters/vue/index.js';

const size = ref(undefined);
const max = ref(400);
const bad = ref('none');
window.rz = {
  reported: [], errors: [],
  setSize: (v) => { size.value = v; },
  setMax: (v) => { max.value = v; },
  setBad: (v) => { bad.value = v; },
};

const BAD = {
  none: { controls: 'rz-bad-pane', edge: 'top', property: '--bad-h' },
  controls: { controls: '', edge: 'top', property: '--bad-h' },
  edge: { controls: 'rz-bad-pane', edge: 'middle', property: '--bad-h' },
  property: { controls: 'rz-bad-pane', edge: 'top', property: 'bad-h' },
};

const app = createApp({
  setup() {
    return () => h('div', null, [
      h('div', { id: 'rz-split', class: 'split' }, [
        h('div', { class: 'pane-main' }, 'Chat'),
        h(FdyResizer, {
          id: 'rz', controls: 'rz-pane', edge: 'left', property: '--rz-w', min: 200, max: max.value, size: size.value, accent: true,
          'onUpdate:size': (v) => { window.rz.reported.push(v === undefined ? 'undefined' : v); size.value = v; },
        }),
        h('aside', { id: 'rz-pane' }, 'Pane'),
      ]),
      h('div', { id: 'rz-bad-split', class: 'split split--col' }, [
        h(FdyResizer, { id: 'rz-bad', ...BAD[bad.value] }),
        h('section', { id: 'rz-bad-pane' }, 'Bad pane'),
      ]),
    ]);
  },
});
app.config.errorHandler = (err) => { window.rz.errors.push(String(err && err.message)); };
app.mount('#app');
```

Create `browser/entries/react-resizer.tsx`:

```tsx
// A React app on FdyResizer (#150); mirrors vue-resizer.js (same ids, same window.rz probe) so one suite
// asserts both stacks.
import { Component, useState, type JSX, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyResizer, type FdyResizerEdge } from '../../adapters/react/index.js';

type BadCase = 'none' | 'controls' | 'edge' | 'property';
interface ResizerProbe {
  reported: (number | 'undefined')[]; errors: string[];
  setSize: (v: number | undefined) => void; setMax: (v: number) => void; setBad: (v: BadCase) => void;
}
declare global { interface Window { rz: ResizerProbe } }
window.rz = { reported: [], errors: [], setSize: (): void => {}, setMax: (): void => {}, setBad: (): void => {} };

/* Props a typed app cannot write; the cast stands for a JS caller or props from a server. */
const BAD: Record<BadCase, { controls: string; edge: FdyResizerEdge; property: string }> = {
  none: { controls: 'rz-bad-pane', edge: 'top', property: '--bad-h' },
  controls: { controls: '', edge: 'top', property: '--bad-h' },
  edge: { controls: 'rz-bad-pane', edge: 'middle' as unknown as FdyResizerEdge, property: '--bad-h' },
  property: { controls: 'rz-bad-pane', edge: 'top', property: 'bad-h' },
};

/* Records what a render throws, so a rule test can read it instead of losing the whole app. */
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(err: Error): void { window.rz.errors.push(err.message); }
  render(): ReactNode { return this.state.failed ? null : this.props.children; }
}

function App(): JSX.Element {
  const [size, setSize] = useState<number | undefined>(undefined);
  const [max, setMax] = useState<number>(400);
  const [bad, setBad] = useState<BadCase>('none');
  window.rz.setSize = setSize;
  window.rz.setMax = setMax;
  window.rz.setBad = setBad;
  return (
    <div>
      <div id="rz-split" className="split">
        <div className="pane-main">Chat</div>
        <FdyResizer id="rz" controls="rz-pane" edge="left" property="--rz-w" min={200} max={max} size={size} accent={true}
                    onSizeChange={(v: number | undefined): void => { window.rz.reported.push(v === undefined ? 'undefined' : v); setSize(v); }} />
        <aside id="rz-pane">Pane</aside>
      </div>
      <div id="rz-bad-split" className="split split--col">
        <Catch><FdyResizer id="rz-bad" {...BAD[bad]} /></Catch>
        <section id="rz-bad-pane">Bad pane</section>
      </div>
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

Create `browser/fixtures/vue-resizer.html` and `browser/fixtures/react-resizer.html`, identical except for the stack name in the title and the script name:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<title>fixture: a vue app on FdyResizer (#150)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>
  body { padding: 24px; }
  .split { display: flex; height: 160px; margin-bottom: 24px; }
  .split--col { flex-direction: column; height: 300px; }
  .pane-main { flex: 1; min-width: 0; }
  #rz-pane { width: var(--rz-w, 300px); }
  #rz-bad-pane { height: var(--bad-h, 100px); }
</style>
<div id="app"></div>
<script src="../.build/vue-resizer.js"></script>
```

(React: `a react app` in the title and `../.build/react-resizer.js`.) Neither loads `dist/freeday.js`: the wrappers run on the core module alone, and this proves it.

In `browser/harness.mjs` `buildEntries()`, BEFORE (added in Task 4):

```js
      join(HERE, 'entries', 'react-trigger-disabled.tsx'),
```

AFTER:

```js
      join(HERE, 'entries', 'react-trigger-disabled.tsx'),
      join(HERE, 'entries', 'vue-resizer.js'),
      join(HERE, 'entries', 'react-resizer.tsx'),
```

- [ ] **Step 2: Write the failing spec**

Create `browser/resizer-wrappers.mjs`:

```js
/* Browser regression spec: FdyResizer for Vue and React (#150). The wrapper renders the handle without
 * the raw hook and drives it through adapters/core/resizer.js, with the raw enhancer's rules: a
 * size is written as the property on the handle's parent and reported once it settles. Run via
 * `npm run test:browser`. Auto-skips without Chrome. */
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
const ready = (p) => p.waitFor(`!!document.getElementById('rz') && document.getElementById('rz').getAttribute('aria-valuenow') === '300'`);
const paneWidth = (p) => p.evalJS(`Math.round(document.getElementById('rz-pane').getBoundingClientRect().width)`);
const written = (p) => p.evalJS(`document.getElementById('rz-split').style.getPropertyValue('--rz-w')`);
const attr = (p, name) => p.evalJS(`document.getElementById('rz').getAttribute('${name}')`);
const pause = (p) => p.evalJS('new Promise((r) => setTimeout(r, 200))');
/* A real double-click: two press/release pairs at one point, clickCount 1 then 2. */
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};
const start = async (p) => {
  await p.setViewport(1000, 800);
  await ready(p);
};

for (const [stack, file] of [['Vue', 'vue-resizer.html'], ['React', 'react-resizer.html']]) {
  test(`${stack}: renders a labelled separator with no raw hook, the accent class and ARIA from the props`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const a = await json(p, `['rz', 'rz-bad'].map((id) => { const h = document.getElementById(id);
        return [h.getAttribute('role'), h.getAttribute('tabindex'), h.getAttribute('aria-orientation'), h.getAttribute('aria-controls'),
                h.getAttribute('aria-label'), h.getAttribute('aria-valuemin'), h.getAttribute('aria-valuemax'),
                h.classList.contains('fdy-resizer--accent'), h.hasAttribute('data-fdy-resizer')]; })`);
      assert.deepEqual(a, [
        ['separator', '0', 'vertical', 'rz-pane', 'Resize panel', '200', '400', true, false],
        ['separator', '0', 'horizontal', 'rz-bad-pane', 'Resize panel', '192', '480', false, false],
      ]);
      assert.equal(await p.axName('#rz'), 'Resize panel');
    });
  });

  test(`${stack}: a drag reports the settled size once and writes it on the parent`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      const { x, y } = await p.centerXY('#rz');
      await p.dragFromTo(x, y, x - 50, y, async () => {
        assert.equal(await p.evalJS(`document.getElementById('rz').classList.contains('fdy-resizer--resizing')`), true);
      });
      await p.waitFor('window.rz.reported.length === 1');
      assert.deepEqual(await json(p, 'window.rz.reported'), [350]);
      assert.deepEqual([await paneWidth(p), await written(p), await attr(p, 'aria-valuenow')], [350, '350px', '350']);
    });
  });

  test(`${stack}: the arrows step 16px, Home and End go to the bounds, and only a change reports`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`document.getElementById('rz').focus()`);
      for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Home', 'Home', 'End']) await p.pressKey(key);
      await pause(p);
      assert.deepEqual(await json(p, 'window.rz.reported'), [316, 300, 200, 400]);
      assert.equal(await paneWidth(p), 400);
    });
  });

  test(`${stack}: a double-click resets to the stylesheet's default and reports undefined, and a second reset reports nothing`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      let { x, y } = await p.centerXY('#rz');
      await p.dragFromTo(x, y, x - 50, y);
      ({ x, y } = await p.centerXY('#rz'));
      await dblClickAt(p, x, y);
      await p.waitFor('window.rz.reported.length === 2');
      assert.deepEqual(await json(p, 'window.rz.reported'), [350, 'undefined']);
      assert.deepEqual([await paneWidth(p), await written(p)], [300, '']);
      ({ x, y } = await p.centerXY('#rz'));
      await dblClickAt(p, x, y);
      await pause(p);
      assert.deepEqual(await json(p, 'window.rz.reported'), [350, 'undefined']);
    });
  });

  test(`${stack}: the app's size is applied and its echo is not reported back`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.rz.setSize(250)');
      await p.waitFor(`document.getElementById('rz').getAttribute('aria-valuenow') === '250'`);
      await pause(p);
      assert.deepEqual([await paneWidth(p), await written(p)], [250, '250px']);
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
    });
  });

  test(`${stack}: a size outside the bounds is clamped and the clamped value reported`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.rz.setSize(999)');
      await p.waitFor('window.rz.reported.length === 1');
      assert.deepEqual(await json(p, 'window.rz.reported'), [400]);
      assert.equal(await paneWidth(p), 400);
    });
  });

  test(`${stack}: a changed max re-syncs aria-valuemax without clamping the stored size`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS('window.rz.setSize(380)');
      await p.waitFor(`document.getElementById('rz').getAttribute('aria-valuenow') === '380'`);
      await p.evalJS('window.rz.setMax(320)');
      await p.waitFor(`document.getElementById('rz').getAttribute('aria-valuemax') === '320'`);
      await pause(p);
      assert.equal(await paneWidth(p), 380);
      assert.deepEqual(await json(p, 'window.rz.reported'), []);
      await p.evalJS(`document.getElementById('rz').focus()`);
      await p.pressKey('End');
      await p.waitFor('window.rz.reported.length === 1');
      assert.deepEqual(await json(p, 'window.rz.reported'), [320]);
    });
  });

  test(`${stack}: a missing controls or an unknown edge throws an Error naming the prop`, { skip }, async () => {
    for (const [setting, pattern] of [['controls', /^FdyResizer: controls /], ['edge', /^FdyResizer: edge .*"middle"/]]) {
      await withPage(fixture(file), async (p) => {
        await start(p);
        await p.evalJS(`window.rz.setBad('${setting}')`);
        await p.waitFor('window.rz.errors.length > 0');
        assert.match(await p.evalJS('window.rz.errors[0]'), pattern);
      });
    }
  });

  test(`${stack}: a property without -- throws an Error naming the prop`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await start(p);
      await p.evalJS(`window.rz.setBad('property')`);
      await p.waitFor('window.rz.errors.length > 0');
      assert.match(await p.evalJS('window.rz.errors[0]'), /^FdyResizer: property .*"bad-h"/);
    });
  });
}
```

Append ` browser/resizer-wrappers.mjs` to the end of `scripts.test:browser` in `package.json`, after `browser/resizer.mjs`.

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/resizer-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)|No matching export"
```

Expected: the spec fails in its `before` hook, because esbuild cannot resolve `FdyResizer` from either adapter index (`No matching export`). `buildEntries()` builds every entry at once, so no other wrapper spec can run until Step 5 exports the component; run only this spec until then.

- [ ] **Step 3: Write the core module**

Create `adapters/core/resizer.js`:

```js
// Freeday pane resizer behaviour, framework-agnostic (DOM helpers, zero dependencies, #150).
//
// FdyResizer in the Vue and React adapters drives its handle with these; Blazor binds the raw
// enhancer (src/freeday-resizer.js) instead. The rules are the raw enhancer's, and
// browser/resizer-wrappers.mjs holds the wrappers to them. The bounds and the step come from
// app-shell.js, so a pane handle and the shell's handle cannot drift apart.
//
// State stays with the caller: these read and write the DOM and nothing else.

import { RESIZE_STEP, SIDEBAR_MAX, SIDEBAR_MIN, clampWidth } from './app-shell.js';

export { clampWidth };

/** The size range in px when the app sets none: the shell's. */
export const RESIZER_MIN = SIDEBAR_MIN;
export const RESIZER_MAX = SIDEBAR_MAX;

const EDGES = ['left', 'right', 'top', 'bottom'];
/* The arrow that moves the handle away from the pane (the pane grows), and the one that moves it back. */
const GROW = { left: 'ArrowLeft', right: 'ArrowRight', top: 'ArrowUp', bottom: 'ArrowDown' };
const SHRINK = { left: 'ArrowRight', right: 'ArrowLeft', top: 'ArrowDown', bottom: 'ArrowUp' };

/**
 * Throws an Error naming the first required prop that is missing or invalid.
 * @param {{controls: unknown, edge: unknown, property: unknown}} props
 */
export function assertResizerProps(props) {
  if (typeof props.controls !== 'string' || props.controls.trim() === '') {
    throw new Error('FdyResizer: controls must be the id of the pane the handle resizes.');
  }
  if (!EDGES.includes(props.edge)) {
    throw new Error(`FdyResizer: edge must be 'left', 'right', 'top' or 'bottom', got ${JSON.stringify(props.edge)}.`);
  }
  if (typeof props.property !== 'string' || !props.property.startsWith('--')) {
    throw new Error(`FdyResizer: property must name a custom property starting with --, got ${JSON.stringify(props.property)}.`);
  }
}

/**
 * Left and right split vertically, top and bottom horizontally.
 * @param {'left'|'right'|'top'|'bottom'} edge
 * @returns {'vertical'|'horizontal'}
 */
export function orientationOf(edge) {
  return edge === 'left' || edge === 'right' ? 'vertical' : 'horizontal';
}

/**
 * The pane a handle resizes. Throws when the id names no element: a handle that silently does
 * nothing is the bug #150 reported.
 * @param {string} controls
 * @returns {HTMLElement}
 */
export function paneOf(controls) {
  const pane = document.getElementById(controls);
  if (pane === null) {
    throw new Error(`FdyResizer: controls="${controls}" names no element; it must be the id of the pane the handle resizes.`);
  }
  return pane;
}

/**
 * The pane's border box along the handle's axis, in whole px.
 * @param {HTMLElement} pane
 * @param {'left'|'right'|'top'|'bottom'} edge
 * @returns {number}
 */
export function paneSize(pane, edge) {
  const r = pane.getBoundingClientRect();
  return Math.round(orientationOf(edge) === 'vertical' ? r.width : r.height);
}

/**
 * Write the size on the handle's parent, or remove it with `null`.
 * @param {HTMLElement} handle
 * @param {string} property
 * @param {number|null} px
 */
export function writeSize(handle, property, px) {
  const parent = handle.parentElement;
  if (parent === null) return;
  if (px === null) parent.style.removeProperty(property);
  else parent.style.setProperty(property, `${px}px`);
}

/**
 * The handle's ARIA values, from the bounds and the pane's size now.
 * @param {HTMLElement} handle
 * @param {import('./resizer.js').FdyPaneConfig} config
 */
export function syncPaneResizer(handle, config) {
  handle.setAttribute('aria-valuemin', String(config.bounds.min));
  handle.setAttribute('aria-valuemax', String(config.bounds.max));
  handle.setAttribute('aria-valuenow', String(paneSize(config.pane, config.edge)));
}

/* How much the pane grows for a pointer move of (dx, dy): it grows as the handle moves away. */
function growth(edge, dx, dy) {
  if (edge === 'left') return -dx;
  if (edge === 'right') return dx;
  if (edge === 'top') return -dy;
  return dy;
}

/**
 * Pointer, keys and double-click on the handle. `config()` is read on every use, so a changed prop
 * applies without rebinding. The size is written while it moves and handed to `onChange` when it
 * settles: each key that changed it, the end of a drag that changed it, and `null` after a reset
 * that removed a property.
 * @param {HTMLElement} handle
 * @param {import('./resizer.js').FdyPaneResizerOptions} options
 * @returns {() => void} removes the listeners
 */
export function bindPaneResizer(handle, options) {
  /** @type {{id: number, x: number, y: number, from: number, moved: boolean}|null} */
  let drag = null;
  const onDown = (e) => {
    if (drag !== null || e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const c = options.config();
    /* The start size is read once here, so a move only does arithmetic. */
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: paneSize(c.pane, c.edge), moved: false };
    handle.classList.add('fdy-resizer--resizing');
  };
  const onMove = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    drag.moved = true;
    const c = options.config();
    const px = clampWidth(drag.from + growth(c.edge, e.clientX - drag.x, e.clientY - drag.y), c.bounds);
    writeSize(handle, c.property, px);
    handle.setAttribute('aria-valuenow', String(px));
  };
  const endDrag = () => {
    const d = drag;
    drag = null;
    handle.classList.remove('fdy-resizer--resizing');
    if (d === null || !d.moved) return;
    const c = options.config();
    const settled = paneSize(c.pane, c.edge);
    handle.setAttribute('aria-valuenow', String(settled));
    if (settled !== d.from) options.onChange(settled);
  };
  const onEnd = (e) => {
    if (drag !== null && e.pointerId === drag.id) endDrag();
  };
  const onKey = (e) => {
    const c = options.config();
    const before = paneSize(c.pane, c.edge);
    let next;
    if (e.key === GROW[c.edge]) next = before + RESIZE_STEP;
    else if (e.key === SHRINK[c.edge]) next = before - RESIZE_STEP;
    else if (e.key === 'Home') next = c.bounds.min;
    else if (e.key === 'End') next = c.bounds.max;
    else return;
    e.preventDefault();
    writeSize(handle, c.property, clampWidth(next, c.bounds));
    syncPaneResizer(handle, c);
    const after = paneSize(c.pane, c.edge);
    if (after !== before) options.onChange(after);
  };
  const onDouble = () => {
    const c = options.config();
    const parent = handle.parentElement;
    const overridden = parent !== null && parent.style.getPropertyValue(c.property) !== '';
    writeSize(handle, c.property, null);
    syncPaneResizer(handle, c);
    if (overridden) options.onChange(null);
  };
  handle.addEventListener('pointerdown', onDown);
  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', onEnd);
  handle.addEventListener('pointercancel', onEnd);
  /* Capture can be lost without a pointerup (handle removed or hidden, browser release). */
  handle.addEventListener('lostpointercapture', onEnd);
  handle.addEventListener('keydown', onKey);
  handle.addEventListener('dblclick', onDouble);
  return () => {
    handle.removeEventListener('pointerdown', onDown);
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', onEnd);
    handle.removeEventListener('pointercancel', onEnd);
    handle.removeEventListener('lostpointercapture', onEnd);
    handle.removeEventListener('keydown', onKey);
    handle.removeEventListener('dblclick', onDouble);
  };
}
```

Create `adapters/core/resizer.d.ts`:

```ts
// Types for the framework-agnostic pane resizer behaviour (adapters/core/resizer.js, #150).
// Shared by FdyResizer in the Vue and React adapters; Blazor binds the raw enhancer (src/freeday-resizer.js).
import type { FdyWidthBounds } from './app-shell.js';

/** The pane edge a handle sits on. Left and right split vertically, top and bottom horizontally. */
export type FdyResizerEdge = 'left' | 'right' | 'top' | 'bottom';

/** What a handle needs on every use, read fresh so a changed prop applies without rebinding. */
export interface FdyPaneConfig {
  pane: HTMLElement;
  edge: FdyResizerEdge;
  property: string;
  bounds: FdyWidthBounds;
}

/** What bindPaneResizer needs: the config, and where a settled size goes (`null` after a reset). */
export interface FdyPaneResizerOptions {
  config: () => FdyPaneConfig;
  onChange: (size: number | null) => void;
}

/** The props every FdyResizer checks before it renders. */
export interface FdyResizerRequired {
  controls: unknown;
  edge: unknown;
  property: unknown;
}

export declare const RESIZER_MIN: number;
export declare const RESIZER_MAX: number;
export declare function clampWidth(px: number, bounds: FdyWidthBounds): number;
/** Throws an Error naming the first required prop that is missing or invalid. */
export declare function assertResizerProps(props: FdyResizerRequired): void;
export declare function orientationOf(edge: FdyResizerEdge): 'vertical' | 'horizontal';
/** Throws an Error when the id names no element. */
export declare function paneOf(controls: string): HTMLElement;
export declare function paneSize(pane: HTMLElement, edge: FdyResizerEdge): number;
/** `null` removes the property from the handle's parent. */
export declare function writeSize(handle: HTMLElement, property: string, px: number | null): void;
export declare function syncPaneResizer(handle: HTMLElement, config: FdyPaneConfig): void;
/** Binds the handle's pointer, keys and double-click; returns the unbind function. */
export declare function bindPaneResizer(handle: HTMLElement, options: FdyPaneResizerOptions): () => void;
```

- [ ] **Step 4: Write the wrappers**

Create `adapters/vue/components/FdyResizer.vue`:

```vue
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue';
import {
  RESIZER_MAX,
  RESIZER_MIN,
  assertResizerProps,
  bindPaneResizer,
  clampWidth,
  orientationOf,
  paneOf,
  syncPaneResizer,
  writeSize,
} from '../../core/resizer.js';
import type { FdyPaneConfig, FdyResizerEdge } from '../../core/resizer.js';

// A Vue wrapper for a pane resize handle (#150). It renders the handle only, without the raw hook
// (a page-wide useFreeday() would otherwise bind freeday-resizer.js to it as a second owner), and
// drives it through adapters/core/resizer.js, which follows the raw enhancer's rules. The size is
// written as `property` on the handle's parent and reported through v-model:size when it settles.

const props = withDefaults(defineProps<{
  /** The id of the pane the handle resizes. */
  controls: string;
  /** The pane edge the handle sits on: left and right split vertically, top and bottom horizontally. */
  edge: FdyResizerEdge;
  /** The custom property the size is written to, on the handle's parent. Starts with --. */
  property: string;
  min?: number;
  max?: number;
  /** The size in px; undefined is the stylesheet's default. Bind v-model:size to keep it. */
  size?: number;
  /** The handle's accessible name. */
  label?: string;
  /** Adds fdy-resizer--accent: a primary line over a primary-soft band. */
  accent?: boolean;
}>(), { min: RESIZER_MIN, max: RESIZER_MAX, size: undefined, label: 'Resize panel', accent: false });

const emit = defineEmits<{ 'update:size': [size: number | undefined] }>();

const handle: Ref<HTMLElement | null> = ref(null);
let unbind: (() => void) | null = null;

/* Checked on every render, so props that turn invalid later throw too. */
const orientation: ComputedRef<'vertical' | 'horizontal'> = computed((): 'vertical' | 'horizontal' => {
  assertResizerProps(props);
  return orientationOf(props.edge);
});

/* Read fresh on every use, so a changed prop applies without rebinding. */
function config(): FdyPaneConfig {
  return { pane: paneOf(props.controls), edge: props.edge, property: props.property, bounds: { min: props.min, max: props.max } };
}

/* A stored size. A clamp the app did not ask for is reported back, so the app's copy follows. */
function applySize(): void {
  const el: HTMLElement | null = handle.value;
  if (el === null) return;
  const c: FdyPaneConfig = config();
  if (props.size === undefined) {
    writeSize(el, c.property, null);
  } else {
    const size: number = clampWidth(props.size, c.bounds);
    writeSize(el, c.property, size);
    if (size !== props.size) emit('update:size', size);
  }
  syncPaneResizer(el, c);
}

onMounted((): void => {
  const el: HTMLElement | null = handle.value;
  if (el === null) return;
  unbind = bindPaneResizer(el, {
    config,
    onChange: (size: number | null): void => emit('update:size', size === null ? undefined : size),
  });
  applySize();
});
watch((): number | undefined => props.size, applySize, { flush: 'post' });
watch([(): number => props.min, (): number => props.max], (): void => {
  const el: HTMLElement | null = handle.value;
  if (el !== null) syncPaneResizer(el, config());
}, { flush: 'post' });
onBeforeUnmount((): void => {
  if (unbind !== null) unbind();
});
</script>

<template>
  <div ref="handle" :class="accent ? 'fdy-resizer fdy-resizer--accent' : 'fdy-resizer'" role="separator" tabindex="0"
       :aria-orientation="orientation" :aria-controls="controls" :aria-label="label" :data-fdy-resizer-edge="edge"></div>
</template>
```

Create `adapters/react/components/FdyResizer.tsx`:

```tsx
import { useEffect, useRef, type JSX } from 'react';
import {
  RESIZER_MAX,
  RESIZER_MIN,
  assertResizerProps,
  bindPaneResizer,
  clampWidth,
  orientationOf,
  paneOf,
  syncPaneResizer,
  writeSize,
} from '../../core/resizer.js';
import type { FdyPaneConfig, FdyResizerEdge } from '../../core/resizer.js';

// A React wrapper for a pane resize handle (#150). It renders the handle only, without the raw hook
// (a page-wide useFreeday() would otherwise bind freeday-resizer.js to it as a second owner), and
// drives it through adapters/core/resizer.js, which follows the raw enhancer's rules. The size is
// written as `property` on the handle's parent and reported through onSizeChange when it settles.

export interface FdyResizerProps {
  /** The id of the pane the handle resizes. */
  controls: string;
  /** The pane edge the handle sits on: left and right split vertically, top and bottom horizontally. */
  edge: FdyResizerEdge;
  /** The custom property the size is written to, on the handle's parent. Starts with --. */
  property: string;
  min?: number;
  max?: number;
  /** The size in px; undefined is the stylesheet's default. */
  size?: number;
  /** The size settled: a key, the end of a drag, or undefined after a double-click reset. */
  onSizeChange?: (size: number | undefined) => void;
  /** The handle's accessible name. Default `Resize panel`. */
  label?: string;
  /** Adds fdy-resizer--accent: a primary line over a primary-soft band. */
  accent?: boolean;
  id?: string;
}

export function FdyResizer(props: FdyResizerProps): JSX.Element {
  assertResizerProps(props);
  const handle = useRef<HTMLDivElement | null>(null);
  const min: number = props.min ?? RESIZER_MIN;
  const max: number = props.max ?? RESIZER_MAX;
  /* Read by the listeners, which bind once. */
  const latest = useRef<FdyResizerProps>(props);
  latest.current = props;
  const config = (): FdyPaneConfig => {
    const p: FdyResizerProps = latest.current;
    return { pane: paneOf(p.controls), edge: p.edge, property: p.property, bounds: { min: p.min ?? RESIZER_MIN, max: p.max ?? RESIZER_MAX } };
  };

  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = handle.current;
    if (el === null) return undefined;
    return bindPaneResizer(el, {
      config,
      onChange: (size: number | null): void => {
        const report = latest.current.onSizeChange;
        if (report !== undefined) report(size === null ? undefined : size);
      },
    });
  }, []);

  /* A stored size. A clamp the app did not ask for is reported back, so the app's copy follows. */
  useEffect((): void => {
    const el: HTMLDivElement | null = handle.current;
    if (el === null) return;
    const c: FdyPaneConfig = config();
    if (props.size === undefined) {
      writeSize(el, c.property, null);
    } else {
      const size: number = clampWidth(props.size, c.bounds);
      writeSize(el, c.property, size);
      if (size !== props.size && props.onSizeChange !== undefined) props.onSizeChange(size);
    }
    syncPaneResizer(el, c);
  }, [props.size]);

  useEffect((): void => {
    const el: HTMLDivElement | null = handle.current;
    if (el !== null) syncPaneResizer(el, config());
  }, [min, max]);

  return (
    <div ref={handle} id={props.id} className={props.accent === true ? 'fdy-resizer fdy-resizer--accent' : 'fdy-resizer'}
         role="separator" tabIndex={0} aria-orientation={orientationOf(props.edge)} aria-controls={props.controls}
         aria-label={props.label ?? 'Resize panel'} data-fdy-resizer-edge={props.edge} />
  );
}
```

- [ ] **Step 5: Export them**

`adapters/vue/index.js`, BEFORE:

```js
export { default as FdyAppShell } from './components/FdyAppShell.vue';
```

AFTER:

```js
export { default as FdyAppShell } from './components/FdyAppShell.vue';
export { default as FdyResizer } from './components/FdyResizer.vue';
```

`adapters/vue/index.d.ts`, BEFORE:

```ts
export { default as FdyAppShell } from './components/FdyAppShell.vue';
```

AFTER:

```ts
export { default as FdyAppShell } from './components/FdyAppShell.vue';
export { default as FdyResizer } from './components/FdyResizer.vue';
export type { FdyResizerEdge } from '../core/resizer.js';
```

`adapters/react/index.js`, BEFORE:

```js
export { FdyAppShell } from './components/FdyAppShell.tsx';
```

AFTER:

```js
export { FdyAppShell } from './components/FdyAppShell.tsx';
export { FdyResizer } from './components/FdyResizer.tsx';
```

`adapters/react/index.d.ts`, BEFORE:

```ts
export { FdyAppShell, type FdyAppShellProps } from './components/FdyAppShell';
```

AFTER:

```ts
export { FdyAppShell, type FdyAppShellProps } from './components/FdyAppShell';
export { FdyResizer, type FdyResizerProps } from './components/FdyResizer';
export type { FdyResizerEdge } from '../core/resizer.js';
```

- [ ] **Step 6: Document the props and name `FdyResizer` in every wrapper list**

`COMPONENTS.md`, the typed wrapper subsection from Task 7. BEFORE:

```markdown
Renders the handle only; place it between your panes, and give the pane its default size as the property's
fallback. Blazor (`@bind-Size`) renders the raw hook above and binds `freeday-resizer.js`.
```

AFTER:

````markdown
Renders the handle only; place it between your panes, and give the pane its default size as the property's
fallback. Vue (`v-model:size`) and React (`size` + `onSizeChange`) render the handle without the raw hook and
drive it through `adapters/core/resizer.js` with the enhancer's rules, so they need no enhancer import. Blazor
(`@bind-Size`) renders the raw hook above and binds `freeday-resizer.js`.

```vue
<FdyResizer controls="art" edge="left" property="--art-w" :min="320" :max="720" v-model:size="artWidth" />
```

```tsx
<FdyResizer controls="art" edge="left" property="--art-w" min={320} max={720} size={artWidth} onSizeChange={setArtWidth} />
```
````

BEFORE:

```markdown
`Size` reports when the size settles: a key, the end of a drag, and `null` after a double-click reset. A
`Size` outside the bounds is clamped when it is applied, and the clamped value is reported back. An empty
`Controls`, an `Edge` left unset, or a `Property` without `--` throws an `ArgumentException` naming it.

### Parameters <EMDASH> `<FdyResizer>` (Blazor)
```

AFTER (type a real U+2014 where `<EMDASH>` stands):

```markdown
The size is reported when it settles: a key, the end of a drag, and `undefined` (Blazor `null`) after a
double-click reset. A size outside the bounds is clamped when it is applied, and the clamped value is reported
back. A changed `min` or `max` updates the ARIA values and leaves a stored size as it is. An empty `controls`, an
unknown or unset `edge`, or a `property` without `--` throws an `Error` in Vue and React and an
`ArgumentException` in Blazor, naming it.

### Props <EMDASH> `<FdyResizer>`

Vue (`v-model:size`) · React (`size` + `onSizeChange`).

| Prop | Type | What it does |
|---|---|---|
| `controls` | `string` | The id of the pane the handle resizes. Required. |
| `edge` | `'left' \| 'right' \| 'top' \| 'bottom'` | The pane edge the handle sits on. Required. |
| `property` | `string` | The custom property the size is written to, on the handle's parent. Starts with `--`. Required. |
| `min?` | `number` | The smallest size in px. Default 192. |
| `max?` | `number` | The largest size in px. Default 480. |
| `size?` | `number` | The size in px; `undefined` is the stylesheet's default. Vue: `v-model:size`. |
| `onSizeChange?` | `(size: number \| undefined) => void` | React. The size settled. Vue emits `update:size`. |
| `label?` | `string` | The handle's accessible name. Default `Resize panel`. |
| `accent?` | `boolean` | Adds `fdy-resizer--accent`. |
| `id?` | `string` | React. Lands on the handle. |

### Parameters <EMDASH> `<FdyResizer>` (Blazor)
```

Then name `FdyResizer` right after `FdyMenu` in every enumeration of the wrappers. Each replacement below must match exactly once; the script stops on the first that does not:

```bash
cd "<repo>"
python3 - <<'PY'
edits = [
  ('README.md', "`FdyMenu` · `FdyAppShell`.", "`FdyMenu` · `FdyResizer` · `FdyAppShell`."),
  ('README.id.md', "`FdyPopover` · `FdyMenu` ·\n", "`FdyPopover` · `FdyMenu` · `FdyResizer` ·\n"),
  ('COMPONENTS.md', "`FdyMenu` · `FdyAppShell`, from", "`FdyMenu` · `FdyResizer` · `FdyAppShell`, from"),
  ('docs/getting-started.md', "`FdyMenu`, `FdyAppShell` ship typed", "`FdyMenu`, `FdyResizer`, `FdyAppShell` ship typed"),
  ('docs/getting-started.md', "**`FdyMenu`** · **`FdyCombo<TValue>`**", "**`FdyMenu`** · **`FdyResizer`** (`@bind-Size`) · **`FdyCombo<TValue>`**"),
  ('docs/agent-onboarding.md', "FdyMenu · FdyAppShell**", "FdyMenu · FdyResizer · FdyAppShell**"),
  ('docs/integrations.md', "`FdyMenu` /\n> `FdyAppShell`, with plain", "`FdyMenu` /\n> `FdyResizer` / `FdyAppShell`, with plain"),
  ('docs/integrations.md', "`FdyMenu` / `FdyAppShell` with `@bind`", "`FdyMenu` / `FdyResizer` / `FdyAppShell` with `@bind`"),
]
for path, old, new in edits:
    src = open(path, encoding='utf-8').read()
    n = src.count(old)
    assert n == 1, f'{path}: expected one match for {old!r}, found {n}'
    open(path, 'w', encoding='utf-8').write(src.replace(old, new))
print('lists updated')
PY
```

If a line has been rewrapped since plan time and its match fails, find the list with `grep -n "FdyMenu" <file>` and insert `FdyResizer` after `FdyMenu` in that list's own separator style.

- [ ] **Step 7: Run green**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" node --test browser/resizer-wrappers.mjs browser/shell-resize-wrappers.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail)"
node --test test/docs.test.mjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
```

Expected: `resizer-wrappers.mjs` 18 of 18 and `shell-resize-wrappers.mjs` unchanged, all passing; `docs.test.mjs` passes (prop parity, wrapper lists, no raw hook in a Vue or React wrapper); `typecheck-clean`.

- [ ] **Step 8: Mutation checks**

| File | Replace | With | Test that must fail |
|---|---|---|---|
| `adapters/core/resizer.js` | `if (edge === 'left') return -dx;` | `if (edge === 'left') return dx;` | `a drag reports the settled size once` (both stacks) |
| `adapters/core/resizer.js` | `if (overridden) options.onChange(null);` | `options.onChange(null);` | `a double-click resets` (the second reset reports) |
| `adapters/core/resizer.js` | `    if (after !== before) options.onChange(after);` | `    options.onChange(after);` | `the arrows step 16px` |
| `adapters/core/resizer.js` | `if (!EDGES.includes(props.edge)) {` | `if (false) {` | `a missing controls or an unknown edge` |
| `adapters/core/resizer.js` | `!props.property.startsWith('--')` | `false` | `a property without --` |
| `adapters/vue/components/FdyResizer.vue` | `    if (size !== props.size) emit('update:size', size);` | (empty) | `Vue: a size outside the bounds is clamped` |
| `adapters/vue/components/FdyResizer.vue` | `  if (el !== null) syncPaneResizer(el, config());` | (empty) | `Vue: a changed max re-syncs aria-valuemax` |
| `adapters/react/components/FdyResizer.tsx` | `if (size !== props.size && props.onSizeChange !== undefined) props.onSizeChange(size);` | (empty) | `React: a size outside the bounds is clamped` |
| `adapters/react/components/FdyResizer.tsx` | `  }, [min, max]);` | `  }, []);` | `React: a changed max re-syncs aria-valuemax` |
| `adapters/react/components/FdyResizer.tsx` | `  assertResizerProps(props);` | (empty) | `React: a missing controls or an unknown edge` |


- [ ] **Step 9: Gates**

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 238`; blazor-server `# pass 20`; `typecheck-clean`; full browser `# tests 869`, `# pass 869`, `# fail 0`, `# skipped 0`; `total files: 256`; privacy grep empty.

- [ ] **Step 10: Commit**

```bash
cd "<repo>"
git add adapters/core/resizer.js adapters/core/resizer.d.ts adapters/vue/components/FdyResizer.vue adapters/react/components/FdyResizer.tsx adapters/vue/index.js adapters/vue/index.d.ts adapters/react/index.js adapters/react/index.d.ts browser/resizer-wrappers.mjs browser/entries/vue-resizer.js browser/entries/react-resizer.tsx browser/fixtures/vue-resizer.html browser/fixtures/react-resizer.html browser/harness.mjs package.json COMPONENTS.md README.md README.id.md docs/getting-started.md docs/agent-onboarding.md docs/integrations.md
dashcheck
git commit -F - <<'MSG'
feat(resizer): FdyResizer for Vue and React (#150)

Both render the handle without the raw hook and drive it through a new
adapters/core/resizer.js, which follows freeday-resizer.js: a drag, the
axis arrows, Home, End and a double-click, with the size reported once
it settles. It reuses the shell's bounds and step from app-shell.js,
which is not edited. A stored size is clamped and the clamp reported,
a changed min or max only re-syncs the ARIA values, and a missing or
invalid controls, edge or property throws an Error naming it.
FdyResizer joins every list of the typed wrappers.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 9: Cross-cutting docs, release notes, and the final gates (`#149`, `#150`, spec §8, §9.5)

**Files:**
- Modify: `COMPONENTS.md` (Menu section prose, the `FdyMenu` typed paragraph, the `FdyPopover` typed paragraph), `docs/index.html` (menu demo, a new `sec-resizer` section, its nav link, EN entries, `TXT` entries, the translation selectors), `CHANGELOG.md` (`[Unreleased]`), `NEXT-UP.md` (two rows changed, two rows added), `docs/agent-onboarding.md` (the recent-additions table), `USAGE.md` (§7, the "Resizable sidebar" paragraph)
- Not modified: `CLAUDE.md` (spec question 16), `HANDOFF.md` and every version stamp (no bump in this plan), `package.json` `version`.

**Interfaces:** none. Prose and demos only; the test counts do not move.

**Existing assertions that change:** none. The docs guards that read these files (`every fdy- class it names exists in the kit`, the wrapper lists, `the public version stamps match package.json`, the `<h1>` guard, the `<p>` margin guard) must stay green.

Every block of new prose below goes through `/humanizer:humanizer` before the commit. Code, class names, attributes and paths are left as they are.

- [ ] **Step 1: `COMPONENTS.md`, Menu section**

BEFORE:

```markdown
  1rem check column, so the labels line up; the check is drawn in the item's own colour.
```

AFTER:

```markdown
  1rem check column, so the labels line up; the check is drawn in the item's own colour.
- Header (`#149`): `<li role="none" class="fdy-menu__header">` as the menu's first child holds free content,
  such as a name, an email and a role badge. It is not an item: the arrows skip it, and a click on it neither
  selects nor closes. Point the menu's `aria-describedby` at it, so a screen reader reads it once when the menu
  opens. Put no controls in it; a menu's only focus stops are its items.
- Label (`#149`): `<span class="fdy-menu__label">` before a `<ul role="group">` in the same `<li role="none">`
  names the group through `aria-labelledby`. Its radios form one set, apart from the menu's other radios.
```

BEFORE (the heading is unique):

```markdown
### Typed wrapper: `<FdyMenu>`
```

AFTER:

````markdown
An account menu with a header and a labelled group:

```html
<div class="fdy-menu-wrap" data-fdy-menu>
  <button class="fdy-btn fdy-btn--ghost" id="acct-t" type="button" aria-haspopup="menu" aria-expanded="false">Account</button>
  <ul class="fdy-menu" role="menu" aria-labelledby="acct-t" aria-describedby="acct-h" hidden>
    <li role="none" class="fdy-menu__header" id="acct-h"><strong>Ani Wijaya</strong> <span class="fdy-badge">Admin</span>
      <div class="fdy-text-muted">ani@example.com</div></li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none">
      <span class="fdy-menu__label" id="scope-l">Customer scope</span>
      <ul role="group" aria-labelledby="scope-l">
        <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="true">All customers</button></li>
        <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="false">My customers</button></li>
      </ul>
    </li>
    <li role="none"><hr class="fdy-menu__sep"></li>
    <li role="none"><button class="fdy-menu__item" type="button" role="menuitem">Sign out</button></li>
  </ul>
</div>
```

### Typed wrapper: `<FdyMenu>`
````

- [ ] **Step 2: `COMPONENTS.md`, the `FdyMenu` typed paragraph**

BEFORE (lines 840 and 841 at plan time):

```markdown
use `aria-disabled="true"` instead, which keeps the item focusable and inert. Two items with one `key` throw an
`Error` in Vue and React and an exception in Blazor. Vue and React throw a `TypeError` naming the missing import
```

AFTER:

```markdown
use `aria-disabled="true"` instead, which keeps the item focusable and inert. A key appears once in the whole
menu, groups included: a repeated key, a separator or a group inside a group, or a group without a label throws an
`Error` in Vue and React and an `ArgumentException` in Blazor, naming the key or the group. Vue and React throw a
`TypeError` naming the missing import
```

Then, still in the `FdyMenu` subsection, BEFORE (type the real U+2014 for `<EMDASH>`):

```markdown
### Props <EMDASH> `<FdyMenu>`
```

AFTER:

````markdown
A header and a labelled group, typed (`#149`). The header is the `header` slot (Vue), the `header` prop (React) or
`HeaderContent` (Blazor). A group is a row `{ group, items }` (Blazor `FdyMenuItem.Group(label, items…)`), and its
radios form one set. Vue and React render the header only when the slot or node shows something; Blazor renders it
whenever `HeaderContent` is set.

```vue
<FdyMenu v-model:open="acctOpen" :items="acctItems" @select="pick">
  <template #trigger>Account</template>
  <template #header><strong>{{ user.name }}</strong> <span class="fdy-badge">{{ user.role }}</span></template>
</FdyMenu>
```

```tsx
const acctItems: FdyMenuRow[] = [{ group: 'Customer scope', items: scopeItems }, { separator: true }, { key: 'out', label: 'Sign out' }];

<FdyMenu open={acctOpen} onOpenChange={setAcctOpen} items={acctItems} onSelect={pick} trigger="Account"
         header={<><strong>{user.name}</strong> <span className="fdy-badge">{user.role}</span></>} />
```

```razor
<FdyMenu @bind-Open="_acctOpen" Items="AcctItems" OnSelect="Pick">
    <TriggerContent>Account</TriggerContent>
    <HeaderContent><strong>@_user.Name</strong> <span class="fdy-badge">@_user.Role</span></HeaderContent>
</FdyMenu>

@code {
    private IReadOnlyList<FdyMenuItem> AcctItems => new[]
    {
        FdyMenuItem.Group("Customer scope", ScopeItems),
        FdyMenuItem.Separator(),
        new FdyMenuItem("out", "Sign out"),
    };
}
```

`triggerDisabled` (Blazor `TriggerDisabled`) renders the trigger as a native disabled button: no click, no Tab stop,
no keys. When it turns on while the menu is open, the wrapper closes the menu and reports `false`, because a disabled
button cannot take focus back. A menu the app opens behind a trigger that is already disabled stays open. In Vue,
attributes that are not props fall through to the root `.fdy-menu-wrap`, so style the trigger with `triggerClass`,
or with `:deep()` from a scoped style.

### Props <EMDASH> `<FdyMenu>`
````

(`ScopeItems` in the Blazor example is a `FdyMenuItem[]`; `params` takes the array as it is.)

- [ ] **Step 3: `COMPONENTS.md`, the `FdyPopover` typed paragraph**

BEFORE:

```markdown
no trigger or panel). Blazor `Align` is `"start"` or `"end"`; any other value throws `ArgumentException`.
```

AFTER:

```markdown
no trigger or panel). Blazor `Align` is `"start"` or `"end"`; any other value throws `ArgumentException`.

`triggerDisabled` (Blazor `TriggerDisabled`, `#149`) renders the trigger as a native disabled button: no click, no
Tab stop, no keys. When it turns on while the panel is open, the wrapper closes the panel and reports `false`. A
panel the app opens behind a trigger that is already disabled stays open. In Vue, attributes that are not props fall
through to the root `[data-fdy-popover]` element, so style the trigger with `triggerClass`, or with `:deep()` from a
scoped style.
```

- [ ] **Step 4: `docs/index.html`**

In `#sec-menu`, the Indonesian description. BEFORE:

```html
dan kolom centangnya muncul sendiri. Butuh <code>freeday-menu.js</code>.</p>
```

AFTER:

```html
dan kolom centangnya muncul sendiri. <code>.fdy-menu__header</code> memuat nama dan email di atas item tanpa menjadi item, dan <code>.fdy-menu__label</code> menamai satu grup radio. Butuh <code>freeday-menu.js</code>.</p>
```

The account menu demo, BEFORE (unique):

```html
        <div class="fdy-btn-split" data-fdy-menu>
```

AFTER:

```html
        <div class="fdy-menu-wrap" data-fdy-menu>
          <button class="fdy-btn fdy-btn--ghost" id="demo-acct-t" type="button" aria-haspopup="menu" aria-expanded="false">Akun</button>
          <ul class="fdy-menu" role="menu" aria-labelledby="demo-acct-t" aria-describedby="demo-acct-h" hidden>
            <li role="none" class="fdy-menu__header" id="demo-acct-h"><strong>Ani Wijaya</strong> <span class="fdy-badge">Admin</span><div class="fdy-text-muted">ani@contoh.id</div></li>
            <li role="none"><hr class="fdy-menu__sep"></li>
            <li role="none">
              <span class="fdy-menu__label" id="demo-acct-g">Cakupan pelanggan</span>
              <ul role="group" aria-labelledby="demo-acct-g">
                <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="true">Semua pelanggan</button></li>
                <li role="none"><button class="fdy-menu__item" type="button" role="menuitemradio" aria-checked="false">Pelanggan saya</button></li>
              </ul>
            </li>
            <li role="none"><hr class="fdy-menu__sep"></li>
            <li role="none"><button class="fdy-menu__item" type="button" role="menuitem">Keluar</button></li>
          </ul>
        </div>
        <div class="fdy-btn-split" data-fdy-menu>
```

The new section, BEFORE (unique):

```html
    <section class="doc-section" id="sec-screen">
```

AFTER:

```html
    <section class="doc-section" id="sec-resizer">
      <h2>Pengubah ukuran panel</h2>
      <p class="doc-desc">Pegangan seret di tepi panel mana pun (<code>.fdy-resizer</code>) dengan aturan pegangan sidebar shell: seret, panah sumbunya, Home dan End ke batas, klik ganda kembali ke ukuran bawaan. Ukuran ditulis sebagai custom property di elemen induk dan dilaporkan lewat <code>fdy-resize</code> saat berhenti. Knob <code>--fdy-resizer-color</code>, <code>--fdy-resizer-w</code> dan <code>--fdy-resizer-band</code> mengubah tampilan kedua pegangan sekaligus, dan <code>.fdy-resizer--accent</code> memberi garis primary di atas pita lembut. Butuh <code>freeday-resizer.js</code>.</p>
      <div class="doc-demo" style="flex-direction:column;align-items:stretch;gap:var(--space-6)">
        <div style="display:flex;height:160px;border:var(--bw) solid var(--color-border);border-radius:var(--radius-md)">
          <div class="doc-pane" style="flex:1;min-width:0;padding:var(--space-4)">Percakapan</div>
          <div class="fdy-resizer" data-fdy-resizer aria-controls="demo-pane-a" data-fdy-resizer-edge="left" data-fdy-resizer-var="--demo-pane-a-w"
               data-fdy-resizer-min="200" data-fdy-resizer-max="480" data-fdy-text-resize="Ubah lebar panel"></div>
          <aside class="doc-pane" id="demo-pane-a" style="width:var(--demo-pane-a-w, 280px);padding:var(--space-4);border-left:var(--bw) solid var(--color-border)">Panel artefak</aside>
        </div>
        <div style="display:flex;height:160px;border:var(--bw) solid var(--color-border);border-radius:var(--radius-md)">
          <div class="doc-pane" style="flex:1;min-width:0;padding:var(--space-4)">Percakapan</div>
          <div class="fdy-resizer fdy-resizer--accent" data-fdy-resizer aria-controls="demo-pane-b" data-fdy-resizer-edge="left" data-fdy-resizer-var="--demo-pane-b-w"
               data-fdy-resizer-min="200" data-fdy-resizer-max="480" data-fdy-text-resize="Ubah lebar panel"></div>
          <aside class="doc-pane" id="demo-pane-b" style="width:var(--demo-pane-b-w, 280px);padding:var(--space-4);border-left:var(--bw) solid var(--color-border)">Dengan aksen</aside>
        </div>
      </div>
    </section>

    <section class="doc-section" id="sec-screen">
```

The nav link, BEFORE:

```html
          <a class="fdy-nav__item" href="#sec-screen">Layar bisnis</a>
```

AFTER:

```html
          <a class="fdy-nav__item" href="#sec-resizer">Pengubah ukuran panel</a>
          <a class="fdy-nav__item" href="#sec-screen">Layar bisnis</a>
```

In the `NAV` map, BEFORE:

```js
'#sec-screen': 'Business screen',
```

AFTER:

```js
'#sec-resizer': 'Pane resizer', '#sec-screen': 'Business screen',
```

The EN section entries, BEFORE:

```js
    'sec-screen': { h2: 'Example: one business screen',
```

AFTER:

```js
    'sec-resizer': { h2: 'Pane resizer', desc: 'A drag handle on any edge of a pane (<code>.fdy-resizer</code>) with the shell sidebar handle\'s rules: a drag, the arrows of its axis, Home and End to the bounds, a double-click back to the default size. The size is written as a custom property on the parent element and reported through <code>fdy-resize</code> when it settles. The knobs <code>--fdy-resizer-color</code>, <code>--fdy-resizer-w</code> and <code>--fdy-resizer-band</code> restyle both handles at once, and <code>.fdy-resizer--accent</code> draws a primary line over a soft band. Needs <code>freeday-resizer.js</code>.' },
    'sec-screen': { h2: 'Example: one business screen',
```

The EN menu entry, BEFORE:

```js
and the check column appears on its own. Needs <code>freeday-menu.js</code>.' },
```

AFTER:

```js
and the check column appears on its own. <code>.fdy-menu__header</code> holds a name and an email above the items without being an item, and <code>.fdy-menu__label</code> names one radio group. Needs <code>freeday-menu.js</code>.' },
```

In `TXT`, BEFORE:

```js
    'Urutkan': 'Sort',
```

AFTER:

```js
    'Akun': 'Account', 'Cakupan pelanggan': 'Customer scope', 'Semua pelanggan': 'All customers', 'Pelanggan saya': 'My customers', 'Keluar': 'Sign out',
    'Percakapan': 'Conversation', 'Panel artefak': 'Artifact panel', 'Dengan aksen': 'With the accent', 'Ubah lebar panel': 'Resize panel',
    'Urutkan': 'Sort',
```

In the demo-chrome selector list, BEFORE:

```js
.fdy-menu__item, .fdy-nav__label,
```

AFTER:

```js
.fdy-menu__item, .fdy-menu__label, #sec-resizer .doc-pane, .fdy-nav__label,
```

And the handle labels, BEFORE:

```js
    document.querySelectorAll('.fdy-app__resizer[aria-label]').forEach((el) => trAttr(el, 'aria-label', en));
```

AFTER:

```js
    document.querySelectorAll('.fdy-app__resizer[aria-label], .fdy-resizer[aria-label]').forEach((el) => trAttr(el, 'aria-label', en));
```

Open `docs/index.html` in Chrome once (`file://`), switch to EN and back, drag both demo handles, and check that the account menu's arrows skip the header and the label.

- [ ] **Step 5: `CHANGELOG.md`**

BEFORE:

```markdown
## [4.1.0] - 2026-12-08
```

AFTER:

```markdown
## [Unreleased]

**Header menu, grup berlabel, trigger nonaktif, pengubah ukuran panel.** Rilis minor dari catatan `#149` dan `#150`.
Spec: `docs/superpowers/specs/2026-12-08-v4-2-menu-header-design.md`.

### Added
- **Header menu** (`#149`). `<li role="none" class="fdy-menu__header">` sebagai anak pertama menu memuat konten
  bebas: nama, email, lencana peran. Ia bukan item: panah melewatinya, kliknya tidak memilih dan tidak menutup, dan
  `aria-describedby` menu menunjuk ke sana. `FdyMenu` menerimanya lewat slot `header` (Vue), prop `header` (React)
  dan `HeaderContent` (Blazor). Di Vue dan React, slot atau node yang tidak merender apa pun tidak menghasilkan header.
- **Grup berlabel** (`#149`). `.fdy-menu__label` di depan `<ul role="group">` menamai grupnya lewat
  `aria-labelledby`, dan radio di dalamnya satu set. Di `FdyMenu` barisnya `{ group, items }` (tipe `FdyMenuGroup`,
  `items` kini `FdyMenuRow[]`), di Blazor `FdyMenuItem.Group(label, items…)`. Kunci harus unik di seluruh menu, grup
  hanya berisi item, dan labelnya tidak boleh kosong. Pelanggaran melempar `Error` (Vue, React) atau
  `ArgumentException` (Blazor) yang menyebut kunci atau grupnya.
- **`triggerDisabled`** di `FdyMenu` dan `FdyPopover` (`#149`, Blazor `TriggerDisabled`). Trigger menjadi tombol
  `disabled` bawaan. Bila nilainya berubah menjadi `true` saat panel terbuka, wrapper menutup panel dan melaporkan
  `false`.
- **Knob tampilan resizer** (`#150`): `--fdy-resizer-color`, `--fdy-resizer-w` dan `--fdy-resizer-band`, dibaca
  oleh `.fdy-app__resizer` dan `.fdy-resizer`. `.fdy-resizer--accent` memberi garis `--color-primary-strong` di atas
  pita `--color-primary-soft`, dipasang di pegangan itu sendiri atau di leluhur mana pun. Tanpa knob, pegangan shell
  tampil persis seperti di 4.1.0.
- **Pengubah ukuran panel** (`#150`): `.fdy-resizer` dan `freeday-resizer.js` untuk tepi panel mana pun
  (`data-fdy-resizer-edge`), dengan aturan pegangan shell: seret, panah sumbunya (16px), Home dan End ke batas, klik
  ganda kembali ke bawaan, dan satu `fdy-resize` saat ukuran berhenti. Ukuran ditulis sebagai custom property di
  elemen induk. `FreedayResizer.setSize` menerapkan ukuran yang disimpan app. Wrapper `FdyResizer` ada di Vue
  (`v-model:size`), React (`size` dan `onSizeChange`) dan Blazor (`@bind-Size`).

### Changed
- **`FdyMenu` Blazor memeriksa kuncinya sendiri** (`#149`) dan melempar `ArgumentException` untuk kunci ganda, juga
  di level atas. Di 4.1 yang melempar adalah renderer Blazor.

### Untuk app
- Ganti menu akun tulisan sendiri di atas `FdyPopover` dengan header `FdyMenu`.
- Kembalikan label cakupan ke dalam menu sebagai grup (`{ group, items }`, Blazor `FdyMenuItem.Group`).
- Hapus tombol nonaktif cadangan di samping `FdyMenu` atau `FdyPopover`, lalu pakai `triggerDisabled`.
- Hapus override `.fdy-app__resizer::after`, lalu pakai knob `--fdy-resizer-*` atau `.fdy-resizer--accent`.
- Ganti pengubah ukuran panel tulisan sendiri dengan `.fdy-resizer` atau `FdyResizer`.

## [4.1.0] - 2026-12-08
```

- [ ] **Step 6: `NEXT-UP.md`**

BEFORE:

```markdown
| Handle resize sidebar (4.1.0): area sentuh 8px di bawah 24px WCAG 2.5.8, belum ada cara tanpa seret untuk 2.5.7 selain papan ketik, belum ada `aria-valuetext`; mengubah `sidebarMin`/`Max` tidak meng-clamp ulang lebar yang tersimpan | app pertama yang dipakai dengan sentuhan atau pembaca layar di layar itu |
| `FdyMenu` bertipe belum bisa membuat beberapa set radio (tak ada grup di `FdyMenuItem`); menu bersarang: keydown sebaiknya memakai `defaultPrevented` agar Escape dan Tab dari menu dalam tetap sampai ke menu luar, dan `menuItems` ikut menghitung item menu dalam | app pertama yang butuh dua set radio atau menu bersarang |
```

AFTER:

```markdown
| Handle resize sidebar (4.1.0) dan `.fdy-resizer` (4.2.0): area sentuh 8px di bawah 24px WCAG 2.5.8, belum ada cara tanpa seret untuk 2.5.7 selain papan ketik, belum ada `aria-valuetext`; mengubah `sidebarMin`/`Max` atau `min`/`max` tidak meng-clamp ulang ukuran yang tersimpan | app pertama yang dipakai dengan sentuhan atau pembaca layar di layar itu |
| Menu bersarang: keydown sebaiknya memakai `defaultPrevented` agar Escape dan Tab dari menu dalam tetap sampai ke menu luar, dan `menuItems` ikut menghitung item menu dalam | app pertama yang butuh menu bersarang |
| Pegangan sidebar shell belum memakai primitif `.fdy-resizer`: aturan seret, tombol dan klik gandanya kini ditulis dua kali (`src/freeday-app-shell.js` dan `adapters/core/app-shell.js` di satu sisi, `src/freeday-resizer.js` dan `adapters/core/resizer.js` di sisi lain); tampilannya sudah berbagi knob | perubahan perilaku ketiga yang harus mendarat di kedua pegangan |
| `FdyPopover` tidak menerapkan sendiri permintaan bernilai sama (`FdyMenu` sudah sejak 4.1): app yang menolak `false` dari `triggerDisabled` memegang `open` true dengan panel tersembunyi, dan klik trigger berikutnya tidak membukanya sampai `open` berubah | app pertama yang menolak penutupan itu |
```

Remove the row "Uji `FdyMenu` Blazor …": Task 4b did it.

- [ ] **Step 7: `docs/agent-onboarding.md` and `USAGE.md`**

`docs/agent-onboarding.md`, BEFORE:

```markdown
| `kind: 'radio'` / `'checkbox'` items in `FdyMenu` (raw: `role="menuitemradio"` / `"menuitemcheckbox"`) | a menu of actions with hand-drawn ticks and your own "which one is on" bookkeeping |
```

AFTER:

```markdown
| `kind: 'radio'` / `'checkbox'` items in `FdyMenu` (raw: `role="menuitemradio"` / `"menuitemcheckbox"`) | a menu of actions with hand-drawn ticks and your own "which one is on" bookkeeping |
| the `header` slot or prop on `FdyMenu` (Blazor `HeaderContent`; raw: `.fdy-menu__header`) | an account menu hand-built on `FdyPopover` to fit a name and an email above the items |
| `{ group, items }` rows in `FdyMenu` (Blazor `FdyMenuItem.Group`; raw: `.fdy-menu__label` over `role="group"`) | a scope label moved out of the menu because the typed rows had only one radio set |
| `triggerDisabled` on `FdyMenu` and `FdyPopover` (Blazor `TriggerDisabled`) | a lookalike disabled button rendered beside the menu while it is locked |
| `.fdy-resizer` with `freeday-resizer.js`, or `FdyResizer` | your own pane resizer on mouse listeners, and an override of `.fdy-app__resizer::after` to make the shell handle match it |
```

`USAGE.md` §7, BEFORE:

```markdown
   shell reports and hand it back on the next visit; the kit keeps nothing.
```

AFTER:

```markdown
   shell reports and hand it back on the next visit; the kit keeps nothing. Any other pane edge (a detail
   panel beside a list, an artifact panel beside a chat, a console under an editor) takes `.fdy-resizer` or
   `FdyResizer`, never a second shell. Both handles read the same look knobs, so `.fdy-resizer--accent` on
   `.fdy-app` restyles the sidebar handle and the pane handles together.
```

- [ ] **Step 8: Run the humanizer, then every gate**

Run `/humanizer:humanizer` over every prose block added in Steps 1 to 7 (COMPONENTS, docs/index.html descriptions in both languages, CHANGELOG, NEXT-UP, agent-onboarding, USAGE) and over the commit message below. Apply its edits to prose only.

Then all eight gates, plus two checks on the plan's own promises:

```bash
cd "<repo>"
git grep -n -E "/User[s]/" -- docs/superpowers/plans/2026-12-08-v4-2-menu-header.md
git diff --stat main -- src/freeday-app-shell.js adapters/core/app-shell.js src/freeday-menu.js src/freeday-popover.js tokens/tokens.json test/token-snapshot.test.mjs
```

Expected: `js-checked` only; `# pass 286`, `# fail 0`; Blazor `Passed: 238`; blazor-server `# pass 20`; `typecheck-clean`; full browser `# tests 869`, `# pass 869`, `# fail 0`, `# skipped 0`; `total files: 256`; the privacy grep and the `/Users/` grep print nothing; the `git diff --stat` prints nothing (the shell's handle code, the menu and popover enhancers, the tokens and the token snapshot are as 4.1.0 left them).

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add COMPONENTS.md docs/index.html CHANGELOG.md NEXT-UP.md docs/agent-onboarding.md USAGE.md
dashcheck
git commit -F - <<'MSG'
docs: menu header, groups, disabled triggers and the pane resizer (#149, #150)

COMPONENTS gains the header and label bullets, an account menu, the
typed header and group examples in three stacks, and the
triggerDisabled sentences for FdyMenu and FdyPopover. The live docs
get an account menu demo and a pane resizer section in both languages.
CHANGELOG opens [Unreleased] with an "Untuk app" list, NEXT-UP narrows
the menu row to nested menus and records moving the shell handle onto
the primitive, and the onboarding table and USAGE section 7 point at
the new parts.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

---

### Task 10: Chart plot knobs and `format="count"` (`#151`, spec §10)

Added by the controller 2026-12-08 after the owner folded note #151 into 4.2.0. Runs after Task 9. The spec §10 is
the requirement text; values there are exact.

**Files:**
- Modify: `src/components/chart.css` (`.fdy-chart-xy__plot`), regenerate `dist/freeday.css` and `dist/freeday.bundle.css` (`node tokens/build.mjs`)
- Modify: `src/freeday-chart.js` (`makeFormat`, the y-domain block before `var TICKS = 4;`, the tick loops that use `TICKS`), copy byte-identical to `dist/freeday-chart.js` and rebuild `dist/freeday.js` the way the repo does (see how commit 4b6b52d produced its dist files)
- Modify: `adapters/vue/components/FdyChart.vue`, `adapters/react/components/FdyChart.tsx` (the `format` union), `adapters/blazor/FdyChart.razor.cs` (the `Format` doc comment)
- Test: `browser/chart-count.mjs` (new, add to `scripts.test:browser`), the chart wrapper spec that already covers `FdyChart` props (find it with `grep -ln "FdyChart" browser/*.mjs`), the Blazor `FdyChart` bUnit file
- Docs: `COMPONENTS.md` §Charts bullets (Format, Sizing, Axis type) and the `FdyChart` `format?` row; `CHANGELOG.md` `[Unreleased]` (Indonesian, in the sections Task 9 created: Added + "Untuk app"); `docs/index.html` one `format="count"` line chart in the chart section with Indonesian `doc-desc` and its EN TXT entry

**Requirements:**
1. CSS exactly as spec §10.1. No other chart rule changes.
2. `makeFormat('count')` returns `function (v) { return Math.round(v).toLocaleString(); }`.
3. For `count` only, replace the y-domain with spec §10.2's three steps. Implement it as one small pure function
   (e.g. `countAxis(dataMin, dataMax)` returning `{ base, top, ticks }`) and make the tick loops use the returned
   `ticks` instead of the `TICKS` constant for count charts. Every other format must produce byte-identical output to
   4.1.0: keep `niceCeil` and `TICKS = 4` on that path.
4. Tests (real Chrome; tick text read from `.fdy-chart-xy__tick` elements):
   - count series with max 1, 2, 3, 5, 10, 100 give exactly the tick lists in spec §10.2;
   - a `number` chart with max 1 still gives `0, 0.25, 0.5, 0.75, 1` (unchanged path);
   - the count chart's tooltip text for a value shows a whole number (hover with CDP `Input.dispatchMouseEvent`);
   - in a 2000px-wide container, `--fdy-chart-plot-max-h: 20rem` set on an ancestor caps the plot at 320px with its
     width still ~2000px, and the measured tick font size still equals `--fdy-chart-tick-size`;
   - with no knob the plot height is width × 9/16 (±1px); `--fdy-chart-plot-ratio: 2 / 1` gives width / 2.
   - Vue and React: `format="count"` renders `data-fdy-format="count"` and whole ticks; Blazor bUnit: `Format="count"` renders the attribute.
5. Mutation checks: the count branch of `makeFormat`; the step rule (e.g. force `step = range / 4`); the `ticks`
   wiring in the loop; each CSS knob. Back up to `/private/tmp/claude-501/t10-mut-*.bak`, restore with cp, confirm with cmp.
6. Gates: node suite, `npm run test:blazor`, `npm run test:blazor-server`, both typechecks, the FULL browser suite
   (name any failing test before a rerun), `npm pack --dry-run`, the privacy grep and the dash check. Prose through
   the humanizer rules (no em/en dashes, no "not X but Y", no one-line closers).

**Commit:** `feat(chart): plot height knobs and whole-number count ticks (#151)`

---

### Task 11: `.fdy-list--flush` and grouped rows (`#152`, spec §11)

Added by the controller 2026-12-08 after note #152 arrived. Runs after Task 10. Spec §11 is the requirement text;
its CSS is exact.

**Files:**
- Modify: `src/components/list.css` (append the §11.1 and §11.2 rules after the existing divider rule, with a short comment each), regenerate `dist/freeday.css` and `dist/freeday.bundle.css` (`node tokens/build.mjs`)
- Test: `browser/list-flush.mjs` (new) + fixture under `browser/fixtures/`, added to `scripts.test:browser`; `test/contrast.test.mjs` only if the muted-on-surface pairing the header uses is not already gated
- Docs: `COMPONENTS.md` §List (bullets for `--flush`, `__group` / `__grouphead` with the markup sample, the `data-density="compact"` sentence, and add the new classes to the class index the docs test reads), `docs/index.html` (a flush grouped list demo in the list section, Indonesian `doc-desc`, EN TXT entry), `CHANGELOG.md` `[Unreleased]` (Indonesian, into the existing Added list and "Untuk app")

**Requirements:** spec §11.1-§11.3, every test bullet in §11.3, in both themes where colour is read. Hover through
CDP `Input.dispatchMouseEvent`, never a synthetic event. Mutation checks: each of the three new rules and each flush
property (back up to `/private/tmp/claude-501/t11-mut-*.bak`, restore with cp, confirm with cmp). Gates: node suite,
both typechecks, the FULL browser suite (name any failing test before a rerun), `npm pack --dry-run`, the privacy
grep and the dash check. Prose through the humanizer rules. No version bump.

**Commit:** `feat(list): a flush list for panes, and grouped rows (#152)`

### Task 12: Number field buttons follow a value set by code (`#153`, spec §12)

**Files:**
- Modify: `src/freeday-number.js` (copy byte-identical to `dist/freeday-number.js`; `node tokens/build.mjs` rebuilds `dist/freeday.js`)
- Modify: `browser/number.mjs`, `browser/fixtures/vanilla-number.html` (if the fixture needs a field at min)
- Create: `browser/number-wrappers.mjs`, `browser/entries/vue-number.js`, `browser/entries/react-number.tsx` (follow an existing wrapper test such as `browser/chart-count.mjs` + `browser/entries/*-chart-count.*` for how entries are built and served)
- Maybe: `test/blazor-server/` page + a case in `browser/blazor-server.mjs` (spec §12.3)
- Modify: `COMPONENTS.md` §Number field, `CHANGELOG.md` `[Unreleased]`, `NEXT-UP.md`

**Interfaces:** none new. `window.FreedayNumber` keeps `{ init, initAll }`.

- [ ] **Step 1: Failing raw test.** In `browser/number.mjs`, add a test "a value set by code moves the buttons": field `min=0 max=10 value=0`; assert minus disabled; `evalJS("numX.value = '3'")`; assert minus enabled; `numX.value = '0'` → minus disabled; `numX.valueAsNumber = 10` → plus disabled; record events and assert none fired; `numX.value` reads `'10'`. Untouched second field: `setAttribute('value','5')` → both buttons enabled. Run: it fails on the first code-set assertion.
- [ ] **Step 2: Implement** in `initNumber`, after `sync` is defined:

```js
    /* Frameworks write the `value` property and fire no event (#153), so the setter is the only
       moment the enhancer can see. Chain to the descriptor in effect, the element's own when React
       has already installed its value tracker, so its onChange dedupe keeps working. */
    ['value', 'valueAsNumber'].forEach(function (name) {
      var inEffect = Object.getOwnPropertyDescriptor(input, name)
        || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, name);
      Object.defineProperty(input, name, {
        configurable: true,
        enumerable: inEffect.enumerable,
        get: function () { return inEffect.get.call(this); },
        set: function (v) { inEffect.set.call(this, v); sync(); },
      });
    });
```

  and add `'value'` to the MutationObserver `attributeFilter`. Extend the header comment with the hydration limit (spec §12.2). Run the raw test: passes.
- [ ] **Step 3: Vue + React test** (`browser/number-wrappers.mjs`), per spec §12.3, including the React tracker assertion. Mutation: replace `Object.getOwnPropertyDescriptor(input, name) ||` with nothing; the React tracker assertion must fail; restore.
- [ ] **Step 4: Blazor Server case** per spec §12.3, or a written reason in the report.
- [ ] **Step 5: Docs.** COMPONENTS bullet (English), CHANGELOG `[Unreleased]` entry + "Untuk app" line (Indonesian), NEXT-UP row for `form.reset()` with its trigger (Indonesian). Prose rules: no em/en dashes, no "not X but Y".
- [ ] **Step 6: Gates.** node suite, `npm run test:blazor`, `npm run test:blazor-server`, both typechecks, full browser suite, `npm pack --dry-run` count, src/dist byte parity, privacy grep, dash check. Commit `feat(number): the step buttons follow a value set by code (#153)`.

### Task 13: A neutral chart colour (`#154`, spec §13)

**Files:**
- Modify: `src/freeday-chart.js` `colorVar` (~61) and its comment (~57-60); copy byte-identical to `dist/freeday-chart.js`; `node tokens/build.mjs` rebuilds `dist/freeday.js`
- Modify: `test/contrast.test.mjs` (new assertion), a chart browser test (`browser/chart-count.mjs` or nearest)
- Modify: doc comments in `adapters/vue/components/FdyChart.vue`, `adapters/react/components/FdyChart.tsx`, `adapters/blazor/FdyChart.razor.cs`
- Modify: `COMPONENTS.md` §Charts, `CHANGELOG.md` `[Unreleased]`

**Interfaces:** none new; `neutral` is one more accepted colour name.

- [ ] **Step 1: Failing browser test** per spec §13.2: computed fill of the neutral slice equals the computed `--color-text-subtle` (resolve both through `getComputedStyle` on a probe element) in light and dark. Run: fails (today it resolves `var(--color-neutral)`, which is unset).
- [ ] **Step 2: Implement:**

```js
  function colorVar(name) {
    name = name || 'primary';
    if (name === 'neutral') return 'var(--color-text-subtle)';
    return name.indexOf('chart-') === 0 ? 'var(--' + name + ')' : 'var(--color-' + name + ')';
  }
```

  Update the comment above it to name `neutral` and why it maps to the subtle ink (the `.fdy-status` plain dot). Test passes.
- [ ] **Step 3: Contrast assertion** in `test/contrast.test.mjs`: `--color-text-subtle` on `--color-surface` ≥ 3.0 (AA_UI) in both themes and under `slate`/`grey`/`stone`, with a comment naming the chart use. Follow how the file already builds per-theme / per-neutral token maps; if it has no per-neutral map, assert per theme and say so in the report. Mutation: point light `text-subtle` at a pale shade in a scratch copy of the resolved map (do not edit tokens.json or the snapshot test), see it fail.
- [ ] **Step 4: Docs** per spec §13.2 (COMPONENTS English, CHANGELOG Indonesian). Prose rules: no em/en dashes, no "not X but Y".
- [ ] **Step 5: Gates.** node suite, both typechecks, `npm run test:blazor`, full browser suite, pack count, src/dist parity, privacy grep, dash check. Commit `feat(chart): a neutral colour for a category that is neither good nor bad (#154)`.
