/* Browser regression spec: the resizer look knobs and the pane resizer (#150). The shell handle and
 * .fdy-resizer read the same three knobs; with none set, the shell handle renders exactly as in
 * 4.1.0. Task 6 appends the raw enhancer's behaviour to this file. Run via `npm run test:browser`.
 * Auto-skips without Chrome. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = 'file://' + join(HERE, 'fixtures', 'vanilla-resizer.html');
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

const SHELL = '#app > .fdy-app__resizer';
const PANES = ['#h-left', '#h-right', '#h-top', '#h-bottom'];
const VERTICAL = new Set(['#h-left', '#h-right']);
const THEMES = ['light', 'dark'];
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const READY = `document.readyState === 'complete' && document.getElementById('app').dataset.fdyAppShellReady === '1'`;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));

const start = async (p) => {
  await p.setViewport(1200, 1400);
  await p.waitFor(READY);
};
const setTheme = (p, theme) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}')`);
/* The painted state without a pointer: the class a drag sets, on the shell root and on every pane handle. */
const paint = (p, on) => p.evalJS(`(() => {
  document.getElementById('app').classList.toggle('fdy-app--resizing', ${on});
  document.querySelectorAll('.fdy-resizer').forEach((h) => h.classList.toggle('fdy-resizer--resizing', ${on}));
  return true; })()`);
const look = (p, sel) => json(p, `(() => { const el = document.querySelector('${sel}');
  const a = getComputedStyle(el, '::after'); const b = getComputedStyle(el, '::before');
  return { line: a.backgroundColor, w: a.width, h: a.height, left: a.left, top: a.top,
           band: b.backgroundColor, bandW: b.width, bandH: b.height, cursor: getComputedStyle(el).cursor }; })()`);
/* The line's thickness and offset, along the axis the handle splits. */
const lineOf = (sel, l) => (sel === SHELL || VERTICAL.has(sel) ? { t: l.w, at: l.left } : { t: l.h, at: l.top });

test('the shell handle with no knob set renders as 4.1.0 in both themes', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const bw = await p.evalJS(`window.resolvedWidth('var(--bw)')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const rest = await look(p, SHELL);
      assert.deepEqual({ line: rest.line, band: rest.band }, { line: TRANSPARENT, band: TRANSPARENT }, theme);
      await paint(p, true);
      const on = await look(p, SHELL);
      assert.deepEqual({ line: on.line, w: on.w, left: on.left, band: on.band },
        { line: await p.evalJS(`window.resolved('--color-control-border')`), w: bw, left: `-${bw}`, band: TRANSPARENT }, theme);
      await paint(p, false);
    }
  });
});

test('a pane handle paints the default line on a transparent band, on the axis its edge names', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const bw = await p.evalJS(`window.resolvedWidth('var(--bw)')`);
    const hit = await p.evalJS(`window.resolvedWidth('calc(var(--space-1) * 2)')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const border = await p.evalJS(`window.resolved('--color-control-border')`);
      for (const sel of PANES) {
        const rest = await look(p, sel);
        assert.equal(rest.line, TRANSPARENT, `${sel} ${theme}`);
        assert.equal(rest.cursor, VERTICAL.has(sel) ? 'col-resize' : 'row-resize', sel);
        assert.equal(VERTICAL.has(sel) ? rest.bandW : rest.bandH, hit, `${sel} hit area`);
      }
      await paint(p, true);
      for (const sel of PANES) {
        const on = await look(p, sel);
        assert.deepEqual({ line: on.line, band: on.band, ...lineOf(sel, on) },
          { line: border, band: TRANSPARENT, t: bw, at: `-${bw}` }, `${sel} ${theme}`);
      }
      await paint(p, false);
    }
  });
});

test('fdy-resizer--accent on an ancestor paints both handles primary-strong over primary-soft', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.getElementById('app').classList.add('fdy-resizer--accent')`);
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

test('a knob set on the root element restyles the shell handle and every pane handle', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`(() => { const s = document.documentElement.style;
      s.setProperty('--fdy-resizer-color', 'var(--color-danger-strong)');
      s.setProperty('--fdy-resizer-w', 'calc(var(--bw) * 3)');
      s.setProperty('--fdy-resizer-band', 'var(--color-danger-soft)'); return true; })()`);
    await paint(p, true);
    const t = await p.evalJS(`window.resolvedWidth('calc(var(--bw) * 3)')`);
    for (const theme of THEMES) {
      await setTheme(p, theme);
      const want = { line: await p.evalJS(`window.resolved('--color-danger-strong')`), band: await p.evalJS(`window.resolved('--color-danger-soft')`), t, at: `-${t}` };
      for (const sel of [SHELL, ...PANES]) {
        const on = await look(p, sel);
        assert.deepEqual({ line: on.line, band: on.band, ...lineOf(sel, on) }, want, `${sel} ${theme}`);
      }
    }
  });
});
