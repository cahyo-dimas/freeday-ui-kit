# Freeday 4.6.0: resizer look tests and the two 4.4.0 lift gaps

Status: design agreed with the owner 2026-12-15. Source: owner priority 3 after 4.4.0, which is three rows in
`NEXT-UP.md` §2: the missing resizer look tests, the lifted handle that looks like a hover on touch, and Blazor's
missing lift text. The work merges to `main` when it is done and ships in 4.6.0 together with the activity timeline
wrappers (spec `2026-12-15-activity-timeline-design.md` §4.3). It makes no release of its own.

## 1. Why

The look of `.fdy-resizer` is tested only through the `--resizing` class a script sets. A real `:hover` and a real
`:focus-visible` on a pane handle are untested, as is the ring drawn over the band, `--accent` set on the handle
itself or on `<html>`, and the shell handle under `.fdy-app--static`. A selector typo in any of those ships green.

Two gaps came out of 4.4.0. A handle lifted by a tap shows only what a hover shows (a transparent band and a 1px
line), unless the browser shows `:focus-visible` for the lift's `focus()` call. Chrome does, and other engines decide by their own heuristic, so nothing in the CSS itself says the handle is waiting for a second tap. And
`FdyResizer` and `FdyAppShell` in Blazor cannot set the three lift sentences, so a Blazor app hears the English
defaults.

## 2. Look tests (`browser/resizer.mjs`)

They follow the file's existing pattern, computed style in both themes, but reach each state through real input:
`hoverCenter`, `Tab` (`pressKey`) and CDP touch events instead of a class a script sets. Two claims are about what is
painted on screen rather than what a rule says, and those two read pixels through `pixelAt`. There are no
screenshot goldens: the harness has no infrastructure for them, and font rendering drifts between machines.

| Test | Reached by | Asserts |
|---|---|---|
| Hover on each of the four pane handles | `hoverCenter` | line `--color-control-border`, band transparent, in both themes; both transparent again after the pointer leaves |
| Tab onto a pane handle | `Tab` from the element before it | `::before` outline `solid`, colour `--focus-ring`, width `--focus-ring-width`; line painted |
| Ring over the accent band | `Tab`, with `fdy-resizer--accent` | the outline colour is `--color-primary-strong` (§2a), and a pixel on the ring's inner edge is that colour, not the band's |
| `--accent` on the handle itself | class on `#h-right`, then `hoverCenter` | that handle paints `--color-primary-strong` over `--color-primary-soft`; a sibling handle without the class keeps the default |
| `--accent` on `<html>` | class on `document.documentElement` | the shell handle and every pane handle paint the accent pair |
| `.fdy-app--static` | class on the shell root, `hoverCenter` and `Tab` | the shell handle is `position: relative`, its height follows the row rather than `100vh`, and hover and focus paint as in the sticky shell |
| A lifted handle on touch (§3) | `data-lifted` set on an unfocused handle (both handles), plus a real tap with `Input.dispatchTouchEvent` | band, line and ring painted while `data-lifted` is set; all transparent and no ring once a second tap places the edge |

The pixel tests sample at a device scale of 1 with the band set to a colour the ring cannot share in either theme
(`--color-primary-soft` under `--accent`). Every test is proven red by the smallest CSS mutation that should break
it: dropping `:hover` or `:focus-visible` from a selector, moving the outline from `::before` to the element (where
the band covers its inner half), dropping the `--accent` rule or its ring knob, dropping the `.fdy-app--static` rule, and
dropping `[data-lifted]` from the selectors §3 adds.

**Contrast.** The ring under `--accent` is `--color-primary-strong` (§2a), and the gate already holds
`--color-primary-strong` over `--color-primary-soft` composited on `--color-surface-raised` at 3:1, in both themes
and under all 18 palettes: it is the accent line's pair. The comment on that pair in `test/contrast.test.mjs` names
the ring as well, so a later change to either side knows it guards two marks. Without an accent the band is
transparent and the ring sits on the surface, which `--focus-ring` on `--color-surface` already covers.

### 2a. The ring knob

Measuring the ring over the accent band found a real failure: `--focus-ring` (shade 600) over the lime band in the
light theme is 2.98:1, under the 3:1 a focus indicator owes (WCAG 1.4.11). It is the same 2.98 that made the accent
line `--color-primary-strong` in 4.2.0. The fix gives the ring its own knob, as the line and the band have:

```css
.fdy-resizer:focus-visible::before,.fdy-resizer[data-lifted]::before{outline:var(--focus-ring-width) solid var(--fdy-resizer-ring,var(--focus-ring));…}
.fdy-resizer--accent{--fdy-resizer-color:var(--color-primary-strong);--fdy-resizer-band:var(--color-primary-soft);--fdy-resizer-ring:var(--color-primary-strong);}
```

`.fdy-app__resizer` reads the same knob. With no knob set the ring is `--focus-ring` as before, so only accent
handles change. An app that sets its own `--fdy-resizer-band` also owns the ring's contrast against it, the same
rule that already holds for its line. `COMPONENTS.md` lists the fourth knob next to the other three.

## 3. The lifted look (CSS)

`[data-lifted]` joins the `:focus-visible` selectors in `src/components/resizer.css` and
`src/components/app-shell.css`, so a lifted handle paints the band, the line and the focus ring whatever input lifted
it. A lift is a mode that waits for a second press, so it has to be visible whatever an engine decides about `:focus-visible` after a tap. A mouse lift gains the ring as well, the same signal for the same mode. It adds no token and no
knob beyond §2a.

```css
.fdy-resizer:hover::after,.fdy-resizer:focus-visible::after,.fdy-resizer[data-lifted]::after,.fdy-resizer--resizing::after{…}
.fdy-resizer:hover::before,.fdy-resizer:focus-visible::before,.fdy-resizer[data-lifted]::before,.fdy-resizer--resizing::before{…}
.fdy-resizer:focus-visible::before,.fdy-resizer[data-lifted]::before{outline:… var(--fdy-resizer-ring,var(--focus-ring)) …}
```

The shell handle gets the same three additions on `.fdy-app__resizer`. `freeday-resizer.js` already sets and clears
`data-lifted` on both handles, so the enhancer does not change. `COMPONENTS.md` says that a lifted handle shows the
focus ring on every input.

## 4. Lift text in Blazor

Three typed parameters, on `FdyResizer` (rendered on the handle) and on `FdyAppShell` (rendered on the `.fdy-app`
root, which is where `freeday-app-shell.js` reads them):

| Parameter | Attribute |
|---|---|
| `string? LiftedText` | `data-fdy-text-resize-lifted` |
| `string? PlacedText` | `data-fdy-text-resize-placed` |
| `string? CancelledText` | `data-fdy-text-resize-cancelled` |

`null` (the default) renders no attribute, so the enhancer keeps its English sentence. `PlacedText` keeps the
`{px}` placeholder the enhancer fills. This follows `FdyDateRange` (`RangeStartLabel` → `data-fdy-text-range-start`):
typed, found by IntelliSense, and a misspelt name fails the build. `CaptureUnmatchedValues`, as `FdyCalendar` uses,
would take any attribute and let a typo through without a word.

Tests: bUnit in `test/blazor/FdyResizerTests.cs` and `FdyAppShellTests.cs`, asserting each attribute renders with the
given text and is absent when the parameter is `null`. Each is proven red by removing the attribute from the markup.
The React and Vue wrappers already pass `data-fdy-text-*` through, so they do not change. The `NEXT-UP.md` §2 row
closes, and `COMPONENTS.md` names the three parameters where it lists the Blazor resizer and shell.

## 5. Out of scope

- `aria-valuetext` and re-clamping a stored size after `min`/`max` change (`NEXT-UP.md` §2, its own trigger).
- `FdyResizer` in Vue and React leaving the old property behind when `property` changes (`NEXT-UP.md` §2).
- A distinct lifted look that differs from the focused look. If an app reports the two need telling apart, a knob
  can follow.

## 6. Done when

- `node --test`, `npm run test:browser` and the Blazor tests pass with no skips and no warnings.
- Every new test was seen red under its mutation before the change it guards, or before being restored.
- The three `NEXT-UP.md` §2 rows are closed with a pointer to 4.6.0, and the 4.6.0 CHANGELOG entry (written at
  release time) lists the lifted look and the Blazor parameters.
