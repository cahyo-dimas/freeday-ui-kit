# Quiet defaults (4.0.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the 4.0.0 breaking defaults from note `#145` and `NEXT-UP.md` §4: a neutral ghost button, a neutral bare badge and avatar, table hover on activatable rows only with `--hover-all` / `hoverAll` as the way back, and `FdyDatepicker`'s month mode removed from the typed wrappers.

**Architecture:** Four CSS and wrapper changes, each a task with its own browser proof, then one docs task. Colours are proven in a real engine against tokens painted by probes, in both themes, with real CDP pointer moves. Removed API is proven by the docs prop-parity test (Vue, React) and a bUnit reflection test (Blazor). No token, no contrast pair and no enhancer (`src/*.js`) changes.

**Tech Stack:** CSS on Tier 2/3 tokens (`src/components/*.css`, built by `node tokens/build.mjs` into `dist/`), Vue 3.5 SFC, React 19 TSX, Blazor net8.0 RCL, node:test, xunit + bUnit, Chrome over CDP (`browser/harness.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-07-v4-quiet-defaults-design.md` (approved 2026-12-07). Do not edit it.

## Spec questions

These came out of reading the code. The plan follows the recommendation in each; the owner can overrule before execution.

1. **The neutral badge fill reverses a documented decision.** `COMPONENTS.md` §Badge ("There is no filled neutral on purpose…") and the comment over `test/css.test.mjs` "the neutral status badge stays unfilled" (lines 578-596) argue that a neutral pill body would be invisible against the surface. The spec picks `--color-surface-3`. Measured under the default `slate` neutral: the body is 1.14:1 on `--color-surface` and 1.07:1 on the light app ground (`--color-surface-2`); 1.33:1 and 1.22:1 in dark. The ink, `--color-text` on `--color-surface-3`, is 15.07:1 light and 12.39:1 dark, a pair the contrast gate already asserts. **Recommendation:** follow the spec. The neutral button has shipped this exact fill with a transparent edge since 3.38.0, and spec §8 already says the text carries a status. Task 2 rewrites the test comment (assertions unchanged) and Task 5 rewrites the COMPONENTS.md paragraphs. The alternative the owner could choose instead is a `--color-border` edge on the bare badge, which this plan does not do.
2. **`browser/monthpicker.mjs` also pins the retired wrapper mode.** Spec §6 and §9 name `browser/month-mode.mjs`, but `browser/monthpicker.mjs` has two more tests ("Vue/React: deprecated mode="month" behaves exactly as before", lines 179-213 and 239-245), and its entries `browser/entries/vue-monthpicker.js` / `react-monthpicker.tsx` mount two `FdyDatepicker` instances with `mode: 'month'`. They cannot run once the prop is gone. **Recommendation:** Task 4 removes the two parity tests and the two `dep` pickers, and the remaining monthpicker tests wait for two triggers instead of four.
3. **`README.md:102` and `README.id.md:100` say there is no `.fdy-btn--primary`.** Spec §10 does not list the READMEs. After Task 1 the class exists (with `--ghost` only). **Recommendation:** Task 5 corrects both lines.

## Global Constraints

Verbatim from the brief:

- Commit only on feat/v4-quiet-defaults. Never push, tag, publish or bump the version (the owner releases).
- Never edit test/token-snapshot.test.mjs. No new tokens are needed; if a task seems to need one, stop.
- Never stage improvement-notes/.
- No client or app names in any public file: cite note numbers only (#145, #16, #064).
- Components use only Tier 2/3 tokens, never raw hex/px.
- Prose in CHANGELOG, HANDOFF and NEXT-UP is Indonesian; COMPONENTS, USAGE and agent-onboarding are English; `doc-desc` in docs/index.html is Indonesian. New prose follows the humanizer rules: no em or en dashes, no "not X but Y", no one-line closers.
- Commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Verify interactive behaviour with real CDP input, never synthetic .click().

Operational, binding for every task:

- Repo root, written `<repo>` below: the folder that holds `package.json`. Its path has spaces, so always quote it. Every command starts with `cd "<repo>"`.
- **Baselines at plan time:** `node --test` `# pass 286` / `# fail 0`; `npm run test:blazor` 197 passed; `npm run test:browser` 669 tests, `# fail 0`, `# skipped 0`. Task 1 Step 1 re-reads them. If they differ, write the real values down and shift every later "Expected" count by the same difference.
- **Expected counts after each task** (relative to the baselines): node 286 → 286 → 286 → 286 → 285 → 285; Blazor 197 → 197 → 197 → 197 → 196 → 196; browser 669 → 677 → 683 → 686 → 680 → 680.
- Gates at the end of every task, in this order:
  1. `node tokens/build.mjs`, then `git status --short dist/` shows only `dist/freeday.css` and `dist/freeday.bundle.css` for a CSS task and nothing for a task without CSS, and `git diff --quiet -- 'dist/*.js' && echo js-identical` prints `js-identical`.
  2. `node --test 2>&1 | grep -E "^# (pass|fail)"`.
  3. `npm run test:blazor 2>&1 | tail -3`.
  4. `npm run typecheck:react` and `npm run typecheck:vue` (the second needs `npm ci --prefix tools/vue-strict` once per clone; run it in Task 1 Step 1).
  5. The task's browser specs, then the full suite: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^# (tests|pass|fail|skipped)"`. A run that reports skipped tests is not a pass.
- macOS has no `timeout`: cap any long run with `perl -e 'alarm N; exec @ARGV' <cmd>`.
- Browser fixtures load `dist/`, so `node tokens/build.mjs` runs before every browser run, mutation runs included.
- Mutation checks: copy the file to `$SCRATCH` (your session scratchpad directory; temp files go nowhere else), apply the one-line mutation given, rebuild, run, see the **named** test fail, copy the file back, rebuild, run again, see it pass, and confirm `git diff` on the file shows only the task's intended change. After restoring a Blazor source file, `touch` it: MSBuild otherwise keeps the mutant DLL because the restored file carries an older mtime.
- Staging by explicit path only; never `git add -A`, `git add .` or `-f`; never stage `improvement-notes/`, `.superpowers/`, `browser/.build/`, `bin/`, `obj/`. `jq` is absent: use `python3` for JSON.
- Code style (owner's rules): explicit types and return types, no `any`, no default parameter values on C# methods (`[Parameter]` defaults are fine), comments in English, comments describe the current state.
- The RTK hook may summarise `grep` output. If a result reads summarised, rerun it as `rtk proxy grep …`.
- Prose in Task 5 (and every commit message) goes through `/humanizer:humanizer` before commit. Blocks of code, inline code, class names, paths and commands are not touched by it.

## Decisions settled before execution

Do not reopen these. If the code contradicts one, stop and report.

| # | Decision | Why |
|---|---|---|
| 1 | `.fdy-btn--text` keeps its accent ink. | Spec §2 out of scope: a text button reads as a link, and `#145` does not name it. |
| 2 | The pressed state of every button keeps the accent. | Spec §2, §3: `.fdy-btn--ghost[aria-pressed="true"]` comes later in `button.css` and wins. |
| 3 | `.fdy-btn--ghost.fdy-btn--danger`, `.fdy-btn--ghost.fdy-btn--success` and the ghost inside `.fdy-appbar--primary` do not change. | Spec §2. Task 1's "unchanged" test guards all three. |
| 4 | `.fdy-badge-ov` does not change. | Spec §2: it is already a neutral pill. Task 2's neighbour test guards it. |
| 5 | No new token and no new contrast pair. | Spec §8: every new default sits on `--color-text` over `--color-surface`, `-2` or `-3`, already asserted by `test/contrast.test.mjs`. |
| 6 | `.fdy-btn--ghost.fdy-btn--primary` goes after the `--success` block and before the pressed rule. | Spec §3. Specificity read from the code: `.fdy-btn--ghost.fdy-btn--primary` (0,2,0) beats `.fdy-btn--ghost` (0,1,0); its `:hover` (0,3,0) beats `.fdy-btn--ghost:hover` (0,2,0); `.fdy-btn--ghost[aria-pressed="true"]` (0,2,0) and its `:hover` (0,3,0) come later and win over both. |
| 7 | `.fdy-btn--primary` alone has no rule. | Spec §3: on a solid button it changes nothing. Task 1 asserts the solid button reads identically with and without it. |
| 8 | No wrapper renders a `.fdy-badge` or `.fdy-avatar`. | Code fact (`grep -rn "fdy-badge\|fdy-avatar" adapters src/*.js`): nothing to migrate. The kit-owned ghost buttons (calendar Move and toolbar, `FdyCfl`, `FdyPopover` trigger default, `FdyTable` clear-selection, `FdyTableFilter` reset, `freeday-table.js` reset) turn neutral with the class, as spec §3 intends. |
| 9 | `adapters/vue/rangeField.ts` and `adapters/react/rangeField.ts` stay. | Code fact: `FdyDateRange` (`layout="single"`) provides them; the month mode never used them. Spec §6 removes such helpers only "if nothing else uses them". |
| 10 | `adapters/react/index.d.ts` does not change for the table. | It re-exports `FdyTableProps` from `FdyTable.tsx`; the prop lives there. It changes in Task 4 (drop `type FdyDatepickerMode`). |
| 11 | Vue and React `hoverAll` get a browser proof (two new entries in `browser/table-hover.mjs`). | Spec §9 only names prop parity, which proves a declaration, not that the class is rendered. |
| 12 | The typed "no mode is the day picker" guard in `browser/month-mode.mjs` goes with the month cases. | Its claim (a month cell navigates and commits nothing until a day is picked) is already asserted for Vue and React by `browser/adapter.mjs` `assertMonthDrill` ("choosing a month must not change the value"). |
| 13 | `test/blazor/FdyDatepickerMonthTests.cs` (3 tests) is replaced by `test/blazor/FdyDatepickerSeedTests.cs` (2 tests). | The old file writes `Mode` and cannot compile once it is gone; its one mode-free claim (no `data-mode` on a day seed) moves to the new file. |
| 14 | `test/docs.test.mjs` "the deprecated `mode` prop says so in the type, on every stack (#080)" is deleted; "the month grid rule lives in adapters/core…" stays. | The first guards markers that no longer exist. The second still holds: `FdyDatepicker` imports `adapters/core/month-grid.js` for its days → months → years drill. |
| 15 | `browser/table-hover.mjs` hovers with `p.hoverCenter` (CDP `mouseMoved`) instead of `p.clickCenter`. | A hover test should not click; both are real CDP input. |
| 16 | In `docs/index.html` the hero's `▲ 18%` badge goes neutral with no markup change. | It is a figure beside the sparkline, not a target. The demos that mean accent get `--primary`: a "Ghost primary" button, a `--primary` badge and avatar in their galleries, and the playground options. |
| 17 | `docs/index.html` `SEC2['sec-badge']` gets the missing English for the badge section's second paragraph. | Code fact: `setLang` pairs `SEC2[id][i]` with the `i + 1`-th `.doc-desc` by index, and the badge section has three paragraphs but one `SEC2` entry, so EN mode puts the overlay text on the tone paragraph. Task 5 edits that paragraph, so it fixes the pairing. |
| 18 | Not touched: `HANDOFF.md` (the owner writes it at release), `examples/` (pinned copies of `dist/` and built bundles), `docs/getting-started.md` (its `fdy-btn fdy-btn--primary` on a solid Save is a no-op), the WebKit suite, `test/blazor-server/`. | Out of the spec's file list, and none of them breaks. |
| 19 | The CHANGELOG entry is `## [Unreleased]`. | The owner turns it into `## [4.0.0]` and bumps the version at release. |

## File Map

| File | Change | Task |
|---|---|---|
| `src/components/button.css` | neutral ghost, `--ghost --primary`, neutral-button comment | 1 |
| `browser/quiet-defaults.mjs`, `browser/fixtures/quiet-defaults.html` | create (T1), append (T2) | 1, 2 |
| `package.json` | `browser/quiet-defaults.mjs` in `test:browser` | 1 |
| `src/components/badge.css`, `src/components/avatar.css` | neutral base, `--primary` | 2 |
| `test/css.test.mjs` | comment over the `--outline` guard (lines 578-596) | 2 |
| `src/components/table.css` | default hover rules, `--hover-all`, comments | 3 |
| `adapters/vue/components/FdyTable.vue`, `adapters/react/components/FdyTable.tsx` | `hoverActionable` → `hoverAll` | 3 |
| `adapters/blazor/FdyTable.razor`, `adapters/blazor/FdyTable.razor.cs` | `HoverActionable` → `HoverAll` | 3 |
| `test/blazor/FdyTableHoverTests.cs` | `HoverAll` | 3 |
| `browser/table-hover.mjs`, `browser/fixtures/vanilla-table-hover.html` | new default, button row, `--hover-all`, wrapper cases | 3 |
| `browser/entries/vue-table-hover.js`, `browser/entries/react-table-hover.tsx`, `browser/fixtures/vue-table-hover.html`, `browser/fixtures/react-table-hover.html` | create | 3 |
| `browser/harness.mjs` | register the two table-hover entries (T3), drop the two month-mode entries (T4) | 3, 4 |
| `COMPONENTS.md` | `hoverAll` props row (T3), datepicker rows and month-mode text (T4), buttons, badge, avatar, table prose (T5) | 3, 4, 5 |
| `adapters/vue/components/FdyDatepicker.vue`, `adapters/react/components/FdyDatepicker.tsx` | remove `mode` and its branches | 4 |
| `adapters/vue/index.d.ts`, `adapters/react/index.d.ts` | month comment; React drops `FdyDatepickerMode` | 4 |
| `adapters/vue/components/FdyMonthpicker.vue` | header comment | 4 |
| `adapters/blazor/FdyDatepicker.razor`, `adapters/blazor/FdyDatepicker.razor.cs`, `adapters/blazor/FdyMonthpicker.razor.cs` | remove `Mode`, the enum, the pragma; comments | 4 |
| `test/blazor/FdyDatepickerMonthTests.cs` | delete | 4 |
| `test/blazor/FdyDatepickerSeedTests.cs` | create | 4 |
| `test/docs.test.mjs` | delete the `#080` deprecation test (lines 836-878) | 4 |
| `browser/month-mode.mjs` | keep the raw cases only | 4 |
| `browser/monthpicker.mjs`, `browser/entries/vue-monthpicker.js`, `browser/entries/react-monthpicker.tsx`, `browser/fixtures/vue-monthpicker.html`, `browser/fixtures/react-monthpicker.html` | drop the deprecated-parity pickers and tests | 4 |
| `browser/entries/vue-month-mode.js`, `browser/entries/react-month-mode.tsx`, `browser/fixtures/vue-month-mode.html`, `browser/fixtures/react-month-mode.html` | delete | 4 |
| `USAGE.md`, `docs/index.html`, `docs/agent-onboarding.md`, `README.md`, `README.id.md`, `CHANGELOG.md`, `NEXT-UP.md` | docs and release notes | 5 |

---

### Task 1: Neutral ghost button (spec §3)

**Files:**
- Modify: `src/components/button.css:34-35` (ghost rest and hover), insert after line 63 (accent ghost), `:65-69` (neutral-button comment)
- Create: `browser/quiet-defaults.mjs`, `browser/fixtures/quiet-defaults.html`
- Modify: `package.json` (`scripts.test:browser`)
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes: `withPage`, `findChrome`, and the page methods `evalJS`, `waitFor`, `hoverCenter` from `browser/harness.mjs`.
- Produces: the class `.fdy-btn--primary` (meaningful only with `--ghost`); in `browser/quiet-defaults.mjs` the module-level helpers `PAINT(expr: string): string`, `TOKEN(name: string): string`, `STYLE(id: string, prop: string): string`, `style(p, id, prop): Promise<string>`, `token(p, name): Promise<string>`, `paint(p, expr): Promise<string>`, `settles(p, id, prop, name): Promise<void>`, `setTheme(p, theme): Promise<boolean>`, `away(p): Promise<void>`, the constants `PAGE`, `skip`, `TRANSPARENT`, `THEMES`; the fixture's `#away` element, which stays the last element of `<body>`. Task 2 appends to both files and uses these names.

**Existing assertions that pinned the accent ghost:** none. `grep -rn "btn--ghost" test/*.mjs browser/*.mjs webkit/*.mjs` finds three users and none compares the plain ghost's colour with a primary token: `browser/state.mjs:63` asserts `danger-ghost` ink differs from `ghost-plain` ink (danger-strong against text: still differs), `browser/calendar-move.mjs:57,75,91` compares class strings, `browser/cfl-async.mjs:22` is a selector. They stay unchanged and must stay green.

- [ ] **Step 1: Read the baselines and install the Vue typecheck tools**

```bash
cd "<repo>"
git branch --show-current && git status --short
node --test 2>&1 | grep -E "^# (pass|fail)"
npm run test:blazor 2>&1 | tail -3
npm ci --prefix tools/vue-strict
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" caffeinate -i perl -e 'alarm 1500; exec @ARGV' npm run test:browser 2>&1 | grep -E "^# (tests|pass|fail|skipped)"
```

Expected: branch `feat/v4-quiet-defaults`, clean tree; `# pass 286`, `# fail 0`; `Passed!  - Failed: 0, Passed: 197`; `typecheck-clean`; `# tests 669`, `# fail 0`, `# skipped 0`. Record the real numbers. If anything fails, stop and report.

- [ ] **Step 2: Write the fixture**

Create `browser/fixtures/quiet-defaults.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>Freeday: quiet defaults (4.0.0)</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; }</style>
</head>
<body>
<!-- #145: the accent marks the one primary action. A ghost button is a secondary action and reads
     no primary token unless it asks for one with --primary. -->
<button id="solid" class="fdy-btn" type="button">Save</button>
<button id="solid-primary" class="fdy-btn fdy-btn--primary" type="button">Save</button>
<button id="ghost" class="fdy-btn fdy-btn--ghost" type="button">Export</button>
<button id="ghost-primary" class="fdy-btn fdy-btn--ghost fdy-btn--primary" type="button">Export</button>
<button id="ghost-danger" class="fdy-btn fdy-btn--ghost fdy-btn--danger" type="button">Delete</button>
<button id="ghost-success" class="fdy-btn fdy-btn--ghost fdy-btn--success" type="button">Approve</button>
<button id="ghost-pressed" class="fdy-btn fdy-btn--ghost" type="button" aria-pressed="true">List</button>
<button id="text" class="fdy-btn fdy-btn--text" type="button">More</button>
<header class="fdy-appbar fdy-appbar--primary">
  <button id="bar-ghost" class="fdy-btn fdy-btn--ghost" type="button">Help</button>
</header>
<div id="away" style="height:40px">away</div>
</body>
</html>
```

- [ ] **Step 3: Write the failing spec**

Create `browser/quiet-defaults.mjs`:

```js
/* Browser regression spec: the 4.0.0 quiet defaults (#145). Run via `npm run test:browser`.
 * The accent marks the one primary action, the current nav item, focus and a pressed toggle. A ghost
 * button reads no primary token unless it carries --primary. Every colour is compared with the
 * token the engine resolves in the same scope, in the light and the dark theme, and every hover is a
 * real CDP pointer move. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'quiet-defaults.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const THEMES = ['light', 'dark'];

/* Any colour expression resolved by the engine: a probe paints it, the computed rgb() is the answer. */
const PAINT = (expr) => `(() => { const d = document.createElement('div'); d.style.color = ${JSON.stringify(expr)};
  document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })()`;
const TOKEN = (name) => PAINT(`var(${name})`);
const STYLE = (id, prop) => `getComputedStyle(document.getElementById('${id}'))[${JSON.stringify(prop)}]`;
const style = (p, id, prop) => p.evalJS(STYLE(id, prop));
const token = (p, name) => p.evalJS(TOKEN(name));
const paint = (p, expr) => p.evalJS(PAINT(expr));
/* The button transitions its background, so a read waits for the value instead of sleeping. */
const settles = async (p, id, prop, name) => {
  assert.ok(await p.waitFor(`${STYLE(id, prop)} === ${TOKEN(name)}`),
    `${id} ${prop} never reached ${name}: got ${await style(p, id, prop)}, want ${await token(p, name)}`);
};
const setTheme = (p, theme) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}'), true`);
const away = (p) => p.hoverCenter('#away');

for (const theme of THEMES) {
  test(`ghost (${theme}): rest inks with the text colour on the surface, edged with border-strong`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost', 'backgroundColor', '--color-surface');
      assert.equal(await style(p, 'ghost', 'color'), await token(p, '--color-text'));
      assert.equal(await style(p, 'ghost', 'borderTopColor'), await token(p, '--color-border-strong'));
      assert.notEqual(await style(p, 'ghost', 'color'), await token(p, '--color-primary-strong'),
        'a ghost is a secondary action and reads no primary token (#145)');
    });
  });

  test(`ghost (${theme}): a real hover moves to surface-2 and keeps the border-strong edge`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost', 'backgroundColor', '--color-surface');
      const rest = await style(p, 'ghost', 'backgroundColor');
      await p.hoverCenter('#ghost');
      await settles(p, 'ghost', 'backgroundColor', '--color-surface-2');
      assert.notEqual(await style(p, 'ghost', 'backgroundColor'), rest, 'the hover must be visible in this theme');
      assert.equal(await style(p, 'ghost', 'borderTopColor'), await token(p, '--color-border-strong'));
      assert.equal(await style(p, 'ghost', 'color'), await token(p, '--color-text'));
    });
  });

  test(`ghost --primary (${theme}): the 3.x accent ghost, at rest and under a real hover`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost-primary', 'backgroundColor', '--color-surface');
      assert.equal(await style(p, 'ghost-primary', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'ghost-primary', 'borderTopColor'), await token(p, '--color-border-strong'));
      await p.hoverCenter('#ghost-primary');
      await settles(p, 'ghost-primary', 'backgroundColor', '--color-primary-soft');
      assert.equal(await style(p, 'ghost-primary', 'borderTopColor'), await token(p, '--color-primary-border'));
      assert.equal(await style(p, 'ghost-primary', 'color'), await token(p, '--color-primary-strong'));
    });
  });

  test(`unchanged (${theme}): ghost danger and success, pressed ghost, app bar ghost, text, solid --primary`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      await settles(p, 'ghost-pressed', 'backgroundColor', '--color-primary-soft');
      assert.equal(await style(p, 'ghost-pressed', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'ghost-pressed', 'borderTopColor'), await token(p, '--color-primary-border'));
      await p.hoverCenter('#ghost-pressed');
      await settles(p, 'ghost-pressed', 'backgroundColor', '--color-primary-soft');
      assert.equal(await style(p, 'ghost-pressed', 'borderTopColor'), await token(p, '--color-primary-border'),
        'the pressed rule comes after the ghost hover and keeps its accent edge');
      await away(p);
      assert.equal(await style(p, 'ghost-danger', 'color'), await token(p, '--color-danger-strong'));
      assert.equal(await style(p, 'ghost-danger', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'ghost-success', 'color'), await token(p, '--color-success-strong'));
      assert.equal(await style(p, 'ghost-success', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'bar-ghost', 'color'), await token(p, '--color-on-primary'));
      assert.equal(await style(p, 'bar-ghost', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'text', 'color'), await token(p, '--color-primary-strong'),
        'a text button reads as a link and keeps its accent ink');
      for (const prop of ['backgroundColor', 'backgroundImage', 'color', 'boxShadow']) {
        assert.equal(await style(p, 'solid-primary', prop), await style(p, 'solid', prop),
          `--primary on the solid button changes nothing (${prop})`);
      }
    });
  });
}
```

Add the spec to `package.json`. BEFORE (end of `scripts.test:browser`):

```
browser/stack-standalone.mjs browser/button-tones.mjs",
```

AFTER:

```
browser/stack-standalone.mjs browser/button-tones.mjs browser/quiet-defaults.mjs",
```

- [ ] **Step 4: Run it and see it fail**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" perl -e 'alarm 300; exec @ARGV' node --test browser/quiet-defaults.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected: `# tests 8`, `# fail 4`, `# skipped 0`. The four failures are `ghost (light|dark): rest inks with the text colour…` (got the primary-strong ink) and `ghost (light|dark): a real hover moves to surface-2…` (`never reached --color-surface-2`). The `--primary` and `unchanged` tests pass already: they guard what must survive the change.

- [ ] **Step 5: Implement**

In `src/components/button.css`, lines 34-35. BEFORE:

```css
.fdy-btn--ghost{background:var(--color-surface);color:var(--color-primary-strong);border-color:var(--color-border-strong);box-shadow:var(--shadow-1);}
.fdy-btn--ghost:hover{transform:none;background:var(--color-primary-soft);border-color:var(--color-primary-border);box-shadow:var(--shadow-1);}
```

AFTER:

```css
/* Ghost (4.0.0, #145): the secondary action, in text ink on the surface. The accent belongs to the
   one primary action, so a ghost reads no primary token unless it asks for one with --primary
   (below the --success block). Hover moves one surface step. */
.fdy-btn--ghost{background:var(--color-surface);color:var(--color-text);border-color:var(--color-border-strong);box-shadow:var(--shadow-1);}
.fdy-btn--ghost:hover{transform:none;background:var(--color-surface-2);border-color:var(--color-border-strong);box-shadow:var(--shadow-1);}
```

After line 63 (the last line of the success block). BEFORE:

```css
.fdy-btn--success[aria-pressed="true"]{background:var(--color-success-btn) linear-gradient(180deg,rgba(0,0,0,.14),rgba(0,0,0,0));box-shadow:inset 0 2px 6px rgba(0,0,0,.24);}

/* Neutral (#140): the quiet partner of a dialog's action, Cancel beside Delete or Approve. --ghost
   and --text carry primary ink, which beside a red or green action reads as a third colour and
   changes with every palette; this reads no primary token at all. Hover and pressed take
   border-strong, not border: in the dark theme border and surface-3 are the same shade, and the
   hover would not show. */
```

AFTER:

```css
.fdy-btn--success[aria-pressed="true"]{background:var(--color-success-btn) linear-gradient(180deg,rgba(0,0,0,.14),rgba(0,0,0,0));box-shadow:inset 0 2px 6px rgba(0,0,0,.24);}

/* Accent ghost: the 3.x ghost, for the one place an accent outline is meant. --primary means
   something only with --ghost; the solid button is already primary and has no rule for it. Placed
   after --danger and --success so the three never combine in a meaningful way (combining them is
   not supported), and before the pressed rule below, which wins. */
.fdy-btn--ghost.fdy-btn--primary{color:var(--color-primary-strong);}
.fdy-btn--ghost.fdy-btn--primary:hover{background:var(--color-primary-soft);border-color:var(--color-primary-border);}

/* Neutral (#140): the quiet partner of a dialog's action, Cancel beside Delete or Approve. --text
   carries primary ink, which beside a red or green action reads as a third colour and changes with
   every palette; this reads no primary token at all, and unlike --ghost it has no edge and no
   shadow. Hover and pressed take border-strong, not border: in the dark theme border and surface-3
   are the same shade, and the hover would not show. */
```

- [ ] **Step 6: Run it and see it pass**

```bash
cd "<repo>"
node tokens/build.mjs
git status --short dist/
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" perl -e 'alarm 300; exec @ARGV' node --test browser/quiet-defaults.mjs browser/state.mjs browser/button-tones.mjs browser/calendar-move.mjs browser/cfl-async.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected: `dist/` shows ` M dist/freeday.bundle.css` and ` M dist/freeday.css` only; `# fail 0`, `# skipped 0`.

- [ ] **Step 7: Mutation checks**

Each one: back up, mutate, `node tokens/build.mjs`, run `node --test browser/quiet-defaults.mjs` under `CHROME_BIN`, see the named failures, restore, rebuild, rerun green.

```bash
cd "<repo>"
cp src/components/button.css "$SCRATCH/button.css"
# M1: the ghost goes back to accent ink -> "ghost (light)…rest" and "ghost (dark)…rest" fail
perl -pi -e 's/^(\.fdy-btn--ghost\{background:var\(--color-surface\);color:)var\(--color-text\)/$1var(--color-primary-strong)/' src/components/button.css
cp "$SCRATCH/button.css" src/components/button.css
# M2: drop the accent ghost hover -> "ghost --primary (light|dark)" fail
perl -ni -e 'print unless /^\.fdy-btn--ghost\.fdy-btn--primary:hover\{/' src/components/button.css
cp "$SCRATCH/button.css" src/components/button.css
# M3: the ghost hover takes the accent edge again -> "ghost (light|dark): a real hover…" fail
perl -pi -e 's/^(\.fdy-btn--ghost:hover\{transform:none;background:var\(--color-surface-2\);border-color:)var\(--color-border-strong\)/$1var(--color-primary-border)/' src/components/button.css
cp "$SCRATCH/button.css" src/components/button.css
# M4: drop the ghost from the pressed rule -> "unchanged (light|dark)" fail
perl -pi -e 's/^\.fdy-btn--ghost\[aria-pressed="true"\],(\.fdy-btn--text\[aria-pressed="true"\]\{)/$1/' src/components/button.css
cp "$SCRATCH/button.css" src/components/button.css
node tokens/build.mjs && git diff --stat src/components/button.css
```

Expected: each mutation fails exactly the tests named in its comment; after the last restore, `git diff --stat` shows `src/components/button.css` with only the Step 5 change.

- [ ] **Step 8: Gates**

Run the Global Constraints gates. Expected: node `# pass 286` `# fail 0`; Blazor 197 passed; both typechecks clean; full browser `# tests 677`, `# fail 0`, `# skipped 0`.

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add src/components/button.css dist/freeday.css dist/freeday.bundle.css browser/quiet-defaults.mjs browser/fixtures/quiet-defaults.html package.json
git commit -F - <<'EOF'
feat(button)!: ghost is neutral, --ghost --primary keeps the accent (#145)

A ghost button inks with --color-text on the surface and hovers to
--color-surface-2. The 3.x accent ghost is fdy-btn--ghost fdy-btn--primary.
Pressed, ghost danger and success, the app bar ghost and --text keep
their look. browser/quiet-defaults.mjs reads the computed colours in
both themes under real CDP hover.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 2: Neutral badge and avatar (spec §4)

**Files:**
- Modify: `src/components/badge.css:2` (base) and insert `--primary` after it; `src/components/avatar.css:2` (base) and insert `--primary` after it
- Modify: `browser/quiet-defaults.mjs` (append), `browser/fixtures/quiet-defaults.html` (insert before `#away`)
- Modify: `test/css.test.mjs:578-596` (comment only)
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes from Task 1 (`browser/quiet-defaults.mjs`): `PAGE`, `skip`, `TRANSPARENT`, `THEMES`, `style`, `token`, `paint`, `setTheme`, `withPage`, `assert`; the fixture keeps `#away` as the last element of `<body>`.
- Produces: the classes `.fdy-badge--primary` and `.fdy-avatar--primary`.

**Existing assertions that pinned the accent badge or avatar:** none. `test/css.test.mjs` "the three tone families bind the whole scale" (lines 549-575) reads only `--tone-N` rules; "the neutral status badge stays unfilled…" (lines 597-604) reads only `.fdy-badge--outline`. Both stay green. Only the comment over the second (lines 578-596) states the 3.x default and is rewritten (Spec question 1). `test/contrast.test.mjs` asserts token pairs, which do not change.

- [ ] **Step 1: Extend the fixture**

In `browser/fixtures/quiet-defaults.html`. BEFORE:

```html
<div id="away" style="height:40px">away</div>
```

AFTER:

```html
<div>
  <span id="badge" class="fdy-badge">Draft</span>
  <span id="badge-success" class="fdy-badge fdy-badge--success">Paid</span>
  <span id="badge-primary" class="fdy-badge fdy-badge--primary">New</span>
  <span id="badge-outline" class="fdy-badge fdy-badge--outline">Archived</span>
  <span class="fdy-badge-wrap" aria-label="Inbox, 3 unread"><span>Inbox</span><span id="badge-ov" class="fdy-badge-ov" aria-hidden="true">3</span></span>
</div>
<div>
  <span id="avatar" class="fdy-avatar">BJ</span>
  <span id="avatar-primary" class="fdy-avatar fdy-avatar--primary">CD</span>
  <span id="avatar-tone" class="fdy-avatar fdy-avatar--tone-3">PT</span>
</div>
<div id="away" style="height:40px">away</div>
```

- [ ] **Step 2: Append the failing tests**

Append to the end of `browser/quiet-defaults.mjs`:

```js

const height = (p, id) => p.evalJS(`document.getElementById('${id}').getBoundingClientRect().height`);

for (const theme of THEMES) {
  test(`badge (${theme}): bare is neutral in the level badge's box; --primary is the 3.x accent`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      assert.equal(await style(p, 'badge', 'backgroundColor'), await token(p, '--color-surface-3'));
      assert.equal(await style(p, 'badge', 'color'), await token(p, '--color-text'));
      assert.equal(await style(p, 'badge', 'borderTopColor'), TRANSPARENT, 'the 1px edge stays, transparent');
      assert.equal(await style(p, 'badge', 'borderTopWidth'), await style(p, 'badge-success', 'borderTopWidth'));
      assert.notEqual(await style(p, 'badge', 'boxShadow'), 'none', 'the badge keeps its shadow');
      assert.equal(await height(p, 'badge'), await height(p, 'badge-success'), 'the same box as a level badge beside it');
      assert.equal(await style(p, 'badge-primary', 'backgroundColor'), await token(p, '--color-primary-soft'));
      assert.equal(await style(p, 'badge-primary', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'badge-primary', 'borderTopColor'), await paint(p, 'rgba(var(--color-primary-rgb), .22)'));
    });
  });

  test(`badge neighbours (${theme}): a level, --outline and the overlay badge are unchanged`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      assert.equal(await style(p, 'badge-success', 'backgroundColor'), await token(p, '--color-success-soft'));
      assert.equal(await style(p, 'badge-success', 'color'), await token(p, '--color-success-strong'));
      assert.equal(await style(p, 'badge-success', 'borderTopColor'), await paint(p, 'rgba(var(--color-success-rgb), .26)'));
      assert.equal(await style(p, 'badge-outline', 'backgroundColor'), TRANSPARENT);
      assert.equal(await style(p, 'badge-outline', 'color'), await token(p, '--color-text-muted'));
      assert.equal(await style(p, 'badge-outline', 'borderTopColor'), await token(p, '--color-border-strong'));
      assert.equal(await style(p, 'badge-ov', 'backgroundColor'), await token(p, '--color-inverse-surface'));
      assert.equal(await style(p, 'badge-ov', 'color'), await token(p, '--color-inverse-text'));
    });
  });

  test(`avatar (${theme}): bare is neutral; --primary is the 3.x accent; a tone keeps its pair`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await setTheme(p, theme);
      assert.equal(await style(p, 'avatar', 'backgroundColor'), await token(p, '--color-surface-3'));
      assert.equal(await style(p, 'avatar', 'color'), await token(p, '--color-text'));
      assert.equal(await style(p, 'avatar-primary', 'backgroundColor'), await token(p, '--color-primary-soft'));
      assert.equal(await style(p, 'avatar-primary', 'color'), await token(p, '--color-primary-strong'));
      assert.equal(await style(p, 'avatar-tone', 'backgroundColor'), await token(p, '--tone-3-bg'));
      assert.equal(await style(p, 'avatar-tone', 'color'), await token(p, '--tone-3-ink'));
    });
  });
}
```

- [ ] **Step 3: Run it and see it fail**

```bash
cd "<repo>"
node tokens/build.mjs
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" perl -e 'alarm 300; exec @ARGV' node --test browser/quiet-defaults.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected: `# tests 14`, `# fail 4`: `badge (light|dark)` (background is primary-soft) and `avatar (light|dark)` (background is primary-soft). The neighbour tests pass already.

- [ ] **Step 4: Implement**

`src/components/badge.css` line 2. BEFORE:

```css
.fdy-badge{display:inline-flex;align-items:center;gap:var(--space-1);font-family:var(--font-body);font-size:var(--text-xs);font-weight:var(--weight-semibold);line-height:1;white-space:nowrap;padding:.35em .7em;border-radius:var(--radius-full);color:var(--color-primary-strong);background:var(--color-primary-soft);border:var(--bw) solid rgba(var(--color-primary-rgb),.22);box-shadow:0 1px 1.5px rgba(16,14,30,.05);}
```

AFTER:

```css
/* Bare badge (4.0.0, #145): neutral, --color-text on --color-surface-3. It keeps its 1px edge,
   transparent, and its shadow, so it has the same box as a level badge beside it. --primary is the
   3.x accent look in one class. */
.fdy-badge{display:inline-flex;align-items:center;gap:var(--space-1);font-family:var(--font-body);font-size:var(--text-xs);font-weight:var(--weight-semibold);line-height:1;white-space:nowrap;padding:.35em .7em;border-radius:var(--radius-full);color:var(--color-text);background:var(--color-surface-3);border:var(--bw) solid transparent;box-shadow:0 1px 1.5px rgba(16,14,30,.05);}
.fdy-badge--primary{color:var(--color-primary-strong);background:var(--color-primary-soft);border-color:rgba(var(--color-primary-rgb),.22);}
```

`src/components/avatar.css` line 2. BEFORE:

```css
.fdy-avatar{display:inline-flex;align-items:center;justify-content:center;flex:none;width:2.5rem;height:2.5rem;border-radius:var(--radius-full);background:var(--color-primary-soft);color:var(--color-primary-strong);font-family:var(--font-body);font-weight:var(--weight-semibold);font-size:var(--text-sm);line-height:1;overflow:hidden;-webkit-user-select:none;user-select:none;}
```

AFTER:

```css
/* Bare avatar (4.0.0, #145): neutral, --color-text on --color-surface-3. --primary is the 3.x
   accent tint in one class. */
.fdy-avatar{display:inline-flex;align-items:center;justify-content:center;flex:none;width:2.5rem;height:2.5rem;border-radius:var(--radius-full);background:var(--color-surface-3);color:var(--color-text);font-family:var(--font-body);font-weight:var(--weight-semibold);font-size:var(--text-sm);line-height:1;overflow:hidden;-webkit-user-select:none;user-select:none;}
.fdy-avatar--primary{background:var(--color-primary-soft);color:var(--color-primary-strong);}
```

`test/css.test.mjs` lines 578-596, comment only. BEFORE:

```js
/* The NEUTRAL status badge is `.fdy-badge--outline`, and COMPONENTS.md now says so in as many
 * words, which is what this guard is here to keep true.
 *
 * A bare `.fdy-badge` wears primary ink on a primary tint, the pair the primary button wears, so a
 * status that means nothing in particular ("Not scheduled", "Read 0 of 3") reads as something to
 * click. `--outline` already answered that: it drops the fill. There is no second neutral modifier
 * because there is no neutral FILL to build one from. The only neutral surface step the token set
 * has is `--color-surface-2`, and a status pill sits either on `--color-surface` or on the app
 * ground, which IS `--color-surface-2`, so such a pill's body measures 1.00:1 to 1.10:1 against
 * what is behind it. The semantic fills live at 1.03:1 to 1.44:1 and get away with it because they
 * carry HUE; a neutral has none to carry, so the same luminance step buys a pill nobody can see.
 *
 * Dropping the fill is what makes the ink load-bearing: it is read against whatever surface the
```

AFTER:

```js
/* `.fdy-badge--outline` is the unfilled neutral badge, and COMPONENTS.md says so, which is what this
 * guard is here to keep true. The bare `.fdy-badge` is the filled neutral since 4.0.0 (#145):
 * `--color-text` on `--color-surface-3`, a pair test/contrast.test.mjs already asserts as body text.
 *
 * Dropping the fill is what makes the ink load-bearing: it is read against whatever surface the
```

(The rest of the comment, from "badge happens to sit on" to "on the role being painted. */", and the test body stay as they are.)

- [ ] **Step 5: Run it and see it pass**

```bash
cd "<repo>"
node tokens/build.mjs
git status --short dist/
node --test test/css.test.mjs 2>&1 | grep -E "^# (pass|fail)"
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" perl -e 'alarm 300; exec @ARGV' node --test browser/quiet-defaults.mjs browser/level.mjs browser/stat-meta.mjs browser/color-mix.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected: `dist/` shows the two CSS files only; `css.test.mjs` `# fail 0`; browser `# fail 0`, `# skipped 0` (`quiet-defaults.mjs` 14 of them).

- [ ] **Step 6: Mutation checks**

```bash
cd "<repo>"
cp src/components/badge.css "$SCRATCH/badge.css"; cp src/components/avatar.css "$SCRATCH/avatar.css"
# M1: the bare badge goes back to the accent fill -> "badge (light|dark)" fail
perl -pi -e 's/^(\.fdy-badge\{.*?)background:var\(--color-surface-3\)/$1background:var(--color-primary-soft)/' src/components/badge.css
cp "$SCRATCH/badge.css" src/components/badge.css
# M2: drop --primary from the badge -> "badge (light|dark)" fail on the --primary assertions
perl -ni -e 'print unless /^\.fdy-badge--primary\{/' src/components/badge.css
cp "$SCRATCH/badge.css" src/components/badge.css
# M3: --outline inks with text -> "badge neighbours (light|dark)" fail
perl -pi -e 's/^(\.fdy-badge--outline\{.*?)color:var\(--color-text-muted\)/$1color:var(--color-text)/' src/components/badge.css
cp "$SCRATCH/badge.css" src/components/badge.css
# M4: drop --primary from the avatar -> "avatar (light|dark)" fail
perl -ni -e 'print unless /^\.fdy-avatar--primary\{/' src/components/avatar.css
cp "$SCRATCH/avatar.css" src/components/avatar.css
node tokens/build.mjs && git diff --stat src/components/badge.css src/components/avatar.css
```

Rebuild and run `browser/quiet-defaults.mjs` after each mutation and after each restore. Expected: each mutation fails exactly the tests named; the final diff is the Step 4 change only.

- [ ] **Step 7: Gates**

Expected: node `# pass 286` `# fail 0`; Blazor 197; typechecks clean; full browser `# tests 683`, `# fail 0`, `# skipped 0`.

- [ ] **Step 8: Commit**

```bash
cd "<repo>"
git add src/components/badge.css src/components/avatar.css dist/freeday.css dist/freeday.bundle.css browser/quiet-defaults.mjs browser/fixtures/quiet-defaults.html test/css.test.mjs
git commit -F - <<'EOF'
feat(badge,avatar)!: neutral by default, --primary keeps the accent (#145)

A bare .fdy-badge and .fdy-avatar paint --color-surface-3 under
--color-text. The badge keeps its 1px edge, now transparent, and its
shadow, so it has the box of a level badge. fdy-badge--primary and
fdy-avatar--primary restore the 3.x look. Levels, tones, --outline and
.fdy-badge-ov are unchanged.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 3: Table hover default and `--hover-all` (spec §5)

**Files:**
- Modify: `src/components/table.css:22-33` (comments and the two hover rules), `:42-43` (activatable comment)
- Modify: `adapters/vue/components/FdyTable.vue:89-90, 410`; `adapters/react/components/FdyTable.tsx:117-118, 423`; `adapters/blazor/FdyTable.razor.cs:96-97`; `adapters/blazor/FdyTable.razor:33`
- Modify: `test/blazor/FdyTableHoverTests.cs` (whole file), `browser/table-hover.mjs` (whole file), `browser/fixtures/vanilla-table-hover.html` (whole file)
- Create: `browser/entries/vue-table-hover.js`, `browser/entries/react-table-hover.tsx`, `browser/fixtures/vue-table-hover.html`, `browser/fixtures/react-table-hover.html`
- Modify: `browser/harness.mjs:620-621` area (`buildEntries` list), `COMPONENTS.md:1733` (props row)
- Regenerate: `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Consumes: the neutral ghost hover from Task 1 (`--color-surface-2`), which the button-row test reads.
- Produces: the class `.fdy-table--hover-all`; the props `hoverAll?: boolean` (Vue `FdyTable.vue`, React `FdyTableProps`) and `[Parameter] public bool HoverAll { get; set; }` (Blazor `FdyTable<TRow>`). Removed: `.fdy-table--hover-actionable`, `hoverActionable`, `HoverActionable`.

**Existing assertions and fixtures that move:**

| Where | Today | After |
|---|---|---|
| `browser/fixtures/vanilla-table-hover.html:11` | `#opt` carries `fdy-table--hover-actionable` | no modifier: the default is under test |
| `browser/fixtures/vanilla-table-hover.html:20` | `#frozen` carries `fdy-table--hover-actionable` | `fdy-table fdy-table--sticky` only |
| `browser/fixtures/vanilla-table-hover.html:25-27` | `#plain`, "No modifier: unchanged" | replaced by `#all` (striped, `--hover-all`) and `#all-frozen` |
| `browser/table-hover.mjs:59-64` | "without the modifier, hover is unchanged" expects `plain-row` hover = surface-2 | replaced by "--hover-all tints every row again…" on `#all` |
| `browser/table-hover.mjs:22-29` | `hovered()` moves the pointer with `clickCenter` | `hoverCenter` (Decision 15) |
| `test/blazor/FdyTableHoverTests.cs:25-34` | `HoverActionable_adds_the_modifier` | `HoverAll_adds_the_modifier` |
| `test/blazor/FdyTableHoverTests.cs:36-45` | `Without_it_the_table_is_unchanged` asserts no `--hover-actionable` | `Without_it_the_table_carries_no_hover_modifier` asserts neither class |
| `COMPONENTS.md:1733` | `hoverActionable?` row | `hoverAll?` row (the prop-parity test reads it) |

- [ ] **Step 1: Write the failing tests: COMPONENTS row, Blazor, browser**

`COMPONENTS.md` line 1733. BEFORE:

```
| `hoverActionable?` | `boolean` | Hover only the rows that do something (`rowActivatable`), `.fdy-table--hover-actionable`. A tint on a row with no handler promises a target that is not there. Inert rows keep their resting colour, stripe included. Off by default so existing tables do not change; planned as the default for 4.0. |
```

AFTER:

```
| `hoverAll?` | `boolean` | Tint every body row on hover again, `.fdy-table--hover-all`, as every table did in 3.x. Without it only an activatable row (`rowActivatable`) answers the pointer. That includes the usual table where row click is off and the only actions are buttons inside the row: such a row gets no tint, and each button keeps its own hover. Turn it on when a tint helps reading rows that are not clickable, for example a wide table. Off by default. Blazor: `HoverAll`. |
```

Replace `test/blazor/FdyTableHoverTests.cs` with:

```csharp
using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// Only an activatable row answers the pointer by default (#16), so a plain table carries no hover
/// modifier. <c>HoverAll</c> reaches the table as the class that tints every row again.
/// </summary>
public class FdyTableHoverTests : BunitContext
{
    private sealed record Row(int Id);

    private static readonly IReadOnlyList<FdyTableColumn<Row>> Columns = new[]
    {
        new FdyTableColumn<Row> { Key = "id", Label = "Id", Value = r => r.Id },
    };

    public FdyTableHoverTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
    }

    [Fact]
    public void HoverAll_adds_the_modifier()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, new[] { new Row(1) })
            .Add(c => c.RowKey, r => r.Id)
            .Add(c => c.HoverAll, true));

        Assert.Contains("fdy-table--hover-all", cut.Find("table").ClassList);
    }

    [Fact]
    public void Without_it_the_table_carries_no_hover_modifier()
    {
        var cut = Render<FdyTable<Row>>(p => p
            .Add(c => c.Columns, Columns)
            .Add(c => c.Rows, new[] { new Row(1) })
            .Add(c => c.RowKey, r => r.Id));

        Assert.DoesNotContain("fdy-table--hover-all", cut.Find("table").ClassList);
        Assert.DoesNotContain("fdy-table--hover-actionable", cut.Find("table").ClassList);
    }
}
```

Replace `browser/fixtures/vanilla-table-hover.html` with:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<title>Freeday: only activatable rows answer the pointer</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 40px; } td { padding: 8px 12px; }</style>
<body>
  <span id="probe-hover" style="background:var(--color-surface-2)">probe</span>
  <span id="probe-surface" style="background:var(--color-surface)">probe</span>

  <!-- The 4.0.0 default: no modifier. -->
  <table class="fdy-table fdy-table--striped" id="opt">
    <tbody>
      <tr id="inert-odd"><td>Inert, odd</td></tr>
      <tr id="inert-even"><td>Inert, even (striped)</td></tr>
      <tr id="act" class="fdy-table__row--activatable" tabindex="0"><td>Opens the record</td></tr>
    </tbody>
  </table>

  <!-- The usual table: row click off, the only action a button in a cell. -->
  <table class="fdy-table" id="btn-only" style="margin-top:24px">
    <tbody>
      <tr id="btn-row"><td id="btn-row-text">INV-1042, row click off</td><td><button class="fdy-btn fdy-btn--ghost fdy-btn--sm" id="row-btn" type="button">Open</button></td></tr>
    </tbody>
  </table>

  <div class="fdy-table-scroll" style="margin-top:24px">
    <table class="fdy-table fdy-table--sticky" id="frozen">
      <tbody><tr id="frozen-row"><td class="fdy-table__freeze" id="freeze-cell">Frozen</td><td>Scrolls</td></tr></tbody>
    </table>
  </div>

  <!-- --hover-all: every row answers again, as every table did in 3.x. -->
  <table class="fdy-table fdy-table--striped fdy-table--hover-all" id="all" style="margin-top:24px">
    <tbody>
      <tr id="all-odd"><td>Hover-all, odd</td></tr>
      <tr id="all-even"><td>Hover-all, even (striped)</td></tr>
    </tbody>
  </table>

  <div class="fdy-table-scroll" style="margin-top:24px">
    <table class="fdy-table fdy-table--sticky fdy-table--hover-all" id="all-frozen">
      <tbody><tr id="all-frozen-row"><td class="fdy-table__freeze" id="all-freeze-cell">Frozen</td><td>Scrolls</td></tr></tbody>
    </table>
  </div>
  <div id="away" style="height:40px;margin-top:24px">away</div>
</body>
</html>
```

Create `browser/entries/vue-table-hover.js`:

```js
// Mount the real FdyTable.vue twice: once with the 4.0.0 default (row activation off, so no row
// answers the pointer) and once with `hoverAll`, which must reach the table as `.fdy-table--hover-all`.
import { createApp, h } from 'vue';
import FdyTable from '../../adapters/vue/components/FdyTable.vue';

const COLUMNS = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
];
const ROWS = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }];

createApp({
  render: () => [
    h('div', { id: 'plain' }, [
      h(FdyTable, { columns: COLUMNS, rows: ROWS, rowKey: (r) => r.code, ariaLabel: 'Default table' }),
    ]),
    h('div', { id: 'all' }, [
      h(FdyTable, { columns: COLUMNS, rows: ROWS, rowKey: (r) => r.code, hoverAll: true, ariaLabel: 'Hover-all table' }),
    ]),
  ],
}).mount('#app');
```

Create `browser/entries/react-table-hover.tsx`:

```tsx
// React twin of vue-table-hover.js.
import { createRoot } from 'react-dom/client';
import { FdyTable } from '../../adapters/react/components/FdyTable';
import type { FdyTableColumn } from '../../adapters/core/table-model';

type Row = { code: string; name: string };

const COLUMNS: FdyTableColumn<Row>[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
];
const ROWS: Row[] = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }];

function App(): JSX.Element {
  return (
    <>
      <div id="plain">
        <FdyTable<Row> columns={COLUMNS} rows={ROWS} rowKey={(r) => r.code} ariaLabel="Default table" />
      </div>
      <div id="all">
        <FdyTable<Row> columns={COLUMNS} rows={ROWS} rowKey={(r) => r.code} hoverAll ariaLabel="Hover-all table" />
      </div>
    </>
  );
}

createRoot(document.getElementById('app') as HTMLElement).render(<App />);
```

Create `browser/fixtures/vue-table-hover.html`:

```html
<!doctype html>
<meta charset="utf-8">
<title>fixture: vue FdyTable hover</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 40px; }</style>

<span id="probe-hover" style="background:var(--color-surface-2)">probe</span>
<div id="app"></div>
<div id="away" style="height:40px;margin-top:24px">away</div>

<script src="../.build/vue-table-hover.js"></script>
```

Create `browser/fixtures/react-table-hover.html`: the same file with `vue` replaced by `react` in the `<title>` and the script path (`../.build/react-table-hover.js`).

Register the entries in `browser/harness.mjs` `buildEntries`. BEFORE:

```js
      join(HERE, 'entries', 'vue-table-loading-text.js'),
      join(HERE, 'entries', 'react-table-loading-text.tsx'),
```

AFTER:

```js
      join(HERE, 'entries', 'vue-table-loading-text.js'),
      join(HERE, 'entries', 'react-table-loading-text.tsx'),
      join(HERE, 'entries', 'vue-table-hover.js'),
      join(HERE, 'entries', 'react-table-hover.tsx'),
```

Replace `browser/table-hover.mjs` with:

```js
/* Browser regression specs: table hover (#16, #064 in 3.x numbering).
 * Run via `npm run test:browser`; auto-skips without Chrome.
 *
 * Since 4.0.0 only an activatable row answers the pointer, and `.fdy-table--hover-all` (`hoverAll`,
 * `HoverAll`) tints every row again. :hover only exists under a real pointer, so rows are hovered
 * by a CDP mouse move, and the colours compared are the ones the engine computed.
 */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const PAGE = fixture('vanilla-table-hover.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const READY = `document.readyState === 'complete' && !!document.getElementById('away')`;

before(async () => {
  if (skip === false) await buildEntries();
});

const bg = (p, id) => p.evalJS(`getComputedStyle(document.getElementById('${id}')).backgroundColor`);
/* The transition on the row's background has to finish before the colour is read. */
const settle = () => new Promise((r) => setTimeout(r, 300));

async function hovered(p, id) {
  await p.hoverCenter('#' + id);
  await settle();
  const colour = await bg(p, id);
  await p.hoverCenter('#away');
  await settle();
  return colour;
}

test('an inert row does not answer the pointer, and a striped one keeps its stripe', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    const restOdd = await bg(p, 'inert-odd');
    const restEven = await bg(p, 'inert-even');
    assert.notEqual(restOdd, restEven, 'the table is striped, or this proves nothing');
    assert.equal(await hovered(p, 'inert-odd'), restOdd);
    assert.equal(await hovered(p, 'inert-even'), restEven, 'hover must not wipe the stripe');
  });
});

test('an activatable row still takes the hover tint', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    assert.equal(await hovered(p, 'act'), await bg(p, 'probe-hover'));
  });
});

test('a row whose only action is a button gets no tint, and the button keeps its own hover', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    const rest = await bg(p, 'btn-row');
    assert.equal(await bg(p, 'row-btn'), await bg(p, 'probe-surface'), 'the button rests on the surface');

    await p.hoverCenter('#btn-row-text');
    await settle();
    assert.equal(await bg(p, 'btn-row'), rest, 'row click is off, so the row must not promise one');

    await p.hoverCenter('#row-btn');
    assert.ok(await p.waitFor(`getComputedStyle(document.getElementById('row-btn')).backgroundColor
      === getComputedStyle(document.getElementById('probe-hover')).backgroundColor`),
    'the button inside the row still answers its own hover');
    await settle();
    assert.equal(await bg(p, 'btn-row'), rest, 'and the row under the button stays at rest');
  });
});

test('a frozen cell in an inert row stays opaque', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    await p.hoverCenter('#frozen-row td:last-child');
    await settle();
    assert.equal(await bg(p, 'freeze-cell'), await bg(p, 'probe-surface'),
      'transparent would let the scrolled cells show through it');
  });
});

test('--hover-all tints every row again, the stripe and the frozen cell included', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.waitFor(READY);
    const tint = await bg(p, 'probe-hover');
    assert.equal(await hovered(p, 'all-odd'), tint);
    assert.equal(await hovered(p, 'all-even'), tint, 'hover outranks the stripe, as in 3.x');
    await p.hoverCenter('#all-frozen-row td:last-child');
    await settle();
    assert.equal(await bg(p, 'all-freeze-cell'), tint, 'the frozen cell bands with its row');
  });
});

/* The wrappers render the class; the stylesheet does the rest. Proven per stack, since Vue and React
   are two implementations of one contract. */
async function assertWrapperHover(fixtureName) {
  await withPage(fixture(fixtureName), async (p) => {
    assert.ok(await p.waitFor(`!!document.querySelector('#plain tbody tr') && !!document.querySelector('#all tbody tr')`),
      'both tables to mount');
    const cls = (id) => p.evalJS(`[...document.querySelector('#${id} table').classList].join(' ')`);
    assert.doesNotMatch(await cls('plain'), /fdy-table--hover-(all|actionable)/, 'the default renders no hover modifier');
    assert.match(await cls('all'), /\bfdy-table--hover-all\b/, '`hoverAll` reaches the table as the class the stylesheet reads');

    const rowBg = (id) => p.evalJS(`getComputedStyle(document.querySelector('#${id} tbody tr')).backgroundColor`);
    const rest = await rowBg('plain');
    await p.hoverCenter('#plain tbody tr td');
    await settle();
    assert.equal(await rowBg('plain'), rest, 'a row with no activation does not answer the pointer');
    await p.hoverCenter('#all tbody tr td');
    await settle();
    assert.equal(await rowBg('all'), await bg(p, 'probe-hover'), 'under hoverAll it does');
  });
}

test('Vue FdyTable: no hover modifier by default, hoverAll renders .fdy-table--hover-all', { skip }, async () => {
  await assertWrapperHover('vue-table-hover.html');
});

test('React FdyTable: no hover modifier by default, hoverAll renders .fdy-table--hover-all', { skip }, async () => {
  await assertWrapperHover('react-table-hover.html');
});
```

- [ ] **Step 2: Run them and see them fail**

```bash
cd "<repo>"
node tokens/build.mjs
node --test test/docs.test.mjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
npm run test:blazor 2>&1 | grep -E "error|Failed|Passed" | head -5
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" perl -e 'alarm 300; exec @ARGV' node --test browser/table-hover.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected:
- `docs.test.mjs`: 2 failures. "COMPONENTS.md: every fdy- class it names exists in the kit" (`fdy-table--hover-all`), and "COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)" listing `FdyTable: \`hoverActionable\` is a Vue prop…`, `…a React prop…`, and `FdyTable: \`hoverAll\` is documented but neither adapter declares it`.
- Blazor: build error CS1061 (`FdyTable<…>` has no `HoverAll`).
- Browser: `# tests 7`, `# fail 5`: the inert-row, button-row, frozen-cell, Vue and React tests. "an activatable row still takes the hover tint" and "--hover-all tints every row again…" pass already.

- [ ] **Step 3: Implement the CSS**

`src/components/table.css` lines 22-33. BEFORE:

```css
/* The resting colour is also published as --_fdy-row-rest, so a row that must not answer the
   pointer can hover back to exactly what it was (see --hover-actionable). */
.fdy-table--striped tbody tr:nth-child(even){--_fdy-row-rest:var(--fdy-table-stripe,var(--color-surface-stripe));background:var(--_fdy-row-rest);}
.fdy-table tbody tr:hover{background:var(--_fdy-row-hover,var(--color-surface-2));}
/* Opt-in (#064): only a row that DOES something answers the pointer. A tint on a row with no click
   handler promises a target that is not there: people click the row, nothing happens, and the
   button they had to aim at was elsewhere in it. Striping, not hover, is what keeps the eye on a
   line. The inert row's hover resolves to its own resting colour, so a stripe survives it; a frozen
   cell falls back to its opaque surface, because it scrolls over its neighbours. */
.fdy-table--hover-actionable tbody tr:not(.fdy-table__row--activatable){--_fdy-row-hover:var(--_fdy-row-rest,transparent);}
.fdy-table--hover-actionable tbody tr:not(.fdy-table__row--activatable) td.fdy-table__freeze{--_fdy-row-hover:var(--_fdy-row-rest,var(--color-surface));}
```

AFTER:

```css
/* The resting colour is also published as --_fdy-row-rest, so a row that must not answer the
   pointer can hover back to exactly what it was (see the hover default below). */
.fdy-table--striped tbody tr:nth-child(even){--_fdy-row-rest:var(--fdy-table-stripe,var(--color-surface-stripe));background:var(--_fdy-row-rest);}
.fdy-table tbody tr:hover{background:var(--_fdy-row-hover,var(--color-surface-2));}
/* Default since 4.0.0 (#16, #064 in 3.x numbering): only a row that DOES something answers the
   pointer. A tint on a row with no click handler promises a target that is not there: people click
   the row, nothing happens, and the button they had to aim at was elsewhere in it. That covers the
   usual table whose row click is off and whose actions are buttons in a cell: the row stays still
   and each button keeps its own hover. Striping keeps the eye on a line. The inert row's hover
   resolves to its own resting colour, so a stripe survives it; a frozen cell falls back to its
   opaque surface, because it scrolls over its neighbours. --hover-all opts out of both rules, so the
   base rule above answers every row again, frozen cells included. */
.fdy-table:not(.fdy-table--hover-all) tbody tr:not(.fdy-table__row--activatable){--_fdy-row-hover:var(--_fdy-row-rest,transparent);}
.fdy-table:not(.fdy-table--hover-all) tbody tr:not(.fdy-table__row--activatable) td.fdy-table__freeze{--_fdy-row-hover:var(--_fdy-row-rest,var(--color-surface));}
```

Lines 42-43. BEFORE:

```css
/* Activatable row (FdyTable rowActivatable): pointer + keyboard focus ring. The hover tint comes from
   the base `.fdy-table tbody tr:hover` rule, which --hover-actionable keeps for these rows only. */
```

AFTER:

```css
/* Activatable row (FdyTable rowActivatable): pointer + keyboard focus ring. The hover tint comes from
   the base `.fdy-table tbody tr:hover` rule, which the hover default keeps for these rows only. */
```

The rules set a custom property, so specificity does not decide the background; the `background` itself still comes from `.fdy-table tbody tr:hover` (0,2,2), `.fdy-table--sticky tbody tr:hover td.fdy-table__freeze` (0,3,3) and the selected-row rule, all unchanged.

- [ ] **Step 4: Implement the wrappers**

`adapters/vue/components/FdyTable.vue` lines 89-90. BEFORE:

```ts
  /** Hover only the rows that do something (`rowActivatable`); inert rows keep their colour. */
  hoverActionable?: boolean;
```

AFTER:

```ts
  /** Tint every body row on hover (`.fdy-table--hover-all`). Off by default: only an activatable row
   *  (`rowActivatable`) answers the pointer, so a row whose only actions are buttons in its cells gets
   *  no tint, and each button keeps its own hover. */
  hoverAll?: boolean;
```

Line 410. BEFORE:

```html
      <table class="fdy-table" :class="{ 'fdy-table--striped': striped, 'fdy-table--hover-actionable': hoverActionable }" :aria-label="ariaLabel">
```

AFTER:

```html
      <table class="fdy-table" :class="{ 'fdy-table--striped': striped, 'fdy-table--hover-all': hoverAll }" :aria-label="ariaLabel">
```

`adapters/react/components/FdyTable.tsx` lines 117-118. BEFORE:

```ts
  /** Hover only the rows that do something (`rowActivatable`); inert rows keep their colour. */
  hoverActionable?: boolean;
```

AFTER:

```ts
  /** Tint every body row on hover (`.fdy-table--hover-all`). Off by default: only an activatable row
   *  (`rowActivatable`) answers the pointer, so a row whose only actions are buttons in its cells gets
   *  no tint, and each button keeps its own hover. */
  hoverAll?: boolean;
```

Line 423. BEFORE:

```tsx
          className={['fdy-table', props.striped === true ? 'fdy-table--striped' : '', props.hoverActionable === true ? 'fdy-table--hover-actionable' : ''].filter(Boolean).join(' ')}
```

AFTER:

```tsx
          className={['fdy-table', props.striped === true ? 'fdy-table--striped' : '', props.hoverAll === true ? 'fdy-table--hover-all' : ''].filter(Boolean).join(' ')}
```

`adapters/blazor/FdyTable.razor.cs` lines 96-97. BEFORE:

```csharp
    /// <summary>Hover only the rows that do something (<c>RowActivatable</c>); inert rows keep their colour.</summary>
    [Parameter] public bool HoverActionable { get; set; }
```

AFTER:

```csharp
    /// <summary>Tint every body row on hover (<c>fdy-table--hover-all</c>). Off by default: only an
    /// activatable row (<c>RowActivatable</c>) answers the pointer, so a row whose only actions are
    /// buttons in its cells gets no tint, and each button keeps its own hover.</summary>
    [Parameter] public bool HoverAll { get; set; }
```

`adapters/blazor/FdyTable.razor` line 33. BEFORE:

```razor
        <table class="fdy-table @(Striped ? "fdy-table--striped" : null) @(HoverActionable ? "fdy-table--hover-actionable" : null)" aria-label="@AriaLabel">
```

AFTER:

```razor
        <table class="fdy-table @(Striped ? "fdy-table--striped" : null) @(HoverAll ? "fdy-table--hover-all" : null)" aria-label="@AriaLabel">
```

Check nothing else names the old spelling outside the release notes and the spec:

```bash
cd "<repo>"
grep -rn "hover-actionable\|hoverActionable\|HoverActionable" src adapters browser test COMPONENTS.md USAGE.md docs/agent-onboarding.md docs/index.html --include='*' 2>/dev/null | grep -v "/.build/\|/bin/\|/obj/\|browser/table-hover.mjs"
```

Expected: no output except `src/components/` none, `COMPONENTS.md:1611` (the table prose, rewritten in Task 5, written as bare `--hover-actionable`, which the class-existence test does not resolve), and `test/blazor/FdyTableHoverTests.cs` (the negative assertion). `browser/table-hover.mjs` is excluded because its regex names the old class on purpose.

- [ ] **Step 5: Run them and see them pass**

```bash
cd "<repo>"
node tokens/build.mjs
git status --short dist/
node --test 2>&1 | grep -E "^# (pass|fail)"
npm run test:blazor 2>&1 | tail -3
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" perl -e 'alarm 300; exec @ARGV' node --test browser/table-hover.mjs browser/table-process.mjs browser/table-empty.mjs browser/adapter.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected: `dist/` shows the two CSS files only; node `# pass 286` `# fail 0`; Blazor 197 passed; `typecheck-clean`; browser `# fail 0`, `# skipped 0`.

- [ ] **Step 6: Mutation checks**

```bash
cd "<repo>"
cp src/components/table.css "$SCRATCH/table.css"
# M1: the default ignores --hover-all -> "--hover-all tints every row again…" fails
perl -pi -e 's/^\.fdy-table:not\(\.fdy-table--hover-all\) tbody tr:not\(\.fdy-table__row--activatable\)\{/.fdy-table tbody tr:not(.fdy-table__row--activatable){/' src/components/table.css
cp "$SCRATCH/table.css" src/components/table.css
# M2: drop the row default -> "an inert row…", "a row whose only action is a button…", Vue and React tests fail
perl -ni -e 'print unless /^\.fdy-table:not\(\.fdy-table--hover-all\) tbody tr:not\(\.fdy-table__row--activatable\)\{/' src/components/table.css
cp "$SCRATCH/table.css" src/components/table.css
# M3: drop the frozen-cell default -> "a frozen cell in an inert row stays opaque" fails
perl -ni -e 'print unless /td\.fdy-table__freeze\{--_fdy-row-hover:var\(--_fdy-row-rest,var\(--color-surface\)\)\}/' src/components/table.css
cp "$SCRATCH/table.css" src/components/table.css
node tokens/build.mjs

cp adapters/vue/components/FdyTable.vue "$SCRATCH/FdyTable.vue"
# M4: Vue stops rendering the class -> "Vue FdyTable: …" fails
perl -pi -e "s/, 'fdy-table--hover-all': hoverAll//" adapters/vue/components/FdyTable.vue
cp "$SCRATCH/FdyTable.vue" adapters/vue/components/FdyTable.vue

cp adapters/react/components/FdyTable.tsx "$SCRATCH/FdyTable.tsx"
# M5: React stops rendering the class -> "React FdyTable: …" fails
perl -pi -e "s/props\.hoverAll === true \? 'fdy-table--hover-all' : ''/''/" adapters/react/components/FdyTable.tsx
cp "$SCRATCH/FdyTable.tsx" adapters/react/components/FdyTable.tsx

cp adapters/blazor/FdyTable.razor "$SCRATCH/FdyTable.razor"
# M6: Blazor stops rendering the class -> bUnit HoverAll_adds_the_modifier fails
perl -pi -e 's/ \@\(HoverAll \? "fdy-table--hover-all" : null\)//' adapters/blazor/FdyTable.razor
cp "$SCRATCH/FdyTable.razor" adapters/blazor/FdyTable.razor && touch adapters/blazor/FdyTable.razor
git diff --stat
```

Run `browser/table-hover.mjs` (M1 to M5, with `node tokens/build.mjs` before each CSS run) or `npm run test:blazor` (M6) after each mutation and after each restore. Expected: each mutation fails exactly the tests named; after the restores the diff is this task's change only.

- [ ] **Step 7: Gates**

Expected: node `# pass 286` `# fail 0`; Blazor 197; typechecks clean; full browser `# tests 686`, `# fail 0`, `# skipped 0`.

- [ ] **Step 8: Commit**

```bash
cd "<repo>"
git add src/components/table.css dist/freeday.css dist/freeday.bundle.css \
  adapters/vue/components/FdyTable.vue adapters/react/components/FdyTable.tsx \
  adapters/blazor/FdyTable.razor adapters/blazor/FdyTable.razor.cs test/blazor/FdyTableHoverTests.cs \
  browser/table-hover.mjs browser/fixtures/vanilla-table-hover.html \
  browser/entries/vue-table-hover.js browser/entries/react-table-hover.tsx \
  browser/fixtures/vue-table-hover.html browser/fixtures/react-table-hover.html \
  browser/harness.mjs COMPONENTS.md
git commit -F - <<'EOF'
feat(table)!: hover only activatable rows by default, --hover-all opts back (#16)

The two --hover-actionable rules apply to every .fdy-table not marked
--hover-all. A row with row click off gets no tint, even when its only
actions are buttons in a cell; the buttons keep their own hover.
.fdy-table--hover-actionable is removed. hoverActionable (Vue, React)
and HoverActionable (Blazor) become hoverAll and HoverAll, off by
default.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 4: Remove the datepicker month mode from the wrappers (spec §6)

**Files:**
- Modify: `adapters/vue/components/FdyDatepicker.vue` (imports 11-30, type 47-48, props 67-78, 163-178, 231-242, 284-295, 391-408, 470, 500-509, 718)
- Modify: `adapters/react/components/FdyDatepicker.tsx` (imports 11-30, type 43-44, props 63-75, 173-186, 204-210, 240-241, 268-278, 293, 302-306, 341, 373-388, 414, 458, 517-526, 737)
- Modify: `adapters/vue/index.d.ts:76-77`, `adapters/react/index.d.ts:98-100`, `adapters/vue/components/FdyMonthpicker.vue:2-5`
- Modify: `adapters/blazor/FdyDatepicker.razor:4-10`, `adapters/blazor/FdyDatepicker.razor.cs:8-31, 127-141`, `adapters/blazor/FdyMonthpicker.razor.cs:10-14`
- Delete: `test/blazor/FdyDatepickerMonthTests.cs`; Create: `test/blazor/FdyDatepickerSeedTests.cs`
- Modify: `test/docs.test.mjs` (delete lines 836-878)
- Modify: `browser/month-mode.mjs`, `browser/monthpicker.mjs`, `browser/entries/vue-monthpicker.js`, `browser/entries/react-monthpicker.tsx`, `browser/fixtures/vue-monthpicker.html`, `browser/fixtures/react-monthpicker.html`, `browser/harness.mjs`
- Delete: `browser/entries/vue-month-mode.js`, `browser/entries/react-month-mode.tsx`, `browser/fixtures/vue-month-mode.html`, `browser/fixtures/react-month-mode.html`
- Modify: `COMPONENTS.md:1151-1154` (props rows), `:1289-1305` (month-mode prose)

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `FdyDatepicker` (Vue, React, Blazor) with no `mode` / `Mode`; no `FdyDatepickerMode` type in `@cahyo-dimas/freeday/react` and no `Freeday.Blazor.FdyDatepickerMode` enum. Unchanged: `FdyMonthpicker` on all three stacks, the raw `data-mode="month"`, `adapters/core/month-grid.js`, `rangeField.ts`.

**What keeps proving the month paths:** `browser/monthpicker.mjs` "Vue/React FdyMonthpicker: answers YYYY-MM…", "…the year level navigates…", "…a bound inside a month…" (6 tests); `browser/month-mode.mjs` "vanilla month mode: the grid is the destination…", "vanilla month mode: the keyboard answers, and bounds hold", "vanilla: a picker with no mode is the day picker it always was" (3 tests, raw path); `browser/set-value.mjs` and `browser/form-required-rest.mjs` (raw `data-mode="month"` fixtures `vanilla-set-value.html:9`, `vanilla-form-required-rest.html:73`); `test/blazor/FdyMonthpickerTests.cs` (Blazor seed and binding); `browser/adapter.mjs` "Vue/React FdyDatepicker: the title drills to a month grid" (a month cell navigates and commits nothing in the day picker).

**Tests that move:**

| Where | Change |
|---|---|
| `test/docs.test.mjs:836-877` "the deprecated `mode` prop says so in the type, on every stack (#080)" | deleted (Decision 14); node 286 → 285 |
| `test/blazor/FdyDatepickerMonthTests.cs` (3 facts) | deleted; `FdyDatepickerSeedTests.cs` (2 facts) added; Blazor 197 → 196 |
| `browser/month-mode.mjs:143-230` (Vue/React month mode, Vue/React day unchanged: 4 tests) | deleted (Decision 12) |
| `browser/monthpicker.mjs:179-213, 239-245` (deprecated parity, 2 tests) | deleted (Spec question 2) |
| `browser/monthpicker.mjs:79, 130, 163` | wait for `=== 2` triggers, message "both pickers to mount" |
| `browser/entries/vue-monthpicker.js:26-33, 43-52` and `react-monthpicker.tsx:29-36, 46-55` | the `dep` and `dep-bound` pickers removed |
| `browser/fixtures/vue-monthpicker.html:9-13`, `react-monthpicker.html:9-11` | comment, `lbl-dep` removed |
| `COMPONENTS.md:1151-1154` | `mode?` row removed; `modelValue`, `min`/`max` rows lose the month wording (the prop-parity test reads them) |

- [ ] **Step 1: Write the failing tests**

`COMPONENTS.md` lines 1151-1154. BEFORE:

```
| `modelValue` · `value` | `string \| null` | ISO `YYYY-MM-DD`, or `YYYY-MM` under `mode="month"`. `''`/`null` for empty. |
| `onChange` | `(value: string) => void` | React. Vue emits `update:modelValue` and `change`. Clearing sends `''`. |
| `mode?` | `'day' \| 'month'` | **Deprecated, use `<FdyMonthpicker>`.** `day` is the calendar as it always was. `month` opens on the month grid, stops there, and answers with `YYYY-MM`. Blazor takes the enum `FdyDatepickerMode`. Still works, unchanged; removed in 4.0. See below for why, and for the raw path, which keeps `data-mode="month"`. |
| `min?` · `max?` | `string` | ISO bounds; days outside them cannot be picked. Month mode also accepts `YYYY-MM`, and a bound inside a month leaves that month pickable. |
```

AFTER:

```
| `modelValue` · `value` | `string \| null` | ISO `YYYY-MM-DD`. `''`/`null` for empty. For a month use `<FdyMonthpicker>`. |
| `onChange` | `(value: string) => void` | React. Vue emits `update:modelValue` and `change`. Clearing sends `''`. |
| `min?` · `max?` | `string` | ISO bounds; days outside them cannot be picked. |
```

`test/docs.test.mjs`: delete lines 836-878, from `test('the deprecated \`mode\` prop says so in the type, on every stack (#080)', () => {` through its closing `});` and the blank line after it, so the next line is the `/* The month grid is written ONCE for the typed stacks (#080).` comment. Check:

```bash
cd "<repo>"
grep -n "deprecated \`mode\` prop\|month grid is written ONCE" test/docs.test.mjs
```

Expected: one line, the `month grid is written ONCE` comment.

Create `test/blazor/FdyDatepickerSeedTests.cs`:

```csharp
using Bunit;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// <c>FdyDatepicker</c> answers with a day; a month is <c>FdyMonthpicker</c>. The datepicker has no
/// month switch: no <c>Mode</c> parameter, no <c>FdyDatepickerMode</c> enum, and no <c>data-mode</c>
/// on the seed the enhancer reads.
/// </summary>
public class FdyDatepickerSeedTests : BunitContext
{
    public FdyDatepickerSeedTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.on", _ => true).SetResult(1);
    }

    [Fact]
    public void Mode_and_its_enum_are_gone()
    {
        Assert.Null(typeof(FdyDatepicker).GetProperty("Mode"));
        Assert.Null(typeof(FdyDatepicker).Assembly.GetType("Freeday.Blazor.FdyDatepickerMode"));
    }

    [Fact]
    public void The_seed_carries_no_data_mode()
    {
        var seed = Render<FdyDatepicker>(p => p.Add(c => c.Value, "2026-10-21"))
            .Find("[data-fdy-datepicker]");

        Assert.False(seed.HasAttribute("data-mode"));
        Assert.Equal("2026-10-21", seed.GetAttribute("data-value"));
    }
}
```

- [ ] **Step 2: Run them and see them fail**

```bash
cd "<repo>"
node --test test/docs.test.mjs 2>&1 | grep -E "^not ok|is a Vue prop|is a React prop|^# (pass|fail)"
npm run test:blazor 2>&1 | grep -E "Failed |Passed!|Failed!" | head -5
```

Expected: docs `# fail 1`, "COMPONENTS.md documents the typed wrappers' props (NEXT-UP #11)", with `FdyDatepicker: \`mode\` is a Vue prop, absent from the table` and `…is a React prop…`. Blazor: `Failed Freeday.Blazor.Tests.FdyDatepickerSeedTests.Mode_and_its_enum_are_gone`, `Failed: 1, Passed: 199` (197 + 2 new; the old month file still compiles here).

- [ ] **Step 3: Remove the mode from Vue**

All edits in `adapters/vue/components/FdyDatepicker.vue`.

Imports, lines 15, 19 and 22. Delete these three lines from the `month-grid.js` import:

```ts
  monthDisabled,
  parseISOMonth,
  toISOMonth,
```

Lines 46-48. BEFORE:

```ts
type CalendarLevel = 'days' | 'months' | 'years';

/** What the picker answers with: a day (`YYYY-MM-DD`) or a whole month (`YYYY-MM`). */
type FdyDatepickerMode = 'day' | 'month';

interface DayCell {
```

AFTER:

```ts
type CalendarLevel = 'days' | 'months' | 'years';

interface DayCell {
```

Lines 67-79. BEFORE:

```ts
  /** ISO `YYYY-MM-DD`, or `YYYY-MM` when `mode` is `'month'`. `''`/`null` for empty. */
  modelValue: string | null;
  /**
   * `'day'` (default) answers with a date. `'month'` opens on the month grid, stops there, and
   * answers with `YYYY-MM`.
   *
   * @deprecated Use `FdyMonthpicker` for a month. This prop makes `modelValue`, `min` and `max`
   * carry two different formats while a *different* prop decides which, so the type cannot state
   * what to store in them. `FdyMonthpicker` has one format per prop and no mode to read. Still
   * works, unchanged, and removed in 4.0.
   */
  mode?: FdyDatepickerMode;
  min?: string;
```

AFTER:

```ts
  /** ISO `YYYY-MM-DD`. `''`/`null` for empty. A month is `FdyMonthpicker`. */
  modelValue: string | null;
  min?: string;
```

Lines 163-178. BEFORE:

```ts
const isMonthMode: ComputedRef<boolean> = computed((): boolean => props.mode === 'month');
/** Resolved once here so every formatter below reads the same tag. */
const activeLocale: ComputedRef<string> = computed((): string => props.locale ?? pageLocale());
/** Reading `props.mode` inside the computeds below is what keeps them in step with it. */
function parseValue(s: string | null | undefined): Date | null {
  return props.mode === 'month' ? parseISOMonth(s) : parseISO(s);
}
const selectedDate: ComputedRef<Date | null> = computed((): Date | null => parseValue(props.modelValue));
const minDate: ComputedRef<Date | null> = computed((): Date | null => parseValue(props.min));
const maxDate: ComputedRef<Date | null> = computed((): Date | null => parseValue(props.max));
const isDisabled: ComputedRef<boolean> = computed((): boolean => props.disabled === true);
const isReadonly: ComputedRef<boolean> = computed((): boolean => props.readonly === true);
const isInvalid: ComputedRef<boolean> = computed((): boolean => props.invalid === true);
const displayPlaceholder: ComputedRef<string> = computed(
  (): string => props.placeholder ?? (isMonthMode.value ? 'Select month' : 'Select date'),
);
```

AFTER:

```ts
/** Resolved once here so every formatter below reads the same tag. */
const activeLocale: ComputedRef<string> = computed((): string => props.locale ?? pageLocale());
const selectedDate: ComputedRef<Date | null> = computed((): Date | null => parseISO(props.modelValue));
const minDate: ComputedRef<Date | null> = computed((): Date | null => parseISO(props.min));
const maxDate: ComputedRef<Date | null> = computed((): Date | null => parseISO(props.max));
const isDisabled: ComputedRef<boolean> = computed((): boolean => props.disabled === true);
const isReadonly: ComputedRef<boolean> = computed((): boolean => props.readonly === true);
const isInvalid: ComputedRef<boolean> = computed((): boolean => props.invalid === true);
const displayPlaceholder: ComputedRef<string> = computed((): string => props.placeholder ?? 'Select date');
```

Lines 231-242. BEFORE:

```ts
/* Which grid is showing, and the calendar drills one level up instead of growing furniture beside
   the title. Before this the only pointer route to another month was one click per month: August
   2026 to March 2022 is fifty-three of them, and the Shift+PageUp jump had no affordance at all.
   Named `level`, not `mode`: `mode` is the PROP that decides what the picker answers with, and one
   name for both would read as the same thing in a template that mentions them together.

   Month mode has no level below months, so the day grid is unreachable by construction rather
   than by every path remembering not to ask for it. */
function startLevel(): CalendarLevel {
  return props.mode === 'month' ? 'months' : 'days';
}
const level: Ref<CalendarLevel> = ref(startLevel());
```

AFTER:

```ts
/* Which grid is showing, and the calendar drills one level up instead of growing furniture beside
   the title. Before this the only pointer route to another month was one click per month: August
   2026 to March 2022 is fifty-three of them, and the Shift+PageUp jump had no affordance at all. */
const level: Ref<CalendarLevel> = ref('days');
```

Lines 284-295. BEFORE:

```ts
/* Month mode shows the month through the SAME formatter the month cells and the day grid's title
   already use, which is the whole point of the mode: <input type="month"> names the month in the
   browser's language, this names it in the page's. */
const displayValue: ComputedRef<string> = computed((): string => {
```

AFTER:

```ts
const displayValue: ComputedRef<string> = computed((): string => {
```

and, inside the same computed. BEFORE:

```ts
  if (selectedDate.value === null) return displayPlaceholder.value;
  const fmt: Intl.DateTimeFormat = isMonthMode.value ? formatters.value.name : valueFmt.value;
  return fmt.format(selectedDate.value);
});
```

AFTER:

```ts
  if (selectedDate.value === null) return displayPlaceholder.value;
  return valueFmt.value.format(selectedDate.value);
});
```

Lines 391-409. BEFORE:

```ts
/* What a month cell DOES, decided in one place for the click handler and the Enter key alike. In
   day mode a month is a step on the way down; in month mode it is the answer. */
function chooseMonth(index: number): void {
  if (isMonthMode.value) pickMonth(index);
  else openMonth(index);
}

function pickMonth(index: number): void {
  const year: number = view.value.getFullYear();
  if (monthDisabled(year, index, minDate.value, maxDate.value)) return;
  const first: Date = new Date(year, index, 1);
  focusMonth.value = index;
  focusDate.value = first;
  const iso: string = toISOMonth(first);
  emit('update:modelValue', iso);
  emit('change', iso);
  closePanel(true);
}

/* Picking a month is NAVIGATION, not selection: it drops back to the day grid with the roving cell
```

AFTER:

```ts
/* Picking a month is NAVIGATION, not selection: it drops back to the day grid with the roving cell
```

Line 470 (in `onMonthKeydown`). BEFORE:

```ts
  else if (intent.action === 'choose') chooseMonth(intent.index);
```

AFTER:

```ts
  else if (intent.action === 'choose') openMonth(intent.index);
```

Lines 500-510 (in `openPanel`). BEFORE:

```ts
  /* Reopening starts at the mode's own floor. Without this a month picker that drilled to the year
     grid and was dismissed would open on years the next time, and a keyboard user would land on a
     grid that cannot answer. */
  level.value = startLevel();
  open.value = true;
  if (isMonthMode.value) {
    focusMonth.value = view.value.getMonth();
    void nextTick((): void => focusMonthCell());
    return;
  }
  void nextTick((): void => focusCell());
```

AFTER:

```ts
  /* Reopening starts on the day grid. Without this a picker that drilled to the year grid and was
     dismissed would open on years the next time. */
  level.value = 'days';
  open.value = true;
  void nextTick((): void => focusCell());
```

Line 718 (template). BEFORE:

```html
          @click="chooseMonth(cell.index)"
```

AFTER:

```html
          @click="openMonth(cell.index)"
```

- [ ] **Step 4: Remove the mode from React**

All edits in `adapters/react/components/FdyDatepicker.tsx`.

Imports: delete the same three lines from the `month-grid.js` import:

```ts
  monthDisabled,
  parseISOMonth,
  toISOMonth,
```

Lines 42-45. BEFORE:

```ts
type CalendarLevel = 'days' | 'months' | 'years';

/** What the picker answers with: a day (`YYYY-MM-DD`) or a whole month (`YYYY-MM`). */
export type FdyDatepickerMode = 'day' | 'month';

interface DayCell {
```

AFTER:

```ts
type CalendarLevel = 'days' | 'months' | 'years';

interface DayCell {
```

Lines 63-76. BEFORE:

```ts
  /** ISO `YYYY-MM-DD`, or `YYYY-MM` when `mode` is `'month'`. `''`/`null` for empty. */
  value: string | null;
  onChange: (value: string) => void;
  /**
   * `'day'` (default) answers with a date. `'month'` opens on the month grid, stops there, and
   * answers with `YYYY-MM`.
   *
   * @deprecated Use `FdyMonthpicker` for a month. This prop makes `value`, `min` and `max` carry
   * two different formats while a *different* prop decides which, so the type cannot state what to
   * store in them. `FdyMonthpicker` has one format per prop and no mode to read. Still works,
   * unchanged, and removed in 4.0.
   */
  mode?: FdyDatepickerMode;
  min?: string;
```

AFTER:

```ts
  /** ISO `YYYY-MM-DD`. `''`/`null` for empty. A month is `FdyMonthpicker`. */
  value: string | null;
  onChange: (value: string) => void;
  min?: string;
```

Lines 173-186. BEFORE:

```ts
  const isMonthMode: boolean = props.mode === 'month';
  /** Resolved once so every formatter below reads the same tag. */
  const activeLocale: string = props.locale ?? pageLocale();
  const parseValue = isMonthMode ? parseISOMonth : parseISO;

  const [open, setOpen] = useState<boolean>(false);
  /* Which grid is showing, and the calendar drills one level up instead of growing furniture beside
     the title. Before this the only pointer route to another month was one click per month.
     Named `level`, not `mode`: `mode` is the PROP that decides what the picker answers with.

     Month mode has no level below months, so the day grid is unreachable by construction rather
     than by every path remembering not to ask for it. */
  const startLevel = (): CalendarLevel => (props.mode === 'month' ? 'months' : 'days');
  const [level, setLevel] = useState<CalendarLevel>(startLevel);
```

AFTER:

```ts
  /** Resolved once so every formatter below reads the same tag. */
  const activeLocale: string = props.locale ?? pageLocale();

  const [open, setOpen] = useState<boolean>(false);
  /* Which grid is showing, and the calendar drills one level up instead of growing furniture beside
     the title. Before this the only pointer route to another month was one click per month. */
  const [level, setLevel] = useState<CalendarLevel>('days');
```

Lines 204-206. BEFORE:

```ts
  const selectedDate: Date | null = useMemo((): Date | null => parseValue(props.value), [props.value, isMonthMode]);
  const minDate: Date | null = useMemo((): Date | null => parseValue(props.min), [props.min, isMonthMode]);
  const maxDate: Date | null = useMemo((): Date | null => parseValue(props.max), [props.max, isMonthMode]);
```

AFTER:

```ts
  const selectedDate: Date | null = useMemo((): Date | null => parseISO(props.value), [props.value]);
  const minDate: Date | null = useMemo((): Date | null => parseISO(props.min), [props.min]);
  const maxDate: Date | null = useMemo((): Date | null => parseISO(props.max), [props.max]);
```

Line 210. BEFORE:

```ts
  const displayPlaceholder: string = props.placeholder ?? (isMonthMode ? 'Select month' : 'Select date');
```

AFTER:

```ts
  const displayPlaceholder: string = props.placeholder ?? 'Select date';
```

Then replace every remaining `parseValue(` with `parseISO(` in the file. They are lines 240, 241 (the `viewMonth` and `focusDate` initialisers), 293 (`monthCells`, `selected: parseValue(props.value),`) and 414 (`yearCells`, the same line).

Lines 268-278. BEFORE:

```ts
  /* Month mode shows the month through the SAME formatter the month cells and the day grid's title
     already use, which is the whole point of the mode: <input type="month"> names the month in the
     browser's language, this names it in the page's. */
  const hasValue: boolean = range === null ? selectedDate !== null : rangeValue !== '';
  const displayValue: string = range !== null
    ? (committed.start === null || committed.end === null
      ? displayPlaceholder
      : `${valueFmt.format(committed.start)} – ${valueFmt.format(committed.end)}`)
    : selectedDate === null
      ? displayPlaceholder
      : (isMonthMode ? formatters.name : valueFmt).format(selectedDate);
```

AFTER:

```ts
  const hasValue: boolean = range === null ? selectedDate !== null : rangeValue !== '';
  const displayValue: string = range !== null
    ? (committed.start === null || committed.end === null
      ? displayPlaceholder
      : `${valueFmt.format(committed.start)} – ${valueFmt.format(committed.end)}`)
    : selectedDate === null
      ? displayPlaceholder
      : valueFmt.format(selectedDate);
```

(The ` – ` between the two dates is rendered UI text, unchanged by this task.)

Lines 302-306. BEFORE:

```ts
  const gridCells: DayCell[] = useMemo((): DayCell[] => {
    /* Month mode never mounts this grid, and useMemo runs whether or not its result is read, so
       without this every arrow key in the month grid would format forty two day labels through Intl
       for cells nobody sees. Vue needs no such guard: a computed is lazy. */
    if (isMonthMode) return [];
    const first: Date = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
```

AFTER:

```ts
  const gridCells: DayCell[] = useMemo((): DayCell[] => {
    const first: Date = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
```

Line 341. BEFORE:

```ts
  }, [viewMonth, props.value, props.min, props.max, activeLocale, isMonthMode,
```

AFTER:

```ts
  }, [viewMonth, props.value, props.min, props.max, activeLocale,
```

Lines 373-389. BEFORE:

```ts
  /* What a month cell DOES, decided in one place for the click handler and the Enter key alike. In
     day mode a month is a step on the way down; in month mode it is the answer. */
  function chooseMonth(index: number): void {
    if (isMonthMode) pickMonth(index);
    else openMonth(index);
  }

  function pickMonth(index: number): void {
    const year: number = viewMonth.getFullYear();
    if (monthDisabled(year, index, minDate, maxDate)) return;
    const first: Date = new Date(year, index, 1);
    setFocusMonth(index);
    setFocusDate(first);
    props.onChange(toISOMonth(first));
    closePanel(true);
  }

  /* Picking a month is NAVIGATION, not selection: back to the day grid with the roving cell clamped
```

AFTER:

```ts
  /* Picking a month is NAVIGATION, not selection: back to the day grid with the roving cell clamped
```

Line 458 (in `onMonthKeydown`). BEFORE:

```ts
    else if (intent.action === 'choose') chooseMonth(intent.index);
```

AFTER:

```ts
    else if (intent.action === 'choose') openMonth(intent.index);
```

Lines 517-526 (in `openPanel`). BEFORE:

```ts
    /* Reopening starts at the mode's own floor. Without this a month picker that drilled to the
       year grid and was dismissed would open on years the next time, and a keyboard user would
       land on a grid that cannot answer. */
    setLevel(startLevel());
    setOpen(true);
    if (isMonthMode) {
      setFocusMonth(next.getMonth());
      pendingMonthFocusRef.current = next.getMonth();
      return;
    }
    pendingFocusRef.current = toISO(next);
```

AFTER:

```ts
    /* Reopening starts on the day grid. Without this a picker that drilled to the year grid and was
       dismissed would open on years the next time. */
    setLevel('days');
    setOpen(true);
    pendingFocusRef.current = toISO(next);
```

Line 737 (JSX). BEFORE:

```tsx
                onClick={(): void => chooseMonth(cell.index)}
```

AFTER:

```tsx
                onClick={(): void => openMonth(cell.index)}
```

`adapters/react/index.d.ts` lines 98-100. BEFORE:

```ts
export { FdyDatepicker, type FdyDatepickerProps, type FdyDatepickerMode } from './components/FdyDatepicker';
/** A picker that answers with a whole month, `YYYY-MM`. Replaces `FdyDatepicker`'s deprecated
 *  `mode="month"`, where one prop carried two formats and another prop chose between them. */
```

AFTER:

```ts
export { FdyDatepicker, type FdyDatepickerProps } from './components/FdyDatepicker';
/** A picker that answers with a whole month, `YYYY-MM`. `FdyDatepicker` answers with a day. */
```

`adapters/vue/index.d.ts` lines 76-77. BEFORE:

```ts
/** A picker that answers with a whole month, `YYYY-MM`. Replaces `FdyDatepicker`'s deprecated
 *  `mode="month"`, where one prop carried two formats and another prop chose between them. */
```

AFTER:

```ts
/** A picker that answers with a whole month, `YYYY-MM`. `FdyDatepicker` answers with a day. */
```

`adapters/vue/components/FdyMonthpicker.vue` lines 2-5. BEFORE:

```ts
/* The one format this component speaks, re-exported from the shared core so the name has a single
   home. `FdyDatepicker` cannot use it: its `modelValue` holds `YYYY-MM-DD` or `YYYY-MM` depending
   on `mode`, and a `defineProps<{...}>` cannot carry a union discriminated by another prop. That
   is the whole reason this component exists. */
```

AFTER:

```ts
/* The one format this component speaks, re-exported from the shared core so the name has a single
   home. `FdyDatepicker` answers with a day, `YYYY-MM-DD`; a month is this component's value. */
```

Verify nothing of the mode is left in the two components:

```bash
cd "<repo>"
grep -n "isMonthMode\|parseValue\|pickMonth\|chooseMonth\|startLevel\|props\.mode\|toISOMonth\|parseISOMonth\|monthDisabled\|Select month\|FdyDatepickerMode" adapters/vue/components/FdyDatepicker.vue adapters/react/components/FdyDatepicker.tsx adapters/react/index.d.ts adapters/vue/index.d.ts
```

Expected: no output.

- [ ] **Step 5: Remove the mode from Blazor**

`adapters/blazor/FdyDatepicker.razor` lines 4-11. BEFORE:

```razor
@* Seed-based wrapper over freeday-datepicker.js: the enhancer builds the input-styled
   trigger + calendar popover from this empty div and emits fdy-datepicker-change. The
   enhancer owns that DOM, so we render the seed once (ShouldRender => false) and read the
   picked value back through @bind-Value. Value is an ISO date string ("yyyy-MM-dd") or "",
   and "yyyy-MM" when Mode is FdyDatepickerMode.Month. *@
<div @ref="Root" data-fdy-datepicker
     data-mode="@ModeAttribute"
     data-value="@Value"
```

AFTER:

```razor
@* Seed-based wrapper over freeday-datepicker.js: the enhancer builds the input-styled
   trigger + calendar popover from this empty div and emits fdy-datepicker-change. The
   enhancer owns that DOM, so we render the seed once (ShouldRender => false) and read the
   picked value back through @bind-Value. Value is an ISO date string ("yyyy-MM-dd") or "".
   A month is FdyMonthpicker. *@
<div @ref="Root" data-fdy-datepicker
     data-value="@Value"
```

`adapters/blazor/FdyDatepicker.razor.cs` lines 8-33. BEFORE:

```csharp
    /// <summary>Selected date as an ISO string (<c>yyyy-MM-dd</c>), or <c>yyyy-MM</c> when
    /// <see cref="Mode"/> is <see cref="FdyDatepickerMode.Month"/>, or "" when unset.
    /// Two-way bindable via <c>@bind-Value</c>.</summary>
    [Parameter] public string? Value { get; set; }
    [Parameter] public EventCallback<string?> ValueChanged { get; set; }

    /// <summary>What the picker answers with. <see cref="FdyDatepickerMode.Day"/> (default) is the
    /// calendar as it always was. <see cref="FdyDatepickerMode.Month"/> opens on the month grid,
    /// stops there, and reports <c>yyyy-MM</c>.</summary>
    [Obsolete("Use FdyMonthpicker for a month. This parameter makes Value, Min and Max carry " +
              "yyyy-MM-dd or yyyy-MM while a different parameter decides which, so the binding " +
              "cannot state what to store in it. Still works, unchanged, and removed in 4.0.")]
    [Parameter] public FdyDatepickerMode Mode { get; set; } = FdyDatepickerMode.Day;

    /* null rather than "day" for the default: an attribute the enhancer does not need is an
       attribute no reader of the seed has to interpret, and the enhancer's own check is
       `=== 'month'`, so the day path is the absence of this.

       The pragma is the kit reading its OWN deprecated member, which is the one place that has to
       keep doing so: the promise is that `Mode` keeps working until 4.0, and it cannot work if the
       seed stops looking at it. Scoped to these two lines so every other use still warns. */
#pragma warning disable CS0618
    private string? ModeAttribute => Mode == FdyDatepickerMode.Month ? "month" : null;
#pragma warning restore CS0618

    /// <summary>Accessible label for the trigger.</summary>
```

AFTER:

```csharp
    /// <summary>Selected date as an ISO string (<c>yyyy-MM-dd</c>), or "" when unset.
    /// Two-way bindable via <c>@bind-Value</c>. A month is <see cref="FdyMonthpicker"/>.</summary>
    [Parameter] public string? Value { get; set; }
    [Parameter] public EventCallback<string?> ValueChanged { get; set; }

    /// <summary>Accessible label for the trigger.</summary>
```

Lines 126-141 (end of file). BEFORE:

```csharp
}

/// <summary>What <see cref="FdyDatepicker"/> answers with.</summary>
/// <remarks>The enum goes with <see cref="FdyDatepicker.Mode"/> in 4.0, so only
/// <see cref="Day"/> is left unmarked: it names the behaviour a picker with no
/// <c>Mode</c> already has, and writing it changes nothing.</remarks>
public enum FdyDatepickerMode
{
    /// <summary>A single day, reported as <c>yyyy-MM-dd</c>.</summary>
    Day,

    /// <summary>A whole month, reported as <c>yyyy-MM</c>.</summary>
    [Obsolete("Use FdyMonthpicker, whose Value is yyyy-MM and has no Mode to read. " +
              "Still works, unchanged, and removed in 4.0.")]
    Month,
}
```

AFTER:

```csharp
}
```

`adapters/blazor/FdyMonthpicker.razor.cs` lines 10-14. BEFORE:

```csharp
/// <para>This is the replacement for <c>FdyDatepicker</c> with <c>Mode="FdyDatepickerMode.Month"</c>,
/// which shipped in 3.8.0 and is deprecated. There, <c>Value</c> is one <c>string?</c> holding
/// <c>yyyy-MM-dd</c> or <c>yyyy-MM</c> and a different parameter decides which, so nothing about
/// the binding tells a caller what to store in it. Here it has one format and there is no
/// <c>Mode</c>. The deprecated spelling keeps working until 4.0.</para>
```

AFTER:

```csharp
/// <para>The Blazor month picker. <c>FdyDatepicker</c> answers with a day; here <c>Value</c> has
/// one format, <c>yyyy-MM</c>, and there is no mode parameter to read.</para>
```

Delete `test/blazor/FdyDatepickerMonthTests.cs`:

```bash
cd "<repo>"
git rm -q test/blazor/FdyDatepickerMonthTests.cs
grep -rn "FdyDatepickerMode\|CS0618" adapters/blazor test/blazor --include='*.cs' --include='*.razor'
```

Expected: no output.

- [ ] **Step 6: Move the browser tests**

`browser/month-mode.mjs`: keep lines 1-142 (the three raw tests) and delete lines 143-230 (the blank line, then from the `/* Vue and React re-implement…` comment at line 144 to the end: the typed helpers and their four tests):

```bash
cd "<repo>"
python3 - <<'EOF'
p = 'browser/month-mode.mjs'
lines = open(p, encoding='utf-8').read().split('\n')
assert lines[143].startswith('/* Vue and React re-implement'), lines[143]
open(p, 'w', encoding='utf-8').write('\n'.join(lines[:142]) + '\n')
EOF
tail -3 browser/month-mode.mjs
```

Expected tail: the last test's closing `  });` and `});`.

Then, in the same file, lines 9-12 of the header. BEFORE:

```js
 * Asserted in a browser, on all three paths, because none of the three claims can be read off the
 * source. Whether a grid STOPS is a question about what renders; whether a month name follows the
 * page is a question only `Intl` in a real engine can answer; and a `mode` prop that is declared
 * but never consulted type-checks perfectly.
```

AFTER:

```js
 * This file covers the raw path, `data-mode="month"` on a `data-fdy-datepicker` div. The typed
 * stacks answer a month with `FdyMonthpicker` (browser/monthpicker.mjs). Asserted in a browser
 * because neither claim can be read off the source: whether a grid STOPS is a question about what
 * renders, and whether a month name follows the page is one only `Intl` in a real engine can answer.
```

And the `before` hook, which only built the typed entries. BEFORE:

```js
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

before(async () => {
  if (skip === false) await buildEntries();
});
```

AFTER:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
```

Delete the typed month-mode entries and fixtures, and their harness lines:

```bash
cd "<repo>"
git rm -q browser/entries/vue-month-mode.js browser/entries/react-month-mode.tsx browser/fixtures/vue-month-mode.html browser/fixtures/react-month-mode.html
```

`browser/harness.mjs`. BEFORE:

```js
      join(HERE, 'entries', 'vue-month-mode.js'),
      join(HERE, 'entries', 'react-month-mode.tsx'),
      join(HERE, 'entries', 'vue-table-forward-text.js'),
```

AFTER:

```js
      join(HERE, 'entries', 'vue-table-forward-text.js'),
```

`browser/entries/vue-monthpicker.js`: replace the whole file with:

```js
// Mount FdyMonthpicker twice: once plain and once bounded. No `locale` is passed to either, so the
// month names the harness reads can only have come from the page's <html lang>.
import { createApp, h, ref } from 'vue';
import FdyMonthpicker from '../../adapters/vue/components/FdyMonthpicker.vue';

const month = ref('2026-10');
const bound = ref('2026-10');
window.__month = month.value;
window.__bound = bound.value;

createApp({
  render: () => [
    h('div', { id: 'mp' }, [
      h(FdyMonthpicker, {
        modelValue: month.value,
        ariaLabelledby: 'lbl-month',
        'onUpdate:modelValue': (v) => { month.value = v; window.__month = v; },
      }),
    ]),
    h('div', { id: 'mp-bound' }, [
      h(FdyMonthpicker, {
        modelValue: bound.value,
        min: '2026-03',
        max: '2026-10',
        ariaLabelledby: 'lbl-month',
        'onUpdate:modelValue': (v) => { bound.value = v; window.__bound = v; },
      }),
    ]),
  ],
}).mount('#app');
```

`browser/entries/react-monthpicker.tsx`: replace the whole file with:

```tsx
// React twin of vue-monthpicker.js.
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { FdyMonthpicker } from '../../adapters/react/components/FdyMonthpicker';

declare global {
  interface Window { __month: string; __bound: string }
}
window.__month = '2026-10';
window.__bound = '2026-10';

function App(): JSX.Element {
  const [month, setMonth] = useState<string>('2026-10');
  const [bound, setBound] = useState<string>('2026-10');
  return (
    <>
      <div id="mp">
        <FdyMonthpicker
          value={month}
          ariaLabelledby="lbl-month"
          onChange={(v: string): void => { setMonth(v); window.__month = v; }}
        />
      </div>
      <div id="mp-bound">
        <FdyMonthpicker
          value={bound}
          min="2026-03"
          max="2026-10"
          ariaLabelledby="lbl-month"
          onChange={(v: string): void => { setBound(v); window.__bound = v; }}
        />
      </div>
    </>
  );
}

createRoot(document.getElementById('app') as HTMLElement).render(<App />);
```

`browser/fixtures/vue-monthpicker.html` lines 9-13. BEFORE:

```html
<!-- lang="id" on an en-US browser, and no `locale` prop anywhere: Indonesian month names can only
     have come from the page. Four pickers, in two pairs: the new component beside the deprecated
     `mode="month"` it replaces, so parity is measured rather than claimed. -->
<span id="lbl-month" class="fdy-label">Reporting month</span>
<span id="lbl-dep" class="fdy-label">Reporting month, old shape</span>
```

AFTER:

```html
<!-- lang="id" on an en-US browser, and no `locale` prop anywhere: Indonesian month names can only
     have come from the page. Two pickers: one plain, one bounded. -->
<span id="lbl-month" class="fdy-label">Reporting month</span>
```

`browser/fixtures/react-monthpicker.html` lines 9-11. BEFORE:

```html
<!-- React twin of vue-monthpicker.html, same four pickers and the same claim about <html lang>. -->
<span id="lbl-month" class="fdy-label">Reporting month</span>
<span id="lbl-dep" class="fdy-label">Reporting month, old shape</span>
```

AFTER:

```html
<!-- React twin of vue-monthpicker.html, same two pickers and the same claim about <html lang>. -->
<span id="lbl-month" class="fdy-label">Reporting month</span>
```

`browser/monthpicker.mjs`, header lines 4-17. BEFORE:

```js
 * 3.8.0 shipped `mode?: 'day' | 'month'` on `FdyDatepicker`, and the shape was wrong. One prop
 * carried two string formats, `YYYY-MM-DD` and `YYYY-MM`, and the prop that chose between them was
 * a DIFFERENT prop, so `modelValue: string | null` told a reader nothing about what to store there.
 * A discriminated union would say it, and that is not a shape `defineProps<{...}>` or an exported
 * `interface FdyDatepickerProps` can hold. A separate component can: one prop, one format.
 *
 * `mode="month"` already shipped, so it stays and keeps working. Half of this file is about that:
 * the deprecated prop sits on the same page as its replacement, given the same value and the same
 * bounds, and the two have to agree cell for cell. That is what "zero consumers break" means when
 * the month grid logic has just been moved out into adapters/core/month-grid.js underneath both.
 *
 * Asserted in a browser, as browser/month-mode.mjs is, because none of the claims can be read off
 * the source: whether a grid STOPS is a question about what renders, and whether a month name
 * follows the page is one only `Intl` in a real engine can answer.
```

AFTER:

```js
 * One prop, one format: the value is `YYYY-MM`, and nothing on the component can change that. The
 * month and year grids come from adapters/core/month-grid.js, the module `FdyDatepicker` drills
 * through too.
 *
 * Asserted in a browser, as browser/month-mode.mjs is for the raw path, because none of the claims
 * can be read off the source: whether a grid STOPS is a question about what renders, and whether a
 * month name follows the page is one only `Intl` in a real engine can answer.
```

Lines 79, 130 and 163, the same line three times. BEFORE:

```js
    await until(p, 'document.querySelectorAll(".fdy-datepicker__trigger").length === 4', 'all four pickers to mount');
```

AFTER:

```js
    await until(p, 'document.querySelectorAll(".fdy-datepicker__trigger").length === 2', 'both pickers to mount');
```

Delete lines 179-213, the comment `/* The guard on every app that already shipped. …` and `async function assertDeprecatedParity(fixtureName) { … }` with the blank line after it, and lines 239-245, the two tests `'Vue: deprecated mode="month" behaves exactly as before'` and `'React: deprecated mode="month" behaves exactly as before'` with the blank line before them. Check:

```bash
cd "<repo>"
grep -n "dep\b\|dep-bound\|__dep\|assertDeprecatedParity\|=== 4" browser/monthpicker.mjs
grep -c "^test(" browser/monthpicker.mjs
```

Expected: no output from the first; `6` from the second.

- [ ] **Step 7: COMPONENTS.md month-mode prose**

Lines 1289-1305. BEFORE:

```
**`mode="month"` on `<FdyDatepicker>` is deprecated, and still works.** It shipped in 3.8.0 and
behaves exactly as it did, so nothing has to move today; it goes in 4.0. The type was the defect.
That prop left `modelValue` / `value`, `min` and `max` each carrying `YYYY-MM-DD` or `YYYY-MM` while
a *different* prop decided which, and a union discriminated by a sibling prop is a shape neither
`defineProps<{...}>` nor an exported `FdyDatepickerProps` can hold. A separate component states it
in one line per prop. A consumer's editor says so as well: `mode` is marked `@deprecated` in both
adapters, and `Mode` together with `FdyDatepickerMode.Month` carries `[Obsolete]` in Blazor, each
naming `FdyMonthpicker`.

**The raw path keeps `data-mode="month"`, and it is not deprecated.** `data-mode` is a string
attribute with no type to be wrong about: a reader of the markup sees `data-mode` and `data-value`
side by side and can tell what the value holds. The typed signatures were what could not say it, so
the retirement is theirs. Shipping a second attribute would leave two spellings of one feature on
the one path that never had the problem.

Nothing changes without either of them. A picker with no `mode` and no `data-mode` is the day picker
it has always been, down to the `YYYY-MM-DD` it reports.
```

AFTER:

```
**`<FdyDatepicker>` answers with a day.** Its month mode (`mode="month"`, and `Mode` with
`FdyDatepickerMode` in Blazor) was removed in 4.0.0. That prop left `modelValue` / `value`, `min`
and `max` each carrying `YYYY-MM-DD` or `YYYY-MM` while a *different* prop decided which, a shape
neither `defineProps<{...}>` nor an exported `FdyDatepickerProps` can hold. `<FdyMonthpicker>`
states it in one line per prop.

**The raw path keeps `data-mode="month"`.** `data-mode` is a string attribute with no type to be
wrong about: a reader of the markup sees `data-mode` and `data-value` side by side and can tell what
the value holds. The typed signatures were what could not say it, so the removal was theirs. A
second attribute would leave two spellings of one feature on the one path that never had the
problem. A picker with no `data-mode` is the day picker, down to the `YYYY-MM-DD` it reports.
```

Run this prose through `/humanizer:humanizer` before the commit (Global Constraints).

- [ ] **Step 8: Run the tests and see them pass**

```bash
cd "<repo>"
node tokens/build.mjs
git status --short dist/
node --test 2>&1 | grep -E "^not ok|^# (pass|fail)"
npm run test:blazor 2>&1 | tail -3
npm run typecheck:react && npm run typecheck:vue && echo typecheck-clean
CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)" perl -e 'alarm 600; exec @ARGV' node --test browser/month-mode.mjs browser/monthpicker.mjs browser/adapter.mjs browser/set-value.mjs browser/form-required-rest.mjs browser/daterange-single.mjs browser/datepicker-escape.mjs 2>&1 | grep -E "^not ok|^# (tests|pass|fail|skipped)"
```

Expected: `dist/` clean (no CSS changed); node `# pass 285` `# fail 0`; Blazor `Passed: 196`, `Failed: 0`; `typecheck-clean`; browser `# fail 0`, `# skipped 0`, with `month-mode.mjs` contributing 3 tests and `monthpicker.mjs` 6.

- [ ] **Step 9: Mutation checks**

```bash
cd "<repo>"
cp adapters/vue/components/FdyDatepicker.vue "$SCRATCH/FdyDatepicker.vue"
# M1: a mode prop comes back on Vue -> docs.test "COMPONENTS.md documents the typed wrappers' props" fails
perl -0pi -e "s/(  modelValue: string \| null;\n)/\$1  mode?: 'day' | 'month';\n/" adapters/vue/components/FdyDatepicker.vue
node --test test/docs.test.mjs 2>&1 | grep -E "is a Vue prop|^# fail"
cp "$SCRATCH/FdyDatepicker.vue" adapters/vue/components/FdyDatepicker.vue

cp adapters/blazor/FdyDatepicker.razor.cs "$SCRATCH/FdyDatepicker.razor.cs"
# M2: a Mode parameter comes back on Blazor -> FdyDatepickerSeedTests.Mode_and_its_enum_are_gone fails
perl -0pi -e 's/(    \[Parameter\] public EventCallback<string\?> ValueChanged \{ get; set; \}\n)/$1    [Parameter] public string? Mode { get; set; }\n/' adapters/blazor/FdyDatepicker.razor.cs
npm run test:blazor 2>&1 | grep -E "Failed |Passed!|Failed!" | head -3
cp "$SCRATCH/FdyDatepicker.razor.cs" adapters/blazor/FdyDatepicker.razor.cs && touch adapters/blazor/FdyDatepicker.razor.cs
node --test test/docs.test.mjs 2>&1 | grep -E "^# fail"; npm run test:blazor 2>&1 | tail -1
```

Expected: M1 prints `FdyDatepicker: \`mode\` is a Vue prop, absent from the table` and `# fail 1`; M2 prints `Failed Freeday.Blazor.Tests.FdyDatepickerSeedTests.Mode_and_its_enum_are_gone`; after both restores, `# fail 0` and Blazor 196 passed.

- [ ] **Step 10: Gates**

Expected: node `# pass 285` `# fail 0`; Blazor 196; typechecks clean; full browser `# tests 680`, `# fail 0`, `# skipped 0`.

- [ ] **Step 11: Commit**

```bash
cd "<repo>"
git add adapters/vue/components/FdyDatepicker.vue adapters/react/components/FdyDatepicker.tsx \
  adapters/vue/index.d.ts adapters/react/index.d.ts adapters/vue/components/FdyMonthpicker.vue \
  adapters/blazor/FdyDatepicker.razor adapters/blazor/FdyDatepicker.razor.cs adapters/blazor/FdyMonthpicker.razor.cs \
  test/blazor/FdyDatepickerSeedTests.cs test/docs.test.mjs \
  browser/month-mode.mjs browser/monthpicker.mjs browser/harness.mjs \
  browser/entries/vue-monthpicker.js browser/entries/react-monthpicker.tsx \
  browser/fixtures/vue-monthpicker.html browser/fixtures/react-monthpicker.html COMPONENTS.md
git status --short
git commit -F - <<'EOF'
feat(datepicker)!: remove the month mode from the typed wrappers

FdyDatepicker loses mode (Vue, React) and Mode with the
FdyDatepickerMode enum (Blazor), with the branches they controlled.
FdyMonthpicker answers a month on every stack, and the raw path keeps
data-mode="month". The deprecation guard, the typed month-mode cases
and the monthpicker parity pickers go with it.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

Expected `git status --short` before the commit: the deletions from Steps 5-6 (`D` for `test/blazor/FdyDatepickerMonthTests.cs` and the four month-mode entry and fixture files) are already staged by `git rm`; nothing else is left unstaged.

---

### Task 5: Docs and release notes (spec §7, §10)

**Files:**
- Modify: `COMPONENTS.md` (button section 627-680, badge 2830-2853, avatar 3342-3351, table 1611-1618)
- Modify: `USAGE.md:158-163` (§4), `:170-174` (§5, after the Categorical bullet)
- Modify: `docs/index.html` (lines 597, 600, 1385, 1686, 1698, 1766-1770, 2645, 2671, 2677 area, 2679, 2711, 2913, 2926)
- Modify: `docs/agent-onboarding.md:136-137` (recent additions), `:213` (Bootstrap mapping)
- Modify: `README.md:102-104`, `README.id.md:100-102`
- Modify: `CHANGELOG.md` (insert above line 12), `NEXT-UP.md:62-69, 221, 246`

**Interfaces:**
- Consumes: every name from Tasks 1-4: `.fdy-btn--primary` (with `--ghost`), `.fdy-badge--primary`, `.fdy-avatar--primary`, `.fdy-table--hover-all`, `hoverAll` / `HoverAll`, `FdyMonthpicker`; removed: `.fdy-table--hover-actionable`, `hoverActionable` / `HoverActionable`, `mode` / `Mode` / `FdyDatepickerMode`.
- Produces: nothing code reads, except that `test/docs.test.mjs` checks every full `.fdy-…` class named in `COMPONENTS.md`, `USAGE.md` and `docs/agent-onboarding.md` against `dist/freeday.css`, and the `### Props` tables against the wrappers.

- [ ] **Step 1: COMPONENTS.md, buttons**

Line 628. BEFORE:

```
**The base class is already the primary action.** There is no `--primary`. Use it once per screen.
```

AFTER:

```
**The base class is already the primary action.** Use it once per screen. `--primary` means
something only with `--ghost`: `fdy-btn--ghost fdy-btn--primary` is the accent outline. On the solid
button it changes nothing.
```

Line 630. BEFORE:

```
- Modifiers: `--ghost` `--danger` `--success` `--neutral` `--text` `--icon` (square, icon-only) `--sm` `--lg`
```

AFTER:

```
- Modifiers: `--ghost` `--primary` (with `--ghost` only) `--danger` `--success` `--neutral` `--text` `--icon` (square, icon-only) `--sm` `--lg`
- **Ghost is neutral.** `--ghost` inks with `--color-text` on `--color-surface`, edged with
  `--color-border-strong`, and hovers to `--color-surface-2`, so the accent stays on the one primary
  action. Pressed (`aria-pressed="true"`) keeps the accent. `fdy-btn--ghost fdy-btn--primary` is the
  accent ghost of 3.x, for the place an accent outline is meant. Combining `--primary` with
  `--danger` or `--success` is not supported.
```

Lines 665-667 (in "**Cancel in a dialog is `--neutral`.**"). BEFORE:

```
quiet button sits next to a red or green one. `--ghost` and `--text` carry primary ink: beside Reject
they read as a third colour, and under `amber` they turn brown-gold. They stay right for secondary
actions on a page. `Freeday.confirm()` renders its reject button with `--neutral`.
```

AFTER:

```
quiet button sits next to a red or green one. `--text` carries primary ink: beside Reject it reads as
a third colour, and under `amber` it turns brown-gold. `--ghost` is neutral but keeps an edge and a
shadow, so `--neutral` stays the quieter partner in a dialog footer. `Freeday.confirm()` renders its
reject button with `--neutral`.
```

- [ ] **Step 2: COMPONENTS.md, badge, avatar, table**

Badge, line 2831. BEFORE:

```
Inline status pill: `--success` `--warning` `--danger` `--info` `--outline`. Never colour-only: the text carries the meaning.
```

AFTER:

```
Inline status pill. With no modifier it is neutral: `--color-text` on `--color-surface-3`, with a
transparent 1px edge, so it has the same box as a level badge beside it. Modifiers: `--primary` (the
accent tint, the bare badge of 3.x) `--success` `--warning` `--danger` `--info` `--outline`. Never
colour-only: the text carries the meaning.
```

Lines 2838-2848. BEFORE:

```
**Neutral status takes `--outline`.** A badge with no modifier is the page's accent: primary ink
on a primary tint, the same pair the primary button wears, so a status that means nothing in
particular ("Not scheduled", "Holiday", "Read 0 of 3") ends up looking like something to click.
`--outline` is the neutral one: no fill, a `--color-border-strong` edge, and `--color-text-muted`
ink at 7.46:1 on the light surface, 7.28:1 on the dark one.

There is no filled neutral on purpose. The only neutral fill the token set offers is one surface
step, `--color-surface-2`, and a status pill sits either on `--color-surface` or on the app ground,
which is `--color-surface-2` itself, so the pill's body would land between 1.00:1 and 1.10:1
against what is behind it: a badge whose shape you cannot see. The semantic fills live at 1.03:1 to
1.44:1 and read clearly anyway because they carry hue, and a neutral has no hue to carry.
```

AFTER:

```
**Neutral status is the bare badge.** A status that means nothing in particular ("Not scheduled",
"Holiday", "Read 0 of 3") takes no modifier. Its body is one surface step: under the default `slate`
neutral it measures 1.14:1 against `--color-surface` and 1.07:1 against the light app ground, so the
text carries the badge, as it does for every status. `--outline` is the lighter variant: no fill, a
`--color-border-strong` edge, and `--color-text-muted` ink at 7.46:1 on the light surface, 7.28:1 on
the dark one. Use `--primary` only where a badge is meant to draw the eye.
```

Avatar, line 3343. BEFORE:

```
Initials or image. Sizes `--sm` / default / `--lg`; `.fdy-avatar-group` stacks them (label the
```

AFTER:

```
Initials or image, on a neutral `--color-surface-3` disc with `--color-text` initials; `--primary`
gives it the accent tint (the bare avatar of 3.x). Sizes `--sm` / default / `--lg`; `.fdy-avatar-group` stacks them (label the
```

Table, lines 1611-1618. BEFORE:

```
**`--hover-actionable`** keeps the hover tint for rows that do something
(`.fdy-table__row--activatable`) and gives every other row none. A selected row keeps its selected
colour either way. A tinted row
with no click handler promises a target that is not there: people click it, nothing happens, and
the button they needed was elsewhere in the row. Striping is what keeps the eye on a line; hover
says "target". An inert row hovers back to its own resting colour, stripe included, and a frozen
cell to its opaque surface. Opt-in in 3.x so no existing table changes; planned as the default
for 4.0.
```

AFTER:

```
**Hover marks a target.** Only a row that does something answers the pointer: a row with
`.fdy-table__row--activatable`, which the typed wrappers put on every row when `rowActivatable` is
on. Every other row gets no tint. That includes the usual table, where row click is off
(`rowActivatable` is off by default) and the only actions are buttons inside the row: the row stays
still and each button keeps its own hover. A tinted row with no click handler promises a target that
is not there: people click it, nothing happens, and the button they needed was elsewhere in the row.
Striping keeps the eye on a line. A selected row keeps its selected colour either way. An inert row
hovers back to its own resting colour, stripe included, and a frozen cell to its opaque surface.

**`--hover-all`** (`hoverAll`, Blazor `HoverAll`) tints every body row again, frozen cells included,
as every table did in 3.x. Use it when a tint helps reading rows that are not clickable, for example
a wide table read across many columns. `--hover-actionable` is gone in 4.0.0; a table that still
carries it gets the default, which behaves the same.
```

- [ ] **Step 3: USAGE.md**

§4, lines 160-163. BEFORE:

```
`.fdy-btn` is *already* the primary action (there is no `--primary` modifier). Use it **once** per
screen: the one thing you want the user to do. Everything else is `--ghost` or `--text`. Two primary
buttons on a screen means neither is. The same rule governs colour fills and `--shadow`: one focal
point, everything around it quiet.
```

AFTER:

```
`.fdy-btn` is *already* the primary action. Use it **once** per screen: the one thing you want the
user to do. Everything else is `--ghost` or `--text`. Two primary buttons on a screen means neither
is. The same rule governs colour fills and `--shadow`: one focal point, everything around it quiet.

**Where the accent goes.** The accent (`--color-primary` and its `-strong` and `-soft` steps) marks
four things: the one primary action, the active item in a nav or tab strip, the focus ring, and a
pressed toggle (`aria-pressed="true"`). Everything else is neutral by default: a `--ghost` button
inks with `--color-text`, and a `.fdy-badge` or `.fdy-avatar` without a modifier sits on
`--color-surface-3`. When blue is on every secondary button and every label, it stops meaning "press
this one". Ask for the accent where it is meant: `fdy-btn--ghost fdy-btn--primary` for an accent
outline, `fdy-badge--primary`, `fdy-avatar--primary`. A `--text` button keeps its accent ink, since
it reads as a link.
```

§5, after the **Categorical** bullet (it ends at line 175, "…the same category always gets the same colour."). Insert this bullet after it:

```
- **Chart series 1 does not follow `data-primary`.** The chart palette (`--chart-1` … `--chart-8`)
  is categorical: eight hues kept apart from each other in both themes. Tying series 1 to the
  primary palette would make it collide with another series under some of the 18 palettes, so it
  stays fixed. A single-series chart can already ask for the accent with `data-fdy-color="primary"`.
  An app that wants series 1 in its accent everywhere may set
  `:root { --chart-1: var(--color-primary); }` in a stylesheet loaded after the kit's, and repeat the
  line on any region that sets its own `data-theme`, since the kit redefines `--chart-1` there. That
  app then owns the check that series 1 stays distinct from the other seven.
```

- [ ] **Step 4: docs/index.html**

Button section, line 597 (`doc-desc`, Indonesian). BEFORE:

```html
      <p class="doc-desc">Gradient gelap-ke-bawah + colored-glow. Satu aksi primer per layar; sisanya ghost. Batal di dialog memakai <code>--neutral</code> (abu-abu, sama di semua palet); Setujui di sebelah Tolak memakai <code>--success</code>.</p>
```

AFTER:

```html
      <p class="doc-desc">Gradient gelap-ke-bawah + colored-glow. Satu aksi primer per layar; sisanya ghost, yang netral sejak 4.0.0: tinta teks di atas surface, tanpa warna aksen. <code>--ghost --primary</code> mengembalikan garis aksen di tempat yang memang memerlukannya. Batal di dialog memakai <code>--neutral</code> (abu-abu, sama di semua palet); Setujui di sebelah Tolak memakai <code>--success</code>.</p>
```

Line 600. BEFORE:

```html
        <button class="fdy-btn fdy-btn--ghost">Ghost</button>
```

AFTER:

```html
        <button class="fdy-btn fdy-btn--ghost">Ghost</button>
        <button class="fdy-btn fdy-btn--ghost fdy-btn--primary">Ghost primary</button>
```

Table section, line 1385. BEFORE:

```html
      <p class="doc-desc">Tabel semantik statis: <code>&lt;caption&gt;</code>, <code>&lt;th scope&gt;</code>, angka tabular kanan. <code>--striped</code> memberi zebra pada baris genap — warnanya sengaja <em>setengah</em> langkah surface, bukan langkah penuh yang dipakai hover, supaya hover tetap terbaca di baris yang sudah berwarna. Override lewat token <code>--fdy-table-stripe</code>.</p>
```

AFTER:

```html
      <p class="doc-desc">Tabel semantik statis: <code>&lt;caption&gt;</code>, <code>&lt;th scope&gt;</code>, angka tabular kanan. <code>--striped</code> memberi zebra pada baris genap. Warnanya sengaja <em>setengah</em> langkah surface, sedangkan hover memakai langkah penuh, supaya hover tetap terbaca di baris yang sudah berwarna. Override lewat token <code>--fdy-table-stripe</code>. Hover hanya muncul di baris yang bisa diaktifkan (<code>.fdy-table__row--activatable</code>). Baris yang aksinya cuma tombol di dalam sel tidak diberi tint, dan tombolnya tetap punya hover sendiri. <code>--hover-all</code> memberi hover ke semua baris, misalnya di tabel lebar.</p>
```

Badge section, line 1686 (second `doc-desc`). BEFORE (end of the paragraph):

```html
warnanya membedakan tanpa menyiratkan apa pun, dan tidak mencuri arti hijau/merah dari status yang benar-benar butuh.</p>
```

AFTER:

```html
warnanya membedakan tanpa menyiratkan apa pun, dan tidak mencuri arti hijau/merah dari status yang benar-benar butuh. Tanpa modifier, badge netral: abu-abu dengan tinta teks, untuk status yang tidak menilai apa pun. <code>--primary</code> memberinya warna aksen.</p>
```

Line 1698. BEFORE:

```html
        <span class="fdy-badge">Baru</span>
```

AFTER:

```html
        <span class="fdy-badge">Umum</span>
        <span class="fdy-badge fdy-badge--primary">Baru</span>
```

Avatar section, line 1766. BEFORE (start of the paragraph):

```html
      <p class="doc-desc">Ukuran <code>--sm</code> / default / <code>--lg</code>, plus grup bertumpuk.
```

AFTER:

```html
      <p class="doc-desc">Tanpa modifier avatar netral (abu-abu); <code>--primary</code> memberinya tint aksen. Ukuran <code>--sm</code> / default / <code>--lg</code>, plus grup bertumpuk.
```

Line 1770. BEFORE:

```html
        <span class="fdy-avatar fdy-avatar--lg">TA</span>
```

AFTER:

```html
        <span class="fdy-avatar fdy-avatar--lg">TA</span>
        <span class="fdy-avatar fdy-avatar--primary">CD</span>
```

English entries. `SEC['sec-tombol']`, line 2645. BEFORE:

```js
    'sec-tombol': { h2: 'Button', desc: 'Dark-to-bottom gradient + coloured glow. One primary action per screen; the rest are ghost.' },
```

AFTER:

```js
    'sec-tombol': { h2: 'Button', desc: 'Dark-to-bottom gradient + coloured glow. One primary action per screen; the rest are ghost, which is neutral since 4.0.0: text ink on the surface, no accent. <code>--ghost --primary</code> brings the accent outline back where it is meant. Cancel in a dialog uses <code>--neutral</code> (grey, the same in every palette); Approve beside Reject uses <code>--success</code>.' },
```

`SEC['sec-table']`, line 2671. BEFORE:

```js
    'sec-table': { h2: 'Table', desc: 'A static semantic table: <code>&lt;caption&gt;</code>, <code>&lt;th scope&gt;</code>, right-aligned tabular numbers.' },
```

AFTER:

```js
    'sec-table': { h2: 'Table', desc: 'A static semantic table: <code>&lt;caption&gt;</code>, <code>&lt;th scope&gt;</code>, right-aligned tabular numbers. <code>--striped</code> zebras the even rows with <em>half</em> a surface step, while hover takes the full step, so hover still reads on a striped row. Override it with the <code>--fdy-table-stripe</code> token. Hover appears only on a row that can be activated (<code>.fdy-table__row--activatable</code>). A row whose only actions are buttons in its cells gets no tint, and each button keeps its own hover. <code>--hover-all</code> brings hover back on every row, for example on a wide table.' },
```

`SEC['sec-avatar']`, line 2679. BEFORE (start of the value):

```js
    'sec-avatar': { h2: 'Avatar', desc: 'Sizes <code>--sm</code> / default / <code>--lg</code>, plus a stacked group.
```

AFTER:

```js
    'sec-avatar': { h2: 'Avatar', desc: 'With no modifier an avatar is neutral (grey); <code>--primary</code> gives it the accent tint. Sizes <code>--sm</code> / default / <code>--lg</code>, plus a stacked group.
```

`SEC2['sec-badge']`, line 2711 (Decision 17: one entry per extra paragraph, in order). BEFORE:

```js
    'sec-badge': ['<strong>Notification badge = overlay.</strong>
```

AFTER:

```js
    'sec-badge': ['The semantic variants (<code>--success</code>, <code>--warning</code>, <code>--danger</code>, <code>--info</code>) state a <em>judgement</em>: paid is good, cancelled is bad. For categories that carry no judgement (document type, department, channel), use the <strong>tone scale</strong> <code>--tone-1</code>…<code>--tone-8</code>: the colours tell them apart without implying anything, and leave green and red to the statuses that need them. With no modifier a badge is neutral: grey with text ink, for a status that judges nothing. <code>--primary</code> gives it the accent.', '<strong>Notification badge = overlay.</strong>
```

(The rest of that line, the overlay text and its closing `'],`, stays.)

Playground, line 2913. BEFORE:

```js
          { id: 'variant', label: 'Varian', opts: [['', 'Primary'], ['fdy-btn--ghost', 'Ghost'], ['fdy-btn--danger', 'Danger'], ['fdy-btn--text', 'Text']] },
```

AFTER:

```js
          { id: 'variant', label: 'Varian', opts: [['', 'Primary'], ['fdy-btn--ghost', 'Ghost'], ['fdy-btn--ghost fdy-btn--primary', 'Ghost primary'], ['fdy-btn--danger', 'Danger'], ['fdy-btn--text', 'Text']] },
```

Line 2926. BEFORE:

```js
          { id: 'variant', label: 'Varian', opts: [['', 'Primary'], ['fdy-badge--success', 'Success'], ['fdy-badge--warning', 'Warning'], ['fdy-badge--danger', 'Danger'], ['fdy-badge--info', 'Info'], ['fdy-badge--outline', 'Outline']] },
```

AFTER:

```js
          { id: 'variant', label: 'Varian', opts: [['', 'Neutral'], ['fdy-badge--primary', 'Primary'], ['fdy-badge--success', 'Success'], ['fdy-badge--warning', 'Warning'], ['fdy-badge--danger', 'Danger'], ['fdy-badge--info', 'Info'], ['fdy-badge--outline', 'Outline']] },
```

The `render(s)` of both components joins `['fdy-btn', s.variant, s.size]` / `['fdy-badge', s.variant]` with spaces, so a two-class option string renders as two classes.

Verify the page with real input, in Chrome, at `file://<repo>/docs/index.html`: the Ghost and Ghost primary buttons differ at rest and on a real hover; the `Umum` badge is grey and `Baru` is tinted; pressing the `EN` button (a real CDP click) shows the English text of the button, table, badge (second paragraph now English, third the overlay text) and avatar sections; the playground's Button and Badge variant chips render the new options. A short script with `withPage` and `p.clickCenter('#lang')` plus `evalJS` reads of `#sec-badge .doc-desc` is enough; do not commit it.

- [ ] **Step 5: docs/agent-onboarding.md and the READMEs**

`docs/agent-onboarding.md` lines 136-137. BEFORE:

```
| Reach for | Instead of |
|---|---|
```

AFTER:

```
| Reach for | Instead of |
|---|---|
| `fdy-btn--ghost fdy-btn--primary` | a bare `--ghost` relied on for an accent outline: since 4.0.0 a ghost is neutral |
| `fdy-badge--primary` / `fdy-avatar--primary` | a bare `.fdy-badge` or `.fdy-avatar` relied on for the accent tint: since 4.0.0 both are neutral |
| `hoverAll` on `FdyTable` (`.fdy-table--hover-all`) | `hoverActionable`, removed in 4.0.0: only activatable rows hover by default, and a row whose only actions are buttons gets no tint |
| `FdyMonthpicker` | `mode="month"` on `FdyDatepicker`, removed in 4.0.0 |
```

Line 213. BEFORE:

```
| `btn btn-secondary` / `btn-outline-*` | `fdy-btn fdy-btn--ghost` |
```

AFTER:

```
| `btn btn-secondary` / `btn-outline-secondary` | `fdy-btn fdy-btn--ghost` |
| `btn-outline-primary` | `fdy-btn fdy-btn--ghost fdy-btn--primary` |
```

`README.md` lines 102-104. BEFORE:

```
> `.fdy-btn` is **already** the primary button. There's no separate `.fdy-btn--primary` modifier.
> Modifiers for other variants: `--ghost`, `--danger`, `--text`, `--sm`, `--lg`, `--icon`
> (see `docs/index.html`).
```

AFTER:

```
> `.fdy-btn` is **already** the primary button. `.fdy-btn--primary` exists only beside `--ghost`,
> for an accent outline; on the solid button it changes nothing. Modifiers for other variants:
> `--ghost`, `--danger`, `--text`, `--sm`, `--lg`, `--icon` (see `docs/index.html`).
```

`README.id.md` lines 100-102. BEFORE:

```
> `.fdy-btn` **sudah** tombol primary. Tak ada modifier `.fdy-btn--primary` terpisah.
> Modifier untuk varian lain: `--ghost`, `--danger`, `--text`, `--sm`, `--lg`, `--icon`
> (lihat `docs/index.html`).
```

AFTER:

```
> `.fdy-btn` **sudah** tombol primary. `.fdy-btn--primary` hanya dipakai bersama `--ghost`, untuk
> garis aksen; di tombol solid ia tidak mengubah apa pun. Modifier untuk varian lain: `--ghost`,
> `--danger`, `--text`, `--sm`, `--lg`, `--icon` (lihat `docs/index.html`).
```

- [ ] **Step 6: CHANGELOG.md and NEXT-UP.md**

`CHANGELOG.md`: insert above `## [3.39.1] - 2026-12-07` (line 12):

```markdown
## [Unreleased]

**Bawaan yang tenang.** Rilis mayor dari catatan `#145`: aksen muncul di tombol sekunder, badge polos dan
avatar polos, jadi biru tidak lagi berarti "tekan yang ini". Ikut juga semua yang dikumpulkan `NEXT-UP.md` §4 untuk
4.0. Spec: `docs/superpowers/specs/2026-12-07-v4-quiet-defaults-design.md`.

### Changed: BREAKING
- **`.fdy-btn--ghost` netral** (`#145`). Tintanya `--color-text` di atas `--color-surface` dengan tepi
  `--color-border-strong`, dan hover-nya `--color-surface-2`. Ghost beraksen 3.x kini `fdy-btn--ghost fdy-btn--primary`.
  State ditekan (`aria-pressed`), `--ghost --danger`, `--ghost --success`, ghost di `.fdy-appbar--primary` dan
  `.fdy-btn--text` tidak berubah. Tombol ghost milik kit ikut netral: tombol Pindah dan toolbar kalender, `FdyCfl`,
  `FdyPopover`, `FdyTable`, `FdyTableFilter`, dan tombol reset filter `freeday-table.js`.
- **`.fdy-badge` tanpa modifier netral** (`#145`): `--color-surface-3` di bawah `--color-text`. Tepi 1px-nya tetap,
  kini transparan, begitu juga bayangannya, jadi kotaknya sama dengan badge level di sebelahnya. Level, tone,
  `--outline` dan `.fdy-badge-ov` tidak berubah.
- **`.fdy-avatar` tanpa modifier netral** (`#145`), dengan pasangan warna yang sama. Tone tidak berubah.
- **Hover `.fdy-table` hanya di baris yang bisa diaktifkan** (`#16`, `#064` di penomoran 3.x). Baris tanpa
  `.fdy-table__row--activatable` tidak lagi diberi tint, termasuk baris yang klik barisnya mati dan aksinya cuma tombol
  di sel. Tombol itu tetap punya hover sendiri. Tabel data polos tanpa baris yang bisa diaktifkan kehilangan hover-nya;
  zebra tetap menjaga mata di satu baris. `.fdy-table--hover-actionable` dihapus. App yang masih menulisnya mendapat
  bawaan, yang perilakunya sama.
- **`hoverActionable` (Vue, React) dan `HoverActionable` (Blazor) di `FdyTable` dihapus.** Gantinya `hoverAll` dan
  `HoverAll`, `false` sebagai bawaan.
- **Mode bulan `FdyDatepicker` dihapus dari wrapper.** Prop `mode` (Vue, React) dan tipe `FdyDatepickerMode` yang
  diekspor entri React hilang. Di Blazor, parameter `Mode` dan enum `FdyDatepickerMode` hilang. Gantinya
  `FdyMonthpicker`. Jalur mentah tetap `data-mode="month"`.

### Added
- `.fdy-btn--primary`, yang hanya bermakna bersama `--ghost` (garis aksen). Di tombol solid ia tidak mengubah apa pun.
- `.fdy-badge--primary` dan `.fdy-avatar--primary`, tampilan bawaan 3.x dalam satu class.
- `.fdy-table--hover-all`, `hoverAll` (Vue, React) dan `HoverAll` (Blazor): hover di semua baris lagi, kolom beku ikut,
  persis seperti tabel 3.x tanpa `--hover-actionable`.

### Catatan
- `--chart-1` tetap tidak mengikuti `data-primary`. Palet chart bersifat kategoris, delapan warna yang dijaga berbeda
  satu sama lain di kedua tema, dan seri 1 yang ikut palet primary bisa bertabrakan dengan seri lain di sebagian dari
  18 palet. `USAGE.md` §5 menjelaskan cara app menimpanya kalau mau, dengan pemeriksaan bedanya jadi tanggung jawab app.
- Tidak ada token baru dan tidak ada pasangan kontras baru. Semua bawaan baru memakai `--color-text` di atas
  `--color-surface`, `-2` atau `-3`, yang sudah dijaga `test/contrast.test.mjs` di kedua tema dan di bawah semua
  pilihan netral.

### Untuk app
- Tombol ghost yang memang dimaksudkan beraksen: `class="fdy-btn fdy-btn--ghost"` → `class="fdy-btn fdy-btn--ghost fdy-btn--primary"`.
  Ghost lainnya biarkan; netral memang maksudnya.
- Badge yang harus tetap beraksen: `class="fdy-badge"` → `class="fdy-badge fdy-badge--primary"`.
- Avatar yang harus tetap beraksen: `class="fdy-avatar"` → `class="fdy-avatar fdy-avatar--primary"`.
- `fdy-table--hover-actionable` boleh dibuang; tanpa class itu perilakunya sama.
- Tabel yang ingin hover di semua baris: tambah `fdy-table--hover-all`. Di wrapper: Vue `:hover-all="true"`, React
  `hoverAll`, Blazor `HoverAll="true"`.
- `:hover-actionable="true"` (Vue), `hoverActionable` (React) dan `HoverActionable="true"` (Blazor): hapus prop-nya.
- Bulan di Vue: `<FdyDatepicker v-model="bulan" mode="month" />` → `<FdyMonthpicker v-model="bulan" />`.
- Bulan di React: `<FdyDatepicker value={bulan} onChange={setBulan} mode="month" />` →
  `<FdyMonthpicker value={bulan} onChange={setBulan} />`. Hapus impor `FdyDatepickerMode`.
- Bulan di Blazor: `<FdyDatepicker @bind-Value="bulan" Mode="FdyDatepickerMode.Month" />` →
  `<FdyMonthpicker @bind-Value="bulan" />`. `#pragma warning disable CS0618` yang hanya ada untuk `Mode` boleh dibuang.
- `mode="day"` dan `Mode="FdyDatepickerMode.Day"` cukup dihapus; tanpa keduanya datepicker tetap pemilih hari.
- Saat pindah ke `FdyMonthpicker`, buang `prevMonthLabel`, `nextMonthLabel` dan `chooseMonthLabel` (Blazor:
  `PrevMonthLabel`, `NextMonthLabel`, `ChooseMonthLabel`): panah di sebelah grid bulan melangkah setahun. Prop lainnya
  sama.
```

`NEXT-UP.md` lines 62-69. BEFORE:

```markdown
## 4. Dikumpulkan untuk 4.0

Perubahan yang memecah, ditahan sampai ada rilis mayor karena alasan lain.

- `#16` `--hover-actionable` jadi perilaku bawaan `.fdy-table`, dengan `--hover-all` untuk yang ingin
  semua baris ber-hover.
- `.fdy-badge` netral jadi bawaan (catatan sebuah app konsumen §4; separuhnya dijawab `--outline` di 3.9.0).
- `mode="month"` di `FdyDatepicker` dan `FdyDatepickerMode.Month` di Blazor dihapus. Penggantinya
  `FdyMonthpicker`. Jalur mentah tetap `data-mode="month"`.
```

AFTER:

```markdown
## 4. Dikumpulkan untuk 4.0

Perubahan yang memecah, ditahan sampai ada rilis mayor karena alasan lain.

Kosong. Semua yang terkumpul untuk 4.0 masuk ke 4.0.0 (CHANGELOG `[Unreleased]` sampai dirilis).
```

Line 221. BEFORE:

```
| 16 | `--hover-actionable` jadi bawaan | untuk 4.0 (§4) |
```

AFTER:

```
| 16 | `--hover-actionable` jadi bawaan | selesai 4.0.0: bawaan `.fdy-table`, `--hover-all` untuk semua baris |
```

Line 246. BEFORE:

```
| 4 | `.fdy-badge` tanpa modifier netral | separuh 3.9.0 `#083` (`--outline`); netral sebagai bawaan untuk 4.0 (§4) |
```

AFTER:

```
| 4 | `.fdy-badge` tanpa modifier netral | separuh 3.9.0 `#083` (`--outline`); netral sebagai bawaan di 4.0.0 (`#145`) |
```

- [ ] **Step 7: Humanizer pass and checks**

Run `/humanizer:humanizer` over every prose line added or changed in this task (COMPONENTS, USAGE, `docs/index.html` `doc-desc` and English entries, agent-onboarding, both READMEs, CHANGELOG, NEXT-UP) and apply what it finds without touching code, class names, paths or commands. Then:

```bash
cd "<repo>"
python3 - <<'EOF'
import subprocess
diff = subprocess.run(['git', 'diff', '-U0', '--', 'COMPONENTS.md', 'USAGE.md', 'docs/index.html', 'docs/agent-onboarding.md',
                       'README.md', 'README.id.md', 'CHANGELOG.md', 'NEXT-UP.md'], capture_output=True, text=True).stdout
bad = [l for l in diff.splitlines() if l.startswith('+') and not l.startswith('+++') and ('—' in l or '–' in l)]
print('\n'.join(bad) if bad else 'no-dashes')
EOF
grep -rn "hover-actionable\|hoverActionable\|HoverActionable\|FdyDatepickerMode" COMPONENTS.md USAGE.md docs/agent-onboarding.md docs/index.html README.md README.id.md
```

Expected: `no-dashes` except the one rendered `–` between two dates is not in this diff, so `no-dashes` exactly. The grep prints only the deliberate mentions of what was removed: `COMPONENTS.md` ("`--hover-actionable` is gone in 4.0.0" and "`FdyDatepickerMode` in Blazor) was removed") and the `docs/agent-onboarding.md` row naming `hoverActionable`.

- [ ] **Step 8: Gates**

Expected: `dist/` clean; node `# pass 285` `# fail 0` (the class-existence tests now read `.fdy-table--hover-all`, `.fdy-badge` and the others in COMPONENTS, USAGE and agent-onboarding); Blazor 196; typechecks clean; full browser `# tests 680`, `# fail 0`, `# skipped 0`.

- [ ] **Step 9: Commit**

```bash
cd "<repo>"
git add COMPONENTS.md USAGE.md docs/index.html docs/agent-onboarding.md README.md README.id.md CHANGELOG.md NEXT-UP.md
git commit -F - <<'EOF'
docs: 4.0.0 quiet defaults, migration notes and NEXT-UP §4

COMPONENTS and USAGE say where the accent goes, document the neutral
ghost, badge and avatar, the table hover default with --hover-all, and
why --chart-1 stays off data-primary. The live docs show --primary where
a demo means accent. CHANGELOG [Unreleased] lists each breaking change
and the exact swap that restores 3.x. NEXT-UP §4 is empty.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
git log --oneline -6
```

Expected: five new commits on `feat/v4-quiet-defaults` above `docs(plan): 4.0.0 quiet defaults`. Nothing pushed, tagged or published; `package.json` `version` unchanged.

---

## Self-review

**Spec coverage.**
- §2 row 1 and §3: Task 1 (CSS verbatim from the spec, placement per Decision 6, tests for rest, hover, `--primary`, the unchanged neighbours, the solid no-op).
- §2 rows 2-3 and §4: Task 2 (CSS verbatim, box and shadow kept, `--primary`, neighbours unchanged).
- §2 row 4 and §5: Task 3 (the two default rules under `:not(.fdy-table--hover-all)`, `--hover-actionable` removed, wrappers renamed, the plain table losing hover, the owner's button-row case in fixture and test).
- §2 row 5 and §6: Task 4 (every removal listed with BEFORE/AFTER; `FdyMonthpicker` and raw `data-mode="month"` untouched and named tests that prove them; `rangeField.ts` kept per Decision 9).
- §2 row 6 and §7: Task 5 Step 3 (`USAGE.md` §5 bullet).
- §8: no new pair (Decision 5); focus rings untouched; text-bearing badges.
- §9: browser spec in both themes (Tasks 1-2); `table-hover.mjs` and `FdyTableHoverTests.cs` moved (Task 3); every changed assertion listed in each task's table; prop parity (Tasks 3, 4).
- §10: COMPONENTS (Tasks 3-5), USAGE, `docs/index.html`, agent-onboarding, CHANGELOG with `### Changed: BREAKING` and the swaps, NEXT-UP §4 emptied (Task 5).

**Placeholder scan.** No TBD or "similar to". The one file given by reference, `browser/fixtures/react-table-hover.html`, is defined as an exact two-token substitution of a file shown in full.

**Type and name consistency.** `hoverAll` / `HoverAll` / `.fdy-table--hover-all`, `.fdy-btn--primary`, `.fdy-badge--primary`, `.fdy-avatar--primary`, `FdyDatepickerSeedTests`, and the helper names of `browser/quiet-defaults.mjs` are spelled the same in every task that uses them. Test counts: Task 1 adds 8 (4 tests × 2 themes), Task 2 adds 6 (3 × 2), Task 3 adds 3 (7 replace 4), Task 4 removes 6 (4 from `month-mode.mjs`, 2 from `monthpicker.mjs`): 669 → 677 → 683 → 686 → 680.
