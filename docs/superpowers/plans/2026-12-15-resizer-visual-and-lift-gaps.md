# Resizer look tests and the 4.4.0 lift gaps: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guard the resizer's look under real input, fix the accent focus ring that fails 3:1 in lime light, give a lifted handle a visible look on touch, and let Blazor set the three lift sentences.

**Architecture:** Browser tests in `browser/resizer.mjs` reach each state through real CDP input (hover, Tab, touch, click) and read computed style, plus pixels for the ring over the band. Two CSS changes follow the existing knob pattern: a `--fdy-resizer-ring` knob that `--accent` sets, and `[data-lifted]` joining the `:focus-visible` selectors, on both `.fdy-resizer` and `.fdy-app__resizer`. Blazor gets three typed `string?` parameters rendered as `data-fdy-text-resize-*`.

**Tech Stack:** CSS, Node `node:test` with real Chrome over CDP (`browser/harness.mjs`), C# Razor components with bUnit and xUnit.

Spec: `docs/superpowers/specs/2026-12-15-resizer-visual-and-lift-gaps-design.md`.

## Global Constraints

- Components touch only Tier 2/3 tokens. No raw hex or px in component CSS. A new knob is a Tier 3 `--fdy-resizer-*` custom property.
- `--fdy-resizer-ring` defaults to `--focus-ring`; `.fdy-resizer--accent` sets it to `--color-primary-strong`.
- `[data-lifted]` paints exactly what `:focus-visible` paints: band, line and ring. No new token.
- Blazor parameters: `string? LiftedText` → `data-fdy-text-resize-lifted`, `string? PlacedText` → `data-fdy-text-resize-placed`, `string? CancelledText` → `data-fdy-text-resize-cancelled`. `null` renders no attribute. On `FdyResizer` they land on the handle; on `FdyAppShell` on the `.fdy-app` root.
- Interaction tests drive real input (`hoverCenter`, `pressKey`, `clickCenter`, `clickAt`, `Input.dispatchTouchEvent`). Never a synthetic `.click()`.
- Every new test is seen red before the change it guards, or, for a guard over existing behaviour, under the mutation named in its task, then restored.
- Browser fixtures load `dist/`. Run `node tokens/build.mjs` after any change in `src/` and before a browser run.
- A browser run that reports skipped tests proves nothing. Report pass, fail and skip counts.
- All prose (COMPONENTS.md, NEXT-UP.md, CSS comments, commit messages) goes through `/humanizer:humanizer`. No em or en dashes in new prose.
- Never stage `improvement-notes/`; never bypass hooks; `git reset --hard` is blocked by a hook. No version bump, CHANGELOG or HANDOFF change: this ships in 4.6.0 with the timeline wrappers.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Look guards over the existing CSS

Five browser tests for behaviour that already ships. Each is a guard, so its red comes from a mutation.

**Files:**
- Modify: `browser/resizer.mjs` (append)

**Interfaces:**
- Consumes (module-level in `browser/resizer.mjs`): `PAGE`, `SHELL`, `PANES`, `THEMES`, `TRANSPARENT`, `READY`, `json`, `start`, `begin`, `setTheme`, `paint`, `look`, `move`; harness methods `hoverCenter`, `pressKey`, `setViewport`, `waitFor`, `evalJS`; fixture helpers `window.resolved(token)` and `window.resolvedWidth(expr)`.
- Produces (module-level, used by Tasks 2 and 3): `TAB_INTO`, `tabFrom(p, from, to)`, `ring(p, sel)`, `away(p)`.

- [ ] **Step 1: Append the helpers and the five tests**

Append to `browser/resizer.mjs`:

```js
/* ---- The look under real input (4.6.0): hover, Tab, a tap, and the knobs where an app sets them. ---- */

/* A Tab from the first element lands on the second. #detail-btn sits between #h-right and #h-top. */
const TAB_INTO = [[SHELL, '#h-left'], ['#h-left', '#h-right'], ['#detail-btn', '#h-top'], ['#h-top', '#h-bottom']];
const tabFrom = async (p, from, to) => {
  await p.evalJS(`document.querySelector('${from}').focus()`);
  await p.pressKey('Tab');
  assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${to}')`), true, `Tab from ${from} did not reach ${to}`);
};
/* The focus ring a handle draws on ::before. */
const ring = (p, sel) => json(p, `(() => { const b = getComputedStyle(document.querySelector('${sel}'), '::before');
  return { style: b.outlineStyle, color: b.outlineColor, width: b.outlineWidth }; })()`);
/* The pointer parks over the brand link, away from every handle. */
const away = (p) => move(p, 2, 2);

test('a real hover paints each pane handle with the default line on a transparent band, gone once the pointer leaves', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const border = await p.evalJS(`window.resolved('--color-control-border')`);
      for (const sel of PANES) {
        await p.hoverCenter(sel);
        await p.waitFor(`getComputedStyle(document.querySelector('${sel}'), '::after').backgroundColor === window.resolved('--color-control-border')`);
        const on = await look(p, sel);
        assert.deepEqual({ line: on.line, band: on.band }, { line: border, band: TRANSPARENT }, `${sel} ${theme} hovered`);
        await away(p);
        const off = await look(p, sel);
        assert.deepEqual({ line: off.line, band: off.band }, { line: TRANSPARENT, band: TRANSPARENT }, `${sel} ${theme} after the pointer left`);
      }
    }
  });
});

test('Tab onto each pane handle draws the focus ring on ::before and paints the line', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const width = await p.evalJS(`window.resolvedWidth('var(--focus-ring-width)')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const want = { style: 'solid', color: await p.evalJS(`window.resolved('--focus-ring')`), width };
      const border = await p.evalJS(`window.resolved('--color-control-border')`);
      for (const [from, sel] of TAB_INTO) {
        await tabFrom(p, from, sel);
        assert.deepEqual(await ring(p, sel), want, `${sel} ${theme} ring`);
        assert.equal((await look(p, sel)).line, border, `${sel} ${theme} line`);
      }
    }
  });
});

test('fdy-resizer--accent on the handle itself paints that handle and leaves its sibling on the default', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    await p.evalJS(`document.querySelector('#h-right').classList.add('fdy-resizer--accent')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const accent = { line: await p.evalJS(`window.resolved('--color-primary-strong')`), band: await p.evalJS(`window.resolved('--color-primary-soft')`) };
      await p.hoverCenter('#h-right');
      await p.waitFor(`getComputedStyle(document.querySelector('#h-right'), '::after').backgroundColor === window.resolved('--color-primary-strong')`);
      const on = await look(p, '#h-right');
      assert.deepEqual({ line: on.line, band: on.band }, accent, `${theme} accent handle`);
      await p.hoverCenter('#h-left');
      await p.waitFor(`getComputedStyle(document.querySelector('#h-left'), '::after').backgroundColor === window.resolved('--color-control-border')`);
      const plain = await look(p, '#h-left');
      assert.deepEqual({ line: plain.line, band: plain.band }, { line: await p.evalJS(`window.resolved('--color-control-border')`), band: TRANSPARENT }, `${theme} sibling`);
    }
  });
});

test('fdy-resizer--accent on <html> paints the shell handle and every pane handle', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.documentElement.classList.add('fdy-resizer--accent')`);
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

test('under .fdy-app--static the shell handle follows the row instead of the viewport, and still paints on hover and focus', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await p.setViewport(1200, 600);
    await p.waitFor(READY);
    const height = (sel) => p.evalJS(`document.querySelector('${sel}').getBoundingClientRect().height`);
    assert.equal(await height(SHELL), 600, 'sticky: the handle is one viewport tall');
    await p.evalJS(`document.getElementById('app').classList.add('fdy-app--static')`);
    assert.equal(await p.evalJS(`getComputedStyle(document.querySelector('${SHELL}')).position`), 'relative');
    const row = await height('#app > .fdy-app__sidebar');
    assert.ok(row > 600, `the row should be taller than the viewport, got ${row}`);
    assert.equal(await height(SHELL), row, 'static: the handle is as tall as the row');
    await p.hoverCenter(SHELL);
    await p.waitFor(`getComputedStyle(document.querySelector('${SHELL}'), '::after').backgroundColor === window.resolved('--color-control-border')`);
    await tabFrom(p, '#app .fdy-nav__item', SHELL);
    assert.deepEqual(await ring(p, SHELL), {
      style: 'solid',
      color: await p.evalJS(`window.resolved('--focus-ring')`),
      width: await p.evalJS(`window.resolvedWidth('var(--focus-ring-width)')`),
    });
  });
});
```

- [ ] **Step 2: Run them green against the shipped CSS**

Run: `node tokens/build.mjs && node --test browser/resizer.mjs`
Expected: PASS, 29 tests, 0 skipped. If one fails against unchanged `src/`, stop and report it: it is either a test fault or a bug the spec did not know about.

- [ ] **Step 3: Prove each guard red, one mutation at a time**

Apply each mutation to the named file, run `node tokens/build.mjs && node --test --test-name-pattern "<test>" browser/resizer.mjs`, see the named test fail, then restore with `git checkout -- <file>` and rebuild.

| Mutation | File | Test that must fail |
|---|---|---|
| Remove `.fdy-resizer:hover::after,` from the line rule | `src/components/resizer.css` | `a real hover paints each pane handle` |
| Remove `.fdy-resizer:focus-visible::before{outline:…}` (the whole rule) | `src/components/resizer.css` | `Tab onto each pane handle` |
| Change `.fdy-resizer--accent{` to `.fdy-resizer--accent :is(.fdy-resizer,.fdy-app__resizer){` (ancestors only) | `src/components/resizer.css` | `fdy-resizer--accent on the handle itself` |
| Change `.fdy-resizer--accent{` to `.fdy-app.fdy-resizer--accent,.fdy-resizer.fdy-resizer--accent{` | `src/components/resizer.css` | `fdy-resizer--accent on <html>` |
| Delete the rule `.fdy-app--static .fdy-app__resizer{…}` | `src/components/app-shell.css` | `under .fdy-app--static` |

Confirm `git status --short src dist` is empty afterwards.

- [ ] **Step 4: Commit**

```bash
git add browser/resizer.mjs
git commit -m "test(resizer): guard the look under a real hover, Tab, accent on the handle and on html, and the static shell

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: The ring knob, so the accent ring clears 3:1 in every palette

`--focus-ring` over the lime band in the light theme is 2.98:1. Under `--accent` the ring becomes `--color-primary-strong`, which the gate already holds at 3:1 over that band in every palette.

**Files:**
- Modify: `browser/resizer.mjs` (append one test)
- Modify: `src/components/resizer.css` (the header comment, the focus outline rule, `.fdy-resizer--accent`)
- Modify: `src/components/app-shell.css` (the focus outline rule of `.fdy-app__resizer`)
- Modify: `test/contrast.test.mjs` (two comments)
- Modify: `COMPONENTS.md` (the pane resizer's **Look** and **Accent** bullets)

**Interfaces:**
- Consumes: `tabFrom`, `ring` (Task 1); `begin`, `setTheme`, `json`.
- Produces: the knob `--fdy-resizer-ring`, read by Task 3's `[data-lifted]` outline rule.

- [ ] **Step 1: Append the failing test**

```js
test('under --accent the focus ring is primary-strong and is drawn over the band, lime light included', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    await p.evalJS(`document.getElementById('app').classList.add('fdy-resizer--accent')`);
    const space1 = parseFloat(await p.evalJS(`window.resolvedWidth('var(--space-1)')`));
    const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
    for (const [palette, theme] of [['azure', 'light'], ['azure', 'dark'], ['lime', 'light']]) {
      await p.evalJS(`document.documentElement.setAttribute('data-primary', '${palette}')`);
      await setTheme(p, theme);
      await tabFrom(p, '#h-left', '#h-right');
      const strong = await p.evalJS(`window.resolved('--color-primary-strong')`);
      assert.equal((await ring(p, '#h-right')).color, strong, `${palette} ${theme}: ring colour`);
      await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
      const at = await json(p, `(() => { const r = document.querySelector('#h-right').getBoundingClientRect();
        return { left: r.left, y: Math.round(r.top + r.height / 2) }; })()`);
      /* ::before spans the edge ± --space-1 and the ring is drawn inside it, so the column one px inside its left
         side is ring; the column one px right of the edge is band (the line sits just left of the edge). */
      const ringPx = await p.pixelAt(Math.round(at.left - space1 + 1), at.y);
      const bandPx = await p.pixelAt(Math.round(at.left + 1), at.y);
      assert.ok(near([ringPx.r, ringPx.g, ringPx.b], rgb(strong)), `${palette} ${theme}: ring column is ${JSON.stringify(ringPx)}, want ${strong}`);
      assert.ok(!near([bandPx.r, bandPx.g, bandPx.b], rgb(strong)), `${palette} ${theme}: band column ${JSON.stringify(bandPx)} is ring-coloured`);
    }
  });
});
```

- [ ] **Step 2: Run it red**

Run: `node --test --test-name-pattern "under --accent the focus ring" browser/resizer.mjs`
Expected: FAIL on `azure light: ring colour` (the ring is `--focus-ring`, not `--color-primary-strong`).

- [ ] **Step 3: Add the knob**

In `src/components/resizer.css`:

BEFORE:
```css
.fdy-resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--focus-ring);outline-offset:calc(var(--focus-ring-width) * -1);}
```
AFTER:
```css
.fdy-resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--fdy-resizer-ring,var(--focus-ring));outline-offset:calc(var(--focus-ring-width) * -1);}
```

BEFORE:
```css
.fdy-resizer--accent{--fdy-resizer-color:var(--color-primary-strong);--fdy-resizer-band:var(--color-primary-soft);}
```
AFTER:
```css
.fdy-resizer--accent{--fdy-resizer-color:var(--color-primary-strong);--fdy-resizer-band:var(--color-primary-soft);--fdy-resizer-ring:var(--color-primary-strong);}
```

In the header comment of `src/components/resizer.css`, replace

```
 * --fdy-resizer-color (the line, default the control border), --fdy-resizer-w (its thickness,
 * default --bw) and --fdy-resizer-band (the band, default transparent). Both are painted on hover,
 * on focus and while a drag runs (--resizing). --accent sets the line to the primary ink over a
 * primary-soft band; it only sets inherited knobs, so it works on a handle or on any ancestor. */
```
with
```
 * --fdy-resizer-color (the line, default the control border), --fdy-resizer-w (its thickness,
 * default --bw), --fdy-resizer-band (the band, default transparent) and --fdy-resizer-ring (the
 * focus ring, default --focus-ring). Both are painted on hover, on focus and while a drag runs
 * (--resizing). --accent sets the line and the ring to the primary ink over a primary-soft band: the
 * plain focus ring is 2.98:1 over the lime band in the light theme. It only sets inherited knobs, so
 * it works on a handle or on any ancestor. */
```

In `src/components/app-shell.css`:

BEFORE:
```css
.fdy-app__resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--focus-ring);outline-offset:calc(var(--focus-ring-width) * -1);}
```
AFTER:
```css
.fdy-app__resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--fdy-resizer-ring,var(--focus-ring));outline-offset:calc(var(--focus-ring-width) * -1);}
```

In `test/contrast.test.mjs`, the comment above the `add(...)` line (about line 139):

BEFORE:
```js
/* The accent resizer (#150): its primary-strong line over its primary-soft band, on the sidebar. The
   band over the plain surfaces is the primary-strong on primary-soft loop above, at 4.5. */
```
AFTER:
```js
/* The accent resizer (#150): its primary-strong line, and its focus ring (--fdy-resizer-ring), over its
   primary-soft band on the sidebar. The band over the plain surfaces is the primary-strong on
   primary-soft loop above, at 4.5. */
```

and the comment above the `check(...)` line in the palette loop (about line 275):

BEFORE:
```js
  /* The accent resizer's line over its band on the sidebar (#150). The line is primary-strong, not
```
AFTER:
```js
  /* The accent resizer's line and focus ring over its band on the sidebar (#150). Both are primary-strong, not
```

Read the rest of that comment and keep it true (it explains lime's 2.98; the ring had the same 2.98 with `--focus-ring`).

In `COMPONENTS.md`, the pane resizer section:

BEFORE:
```
- **Look.** Three knobs, read by `.fdy-resizer` and the shell's `.fdy-app__resizer` alike, so one setting
  restyles both: `--fdy-resizer-color` (the line, default `--color-control-border`), `--fdy-resizer-w` (its
  thickness, default `--bw`) and `--fdy-resizer-band` (a band behind the line, default
  `transparent`). Both are painted on hover, on focus and while a drag runs (`.fdy-resizer--resizing`).
- **Accent.** `.fdy-resizer--accent` paints the line in `--color-primary-strong` over a
  `--color-primary-soft` band. It only sets the knobs, which inherit, so put it on a handle, on `.fdy-app` for
  the shell handle, or on the root element for every handle on the page.
```
AFTER:
```
- **Look.** Four knobs, read by `.fdy-resizer` and the shell's `.fdy-app__resizer` alike, so one setting
  restyles both: `--fdy-resizer-color` (the line, default `--color-control-border`), `--fdy-resizer-w` (its
  thickness, default `--bw`), `--fdy-resizer-band` (a band behind the line, default `transparent`) and
  `--fdy-resizer-ring` (the focus ring, default `--focus-ring`). Line and band are painted on hover, on focus
  and while a drag runs (`.fdy-resizer--resizing`). An app that sets its own band owns the contrast of the
  line and the ring against it.
- **Accent.** `.fdy-resizer--accent` paints the line and the focus ring in `--color-primary-strong` over a
  `--color-primary-soft` band; the plain focus ring would fall to 2.98:1 over the lime band. It only sets the
  knobs, which inherit, so put it on a handle, on `.fdy-app` for the shell handle, or on the root element for
  every handle on the page.
```

- [ ] **Step 4: Run it green**

Run: `node tokens/build.mjs && node --test browser/resizer.mjs && node --test test/contrast.test.mjs test/css.test.mjs test/docs.test.mjs`
Expected: `browser/resizer.mjs` PASS 30, 0 skipped; the node files pass.

- [ ] **Step 5: Prove the pixel half red**

Mutation: in `src/components/resizer.css`, change the focus outline rule's `outline-offset:calc(var(--focus-ring-width) * -1)` to `outline-offset:0`. Rebuild, run the test, see it fail on `ring column is …` (the ring moves outside `::before`, so that column is band). Restore with `git checkout -- src/components/resizer.css`, rebuild, confirm `git status --short src dist` shows only this task's intended edits.

- [ ] **Step 6: Humanize and commit**

Run `/humanizer:humanizer` on the changed prose (the CSS header comment, the two contrast comments, the two COMPONENTS.md bullets). Check: `git diff -U0 | grep '^+' | perl -CS -ne 'print if /[\x{2013}\x{2014}]/'` prints nothing.

```bash
git add browser/resizer.mjs src/components/resizer.css src/components/app-shell.css test/contrast.test.mjs COMPONENTS.md dist/
git commit -m "fix(resizer): draw the accent focus ring in primary-strong so it clears 3:1 over the band in lime

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The lifted look on every input

**Files:**
- Modify: `browser/resizer.mjs` (append two tests)
- Modify: `src/components/resizer.css` (three selector lists)
- Modify: `src/components/app-shell.css` (three selector lists)
- Modify: `COMPONENTS.md` (the pane resizer's **Input** bullet)

**Interfaces:**
- Consumes: `ring`, `away` (Task 1); `--fdy-resizer-ring` (Task 2); `begin`, `setTheme`, `look`, `lifted`, `leftOf`, `tap`, `TRANSPARENT`, `THEMES`, `SHELL`; harness `clickCenter`, `clickAt`, `centerXY`, `cmd`.

- [ ] **Step 1: Append the failing tests**

```js
test('a tap lifts a pane handle into the focused look although :focus-visible stays off, and the placing tap clears it', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const width = await p.evalJS(`window.resolvedWidth('var(--focus-ring-width)')`);
    await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    try {
      for (const theme of THEMES) {
        await setTheme(p, theme);
        const { x, y } = await p.centerXY('#h-right');
        const left = await leftOf(p, '#h-right');
        await tap(p, x, y);
        assert.equal(await lifted(p, '#h-right'), true, `${theme}: the tap did not lift`);
        assert.equal(await p.evalJS(`document.querySelector('#h-right').matches(':focus-visible')`), false,
          `${theme}: a tap lit :focus-visible, so this test cannot tell the lifted look from the focused one`);
        assert.deepEqual(await ring(p, '#h-right'), { style: 'solid', color: await p.evalJS(`window.resolved('--focus-ring')`), width }, `${theme}: ring while lifted`);
        assert.equal((await look(p, '#h-right')).line, await p.evalJS(`window.resolved('--color-control-border')`), `${theme}: line while lifted`);
        await tap(p, Math.round(left) + 40, y);
        assert.equal(await lifted(p, '#h-right'), false, `${theme}: the second tap did not place`);
        assert.equal((await ring(p, '#h-right')).style, 'none', `${theme}: ring after the place`);
        assert.equal((await look(p, '#h-right')).line, TRANSPARENT, `${theme}: line after the place`);
      }
    } finally {
      await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  });
});

test('a mouse lift on the shell handle draws the ring without :focus-visible, and a placed edge takes it away', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    await p.clickCenter(SHELL);
    await p.waitFor(`document.querySelector('${SHELL}').hasAttribute('data-lifted')`);
    assert.equal(await p.evalJS(`document.querySelector('${SHELL}').matches(':focus-visible')`), false,
      'a mouse lift lit :focus-visible, so this test cannot tell the lifted look from the focused one');
    assert.equal((await ring(p, SHELL)).style, 'solid', 'ring while lifted');
    const { x, y } = await p.centerXY(SHELL);
    await p.clickAt(x + 40, y);
    await p.waitFor(`!document.querySelector('${SHELL}').hasAttribute('data-lifted')`);
    await away(p);
    assert.equal((await ring(p, SHELL)).style, 'none', 'ring after the place');
  });
});
```

- [ ] **Step 2: Run them red**

Run: `node --test --test-name-pattern "lifts a pane handle into the focused look|a mouse lift on the shell handle" browser/resizer.mjs`
Expected: both FAIL on `ring while lifted` (`outlineStyle` is `none`). If either fails earlier on its `:focus-visible` precondition, stop and report: the test design assumed a tap and a mouse lift do not light `:focus-visible`.

- [ ] **Step 3: Add `[data-lifted]` to the painted selectors**

In `src/components/resizer.css`:

BEFORE:
```css
.fdy-resizer:hover::after,.fdy-resizer:focus-visible::after,.fdy-resizer--resizing::after{background:var(--fdy-resizer-color,var(--color-control-border));}
.fdy-resizer:hover::before,.fdy-resizer:focus-visible::before,.fdy-resizer--resizing::before{background:var(--fdy-resizer-band,transparent);}
.fdy-resizer:focus-visible{outline:none;}
.fdy-resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--fdy-resizer-ring,var(--focus-ring));outline-offset:calc(var(--focus-ring-width) * -1);}
```
AFTER:
```css
.fdy-resizer:hover::after,.fdy-resizer:focus-visible::after,.fdy-resizer[data-lifted]::after,.fdy-resizer--resizing::after{background:var(--fdy-resizer-color,var(--color-control-border));}
.fdy-resizer:hover::before,.fdy-resizer:focus-visible::before,.fdy-resizer[data-lifted]::before,.fdy-resizer--resizing::before{background:var(--fdy-resizer-band,transparent);}
.fdy-resizer:focus-visible{outline:none;}
/* A lift waits for a second press, so it paints like focus on every input: a tap leaves :focus-visible off. */
.fdy-resizer:focus-visible::before,.fdy-resizer[data-lifted]::before{outline:var(--focus-ring-width) solid var(--fdy-resizer-ring,var(--focus-ring));outline-offset:calc(var(--focus-ring-width) * -1);}
```

In `src/components/app-shell.css`:

BEFORE:
```css
.fdy-app__resizer:hover::after,.fdy-app__resizer:focus-visible::after,.fdy-app--resizing .fdy-app__resizer::after{background:var(--fdy-resizer-color,var(--color-control-border));}
.fdy-app__resizer:hover::before,.fdy-app__resizer:focus-visible::before,.fdy-app--resizing .fdy-app__resizer::before{background:var(--fdy-resizer-band,transparent);}
.fdy-app__resizer:focus-visible{outline:none;}
.fdy-app__resizer:focus-visible::before{outline:var(--focus-ring-width) solid var(--fdy-resizer-ring,var(--focus-ring));outline-offset:calc(var(--focus-ring-width) * -1);}
```
AFTER:
```css
.fdy-app__resizer:hover::after,.fdy-app__resizer:focus-visible::after,.fdy-app__resizer[data-lifted]::after,.fdy-app--resizing .fdy-app__resizer::after{background:var(--fdy-resizer-color,var(--color-control-border));}
.fdy-app__resizer:hover::before,.fdy-app__resizer:focus-visible::before,.fdy-app__resizer[data-lifted]::before,.fdy-app--resizing .fdy-app__resizer::before{background:var(--fdy-resizer-band,transparent);}
.fdy-app__resizer:focus-visible{outline:none;}
.fdy-app__resizer:focus-visible::before,.fdy-app__resizer[data-lifted]::before{outline:var(--focus-ring-width) solid var(--fdy-resizer-ring,var(--focus-ring));outline-offset:calc(var(--focus-ring-width) * -1);}
```

In `COMPONENTS.md`, the pane resizer's **Input** bullet: insert this sentence right after "A finger has no hover, so a tap lifts and the next tap places.":

```
A lifted handle paints the band, the line and the focus ring on every input, since a tap leaves `:focus-visible` off.
```

- [ ] **Step 4: Run them green**

Run: `node tokens/build.mjs && node --test browser/resizer.mjs browser/shell-resize.mjs && node --test test/css.test.mjs test/docs.test.mjs`
Expected: `browser/resizer.mjs` PASS 32, 0 skipped; `browser/shell-resize.mjs` all pass; node files pass.

- [ ] **Step 5: Prove the shell half red separately**

Mutation: remove `.fdy-app__resizer[data-lifted]::before` from the outline rule in `src/components/app-shell.css` only. Rebuild; the mouse-lift test fails on `ring while lifted` and the tap test still passes. Restore, rebuild, check `git status --short src dist` shows only this task's intended edits.

- [ ] **Step 6: Humanize and commit**

Run `/humanizer:humanizer` on the new CSS comment and the COMPONENTS.md sentence; check for dashes as in Task 2.

```bash
git add browser/resizer.mjs src/components/resizer.css src/components/app-shell.css COMPONENTS.md dist/
git commit -m "feat(resizer): a lifted handle paints the band, line and focus ring on every input

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The lift sentences in Blazor

**Files:**
- Modify: `adapters/blazor/FdyResizer.razor.cs` (three parameters), `adapters/blazor/FdyResizer.razor` (three attributes)
- Modify: `adapters/blazor/FdyAppShell.razor.cs` (three parameters), `adapters/blazor/FdyAppShell.razor` (three attributes on the root `<div>`)
- Test: `test/blazor/FdyResizerTests.cs`, `test/blazor/FdyAppShellTests.cs`
- Modify: `COMPONENTS.md` (two sentences that say Blazor cannot set them, and two parameter lists)

**Interfaces:**
- Produces: `FdyResizer.LiftedText`, `FdyResizer.PlacedText`, `FdyResizer.CancelledText`, `FdyAppShell.LiftedText`, `FdyAppShell.PlacedText`, `FdyAppShell.CancelledText`, all `string?`, default `null`.

- [ ] **Step 1: Write the failing tests**

Append to the class in `test/blazor/FdyResizerTests.cs`:

```csharp
    [Fact]
    public void The_lift_sentences_land_on_the_handle_and_are_absent_when_unset()
    {
        var set = Render<FdyResizer>(p => p
            .Add(x => x.Controls, "art")
            .Add(x => x.Edge, FdyResizerEdge.Left)
            .Add(x => x.Property, "--art-w")
            .Add(x => x.LiftedText, "Klik tempat tepinya, atau tekan Escape untuk batal.")
            .Add(x => x.PlacedText, "Ukuran {px} piksel.")
            .Add(x => x.CancelledText, "Ubah ukuran dibatalkan.")).Find("div");
        Assert.Equal("Klik tempat tepinya, atau tekan Escape untuk batal.", set.GetAttribute("data-fdy-text-resize-lifted"));
        Assert.Equal("Ukuran {px} piksel.", set.GetAttribute("data-fdy-text-resize-placed"));
        Assert.Equal("Ubah ukuran dibatalkan.", set.GetAttribute("data-fdy-text-resize-cancelled"));

        var unset = RenderHandle(null, _ => { }).Find("div");
        Assert.False(unset.HasAttribute("data-fdy-text-resize-lifted"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-placed"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-cancelled"));
    }
```

Append to the class in `test/blazor/FdyAppShellTests.cs` (it uses the class's `IsVisible` constant):

```csharp
    [Fact]
    public void The_lift_sentences_land_on_the_root_and_are_absent_when_unset()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var set = Render<FdyAppShell>(p => p
            .Add(c => c.Resizable, true)
            .Add(c => c.LiftedText, "Klik tempat tepinya, atau tekan Escape untuk batal.")
            .Add(c => c.PlacedText, "Ukuran {px} piksel.")
            .Add(c => c.CancelledText, "Ubah ukuran dibatalkan.")).Find(".fdy-app");
        Assert.Equal("Klik tempat tepinya, atau tekan Escape untuk batal.", set.GetAttribute("data-fdy-text-resize-lifted"));
        Assert.Equal("Ukuran {px} piksel.", set.GetAttribute("data-fdy-text-resize-placed"));
        Assert.Equal("Ubah ukuran dibatalkan.", set.GetAttribute("data-fdy-text-resize-cancelled"));

        var unset = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true)).Find(".fdy-app");
        Assert.False(unset.HasAttribute("data-fdy-text-resize-lifted"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-placed"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-cancelled"));
    }
```

- [ ] **Step 2: Run them red**

Run: `dotnet test test/blazor/Freeday.Blazor.Tests.csproj --filter "FullyQualifiedName~The_lift_sentences"`
Expected: build FAILS with CS0117 / CS1061: `FdyResizer` and `FdyAppShell` have no `LiftedText`.

- [ ] **Step 3: Add the parameters and the attributes**

In `adapters/blazor/FdyResizer.razor.cs`, after the `Accent` parameter:

```csharp
    /// <summary>The sentence a lift says, for <c>data-fdy-text-resize-lifted</c>. <c>null</c> keeps the kit's
    /// English default.</summary>
    [Parameter] public string? LiftedText { get; set; }
    /// <summary>The sentence a placed edge says, for <c>data-fdy-text-resize-placed</c>; <c>{px}</c> is the new
    /// size. <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? PlacedText { get; set; }
    /// <summary>The sentence a cancelled lift says, for <c>data-fdy-text-resize-cancelled</c>. <c>null</c> keeps
    /// the kit's English default.</summary>
    [Parameter] public string? CancelledText { get; set; }
```

In `adapters/blazor/FdyResizer.razor`:

BEFORE:
```razor
<div @ref="Root" class="@HandleClass" data-fdy-resizer="" aria-controls="@Controls" aria-label="@Label"
     data-fdy-resizer-edge="@EdgeName" data-fdy-resizer-var="@Property"
     data-fdy-resizer-min="@Min" data-fdy-resizer-max="@Max"></div>
```
AFTER:
```razor
<div @ref="Root" class="@HandleClass" data-fdy-resizer="" aria-controls="@Controls" aria-label="@Label"
     data-fdy-resizer-edge="@EdgeName" data-fdy-resizer-var="@Property"
     data-fdy-resizer-min="@Min" data-fdy-resizer-max="@Max"
     data-fdy-text-resize-lifted="@LiftedText" data-fdy-text-resize-placed="@PlacedText"
     data-fdy-text-resize-cancelled="@CancelledText"></div>
```

In `adapters/blazor/FdyAppShell.razor.cs`, after the `ResizeLabel` parameter, the same three parameters with these summaries:

```csharp
    /// <summary>The sentence a lift of the sidebar handle says, for <c>data-fdy-text-resize-lifted</c> on the
    /// root. <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? LiftedText { get; set; }
    /// <summary>The sentence a placed edge says, for <c>data-fdy-text-resize-placed</c> on the root; <c>{px}</c>
    /// is the new width. <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? PlacedText { get; set; }
    /// <summary>The sentence a cancelled lift says, for <c>data-fdy-text-resize-cancelled</c> on the root.
    /// <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? CancelledText { get; set; }
```

In `adapters/blazor/FdyAppShell.razor`:

BEFORE:
```razor
<div @ref="Root" class="@ShellClass" data-fdy-app data-fdy-app-sidebar-min="@SidebarMin" data-fdy-app-sidebar-max="@SidebarMax">
```
AFTER:
```razor
<div @ref="Root" class="@ShellClass" data-fdy-app data-fdy-app-sidebar-min="@SidebarMin" data-fdy-app-sidebar-max="@SidebarMax"
     data-fdy-text-resize-lifted="@LiftedText" data-fdy-text-resize-placed="@PlacedText"
     data-fdy-text-resize-cancelled="@CancelledText">
```

- [ ] **Step 4: Run them green, then the whole Blazor suite**

Run: `dotnet test test/blazor/Freeday.Blazor.Tests.csproj 2>&1 | grep -E "warning|Passed!|Failed!"`
Expected: `Passed! - Failed: 0, Passed: 244`, no warnings.

- [ ] **Step 5: Prove each red by the markup**

Remove `data-fdy-text-resize-placed="@PlacedText"` from `FdyResizer.razor`: the resizer test fails, the shell test passes. Restore. Remove the same attribute from `FdyAppShell.razor`: the shell test fails. Restore. `git status --short adapters` then shows only the intended edits.

- [ ] **Step 6: Document**

In `COMPONENTS.md`:

1. The app shell's **Resizable sidebar** bullet. BEFORE: ``The shell's `data-fdy-text-resize-*` go on the root: as attributes on Vue's `FdyAppShell` and as props on React's.`` AFTER: ``The shell's `data-fdy-text-resize-*` go on the root: as attributes on Vue's `FdyAppShell`, as props on React's, and as `LiftedText`, `PlacedText` and `CancelledText` in Blazor.``
2. The `FdyAppShell` Blazor paragraph (``takes `ShowTopbar`, `MainFlush`, `Resizable`, `SidebarMin`, `SidebarMax` and `ResizeLabel` as parameters``): add ``, `LiftedText`, `PlacedText`, `CancelledText` `` before `as parameters`, keeping `and` before the last name.
3. The `FdyResizer` paragraph. BEFORE: ``The `data-fdy-text-resize-*` attributes reach the handle: as attributes in Vue and as props in React. The Blazor `FdyResizer` and `FdyAppShell` cannot set them yet, so a Blazor app hears the English defaults.`` AFTER: ``The `data-fdy-text-resize-*` attributes reach the handle: as attributes in Vue, as props in React, and as `LiftedText`, `PlacedText` and `CancelledText` in Blazor.``
4. The table `### Parameters — <FdyResizer> (Blazor)`: three rows after `Accent`:

```
| `LiftedText` | `string?` | The sentence a lift says (`data-fdy-text-resize-lifted`). `null` keeps the English default. |
| `PlacedText` | `string?` | The sentence a placed edge says (`data-fdy-text-resize-placed`); `{px}` is the size. `null` keeps the English default. |
| `CancelledText` | `string?` | The sentence a cancelled lift says (`data-fdy-text-resize-cancelled`). `null` keeps the English default. |
```

Run `/humanizer:humanizer` on the changed sentences; check for dashes; run `node --test test/docs.test.mjs`.

- [ ] **Step 7: Commit**

```bash
git add adapters/blazor/FdyResizer.razor adapters/blazor/FdyResizer.razor.cs adapters/blazor/FdyAppShell.razor adapters/blazor/FdyAppShell.razor.cs test/blazor/FdyResizerTests.cs test/blazor/FdyAppShellTests.cs COMPONENTS.md
git commit -m "feat(blazor): FdyResizer and FdyAppShell take the three lift sentences

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Close the NEXT-UP rows and run the full gate

**Files:**
- Modify: `NEXT-UP.md` (§2, three rows)

- [ ] **Step 1: Close the three rows**

In `NEXT-UP.md` §2 there are three rows: the one beginning `| Uji tampilan resizer yang belum ada:`, the one beginning ``| `FdyResizer` dan `FdyAppShell` Blazor tidak bisa mengisi``, and the one beginning `| Handle yang sedang di-lift tampak seperti hover di layar sentuh:`. Follow how the file marks a finished row elsewhere (read §2 and §5 first; for example `**Selesai di 4.6.0.**` at the start of the content cell). Keep each row's original text after the marker, and add one short sentence saying what shipped:

- look tests: `Uji tampilan di browser/resizer.mjs; cincin aksen kini primary-strong (lime terang 2,98:1 dengan --focus-ring).`
- Blazor: `Parameter LiftedText, PlacedText dan CancelledText.`
- touch: `[data-lifted] memakai tampilan fokus: pita, garis dan cincin.`

If the file's convention is to move finished rows out of §2 instead, follow that convention. Run `/humanizer:humanizer` on the new Indonesian prose and check for dashes.

- [ ] **Step 2: Full gate**

Run: `node tokens/build.mjs && git status --short dist && node --test && npm run test:browser && dotnet test test/blazor/Freeday.Blazor.Tests.csproj 2>&1 | grep -E "warning|Passed!|Failed!"`
Expected: `dist` unchanged by the rebuild; `node --test` all pass; `test:browser` 959 pass (951 before this plan, plus 8), 0 skipped; Blazor 244 pass, no warnings.

- [ ] **Step 3: Commit**

```bash
git add NEXT-UP.md
git commit -m "docs(next-up): close the resizer look, touch lift and Blazor lift text rows for 4.6.0

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Not in this plan

- The 4.6.0 release (CHANGELOG, HANDOFF, version refs, tag): done with the timeline wrappers, on the owner's go-ahead.
- `aria-valuetext` and re-clamping a stored size, and `FdyResizer` in Vue and React keeping an old property: their own NEXT-UP rows and triggers.
