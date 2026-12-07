# Freeday 4.0.0: quiet defaults

Status: approved by the owner 2026-12-07. Source: consumer note `#145` and the items collected for a major in
`NEXT-UP.md` §4.

## 1. Why a major

Note `#145` reports that the accent shows up on things that are neither pressed nor important. On a screen with
one primary action, every secondary button, plain badge and avatar is also blue, so blue stops meaning "this is
the one to press". The three culprits are kit defaults, not app code: `.fdy-btn--ghost` inks with
`--color-primary-strong` and hovers to `--color-primary-soft`, and a `.fdy-badge` or `.fdy-avatar` with no
modifier paints `--color-primary-soft` under `--color-primary-strong`.

Changing those defaults changes how every consuming app looks, which this kit treats as breaking. `NEXT-UP.md`
§4 already held "neutral badge by default" for a major. The owner chose to ship the change as 4.0.0 together
with everything else §4 collected, instead of an opt-in attribute in 3.x.

## 2. Scope

| # | Change | Kind |
|---|---|---|
| 1 | `.fdy-btn--ghost` inks with `--color-text`; hover is `--color-surface-2` over `--color-border-strong` | visual default |
| 2 | `.fdy-badge` with no modifier is neutral: `--color-surface-3` under `--color-text` | visual default |
| 3 | `.fdy-avatar` with no modifier is neutral: `--color-surface-3` under `--color-text` | visual default |
| 4 | `.fdy-table` hovers only activatable rows by default (`#16`, `#064`); `--hover-all` restores hover on every row | behaviour default, class and prop rename |
| 5 | `FdyDatepicker`'s `mode="month"` (Vue, React) and `Mode` / `FdyDatepickerMode` (Blazor) are removed | API removal |
| 6 | `--chart-1` stays independent of `data-primary`; `USAGE.md` says why | docs only |

Out of scope, decided: `.fdy-btn--text` keeps its accent ink, since a text button reads as a link and `#145`
does not name it. The pressed state of every button keeps the accent. `.fdy-btn--ghost.fdy-btn--danger`,
`.fdy-btn--ghost.fdy-btn--success` and the ghost inside `.fdy-appbar--primary` do not change. `.fdy-badge-ov`
is already a neutral pill and does not change.

## 3. Buttons

```css
.fdy-btn--ghost{background:var(--color-surface);color:var(--color-text);border-color:var(--color-border-strong);box-shadow:var(--shadow-1);}
.fdy-btn--ghost:hover{transform:none;background:var(--color-surface-2);border-color:var(--color-border-strong);box-shadow:var(--shadow-1);}
/* The 3.x accent ghost, kept for the one place an accent outline is meant. */
.fdy-btn--ghost.fdy-btn--primary{color:var(--color-primary-strong);}
.fdy-btn--ghost.fdy-btn--primary:hover{background:var(--color-primary-soft);border-color:var(--color-primary-border);}
```

- `fdy-btn--primary` is new and means something only with `--ghost`. On a solid button it changes nothing, since
  the solid button is already primary. The docs say so in one line.
- `.fdy-btn--ghost[aria-pressed="true"]` keeps its accent rule, which comes later in the file and wins.
- Specificity: the `--danger` and `--success` ghost combinations are two-class selectors placed after the plain
  ghost rules, so they keep winning. `--primary` is a two-class selector too, and it is placed after `--danger`
  and `--success` so the three never combine in a meaningful way. Combining them is not supported.
- The kit's own markup that uses `--ghost` (the calendar's Move button and toolbar, `FdyCfl`, `FdyPopover`,
  `FdyTable`, `FdyTableFilter`) turns neutral with it. That is the intent.

## 4. Badge and avatar

```css
.fdy-badge{… color:var(--color-text);background:var(--color-surface-3);border:var(--bw) solid transparent; …}
.fdy-badge--primary{color:var(--color-primary-strong);background:var(--color-primary-soft);border-color:rgba(var(--color-primary-rgb),.22);}

.fdy-avatar{… background:var(--color-surface-3);color:var(--color-text); …}
.fdy-avatar--primary{background:var(--color-primary-soft);color:var(--color-primary-strong);}
```

- The badge keeps its 1px border, transparent by default, and its shadow, so a neutral badge has the same box as
  a level badge beside it. `--outline` stays the lighter, transparent variant.
- `--primary` on both brings back the 3.x look in one class.
- The level (`--success` … `--info`) and tone (`--tone-1` … `--tone-8`) modifiers are untouched.

## 5. Table hover

`#16` (`#064` in 3.x numbering) made "hover only rows that do something" an opt-in, `.fdy-table--hover-actionable`,
and collected the default flip for 4.0.

- The two `--hover-actionable` rules become the default: they apply to `.fdy-table` itself.
- New `.fdy-table--hover-all` restores hover on every row: the two default rules carry
  `.fdy-table:not(.fdy-table--hover-all)`, so on a `--hover-all` table the base `tr:hover` rule answers every row
  again, frozen cells included, exactly as a 3.x table without `--hover-actionable` did.
- `.fdy-table--hover-actionable` is removed. An app that still writes it gets the default, which is the same
  behaviour, so it needs no change.
- Wrappers: Vue and React `hoverActionable` and Blazor `HoverActionable` are removed. New `hoverAll` (Vue,
  React) and `HoverAll` (Blazor), `false` by default, add `fdy-table--hover-all`.
- A plain data table with no activatable rows loses its hover. That is the point of `#16`: a tint promises a
  click target that is not there. Striping keeps the eye on a line.

## 6. Month picking

`FdyMonthpicker` replaced `FdyDatepicker`'s month mode in 3.x, and the old spelling was marked deprecated with a
"until 4.0" promise.

- Vue and React: the `mode` prop of `FdyDatepicker` is removed, with the month branches it controls.
- Blazor: the `Mode` parameter and the `FdyDatepickerMode` enum are removed. With `Month` gone, the enum would
  hold only `Day`, so it goes too.
- `FdyMonthpicker` is unchanged. The raw path keeps `data-mode="month"`, which `FdyMonthpicker` itself writes.
- Shared helpers that existed only for the retired mode (`rangeField.ts` comments name it) are removed if nothing
  else uses them.
- Tests for the retired wrapper mode (`browser/month-mode.mjs` wrapper cases, their entries, the docs test for the
  deprecation markers) are removed. Raw `data-mode="month"` tests stay.

## 7. `--chart-1`

The chart palette is categorical: eight hues kept apart from each other in both themes. Tying series 1 to
`data-primary` would make it collide with another series under some of the 18 palettes. It stays fixed.
`USAGE.md` states this, and says how an app may override `--chart-1` on its own root when it wants series 1 in
its accent, accepting that it then owns the distinctness check.

## 8. Accessibility

- `--color-text` on `--color-surface`, `--color-surface-2` and `--color-surface-3` is already required at AA text
  contrast in both themes and under every neutral (`test/contrast.test.mjs`, "body text on …"). Every new
  default sits on one of those pairs, so the gate needs no new pair.
- Focus rings are unchanged.
- Status stays readable without colour: the badges that change carry text.

## 9. Tests

- A browser spec reads computed colours and compares them with tokens painted by probes, in light and dark:
  plain ghost rest and hover; ghost `--primary` rest and hover equal the 3.x values; ghost `--danger`,
  `--success`, pressed and `.fdy-appbar--primary` ghost unchanged; badge and avatar default and `--primary`.
- `browser/table-hover.mjs` and `test/blazor/FdyTableHoverTests.cs` move to the new default and `hoverAll`.
- Existing assertions that pinned the old accent defaults are updated, which a major allows; each changed
  assertion is listed in the task report.
- Wrapper prop parity (`test/docs.test.mjs`) covers the renamed table prop and the removed datepicker prop.

## 10. Docs and migration

- `COMPONENTS.md`: buttons, badge, avatar, table, datepicker sections.
- `USAGE.md`: when to use the accent (one primary action, the active nav item, focus, pressed toggles), and §7.
- `docs/index.html`: demos follow the new defaults; a demo that means accent uses `--primary`.
- `docs/agent-onboarding.md`: the recent-additions table.
- `CHANGELOG.md` `[4.0.0]`: a `### Changed: BREAKING` section with one line per change and the exact swap that
  restores 3.x (`fdy-btn--ghost` + `fdy-btn--primary`, `fdy-badge--primary`, `fdy-avatar--primary`,
  `fdy-table--hover-all` / `hoverAll`, `FdyMonthpicker`).
- `NEXT-UP.md` §4 is emptied into the release.
