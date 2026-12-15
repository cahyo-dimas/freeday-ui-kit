/* WCAG contrast regression test. Builds the token CSS in-memory from tokens.json,
 * resolves each theme's var() graph, alpha-composites semi-transparent -soft fills
 * over their surface, and asserts every critical pairing meets its WCAG threshold:
 *   text 4.5:1 (AA normal) · non-text UI / icon 3.0:1 (WCAG 1.4.11).
 * This guards the a11y contract so a future token tweak can't silently regress it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTokensCss } from '../tokens/build.mjs';
import { block } from './token-scopes.mjs';

const css = buildTokensCss(JSON.parse(readFileSync(new URL('../tokens/tokens.json', import.meta.url))));

// --- parse the light (:root) and dark ([data-theme=dark]) scopes ----------
const scope = (re) => { const m = css.match(re); return m ? m[1] : ''; };
const vars = (t) => { const o = {}; for (const m of t.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) o[m[1]] = m[2].trim(); return o; };
const base = vars(scope(/:root\s*\{([\s\S]*?)\n\}/));
/* The explicit theme selectors were un-rooted in v1.21.0 so a `data-theme` on any ancestor re-themes
 * that subtree, and this regex still said `:root[data-theme="dark"]`, so it matched NOTHING and
 * `dark` silently fell back to the light values. Every DARK assertion below was re-testing LIGHT
 * from v1.21.0 until this was found (v1.30.0). The shape is asserted immediately after, because a
 * scope that resolves to nothing is exactly as green as one that passes. */
const darkVars = vars(scope(/\n\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/));
const dark = { ...base, ...darkVars };
const THEMES = { LIGHT: base, DARK: dark };

test('the dark scope actually resolves', () => {
  /* Guard for the guard. If the emitted selector changes shape again, this fails loudly instead of
   * quietly re-running the light theme under a dark label. */
  assert.ok(Object.keys(darkVars).length > 20, `dark scope parsed ${Object.keys(darkVars).length} vars, the selector shape changed`);
  assert.notEqual(dark['--color-surface'], base['--color-surface'], 'dark must not resolve to the light surface');
});

// --- color math -----------------------------------------------------------
function parse(v, theme, depth = 0) {
  if (depth > 20) throw new Error('var cycle: ' + v);
  v = v.trim();
  let m = v.match(/^var\((--[\w-]+)\)$/); if (m) return parse(theme[m[1]], theme, depth + 1);
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  m = v.match(/^color-mix\(in srgb,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/);
  if (m) {
    const A = parse(m[1], theme, depth + 1), B = parse(m[3], theme, depth + 1), p = +m[2] / 100;
    /* PREMULTIPLIED, and the alpha is carried out rather than forced to 1. Mixing with
       `transparent` is how every -soft fill is now derived, and flattening its alpha here would
       composite the fill as if it were opaque — the exact error the -soft pairings exist to catch,
       hidden inside the tool that checks them. */
    const a = A.a * p + B.a * (1 - p);
    const chan = (ca, cb) => (a === 0 ? 0 : (ca * A.a * p + cb * B.a * (1 - p)) / a);
    return { r: chan(A.r, B.r), g: chan(A.g, B.g), b: chan(A.b, B.b), a };
  }
  m = v.match(/^#([0-9a-f]{6})$/i); if (m) { const n = parseInt(m[1], 16); return { r: n >> 16 & 255, g: n >> 8 & 255, b: n & 255, a: 1 }; }
  m = v.match(/^#([0-9a-f]{3})$/i); if (m) { const h = m[1]; return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16), a: 1 }; }
  /* A var() that is only PART of a value. The kit puts an alpha on a role with
     `rgba(var(--primary-600-rgb), .2)` now, because color-mix() does not survive Safari <= 16.1 and
     a declaration carrying var() never falls back to a preceding line (tokens/build.mjs explains
     the mechanism). So the channels arrive as a nested reference, and the rgba branch below would
     read them as NaN — which is a silently PASSING contrast test, since NaN comparisons are false
     in whichever direction the assertion happens to point. Substituted here instead. */
  if (v.includes('var(')) {
    return parse(v.replace(/var\((--[\w-]+)\)/g, (_, name) => {
      const inner = theme[name];
      if (inner === undefined) throw new Error('undefined token: ' + name);
      return inner;
    }), theme, depth + 1);
  }
  m = v.match(/^rgba?\(([^)]+)\)$/); if (m) { const p = m[1].split(',').map(s => s.trim()); return { r: +p[0], g: +p[1], b: +p[2], a: p[3] == null ? 1 : +p[3] }; }
  throw new Error('unparseable color: ' + v);
}
const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
const ratio = (f, b) => { const A = Math.max(lum(f), lum(b)), B = Math.min(lum(f), lum(b)); return (A + 0.05) / (B + 0.05); };
function bgOf(bg, theme) {
  if (typeof bg === 'string') return parse(theme[bg], theme);
  if (bg.veil !== undefined) { // a solid fill under its gradient veil, at the veil's strongest point
    const v = parse(`rgba(${theme[bg.veil]}, ${bg.alpha})`, theme);
    return over(v, parse(theme[bg.on], theme));
  }
  return over(parse(theme[bg.soft], theme), parse(theme[bg.on], theme)); // -soft fill over its surface
}
const R = (fg, bg, theme) => ratio(parse(theme[fg], theme), bgOf(bg, theme));

// --- required pairings ----------------------------------------------------
const SURF = ['--color-surface', '--color-surface-2', '--color-surface-3'];
const AA_TEXT = 4.5, AA_UI = 3.0;
const req = []; // {fg, bg, min, label}
const add = (fg, bg, min, label) => req.push({ fg, bg, min, label });
for (const s of SURF) {
  add('--color-text', s, AA_TEXT, `body text on ${s}`);
  add('--color-text-muted', s, AA_TEXT, `muted text (labels/help/day-headers/timestamps) on ${s}`);
  add('--color-text-subtle', s, AA_UI, `subtle (decorative: chevrons, separators, out-of-month days, non-text 3:1) on ${s}`);
}
/* The neutral chart colour (#154) paints a donut slice, bar or line with --color-text-subtle. A chart mark is
 * a graphical object (WCAG 1.4.11), so it owes 3:1 on --color-surface. This pairing runs in both themes and,
 * through the neutral axis below, under slate, grey and stone, so a later change to the subtle tier fails here
 * with the chart named. */
add('--color-text-subtle', '--color-surface', AA_UI, 'neutral chart colour (#154: donut slice, bar, line)');
/* A placeholder is not decorative (#053). It is the only thing telling an operator what an empty
 * field wants, and it is the first thing they read, so it owes AA — but only on the surface it can
 * actually appear on: `.fdy-input`/`.fdy-textarea` paint `--color-surface`, never surface-2 or -3.
 * That is the whole reason dark `--color-text-subtle` is slate-450 and not slate-500 (4.02, which
 * shipped through 3.1.0 and put twelve of the kit's OWN elements under AA in a dark app). Asserting
 * it on all three surfaces instead would force subtle up to slate-400, which is `--color-text-muted`,
 * and collapse two tiers into one. */
add('--color-text-subtle', '--color-surface', AA_TEXT, 'placeholder ink on the surface .fdy-input paints (#053)');
for (const [strong, soft] of [['--color-primary-strong', '--color-primary-soft'], ['--color-success-strong', '--color-success-soft'], ['--color-warning-strong', '--color-warning-soft'], ['--color-danger-strong', '--color-danger-soft'], ['--color-info-strong', '--color-info-soft']])
  for (const s of SURF) add(strong, { soft, on: s }, AA_TEXT, `${strong.replace('--color-', '')} on ${soft.replace('--color-', '')}/${s.replace('--color-surface', 'surf')}`);
/* Inline state text (.fdy-text-success/-warning/-danger, note 001 §5) puts these inks on a PLAIN
 * surface, the pairing above only covers them over their own -soft fill, which is a different
 * background. A role that de-emphasises nothing must still be readable. */
for (const strong of ['--color-success-strong', '--color-warning-strong', '--color-danger-strong'])
  for (const s of SURF)
    add(strong, s, AA_TEXT, `inline state text ${strong.replace('--color-', '')} on ${s.replace('--color-surface', 'surf')}`);
add('--color-on-primary', '--color-primary', AA_TEXT, 'primary button label');
add('--color-on-danger', '--color-danger-btn', AA_TEXT, 'danger button label');
add('--color-on-success', '--color-success-btn', AA_TEXT, 'success button label (#139)');
/* The neutral button (#140) rests on surface-3, which the body-text pairing above already covers;
   its hover and pressed fill is border-strong, a ground no text sat on before. */
add('--color-text', '--color-border-strong', AA_TEXT, 'neutral button label on hover and pressed (#140)');
add('--color-on-accent', '--color-accent', AA_UI, 'accent FAB icon (icon-only, non-text 3:1)');
/* The meter's limit mark (#142) is a non-text mark: --color-text over the track and over the page above and below
 * the meter. Over the level parts --color-text alone is only 1.88-2.42:1 in the dark theme, so the mark carries a
 * one-hairline ring of --color-surface, and it is that ring which has to clear 3:1 against each part. The neutral
 * part is covered by the --color-text on --color-border-strong pair above, at a stricter minimum. */
add('--color-text', '--color-surface-3', AA_UI, 'meter limit mark over the track (#142)');
add('--color-text', '--color-surface', AA_UI, 'meter limit mark above and below the meter (#142)');
for (const l of ['success', 'warning', 'danger', 'info'])
  add('--color-surface', `--color-${l}`, AA_UI, `meter limit mark halo against the ${l} part (#142)`);
/* A control's boundary is a UI component boundary (WCAG 1.4.11, 3:1), and it must hold on the
 * DARKEST surface it can sit on, not just the lightest. surface-3 was the missing one; it is the
 * case that pinned the dark theme to 3.02 before --slate-450. */
/* 3.25, not 3.0: a boundary that clears the floor by 0.02 has no headroom at all, and that is exactly
 * where the dark theme sat (3.02 on surface-3) until --slate-450. The margin is the guard, reverting
 * the token to the old slate-500 passes WCAG and silently returns the dark theme to the cliff. */
const UI_MARGIN = 3.25;
for (const s of SURF) add('--color-control-border', s, UI_MARGIN, `control border (input/select/checkbox…) on ${s}`);
/* The resize handle's hairline (#146) is drawn over the sidebar, which is surface-raised; the
   content side, surface-2, is covered by the loop above. */
add('--color-control-border', '--color-surface-raised', AA_UI, 'shell resize hairline over the sidebar (#146)');
/* The accent resizer (#150): its primary-strong line, and its focus ring (--fdy-resizer-ring), over its
   primary-soft band on the sidebar. The band over the plain surfaces is the primary-strong on
   primary-soft loop above, at 4.5. */
add('--color-primary-strong', { soft: '--color-primary-soft', on: '--color-surface-raised' }, AA_UI, 'accent resizer line over its band on the sidebar (#150)');
/* A menu group's label (#149) is muted text on the menu panel, which is surface-raised. */
add('--color-text-muted', '--color-surface-raised', AA_TEXT, 'menu group label over the menu panel (#149)');
add('--focus-ring', '--color-surface', AA_UI, 'focus ring on surface');
add('--color-primary', '--color-surface', AA_UI, 'primary fill vs surface');
/* PRIMARY INK. A different threshold from the line above, and missing from this suite until v3.7.0.
 *
 * `--color-primary` is a FILL and a BORDER role, so 3:1 is all WCAG 1.4.11 asks of it and 3:1 is all
 * the assertion above promises. But five declarations painted TEXT with it — the base `a`, the combo
 * tick, the dropzone icon, and the two table sort arrows — and on teal/cyan/emerald/lime the role
 * lands at 3.09–3.77 on white. The suite was 46/46 green while the kit printed sub-AA ink, because
 * nothing in it asserted the TEXT threshold on a primary foreground at all. Azure, the default,
 * happens to clear it in the light theme (6.56), which is why nobody saw it; azure DARK is 3.86.
 * Those five read `--color-primary-strong` now, and these are the pairings that keep them honest.
 *
 * Only the surfaces primary ink can actually land on, the same reasoning as the placeholder (#053)
 * above: the base `a` and `.fdy-combo__listbox` paint --color-surface, `.fdy-table th` paints
 * --color-surface-2. surface-3 is asserted at the ICON threshold on purpose — the kit's only
 * primary-strong-on-surface-3 pairing is `.fdy-table__filterbtn.is-active:hover`, an icon-only
 * button, and every option row that turns primary-strong turns its background primary-soft in the
 * same declaration. As TEXT surface-3 would not hold (lime 4.38, green 4.40, amber 4.40), and
 * closing that gap means moving a ramp — a separate decision from this one, stated rather than
 * hidden behind an assertion that quietly omits the surface. */
add('--color-primary-strong', '--color-surface', AA_TEXT, 'primary ink (base `a`, combo tick) on the surface they paint');
add('--color-primary-strong', '--color-surface-2', AA_TEXT, 'primary ink (table sort arrow) on the surface th paints');
add('--color-primary-strong', '--color-surface-3', AA_UI, 'primary ink as an icon (active filter button, hovered) on surface-3');
for (const s of SURF) add('--color-accent', s, AA_UI, `accent on ${s}`);

// --- assert ---------------------------------------------------------------
/** Every required pairing that fails in `theme`, as readable lines. */
const reqFails = (theme) => req
  .map((p) => ({ p, r: R(p.fg, p.bg, theme) }))
  .filter(({ p, r }) => !(r >= p.min))
  .map(({ p, r }) => `${p.label} = ${r.toFixed(2)}:1 (need ${p.min}:1)`);

for (const [themeName, theme] of Object.entries(THEMES)) {
  test(`WCAG contrast: ${themeName}`, () => {
    assert.deepEqual(reqFails(theme), [], `${themeName} fails:`);
  });
}

// Categorical tones: the text-leaning foreground on the tinted background must keep AA text
// contrast. ONE test for three components: .fdy-avatar--tone-*, .fdy-chip--tone-* and
// .fdy-badge--tone-* all read the identical --tone-N-bg / --tone-N-ink pair, so they pass or fail
// together; the css guard asserts they stay identical.
//
// These assert the SHIPPED TOKENS, not the formula they came from. Until v3.7.0 the mix was written
// in each component and this test re-derived it from --chart-N, which measured the arithmetic rather
// than the colour: the tint is computed at build time and ROUNDED to 8 bits now, so re-deriving it
// would clear AA on a value no browser ever paints. The rounding moves a ratio by <0.01, well inside
// the headroom every tone has, but the point is that the gate reads what ships.
/** Tones whose ink falls under AA on their own tint in `theme`. */
const toneFails = (theme) => [1, 2, 3, 4, 5, 6, 7, 8]
  .map((i) => ({ i, r: ratio(parse(theme[`--tone-${i}-ink`], theme), parse(theme[`--tone-${i}-bg`], theme)) }))
  .filter(({ r }) => !(r >= AA_TEXT))
  .map(({ i, r }) => `tone-${i} = ${r.toFixed(2)}:1 (need ${AA_TEXT}:1)`);

for (const [themeName, theme] of Object.entries(THEMES)) {
  test(`WCAG contrast, categorical tones: ${themeName}`, () => {
    assert.deepEqual(toneFails(theme), [], `${themeName} tones fail:`);
  });
}

test('the tone tokens the contrast gate reads are really there', () => {
  /* A missing token would make `parse(undefined)` throw rather than pass, but a token that resolved
     to the LIGHT value under a dark label would not — the same trap the dark scope itself fell into
     for nine versions. Asserted directly. */
  for (let i = 1; i <= 8; i++) {
    for (const part of ['bg', 'ink', 'border', 'border-soft']) {
      assert.ok(base[`--tone-${i}-${part}`] !== undefined, `--tone-${i}-${part} is not in :root`);
    }
    assert.notEqual(dark[`--tone-${i}-bg`], base[`--tone-${i}-bg`],
      `dark --tone-${i}-bg must not resolve to the light tint; it is mixed over a different surface`);
    assert.notEqual(dark[`--tone-${i}-ink`], base[`--tone-${i}-ink`],
      `dark --tone-${i}-ink must not resolve to the light ink; it is mixed toward a different text colour`);
  }
});

/* --- the primary palette axis ------------------------------------------------------------------
 *
 * 18 palettes x 2 themes, and the pairs that actually move when the hue does. This is the gate that
 * decides whether a palette may ship: `on`/`onDark` in $primaries are a DESIGN choice about which
 * ink survives on a fill, and a choice nobody measured is a choice that fails on exactly the hues
 * where it is least obvious — the mid-luminance ones, where white and near-black are both marginal.
 *
 * Two of them, indigo and violet, do not clear 4.5 at shade 500 with either ink; they carry a
 * `darkShift` for that reason, and this suite is what says so rather than a comment claiming it. */
const paletteScope = (name, sel) => {
  const re = new RegExp(`\\n${sel.replace(/[[\]"^$.*+?()|{}\\]/g, '\\$&')}\\[data-primary="${name}"\\]\\s*\\{([\\s\\S]*?)\\n\\}`);
  return vars(scope(re));
};

const PALETTES = Object.keys(JSON.parse(readFileSync(new URL('../tokens/tokens.json', import.meta.url))).$primaries)
  .filter((k) => !k.startsWith('_'));

test('every palette is actually emitted', () => {
  assert.ok(PALETTES.length >= 18, `expected the full axis, found ${PALETTES.length}`);
  for (const name of PALETTES) {
    assert.ok(Object.keys(paletteScope(name, '')).length >= 9,
      `[data-primary="${name}"] emitted nothing — a palette that does not resolve is as green as one that passes`);
  }
});

/** The palette contract (see the comment above `req` for each threshold), failing pairs only. */
const paletteFails = (theme) => {
  const fails = [];
  const check = (fg, bg, min, label) => {
    const r = R(fg, bg, theme);
    if (!(r >= min)) fails.push(`${label}: ${r.toFixed(2)} < ${min}`);
  };
  check('--color-on-primary', '--color-primary', AA_TEXT, 'primary button label');
  /* The solid button is not a flat fill (#141). Its veil reaches .1 at the bottom edge and .12 at the
     top of a pressed button, and a black veil under DARK ink takes the label below AA: sky dark was
     4.10 at the bottom and 3.95 pressed while the flat pairing above read 4.93. The veil follows the
     ink, black under white and white under dark, and these measure the label where the veil is
     strongest. */
  check('--color-on-primary', { veil: '--color-primary-veil-rgb', alpha: 0.1, on: '--color-primary' }, AA_TEXT, 'primary button label at the bottom of its gradient');
  check('--color-on-primary', { veil: '--color-primary-veil-rgb', alpha: 0.12, on: '--color-primary' }, AA_TEXT, 'primary button label, pressed');
  check('--color-primary', '--color-surface', AA_UI, 'primary fill vs surface');
  /* The palette axis is where the ink threshold has teeth: the generic pairing above only ever
     measured azure. Thresholds and the surface-3 reasoning are explained where they are added
     to `req`. */
  check('--color-primary-strong', '--color-surface', AA_TEXT, 'primary ink on surface');
  check('--color-primary-strong', '--color-surface-2', AA_TEXT, 'primary ink on surface-2');
  check('--color-primary-strong', '--color-surface-3', AA_UI, 'primary ink as an icon on surface-3');
  check('--focus-ring', '--color-surface', AA_UI, 'focus ring on surface');
  for (const s of SURF) {
    check('--color-primary-strong', { soft: '--color-primary-soft', on: s }, AA_TEXT,
      `primary-strong on primary-soft/${s.replace('--color-surface', 'surf')}`);
  }
  /* The current row of a master-detail list (`.fdy-list__row[aria-current]`, #128) and a selected
     CFL row paint primary-soft over the list surface, and a row carries secondary text in the muted
     role. Noir is why this is here: its dark soft came out light enough to fail it. */
  check('--color-text-muted', { soft: '--color-primary-soft', on: '--color-surface' }, AA_TEXT, 'muted text on the current list row');
  /* The accent resizer's line and focus ring over its band on the sidebar (#150). Both are primary-strong,
     not primary or --focus-ring: lime's light primary measures 2.98 over this band, and so does the
     plain focus ring. */
  check('--color-primary-strong', { soft: '--color-primary-soft', on: '--color-surface-raised' }, AA_UI, 'accent resizer line over its band on the sidebar');
  check('--color-text', { soft: '--color-primary-soft', on: '--color-surface' }, AA_TEXT, 'text on the current list row');
  return fails;
};

for (const name of PALETTES) {
  /* Cascade order, not convenience order. The palette blocks are emitted AFTER the theme blocks and
     match at the same specificity (0,1,0), so a palette's `--color-on-primary` wins over the
     theme's generic one — which is the point: the ink that survives on a fill is a property of the
     HUE, not of the theme. Spreading darkVars last would have re-tested every warm palette with the
     default white label and failed nine of them for a reason the stylesheet does not have. */
  const light = { ...base, ...paletteScope(name, '') };
  const dark = { ...base, ...darkVars, ...paletteScope(name, ''), ...paletteScope(name, '[data-theme="dark"]') };

  for (const [themeName, theme] of [['LIGHT', light], ['DARK', dark]]) {
    test(`WCAG contrast: palette ${name} (${themeName})`, () => {
      const fails = paletteFails(theme);
      assert.deepEqual(fails, [], `palette "${name}" (${themeName}) fails its contract:\n  ` + fails.join('\n  '));
    });
  }
}

/* Noir's selected wash against the highlight it sits next to. surface-3 is the hover and
   highlight background of every option, menu item and chip, and primary-soft is their SELECTED
   state. A hued palette separates the two by hue, which a luminance ratio cannot see (most measure
   1.01 to 1.09 here and are plainly different colours); noir has no hue, so lightness is all it has.
   Its dark soft was neutral-800 for one commit, the same colour as dark surface-3. Measured with the
   16% wash: 1.17. Light had the mirror collision until its own soft: primary-50 was neutral-100, the
   very colour of light surface-3, so the two differed by weight alone. A 14% wash of neutral-900
   measures 1.17 too. */
test('noir: the selected wash stays apart from the highlight (surface-3) in both themes', () => {
  const light = { ...base, ...paletteScope('noir', '') };
  const dark = { ...base, ...darkVars, ...paletteScope('noir', ''), ...paletteScope('noir', '[data-theme="dark"]') };
  for (const [name, theme] of [['light', light], ['dark', dark]]) {
    const r = R('--color-surface-3', { soft: '--color-primary-soft', on: '--color-surface' }, theme);
    assert.ok(r >= 1.1, `noir ${name}: selected wash vs surface-3 is ${r.toFixed(2)}, under 1.1`);
  }
});

/* --- palettes under the OS dark setting -----------------------------------------------------
 *
 * The suite above models [data-theme="dark"] only. Under the OS setting the base rule is
 * `:root:not([data-theme="light"])` at (0,2,0), which OUTRANKS a palette's own block (0,1,0), so a
 * palette that relied on its light-block ink in dark shipped white labels on a light fill for
 * every phone in dark mode. Spread by specificity, not source order: the palette block, then the
 * base system-dark rule that beats it, then the palette's own system-dark twin (0,3,0). */
const mediaBlock = (sel) => {
  const m = css.match(new RegExp(`\\n  ${sel.replace(/[[\]"^$.*+?()|{}\\]/g, '\\$&')} \\{([\\s\\S]*?)\\n  \\}`));
  return m === null ? {} : vars(m[1]);
};
const SYSTEM_DARK = ':root:not([data-theme="light"])';

test('the OS dark scope actually resolves', () => {
  assert.ok(Object.keys(mediaBlock(SYSTEM_DARK)).length > 20,
    `${SYSTEM_DARK} parsed ${Object.keys(mediaBlock(SYSTEM_DARK)).length} vars, the media block shape changed`);
});

for (const name of PALETTES) {
  test(`WCAG contrast: palette ${name} under the OS dark setting`, () => {
    const theme = { ...base, ...paletteScope(name, ''), ...mediaBlock(SYSTEM_DARK), ...mediaBlock(`${SYSTEM_DARK}[data-primary="${name}"]`) };
    const fails = paletteFails(theme);
    assert.deepEqual(fails, [], `palette "${name}" under the OS dark setting:\n  ` + fails.join('\n  '));
  });
}

/* --- the glass style axis -----------------------------------------------------------------------
 *
 * A frosted panel is TRANSLUCENT, so the ink on it is not read against the panel — it is read
 * against the panel composited over whatever is behind. That makes glass the one axis where a
 * contrast number cannot be taken from the token alone, and the reason a "just make it see-through"
 * change is so easy to ship broken.
 *
 * The worst case the kit can actually name is the page ground, `--color-surface-2`, which is what
 * `.fdy-app` paints and therefore what sits behind every raised panel in a Freeday screen. Anything
 * the app puts back there (a photo, a gradient) is beyond what a token can promise, and
 * COMPONENTS.md says so rather than this suite pretending otherwise. */
const styleVars = (sel) => vars(scope(new RegExp(`\\n${sel.replace(/[[\]"^$.*+?()|{}\\]/g, '\\$&')}\\s*\\{([\\s\\S]*?)\\n\\}`)));

const GLASS_LIGHT = { ...base, ...styleVars('[data-style="glass"]'), ...styleVars('[data-theme="light"][data-style="glass"]') };
const GLASS_DARK = { ...base, ...darkVars, ...styleVars('[data-style="glass"]'), ...styleVars('[data-theme="dark"][data-style="glass"]') };

test('the glass scope actually resolves', () => {
  const g = styleVars('[data-style="glass"]');
  assert.ok(Object.keys(g).length >= 3, `[data-style="glass"] parsed ${Object.keys(g).length} vars`);
  assert.notEqual(GLASS_LIGHT['--color-surface-raised'], base['--color-surface-raised'],
    'glass must actually change the raised surface, or this suite is re-testing soft under a glass label');
  assert.notEqual(GLASS_DARK['--color-surface-raised'], GLASS_LIGHT['--color-surface-raised'],
    'a frosted panel is a tint of the surface it sits on, and that surface flips with the theme');
});

/* Composited over the PAGE GROUND is the obvious check and it is nearly vacuous: `--color-surface-2`
 * is within a few percent of the panel's own lightness, so a panel four times more transparent still
 * passes. Measured — that exact mutation went green.
 *
 * The invariant that actually holds is stronger: a glass panel must carry its own contrast, whatever
 * is behind it. So the ink is checked against the panel composited over BLACK and over WHITE, the
 * two extremes any ground lies between. Pass both and the promise holds over a photo, a gradient or
 * another panel; fail either and the kit is quietly relying on a background it does not control. */
const GROUNDS = { black: '#000000', white: '#ffffff' };

/** Glass ink that does not hold over a black or a white ground in `theme`. */
const glassFails = (theme) => {
  const fails = [];
  for (const [groundName, ground] of Object.entries(GROUNDS)) {
    const bg = over(parse(theme['--color-surface-raised'], theme), parse(ground, theme));
    const check = (fg, min, label) => {
      const r = ratio(parse(theme[fg], theme), bg);
      if (!(r >= min)) fails.push(`${label} over ${groundName}: ${r.toFixed(2)} < ${min}`);
    };
    check('--color-text', AA_TEXT, 'body text');
    check('--color-text-muted', AA_TEXT, 'muted text');
    check('--color-primary-strong', AA_TEXT, 'primary-strong');
  }
  return fails;
};

for (const [name, theme] of [['LIGHT', GLASS_LIGHT], ['DARK', GLASS_DARK]]) {
  test(`WCAG contrast: glass (${name}) holds over any ground`, () => {
    const fails = glassFails(theme);
    assert.deepEqual(fails, [], `glass (${name}) fails its contract:\n  ` + fails.join('\n  '));
  });
}

test('soft is a real rule, not the absence of glass', () => {
  /* Density shipped without its way back out, and a compact root could not contain a comfortable
     region. This axis does not get to relearn that: `[data-style="soft"]` must restate every key
     glass overrides, or a soft island inside a glass app inherits the frost. */
  const soft = styleVars('[data-style="soft"]');
  const glass = styleVars('[data-style="glass"]');
  assert.deepEqual(Object.keys(soft).sort(), Object.keys(glass).sort(),
    'every key glass sets must be reset by soft, or a region cannot opt back out');
});

/* --- the neutral axis ------------------------------------------------------------------------
 *
 * Every pairing above, again under each neutral: the semantic set and the tones in both themes,
 * glass over both grounds, and all 18 palettes. The ramps keep slate's lightness shade for shade,
 * so these should pass with the same headroom; this is what says so. A failure here is fixed in the
 * neutral's ramp, never by moving a threshold. */
const TOKENS = JSON.parse(readFileSync(new URL('../tokens/tokens.json', import.meta.url)));
const DEFAULT_RAMP = TOKENS.neutral['0'].$value.match(/^\{(\w+)\.0\}$/)[1];
const NEUTRALS = Object.keys(TOKENS.$neutrals).filter((k) => !k.startsWith('_') && TOKENS.$neutrals[k].ramp !== DEFAULT_RAMP);

test('every non-default neutral is actually emitted', () => {
  assert.ok(NEUTRALS.length >= 2, `expected grey and stone, found ${NEUTRALS.join(', ')}`);
  for (const n of NEUTRALS) {
    assert.ok(Object.keys(block(css, `[data-neutral="${n}"]`)).length >= 14,
      `[data-neutral="${n}"] emitted nothing, a neutral that does not resolve is as green as one that passes`);
  }
});

for (const n of NEUTRALS) {
  const nl = block(css, `[data-neutral="${n}"]`);
  const nd = block(css, `[data-theme="dark"][data-neutral="${n}"]`);
  const glassL = styleVars('[data-style="glass"]');
  const glassD = styleVars('[data-theme="dark"][data-style="glass"]');
  const themes = {
    LIGHT: { ...base, ...nl },
    DARK: { ...base, ...darkVars, ...nl, ...nd },
  };
  for (const [themeName, theme] of Object.entries(themes)) {
    test(`WCAG contrast: neutral ${n} (${themeName})`, () => {
      /* surface-2 is an alias (`var(--neutral-50)`) in every neutral, so the raw strings are equal by
         design; the neutral redefines the alias, and only the RESOLVED colour can differ. */
      const slate = themeName === 'LIGHT' ? base : dark;
      assert.notDeepEqual(parse(theme['--color-surface-2'], theme), parse(slate['--color-surface-2'], slate),
        `neutral ${n} must change the resolved surface-2, or this re-tests slate`);
      assert.deepEqual([...reqFails(theme), ...toneFails(theme)], [], `neutral ${n} (${themeName}) fails:`);
    });
  }
  /* Order follows specificity, not source order: the light neutral block (0,1,0) must not override
     glass dark (0,2,0), so glass dark is spread after it. */
  const glassThemes = {
    LIGHT: { ...base, ...glassL, ...nl },
    DARK: { ...base, ...darkVars, ...glassL, ...nl, ...glassD, ...nd },
  };
  const glassSlate = { LIGHT: GLASS_LIGHT, DARK: GLASS_DARK };
  for (const [themeName, theme] of Object.entries(glassThemes)) {
    test(`WCAG contrast: neutral ${n}, glass (${themeName}) holds over any ground`, () => {
      assert.notDeepEqual(parse(theme['--color-text'], theme), parse(glassSlate[themeName]['--color-text'], glassSlate[themeName]),
        `neutral ${n} glass (${themeName}) must change the resolved text colour, or this re-tests slate`);
      assert.deepEqual(glassFails(theme), [], `neutral ${n} glass (${themeName}) fails:`);
    });
  }
  test(`WCAG contrast: neutral ${n} under every palette`, () => {
    for (const [themeName, theme] of Object.entries(themes)) {
      const slate = themeName === 'LIGHT' ? base : dark;
      assert.notDeepEqual(parse(theme['--color-text'], theme), parse(slate['--color-text'], slate),
        `neutral ${n} (${themeName}) must change the resolved text colour, or the palette sweep re-tests slate`);
    }
    const fails = [];
    for (const p of PALETTES) {
      const pl = paletteScope(p, '');
      const pd = paletteScope(p, '[data-theme="dark"]');
      for (const [themeName, theme] of [['LIGHT', { ...base, ...nl, ...pl }], ['DARK', { ...base, ...darkVars, ...nl, ...nd, ...pl, ...pd }]]) {
        for (const f of paletteFails(theme)) fails.push(`${p} ${themeName}: ${f}`);
      }
    }
    assert.deepEqual(fails, [], `neutral ${n} breaks palettes:\n  ` + fails.join('\n  '));
  });
}

/* --- the deep primary fill ------------------------------------------------------------------
 *
 * Light: every palette under every neutral passes the palette contract with the fill one shade
 * deeper and the measured onDeep ink. Dark: deep must change nothing; the generic dark twin
 * restates the default's values, and a dark-ink palette needs its own twin or its label goes
 * white, so this compares resolved values rather than trusting the blocks. Spread in source and
 * specificity order: palette (0,1,0), deep (0,1,0, later), palette-specific deep (0,2,0); in dark,
 * the deep dark twin (0,2,0) after the palette's dark twin, then the palette-specific one (0,3,0). */
const DEEP = '[data-primary-fill="deep"]';
const DEEP_KEYS = ['--color-primary', '--color-primary-hover', '--color-primary-active', '--color-primary-strong',
  '--color-primary-rgb', '--focus-ring', '--color-on-primary', '--color-on-primary-rgb'];
const resolved = (k, t) => {
  const get = (n) => { if (t[n] === undefined) throw new Error(`undefined custom property ${n}`); return t[n]; };
  let v = get(k);
  for (let i = 0; i < 20 && v.includes('var('); i++) v = v.replace(/var\((--[\w-]+)\)/g, (_, n) => get(n));
  return v;
};

test('the deep fill is actually emitted', () => {
  assert.equal(block(css, DEEP)['--color-primary'], 'var(--primary-700)', 'no deep light block, or it maps the fill elsewhere');
  assert.ok(Object.keys(block(css, `[data-theme="dark"]${DEEP}`)).length >= 6, 'no deep dark twin');
});

for (const n of [null, ...NEUTRALS]) {
  const label = n ?? 'slate';
  const nl = n === null ? {} : block(css, `[data-neutral="${n}"]`);
  const nd = n === null ? {} : block(css, `[data-theme="dark"][data-neutral="${n}"]`);

  test(`WCAG contrast: deep fill under every palette, neutral ${label} (LIGHT)`, () => {
    const fails = [];
    for (const p of PALETTES) {
      const theme = { ...base, ...nl, ...paletteScope(p, ''), ...block(css, DEEP), ...block(css, `[data-primary="${p}"]${DEEP}`) };
      assert.equal(theme['--color-primary'], 'var(--primary-700)', `${p}: deep did not reach the fill`);
      assert.equal(resolved('--color-primary-rgb', theme), resolved('--primary-700-rgb', theme), `${p}: rgb leg is not the 700 channels`);
      for (const f of paletteFails(theme)) fails.push(`${p}: ${f}`);
    }
    assert.deepEqual(fails, [], `deep fill (${label}, LIGHT):\n  ` + fails.join('\n  '));
  });

  /* Explicit light theme: [data-theme="light"][data-primary="teal"] (0,2,0) re-asserts teal's dark
     ink over deep L (0,1,0); only [data-theme="light"][data-primary-fill="deep"] (0,2,0, later)
     restores the white label. Spread by specificity, ties by source order: palette (0,1,0), deep
     (0,1,0), palette light twin (0,2,0), light deep twin (0,2,0, later), palette deep (0,2,0),
     palette light deep (0,3,0). */
  test(`WCAG contrast: deep fill under every palette, neutral ${label} (explicit LIGHT theme)`, () => {
    const fails = [];
    for (const p of PALETTES) {
      const theme = { ...base, ...block(css, '[data-theme="light"]'), ...nl, ...paletteScope(p, ''),
        ...block(css, DEEP), ...paletteScope(p, '[data-theme="light"]'), ...block(css, `[data-theme="light"]${DEEP}`),
        ...block(css, `[data-primary="${p}"]${DEEP}`), ...block(css, `[data-theme="light"][data-primary="${p}"]${DEEP}`) };
      if (theme['--color-primary'] !== 'var(--primary-700)') fails.push(`${p}: deep did not reach the fill`);
      if (resolved('--color-on-primary', theme) !== '#ffffff') fails.push(`${p}: label is ${resolved('--color-on-primary', theme)}, not white`);
      if (resolved('--color-primary-rgb', theme) !== resolved('--primary-700-rgb', theme)) fails.push(`${p}: rgb leg is not the 700 channels`);
      for (const f of paletteFails(theme)) fails.push(`${p}: ${f}`);
    }
    assert.deepEqual(fails, [], `deep fill (${label}, explicit LIGHT):\n  ` + fails.join('\n  '));
  });

  /* OS dark, spread by specificity: palette L (0,1,0), deep L (0,1,0, later), base system-dark
     (0,2,0), neutral system-dark (0,3,0), palette system-dark (0,3,0), generic deep system-dark
     twin (0,3,0), per-palette deep system-dark twin (0,4,0). */
  test(`deep leaves the OS dark setting alone, neutral ${label}`, () => {
    const moved = [];
    for (const p of PALETTES) {
      const sys = [mediaBlock(SYSTEM_DARK), n === null ? {} : mediaBlock(`${SYSTEM_DARK}[data-neutral="${n}"]`), mediaBlock(`${SYSTEM_DARK}[data-primary="${p}"]`)];
      const plain = { ...base, ...nl, ...paletteScope(p, ''), ...sys[0], ...sys[1], ...sys[2] };
      const deep = { ...base, ...nl, ...paletteScope(p, ''), ...block(css, DEEP), ...sys[0], ...sys[1], ...sys[2],
        ...mediaBlock(`${SYSTEM_DARK}${DEEP}`), ...mediaBlock(`${SYSTEM_DARK}[data-primary="${p}"]${DEEP}`) };
      for (const k of DEEP_KEYS) {
        if (resolved(k, deep) !== resolved(k, plain)) moved.push(`${p} ${k}: ${resolved(k, plain)} -> ${resolved(k, deep)}`);
      }
    }
    assert.deepEqual(moved, [], `deep moved OS dark values (${label}):\n  ` + moved.join('\n  '));
  });

  test(`deep leaves the dark theme alone, neutral ${label}`, () => {
    const moved = [];
    for (const p of PALETTES) {
      const plain = { ...base, ...darkVars, ...nl, ...nd, ...paletteScope(p, ''), ...paletteScope(p, '[data-theme="dark"]') };
      const deep = { ...plain, ...block(css, DEEP), ...block(css, `[data-theme="dark"]${DEEP}`), ...block(css, `[data-theme="dark"][data-primary="${p}"]${DEEP}`) };
      for (const k of DEEP_KEYS) {
        if (resolved(k, deep) !== resolved(k, plain)) moved.push(`${p} ${k}: ${resolved(k, plain)} -> ${resolved(k, deep)}`);
      }
    }
    assert.deepEqual(moved, [], `deep moved dark values (${label}):\n  ` + moved.join('\n  '));
  });
}

/* --- no component paints TEXT with --color-primary ----------------------------------------------
 *
 * The numbers above bind the roles somebody thought to name. The defect this guard replaces was not
 * a wrong number, it was a wrong ROLE: `color: var(--color-primary)` written in a component and
 * measured by nothing, because the only primary pairing in the suite was the 3:1 fill one. A
 * numeric gate cannot catch that — it can only ever check the roles it already knows about, and the
 * mistake is reaching for a role the gate does not cover. So the shape is read instead.
 *
 * Fills and borders are deliberately NOT touched. `border-color: var(--color-primary)` is a UI
 * component boundary and 3:1 is the correct bar for it; 19 of the 24 declarations that matched
 * `color: *var(--color-primary)` in the bundle were exactly that (16 border-color, plus
 * border-top-color, border-bottom-color and accent-color), and moving them would shift the design
 * for no accessibility reason. This reads the PROPERTY NAME, not the substring, for that reason.
 *
 * dist, not src: what ships is what a browser paints, and the bundle is the file most apps load —
 * it is also the only one of the two that carries the token layer, so a `color:` ink written there
 * is caught too. Both sheets are read because `freeday.css` is what a consumer picks when they
 * bring their own tokens. */
const INK_PROPS = new Set(['color', '-webkit-text-fill-color']);
/* The bare role only. `--color-primary-strong`, `-soft`, `-btn` and `-rgb` are different tokens
   with their own assertions above, so the terminator is what distinguishes them. */
const BARE_PRIMARY = /var\(\s*--color-primary\s*[,)]/;
/* CARRIERS, not ink. Both set `color` solely so their SVG `stroke`/`fill` and the bar's
   `background` can say currentColor; every text node inside them (.fdy-bars__val,
   .fdy-bars__label) states its own colour, so nothing inherits this. They are graphic objects
   under 1.4.11 and `primary fill vs surface` already covers them at 3:1. Asserted as an EXACT
   set so a stale exemption fails as loudly as a new violation — an allowlist nobody rechecks is
   how the next ink gets in. */
const INK_CARRIERS = ['.fdy-bars', '.fdy-sparkline'];

test('no component paints TEXT with --color-primary', () => {
  for (const file of ['freeday.css', 'freeday.bundle.css']) {
    const sheet = readFileSync(new URL(`../dist/${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const found = new Set();
    let rules = 0;
    /* Leaf rules only. `[^{}]` cannot cross a brace, so an at-rule prelude never matches and the
       rules nested inside it are found on their own — which is what we want, since an @media is
       just as capable of carrying the wrong role as the top level. */
    for (const rule of sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      rules++;
      const selector = rule[1].trim().replace(/\s+/g, ' ');
      for (const decl of rule[2].split(';')) {
        const colon = decl.indexOf(':');
        if (colon === -1) continue;
        if (INK_PROPS.has(decl.slice(0, colon).trim()) && BARE_PRIMARY.test(decl.slice(colon + 1))) found.add(selector);
      }
    }
    /* Guard for the guard, the same lesson the dark scope taught this file: a walker that stops
       matching reports zero violations, which is indistinguishable from a clean sheet. */
    assert.ok(rules > 500, `dist/${file}: the rule walker found ${rules} rules — it stopped matching, and a guard that reads nothing is as green as one that passes`);
    assert.deepEqual([...found].sort(), INK_CARRIERS,
      `dist/${file}: --color-primary is a 3:1 FILL role, not an ink. These selectors print text with it:\n  ` +
      [...found].sort().filter((s) => !INK_CARRIERS.includes(s)).join('\n  ') +
      '\n  Use --color-primary-strong (it is already gated at 4.5:1 above), or state here why the declaration is a graphic object and not text.');
  }
});

/* #141, the structural half. The palette contract above measures the scopes this file assembles; this
   reads every block the build emitted, so a block that states a label ink without its veil (a new axis,
   a hand-written twin) cannot inherit the wrong veil from an outer scope unnoticed. */
test('every block that states the primary label ink states the veil that runs away from it', () => {
  const blocks = [...css.matchAll(/([^{}\n][^{}]*)\{([^{}]*)\}/g)].filter((m) => /--color-on-primary\s*:/.test(m[2]));
  assert.ok(blocks.length > 40, `found ${blocks.length} blocks stating --color-on-primary, the parse is wrong`);
  const VEIL = { 'var(--neutral-0)': '0,0,0', 'var(--neutral-950)': '255,255,255' };
  const bad = [];
  for (const [, sel, body] of blocks) {
    const ink = body.match(/--color-on-primary\s*:\s*([^;]+);/)[1].trim();
    const veil = body.match(/--color-primary-veil-rgb\s*:\s*([^;]+);/);
    if (veil === null) bad.push(`${sel.trim()}: no veil beside ink ${ink}`);
    else if (VEIL[ink] !== veil[1].trim()) bad.push(`${sel.trim()}: ink ${ink} with veil ${veil[1].trim()}`);
  }
  assert.deepEqual(bad, []);
});
