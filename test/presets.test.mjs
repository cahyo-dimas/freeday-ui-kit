/* The identity presets (docs/superpowers/specs/2026-12-23-preset-ledger-design.md §10.1). Every check
 * loops over the folders of presets/, so a new preset is covered the moment its folder exists. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

/** Every file under a repo directory, as sorted repo-relative paths with forward slashes. */
const filesUnder = (dir) => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => relative(root, join(d.parentPath, d.name)).split('\\').join('/'))
  .sort();

const PRESETS = readdirSync(join(root, 'presets'), { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => d.name).sort();

test('presets/ holds at least one preset', () => {
  assert.ok(PRESETS.length > 0, 'no preset folder found, the loop below would check nothing');
});

/* ---- 1. The identity contract (USAGE.md §0) ---------------------------------------------------- */

const OWNED = [/^--font-[a-z]+$/, /^--weight-[a-z]+$/, /^--tracking-[a-z]+$/, /^--radius-(xs|sm|md|lg|xl)$/,
  /^--shadow-[1-4]$/, /^--shadow-lift(-hover)?$/, /^--dur-[a-z]+$/, /^--ease-[a-z-]+$/];
const LOCKED = [/^--radius-full$/, /^--bw$/, /^--focus-/];
const SCOPES = [':root', '@media (prefers-color-scheme: dark) :root:not([data-theme="light"])',
  '[data-theme="dark"]', '[data-theme="light"]'];
const isShadow = (prop) => prop.startsWith('--shadow-');

/** Why an identity file breaks the USAGE.md §0 contract, one sentence per problem; empty when it keeps
 *  it. Pure, so sub-project C's check_identity can lift it as it is. */
function identityViolations(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const problems = [];
  const blocks = [];
  const re = /(@media[^{]+)\{\s*([^{}]+)\{([^}]*)\}\s*\}|([^{}@]+)\{([^}]*)\}/g;
  let last = 0;
  for (let m = re.exec(src); m !== null; m = re.exec(src)) {
    const gap = src.slice(last, m.index).trim();
    if (gap !== '') problems.push(`text outside a token block: ${gap}`);
    last = re.lastIndex;
    const scope = (m[1] !== undefined ? `${m[1]} ${m[2]}` : m[4]).replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
    const body = m[1] !== undefined ? m[3] : m[5];
    const decls = body.split(';').map((d) => d.trim()).filter((d) => d !== '').map((d) => {
      const i = d.indexOf(':');
      return { prop: d.slice(0, i).trim(), value: d.slice(i + 1).trim() };
    });
    blocks.push({ scope, decls });
  }
  const tail = src.slice(last).trim();
  if (tail !== '') problems.push(`text outside a token block: ${tail}`);

  const order = blocks.map((b) => SCOPES.indexOf(b.scope));
  blocks.forEach((b, i) => { if (order[i] === -1) problems.push(`selector "${b.scope}" is not one of the four scopes of USAGE.md §0`); });
  if (order.some((o, i) => i > 0 && o !== -1 && o <= order[i - 1])) problems.push(`blocks out of order: ${blocks.map((b) => b.scope).join(' | ')}`);
  for (const b of blocks) {
    for (const { prop, value } of b.decls) {
      if (LOCKED.some((r) => r.test(prop))) problems.push(`${prop} is an accessibility contract and is never overridden`);
      else if (!OWNED.some((r) => r.test(prop))) problems.push(`${prop} is not a token the app owns`);
      if (value === '') problems.push(`${prop} has no value`);
      if (/!\s*important/i.test(value)) problems.push(`${prop} uses !important, which would defeat the [data-theme] overrides`);
      if (b.scope !== ':root' && !isShadow(prop)) problems.push(`${prop} has no dark value and belongs in :root only (in "${b.scope}")`);
    }
  }
  const shadowsIn = (scope) => (blocks.find((b) => b.scope === scope)?.decls ?? []).filter((d) => isShadow(d.prop)).map((d) => d.prop).sort().join(',');
  if (shadowsIn(':root') !== '' || blocks.length > 1) {
    const want = shadowsIn(':root');
    for (const scope of SCOPES.slice(1)) {
      if (shadowsIn(scope) !== want) problems.push(`"${scope}" sets [${shadowsIn(scope)}], the light :root sets [${want}]: shadows need all four blocks with the same tokens`);
    }
  }
  return problems;
}

test('identityViolations rejects what the contract forbids (the checker checks)', () => {
  const ok = ':root{--radius-md:3px;--shadow-1:a}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--shadow-1:b}}[data-theme="dark"]{--shadow-1:b}[data-theme="light"]{--shadow-1:a}';
  assert.deepEqual(identityViolations(ok), []);
  assert.notDeepEqual(identityViolations(':root{--bw:2px}'), [], 'a locked token');
  assert.notDeepEqual(identityViolations(':root{--color-primary:red}'), [], 'a token the app does not own');
  assert.notDeepEqual(identityViolations('.card{--radius-md:3px}'), [], 'a selector outside the four scopes');
  assert.notDeepEqual(identityViolations(':root{--shadow-1:a}'), [], 'a shadow with no dark blocks');
  assert.notDeepEqual(identityViolations('[data-theme="light"]{--shadow-1:a}:root{--shadow-1:a}'), [], 'blocks out of order');
  assert.notDeepEqual(identityViolations('@font-face{font-family:x}:root{--radius-md:3px}'), [], 'a font load');
  assert.notDeepEqual(identityViolations(':root{--radius-md:3px !important}'), [], '!important, which would defeat the theme overrides');
});

for (const name of PRESETS) {
  test(`presets/${name}/identity.css keeps the identity contract`, () => {
    assert.deepEqual(identityViolations(read(`presets/${name}/identity.css`)), []);
  });
}

/* ---- 1b. A font the identity names is self-hosted ------------------------------------------------ */

/** The first family of each --font-* token in an identity file, unquoted; only quoted (named) families. */
const namedFonts = (css) => [...new Set([...css.matchAll(/--font-[a-z]+\s*:\s*(['"])([^'"]+)\1/g)].map((m) => m[2]))];

for (const name of PRESETS) {
  test(`presets/${name}: every font its identity names first is self-hosted by fonts.css, with its licence`, () => {
    const fonts = namedFonts(read(`presets/${name}/identity.css`));
    if (fonts.length === 0) return;
    assert.ok(existsSync(join(root, `presets/${name}/fonts.css`)), `identity.css names ${fonts.join(', ')} and presets/${name}/fonts.css is missing`);
    const css = read(`presets/${name}/fonts.css`).replace(/\/\*[\s\S]*?\*\//g, '');
    const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
    for (const font of fonts) {
      const face = faces.find((f) => new RegExp(`font-family\\s*:\\s*['"]${font}['"]`).test(f));
      assert.ok(face !== undefined, `no @font-face for "${font}" in fonts.css`);
      assert.match(face, /font-display\s*:\s*swap/, `"${font}" does not swap`);
      const urls = [...face.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]);
      assert.ok(urls.length > 0, `"${font}" has no url()`);
      for (const u of urls) {
        assert.ok(!/^([a-z]+:|\/)/i.test(u), `"${font}" loads ${u}, which is not relative to the preset`);
        assert.ok(existsSync(join(root, `presets/${name}`, u)), `"${font}" loads ${u}, which is not in presets/${name}`);
      }
    }
    assert.deepEqual(css.replace(/@font-face\s*\{[^}]*\}/g, '').trim(), '', 'fonts.css holds only @font-face rules');
    assert.ok(existsSync(join(root, `presets/${name}/fonts/OFL.txt`)), 'the font ships without its licence (fonts/OFL.txt)');
  });
}

/* ---- 5. The brief is filled -------------------------------------------------------------------- */

/** The text after a brief line's label: everything after its first colon, trimmed. */
const briefValue = (line) => line.slice(line.indexOf(':') + 1).trim();

/** The lines of USAGE.md §0's brief template: each label up to and including its first colon, and the
 *  placeholder value after it. Read from the template, so the checks follow it when it is reworded. */
const BRIEF_TEMPLATE = (() => {
  const usage = read('USAGE.md');
  const start = usage.indexOf('## Design brief\n');
  const body = usage.slice(start, usage.indexOf('```', start)).split('\n').slice(1);
  return body.filter((l) => l.startsWith('- ')).map((l) => ({ label: l.slice(2, l.indexOf(':') + 1), placeholder: briefValue(l) }));
})();

test('the brief template still has its eight lines (the extraction works)', () => {
  assert.equal(BRIEF_TEMPLATE.length, 8, `found ${JSON.stringify(BRIEF_TEMPLATE)}`);
});

for (const name of PRESETS) {
  test(`presets/${name}/DESIGN.md fills every line of the brief`, () => {
    const lines = read(`presets/${name}/DESIGN.md`).split('\n');
    assert.ok(lines.includes('## Design brief'), 'no "## Design brief" heading');
    for (const { label, placeholder } of BRIEF_TEMPLATE) {
      const line = lines.find((l) => l.startsWith(`- ${label}`));
      assert.ok(line !== undefined, `no line for "${label}"`);
      const value = briefValue(line);
      assert.ok(value.split(/\s+/).length >= 3, `"${label}" is not filled in`);
      assert.notEqual(value, placeholder, `"${label}" still holds the template's own text`);
      assert.ok(!value.includes('…') && !value.includes(' | '), `"${label}" still has template choices or ellipsis ("…" or " | ")`);
    }
  });
}

/* ---- 6. Shipped: every file under presets/ is listed in files, one by one ----------------------- */

test('every file under presets/ ships, and every presets/ entry in files exists', () => {
  const listed = JSON.parse(read('package.json')).files.filter((f) => f === 'presets' || f.startsWith('presets/'));
  const onDisk = filesUnder('presets');
  assert.deepEqual(onDisk.filter((f) => !listed.includes(f)), [], 'on disk but not in package.json files');
  assert.deepEqual(listed.filter((f) => !onDisk.includes(f)), [], 'in package.json files but not a file on disk (a directory entry ships whatever lands in it)');
});

/* ---- 8. No external request -------------------------------------------------------------------- */

/** Every page a preset is opened through: the vanilla page and each example app's host page. */
const PAGES = () => [
  ...PRESETS.map((n) => `presets/${n}/index.html`),
  ...['examples/vue-presets', 'examples/react-presets', 'examples/blazor-presets/wwwroot']
    .filter((d) => existsSync(join(root, d)))
    .flatMap((d) => readdirSync(join(root, d)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`)),
].filter((p) => existsSync(join(root, p)));

test('no preset page or host page requests anything from another origin', () => {
  const offenders = PAGES().flatMap((p) => [...read(p).matchAll(/\b(?:href|src)\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]*)/gi)].map((m) => `${p}: ${m[1]}`));
  assert.deepEqual(offenders, []);
});

test('no preset stylesheet, or an app\'s copy of one, loads anything from another origin', () => {
  const sheets = [
    ...filesUnder('presets'),
    ...PRESETS.flatMap((n) => Object.values(presetDirs(n)).filter((d) => existsSync(join(root, d))).flatMap((d) => filesUnder(d))),
  ].filter((f) => f.endsWith('.css'));
  assert.ok(sheets.length > 0, 'no stylesheet scanned');
  const offenders = sheets.flatMap((f) => [...read(f).matchAll(/(?:url\(\s*['"]?|@import\s+['"])((?:[a-z]+:)?\/\/[^'")\s]*)/gi)].map((m) => `${f}: ${m[1]}`));
  assert.deepEqual(offenders, []);
});

/* ---- 2. Copies match ---------------------------------------------------------------------------- */

const APPS = { vue: 'examples/vue-presets', react: 'examples/react-presets', blazor: 'examples/blazor-presets' };
/** A preset's folder name as a Blazor page folder: `ledger` → `Ledger`, `field-visit` → `FieldVisit`. */
const pascal = (name) => name.replace(/(^|-)([a-z])/g, (_m, _d, c) => c.toUpperCase());
/** Where each example app keeps a preset's own files. */
const presetDirs = (name) => ({ vue: `${APPS.vue}/src/${name}`, react: `${APPS.react}/src/${name}`, blazorPage: `${APPS.blazor}/Pages/${pascal(name)}`, blazorAssets: `${APPS.blazor}/wwwroot/${name}` });

/** The files of a preset that every app copies as they are: the identity, the font face and the font folder. */
const identityFiles = (name) => filesUnder(`presets/${name}`).map((f) => f.slice(`presets/${name}/`.length))
  .filter((f) => f === 'identity.css' || f === 'fonts.css' || f.startsWith('fonts/'));

for (const name of PRESETS) {
  test(`${name}: every example app's identity, font face and font files are the preset's, byte for byte`, () => {
    const d = presetDirs(name);
    const files = identityFiles(name);
    assert.ok(files.includes('identity.css'), `found ${files.join(', ')}`);
    for (const f of files) {
      const want = readFileSync(join(root, `presets/${name}/${f}`));
      for (const dir of [d.vue, d.react, d.blazorAssets]) {
        const copy = `${dir}/${f}`;
        assert.ok(existsSync(join(root, copy)), `${copy} is missing`);
        assert.ok(readFileSync(join(root, copy)).equals(want), `${copy} drifted from presets/${name}/${f}`);
      }
    }
  });

  test(`${name}: the screen's own rules are the same in every stack (the page's <style data-screen>, each app's screen.css)`, () => {
    const d = presetDirs(name);
    const page = read(`presets/${name}/index.html`);
    const m = /<style data-screen>([\s\S]*?)<\/style>/.exec(page);
    if (m === null) return;
    const rules = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    for (const dir of [d.vue, d.react, d.blazorAssets]) {
      assert.ok(existsSync(join(root, dir, 'screen.css')), `${dir}/screen.css is missing`);
      assert.equal(rules(read(`${dir}/screen.css`)), rules(m[1]), `${dir}/screen.css differs from the page's <style data-screen>`);
    }
  });

  test(`${name}: every framework-free module and stylesheet is the same file in the Vue and React apps`, () => {
    const d = presetDirs(name);
    /* Framework-free: a .css file, or a .ts file that imports neither vue nor react. Those hold the data,
       the rules and the layout constants, and two copies that can drift are two answers to one question. */
    const isShared = (dir, f) => f.endsWith('.css')
      || (f.endsWith('.ts') && !/from ['"](vue|react)['"]/.test(read(`${dir}/${f}`)));
    const sharedIn = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter((f) => isShared(dir, f)) : []);
    const shared = [...new Set([...sharedIn(d.vue), ...sharedIn(d.react)])].sort();
    assert.ok(shared.includes('identity.css') && shared.includes('layout.ts'), `found ${shared.join(', ')}`);
    for (const f of shared) {
      assert.ok(existsSync(join(root, d.vue, f)), `${d.vue}/${f} is missing`);
      assert.ok(existsSync(join(root, d.react, f)), `${d.react}/${f} is missing`);
      assert.equal(read(`${d.react}/${f}`), read(`${d.vue}/${f}`), `${f} differs between the Vue and React apps`);
    }
  });
}

/* ---- 3. Media query literals sit on the kit's breakpoints -------------------------------------- */

test('every media query literal in a preset page or a Blazor interop file is a kit breakpoint', async () => {
  const { breakpoints } = await import('../tokens/breakpoints.mjs');
  const values = Object.values(breakpoints);
  const files = [
    ...PRESETS.map((n) => `presets/${n}/index.html`),
    ...(existsSync(join(root, APPS.blazor, 'wwwroot')) ? filesUnder(`${APPS.blazor}/wwwroot`).filter((f) => /\.(js|html|css)$/.test(f) && !f.includes('/freeday/')) : []),
    ...PRESETS.flatMap((n) => [presetDirs(n).vue, presetDirs(n).react]).filter((d) => existsSync(join(root, d))).flatMap((d) => filesUnder(d)).filter((f) => f.endsWith('.css')),
  ].filter((f) => existsSync(join(root, f)));
  const found = files.flatMap((f) => [...read(f).matchAll(/\((max|min)-width:\s*([\d.]+)px\)/g)].map((m) => ({ f, kind: m[1], px: Number(m[2]) })));
  assert.ok(found.length > 0, 'no media query literal found, the regex or the files changed');
  const wrong = found.filter(({ kind, px }) => (kind === 'min' ? !values.includes(px) : !values.some((v) => Math.abs(v - 0.02 - px) < 1e-9)));
  assert.deepEqual(wrong.map(({ f, kind, px }) => `${f}: (${kind}-width: ${px}px)`), [],
    `min-width must be a breakpoint, max-width a breakpoint minus 0.02px (${JSON.stringify(breakpoints)})`);
});

/* ---- 10. The example apps agree on versions --------------------------------------------------- */

test('the preset apps declare the same ranges as each other and the root, and the TypeScript vue-tsc runs', () => {
  const pkg = (p) => JSON.parse(read(`${p}/package.json`));
  const deps = (p) => ({ ...pkg(p).dependencies, ...pkg(p).devDependencies });
  const vue = deps(APPS.vue);
  const react = deps(APPS.react);
  const rootDev = pkg('.').devDependencies;
  const major = (range) => range.replace(/^[^\d]*/, '').split('.')[0];
  for (const dep of Object.keys(vue).filter((d) => d in react)) {
    assert.equal(react[dep], vue[dep], `${dep}: vue-presets ${vue[dep]}, react-presets ${react[dep]}`);
  }
  assert.equal(major(vue.vue), major(rootDev.vue), 'vue major');
  assert.equal(major(react.react), major(rootDev.react), 'react major');
  assert.equal(major(react['react-dom']), major(rootDev['react-dom']), 'react-dom major');
  /* vue-tsc does not run on the TypeScript 7 the root uses, so the apps pin the version tools/vue-strict does. */
  const strict = pkg('tools/vue-strict').devDependencies;
  assert.equal(vue.typescript, strict.typescript, 'vue-presets typescript');
  assert.equal(vue['vue-tsc'], strict['vue-tsc'], 'vue-presets vue-tsc');
});

/* ---- 9. Demo stays in the demo ----------------------------------------------------------------- */

/** The data modules: the one file per stack allowed to read the demo parameter. */
const DATA_MODULE = /(^|\/)(data\.(js|ts)|[A-Z][A-Za-z]*Data\.cs)$/;
/** The source files of an example app: what an adopter would copy. Build output and installs excluded. */
const appSources = (app) => [
  ...readdirSync(join(root, app)).filter((f) => f.endsWith('.html')).map((f) => `${app}/${f}`),
  ...['src', 'Pages'].filter((d) => existsSync(join(root, app, d))).flatMap((d) => filesUnder(`${app}/${d}`)),
  ...(existsSync(join(root, app, 'wwwroot')) ? filesUnder(`${app}/wwwroot`).filter((f) => !f.includes('/wwwroot/freeday/')) : []),
].filter((f) => /\.(html|css|js|ts|tsx|vue|razor|cs)$/.test(f) && !DATA_MODULE.test(f));

test('demo code stays in demo-bar.js: preset pages carry only the marked lines, example apps none', () => {
  const marked = (l) => /\bdata-demo(\b|=|\])/.test(l) || l.includes('demo-bar.js') || l.includes('// demo: delete when copying');
  const offenders = [];
  for (const name of PRESETS) {
    for (const f of filesUnder(`presets/${name}`).filter((x) => /\.(html|css|js)$/.test(x) && !DATA_MODULE.test(x))) {
      read(f).split('\n').forEach((l, i) => { if (/demo/i.test(l) && !marked(l)) offenders.push(`${f}:${i + 1}`); });
    }
  }
  for (const app of Object.values(APPS)) {
    const sources = appSources(app);
    assert.ok(sources.length > 0, `${app}: no source files scanned`);
    for (const f of sources) {
      read(f).split('\n').forEach((l, i) => { if (/demo/i.test(l)) offenders.push(`${f}:${i + 1}`); });
    }
  }
  assert.deepEqual(offenders, []);
  assert.equal(PRESETS.every((n) => read(`presets/${n}/index.html`).split('\n').filter((l) => l.includes('// demo: delete when copying')).length <= 1), true,
    'at most one marked hook line per page');
});

/* ---- 7. Every preset is complete in every place it must be ------------------------------------- */

test('every preset has its files in all four stacks, its scenario in test:browser, and its README row', () => {
  const pkg = JSON.parse(read('package.json'));
  const missing = [];
  const need = (path) => { if (!existsSync(join(root, path))) missing.push(path); };
  need('presets/README.md');
  need('presets/demo-bar.js');
  /* Read only when present, so a missing index reports every gap below instead of stopping at ENOENT. */
  const index = existsSync(join(root, 'presets/README.md')) ? read('presets/README.md') : '';
  for (const name of PRESETS) {
    for (const f of ['index.html', 'identity.css', 'DESIGN.md', 'README.md', 'data.js']) need(`presets/${name}/${f}`);
    /* The rules module is named after the preset (ledger.ts for ledger). */
    for (const app of [APPS.vue, APPS.react]) {
      need(`${app}/${name}.html`);
      for (const f of ['identity.css', 'data.ts', `${name}.ts`]) need(`${app}/src/${name}/${f}`);
    }
    need(`${APPS.blazor}/wwwroot/${name}.html`);
    need(`${APPS.blazor}/wwwroot/${name}/identity.css`);
    need(`${APPS.blazor}/Pages/${pascal(name)}/${pascal(name)}.razor`);
    need(`${APPS.blazor}/Pages/${pascal(name)}/${pascal(name)}Data.cs`);
    need(`browser/preset-${name}.mjs`);
    if (!pkg.scripts['test:browser'].includes(`browser/preset-${name}.mjs`)) missing.push(`test:browser lacks browser/preset-${name}.mjs`);
    if (!index.includes(`| \`${name}\` |`)) missing.push(`presets/README.md has no row for ${name}`);
  }
  const scenarios = readdirSync(join(root, 'browser')).filter((f) => /^preset-.+\.mjs$/.test(f) && f !== 'preset-targets.mjs');
  for (const f of scenarios) if (!PRESETS.includes(f.slice('preset-'.length, -'.mjs'.length))) missing.push(`browser/${f} has no preset`);
  assert.deepEqual(missing, []);
});
