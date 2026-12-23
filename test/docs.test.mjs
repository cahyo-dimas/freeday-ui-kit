import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Script } from 'node:vm';

/* Drift guard for the agent-facing docs.
 *
 * COMPONENTS.md is read as an API contract, by people and by coding agents that have no other
 * source of truth for what exists. A class named there that the CSS never defines is worse than a
 * missing entry: it invites markup that silently does nothing. Same for the reference screen, which
 * gets copied wholesale.
 *
 * Scope, deliberately narrow: it verifies fully-written class names (`.fdy-x` in prose,
 * `class="fdy-x"` in HTML). Bare part/modifier shorthand (`__body`, `--ghost`) carries no block
 * context and is not resolvable mechanically, so it is not checked. */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');

/* Block classes that are structural hooks only: the kit's own reference markup puts them on the
 * wrapper element, but no CSS rule and no enhancer targets them (their __elements carry the styling).
 * Documenting them keeps our markup identical to the live docs. If one ever gains a rule, drop it
 * from here, the guard should then verify it for real. */
const STRUCTURAL_HOOKS = new Set(['fdy-pagination']);

/** Every class the kit actually defines: CSS selectors + classes the enhancers query or set. */
const knownClasses = () => {
  const found = new Set(STRUCTURAL_HOOKS);
  for (const m of read('dist/freeday.css').matchAll(/\.(fdy-[a-zA-Z0-9_-]+)/g)) found.add(m[1]);
  for (const f of readdirSync(join(root, 'src')).filter(f => f.endsWith('.js'))) {
    for (const m of read(`src/${f}`).matchAll(/(fdy-[a-zA-Z0-9_-]+)/g)) found.add(m[1]);
  }
  return found;
};

/** The fields of `FdyTableColumn<T>`, the contract two guards below read from opposite ends. */
const columnContractProps = () => {
  const body = read('adapters/core/table-model.d.ts')
    .match(/export interface FdyTableColumn<T>\s*\{([\s\S]*?)\n\}/)[1];
  const props = [...body.matchAll(/^\s{2}([a-zA-Z]+)\??:/gm)].map(m => m[1]);
  assert.ok(props.length >= 10, `parsed only ${props.length} contract props, the interface moved`);
  return props;
};

/** `-N` is the docs' placeholder for a numbered scale (`--tone-N`); check the first real member. */
const resolvePlaceholder = c => c.replace(/-N$/, '-1');

/** Class names written out in full in a Markdown doc: `.fdy-card__title`. */
const classesInMarkdown = src =>
  [...src.matchAll(/(?<![\w-])\.(fdy-[a-zA-Z0-9_-]+)/g)].map(m => resolvePlaceholder(m[1]));

/** Class names inside class="…" attributes in an HTML doc. */
const classesInHtml = src =>
  [...src.matchAll(/class="([^"]*)"/g)]
    .flatMap(m => m[1].split(/\s+/))
    .filter(c => c.startsWith('fdy-'));

/** The vanilla page of every identity preset, found by folder so the next preset joins on its own. */
const PRESET_PAGES = readdirSync(join(root, 'presets'), { withFileTypes: true }).filter((d) => d.isDirectory())
  .map((d) => `presets/${d.name}/index.html`);

const DOCS = [
  ['COMPONENTS.md', classesInMarkdown],
  ['USAGE.md', classesInMarkdown],
  ['docs/agent-onboarding.md', classesInMarkdown],
  ['docs/screen-states.md', classesInMarkdown],
  ['docs/reference-screen.html', classesInHtml],
  ...PRESET_PAGES.map((p) => [p, classesInHtml]),
];

for (const [file, extract] of DOCS) {
  test(`${file}: every fdy- class it names exists in the kit`, () => {
    const known = knownClasses();
    const used = [...new Set(extract(read(file)))];
    const missing = used.filter(c => !known.has(c));
    assert.deepEqual(missing, [], `not defined by the kit: ${missing.join(', ')}`);
    assert.ok(used.length > 0, 'extraction found no classes at all, the regex or the file changed');
  });
}

test('COMPONENTS.md covers every component stylesheet', () => {
  const doc = read('COMPONENTS.md');
  const files = readdirSync(join(root, 'src/components')).filter(f => f.endsWith('.css'));
  /* One representative class per stylesheet must appear in the reference: the block class named
   * after the file, or a documented alias for the ones whose file name is not a class. */
  const alias = {
    'app-shell': 'fdy-app', selection: 'fdy-check', 'description-list': 'fdy-dl',
    composition: 'fdy-page', breakpoints: 'fdy-hide-below', 'form-grid': 'fdy-form-grid',
    'file-upload': 'fdy-dropzone', datetimepicker: 'fdy-datetimepicker', cfl: 'fdy-cfl__row',
    combo: 'fdy-combo', chart: 'fdy-donut', states: 'fdy-state', table: 'fdy-table',
    button: 'fdy-btn',
  };
  const missing = files
    .map(f => f.replace(/\.css$/, ''))
    .filter(name => !doc.includes(alias[name] ?? `fdy-${name}`));
  assert.deepEqual(missing, [], `component stylesheets absent from COMPONENTS.md: ${missing.join(', ')}`);
});

test('breakpoints: nav mirrors the shell switch in app-shell.css', async () => {
  const { breakpoints } = await import('../tokens/breakpoints.mjs');
  const css = read('src/components/app-shell.css');
  /* The shell hard-wires its own switch; `nav` exists so consumers stop copying the number.
   * If the CSS ever moves, this fails instead of drifting silently. */
  const min = css.match(/@media \(min-width:\s*(\d+)px\)/);
  const max = css.match(/@media \(max-width:\s*(\d+)px\)/);
  assert.ok(min && max, 'app-shell.css should carry both shell media queries');
  assert.equal(breakpoints.nav, Number(min[1]), 'breakpoints.nav must equal the min-width switch');
  assert.equal(Number(max[1]), breakpoints.nav - 1, 'the max-width query must be nav - 1');
});

test('breakpoints: filterbar mirrors the stacking query in filterbar.css (#058 §1)', async () => {
  const { breakpoints } = await import('../tokens/breakpoints.mjs');
  const css = read('src/components/filterbar.css');
  /* Same contract as `nav` above, for the same reason: the bar hard-wires its own width, and an app
     rule that has to fire with the stack can only match it by reading this number. It is 640 and not
     `sm` on purpose; the day someone retunes the stylesheet, this fails instead of leaving every
     consuming app aligned to a width the kit no longer uses. Comments stripped first — the header
     explains the number in prose and would otherwise be matched as the rule. */
  const stack = css.replace(/\/\*[\s\S]*?\*\//g, ' ').match(/@media \(max-width:\s*([\d.]+)px\)/);
  assert.ok(stack, 'filterbar.css should carry its stacking media query');
  assert.equal(breakpoints.filterbar, Number(stack[1]), 'breakpoints.filterbar must equal the stacking width');
});

/* The shipped @custom-media sheet must state the SAME widths the kit's own stylesheets do (#058 §2).
 *
 * It is generated from tokens/breakpoints.mjs, so it cannot drift from the JS half by construction;
 * what it CAN drift from is the CSS the numbers describe, since breakpoints.css is hand-written
 * literals by necessity. A consumer aligning to `--fdy-below-sm` is trusting that it means the same
 * thing as `.fdy-hide-below-sm`, and nothing but this checks that it does. */
test('media: the custom-media sheet agrees with the utilities it describes', () => {
  const media = read('dist/freeday.media.css');
  const utils = read('src/components/breakpoints.css');
  const queries = [...utils.matchAll(/@media \((max|min)-width:\s*([\d.]+)px\)\{\.fdy-hide-(below|above)-(sm|md|lg)/g)];
  assert.ok(queries.length >= 6, 'parsed too few utility queries from breakpoints.css');
  for (const [, dir, px, , step] of queries) {
    /* hide-above-X hides AT X and up, so it is the same min-width as --fdy-from-X. */
    const name = dir === 'max' ? `--fdy-below-${step}` : `--fdy-from-${step}`;
    assert.ok(media.includes(`@custom-media ${name} (${dir}-width: ${px}px);`),
      `${name} must be (${dir}-width: ${px}px) to match .fdy-hide-*-${step}`);
  }
  /* And the two that are not ramp steps, each against the stylesheet that hard-wires it. */
  const shell = read('src/components/app-shell.css').match(/@media \(max-width:\s*(\d+)px\)/);
  assert.ok(media.includes(`@custom-media --fdy-nav-drawer (max-width: ${shell[1]}px);`),
    '--fdy-nav-drawer must match the shell drawer query');
  const stack = read('src/components/filterbar.css').replace(/\/\*[\s\S]*?\*\//g, ' ').match(/@media \(max-width:\s*([\d.]+)px\)/);
  assert.ok(media.includes(`@custom-media --fdy-filterbar-stacked (max-width: ${stack[1]}px);`),
    '--fdy-filterbar-stacked must match the filter bar stacking query');
});

/* The typed wrappers are English, and now the suite says so.
 *
 * COMPONENTS.md's language caveat draws one line: the vanilla ENHANCERS write Indonesian, the
 * Vue/React/Blazor components are English throughout. That is the sentence an English app adopts the
 * wrappers on, and `FdyCfl` broke it in nine strings, `FdyCascade` in two and `FdyAutocomplete` in
 * one, none of which a reader of the docs could have predicted (#009, from a consuming app that
 * rendered its forms and read them).
 *
 * Matched by WORD, not by a list of components, so a new adapter is covered the day it lands.
 * Blazor is included even though it was the stack that had it right; the guard is about the
 * promise, not about who broke it.
 */
/* The ENHANCERS need this guard for a reason that OUTLIVED the language question.
 *
 * Until 2.0.0 the enhancers defaulted to Indonesian, and this guard existed because both promises,
 * an Indonesian raw path and an English Blazor one, which reaches these same enhancers through
 * `FreedayBlazor.initAll`, could only hold if every string was overridable. The default is English
 * now and that tension is gone, but the invariant is not: a string written straight into the DOM is
 * unreachable from outside whatever language it is in, and the next app to need Indonesian back
 * (`data-fdy-text-*`) can only have it where this holds.
 *
 * So the invariant is placement: a user-facing string lives in that file's `TEXT` table, which
 * `textOf()` reads through, and nowhere else. A literal written straight into a `textContent` or an
 * `aria-label` further down is unreachable from outside and fails here.
 *
 * This is #013 §2 and #015's "still open", and it is scoped by SINK rather than by a word list,
 * #015's lesson was that a word list cannot see `pencarian` behind `\bcari\b`, and a second list
 * would have the same hole one affix over. */
test('an enhancer string is overridable, not hard-coded (#016)', () => {
  /* Inverted in 2.2.0, and the rewrite is the point. The old form looked for the LINE that writes
     to the DOM (`.textContent =`, `setAttribute('aria-label'`, `.placeholder =`) and read the
     literals on it. Every string that reaches the DOM through a helper was therefore invisible:
     `navButton('‹', 'Previous month', fn)` writes the label inside `navButton`, where the value is
     a variable, and the line holding the prose writes nothing. That hid ten datepicker labels, the
     timepicker's, the cascade's two defaults, the table's `Min`/`Maks` filter placeholders — and
     `Seri 1`, an Indonesian legend label still shipping three months after 2.0.0 turned the
     enhancers English, which the language guard missed for the same reason.

     So it now reads every string literal in the file and asks the opposite question: is this
     PROSE, and if so, is it in the TEXT table? Non-prose is dropped by shape (selectors, CSS
     custom properties, kebab keys, camelCase identifiers, URLs, code fragments) and by one small
     vocabulary of DOM tokens no translator would ever be handed. */
  const KEY_TOKENS = new Set([
    'DOMContentLoaded', 'Escape', 'Tab', 'Enter', 'Backspace', 'Home', 'End',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown',
    'UL', 'LI', 'Shift', 'Control', 'Alt', 'Meta', 'Space',
  ]);
  /* Units, deliberately: `B`/`KB`/`MB` are symbols rather than words, they read the same in the
     languages this kit is used in, and making them overridable would mean threading the root
     element through a pure formatter for no reader's benefit. */
  const ALLOWED = new Set([' B', ' KB', ' MB', 'deg ']);

  const isProse = s => {
    const v = s.trim();
    if (!/[A-Za-z]{2,}/.test(v)) return false;
    if (ALLOWED.has(s) || KEY_TOKENS.has(v)) return false;
    if (/^(--|\.|\[|:|#|&|<|\/|data-|aria-|fdy-|http)/.test(v)) return false;
    if (/[;=()<>{}[\]]/.test(v)) return false;          // code fragments the matcher walked into
    if (/^-?[a-z][a-z0-9-]*$/.test(v)) return false;     // kebab keys, id fragments, Intl options
    if (/^[a-z][a-z0-9-]*(\s*,\s*[a-z][a-z0-9-]*)+$/.test(v)) return false; // selector lists
    if (/^\d/.test(v)) return false;
    if (/^[a-z]+([A-Z][a-z0-9]*)+$/.test(v)) return false; // camelCase identifiers
    if (/^[A-Z][a-z0-9]+([A-Z][a-z0-9]*)+$/.test(v)) return false; // PascalCase: window.Freeday* namespaces
    if (/^[a-z]{2}(-[A-Z]{2})?$/.test(v)) return false;  // locale tags
    if (/^[\w.]+[.#][\w.-]+$/.test(v)) return false;     // 'table.fdy-table'
    if (v === 'use strict') return false;
    return true;
  };

  const offenders = [];
  for (const file of readdirSync(join(root, 'src')).filter(f => /^freeday-.*\.js$/.test(f))) {
    const src = read(`src/${file}`);
    const open = src.indexOf('var TEXT = {');
    const close = open === -1 ? -1 : src.indexOf('};', open);
    const inTable = new Set();
    if (open !== -1) {
      for (const m of src.slice(open, close).matchAll(/(\w+):\s*'([^']*)'/g)) inTable.add(m[2]);
    }
    /* Comments are stripped whole, not by line shape: an apostrophe inside prose ("the owner's
       business") opens a string literal for any line-based matcher. */
    /* console.warn text, and the message of a thrown Error, go to a developer's devtools, never
       into the DOM, so no reader of the page could be handed them to translate. Stripped like
       comments; `\);\s*$` ends the call. */
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '')
      .replace(/console\.warn\([\s\S]*?\);[ \t]*$/gm, '')
      .replace(/throw new \w*Error\([\s\S]*?\);[ \t]*$/gm, '');
    let offset = 0;
    for (const line of code.split('\n')) {
      const at = offset;
      offset += line.length + 1;
      if (open !== -1 && at > open && at < close) continue;
      for (const m of line.matchAll(/'(?:[^'\\\n]|\\.)*'/g)) {
        const text = m[0].slice(1, -1);
        if (!isProse(text) || inTable.has(text)) continue;
        offenders.push(`src/${file}  ${text}`);
      }
    }
  }

  assert.deepEqual(offenders, [],
    'these go straight into the DOM and no consumer can change them, move them into TEXT and read with textOf():\n' +
    offenders.join('\n'));
});

test('every path speaks English (#009, and #006 from 2.0.0)', () => {
  /* Unambiguous Indonesian only. No `data` (English too), no `di`/`ke` (substrings of everything),
     a guard that cries wolf gets an exemption list, and an exemption list is how this came back. */
  /* Roots, not whole words. The first version of this guard listed `cari` with a \b on each
     side and sailed straight past `Buka pencarian`, the CFL trigger's aria-label, and the one
     string a screen-reader user meets FIRST on every picker in the app. Indonesian derives by
     affix (peN-, -an, meN-, di-), so a word-boundary list will always miss the derived forms. */
  const INDONESIAN = /\b(pilih|memilih|pilihan|tutup|batal|simpan|hapus|cari|pencarian|mencari|buka|membuka|memuat|muat|hasil|klik|baris|semua|dipilih|kolom|tidak|sebelumnya|berikutnya|menampilkan|tanggal|bulan|tahun|halaman|kembali|tambah|ubah)\b/i;
  const offenders = [];
  const scan = (dir, filePattern, skipComments) => {
    for (const file of readdirSync(join(root, dir))) {
      if (!filePattern.test(file)) continue;
      const src = read(`${dir}/${file}`);
      src.split('\n').forEach((line, i) => {
        /* The enhancers carry long prose comments, including ones that QUOTE the Indonesian a
           migrating app puts back through data-fdy-text-*. Explaining the hatch must not read as
           using it. */
        if (skipComments && /^\s*(\*|\/\/|\/\*)/.test(line)) return;
        // String literals and template text only, a URL or an identifier is not a user-visible string.
        for (const m of line.matchAll(/'([^']{2,60})'|"([^"]{2,60})"|>([^<>{}]{2,60})</g)) {
          const text = m[1] ?? m[2] ?? m[3];
          if (INDONESIAN.test(text)) offenders.push(`${dir}/${file}:${i + 1}  ${text.trim()}`);
        }
      });
    }
  };

  for (const dir of ['adapters/vue/components', 'adapters/react/components', 'adapters/blazor']) {
    scan(dir, /\.(vue|tsx|razor|cs)$/, false);
  }
  /* The enhancers joined this promise in 2.0.0. Before that they were deliberately Indonesian, and
     an app mixing the two paths, which a Blazor app does by construction, since
     FreedayBlazor.initAll runs every enhancer, read as two products. */
  scan('src', /^freeday-.*\.js$/, true);

  assert.deepEqual(offenders, [],
    'COMPONENTS.md promises English on every path, enhancers included:\n' + offenders.join('\n'));
});

test('the column contract reaches all three typed adapters (#026)', () => {
  /* `FdyTableColumn` in adapters/core/table-model.d.ts is the contract. Vue and React consume that
     file directly, so TypeScript keeps them honest; Blazor RE-DECLARES it in C#, which is a hand
     copy and therefore the one surface that can silently fall behind; #026 shipped `labelHidden`
     to Vue and React and left Blazor without it. One-directional on purpose: Blazor may hold MORE
     (Cell has no TS twin, it is a slot there), so this asserts coverage, never equality, which is
     also why it needs no exemption list. */
  const props = columnContractProps();

  const blazor = read('adapters/blazor/TableTypes.cs');
  const surface = blazor.match(/class FdyTableColumn<TRow>\s*\{([\s\S]*?)\n\}/)[1];
  const missing = props
    .map(p => p[0].toUpperCase() + p.slice(1))
    .filter(P => !new RegExp(`\\b${P}\\b\\s*\\{\\s*get;`).test(surface));

  assert.deepEqual(missing, [],
    'declared in the TS contract, absent from Blazor\'s FdyTableColumn, a Blazor app cannot ask for it:\n' +
    missing.join('\n'));
});

/* The prop surface of one typed wrapper, read from the adapter that declares it. Both parsers
 * assert they found something: a declaration that moves would otherwise turn the guard below into
 * a test that passes by comparing two empty sets. */
const vueProps = name => {
  const body = read(`adapters/vue/components/${name}.vue`).match(/defineProps<\{([\s\S]*?)\n\}>\(\)/);
  assert.ok(body, `${name}.vue: no defineProps<{...}>() found, the declaration moved`);
  const props = [...body[1].matchAll(/^  '?([\w-]+)'?\??:/gm)].map(m => m[1]);
  assert.ok(props.length > 0, `${name}.vue: parsed zero props`);
  return props;
};

const reactProps = name => {
  const body = read(`adapters/react/components/${name}.tsx`)
    .match(new RegExp(`export interface ${name}Props[^{]*\\{([\\s\\S]*?)\\n\\}`));
  assert.ok(body, `${name}.tsx: no exported ${name}Props interface found`);
  /* A quoted key, `'aria-label'`, is a real prop and was invisible to the plain \w+ form. */
  const props = [...body[1].matchAll(/^  '?([\w-]+)'?\??:/gm)].map(m => m[1]);
  assert.ok(props.length > 0, `${name}.tsx: parsed zero props`);
  return props;
};

/** Every `### Props — <FdyX>` table in COMPONENTS.md → the prop names in its first column. */
const documentedProps = md => {
  const found = new Map();
  const section = /### Props — `<(Fdy\w+)>`[\s\S]*?\| Prop \| Type \| What it does \|\n\|[^\n]*\|\n((?:\|[^\n]*\|\n)+)/g;
  for (const m of md.matchAll(section)) {
    const names = m[2].trim().split('\n')
      .flatMap(row => [...row.split('|')[1].matchAll(/`([a-zA-Z][\w-]*)\??`/g)].map(x => x[1]));
    found.set(m[1], names);
  }
  return found;
};

test('COMPONENTS.md documents the typed wrappers\' props (NEXT-UP #11)', () => {
  /* #040 was `FdyTableColumn`; this is the same failure one level up. `agent-onboarding.md` sends
     Vue, React and Blazor to the typed wrappers and calls this file closed, so a prop that appears
     only in a `.vue`/`.tsx` declaration is a prop those consumers are told does not exist. Both
     directions again: an invented row is worse than a missing one, since it invites a prop that
     does nothing. Completeness is asserted too, so a twelfth wrapper cannot ship undocumented the
     way the first eleven did. */
  const documented = documentedProps(read('COMPONENTS.md'));
  const exported = [...read('adapters/vue/index.js').matchAll(/export \{ default as (Fdy\w+) \}/g)]
    .map(m => m[1]);
  assert.ok(exported.length > 0, 'parsed no component exports from adapters/vue/index.js');
  assert.deepEqual(exported.filter(c => !documented.has(c)), [],
    'exported as a typed wrapper, with no "### Props" table in COMPONENTS.md');

  const offenders = [];
  for (const [name, names] of documented) {
    for (const p of vueProps(name)) {
      if (!names.includes(p)) offenders.push(`${name}: \`${p}\` is a Vue prop, absent from the table`);
    }
    for (const p of reactProps(name)) {
      if (!names.includes(p)) offenders.push(`${name}: \`${p}\` is a React prop, absent from the table`);
    }
    const real = new Set([...vueProps(name), ...reactProps(name)]);
    for (const d of names) {
      if (!real.has(d)) offenders.push(`${name}: \`${d}\` is documented but neither adapter declares it`);
    }
  }
  assert.deepEqual(offenders, [],
    'the typed prop surface and its documentation disagree:\n' + offenders.join('\n'));
});

test('every list of the typed wrappers names all of them', () => {
  /* `FdyAppShell` shipped in 1.54.0 as the eleventh wrapper, and three shipped documents went on
     listing ten for a whole major version — `agent-onboarding.md` managing to say both "ten" and
     "eleven" about the same set, in the same file. The list beside the count word is guarded here,
     and the count word itself is refused by the next test. Any run of six or more wrapper names is read as an enumeration and has to
     be complete. `FdyTableFooter` is excluded: it is a part of the table, documented with it, and
     never appears in these lists. */
  const typed = [...read('adapters/vue/index.js').matchAll(/export \{ default as (Fdy\w+) \}/g)]
    .map(m => m[1])
    .filter(c => c !== 'FdyTableFooter');
  assert.ok(typed.length >= 10, `parsed only ${typed.length} typed wrappers`);

  const offenders = [];
  for (const file of ['README.md', 'README.id.md', 'COMPONENTS.md', 'USAGE.md',
                      'docs/getting-started.md', 'docs/agent-onboarding.md', 'docs/integrations.md']) {
    const hits = [...read(file).matchAll(/Fdy[A-Z]\w+/g)];
    let run = [];
    const check = () => {
      const names = [...new Set(run.map(h => h[0]))].filter(n => typed.includes(n));
      /* A run introduced by "exceptions are" is a subset on purpose (the wrappers that need the root
         import), not an enumeration of all of them. */
      const isExceptionList = run.length > 0 && /exceptions? (are|is)\s*`?$/.test(read(file).slice(Math.max(0, run[0].index - 40), run[0].index));
      if (names.length >= 6 && !isExceptionList) {
        const missing = typed.filter(n => !names.includes(n));
        if (missing.length > 0) {
          offenders.push(`${file}: an enumeration of ${names.length} wrappers omits ${missing.join(', ')}`);
        }
      }
      run = [];
    };
    for (const h of hits) {
      const prev = run[run.length - 1];
      /* 250, not 120: a single entry can carry a long parenthetical of its own props, and a
         tighter gap split one list in two, hiding the very name that was missing from it. */
      if (prev !== undefined && h.index - (prev.index + prev[0].length) > 250) check();
      run.push(h);
    }
    check();
  }
  assert.deepEqual(offenders, [],
    'a wrapper that ships but is missing from a list is a wrapper consumers never reach for:\n' +
    offenders.join('\n'));
});

test('no document states how many typed wrappers there are', () => {
  /* The number kept going stale, and 3.19.0 shipped "eleven" and "thirteen" for one set in 18
     places, six of them inside the block consumers paste. The list beside it is complete and
     guarded, so the prose names no number. Eleven and up only: the words
     below that are ordinary English here. The two exemptions are the only other uses in these
     files, a count of title levels and a year-picker page. */
  const UNRELATED = /not eleven|of twelve/gi;
  const COUNT = /\b(?:eleven|twelve|thirteen|fourteen|fifteen|sixteen|(?:ke)?sebelas(?:nya)?|(?:ke)?(?:dua|tiga|empat|lima|enam) belas(?:nya)?)\b|\b1\d (?:typed |interactive )?(?:components|wrappers|komponen)\b/gi;
  const offenders = [];
  for (const file of ['README.md', 'README.id.md', 'COMPONENTS.md', 'USAGE.md',
                      'docs/getting-started.md', 'docs/agent-onboarding.md', 'docs/integrations.md']) {
    for (const m of read(file).replace(UNRELATED, '').matchAll(COUNT)) {
      offenders.push(`${file}: "${m[0]}"`);
    }
  }
  assert.deepEqual(offenders, [], 'a count of the typed wrappers in prose:\n' + offenders.join('\n'));
});

test('the list of components without a wrapper names none that has one', () => {
  /* The onboarding block told agents `timepicker` had no wrapper in the same paragraph that told
     them never to hand-write `FdyTimepicker`. */
  const wrappers = new Set([...read('adapters/vue/index.js').matchAll(/export \{ default as Fdy(\w+) \}/g)]
    .map(m => m[1].toLowerCase()));
  const list = read('docs/agent-onboarding.md')
    .match(/the \*other\* interactive components \(([^)]+)\) there is no/);
  assert.ok(list, 'the "no wrapper" sentence in agent-onboarding.md was not found');
  const names = list[1].split(',').map(n => n.replace(/\s+/g, '').toLowerCase());
  assert.ok(names.length >= 6, `parsed only ${names.length} components from that sentence`);
  assert.ok(wrappers.size >= 10, `parsed only ${wrappers.size} typed wrappers`);
  assert.deepEqual(names.filter(n => wrappers.has(n)), [],
    'listed as having no wrapper, and exported as one');
});

test('COMPONENTS.md documents the whole column contract (#040)', () => {
  /* `agent-onboarding.md` tells every consuming agent that this file is closed: "if a class is not
     in that file, it does not exist". Three of the four stacks build a table only through
     `columns`, and until #040 COMPONENTS.md named none of its ten fields, so a screen written from
     the documented route could not reach `labelHidden` and shipped `label: ''` instead: a header
     announced as nothing. Checked in BOTH directions, since a field documented here but absent
     from the type invites markup that silently does nothing, which is the worse half. */
  const props = columnContractProps();
  const table = read('COMPONENTS.md')
    .match(/\| Field \| Type \| What it does \|\n\|[^\n]*\|\n((?:\|[^\n]*\|\n)+)/);
  assert.ok(table, 'the FdyTableColumn field table is gone from COMPONENTS.md');
  const documented = [...table[1].matchAll(/^\| `([a-zA-Z]+)` \|/gm)].map(m => m[1]);

  assert.deepEqual(props.filter(p => !documented.includes(p)), [],
    'in FdyTableColumn, undocumented in COMPONENTS.md: a consumer told the file is closed cannot use it');
  assert.deepEqual(documented.filter(d => !props.includes(d)), [],
    'documented in COMPONENTS.md, absent from FdyTableColumn: it does not exist');
});

test('the picker wrappers reach Blazor too (NEXT-UP #12)', () => {
  /* Blazor wraps the ENHANCER, Vue and React re-implement the control. So every capability the
     enhancer lacked was a capability only Blazor lacked, and it showed: FdyDatepicker took six
     parameters against twenty-one Vue props, FdyAutocomplete six against eleven, FdyCascade eight
     against twelve. A Blazor page could not disable, lock or invalidate a picker at all.

     Vue is the reference surface. Exemptions are listed with their reason and are about the
     PLATFORM, never about effort — an exemption that stops being true should fail this test by
     being deleted, not be quietly extended. */
  const EXEMPT = {
    FdyDatepicker: {
      locale: 'the raw path formats through Intl from the page\'s <html lang>, which the enhancer reads',
      clearable: 'the enhancer builds no clear button; NEXT-UP #10 is where that decision lives',
      clearLabel: 'names the clear button that does not exist on this path',
      ariaLabelledby: 'the built trigger is named by `Label`, there is no second element to point at',
    },
    FdyCascade: {
      ariaLabelledby: 'the built trigger is named by `Label`, as with the datepicker',
    },
  };
  /* Vue prop -> the Blazor property that carries it, where the name is not just PascalCase. */
  const RENAMED = { modelValue: 'Value', FdyCascade: { options: 'Nodes' } };

  const offenders = [];
  for (const name of ['FdyCombo', 'FdyDatepicker', 'FdyAutocomplete', 'FdyCascade']) {
    const blazor = read(`adapters/blazor/${name}.razor.cs`);
    const exempt = EXEMPT[name] ?? {};
    for (const prop of vueProps(name)) {
      if (prop in exempt) continue;
      const expected = RENAMED[name]?.[prop] ?? RENAMED[prop] ?? prop[0].toUpperCase() + prop.slice(1);
      if (!new RegExp(`\\b${expected}\\b\\s*\\{\\s*get;`).test(blazor)) {
        offenders.push(`${name}: \`${prop}\` is a Vue prop with no Blazor \`${expected}\` parameter`);
      }
    }
  }
  assert.deepEqual(offenders, [],
    'a capability three stacks have and the fourth cannot express:\n' + offenders.join('\n'));
});

test('a hidden column label is rendered, not dropped (#026)', () => {
  /* The type surface above can be satisfied by a property nothing reads. Each of the three tables
     renders its own header, so each has to spend the flag on `.fdy-visually-hidden`: the cell looks
     empty and the column is still announced. Both header branches matter, a sortable column puts
     its label inside the sort button, a plain one does not, so this counts TWO uses per adapter. */
  const TABLES = [
    ['adapters/vue/components/FdyTable.vue', 'labelHidden'],
    ['adapters/react/components/FdyTable.tsx', 'labelHidden'],
    ['adapters/blazor/FdyTable.razor', 'LabelHidden'],
  ];
  const offenders = [];
  for (const [file, flag] of TABLES) {
    const header = read(file).match(/<thead>[\s\S]*?<\/thead>/);
    if (!header) { offenders.push(`${file}: no <thead> found, the header markup moved`); continue; }
    const uses = [...header[0].matchAll(new RegExp(`${flag}[^\\n]*fdy-visually-hidden`, 'g'))].length;
    if (uses < 2) offenders.push(`${file}: ${flag} reaches .fdy-visually-hidden ${uses}x in <thead>, expected both branches`);
  }
  assert.deepEqual(offenders, [],
    'a column label that is hidden must still be in the DOM for assistive tech:\n' + offenders.join('\n'));
});

/* The shipped vocabulary, pinned whole.
 *
 * The word-list guard above is the right instrument for "did a translation slip back in", and it is
 * also the wrong one on its own: it missed `Lanjut` and `Selesai` in the stepper and `Mengunggah…`
 * in upload during the 2.0.0 flip, because a list only knows the words someone thought to add. Its
 * own comment already says as much about `pencarian` hiding behind `\bcari\b`.
 *
 * So the complete set is asserted instead. This is a snapshot, deliberately: every string a reader
 * of the raw path can see is here, and changing one has to be a decision somebody made on purpose
 * and can see in a diff, which is the whole cost of getting a default language wrong twice.
 */
test('the enhancers ship exactly these strings (#006)', () => {
  const tables = {};
  for (const file of readdirSync(join(root, 'src')).filter(f => /^freeday-.*\.js$/.test(f))) {
    const src = read(`src/${file}`);
    const open = src.indexOf('var TEXT = {');
    if (open === -1) continue;
    const body = src.slice(open, src.indexOf('};', open));
    const entries = {};
    for (const m of body.matchAll(/(\w+):\s*'([^']*)'/g)) entries[m[1]] = m[2];
    if (Object.keys(entries).length > 0) tables[file] = entries;
  }

  assert.deepEqual(tables, {
    'freeday-app-shell.js': {
      resize: 'Resize navigation',
    },
    'freeday-resizer.js': {
      resize: 'Resize panel',
      resizeLifted: 'Click where the edge should go, or press Escape to cancel.',
      resizePlaced: 'Size {px} pixels.',
      resizeCancelled: 'Resize cancelled.',
    },
    'freeday-board.js': {
      count: '{count}',
      countLimit: '{count} / {limit}',
      overLimit: '{count} / {limit}, over the limit',
      full: '{column} is full ({count} of {limit}).',
      transitionRefused: '{label} cannot go from {from} to {to}.',
      moveTo: 'Move {label} to…',
      menuCurrent: '{column} (current)',
      unassigned: 'Unassigned',
      laneLocked: '{label} cannot change lane.',
      collapse: 'Collapse {column}',
      expand: 'Expand {column}',
      lanePicker: 'Lane',
      menuLanes: 'Move to lane',
      cellLabel: '{column}, {lane}',
      add: 'Add card',
      addMore: 'More…',
      addPlaceholder: 'Card title',
    },
    'freeday-busy.js': {
      caption: 'Working…',
    },
    'freeday-calendar.js': {
      previous: 'Previous month',
      next: 'Next month',
      today: 'Today',
      views: 'View',
      month: 'Month',
      agenda: 'Agenda',
      more: '+{count} more',
      dateOne: '{date}, 1 event',
      dateMany: '{date}, {count} events',
      part: 'Day {part} of {parts}',
      empty: 'No events this month',
      move: 'Move',
      moveLabel: 'Move {event}',
      lifted: '{event} lifted. Arrow keys pick a date, Enter drops, Escape cancels.',
      target: 'To {date}',
      targetRefused: 'To {date}: {reason}',
      checking: 'Checking',
      moved: '{event} moved to {date}',
      notMoved: '{event} was not moved',
      cancelled: 'Move cancelled',
      checkFailed: 'Could not check where {event} can go',
    },
    'freeday-timeline.js': {
      timelineToday: 'Today',
      timelineYesterday: 'Yesterday',
      timelineFilter: 'Event types',
      timelineDetails: 'Details',
      timelineMore: 'Load more',
      timelineLoading: 'Loading…',
      timelineRetry: 'Try again',
      timelineMoreFailed: 'Could not load more activity.',
      timelineFilterFailed: 'Could not apply the filter.',
      timelineLoadedOne: '1 more event loaded.',
      timelineLoaded: '{n} more events loaded.',
      timelineAllLoaded: 'All activity loaded.',
      timelineShownOne: '1 event shown.',
      timelineShown: '{n} events shown.',
      timelineEmpty: 'No activity yet.',
      timelineNoMatch: 'Nothing matches the filter.',
    },
    'freeday-carousel.js': {
      position: '{n} of {total}',
      slide: 'Slide {n}',
    },
    'freeday-cascade.js': {
      label: 'Select',
      placeholder: 'Select…',
      back: 'Back one level',
      submenu: '{label}, submenu',
    },
    'freeday-chart.js': {
      series: 'Series {n}',
      total: 'Total',
    },
    'freeday-confirm.js': {
      accept: 'Confirm',
      reject: 'Cancel',
    },
    'freeday-copy.js': {
      copied: 'Copied.',
      failed: 'Could not copy. Select the text and copy it manually.',
    },
    'freeday-cfl.js': {
      selected: '{n} selected',
    },
    'freeday-datepicker.js': {
      label: 'Date',
      placeholder: 'Choose a date',
      labelMonth: 'Month',
      placeholderMonth: 'Choose a month',
      prevMonth: 'Previous month',
      nextMonth: 'Next month',
      prevYear: 'Previous year',
      nextYear: 'Next year',
      prevYears: 'Previous years',
      nextYears: 'Next years',
      chooseMonth: '{label}, choose month',
      chooseYear: '{label}, choose year',
      backToMonths: '{start} to {end}, back to months',
      labelRange: 'Date range',
      placeholderRange: 'Choose dates',
      rangeStart: 'range start',
      rangeEnd: 'range end',
    },
    'freeday-form.js': {
      invalid: 'Invalid.',
      max: 'Too large.',
      maxlength: 'Too long.',
      min: 'Too small.',
      minlength: 'Too short.',
      mismatch: 'Values don’t match.',
      pattern: 'Doesn’t match the required format.',
      required: 'Required.',
      step: 'Not a valid step.',
      type: 'Invalid format.',
    },
    'freeday-mask.js': {
      hide: 'Hide password',
      show: 'Show password',
    },
    'freeday-stepper.js': {
      done: 'Done',
      next: 'Next',
    },
    'freeday-sortable.js': {
      handle: 'Move {label}. Drag, or press the up and down arrow keys.',
      handleGroup: 'Move {label}. Drag, or press Space to lift it.',
      lifted: '{label} lifted. {list}, position {position} of {total}. Arrow keys move it, Space drops it, Escape cancels.',
      over: '{list}, position {position} of {total}.',
      moved: '{label} moved to position {position} of {total}.',
      movedTo: '{label} moved to {list}, position {position} of {total}.',
      cancelled: 'Move cancelled. {label} is back in {list}, position {position}.',
      refused: '{list} does not take {label}.',
    },
    'freeday-table.js': {
      close: 'Close',
      filter: 'Filter column',
      filterEnum: 'Show values',
      filterMin: 'Min',
      filterMax: 'Max',
      filterRange: 'Value range',
      filterText: 'Contains text',
      filterTextPlaceholder: 'Contains…',
      info: 'Showing {from}–{to} of {total}',
      next: 'Next',
      prev: 'Previous',
      reset: 'Reset',
      rows: '{n} rows',
      selected: '{n} selected',
    },
    'freeday-timepicker.js': {
      label: 'Choose a time',
    },
    'freeday-tabs.js': {
      picker: 'Section',
    },
    'freeday-toast.js': {
      close: 'Close',
    },
    'freeday-upload.js': {
      badType: 'Unsupported file type.',
      done: 'Uploaded',
      progress: 'Upload progress for {name}',
      remove: 'Remove {name}',
      tooBig: 'Over the {max} limit.',
      uploading: 'Uploading…',
      waiting: 'Waiting for the server…',
    },
  }, 'a user-facing string changed, if that was deliberate, update this table in the same commit');
});

/* Every public version stamp, checked against package.json.
 *
 * NEXT-UP's release runbook already says the right thing, don't work from a memorised list of
 * files, `git grep` the old version, and it was still missed three times running: docs/index.html
 * shipped `v1.51.0` in its eyebrow and footer through 1.52.0, 1.52.1 and 1.53.0, and
 * getting-started.md told people to install `^1.34.0` for eighteen releases. A runbook step is a
 * thing a person has to remember; this is the same grep, run by the suite.
 *
 * Only PREFIXED forms count, `v1.2.3` and `^1.2.3`. A bare `1.4.11` is WCAG's success criterion,
 * which the runbook warns about by name and which no release should ever touch.
 */
test('the public version stamps match package.json', () => {
  const version = JSON.parse(read('package.json')).version;
  const stale = [];
  for (const file of ['README.md', 'README.id.md', 'docs/index.html', 'docs/getting-started.md']) {
    read(file).split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/[v^](\d+\.\d+\.\d+)/g)) {
        if (m[1] !== version) stale.push(`${file}:${i + 1}  ${m[0]} (package.json says ${version})`);
      }
    });
  }
  assert.deepEqual(stale, [],
    'these are what a reader sees on the live docs and in an install command:\n' + stale.join('\n'));
});


/* The documented markup must be the markup the kit produces (#050 §2).
 *
 * COMPONENTS.md tells consumers to write `<nav class="fdy-pagination" data-fdy-table-pagination>`,
 * and the block class appeared in no shipped file: not in the enhancer, not in the three typed
 * footers. Nothing rendered differently, since the block carries no rule (NEXT-UP #9), but a
 * consumer selector or an e2e assertion on it passed against hand-written markup and failed against
 * the kit's own output, and the raw and typed paths are supposed to be interchangeable.
 *
 * Found by structure, not by a list of the four files that had it wrong: the fifth pager renderer
 * is the one nobody will remember to add here. Anything that writes an __element of a block is
 * rendering that block, and must name it. */
test('a renderer that emits a block\'s parts also names the block (#050)', () => {
  const sources = [];
  const walk = (rel) => {
    for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === 'obj' || e.name === 'bin') continue;
      if (e.isDirectory()) walk(`${rel}/${e.name}`);
      else if (/\.(js|vue|tsx|razor)$/.test(e.name)) sources.push(`${rel}/${e.name}`);
    }
  };
  walk('src');
  walk('adapters');

  /* Comments first, and for the reason css.test.mjs strips them too: the three FdyTable files each
     carry a header line explaining that the footer renders `.fdy-pagination__*`, which is prose
     about a renderer, not a renderer. Matching raw source reported all three as defects. */
  const stripComments = (src) => src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/@\*[\s\S]*?\*@/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^\s*\/\/.*$/gm, ' ');

  const BLOCK = 'fdy-pagination';
  const code = new Map(sources.map(f => [f, stripComments(read(f))]));
  const emitters = sources.filter(f => code.get(f).includes(`${BLOCK}__`));
  /* A guard that finds no emitter would pass while proving nothing; the renderers exist. */
  assert.ok(emitters.length >= 4,
    `expected the enhancer plus three typed footers to render ${BLOCK}, found ${emitters.length}`);

  const silent = emitters.filter(f => {
    /* The block as a class VALUE or a classList argument, never as the `__element` prefix. */
    const src = code.get(f).replace(new RegExp(`${BLOCK}__`, 'g'), '');
    return !new RegExp(`${BLOCK}(?![\\w-])`).test(src);
  });
  assert.deepEqual(silent, [],
    `these render .${BLOCK}'s parts and never write .${BLOCK} itself, so COMPONENTS.md documents `
      + 'markup the kit does not produce:\n' + silent.join('\n'));
});


/* The picker is reachable from a trigger that is not its own field (#054).
 *
 * The vanilla enhancer has had `[data-fdy-cfl-open]` — "opens the dialog with no bound field" —
 * since it shipped, and COMPONENTS.md lists it among the raw hooks. The three typed wrappers were a
 * field PLUS a dialog with `openDialog` closed over inside them: no ref, no prop, no way in. So a
 * 420px panel that wanted the picker behind a 12px chip could not use the wrapper at all and
 * hand-rolled a 420-line dialog instead — the raw path could do the thing the typed path could not,
 * which is the one asymmetry this kit's parity claim forbids.
 *
 * Both halves are checked per stack, because either alone is useless: a field-less picker with no
 * `open()` can never be opened, and an `open()` that still renders a field cannot be put behind a
 * chip. */
test('a CFL can be opened by something other than its own field (#054)', () => {
  const missing = [];

  if (!vueProps('FdyCfl').includes('dialogOnly')) missing.push('Vue: no `dialogOnly` prop');
  if (!/defineExpose\(\{[^}]*\bopen\b/.test(read('adapters/vue/components/FdyCfl.vue')))
    missing.push('Vue: `open` is not exposed, a ref reaches nothing');

  const react = read('adapters/react/components/FdyCfl.tsx');
  if (!reactProps('FdyCfl').includes('dialogOnly')) missing.push('React: no `dialogOnly` prop');
  if (!/useImperativeHandle\(\s*ref/.test(react)) missing.push('React: no imperative handle on the ref');
  if (!/export interface FdyCflHandle/.test(react)) missing.push('React: `FdyCflHandle` is not exported');
  if (!/type FdyCflHandle/.test(read('adapters/react/index.d.ts')))
    missing.push('React: the handle type is unreachable from the package entry, so the ref cannot be typed');

  const blazor = read('adapters/blazor/FdyCfl.razor.cs');
  if (!/\bDialogOnly\b\s*\{\s*get;/.test(blazor)) missing.push('Blazor: no `DialogOnly` parameter');
  if (!/public\s+async\s+Task\s+OpenAsync\b/.test(blazor)) missing.push('Blazor: `OpenAsync` is not public');
  if (!/@if \(!DialogOnly\)/.test(read('adapters/blazor/FdyCfl.razor')))
    missing.push('Blazor: the field is rendered unconditionally, so `DialogOnly` names nothing');

  /* The raw path is the reference here, not an afterthought: if this hook ever goes, the typed
     wrappers stopped being the same component and this guard is comparing against nothing. */
  if (!/data-fdy-cfl-open/.test(read('src/freeday-cfl.js')))
    missing.push('the enhancer lost `[data-fdy-cfl-open]`, which is what the typed wrappers now match');

  assert.deepEqual(missing, [],
    'a capability the raw path has and a typed stack does not:\n' + missing.join('\n'));
});


/* The month grid is written ONCE for the typed stacks (#080).
 *
 * This release spent three items paying for four copies of the panel-position logic: #079 was fixed
 * in one of them and shipped broken in the other three. `FdyMonthpicker` would have been the fifth
 * copy of the month grid, so the grid, the bounds rule, the year paging and the keyboard map moved
 * to adapters/core/month-grid.js and all four typed components read them from there.
 *
 * Checked by absence: a local `function isMonthDisabled` or a second `YEARS_PER_PAGE` in a component
 * is the copy coming back, and it would come back the way the position logic did, as a fix applied
 * to one file. The vanilla enhancer is exempt on purpose and for the same reason
 * adapters/core/app-shell.js records: dist/freeday.js is an IIFE concatenation with no module
 * system, so the raw path is the second implementation the kit accepts and browser/monthpicker.mjs
 * plus browser/month-mode.mjs hold the two to the same behaviour.
 */
test('the month grid rule lives in adapters/core, not once per component (#080)', () => {
  const offenders = [];
  const core = read('adapters/core/month-grid.js');
  for (const name of ['monthDisabled', 'yearDisabled', 'monthCells', 'yearCells', 'monthKeyIntent', 'yearKeyIntent']) {
    if (!new RegExp(`export function ${name}\\b`).test(core)) offenders.push(`adapters/core/month-grid.js exports no \`${name}\``);
  }

  const components = ['adapters/vue/components/FdyDatepicker.vue', 'adapters/vue/components/FdyMonthpicker.vue',
                      'adapters/react/components/FdyDatepicker.tsx', 'adapters/react/components/FdyMonthpicker.tsx'];
  for (const file of components) {
    const src = read(file);
    if (!/from '(?:\.\.\/)+\.\.\/core\/month-grid(?:\.js)?'/.test(src)) {
      offenders.push(`${file} does not import adapters/core/month-grid.js`);
    }
    for (const copy of [/function (isMonthDisabled|monthDisabled)\b/, /function (isYearDisabled|yearDisabled)\b/,
                        /\bYEARS_PER_PAGE\s*=/, /function parseISOMonth\b/, /function toISOMonth\b/,
                        /function pageLocale\b/]) {
      const hit = src.match(copy);
      if (hit !== null) offenders.push(`${file} declares \`${hit[0]}\` locally, the core module owns that`);
    }
  }

  assert.deepEqual(offenders, [],
    'a rule with two homes gets fixed in one of them:\n' + offenders.join('\n'));
});

/* Hydration that never happened is the one failure every stack shares, and it is silent: the markup
 * renders, carries its hook, and does nothing (CATATAN-FREEDAY §10). Two things keep it findable.
 *
 * 1. src/freeday-unhydrated.js warns on the first interaction with a hook that has no ready flag.
 *    Its table is hand-written, so an enhancer that gains a hook would be silently left out. This
 *    reads every flag the enhancers stamp and holds the table to them, flag by flag, including
 *    that the flag is stamped in the file of the namespace the table names, and that the file
 *    actually queries the selector the table pairs it with.
 * 2. The stack helpers (useFreeday in Vue and React, FreedayBlazor.initAll) find enhancers by one
 *    test only, `typeof api.initAll === 'function'`. FreedayCfl exposed `init` alone, so raw CFL
 *    markup inside a framework subtree was skipped by all three and never opened. */
test('every hook flag an enhancer stamps is in the un-hydrated warning table (CATATAN §10)', () => {
  /* Stamped on a PART reached through another hook, never a hook of their own. */
  const PARTS = new Map([
    ['fdyCflReady', 'the CFL <dialog>, initialised only through a [data-fdy-cfl] / [data-fdy-cfl-open] trigger'],
    ['fdyKitBound', 'a [data-fdy-required] root inside a [data-fdy-validate] form, bound by the form'],
    ['fdyFieldBound', 'a native control inside a [data-fdy-validate] form, bound by the form'],
    ['fdyBoardAddReady', 'a .fdy-board__add region inside a [data-fdy-board], filled by the board'],
    ['fdyBoardPickerReady', 'a .fdy-board__lane-picker region inside a [data-fdy-board], filled by the board'],
  ]);
  const table = [...read('src/freeday-unhydrated.js').matchAll(/\['([^']+)', '(fdy\w+)', '(Freeday\w+)'\]/g)]
    .map(m => ({ selector: m[1], flag: m[2], ns: m[3] }));
  const offenders = [];
  const stamped = new Set();
  for (const file of readdirSync(join(root, 'src')).filter(f => /^freeday-.*\.js$/.test(f) && f !== 'freeday-unhydrated.js')) {
    const src = read(`src/${file}`);
    const ns = (src.match(/window\.(Freeday\w+) = \{/) || [])[1];
    for (const m of src.matchAll(/dataset\.(fdy\w+) = '1'/g)) {
      const flag = m[1];
      stamped.add(flag);
      if (PARTS.has(flag)) continue;
      const rows = table.filter(r => r.flag === flag);
      if (rows.length === 0) { offenders.push(`src/${file} stamps ${flag}, which the table does not list`); continue; }
      for (const r of rows) {
        if (r.ns !== ns) offenders.push(`${flag} is stamped in src/${file} (${ns}), the table says ${r.ns}`);
        if (!src.includes(`'${r.selector}'`)) offenders.push(`src/${file} never queries '${r.selector}', the table pairs it with ${flag}`);
      }
    }
  }
  for (const r of table) if (!stamped.has(r.flag)) offenders.push(`the table lists ${r.flag}, which no enhancer stamps`);
  assert.ok(table.length > 20, `parsed only ${table.length} table rows; the matcher no longer fits the file`);
  assert.deepEqual(offenders, [], offenders.join('\n'));
});

/* docs/index.html loads each enhancer as its own <script>, so a demo whose script is missing renders as
 * dead markup and nothing reports it: the resizer demo shipped that way before its tag was added. The
 * hooks come from the un-hydrated table, each namespace from the file that assigns window.FreedayX.
 * Markup quoted in <pre> and <code> is text, not a demo. */
test('every enhancer hook the docs page uses has its script on the page', () => {
  const html = read('docs/index.html');
  const loaded = new Set([...html.matchAll(/<script src="\.\.\/dist\/(freeday-[a-z-]+\.js)"/g)].map(m => m[1]));
  const demos = html.replace(/<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>/g, '');
  const hooks = [...read('src/freeday-unhydrated.js').matchAll(/\['\[(data-fdy-[a-z-]+)\]', '\w+', '(Freeday\w+)'\]/g)]
    .map(m => ({ attr: m[1], ns: m[2] }));
  const owner = new Map();
  for (const file of readdirSync(join(root, 'src')).filter(f => /^freeday-.*\.js$/.test(f))) {
    for (const m of read(`src/${file}`).matchAll(/window\.(Freeday\w+)\s*=/g)) owner.set(m[1], file);
  }
  const offenders = [];
  for (const { attr, ns } of hooks) {
    if (!new RegExp(`\\s${attr}(?=[\\s=>])`).test(demos)) continue;
    if (!loaded.has(owner.get(ns))) offenders.push(`${attr} is used, but ${owner.get(ns) ?? `the file of ${ns}`} is not loaded`);
  }
  assert.ok(hooks.length > 20, `parsed only ${hooks.length} hooks; the matcher no longer fits the table`);
  assert.deepEqual(offenders, [], offenders.join('\n'));
});

test('every enhancer that hydrates markup exposes initAll, the one name the stack helpers look for', () => {
  const offenders = [];
  /* freeday-unhydrated.js queries kit markup to CHECK it, never to enhance it. */
  for (const file of readdirSync(join(root, 'src')).filter(f => /^freeday-.*\.js$/.test(f) && f !== 'freeday-unhydrated.js')) {
    const src = read(`src/${file}`);
    const exported = src.match(/window\.(Freeday\w+) = \{([\s\S]*?)\n  \};|window\.(Freeday\w+) = \{([^\n]*)\};/);
    if (exported === null) continue;                        // window.Freeday (toast/confirm/busy): no markup to hydrate
    if (!/querySelectorAll\('[^']*(data-fdy-|\.fdy-)/.test(src)) continue;   // no hook of its own (popover)
    const body = exported[2] || exported[4];
    if (!/\binitAll\s*:/.test(body)) offenders.push(`src/${file}: window.${exported[1] || exported[3]} has no initAll`);
  }
  assert.deepEqual(offenders, [], 'useFreeday() and FreedayBlazor.initAll skip these silently:\n' + offenders.join('\n'));
});

/* data-fdy-ignore is a promise that every enhancer leaves a subtree alone (CATATAN-FREEDAY §14), so
 * one init that forgets the check breaks it for that hook only, silently. Read from the code: the
 * check must sit between the "already ready" early return and the stamp, in every function that
 * stamps a hook flag. */
test('every hook init skips a data-fdy-ignore subtree before it stamps', () => {
  const flags = new Set([...read('src/freeday-unhydrated.js').matchAll(/\['[^']+', '(fdy\w+)', 'Freeday\w+'\]/g)].map(m => m[1]));
  const offenders = [];
  for (const file of readdirSync(join(root, 'src')).filter(f => /^freeday-.*\.js$/.test(f))) {
    const src = read(`src/${file}`);
    for (const m of src.matchAll(/dataset\.(fdy\w+) = '1'/g)) {
      if (!flags.has(m[1])) continue;
      const fnStart = src.lastIndexOf('function ', m.index);
      if (!src.slice(fnStart, m.index).includes(`.closest('[data-fdy-ignore]')`)) {
        offenders.push(`src/${file}: ${m[1]} is stamped without checking data-fdy-ignore first`);
      }
    }
  }
  assert.deepEqual(offenders, [], offenders.join('\n'));
});

/* A Vue/React wrapper is a native implementation, not a wrapper over the enhancer, so a hook it
 * renders is a second owner waiting for a page-wide useFreeday(). FdyDrawer was one: the drawer
 * enhancer's backdrop handler closed it past `dismissible=false` and left `open` true. Each such
 * wrapper must either mark the element data-fdy-ignore or claim the ready flag itself, as FdyChart
 * always has. Blazor is exempt on purpose: its wrappers ARE thin wrappers over the enhancers. */
test('a Vue/React wrapper that renders an enhancer hook ignores it or claims it', () => {
  /* FdyKanban is the one wrapper that EXISTS to hand its markup to the enhancers (board on sortable,
   * hydrated by its own useFreeday), so there is no second owner to keep out: a page-wide
   * useFreeday() finds the ready flags already set. */
  const delegating = { 'FdyKanban.vue': ['[data-fdy-board]', '[data-fdy-sortable]'], 'FdyKanban.tsx': ['[data-fdy-board]', '[data-fdy-sortable]'],
    /* FdyCalendar renders the calendar markup for freeday-calendar.js to init, as FdyKanban does the board's. */
    'FdyCalendar.vue': ['[data-fdy-calendar]'], 'FdyCalendar.tsx': ['[data-fdy-calendar]'],
    /* FdyPopover binds its root itself through FreedayPopover.init, which stamps the ready flag. */
    'FdyPopover.vue': ['[data-fdy-popover]'], 'FdyPopover.tsx': ['[data-fdy-popover]'],
    /* FdyMenu binds its root itself through FreedayMenu.init, which stamps the ready flag, as FdyPopover does. */
    'FdyMenu.vue': ['[data-fdy-menu]'], 'FdyMenu.tsx': ['[data-fdy-menu]'],
    /* FdyTimeline draws the feed and its chip row for freeday-timeline.js to init; init hydrates the chips. */
    'FdyTimeline.vue': ['[data-fdy-timeline]', '[data-fdy-chips]'], 'FdyTimeline.tsx': ['[data-fdy-timeline]', '[data-fdy-chips]'] };
  const table = [...read('src/freeday-unhydrated.js').matchAll(/\['([^']+)', '(fdy\w+)', 'Freeday\w+'\]/g)]
    .map(m => ({ selector: m[1], flag: m[2] }));
  const offenders = [];
  for (const dir of ['adapters/vue/components', 'adapters/react/components']) {
    for (const file of readdirSync(join(root, dir))) {
      const code = read(`${dir}/${file}`).split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      for (const { selector, flag } of table) {
        const hit = selector.startsWith('[')
          ? new RegExp(`[\\s:]${selector.slice(1, -1)}[=\\s>{]`).test(code)
          : new RegExp(`['"\` ]${selector.slice(1)}['"\` ]`).test(code);
        if (!hit) continue;
        if ((delegating[file] || []).includes(selector)) continue;
        if (/data-fdy-ignore/.test(code) || code.includes(`dataset.${flag} = '1'`)) continue;
        offenders.push(`${dir}/${file} renders ${selector} and neither marks it data-fdy-ignore nor claims ${flag}`);
      }
    }
  }
  assert.deepEqual(offenders, [], offenders.join('\n'));
});

test('the <head> theme snippet in COMPONENTS.md reads the key the theme core writes (#113)', () => {
  /* The snippet runs before the kit loads, so nothing at runtime can notice it reading the wrong
   * key: the page would just flash the default theme on every load, forever. The browser spec runs
   * the fixture's copy; this holds that copy to the documented one, and both to the core. */
  const snippet = /<script>try\{var t=localStorage\.getItem\('([^']+)'\)[^<]*<\/script>/;
  const documented = read('COMPONENTS.md').match(snippet);
  assert.ok(documented !== null, 'COMPONENTS.md lost the <head> theme snippet');
  const fixture = read('browser/fixtures/vanilla-theme-pref.html').match(snippet);
  assert.ok(fixture !== null, 'the theme fixture lost its <head> snippet');
  assert.equal(fixture[0], documented[0], 'the fixture must run exactly the snippet the docs hand out');
  const key = read('src/freeday-theme.js').match(/var KEY = '([^']+)'/);
  assert.ok(key !== null, 'src/freeday-theme.js no longer declares its storage KEY');
  assert.equal(documented[1], key[1], 'the snippet reads a different key than the core writes');
});

test('USAGE.md carries the identity contract and the composition table', () => {
  const usage = read('USAGE.md');
  assert.match(usage, /^## 0\. App identity/m, 'the identity contract section is missing');
  assert.match(usage, /^## 7b\. Composition/m, 'the composition section is missing');
  assert.match(usage, /app\.identity\.css/);
  assert.match(usage, /data-neutral/);
  for (const archetype of ['Dashboard / admin', 'Master-detail', 'Kanban board', 'Point of sale', 'Community / forum']) {
    assert.ok(usage.includes(archetype), `archetype row "${archetype}" did not move into USAGE.md`);
  }
});

test('the onboarding block sends a new app through the identity contract first', () => {
  const block = read('docs/agent-onboarding.md');
  assert.doesNotMatch(block, /All UI in this project is built from Freeday/,
    'the opening still tells agents the look is not theirs to decide');
  assert.match(block, /USAGE\.md` §0/, 'the block must point at the identity contract');
  assert.match(block, /USAGE\.md` §7b/, 'the block must point at the composition table');
  assert.match(block, /DESIGN\.md/, 'the block must ask for the design brief');
  assert.doesNotMatch(block, /reference\/README\.md/, 'the archetype table ships in USAGE.md now');
});

test('USAGE.md carries the mobile doctrine and the touch and deep routes', () => {
  const usage = read('USAGE.md');
  assert.match(usage, /^## 8\. Mobile/m, 'the mobile section is missing');
  assert.match(usage, /data-density="touch"/);
  assert.match(usage, /data-primary-fill="deep"/);
  assert.match(usage, /\.fdy-actionbar/);
  assert.doesNotMatch(usage, /^Everything else stays with the kit\./m, '§0 still calls the rest locked');
  assert.match(read('docs/agent-onboarding.md'), /USAGE\.md` §8/, 'onboarding must point phone screens at §8');
});

test('no example hides its <h1> at any width', () => {
  /* reference-screen.html shipped `<h1 class="fdy-app__title fdy-hide-below-md">`, and the
     hide-below utilities are `display:none`, which removes the heading from the accessibility tree
     too: below 960px the screen every new app copies had no <h1> at all, and an app that copied it
     inherited that (CATATAN-FREEDAY §26, adopted in a consumer app). The title already ellipsises in
     a narrow topbar, measured with room to spare at 320px. A heading that must not be painted is
     `.fdy-visually-hidden`, which keeps it readable. */
  const files = ['docs/reference-screen.html', 'docs/index.html', 'COMPONENTS.md', 'USAGE.md',
                 'docs/getting-started.md', 'docs/agent-onboarding.md', 'docs/screen-states.md'];
  const offenders = [];
  for (const file of files) {
    for (const m of read(file).matchAll(/<h1\b[^>]*>/g)) {
      if (/fdy-hide-below-|\bhidden\b|display:\s*none/.test(m[0])) offenders.push(`${file}: ${m[0]}`);
    }
  }
  assert.deepEqual(offenders, [], 'an <h1> that is display:none at some width is a page with no <h1> there');
});

/* An inline script that does not parse stops every demo on the page, and the page still loads, so nothing else
   notices: an apostrophe in a single-quoted string blanked the live docs from 4.6.0 to 4.7.0. */
test('every inline script in the docs pages parses', () => {
  for (const name of ['docs/index.html', 'docs/reference-screen.html', ...PRESET_PAGES]) {
    const html = read(name);
    for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
      if (/\bsrc=/.test(m[1] ?? '')) continue;
      const line = html.slice(0, m.index).split('\n').length;
      assert.doesNotThrow(() => new Script(m[2], { filename: `${name}:${line}` }), `${name}: the script at line ${line} does not parse`);
    }
  }
});

/* A relative link in the docs that names no file, or an in-page anchor with no element, is a dead end for the reader
   and nothing else reports it. Links inside code are left alone: they are examples, not navigation. */
test('every relative link and in-page anchor in the docs leads somewhere', () => {
  const md = ['README.md', 'README.id.md', 'COMPONENTS.md', 'USAGE.md', 'HANDOFF.md', 'NEXT-UP.md', 'CHANGELOG.md',
    'docs/getting-started.md', 'docs/integrations.md', 'docs/agent-onboarding.md', 'docs/screen-states.md'];
  const local = (t) => t !== '' && !/^(https?:|mailto:|data:|javascript:|#|\/\/)/.test(t);
  const dead = [];
  for (const f of md) {
    const text = read(f).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    for (const m of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const target = m[1].split('#')[0];
      if (local(target) && !existsSync(join(root, dirname(f), decodeURIComponent(target)))) dead.push(`${f}: ${m[1]}`);
    }
  }
  for (const f of ['docs/index.html', 'docs/reference-screen.html']) {
    const html = read(f);
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const m of html.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const target = m[1];
      if (target.startsWith('#')) {
        if (target.length > 1 && !ids.has(decodeURIComponent(target.slice(1)))) dead.push(`${f}: anchor ${target}`);
      } else {
        const path = target.split('#')[0].split('?')[0];
        if (local(path) && !existsSync(join(root, dirname(f), decodeURIComponent(path)))) dead.push(`${f}: ${target}`);
      }
    }
  }
  assert.deepEqual(dead, []);
});
