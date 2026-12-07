# Level components (`.fdy-status`, `.fdy-icon-chip`, `.fdy-meter`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give apps one level vocabulary (neutral, success, warning, danger, info) for a status dot with text, an icon chip, and a stacked meter, plus status and meter slots on `.fdy-stat` (note `#134`).

**Architecture:** Three CSS-only components, one file each in `src/components/`, using the badge's modifier names and the already gated `--color-*`, `*-soft`, `*-strong` tokens. No modifier means neutral. Two slots in `composition.css`. No JS, no typed wrappers.

**Tech Stack:** CSS, `node tokens/build.mjs`, `node --test`, CDP harness `browser/harness.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-05-level-components-design.md`

## Global Constraints

- Branch `feat/level-components`. Commit per task; never push, tag or publish.
- Tier 2/3 tokens only; no raw hex; sizes and spacing from `--space-*` (multiples of 4px); `--bw` for hairlines; no `:has()`.
- Modifier names exactly: `--success`, `--warning`, `--danger`, `--info`; no modifier = neutral.
- Neutral colours: status dot `--color-text-subtle`; chip background `--color-surface-3`, glyph `--color-text-muted`; meter part `--color-border-strong`.
- `dist/` is committed: `npm run build` before committing, commit the regenerated `dist/freeday.css` and `dist/freeday.bundle.css`.
- New prose without em or en dashes or "not X but Y" staging; CHANGELOG in Indonesian, English elsewhere.
- Never edit `test/token-snapshot.test.mjs` or `improvement-notes/`.
- Browser tests: `CHROME_BIN="$(find ~/.cache/puppeteer -name chrome-headless-shell -type f | head -1)"`; skipped > 0 is not a pass. The repo path contains `&` and spaces: quote it.

---

### Task 1: The three components, the stat slots, their browser test, and COMPONENTS.md

**Files:**
- Create: `src/components/status.css`, `src/components/icon-chip.css`, `src/components/meter.css`
- Modify: `src/components/composition.css` (append the two stat slots after the `.fdy-stats--boxed` rules)
- Create: `browser/fixtures/vanilla-level.html`, `browser/level.mjs`
- Modify: `package.json` (`scripts["test:browser"]`: add `browser/level.mjs` after `browser/stat-meta.mjs`)
- Modify: `COMPONENTS.md` (new section after the Badge section; two bullets in the Stats bullets)
- Regenerated: `dist/freeday.css`, `dist/freeday.bundle.css`

**Interfaces:**
- Produces: `.fdy-status` (+ `--success|--warning|--danger|--info`), `.fdy-icon-chip` (+ the four levels, `--sm`, `--lg`; token `--fdy-icon-chip-size`), `.fdy-meter`, `.fdy-meter__part` (+ the four levels; inline `--fdy-meter-part`; token `--fdy-meter-h`), `.fdy-stat__status`, `.fdy-stat__meter`.

- [ ] **Step 1: Fixture** `browser/fixtures/vanilla-level.html`

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freeday: level components</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body{padding:24px;width:900px}.ref{display:inline-block;width:8px;height:8px}</style>
</head>
<body>
  <!-- References painted straight from the tokens. -->
  <span class="ref" id="r-subtle" style="background:var(--color-text-subtle)"></span>
  <span class="ref" id="r-success" style="background:var(--color-success)"></span>
  <span class="ref" id="r-warning" style="background:var(--color-warning)"></span>
  <span class="ref" id="r-danger" style="background:var(--color-danger)"></span>
  <span class="ref" id="r-info" style="background:var(--color-info)"></span>
  <span class="ref" id="r-border-strong" style="background:var(--color-border-strong)"></span>
  <span class="ref" id="r-surface-3" style="background:var(--color-surface-3);color:var(--color-text-muted)"></span>
  <span class="ref" id="r-soft-success" style="background:var(--color-success-soft);color:var(--color-success-strong)"></span>
  <span class="ref" id="r-soft-warning" style="background:var(--color-warning-soft);color:var(--color-warning-strong)"></span>
  <span class="ref" id="r-soft-danger" style="background:var(--color-danger-soft);color:var(--color-danger-strong)"></span>
  <span class="ref" id="r-soft-info" style="background:var(--color-info-soft);color:var(--color-info-strong)"></span>
  <span class="ref" id="r-muted" style="color:var(--color-text-muted)"></span>

  <p id="statuses">
    <span class="fdy-status" id="s-neutral">Neutral</span>
    <span class="fdy-status fdy-status--success" id="s-success">Supports</span>
    <span class="fdy-status fdy-status--warning" id="s-warning">Needs attention</span>
    <span class="fdy-status fdy-status--danger" id="s-danger">Blocks</span>
    <span class="fdy-status fdy-status--info" id="s-info">Info</span>
  </p>
  <p style="color:var(--color-text-muted)"><span class="fdy-status fdy-status--danger" id="s-inherit">Inherits</span></p>

  <p>
    <span class="fdy-icon-chip" id="c-neutral" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 8h10" stroke="currentColor"/></svg></span>
    <span class="fdy-icon-chip fdy-icon-chip--success" id="c-success" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 8l3 3 7-7" stroke="currentColor" fill="none"/></svg></span>
    <span class="fdy-icon-chip fdy-icon-chip--warning" id="c-warning" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 3v6M8 12v1" stroke="currentColor"/></svg></span>
    <span class="fdy-icon-chip fdy-icon-chip--danger" id="c-danger" role="img" aria-label="Blocks"><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor"/></svg></span>
    <span class="fdy-icon-chip fdy-icon-chip--info" id="c-info" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 7v5M8 4v1" stroke="currentColor"/></svg></span>
    <span class="fdy-icon-chip fdy-icon-chip--sm" id="c-sm" aria-hidden="true"></span>
    <span class="fdy-icon-chip fdy-icon-chip--lg" id="c-lg" aria-hidden="true"></span>
    <span class="fdy-icon-chip" id="c-token" style="--fdy-icon-chip-size:22px" aria-hidden="true"></span>
    <span data-density="compact"><span class="fdy-icon-chip" id="c-compact" aria-hidden="true"></span></span>
  </p>

  <div class="fdy-meter" id="m" role="img" aria-label="Current 50%, overdue 25%" style="width:200px">
    <span class="fdy-meter__part" id="p-neutral" style="--fdy-meter-part:50%"></span>
    <span class="fdy-meter__part fdy-meter__part--danger" id="p-danger" style="--fdy-meter-part:25%"></span>
  </div>
  <div class="fdy-meter" id="m2" role="img" aria-label="levels" style="width:200px">
    <span class="fdy-meter__part fdy-meter__part--success" id="p-success" style="--fdy-meter-part:10%"></span>
    <span class="fdy-meter__part fdy-meter__part--warning" id="p-warning" style="--fdy-meter-part:10%"></span>
    <span class="fdy-meter__part fdy-meter__part--info" id="p-info" style="--fdy-meter-part:10%"></span>
  </div>
  <div class="fdy-meter" id="m3" role="img" aria-label="over" style="width:200px">
    <span class="fdy-meter__part" id="p-a" style="--fdy-meter-part:80%"></span>
    <span class="fdy-meter__part fdy-meter__part--danger" id="p-b" style="--fdy-meter-part:40%"></span>
  </div>

  <div class="fdy-stats fdy-stats--boxed" id="boxed" style="margin-top:24px">
    <div class="fdy-stat">
      <span class="fdy-stat__label">Exposure</span>
      <span class="fdy-stat__value">189.6 M</span>
      <span class="fdy-stat__meta">against 30 M</span>
      <span class="fdy-stat__meta">over by 159.6 M</span>
      <span class="fdy-stat__meta">three lines</span>
      <div class="fdy-meter fdy-stat__meter" id="sm" role="img" aria-label="Within limit 16%, over 84%">
        <span class="fdy-meter__part" style="--fdy-meter-part:16%"></span>
        <span class="fdy-meter__part fdy-meter__part--danger" style="--fdy-meter-part:84%"></span>
      </div>
      <p class="fdy-stat__status" id="st-tall"><span class="fdy-status fdy-status--danger">Blocks release (R1)</span></p>
    </div>
    <div class="fdy-stat">
      <span class="fdy-stat__label">Aging</span>
      <span class="fdy-stat__value">12</span>
      <p class="fdy-stat__status" id="st-short"><span class="fdy-status fdy-status--warning">Needs attention</span></p>
    </div>
  </div>
</body>
</html>
```

- [ ] **Step 2: Failing test** `browser/level.mjs`

```js
/* Browser regression spec, level components (#134): `.fdy-status`, `.fdy-icon-chip`, `.fdy-meter` and the
 * stat's status and meter slots. Run via `npm run test:browser`. Every colour is compared against a
 * reference painted straight from its token, in the light and the dark theme. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = 'file://' + join(HERE, 'fixtures', 'vanilla-level.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const css = (p, id, prop, pseudo) => p.evalJS(`getComputedStyle(document.getElementById('${id}')${pseudo ? `, '${pseudo}'` : ''})['${prop}']`);
const box = async (p, id) => JSON.parse(await p.evalJS(`JSON.stringify(document.getElementById('${id}').getBoundingClientRect())`));
const LEVELS = ['success', 'warning', 'danger', 'info'];
const THEMES = ['light', 'dark'];
const theme = (p, t) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${t}'), true`);

test('status dot: neutral and every level take their token colour, in both themes', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const t of THEMES) {
      await theme(p, t);
      assert.equal(await css(p, 's-neutral', 'backgroundColor', '::before'), await css(p, 'r-subtle', 'backgroundColor'), `${t}: neutral dot`);
      for (const l of LEVELS) {
        assert.equal(await css(p, `s-${l}`, 'backgroundColor', '::before'), await css(p, `r-${l}`, 'backgroundColor'), `${t}: ${l} dot`);
      }
    }
  });
});

test('status text keeps its parent colour', { skip }, async () => {
  await withPage(fixture, async (p) => {
    assert.equal(await css(p, 's-inherit', 'color'), await css(p, 'r-muted', 'color'));
  });
});

test('icon chip: soft background and strong glyph per level, surface-3 and muted for neutral, in both themes', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const t of THEMES) {
      await theme(p, t);
      assert.equal(await css(p, 'c-neutral', 'backgroundColor'), await css(p, 'r-surface-3', 'backgroundColor'), `${t}: neutral chip background`);
      assert.equal(await css(p, 'c-neutral', 'color'), await css(p, 'r-surface-3', 'color'), `${t}: neutral chip glyph`);
      for (const l of LEVELS) {
        assert.equal(await css(p, `c-${l}`, 'backgroundColor'), await css(p, `r-soft-${l}`, 'backgroundColor'), `${t}: ${l} chip background`);
        assert.equal(await css(p, `c-${l}`, 'color'), await css(p, `r-soft-${l}`, 'color'), `${t}: ${l} chip glyph`);
      }
    }
  });
});

test('icon chip sizes: 24px default, --sm 20px, --lg 32px, the token sets the default, compact is smaller', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const w = async (id) => (await box(p, id)).width;
    assert.equal(await w('c-neutral'), 24);
    assert.equal(await w('c-sm'), 20);
    assert.equal(await w('c-lg'), 32);
    assert.equal(await w('c-token'), 22);
    assert.ok(await w('c-compact') < 24, 'the compact spacing scale makes the chip smaller');
    assert.equal(await w('c-neutral'), (await box(p, 'c-neutral')).height, 'a circle');
  });
});

test('meter parts: neutral and every level take their token colour, widths follow --fdy-meter-part', { skip }, async () => {
  await withPage(fixture, async (p) => {
    for (const t of THEMES) {
      await theme(p, t);
      assert.equal(await css(p, 'p-neutral', 'backgroundColor'), await css(p, 'r-border-strong', 'backgroundColor'), `${t}: neutral part`);
      for (const l of LEVELS) {
        assert.equal(await css(p, `p-${l}`, 'backgroundColor'), await css(p, `r-${l}`, 'backgroundColor'), `${t}: ${l} part`);
      }
    }
    const m = await box(p, 'm');
    assert.ok(Math.abs((await box(p, 'p-neutral')).width - m.width * 0.5) <= 0.5, '50% of the meter');
    assert.ok(Math.abs((await box(p, 'p-danger')).width - m.width * 0.25) <= 0.5, '25% of the meter');
  });
});

test('meter parts past 100% are clipped inside the meter', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const m = await box(p, 'm3');
    const b = await box(p, 'p-b');
    assert.ok(b.right > m.right, 'the second part overflows the meter box');
    const hit = await p.evalJS(`(() => { const e = document.elementFromPoint(${Math.round(m.right + 4)}, ${Math.round(m.top + m.height / 2)}); return e ? e.id : null; })()`);
    assert.notEqual(hit, 'p-b', 'nothing of the part is drawn outside the meter');
  });
});

test('stat slots: the status line sits on the boxed tile floor, the meter is spaced from the meta above it', { skip }, async () => {
  await withPage(fixture, async (p) => {
    const tall = await box(p, 'st-tall');
    const short = await box(p, 'st-short');
    assert.ok(Math.abs(tall.bottom - short.bottom) <= 0.5, `status lines end at ${tall.bottom} and ${short.bottom}`);
    assert.notEqual(await css(p, 'sm', 'marginTop'), '0px', '.fdy-stat__meter adds space above the meter');
  });
});
```

- [ ] **Step 3: Register and see it fail**

In `package.json` `scripts["test:browser"]`, replace `browser/stat-meta.mjs` with `browser/stat-meta.mjs browser/level.mjs`. Run `CHROME_BIN=… node --test browser/level.mjs`. Expected: FAIL (no rules yet: dots transparent, chips 0px wide, parts 0px). `# skipped 0`.

- [ ] **Step 4: `src/components/status.css`**

```css
/* Freeday. Status: a dot and text (#134)
 * A level shown in a sentence, a table row or a stat: "Blocks release (R1)". The text says it and the dot
 * repeats it in colour, so the state is never colour alone. The text keeps its parent's colour: level
 * colours on small text do not all reach AA, and a muted meta line should stay muted. The dot supplements
 * the text, so the 3:1 rule for graphics does not apply to it. Levels use the badge's modifier names;
 * no modifier is neutral. */
.fdy-status{display:inline-flex;align-items:center;gap:var(--space-2);color:inherit;}
.fdy-status::before{content:"";flex:none;width:var(--space-2);height:var(--space-2);border-radius:var(--radius-full);background:var(--color-text-subtle);}
.fdy-status--success::before{background:var(--color-success);}
.fdy-status--warning::before{background:var(--color-warning);}
.fdy-status--danger::before{background:var(--color-danger);}
.fdy-status--info::before{background:var(--color-info);}
```

- [ ] **Step 5: `src/components/icon-chip.css`**

```css
/* Freeday. Icon chip: a glyph in a soft circle (#134)
 * One per point on a decision screen: ✕ blocks, ! needs attention, ✓ supports. The glyph tells the levels
 * apart by shape; the strong-on-soft pairs are gated at 4.5:1. Mark it aria-hidden when text beside it
 * names the level, otherwise give it role="img" and an aria-label. Levels use the badge's modifier names;
 * no modifier is neutral. --fdy-icon-chip-size sets the default size; --sm and --lg are fixed steps of the
 * spacing scale, so all three follow data-density. */
.fdy-icon-chip{--_fdy-icon-chip-size:var(--fdy-icon-chip-size,var(--space-6));display:inline-flex;align-items:center;justify-content:center;flex:none;box-sizing:border-box;width:var(--_fdy-icon-chip-size);height:var(--_fdy-icon-chip-size);border-radius:var(--radius-full);background:var(--color-surface-3);color:var(--color-text-muted);vertical-align:middle;}
.fdy-icon-chip--sm{--_fdy-icon-chip-size:var(--space-5);}
.fdy-icon-chip--lg{--_fdy-icon-chip-size:var(--space-8);}
.fdy-icon-chip > svg,.fdy-icon-chip > .fdy-icon{display:block;width:60%;height:60%;}
.fdy-icon-chip--success{background:var(--color-success-soft);color:var(--color-success-strong);}
.fdy-icon-chip--warning{background:var(--color-warning-soft);color:var(--color-warning-strong);}
.fdy-icon-chip--danger{background:var(--color-danger-soft);color:var(--color-danger-strong);}
.fdy-icon-chip--info{background:var(--color-info-soft);color:var(--color-info-strong);}
```

- [ ] **Step 6: `src/components/meter.css`**

```css
/* Freeday. Meter: a thin stacked bar (#134)
 * Aging buckets, exposure against a limit. Each part's width is its share, set inline with
 * --fdy-meter-part; parts should sum to at most 100%: the rest shows the track and anything past 100% is
 * clipped. The meter is an image: give it role="img" and an aria-label that states every part, and show
 * the same values as text nearby, since the parts are told apart by colour. Levels use the badge's
 * modifier names; no modifier is neutral. --fdy-meter-h sets the height. */
.fdy-meter{display:flex;gap:calc(2 * var(--bw));height:var(--fdy-meter-h,var(--space-1));border-radius:var(--radius-full);overflow:hidden;background:var(--color-surface-3);}
.fdy-meter__part{flex:0 0 var(--fdy-meter-part,0%);min-width:0;background:var(--color-border-strong);}
.fdy-meter__part--success{background:var(--color-success);}
.fdy-meter__part--warning{background:var(--color-warning);}
.fdy-meter__part--danger{background:var(--color-danger);}
.fdy-meter__part--info{background:var(--color-info);}
```

- [ ] **Step 7: Stat slots** in `src/components/composition.css`, directly after `.fdy-stats--boxed .fdy-stat:last-child{border-right:0;}`:

```css
/* A stat's status line (#134), usually a .fdy-status. In a boxed strip it sits on the tile's floor, so the
   status lines of a row line up whatever the content above them. */
.fdy-stat__status{margin:0;font-size:var(--text-sm);}
.fdy-stats--boxed .fdy-stat__status{margin-top:auto;}
/* Put on the .fdy-meter itself: <div class="fdy-meter fdy-stat__meter" role="img" aria-label="…">. */
.fdy-stat__meter{margin-top:var(--space-1);}
```

If the boxed tiles do not stretch to the row height (so `margin-top:auto` has nothing to push against), report it rather than adding layout rules beyond this block.

- [ ] **Step 8: COMPONENTS.md.** After the Badge section (`## Badge — \`.fdy-badge\``…), add:

````markdown
## Level: status, icon chip, meter — `.fdy-status` · `.fdy-icon-chip` · `.fdy-meter`
Three ways to show a level (blocks, needs attention, supports) with one vocabulary: the badge's modifier
names `--success`, `--warning`, `--danger`, `--info`, and no modifier for neutral. Map your level to one of
those words once and use it as the suffix everywhere: `fdy-status--${level}`, `fdy-icon-chip--${level}`,
`fdy-meter__part--${level}`. CSS only; Vue, React and Blazor use the same markup.

- **`.fdy-status`** is a dot and text: `<span class="fdy-status fdy-status--danger">Blocks release (R1)</span>`.
  The text keeps its parent's colour and always says the state; the dot repeats it in colour.
- **`.fdy-icon-chip`** is a glyph in a soft circle, 24px, `--sm` 20px, `--lg` 32px, all from the spacing
  scale so they follow `data-density`; `--fdy-icon-chip-size` sets the default size. Use a glyph that differs
  by shape per level (✕ ! ✓). Mark it `aria-hidden="true"` when text beside it names the level; otherwise
  give it `role="img"` and an `aria-label`.
- **`.fdy-meter`** is a thin stacked bar of `.fdy-meter__part`, each sized inline with `--fdy-meter-part`
  (a percentage); parts should sum to at most 100%, the rest shows the track and anything past 100% is
  clipped. `--fdy-meter-h` sets the height (default `--space-1`). Give the meter `role="img"` and an
  `aria-label` that states every part, and show the same values as text near it: the parts differ only by
  colour.

```html
<span class="fdy-icon-chip fdy-icon-chip--danger" aria-hidden="true"><svg …></svg></span> Missing PO

<div class="fdy-stats fdy-stats--boxed">
  <div class="fdy-stat">
    <span class="fdy-stat__label">Exposure</span>
    <span class="fdy-stat__value">189.6 M</span>
    <span class="fdy-stat__meta">16% within the 30 M limit, 84% over</span>
    <div class="fdy-meter fdy-stat__meter" role="img" aria-label="Within limit 16%, over limit 84%">
      <span class="fdy-meter__part" style="--fdy-meter-part:16%"></span>
      <span class="fdy-meter__part fdy-meter__part--danger" style="--fdy-meter-part:84%"></span>
    </div>
    <p class="fdy-stat__status"><span class="fdy-status fdy-status--danger">Blocks release (R1)</span></p>
  </div>
</div>
```

````

And in the Stats bullets (after the `__meta` bullet that starts "`__meta` is a line of text"), add:

```markdown
  `__status` is a status line (usually a `.fdy-status`); in `.fdy-stats--boxed` it sits on the tile's
  floor so a row's status lines line up. `__meter` goes on a `.fdy-meter` (see Level) and spaces it from
  the lines above.
```

- [ ] **Step 9: Build and run**

`npm run build && CHROME_BIN=… node --test browser/level.mjs` → `# pass 7`, `# skipped 0`. Then `npm test` (the COMPONENTS coverage test names `fdy-status`, `fdy-icon-chip`, `fdy-meter`) and the full `npm run test:browser`: `# fail 0`, `# skipped 0`.

- [ ] **Step 10: Commit** `feat(level): status dot, icon chip and meter (#134)` with the source files, the test, the fixture, `package.json`, `COMPONENTS.md` and the regenerated `dist/` files; end the message with a `Co-Authored-By:` trailer naming the model you are.

---

### Task 2: USAGE, live demo, CHANGELOG

**Files:**
- Modify: `USAGE.md`, `docs/index.html`, `CHANGELOG.md`
- Modify, not committed: `improvement-notes/freeday-kit-improvements-134-*.md` status line

- [ ] **Step 1: USAGE.md.** In the section that tells apps how to pick status colours (search for `.fdy-badge--success` or "status"; if no such paragraph, the section on components choice), add one paragraph:

```markdown
**A level shown in several places** (a dot in a stat, a chip on each point, a meter segment): map the
app's level to one word of the badge vocabulary, `success`, `warning`, `danger` or `info` (none for
neutral), and use it as the modifier suffix on `.fdy-status`, `.fdy-icon-chip` and `.fdy-meter__part`
alike. One mapping, three components, no app colours.
```

- [ ] **Step 2: docs/index.html.** Add a section `id="sec-level"` directly after the `sec-badge` section, following its structure (an `<h2>`, one `.doc-desc`, one `.doc-demo`). Indonesian copy:
  - `<h2>Level</h2>`; desc: "Satu kosakata level untuk tiga tempat: titik status bersama teks, chip ikon di tiap poin, dan meter bertumpuk di bawah stat. Nama modifier-nya sama dengan badge; tanpa modifier berarti netral."
  - The demo: a `<ul class="fdy-list-reset">` with three points, each `<li>` holding an `.fdy-icon-chip` (danger ✕, warning !, success ✓ as inline svg, `aria-hidden="true"`) followed by text ("PO belum ada", "Harga di atas kontrak", "Vendor terverifikasi"); then the `.fdy-stats--boxed` example from COMPONENTS.md with Indonesian text ("Eksposur", "16% dalam limit 30 M, 84% di atasnya", aria-label "Dalam limit 16%, di atas limit 84%", status "Memblokir rilis (R1)") plus a second tile ("Umur", value "12", status `--warning` "Perlu perhatian").
  - Add `SEC['sec-level'] = { h2: 'Level', desc: 'One level vocabulary in three places: a status dot with text, an icon chip on each point, and a stacked meter under a stat. Modifier names match the badge; no modifier means neutral.' }` next to the `sec-badge` entry, a `NAV['#sec-level']` entry and a nav link beside the badge's if neighbouring sections have them, and `TXT` pairs for the demo strings (follow how other demo strings are translated).
  - Check: extract each inline `<script>` to a temp file outside the repo and run `node --check`; open the page through the harness and confirm the section renders (chips 24px, the meter visible).

- [ ] **Step 3: CHANGELOG.md.** Add at the top (above `## [3.34.0]`):

```markdown
## [Unreleased]

### Added
- **Kosakata level: `.fdy-status`, `.fdy-icon-chip`, `.fdy-meter`** (`#134`): satu level ditampilkan di tiga
  tempat dengan nama modifier yang sama seperti badge (`--success`, `--warning`, `--danger`, `--info`, tanpa
  modifier berarti netral). `.fdy-status` adalah titik dan teks; teksnya mengikuti warna induk. `.fdy-icon-chip`
  adalah glyph di lingkaran soft (24px, `--sm`, `--lg`, token `--fdy-icon-chip-size`). `.fdy-meter` adalah bar
  bertumpuk dengan `.fdy-meter__part` selebar `--fdy-meter-part`. `.fdy-stat` mendapat slot `__status`, yang
  duduk di dasar kotak di `.fdy-stats--boxed`, dan `__meter`.

### Untuk app
- Sebuah app konsumen bisa membuang `.lvl--*`, `.lvl-chip`, `.stat__status::before` dan `.bar__part` dari `app.css`:
  petakan level ke `success`, `warning`, `danger` atau tanpa modifier, lalu pakai sebagai akhiran di ketiga
  komponen. Chip bawaan 24px; pakai `--fdy-icon-chip-size: 22px` bila desainnya memang 22px.
```

Run the note map: `awk '/^## \[/{v=$2} match($0,/#[01][0-9][0-9]([^0-9a-fA-F]|$)/){print substr($0,RSTART,4)" -> "v}' CHANGELOG.md | sort -u | grep "#134"` → `#134 -> [Unreleased]`.

- [ ] **Step 4: Note status (not committed).** In `improvement-notes/freeday-kit-improvements-134-*.md` replace `status: open` with `status: fixed, branch feat/level-components, belum dirilis`.

- [ ] **Step 5: Run** `npm test` and the full browser suite: `# fail 0`, `# skipped 0`.

- [ ] **Step 6: Commit** `docs(level): USAGE, live demo and CHANGELOG for #134` (stage only the committed files) with your trailer.
