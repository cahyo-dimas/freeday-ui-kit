import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/* Invariant: every clipping / scrolling container is also a CONTAINING BLOCK.
 *
 * `overflow` clips a descendant only when that descendant's containing block is inside the overflow
 * box. An absolutely positioned child of an unpositioned scroller therefore resolves against the
 * INITIAL containing block and is clipped by nothing, it parks at its static position and drags
 * the whole document sideways. The kit hits this with its own `.fdy-visually-hidden` (see base.css):
 * measured 1351px of phantom page scroll from 11 hidden labels in one horizontally scrolling table,
 * unaffected by `overflow-x:hidden` on every wrapper, and invisible in the DOM.
 *
 * So: a rule that declares `overflow` must also make the element positioned, unless it is listed
 * below with the reason its content is already contained by an ancestor the kit itself positions. */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'dist', 'freeday.css'), 'utf8');
const base = readFileSync(join(root, 'src', 'base.css'), 'utf8');

/* selector -> why it needs no `position` of its own. Verified in real Chrome (escape = 0px) or
 * structurally guaranteed by a positioned ancestor the kit ships. */
const CONTAINED_BY_ANCESTOR = new Map([
  ['.fdy-modal', 'a native <dialog>: the UA stylesheet positions it (absolute, fixed when modal)'],
  ['.fdy-modal__body', 'inside <dialog class="fdy-modal">, which is position:fixed'],
  ['.fdy-modal--cfl .fdy-modal__body', 'same element as .fdy-modal__body'],
  ['.fdy-drawer__body', 'inside <dialog class="fdy-drawer">, which is position:fixed'],
  ['.fdy-cfl__results', 'inside the CFL modal (position:fixed)'],
  ['.fdy-filter__list', 'inside .fdy-filter, which is position:fixed'],
  ['.fdy-cascade__list', 'inside .fdy-cascade__panel, which is position:absolute'],
  ['.fdy-app__sidebar', 'position:sticky already, a containing block'],
  ['.fdy-nav', 'lives in .fdy-app__sidebar (sticky) or a drawer (fixed); both contain it'],
  ['.fdy-datatable', 'its scrolling child .fdy-table-scroll is positioned; toolbar/footer wrap'],
  ['.fdy-input-group', 'holds bounded form controls only, nothing wide enough to park off-screen'],
  ['.fdy-avatar', 'fixed 2.5rem box, image or initials only'],
  ['.fdy-progress', 'holds its own __bar only'],
  ['.fdy-accordion__item > summary::after', 'generated content, not a container'],
  ['.fdy-carousel__viewport::-webkit-scrollbar', 'scrollbar pseudo-element, not a container'],
]);

/** Flatten a stylesheet into `{ selector, body }` for every top-level rule (at-rules included).
 *
 * Comments are stripped from the WHOLE source before matching, because a comment quoting CSS,
 * this file's neighbours do it constantly, carries braces that would otherwise split a rule in
 * half. Stripping first is also what lets the selector be read WHOLE: the previous version kept
 * only the last line of it, so a selector wrapped across lines arrived truncated and every guard
 * in this file was blind to that rule. It surfaced when the first draft of the filter-bar rule was
 * wrapped and its guard passed against nothing (#014). The kit writes one rule per line today; a
 * guard must not depend on that holding. */
function rules(source) {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(clean)) !== null) {
    const selector = m[1].trim().replace(/\s+/g, ' ');
    if (selector === '' || selector.startsWith('@')) continue;
    out.push({ selector, body: m[2] });
  }
  return out;
}

test('rules() reads a wrapped selector whole (#014)', () => {
  /* Every guard in this file trusts `rules()`. When it kept only the last line of a selector, a
   * rule written across lines was reported under a fragment of its own name, so a guard looking
   * for `.fdy-filterbar>.fdy-check` found nothing and passed, which is the worst way for a test to
   * fail. Asserted here rather than left to the CSS staying one-rule-per-line, because that is a
   * convention and this is the thing that would silently stop enforcing it. */
  const wrapped = rules(`
    .fdy-a,
    .fdy-b > .fdy-c{color:red;}
  `);
  assert.deepEqual(wrapped.map(r => r.selector), ['.fdy-a, .fdy-b > .fdy-c']);

  /* A comment quoting CSS carries braces. Stripped before matching, it cannot split a rule. */
  const commented = rules(`
    /* like .fdy-x{color:blue} but not */
    .fdy-y{color:green;}
  `);
  assert.deepEqual(commented.map(r => r.selector), ['.fdy-y']);
});

const CLIPS = /(^|;|\s)overflow(-x|-y)?\s*:\s*(auto|scroll|hidden)/;
const POSITIONED = /(^|;|\s)position\s*:\s*(relative|absolute|fixed|sticky)/;
/* `overflow:hidden` + `text-overflow:ellipsis` is the single-line truncation idiom on a text leaf
 * (a title, a label, a value), not a container: its box is bounded by the row it sits in, so
 * nothing inside it can park off-screen. Excluded by shape rather than by name so new truncating
 * labels don't have to be added to the allowlist one at a time. */
const TRUNCATES = /(^|;|\s)text-overflow\s*:/;

test('every clipping container is a containing block for its own out-of-flow content', () => {
  const offenders = [];
  for (const { selector, body } of rules(css)) {
    if (!CLIPS.test(body)) continue;
    if (POSITIONED.test(body)) continue;
    if (TRUNCATES.test(body)) continue;
    if (CONTAINED_BY_ANCESTOR.has(selector)) continue;
    offenders.push(selector);
  }
  assert.deepEqual(
    offenders,
    [],
    'These rules clip but are not positioned, so absolutely positioned content inside them '
      + '(.fdy-visually-hidden above all) escapes to the initial containing block and can scroll '
      + 'the page. Add `position:relative`, or add the selector to CONTAINED_BY_ANCESTOR with the '
      + 'ancestor that already contains it.',
  );
});

test('the containers the escape was measured on keep their position', () => {
  /* Named individually so a "cleanup" that drops one is caught even if the sweep above is
   * loosened. Each was measured in real Chrome: page escape before -> 0 after. */
  for (const selector of [
    '.fdy-table-scroll',
    '.fdy-table-wrap',
    '.fdy-list',
    '.fdy-card',
    '.fdy-tabs__list',
    '.fdy-carousel__viewport',
    '.fdy-accordion',
  ]) {
    const rule = rules(css).find(r => r.selector === selector);
    assert.ok(rule !== undefined, `${selector} has no rule at all`);
    assert.match(rule.body, POSITIONED, `${selector} must stay positioned`);
  }
});

test('the native spin buttons stay hidden on .fdy-input[type="number"] (#44)', () => {
  /* A themed field with the user agent's own spin buttons inside it is the one unthemed control on
   * the page. OS widget colours no stylesheet reaches. Both halves are load-bearing and neither is
   * visible in a code review: `appearance` is the Firefox path, the pseudo-elements the Blink/WebKit
   * one, and dropping either brings the artefact back on that engine only.
   *
   * Deliberately NOT extended to `type="search"` or `type="date"`: their native widgets are the only
   * way to clear the field / open the picker, so hiding them removes function rather than chrome.
   * COMPONENTS.md states that split, if this test ever grows a search clause, that decision changed. */
  const number = rules(css).filter(r => r.selector.includes('.fdy-input[type="number"]'));
  assert.ok(number.length >= 2, `expected the appearance rule and the spin-button rule, got ${number.length}`);
  assert.ok(number.some(r => /appearance:\s*textfield/.test(r.body)), 'the Firefox half (appearance:textfield) is gone');
  const pseudo = number.find(r => r.selector.includes('-webkit-inner-spin-button'));
  assert.ok(pseudo !== undefined, 'the ::-webkit-inner-spin-button rule is gone');
  assert.match(pseudo.body, /appearance:\s*none/, 'the WebKit half must neutralise the pseudo-element');
  assert.ok(pseudo.selector.includes('-webkit-outer-spin-button'), 'the outer spin button is neutralised too');
});

test('.fdy-btn--stretch keeps its overlay anchored to the card (#007)', () => {
  /* The overlay is only half the pattern. `.fdy-btn` nudges itself with a transform on :hover and
   * :active, and a transformed element becomes the containing block for its own absolutely
   * positioned descendants, so the overlay silently re-anchors from the card to the button's own
   * box mid-gesture, and the click lands on a common ancestor instead of the button. Neutralising
   * BOTH states is load-bearing: --text/--ghost break on press, the default and --danger fills
   * break one step earlier, on hover. */
  const overlay = rules(css).find(r => r.selector === '.fdy-btn--stretch::after');
  assert.ok(overlay !== undefined, 'the stretched hit area (::after) is gone');
  assert.match(overlay.body, /position:\s*absolute/, 'the overlay must be out of flow');
  assert.match(overlay.body, /inset:\s*0/, 'the overlay must fill its containing block');

  const neutralised = rules(css).find(r => /\.fdy-btn--stretch:hover/.test(r.selector) && /:active/.test(r.selector));
  assert.ok(neutralised !== undefined, 'both :hover and :active must neutralise the transform in one rule');
  assert.match(neutralised.body, /transform:\s*none/, 'the nudge must be off, or the overlay re-anchors mid-gesture');

  /* Forgetting to raise the escape hatch fails silently, so the kit does it rather than documenting it.
   * The host list is `:is(.fdy-card,.fdy-list__row)`, see the row anchor assert below. */
  const raised = rules(css).find(r => /^:is\(\.fdy-card,\.fdy-list__row\):has\(\.fdy-btn--stretch\)/.test(r.selector));
  assert.ok(raised !== undefined, 'focusable controls in the card must be raised above the overlay');
  assert.match(raised.body, /z-index:\s*1/);

  /* ...but `position` must stay a DEFAULT. Merged into the rule above it outweighs the app's own
   * single-class rule and drags an absolutely positioned corner control back into the flow,
   * measured. :where() weighs nothing, so any app rule wins. Splitting these is the fix. */
  assert.doesNotMatch(raised.body, /position:/, 'position must NOT ride along at this specificity');
  const positioned = rules(css).find(r => r.selector.startsWith(':where(') && r.selector.includes('.fdy-btn--stretch'));
  assert.ok(positioned !== undefined, 'the position default must be wrapped in :where()');
  assert.match(positioned.body, /position:\s*relative/);

  /* A list row must anchor the overlay itself (#008 §1). Without this rule the overlay resolves
   * against .fdy-list, every row's target covers the whole list, and the last one in the DOM wins,
   * a click on row one opens row two. Opt-in via :has() so plain rows are untouched. */
  const rowAnchor = rules(css).find(r => r.selector === '.fdy-list__row:has(.fdy-btn--stretch)');
  assert.ok(rowAnchor !== undefined, 'a row hosting a stretched target has no anchor of its own');
  assert.match(rowAnchor.body, /position:\s*relative/);
  assert.ok(!/^\.fdy-list__row\s*\{/m.test(css.slice(css.indexOf('.fdy-list__row:has'))) ||
    !/position:\s*relative/.test(rules(css).find(r => r.selector === '.fdy-list__row').body),
    'plain rows must NOT be positioned, that would newly contain anything an app pinned inside one');
});

test('menu focus is distinguishable from hover (#001 §6)', () => {
  /* freeday-menu.js moves REAL DOM focus with .focus(), so :focus-visible is the only thing a
   * keyboard user has. It used to be the hover fill and nothing else, arrowing through a menu was
   * invisible, and hover and focus were identical to everyone. Reported by two different apps before
   * it was fixed, so it is worth a gate: whatever focus renders, it must not be only what hover does. */
  const all = rules(css);
  const hover = all.find(r => r.selector.includes('.fdy-menu__item:hover'));
  const focus = all.find(r => r.selector === '.fdy-menu__item:focus-visible');
  assert.ok(hover !== undefined && focus !== undefined, 'the menu item lost a state rule');
  const extra = focus.body.replace(/outline:\s*none;?/, '').trim();
  assert.notEqual(extra, hover.body.trim(), 'focus must render as more than the hover fill');
  assert.match(focus.body, /box-shadow:/, 'focus needs a ring of its own (same one .fdy-nav__item uses)');
});

test('the required marker never reaches the accessibility tree (#001 §2)', () => {
  /* The control already carries `required`; the asterisk is decoration. CSS alt text (`content:"*" / ""`)
   * paints the glyph while exposing nothing, drop the `/ ""` and every screen reader starts reading
   * "star" after the label. */
  const rule = rules(css).find(r => r.selector === '.fdy-label--required::after');
  assert.ok(rule !== undefined, '.fdy-label--required::after is gone');
  assert.match(rule.body, /content:\s*"\*"\s*\/\s*""/, 'the alt-text half of `content` is what makes this accessible');
});

test('inline state text uses the inks the contrast gate covers (#001 §5)', () => {
  /* contrast.test.mjs asserts TOKENS, not the classes that spend them, so a class quietly switched
   * from `-strong` to the base ink would keep the suite green while dropping below AA on a plain
   * surface. This is the seam between the two tests. */
  for (const [selector, token] of [
    ['.fdy-text-success', '--color-success-strong'],
    ['.fdy-text-warning', '--color-warning-strong'],
    ['.fdy-text-danger', '--color-danger-strong'],
  ]) {
    const rule = rules(css).find(r => r.selector === selector);
    assert.ok(rule !== undefined, `${selector} is gone`);
    assert.match(rule.body, new RegExp(`color:\\s*var\\(${token}\\)`),
      `${selector} must use ${token}, the ink contrast.test.mjs proves readable on plain surfaces`);
  }
});

/* Any rule that TYPESETS (sets a font-size) is rendering prose, and prose needs a text ink.
 * --color-text-subtle is gated at 3.0 on purpose, placeholders, separators, decorative glyphs,
 * and measures 4.41:1 on surface-2, under AA for text. Two components shipped with it on type
 * before this generalised: .fdy-stat__label (fixed 1.30.0) and .fdy-eyebrow + .fdy-nav__grouplabel
 * (found by axe in a consuming app, one release later). Shape, not a name list, so the third one
 * cannot arrive the same way. */
const SUBTLE_ON_TYPE_OK = new Map([
  ['.fdy-text-subtle', 'the utility IS the decorative role, naming it is opting in'],
  ['.fdy-cal__day.is-outside', 'a date from the adjacent month, repeated in that month\'s own view; paired with opacity as de-emphasis, not as the only copy of the information'],
]);

test('nothing typesets prose in the decorative ink (#007)', () => {
  const offenders = [];
  for (const { selector, body } of rules(css)) {
    if (!/color:\s*var\(--color-text-subtle\)/.test(body)) continue;
    if (!/font-size:/.test(body)) continue;              // sets type -> it is prose
    if (SUBTLE_ON_TYPE_OK.has(selector)) continue;
    offenders.push(selector);
  }
  assert.deepEqual(offenders, [],
    'These rules set a font-size AND spend --color-text-subtle, which is gated at 3.0 (non-text). '
      + 'Use --color-text-muted (gated 4.5), or add the selector to SUBTLE_ON_TYPE_OK with the reason '
      + 'its text is decorative.');
});

test('a stat label spends a TEXT ink, not the decorative one (#006 §6)', () => {
  /* --color-text-subtle is gated at 3.0 by design, placeholders, dividers, decorative glyphs. A stat
   * label is text, and often the only thing naming the number above it; on surface-2 -subtle measures
   * 4.41, under AA. The token gate cannot see this: both inks pass their OWN thresholds, so the defect
   * only exists in the pairing of class and token. */
  const rule = rules(css).find(r => r.selector === '.fdy-stat__label');
  assert.ok(rule !== undefined, '.fdy-stat__label is gone');
  assert.match(rule.body, /color:\s*var\(--color-text-muted\)/,
    'a label is text: use --color-text-muted (gated 4.5), not --color-text-subtle (gated 3.0)');
});

test('.fdy-icon has a display that accepts a width (#001 §4)', () => {
  /* Measured: as a bare inline element the box ignored width:1em entirely and rendered 936px wide,
   * `width` does not apply to non-replaced inline boxes. */
  const rule = rules(css).find(r => r.selector === '.fdy-icon');
  assert.ok(rule !== undefined, '.fdy-icon is gone');
  assert.match(rule.body, /width:\s*1em/);
  assert.match(rule.body, /display:\s*inline-block|display:\s*inline-flex/, 'without this the width is ignored');
});

test('.fdy-visually-hidden still documents why the containers carry it', () => {
  /* The fix is spread across seven files; the explanation lives in exactly one place. If the
   * comment goes, the next reader deletes a `position:relative` that looks decorative. */
  assert.match(base, /containing block/i);
  assert.match(base, /\.fdy-visually-hidden\s*\{[^}]*position:\s*absolute/);
});

test('a class the kit puts on a <p> zeroes the UA margin (#010)', () => {
  /* `<p>` carries a 1em margin from the user agent, and a class that does not clear it inherits
   * spacing nobody wrote. `.fdy-eyebrow` shipped without one: 12px above it and 12px below, which
   * read as 44px of page padding at the top of every screen against 32px at the sides, and as a gap
   * between the eyebrow and the title half again what the flex `gap` declared. Reported by a
   * consuming app as two separate spacing complaints; they were one missing declaration.
   *
   * The list comes from the DOCS, the classes the kit itself demonstrates on a paragraph, so a new
   * one is covered by documenting it, which is the step nobody skips. Every doc that ships counts:
   * reading only two of them let `<p class="fdy-state__text">` in screen-states.md keep 14px of
   * margin on each side. A paragraph's classes are judged together, since any one of them may be
   * the one that clears it, and a class with no rule of its own counts as not clearing it rather
   * than being skipped.
   *
   * TEXT_SLOTS are component text parts an app writes as a `<p>` even where the docs show a span or
   * a div: a help line, an alert's sentence, a list row's meta line. */
  const TEXT_SLOTS = ['fdy-help', 'fdy-state__text', 'fdy-alert__text', 'fdy-list__meta',
    'fdy-stat__label', 'fdy-stat__meta', 'fdy-dropzone__hint'];
  const docs = ['COMPONENTS.md', 'USAGE.md', 'docs/reference-screen.html', 'docs/screen-states.md', 'docs/index.html']
    .map(f => readFileSync(join(root, f), 'utf8')).join('\n');
  const groups = [...new Set([...docs.matchAll(/<p class="([^"]*)"/g)].map(m => m[1]))]
    .map(attr => attr.split(/\s+/).filter(c => c.startsWith('fdy-')))
    .filter(g => g.length > 0)
    .concat(TEXT_SLOTS.map(c => [c]));
  assert.ok(groups.length >= 10, `expected the docs to show several <p> classes, found ${groups.length}`);

  const all = rules(css);
  const clears = (cls) => all.some(r => r.selector.split(',').map(s => s.trim()).includes(`.${cls}`)
    && /(^|;)\s*margin[:-]/.test(r.body));
  const missing = [...new Set(groups.filter(g => !g.some(clears)).map(g => g.join(' ')))];
  assert.deepEqual(missing, [], `these are documented on a <p> and never clear its UA margin: ${missing.join(', ')}`);
});

test('a title class renders the same whatever element carries it (#011)', () => {
  /* #010 was the same defect one element over: a class that does not clear the UA's `margin`
   * inherits spacing nobody wrote. That guard scans the classes the docs show on a `<p>`, which is
   * why it could not see this one, `.fdy-list__title` is documented on a `<span>`, and the app put
   * it on an `<h3>`, because a row title IS a heading and the document outline is the APP's call to
   * make, not the kit's. An `<h3>` brings three UA declarations, not one: `font-size:1.17em`,
   * `font-weight:bold` and a block margin. The title rendered a size and a weight the kit never
   * chose, in ten places.
   *
   * So the invariant is not "clear the margin" but that a class whose job is to NAME something
   * must be element-independent, because the kit does not own the element. It has to state its own
   * size, weight and margin rather than inherit whichever the app's semantics dropped on it.
   *
   * Scoped to title roles ON PURPOSE. Asserted over every class that sets type, it fails 53 times
   * on things no app puts on a heading (`.fdy-btn--sm`, `.fdy-avatar--xs`, `.fdy-mono`) and the
   * guard becomes noise somebody silences. A `__title` suffix is the kit's own word for "this names
   * the thing", so a new one is covered by being named like its siblings. */
  const TITLE_ROLE = /^\.fdy-[a-z0-9_-]*title$/;
  const SETS_TYPE = /(^|;)\s*font-(family|size|weight)\s*:/;
  /* A flex/grid box named `__heading` is the STACK around a title (eyebrow + h1), not the title. */
  const IS_CONTAINER = /(^|;)\s*display\s*:\s*(inline-)?(flex|grid)/;

  const titles = rules(css).filter(r => TITLE_ROLE.test(r.selector) && SETS_TYPE.test(r.body) && !IS_CONTAINER.test(r.body));
  assert.ok(titles.length >= 10, `expected the kit to ship many title classes, found ${titles.length}`);

  const missing = titles.flatMap(r => {
    const gaps = [];
    if (!/(^|;)\s*margin[:-]/.test(r.body)) gaps.push('margin');
    if (!/(^|;)\s*font-size\s*:/.test(r.body)) gaps.push('font-size');
    if (!/(^|;)\s*font-weight\s*:/.test(r.body)) gaps.push('font-weight');
    return gaps.length ? [`${r.selector} (${gaps.join(', ')})`] : [];
  });
  assert.deepEqual(missing, [],
    `a title class must state its own type, an <h1>-<h6> would otherwise decide it: ${missing.join('; ')}`);
});

test('the month and year grids outrank the day grid they modify (#010)', () => {
  /* Both classes sit on the same element and weigh the same, so SOURCE ORDER decides. Declared
   * before `.fdy-cal__grid`, the modifier lost to the base and twelve months rendered seven across,
   * with a comment directly above it describing the 3×4 layout it was failing to produce. A
   * specificity bug no reading of either rule can reveal; only their order shows it.
   *
   * Matched by INCLUSION, not by an exact selector: the two modifiers share one rule, and pinning
   * the guard to `.fdy-cal__grid--months{` made grouping them look like a deletion. */
  const source = readFileSync(join(root, 'src', 'components', 'datepicker.css'), 'utf8');
  const base = source.indexOf('.fdy-cal__grid{');
  assert.ok(base !== -1, 'the base grid rule is gone');
  for (const modifier of ['.fdy-cal__grid--months', '.fdy-cal__grid--years']) {
    const at = source.indexOf(modifier);
    assert.ok(at !== -1, `${modifier} is gone`);
    assert.ok(at > base,
      `${modifier} must come AFTER .fdy-cal__grid, same weight, so the later one wins`);
  }
});

/* A frozen cell must keep the border that separates it from what scrolls past.
 *
 * `position:sticky` is the obvious half and the wrong half on its own. Under
 * `border-collapse:collapse` the shared border is painted by the TABLE, so it stays
 * with the scrolling content and the frozen row/column arrives with no rule at all,
 * the freeze looks like a rendering fault rather than a feature. Raised building the
 * exchange-rate matrix in a consumer app. */
test('a frozen table cell keeps its own border (#012)', () => {
  const all = rules(css);

  const root = all.find(r => r.selector === '.fdy-table--sticky');
  assert.ok(root, '.fdy-table--sticky is missing');
  assert.ok(/border-collapse:\s*separate/.test(root.body),
    '.fdy-table--sticky must set border-collapse:separate, a collapsed border belongs to the table, so it scrolls out from under the cell that sticks');

  const frozen = all.filter(r => /position:\s*sticky/.test(r.body) && /\.fdy-table--sticky/.test(r.selector));
  assert.ok(frozen.some(r => /(^|;)\s*top:/.test(r.body) || /--sticky-head/.test(r.selector)),
    'nothing freezes the header row');
  assert.ok(frozen.some(r => /(^|;)\s*left:/.test(r.body)), 'nothing freezes a column');

  /* The row freeze needs a VERTICAL scrollport; the column freeze does not. Bundling them
     made a page-scrolled table stick its header under the app's own top bar, so they are
     separate modifiers and must stay separate. */
  const head = all.find(r => /--sticky-head/.test(r.selector) && /position:\s*sticky/.test(r.body));
  assert.ok(head && /(^|;)\s*top:/.test(head.body),
    'the header freeze must live on its own modifier, not on .fdy-table--sticky');
  assert.ok(!/(^|;)\s*top:/.test(root.body),
    '.fdy-table--sticky must not freeze the header by itself, a column-only table scrolls with the page');

  /* Offsets come from the caller: CSS cannot sum rendered column widths, so freezing more
     than one column requires a per-column variable rather than a hard-coded `left`. */
  const col = all.find(r => /\.fdy-table__freeze(\s|,|\{|$)/.test(r.selector) && /position:\s*sticky/.test(r.body));
  assert.ok(col && /left:\s*var\(--fdy-freeze-left/.test(col.body),
    '.fdy-table__freeze must take its offset from --fdy-freeze-left, or only the first column can ever be frozen');

  /* Anything frozen sideways slides OVER the data cells, so it must paint an opaque
     background, inheriting one is not enough, the cells beneath show through. */
  const paintedTd = all.find(r => /tbody\s+td\.fdy-table__freeze/.test(r.selector) && /background:/.test(r.body));
  assert.ok(paintedTd, 'a frozen body <td> freezes without an opaque background');
  /* A frozen <th> must NOT be repainted here: the base rule's header tint is what marks a
     column as identity rather than data, and overriding it turned the mapping screens'
     grey identity columns white. */
  const repaintsTh = all.some(r =>
    /tbody\s+\.fdy-table__freeze/.test(r.selector) && !/td\./.test(r.selector) && /background:/.test(r.body));
  assert.ok(!repaintsTh,
    'the freeze must not repaint a frozen <th>, the header tint is what marks an identity column');

  /* Sticky resolves against the nearest scrollport: without one that scrolls
     VERTICALLY, `top` never engages and the header only looks frozen until you scroll. */
  const port = all.find(r => r.selector === '.fdy-table-scroll--frozen');
  assert.ok(port && /overflow:\s*auto/.test(port.body),
    '.fdy-table-scroll--frozen must scroll both axes, or the sticky header has nothing to stick to');
});

/* A control with no label of its own must not be dragged below the input line (#014).
 *
 * `.fdy-filterbar` aligns flex-end so LABELLED fields line up on their inputs. A bare
 * checkbox has no label row, so flex-end put its bottom on the inputs' bottom and its body
 * a good 6px below their centre line, visible the moment one sits beside a date field. */
test('a bare control in a filter bar keeps the height of a control (#014)', () => {
  const all = rules(css);
  for (const control of ['.fdy-check', '.fdy-switch', '.fdy-btn']) {
    const rule = all.find(r =>
      r.selector.split(',').some(sel => sel.trim() === `.fdy-filterbar>${control}`) &&
      /min-height:\s*var\(--control-h\)/.test(r.body));
    assert.ok(rule, `${control} in a .fdy-filterbar must be given --control-h, or it sits below the input line`);
  }
});


/* A picker in a labelled field is as wide as the field, like every other control (#017).
 *
 * `.fdy-field` and the controls that fill it cap at 22rem; the date and time pickers cap at
 * 14rem and 11rem. In a two-column form grid that put a 224px date box beside a 319px combo,
 * and the row read as ragged, reported from a consumer app's transaction forms. The
 * narrow caps still apply to a picker standing on its own. */
test('a picker inside a field is not capped narrower than the field (#017)', () => {
  const all = rules(css);
  const rule = all.find(r =>
    /\.fdy-field>\.fdy-datepicker/.test(r.selector) && /max-width:\s*none/.test(r.body));
  assert.ok(rule, '.fdy-field>.fdy-datepicker must drop the standalone max-width');
  for (const picker of ['.fdy-timepicker', '.fdy-daterange']) {
    assert.ok(rule.selector.includes(`.fdy-field>${picker}`),
      `${picker} needs the same release, or one picker fills its field and the next does not`);
  }
});


/* #017's release was not "every other control", it was the pickers only (#051).
 *
 * The four below cap at 22rem for a control standing on its own, and the cap was lifted in ONE
 * container, `.fdy-filterbar`, naming two of them. So a `--full` row in a form grid held a 352px
 * combo under a 600px label, an .fdy-autocomplete in a --w-2xl filter field stopped 48px short of
 * its own field, and a 26rem toolbar search hid 64px of dead space inside itself, which reads on
 * screen as a gap six times the one the author wrote. A field is the thing that owns the width;
 * a control in one follows it. Enumerated, not pattern-matched: a fifth capped control added later
 * is exactly the miss this guard exists to catch, and it will only be caught by someone adding it
 * to this list. */
test('every capped control fills the field it is in (#051)', () => {
  const all = rules(css);
  const CAPPED_IN_A_FIELD = ['.fdy-input-group', '.fdy-combo', '.fdy-autocomplete', '.fdy-cascade'];

  for (const control of CAPPED_IN_A_FIELD) {
    const own = all.find(r => r.selector.split(',').some(sel => sel.trim() === control));
    assert.ok(own && /max-width:\s*22rem/.test(own.body),
      `${control} is expected to carry the standalone 22rem cap; if that moved, this guard is `
        + 'measuring the wrong thing and the release below may no longer be needed');
    const released = all.find(r =>
      r.selector.split(',').some(sel => sel.trim() === `.fdy-field>${control}`) &&
      /max-width:\s*none/.test(r.body));
    assert.ok(released, `${control} in a .fdy-field must drop the 22rem cap, or the field is wider `
      + 'than the control it contains and the dead space is invisible in the DOM');
  }

  /* The other half: the cap must still hold for a field nobody has widened, or every standalone
     combo in the kit goes full-bleed. `.fdy-field` is what carries that width. */
  const field = all.find(r => r.selector.split(',').some(sel => sel.trim() === '.fdy-field'));
  assert.ok(field && /max-width:\s*22rem/.test(field.body),
    '.fdy-field must keep its own 22rem cap: it is the only thing bounding the controls now');

  /* And the rule that used to do this for one container must be gone, not left beside the general
     one: two rules saying the same thing is how the filterbar came to know something input.css
     did not. */
  const legacy = all.find(r => /\.fdy-filterbar>\.fdy-field \.fdy-combo/.test(r.selector));
  assert.equal(legacy, undefined,
    'the filterbar-scoped release is now redundant; keeping it re-splits the rule that #051 merged');
});


/* A stat tile is size-contained, and --inline is the way out (#050).
 *
 * `container-type:inline-size` is what gives `__value` its `11cqw` clamp, and it applies inline-size
 * CONTAINMENT: the tile contributes zero intrinsic width. The 11rem floor is therefore not a taste
 * choice but the only thing sizing those tracks, and a page header that re-tracks the grid to hug
 * its content gets three tracks of 0 and three labels painted on top of each other. --inline is the
 * hugging strip, so it must NOT be a container: with one, it would hug nothing. */
test('.fdy-stats--inline opts out of the container it cannot hug inside (#050)', () => {
  const all = rules(css);

  const container = all.filter(r => /container-type:\s*inline-size/.test(r.body));
  assert.ok(container.length > 0, 'the stat container moved; #050 measured it on .fdy-stats>.fdy-stat');
  for (const r of container) {
    assert.ok(/:not\(\.fdy-stats--inline\)/.test(r.selector),
      `${r.selector} declares a size container that --inline cannot hug inside; exclude it`);
  }
  /* The clamp reads `cqw`, which with no eligible container resolves against the VIEWPORT rather
     than the tile. Measured honestly: that is not a visible bug today, because `clamp()`'s upper
     bound is --text-3xl and 11cqw passes it on any viewport wider than ~282px, so the value lands on
     31px either way. This is scoped out to remove the coupling, not to fix a symptom: a rule whose
     correctness rests on the max token happening to be smaller is one density change from mattering,
     and no browser guard can see it until it does. Which is why the assertion lives here. */
  const clamp = all.filter(r => /font-size:\s*clamp\([\s\S]*?cqw/.test(r.body));
  assert.ok(clamp.length > 0, 'the fluid stat value moved; #050 measured it as an 11cqw clamp');
  for (const r of clamp) {
    assert.ok(/:not\(\.fdy-stats--inline\)/.test(r.selector),
      `${r.selector} sizes type in cqw with no container in --inline, which resolves to the viewport`);
  }

  const inline = all.find(r => r.selector.split(',').some(sel => sel.trim() === '.fdy-stats--inline'));
  assert.ok(inline, '.fdy-stats--inline must exist: it is the header strip #050 was written for');
  /* `.fdy-stats` sets an explicit template; implicit column flow cannot hug until that is cleared. */
  assert.ok(/grid-template-columns:\s*none/.test(inline.body),
    '--inline must clear the 11rem template, or the explicit tracks size it before the auto ones do');
  assert.ok(/grid-auto-flow:\s*column/.test(inline.body),
    '--inline must flow its tiles as columns');
});


/* A status vocabulary bigger than five needs more than five looks (#021).
 *
 * `.fdy-avatar--tone-*` and `.fdy-chip--tone-*` both carry the categorical scale; the badge,
 * the component that actually renders status, did not. A back-office document list carrying
 * ten distinct statuses in ONE column collapsed to three colours, so Approved, Closed and
 * Completed were the same green and Draft, InDeclaration and Transferred the same grey.
 *
 * All three must stay on the IDENTICAL pair of tokens, because one contrast test covers all three:
 * a badge that drifted to its own tint would be gated by a test measuring the avatar's.
 *
 * The tokens replaced a mix written in each component (v3.7.0). The mix put var() inside
 * color-mix(), which is the one shape with no fallback path, so on Safari <= 16.1 all three
 * modifiers lost their fill and their ink entirely — see test/color-mix.test.mjs. */
test('the three tone families bind the whole scale, from the same tokens (#021)', () => {
  const all = rules(css);
  const ruleFor = (sel) => all.find(r => r.selector.split(',').some(s => s.trim() === sel));

  for (const block of ['avatar', 'badge', 'chip']) {
    for (let i = 1; i <= 8; i++) {
      const r = ruleFor(`.fdy-${block}--tone-${i}`);
      assert.ok(r, `.fdy-${block}--tone-${i} must exist: a gap in the scale silently reuses a colour`);
      assert.ok(new RegExp(`background:\\s*var\\(--tone-${i}-bg\\)`).test(r.body),
        `.fdy-${block}--tone-${i} must paint --tone-${i}-bg`);
      assert.ok(new RegExp(`color:\\s*var\\(--tone-${i}-ink\\)`).test(r.body),
        `.fdy-${block}--tone-${i} must ink with --tone-${i}-ink, the half test/contrast.test.mjs measures`);
    }
  }

  /* The two edges are deliberately different tokens — the chip's is opaque over --color-border, the
     badge's is translucent over nothing — and the avatar has none. Asserted so a later tidy-up does
     not collapse them into one and move two components' borders. */
  for (let i = 1; i <= 8; i++) {
    assert.match(ruleFor(`.fdy-chip--tone-${i}`).body, new RegExp(`border-color:\\s*var\\(--tone-${i}-border\\)`),
      `.fdy-chip--tone-${i} must edge with --tone-${i}-border`);
    assert.match(ruleFor(`.fdy-badge--tone-${i}`).body, new RegExp(`border-color:\\s*var\\(--tone-${i}-border-soft\\)`),
      `.fdy-badge--tone-${i} must edge with --tone-${i}-border-soft`);
    assert.doesNotMatch(ruleFor(`.fdy-avatar--tone-${i}`).body, /border/,
      `.fdy-avatar--tone-${i} must not draw a border; the group ring is the avatar's only edge`);
  }
});


/* `.fdy-badge--outline` is the unfilled neutral badge, and COMPONENTS.md says so, which is what this
 * guard is here to keep true. The bare `.fdy-badge` is the filled neutral since 4.0.0 (#145):
 * `--color-text` on `--color-surface-3`, a pair test/contrast.test.mjs already asserts as body text.
 *
 * Dropping the fill is what makes the ink load-bearing: it is read against whatever surface the
 * badge happens to sit on, so it owes AA on all three, and only `--color-text-muted` is asserted
 * that way in test/contrast.test.mjs (7.46:1 light, 7.28:1 dark on --color-surface; 6.54 / 5.46 on
 * surface-3). `--color-text-subtle` is asserted at the 3:1 UI threshold on surface-2 and -3, so
 * swapping one for the other is a one-word edit that looks like a tidy-up and quietly puts the
 * kit's documented neutral status under AA. That is the 3.7.0 lesson, where a green suite shipped
 * sub-AA ink because nothing in it asserted the TEXT threshold on the role being painted. */
test('the neutral status badge stays unfilled and keeps an ink gated as text', () => {
  const r = rules(css).find(x => x.selector.split(',').some(s => s.trim() === '.fdy-badge--outline'));
  assert.ok(r, '.fdy-badge--outline must exist: COMPONENTS.md sends neutral status to it');
  assert.match(r.body, /background:\s*transparent/,
    'outline is the badge with no fill; giving it one makes it a neutral tint nobody measured');
  assert.match(r.body, /color:\s*var\(--color-text-muted\)/,
    'the ink of an unfilled badge lands on the page surface, so it must be the role contrast.test.mjs asserts at 4.5:1 on all three surfaces');
});


/* The ring for a grouped control lives on the GROUP (#024, withdrawn).
 *
 * `.fdy-input-group:focus-within` carries the border and the 3px ring, and
 * `.fdy-input-group .fdy-input:focus` deliberately clears the inner input so the
 * two do not nest. An audit that measured the INPUT concluded there was no focus
 * indicator, and a fix was written and reverted. This pins the arrangement so the
 * next reader finds the answer instead of the same wrong conclusion. */
test('a grouped input wears its focus ring on the group (#024)', () => {
  const all = rules(css);
  const group = all.find(r =>
    r.selector.split(',').some(sel => sel.trim() === '.fdy-input-group:focus-within'));
  assert.ok(group && /box-shadow:[^;]*0 0 0 3px/.test(group.body),
    '.fdy-input-group:focus-within must carry the focus ring for the whole control');
  const inner = all.find(r =>
    r.selector.split(',').some(sel => sel.trim() === '.fdy-input-group .fdy-input:focus'));
  assert.ok(inner && /box-shadow:\s*none/.test(inner.body),
    'the inner input must NOT also ring, or a grouped control paints two rings');
});

/* Zebra striping lands on the same specificity as hover and as selection — all three are one class
 * plus two element names plus one pseudo/attribute, (0,2,2) — so SOURCE ORDER is the whole contract.
 * A stripe rule written after `:hover` wins on every even row, and hover stops existing there: the
 * row the pointer is on looks identical to the one below it. Nothing about the declarations looks
 * wrong when that happens, which is why it is guarded here rather than left to review.
 *
 * The colour is the second half of the same idea. Hover paints a full surface step, so a stripe
 * painted with the SAME token is invisible under the pointer for the opposite reason. */
test('striping never outranks the states painted over it', () => {
  const all = rules(css);
  const at = (predicate) => all.findIndex(predicate);

  const stripe = at(r => r.selector === '.fdy-table--striped tbody tr:nth-child(even)');
  const hover = at(r => r.selector === '.fdy-table tbody tr:hover');
  const selected = at(r => r.selector.includes('.fdy-table tbody tr[aria-selected="true"]'));

  assert.notEqual(stripe, -1, '.fdy-table--striped must exist');
  assert.notEqual(hover, -1, 'the hover rule must exist');
  assert.notEqual(selected, -1, 'the selected-row rule must exist');

  assert.ok(stripe < hover, 'the stripe must be declared BEFORE :hover, or hover cannot be seen on an even row');
  assert.ok(stripe < selected, 'the stripe must be declared BEFORE [aria-selected], or a selected even row reads as unselected');
});

test('the stripe is not the colour hover paints', () => {
  const stripe = rules(css).find(r => r.selector === '.fdy-table--striped tbody tr:nth-child(even)');
  const hover = rules(css).find(r => r.selector === '.fdy-table tbody tr:hover');

  // Hover is the full step; the stripe must be a mix, not that same token standing alone.
  assert.match(hover.body, /var\(--color-surface-2\)/);
  assert.doesNotMatch(stripe.body, /background:\s*var\(--color-surface-2\)\s*;?$/,
    'a stripe painted in the hover colour makes hover invisible on every second row');
  /* It was a color-mix() of the two surfaces until v3.7.0. It cannot be: this is a CUSTOM
     PROPERTY, and the `background` that reads it carries var(), so on Safari <= 16.1 the
     declaration failed at computed-value time and the stripe vanished — with no preceding line to
     catch it, because that path never consults one. The fraction now lives in the token, measured
     against the mix it replaces (see tokens/tokens.json and test/color-mix.test.mjs). */
  assert.match(stripe.body, /var\(--color-surface-stripe\)/,
    'the stripe is a fraction of a surface step, carried by its own semantic token');
  // Tier-3 override reaches it through the var() FALLBACK, never as a declaration of its own —
  // a custom property set on the element would outrank a host's :root override.
  assert.match(stripe.body, /var\(--fdy-table-stripe,/, 'the stripe must be overridable through its component token');
});


/* A single-column form can reach past the field cap (#055 §1).
 *
 * The kit shipped the idea and scoped it to one container: `.fdy-form-grid > .fdy-field` released
 * the 22rem cap, and `.fdy-field--full` only spanned the row. But .fdy-form-grid is
 * `repeat(auto-fit,minmax(14rem,1fr))`, so it PAIRS FIELDS UP — right for a document header, wrong
 * for a settings pane, a login card, or a dialog at 420px, all of which are a flex column. Outside
 * a grid the modifier did not merely fail to release the cap, it did nothing at all: its only rule
 * was grid-scoped. Two consoles said it on the container instead, 23 times, and this kit's own
 * reference page said it four times as `style="max-width:none"`.
 *
 * Both halves are asserted, because both are load-bearing: the release must exist unscoped, and it
 * must come AFTER `.fdy-field` — same specificity, so source order is the whole mechanism. */
test('.fdy-field--full releases the cap outside a grid too (#055 §1)', () => {
  const all = rules(css);
  const isSel = (r, sel) => r.selector.split(',').some(s => s.trim() === sel);
  const fieldAt = all.findIndex(r => isSel(r, '.fdy-field'));
  const fullAt = all.findIndex(r => isSel(r, '.fdy-field--full'));

  assert.ok(fieldAt !== -1, '.fdy-field must still carry the cap this modifier releases');
  assert.ok(fullAt !== -1,
    '.fdy-field--full must have a rule of its own; grid-scoped only means a flex column cannot say it');
  assert.match(all[fullAt].body, /max-width:\s*none/,
    '.fdy-field--full must release the width cap, not only span a grid row');
  assert.ok(fullAt > fieldAt,
    'both are one class deep, so only source order decides: --full must come after .fdy-field');

  /* The grid keeps its own concern. Merging the two would make `--full` mean "span" everywhere,
     which is meaningless outside a grid and would be a silent no-op there. */
  const grid = all.find(r => isSel(r, '.fdy-form-grid>.fdy-field--full'));
  assert.ok(grid && /grid-column/.test(grid.body),
    '.fdy-form-grid>.fdy-field--full still owns the row span');
});


/* The app shell contains its own scrolling (#055 §2).
 *
 * `.fdy-app__content` is a column flex container AND a flex item. It had `min-width:0` and not
 * `min-height:0` — but in a column it is the BLOCK axis that traps overflow: a flex item's automatic
 * minimum size is its content, so a consumer who pins the shell to the viewport and scrolls
 * `.fdy-app__main` gets the shell pushed open instead. The topbar is the same story: a flex item
 * with no `flex`, so content that wraps past `min-height` can be squeezed. Both consoles wrote both
 * rules into their own app.css, independently, before their fifth screen. */
test('the shell column can contain a scrolling child (#055 §2)', () => {
  const all = rules(css);
  const one = sel => all.find(r => r.selector.split(',').some(s => s.trim() === sel));

  const content = one('.fdy-app__content');
  assert.ok(content, '.fdy-app__content rule not found, this guard is measuring nothing');
  assert.match(content.body, /min-height:\s*0/,
    '.fdy-app__content needs min-height:0 or a scrolling descendant pushes the shell open');
  assert.match(content.body, /min-width:\s*0/,
    'the inline-axis half must stay: a wide table would otherwise widen the whole shell');

  const topbar = one('.fdy-app__topbar');
  assert.ok(topbar && /flex:\s*none/.test(topbar.body),
    '.fdy-app__topbar is a flex item in that column; without flex:none it can be squeezed');

  /* And the width both consoles overrode is a knob now, not a constant. */
  const sidebar = one('.fdy-app__sidebar');
  assert.ok(sidebar && /width:\s*var\(--fdy-app-sidebar-w,\s*15\.5rem\)/.test(sidebar.body),
    '.fdy-app__sidebar width must be settable, or every app overrides the rule that transitions it');
});

/* `visibility` tidak boleh ditransisikan sebagai properti beranimasi, di mana pun.
 *
 * Mentransisikannya membuat Safari kadang tidak pernah menjalankan fade `opacity` yang menyertainya
 * pada arah visible -> hidden. Elemen yang seharusnya menghilang TINGGAL TERCAT: diukur di iPhone 7
 * pada `.fdy-app__backdrop`, yang melaporkan `opacity=1 visibility=visible` padahal `--nav-open`
 * sudah lepas dan `pointer-events` sudah `none`. Layarnya gelap sampai halaman dimuat ulang.
 *
 * Penjaga ini statis dan bukan uji peramban, dan itu disengaja: Chromium menjalankan transisi itu
 * dengan benar, jadi tak satu pun dari 206 uji peramban kit ini akan pernah melihatnya. Pola yang
 * sah adalah JEDA, `visibility 0s linear <durasi>`, yang mengganti nilainya secara diskret. */
test('no shipped rule transitions visibility as an animatable property', () => {
  const berdurasi = /visibility\s+(?!0s\b)(var\(--dur[^)]*\)|[\d.]+m?s)/g;
  for (const berkas of ['dist/freeday.css', 'dist/freeday.bundle.css']) {
    const css = readFileSync(new URL(`../${berkas}`, import.meta.url), 'utf8');
    const temuan = [...css.matchAll(berdurasi)].map((m) => m[0]);
    assert.deepEqual(temuan, [],
      `${berkas}: visibility harus dijeda (visibility 0s linear <durasi>), bukan ditransisikan. `
        + `Safari membiarkan elemennya tercat saat visible -> hidden.`);
  }
});

/* Setiap transisi yang juga menggerbangi `pointer-events` wajib dinetralkan di bawah
 * `prefers-reduced-motion: reduce`.
 *
 * Bukan soal selera gerak. WebKit memaksa durasi transisi ke 0.000001s ketika Reduce Motion
 * menyala, dan pada durasi itu transisinya tidak pernah berjalan: propertinya tersangkut di nilai
 * AWAL. Diukur di iPhone 7 pada `.fdy-app__backdrop`, tiga detik sesudah drawer terbuka dengan
 * kelas `--nav-open` sudah terpasang di setiap sampel: `opacity` diam di 0 dan `visibility` diam
 * di `hidden`, sementara `pointer-events` sudah `auto`. Yang tersisa adalah scrim tak terlihat yang
 * tetap menangkap tap, jadi ketukan pertama pengguna hilang. Setelan itu dimatikan, deret yang sama
 * berjalan 0.87 lalu 1.00.
 *
 * Aturan yang hanya memindahkan warna atau bayangan boleh tersangkut tanpa akibat. Yang
 * menggerbangi `pointer-events` tidak: ia menentukan apakah jari pengguna sampai ke tujuannya. */
test('a transition that gates pointer-events is neutralised under reduced motion', () => {
  const css = readFileSync(new URL('../dist/freeday.bundle.css', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  /* Selektor PERSIS, bukan nama elemennya. Versi pertama penjaga ini hanya menuntut nama elemen
     muncul di suatu tempat di dalam blok reduced-motion, dan itu lolos untuk perbaikan yang tidak
     pernah bisa bekerja: `.fdy-app__backdrop` sendirian berspesifisitas (0,1,0) dan kalah dari
     `.fdy-app--nav-open .fdy-app__backdrop` (0,2,0), sehingga penetralannya mati justru saat
     drawer terbuka. Diukur dengan reduced motion diemulasi: tertutup `none`, terbuka
     `opacity 1e-06s`. Menuntut selektor yang sama persis membuat spesifisitasnya terjaga oleh
     konstruksi, bukan oleh kehati-hatian penulisnya. */
  const rapikan = (sel) => sel.trim().replace(/\s+/g, ' ');

  const gerbang = new Set();
  for (const m of css.matchAll(/([^{}]*)\{([^}]*)\}/g)) {
    const body = m[2];
    if (!body.includes('transition') || !body.includes('pointer-events')) continue;
    for (const sel of m[1].split(',')) {
      const s2 = rapikan(sel);
      if (s2.includes('.fdy-')) gerbang.add(s2);
    }
  }

  const netral = new Set();
  for (const m of css.matchAll(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{/g)) {
    let i2 = m.index + m[0].length, d = 1, j2 = i2;
    while (d > 0 && j2 < css.length) { if (css[j2] === '{') d += 1; else if (css[j2] === '}') d -= 1; j2 += 1; }
    for (const r of css.slice(i2, j2 - 1).matchAll(/([^{}]*)\{([^}]*)\}/g)) {
      if (!/transition\s*:\s*none/.test(r[2])) continue;
      for (const sel of r[1].split(',')) netral.add(rapikan(sel));
    }
  }

  const bolong = [...gerbang].filter((s2) => !netral.has(s2));
  assert.deepEqual(bolong, [],
    'selektor ini mendeklarasikan transisi sambil mengatur pointer-events dan TIDAK punya '
      + `pasangan selektor yang sama persis di dalam blok prefers-reduced-motion: ${bolong.join(' | ')}. `
      + 'WebKit memaksa durasinya ke nol di sana dan propertinya tersangkut, menyisakan elemen tak '
      + 'terlihat yang menangkap tap. Pasangan dengan selektor yang lebih lemah tidak cukup: ia '
      + 'kalah justru pada keadaan yang penting.');
});

/* Reduce Motion menetralkan SETIAP transisi, dan penjaga ini yang memastikan aturannya tidak
 * pernah hilang diam-diam.
 *
 * Penjaga di atas memeriksa satu kelas selektor saja, dan dua kali ia hijau untuk kit yang masih
 * punya ranjau: scrim drawer lolos lewat spesifisitas, centang checkbox lolos karena ia tidak
 * menyentuh `pointer-events` sama sekali. Yang menutup kelas ini bukan daftar yang dipelihara
 * tangan melainkan satu aturan menyeluruh; sembilan dari lima puluh enam selektor yang
 * mentransisikan sesuatu pernah dinetralkan, dan empat puluh delapan sisanya menunggu.
 *
 * `transition:none`, BUKAN durasi mungil: `transition-duration:0.01ms` yang beredar sebagai reset
 * aksesibilitas adalah persis bentuk yang menyangkut di WebKit. */
test('reduced motion neutralises every transition, not a hand-kept list', () => {
  for (const berkas of ['dist/freeday.css', 'dist/freeday.bundle.css']) {
    const css = readFileSync(new URL(`../${berkas}`, import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const menyeluruh = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*\*\s*,\s*\*::before\s*,\s*\*::after\s*\{[^}]*transition\s*:\s*none\s*!important/;
    assert.ok(menyeluruh.test(css),
      `${berkas}: aturan menyeluruh hilang. Tanpa ia, setiap transisi baru adalah ranjau: WebKit `
        + 'menjepit durasinya ke nol di bawah Reduce Motion dan propertinya tersangkut di nilai awal.');
    /* `0?\.0*1` dan BUKAN `0\.0*1`: berkas ini sendiri pernah membawa `.001ms` tanpa nol di depan,
       dan versi pertama penjaga ini melewatkannya persis karena itu. Blok lamanya juga memuat
       `animation-duration`, yang `!important`-nya mengalahkan `animation-duration:2s` milik
       `.fdy-spinner` dan `animation:none` milik `.fdy-skeleton` dan `.fdy-progress`, sehingga
       ketiga perlakuan bernuansa kit tidak pernah bekerja. Jadi keduanya diperiksa. */
    const mungil = /@media\s*\(prefers-reduced-motion:\s*reduce\)[^@]*(transition|animation)-duration\s*:\s*0?\.0*[1-9]\d*m?s/;
    assert.ok(!mungil.test(css),
      `${berkas}: durasi mungil di bawah reduced motion adalah bentuk yang menyangkut, bukan obatnya, `
        + 'dan sebagai `!important` pada `*` ia juga mengalahkan perlakuan bernuansa kit sendiri.');
  }
});

/* `--danger` is the tone word across the kit (btn, alert, badge, toast); `--error` the field state.
 * Help text is where an author reaches for either, and a guessed `fdy-help--danger` that matched
 * nothing rendered a warning in plain grey, silently (CATATAN-FREEDAY §11). The alias must be the
 * SAME rule, or one of the two drifts the day someone retunes the other. */
test('fdy-help--danger is the same rule as fdy-help--error', () => {
  const rule = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].find(m => m[1].split(',').map(s => s.trim()).includes('.fdy-help--error'));
  assert.ok(rule, 'no rule selects .fdy-help--error');
  assert.ok(rule[1].split(',').map(s => s.trim()).includes('.fdy-help--danger'),
    `.fdy-help--danger is not in the .fdy-help--error rule: "${rule[1].trim()}"`);
});

/* COMPONENTS.md promises that a plain <ul>/<ol> keeps native bullets and indent, which holds only
 * because nothing in the kit resets a list it does not own (CATATAN-FREEDAY §12). A global reset
 * would break every app relying on that promise without one failing test anywhere, so this is it. */
test('no unscoped rule resets ul / ol / li', () => {
  const bare = /^(?::where\(|:is\()?\s*(ul|ol|li|menu)\b/;
  const offenders = [];
  for (const [label, src] of [['base.css', base], ['freeday.css', css]]) {
    const flat = src.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of flat.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if (!/list-style|padding|margin/.test(m[2])) continue;
      for (const sel of m[1].split(',').map(s => s.trim())) if (bare.test(sel)) offenders.push(`${label}: ${sel}`);
    }
  }
  assert.deepEqual(offenders, [], 'these strip lists the app wrote:\n' + offenders.join('\n'));
});

/* A scrolling flex item with a zero or percentage basis collapses wherever that basis is read as 0.
 * `flex:1` is `1 1 0%`; inside a column container that has only a max-height, the percentage
 * resolves against an indefinite height, which current engines read as `content` and older WebKit
 * read as 0. Every FdyModal on an iPhone 7 showed a 40px body with its form overflowing inside it
 * (CATATAN-FREEDAY §16). So a rule that makes a scroll region (min-height:0 + overflow) out of a
 * flex item must use an `auto` basis, unless its container has a definite height, listed here. */
test('a scrolling flex item never takes a zero or percentage basis it could collapse on', () => {
  const DEFINITE = new Map([
    ['.fdy-drawer__body', '.fdy-drawer has height:100vh/100dvh, so its basis resolves against a definite height'],
    ['.fdy-nav', 'lives in .fdy-app__sidebar (height:100vh/100dvh) or a drawer, both definite'],
  ]);
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const offenders = [];
  for (const m of flat.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const body = m[2];
    if (!/min-height:0\b/.test(body) || !/overflow(-y)?:(auto|scroll)/.test(body)) continue;
    const flex = (body.match(/(?:^|;)flex:([^;]+)/) || [])[1];
    const basis = (body.match(/flex-basis:([^;]+)/) || [])[1];
    const zeroish = (flex !== undefined && /^\s*\d+(\s+\d+)?\s*$/.test(flex)) || (flex !== undefined && /\s(0|0%|[\d.]+%)\s*$/.test(flex))
      || (basis !== undefined && /^(0|[\d.]+%)/.test(basis.trim()));
    if (!zeroish) continue;
    for (const sel of m[1].split(',').map(s => s.trim())) if (!DEFINITE.has(sel)) offenders.push(`${sel} { flex:${flex ?? ''} flex-basis:${basis ?? ''} }`);
  }
  assert.deepEqual(offenders, [], 'give these an auto basis (`flex:1 1 auto`), or list the definite container:\n' + offenders.join('\n'));
});

/* 100vh on iOS Safari is the large viewport, measured as if the toolbar were gone, so a dialog or a
 * panel sized by it runs under the toolbar. Each height-bearing 100vh is followed by a 100dvh in the
 * same rule; an engine without dvh keeps the first. Exempt: a page minimum, where dvh would make the
 * page jump every time the toolbar collapses. */
test('every 100vh that sizes a box has a 100dvh after it', () => {
  const EXEMPT = new Map([['.fdy-app', 'min-height of the page itself; dvh would resize the page as the toolbar moves']]);
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const offenders = [];
  for (const m of flat.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    for (const d of m[2].matchAll(/((?:max-|min-)?height):([^;]*100vh[^;]*)/g)) {
      const prop = d[1];
      const partner = new RegExp(`${prop}:[^;]*100dvh`).test(m[2].slice(d.index));
      const sel = m[1].trim();
      if (!partner && !EXEMPT.has(sel)) offenders.push(`${sel} { ${prop}:${d[2]} }`);
    }
  }
  assert.deepEqual(offenders, [], offenders.join('\n'));
});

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
