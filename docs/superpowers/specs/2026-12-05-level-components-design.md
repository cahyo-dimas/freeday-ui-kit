# Freeday: level components, `.fdy-status`, `.fdy-icon-chip`, `.fdy-meter` (Design Spec)

**Status:** Approved in brainstorming 2026-12-05 · **Note:** `#134` (approval-web) · **Branch:** `feat/level-components`

## 1. Problem

A decision screen gives every finding a level (blocks / needs attention / supports) and shows it in three
places: a round icon chip on each point, a coloured dot before a stat's status line, and the segments of a thin
stacked bar under a stat (aging buckets, exposure against a limit). The kit has a status vocabulary on
`.fdy-badge` (`--success`, `--warning`, `--danger`, `--info`, `--outline` for neutral) and the matching tested
tokens (`--color-*`, `*-soft`, `*-strong`), but no dot-plus-text status, no icon chip, and no status or meter
slot on `.fdy-stat`. `.fdy-badge-ov--dot` is a dot pinned to another element's corner; `.fdy-progress` is one
bar without segments. approval-web shipped `.lvl--*`, `.lvl-chip`, `.stat__status::before` and `.bar__part`
in its own CSS.

## 2. Decisions

- **Per-component modifiers with the badge's names** (option A): `--success`, `--warning`, `--danger`,
  `--info`; **no modifier means neutral**. An app maps its level to one word and uses it as the suffix on any
  of the three: `fdy-status--${level}`, `fdy-icon-chip--${level}`, `fdy-meter__part--${level}`.
- **CSS only.** Markup is the same in vanilla, Vue, React and Blazor, as for the badge; no typed wrappers.
- **Status is never colour alone.** The status dot always sits beside text; the icon chip carries a glyph
  (✕ ! ✓) and either sits beside text or is named; a meter's values appear as visible text near it.
- Sizes come from the spacing scale (multiples of 4px), so they follow `data-density`.

## 3. Components

### 3.1 `.fdy-status`: a dot and text
```html
<span class="fdy-status fdy-status--danger">Blocks release (R1)</span>
```
- `display:inline-flex; align-items:center; gap:var(--space-2); color:inherit`. The text keeps its parent's
  colour, so inside a muted meta line it stays muted; level colours on small text do not all reach AA.
- The dot is `::before`, `var(--space-2)` square, `border-radius:var(--radius-full)`, `flex:none`, painted
  `--color-text-subtle` (neutral), `--color-success`, `--color-warning`, `--color-danger` or `--color-info`.
  A pseudo-element is not read by assistive tech. The dot supplements the text, so WCAG 1.4.11's 3:1 does not
  apply to it (a warning dot on white is below 3:1 and that is acceptable).

### 3.2 `.fdy-icon-chip`: a glyph in a soft circle
```html
<span class="fdy-icon-chip fdy-icon-chip--danger" aria-hidden="true"><svg …></svg></span> Missing PO
<span class="fdy-icon-chip fdy-icon-chip--success" role="img" aria-label="Supports"><svg …></svg></span>
```
- `display:inline-flex; align-items:center; justify-content:center; flex:none; border-radius:var(--radius-full)`.
  Size: `var(--fdy-icon-chip-size, var(--space-6))` (24px); `--sm` `var(--space-5)` (20px); `--lg`
  `var(--space-8)` (32px). The size modifiers set a private `--_fdy-icon-chip-size`; the public token only
  feeds the default size. The svg (or `.fdy-icon`) inside is 60% of the chip.
- Neutral: background `--color-surface-3`, glyph `--color-text-muted`. Levels: background `--color-*-soft`,
  glyph `--color-*-strong` (strong on soft is already gated at 4.5:1 for all four levels).
- A11y: `aria-hidden="true"` when text beside it names the level; otherwise `role="img"` and `aria-label`.

### 3.3 `.fdy-meter`: a thin stacked bar
```html
<div class="fdy-meter" role="img" aria-label="Current 60%, 31 to 60 days 25%, over 60 days 15%">
  <span class="fdy-meter__part fdy-meter__part--success" style="--fdy-meter-part:60%"></span>
  <span class="fdy-meter__part fdy-meter__part--warning" style="--fdy-meter-part:25%"></span>
  <span class="fdy-meter__part fdy-meter__part--danger" style="--fdy-meter-part:15%"></span>
</div>
```
- `display:flex; gap:calc(2 * var(--bw)); height:var(--fdy-meter-h, var(--space-1)); border-radius:var(--radius-full);
  overflow:hidden; background:var(--color-surface-3)`.
- `.fdy-meter__part`: `flex:0 0 var(--fdy-meter-part, 0%); min-width:0`. Neutral `--color-border-strong`;
  levels `--color-success|warning|danger|info`.
- Parts should sum to at most 100%; the remainder shows the track, and anything past 100% is clipped.
- A11y: the meter is an image: `role="img"` and an `aria-label` that states every part. Its parts are told
  apart by colour, so the same values must also appear as visible text near it (a meta line or a legend).
  The kit cannot write either; the docs state both as requirements.

### 3.4 Slots on `.fdy-stat`
- `.fdy-stat__status`: `margin:0; font-size:var(--text-sm)`; usually holds a `.fdy-status`. In
  `.fdy-stats--boxed` it sits on the tile's floor: `.fdy-stats--boxed .fdy-stat__status{margin-top:auto}`.
- `.fdy-stat__meter`: put on the meter itself (`<div class="fdy-meter fdy-stat__meter" …>`); adds
  `margin-top:var(--space-1)`.

## 4. Files
- Create `src/components/status.css`, `src/components/icon-chip.css`, `src/components/meter.css` (one file per
  component; the build reads the folder).
- Modify `src/components/composition.css` (the two stat slots).
- `test/contrast.test.mjs`: add text-muted on surface-3 at the text threshold (the neutral chip's glyph).
- `browser/level.mjs` + `browser/fixtures/vanilla-level.html`, registered in `package.json` `test:browser`.
- `COMPONENTS.md`: a "Level: status, icon chip, meter" section (shared vocabulary, markup, a11y contract) and
  the two slots under Stats. `USAGE.md`: one sentence on mapping an app's level to one suffix.
  `docs/index.html`: a small decision-screen demo with its English entries. `CHANGELOG.md` `[Unreleased]`:
  `#134`, with "Untuk app" naming approval-web's `.lvl-*`, `.lvl-chip`, `.stat__status` and `.bar__part`.

## 5. Tests
- Contrast gate: text-muted on surface-3 ≥ 4.5:1 in both themes, all neutrals.
- Browser (`browser/level.mjs`), light and dark: each level paints the dot, the chip (background and glyph)
  and a meter part in its token colour, compared against reference elements painted with the token; neutral
  likewise; status text inherits its parent's colour; an `aria-hidden` chip has no accessible node, a
  `role="img"` chip is named by its label; a part's width follows `--fdy-meter-part`; parts past 100% are
  clipped inside the meter; `.fdy-stat__status` sits on the floor of a `.fdy-stats--boxed` tile next to a
  taller one; `data-density="compact"` makes the chip smaller; `--fdy-icon-chip-size` sets the default size.
- Existing gates cover the rest: COMPONENTS.md names the three new stylesheets, support floor (no `:has()`).

## 6. Out of scope
Numbers inside meter parts, a generated legend, per-part tooltips, an interactive meter, and new level names
beyond the badge's four plus neutral.
