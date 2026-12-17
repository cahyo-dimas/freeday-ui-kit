/* Browser regression spec: the resizer look knobs and the pane resizer (#150). The shell handle and
 * .fdy-resizer read the same four knobs; with none set, the shell handle renders exactly as in
 * 4.1.0. Run via `npm run test:browser`.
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

/* The live region the resizer speaks through, or '' before its first sentence. */
const LIVE = `(document.querySelector('[data-fdy-live="resizer"]') || { textContent: '' }).textContent.trim()`;
const LIFTED_TEXT = 'Click where the edge should go, or press Escape to cancel.';
const lifted = (p, sel) => p.evalJS(`document.querySelector('${sel}').hasAttribute('data-lifted')`);
const leftOf = (p, sel) => p.evalJS(`document.querySelector('${sel}').getBoundingClientRect().left`);
/* #p-right is 300px by default, between 200 and 400, and grows with x: the size a pointer at x gives. */
const rightSizeAt = (x, left) => Math.min(400, Math.max(200, Math.round(300 + x - left)));
const move = (p, x, y) => p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
const tap = async (p, x, y) => {
  await p.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await p.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.evalJS('new Promise((r) => setTimeout(r, 100))');
};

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


/* ---- The raw enhancer (Task 6). Drags, keys and double-clicks are trusted CDP input. ---- */

const HANDLES = { left: '#h-left', right: '#h-right', top: '#h-top', bottom: '#h-bottom' };
const PANE = { left: 'p-left', right: 'p-right', top: 'p-top', bottom: 'p-bottom' };
const SPLIT = { left: 's-left', right: 's-right', top: 's-top', bottom: 's-bottom' };
const PROP = { left: '--left-w', right: '--right-w', top: '--top-h', bottom: '--bottom-h' };
const ENHANCED = `${READY} && [...document.querySelectorAll('[data-fdy-resizer]')].every((h) => h.dataset.fdyResizerReady === '1')`;
const begin = async (p) => {
  await p.setViewport(1200, 1400);
  await p.waitFor(ENHANCED);
};
const sizeOf = (p, edge) => p.evalJS(`window.sizeOf('${PANE[edge]}')`);
const written = (p, edge) => p.evalJS(`document.getElementById('${SPLIT[edge]}').style.getPropertyValue('${PROP[edge]}')`);
const focusHandle = (p, edge) => p.evalJS(`document.querySelector('${HANDLES[edge]}').focus()`);
/* A real double-click: two press/release pairs at one point, clickCount 1 then 2. */
const dblClickAt = async (p, x, y) => {
  await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  for (const clickCount of [1, 2]) {
    await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
  }
};

test('init turns each handle into a labelled separator with its bounds and size', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const a = await json(p, `['#h-left', '#h-right', '#h-top', '#h-bottom'].map((s) => { const h = document.querySelector(s);
      return [h.getAttribute('role'), h.getAttribute('tabindex'), h.getAttribute('aria-orientation'),
              h.getAttribute('aria-valuemin'), h.getAttribute('aria-valuemax'), h.getAttribute('aria-valuenow'), h.getAttribute('aria-label')]; })`);
    assert.deepEqual(a, [
      ['separator', '0', 'vertical', '200', '400', '300', 'Resize panel'],
      ['separator', '0', 'vertical', '200', '400', '300', 'Resize the list'],
      ['separator', '0', 'horizontal', '100', '300', '150', 'Resize the console'],
      ['separator', '0', 'horizontal', '100', '300', '150', 'Resize panel'],
    ]);
    assert.equal(await p.axName('#h-right'), 'Resize the list');
    /* A second init binds nothing twice: one key press still reports once. */
    await p.evalJS(`window.FreedayResizer.init(document)`);
    await focusHandle(p, 'left');
    await p.pressKey('ArrowLeft');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 316]]);
  });
});

test('a drag on each edge grows the pane away from the handle, writes the property on the parent, and reports once', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const away = { left: [-50, 0], right: [50, 0], top: [0, -50], bottom: [0, 50] };
    const want = { left: 350, right: 350, top: 200, bottom: 200 };
    for (const edge of ['left', 'right', 'top', 'bottom']) {
      const { x, y } = await p.centerXY(HANDLES[edge]);
      await p.dragFromTo(x, y, x + away[edge][0], y + away[edge][1], async () => {
        assert.equal(await p.evalJS(`document.querySelector('${HANDLES[edge]}').classList.contains('fdy-resizer--resizing')`), true, edge);
      });
      assert.equal(await sizeOf(p, edge), want[edge], edge);
      assert.equal(await written(p, edge), `${want[edge]}px`, edge);
      assert.equal(await p.evalJS(`document.querySelector('${HANDLES[edge]}').getAttribute('aria-valuenow')`), String(want[edge]), edge);
      assert.equal(await p.evalJS(`document.querySelector('${HANDLES[edge]}').classList.contains('fdy-resizer--resizing')`), false, edge);
    }
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 350], ['h-right', 350], ['h-top', 200], ['h-bottom', 200]]);
    /* A press and release without a move reports nothing. */
    const { x, y } = await p.centerXY(HANDLES.left);
    await p.dragFromTo(x, y, x, y);
    assert.equal(await json(p, 'window.resizes.length'), 4);
  });
});

/* WCAG 2.5.8 with no spacing to lean on: a flush list's row buttons reach the pane edge, so the handle
   itself must be 24px across. It extends only into the item AFTER it, because the item before holds the
   scrollbar that adjoins the edge: 4.2.0's 8px band reached 4px back and swallowed a press on it. */
test('every handle is a 24px hit area past the edge that takes no room and leaves the scrollbar before it reachable', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const probe = (sel) => json(p, `(() => {
      const h = document.querySelector('${sel}'), r = h.getBoundingClientRect();
      const vert = ${JSON.stringify(sel)} === ${JSON.stringify(SHELL)} || ${JSON.stringify([...VERTICAL])}.includes(${JSON.stringify(sel)});
      const edge = vert ? r.left : r.top, mid = vert ? r.top + Math.min(r.height, innerHeight) / 2 : r.left + r.width / 2;
      const hits = (d) => document.elementFromPoint(vert ? edge + d : mid, vert ? mid : edge + d) === h;
      const next = h.nextElementSibling.getBoundingClientRect();
      return { before: [-1, -2, -4].some(hits), inside: [0, 12, 23].every(hits), past: hits(24),
               nextStartsAtEdge: (vert ? next.left : next.top) === edge };
    })()`);
    for (const sel of [SHELL, ...PANES]) {
      assert.deepEqual(await probe(sel), { before: false, inside: true, past: false, nextStartsAtEdge: true }, sel);
    }
    /* A real press on the scrollbar track of the pane before #h-right, 3px from the edge, below the thumb. */
    await p.evalJS(`(() => {
      document.head.insertAdjacentHTML('beforeend', '<style>#p-right::-webkit-scrollbar{width:17px}#p-right::-webkit-scrollbar-thumb{background:#888}</style>');
      const pane = document.getElementById('p-right');
      pane.style.overflow = 'auto';
      pane.insertAdjacentHTML('beforeend', '<div style="height:2000px"></div>');
      return true; })()`);
    const { x, y } = await json(p, `(() => { const r = document.getElementById('p-right').getBoundingClientRect(); return { x: r.right - 3, y: r.bottom - 12 }; })()`);
    await p.dragFromTo(x, y, x, y);
    await p.waitFor(`document.getElementById('p-right').scrollTop > 0`);
    assert.equal(await json(p, 'window.resizes.length'), 0);
  });
});

test('the axis arrows step 16px, Home and End go to the bounds, and only a change reports', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    await focusHandle(p, 'left');
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'Home', 'End']) await p.pressKey(key);
    await focusHandle(p, 'bottom');
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'End', 'End']) await p.pressKey(key);
    assert.deepEqual(await json(p, 'window.resizes'), [
      ['h-left', 316], ['h-left', 300], ['h-left', 200], ['h-left', 400],
      ['h-bottom', 166], ['h-bottom', 150], ['h-bottom', 300],
    ]);
    assert.equal(await sizeOf(p, 'left'), 400);
    assert.equal(await sizeOf(p, 'bottom'), 300);
  });
});

test('a double-click removes the property and reports null, and reports nothing when none was set', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    let { x, y } = await p.centerXY(HANDLES.left);
    await p.dragFromTo(x, y, x - 50, y);
    ({ x, y } = await p.centerXY(HANDLES.left));
    await dblClickAt(p, x, y);
    await p.waitFor(`window.resizes.length === 2`);
    assert.equal(await written(p, 'left'), '');
    assert.equal(await sizeOf(p, 'left'), 300);
    ({ x, y } = await p.centerXY(HANDLES.left));
    await dblClickAt(p, x, y);
    await p.evalJS('new Promise((r) => setTimeout(r, 200))');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 350], ['h-left', null]]);
  });
});

test('a changed data-fdy-resizer-max applies without re-init, and the ARIA values follow', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    await p.evalJS(`document.getElementById('h-left').setAttribute('data-fdy-resizer-max', '320')`);
    await p.waitFor(`document.getElementById('h-left').getAttribute('aria-valuemax') === '320'`);
    const { x, y } = await p.centerXY(HANDLES.left);
    await p.dragFromTo(x, y, x - 200, y);
    assert.equal(await sizeOf(p, 'left'), 320);
    assert.equal(await p.evalJS(`document.getElementById('h-left').getAttribute('aria-valuenow')`), '320');
    await focusHandle(p, 'left');
    await p.pressKey('Home');
    assert.equal(await sizeOf(p, 'left'), 200);
    await p.pressKey('End');
    /* A drag that cannot take the pane past its bound changes nothing, so it reports nothing. */
    const again = await p.centerXY(HANDLES.left);
    await p.dragFromTo(again.x, again.y, again.x - 100, again.y);
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 320], ['h-left', 200], ['h-left', 320]]);
  });
});

test('init throws a TypeError naming the attribute when a handle is misconfigured', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const initError = (attrs) => p.evalJS(`(() => {
      const box = document.createElement('div');
      box.innerHTML = '<div id="h-bad" data-fdy-resizer ${attrs}></div><div id="p-bad"></div>';
      document.getElementById('main').appendChild(box);
      try { window.FreedayResizer.init(box); return 'no error'; }
      catch (e) { return e.constructor.name + ': ' + e.message; }
      finally { box.remove(); } })()`);
    const ok = `aria-controls="p-bad" data-fdy-resizer-edge="left" data-fdy-resizer-var="--bad-w"`;
    assert.match(await initError(ok.replace('p-bad', 'nope')), /^TypeError: .*aria-controls="nope" names no element/);
    assert.match(await initError(ok.replace('"left"', '"middle"')), /^TypeError: .*data-fdy-resizer-edge .*"middle"/);
    assert.match(await initError(ok.replace('--bad-w', 'bad-w')), /^TypeError: .*data-fdy-resizer-var .*"bad-w"/);
    assert.equal(await initError(ok), 'no error');
  });
});

test('initAll reports a bad handle and still enhances the next one; Enter changes nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const out = await p.evalJS(`(() => {
      const seen = [];
      const original = window.reportError;
      window.reportError = (e) => { seen.push(e.constructor.name + ': ' + e.message); };
      const box = document.createElement('div');
      box.id = 'late';
      box.innerHTML = '<div id="h-bad" data-fdy-resizer aria-controls="nope" data-fdy-resizer-edge="left" data-fdy-resizer-var="--bad-w"></div>'
        + '<div id="h-good" data-fdy-resizer aria-controls="p-good" data-fdy-resizer-edge="left" data-fdy-resizer-var="--good-w"></div><div id="p-good" style="width:var(--good-w,300px)"></div>';
      document.getElementById('main').appendChild(box);
      let threw = 'no';
      try { window.FreedayResizer.initAll(box); } catch (e) { threw = 'yes'; }
      window.reportError = original;
      return JSON.stringify({ threw, seen, bad: box.querySelector('#h-bad').dataset.fdyResizerReady || '', good: box.querySelector('#h-good').dataset.fdyResizerReady || '' });
    })()`);
    const r = JSON.parse(out);
    assert.equal(r.threw, 'no');
    assert.equal(r.seen.length, 1);
    assert.match(r.seen[0], /^TypeError: .*aria-controls="nope" names no element/);
    assert.equal(r.bad, '');
    assert.equal(r.good, '1');
    await p.evalJS(`document.getElementById('h-good').focus()`);
    await p.pressKey('ArrowLeft');
    assert.equal(await p.evalJS(`document.getElementById('late').style.getPropertyValue('--good-w')`), '316px');
    /* Enter is left alone: no write, no report. */
    await focusHandle(p, 'left');
    await p.pressKey('Enter');
    assert.equal(await written(p, 'left'), '');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-good', 316]]);
    await p.evalJS(`document.getElementById('late').remove()`);
  });
});

test('FreedayResizer.setSize clamps and writes a number, removes the property for null, and reports nothing', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const set = (v) => p.evalJS(`(() => { try { window.FreedayResizer.setSize(document.getElementById('h-left'), ${v}); return 'ok'; }
      catch (e) { return e.constructor.name; } })()`);
    assert.equal(await set('250'), 'ok');
    assert.deepEqual([await sizeOf(p, 'left'), await p.evalJS(`document.getElementById('h-left').getAttribute('aria-valuenow')`)], [250, '250']);
    assert.equal(await set('999'), 'ok');
    assert.equal(await sizeOf(p, 'left'), 400);
    assert.equal(await set('null'), 'ok');
    assert.deepEqual([await written(p, 'left'), await sizeOf(p, 'left')], ['', 300]);
    assert.equal(await set(`'300'`), 'TypeError');
    assert.equal(await set('NaN'), 'TypeError');
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('the pane is looked up on every use: a pane replaced under the same id is the one measured, a removed one throws', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    /* A framework re-render can swap the element behind an id. The new pane is 250px wide. */
    await p.evalJS(`(() => { const old = document.getElementById('p-left'); const pane = document.createElement('aside');
      pane.id = 'p-left'; pane.style.width = 'var(--left-w, 250px)'; old.replaceWith(pane); return true; })()`);
    await focusHandle(p, 'left');
    await p.pressKey('ArrowLeft');
    assert.equal(await sizeOf(p, 'left'), 266);
    const { x, y } = await p.centerXY(HANDLES.left);
    await p.dragFromTo(x, y, x - 50, y);
    assert.equal(await sizeOf(p, 'left'), 316);
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 266], ['h-left', 316]]);
    /* With no pane left, a key writes and reports nothing, and setSize throws the TypeError init throws.
       The key's own error is not read: a file:// page reports a listener's error as "Script error.". */
    await p.evalJS(`document.getElementById('p-left').remove()`);
    await focusHandle(p, 'left');
    await p.pressKey('ArrowLeft');
    assert.equal(await written(p, 'left'), '316px');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-left', 266], ['h-left', 316]]);
    assert.match(await p.evalJS(`(() => { try { window.FreedayResizer.setSize(document.getElementById('h-left'), 300); return 'no error'; }
      catch (e) { return e.constructor.name + ': ' + e.message; } })()`), /^TypeError: .*aria-controls="p-left" names no element/);
  });
});

test('a click without a move lifts a pane handle: focus, the painted line, data-lifted, and the lift announced', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    await p.clickAt(x, y);
    assert.deepEqual(await json(p, `(() => { const h = document.getElementById('h-right');
      return [h.hasAttribute('data-lifted'), document.activeElement === h, h.classList.contains('fdy-resizer--resizing')]; })()`),
      [true, true, true]);
    assert.equal(await p.evalJS(LIVE), LIFTED_TEXT);
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('a lifted pane handle follows the mouse live, clamped, and reports nothing until it is placed', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    await p.clickAt(x, y);
    await move(p, Math.round(left) + 50, y);
    await p.waitFor(`window.sizeOf('p-right') === ${rightSizeAt(Math.round(left) + 50, left)}`);
    assert.equal(await p.evalJS(`document.getElementById('h-right').getAttribute('aria-valuenow')`), String(rightSizeAt(Math.round(left) + 50, left)));
    await move(p, Math.round(left) + 400, y);
    await p.waitFor(`window.sizeOf('p-right') === 400`);
    assert.deepEqual(await json(p, 'window.resizes'), []);
    assert.equal(await lifted(p, '#h-right'), true);
  });
});

test('a press outside the handle places the edge there, reports once, and swallows the click under it', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    await p.clickAt(x, y);
    await p.clickCenter('#detail-btn');
    await p.waitFor('window.resizes.length === 1');
    /* The button sits past the maximum, so the edge stops at 400 and the press lands on the button. */
    assert.deepEqual(await json(p, 'window.resizes'), [['h-right', 400]]);
    assert.equal(await p.evalJS(`window.sizeOf('p-right')`), 400);
    assert.equal(await p.evalJS('window.clicks'), 0, 'the click under the placing press fired');
    assert.equal(await lifted(p, '#h-right'), false);
    assert.equal(await p.evalJS(`document.getElementById('h-right').classList.contains('fdy-resizer--resizing')`), false);
    assert.equal(await p.evalJS(LIVE), 'Size 400 pixels.');
    await p.clickCenter('#detail-btn');
    assert.equal(await p.evalJS('window.clicks'), 1, 'the next click was eaten as well');
  });
});

for (const [how, cancel] of [
  ['a press back on the handle', async (p, at) => { await p.clickAt(at.x, at.y); }],
  ['Escape', async (p) => { await p.pressKey('Escape'); }],
  ['Tab', async (p) => { await p.pressKey('Tab'); }],
]) {
  test(`${how} cancels a lift: the size returns, nothing reports, and the cancel is announced`, { skip }, async () => {
    await withPage(PAGE, async (p) => {
      await start(p);
      const at = await p.centerXY('#h-right');
      const left = await leftOf(p, '#h-right');
      await p.clickAt(at.x, at.y);
      await move(p, Math.round(left) + 50, at.y);
      await p.waitFor(`window.sizeOf('p-right') === ${rightSizeAt(Math.round(left) + 50, left)}`);
      await cancel(p, at);
      await p.waitFor(`window.sizeOf('p-right') === 300`);
      assert.equal(await p.evalJS(`document.getElementById('s-right').style.getPropertyValue('--right-w')`), '');
      assert.deepEqual(await json(p, 'window.resizes'), []);
      assert.equal(await lifted(p, '#h-right'), false);
      assert.equal(await p.evalJS(LIVE), 'Resize cancelled.');
    });
  });
}

test('an arrow while lifted steps from the live size, reports against the lift, and ends the lift', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    const live = rightSizeAt(Math.round(left) + 50, left);
    await p.clickAt(x, y);
    await move(p, Math.round(left) + 50, y);
    await p.waitFor(`window.sizeOf('p-right') === ${live}`);
    await p.pressKey('ArrowRight');
    await p.waitFor('window.resizes.length === 1');
    assert.deepEqual(await json(p, 'window.resizes'), [['h-right', Math.min(400, live + 16)]]);
    assert.equal(await lifted(p, '#h-right'), false);
    await move(p, Math.round(left) + 100, y);
    assert.equal(await p.evalJS(`window.sizeOf('p-right')`), Math.min(400, live + 16), 'a move after the key still resized');
  });
});

test('a second lift in a row changes the live region text, so it is announced again', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const raw = `document.querySelector('[data-fdy-live="resizer"]').textContent`;
    await p.clickAt(x, y);
    const first = await p.evalJS(raw);
    await p.pressKey('ArrowRight');
    await p.waitFor(`!document.getElementById('h-right').hasAttribute('data-lifted')`);
    const again = await p.centerXY('#h-right');
    await p.clickAt(again.x, again.y);
    await p.waitFor(`document.getElementById('h-right').hasAttribute('data-lifted')`);
    const second = await p.evalJS(raw);
    /* A trailing ASCII space is collapsed away by the accessibility tree, so it is no change to a screen reader. */
    assert.notEqual(second.replace(/[ \t\n]+$/, ''), first, 'the same sentence twice left the region unchanged');
  });
});

test('a double-click still resets with one null report, through the lift its first click makes', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    await p.evalJS(`document.getElementById('h-right').focus()`);
    await p.pressKey('End');
    await p.waitFor(`window.sizeOf('p-right') === 400`);
    const { x, y } = await p.centerXY('#h-right');
    await dblClickAt(p, x, y);
    await p.waitFor(`window.sizeOf('p-right') === 300`);
    assert.deepEqual(await json(p, 'window.resizes'), [['h-right', 400], ['h-right', null]]);
    assert.equal(await lifted(p, '#h-right'), false);
  });
});

test('touch: a tap lifts a pane handle and a second tap places the edge where it lands', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    try {
      await tap(p, x, y);
      assert.equal(await lifted(p, '#h-right'), true, 'the tap did not lift');
      const at = Math.round(left) + 60;
      await tap(p, at, y);
      await p.waitFor('window.resizes.length === 1');
      assert.deepEqual(await json(p, 'window.resizes'), [['h-right', rightSizeAt(at, left)]]);
      assert.equal(await lifted(p, '#h-right'), false);
    } finally {
      await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  });
});

test('a lifted handle that is hidden ends the lift without a word and puts the size back', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    await p.clickAt(x, y);
    await move(p, Math.round(left) + 50, y);
    await p.waitFor(`window.sizeOf('p-right') === ${rightSizeAt(Math.round(left) + 50, left)}`);
    await p.evalJS(`document.getElementById('h-right').hidden = true`);
    await p.waitFor(`window.sizeOf('p-right') === 300`);
    assert.equal(await lifted(p, '#h-right'), false);
    assert.equal(await p.evalJS(`document.getElementById('h-right').classList.contains('fdy-resizer--resizing')`), false);
    assert.equal(await p.evalJS(LIVE), LIFTED_TEXT, 'a hidden handle announced a cancel');
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('a lifted handle hidden by an ancestor ends the lift without a word and puts the size back', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    const left = await leftOf(p, '#h-right');
    await p.clickAt(x, y);
    await move(p, Math.round(left) + 50, y);
    await p.waitFor(`window.sizeOf('p-right') === ${rightSizeAt(Math.round(left) + 50, left)}`);
    await p.evalJS(`document.getElementById('s-right').style.display = 'none'`);
    await p.waitFor(`!document.getElementById('h-right').hasAttribute('data-lifted')`);
    await p.evalJS(`new Promise((r) => setTimeout(r, 100))`);
    assert.equal(await p.evalJS(`document.getElementById('s-right').style.getPropertyValue('--right-w')`), '');
    assert.equal(await p.evalJS(LIVE), LIFTED_TEXT, 'a handle hidden by its ancestor announced a cancel');
    assert.deepEqual(await json(p, 'window.resizes'), []);
  });
});

test('a lifted handle that is removed leaves no listener behind: the next click lands', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await start(p);
    const { x, y } = await p.centerXY('#h-right');
    await p.clickAt(x, y);
    await p.evalJS(`document.getElementById('h-right').remove()`);
    await p.clickCenter('#detail-btn');
    assert.equal(await p.evalJS('window.clicks'), 1, 'a press after the handle was removed was swallowed');
    assert.equal(await p.evalJS(`window.sizeOf('p-right')`), 300);
    assert.deepEqual(await json(p, 'window.resizes'), []);
    assert.equal(await p.evalJS(LIVE), LIFTED_TEXT, 'a removed handle announced a cancel');
  });
});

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
      assert.ok(await p.evalJS('window.scrollY === 0 && window.scrollX === 0'), 'pixel sampling assumes an unscrolled page');
      const ringPx = await p.pixelAt(Math.round(at.left - space1 + 1), at.y);
      const bandPx = await p.pixelAt(Math.round(at.left + 1), at.y);
      assert.ok(near([ringPx.r, ringPx.g, ringPx.b], rgb(strong)), `${palette} ${theme}: ring column is ${JSON.stringify(ringPx)}, want ${strong}`);
      assert.ok(!near([bandPx.r, bandPx.g, bandPx.b], rgb(strong)), `${palette} ${theme}: band column ${JSON.stringify(bandPx)} is ring-coloured`);
    }
  });
});

// The lift calls focus(), which Chrome shows as :focus-visible, so a real gesture cannot isolate [data-lifted].
// Setting the attribute on an unfocused handle tests the CSS contract alone. The tap and click lift tests above
// already guard the gesture that sets it.
test('[data-lifted] alone paints the band, line and ring on a pane handle and on the shell handle', { skip }, async () => {
  await withPage(PAGE, async (p) => {
    await begin(p);
    const width = await p.evalJS(`window.resolvedWidth('var(--focus-ring-width)')`);
    for (const sel of ['#h-right', SHELL]) {
      for (const theme of THEMES) {
        await setTheme(p, theme);
        await p.evalJS(`document.activeElement.blur()`);
        await away(p);
        assert.equal(await p.evalJS(`document.querySelector('${sel}').matches(':focus-visible, :hover')`), false, `${sel} ${theme}: handle is focused or hovered`);
        await p.evalJS(`document.querySelector('${sel}').setAttribute('data-lifted', '')`);
        assert.deepEqual(await ring(p, sel), { style: 'solid', color: await p.evalJS(`window.resolved('--focus-ring')`), width }, `${sel} ${theme}: ring while lifted`);
        assert.equal((await look(p, sel)).line, await p.evalJS(`window.resolved('--color-control-border')`), `${sel} ${theme}: line while lifted`);
        await p.evalJS(`document.querySelector('${sel}').removeAttribute('data-lifted')`);
        assert.equal((await ring(p, sel)).style, 'none', `${sel} ${theme}: ring after removal`);
        assert.equal((await look(p, sel)).line, TRANSPARENT, `${sel} ${theme}: line after removal`);
        // Accent sets the band knob, so a lift that drops the band rule shows here and nowhere above.
        await p.evalJS(`document.getElementById('app').classList.add('fdy-resizer--accent')`);
        await p.evalJS(`document.querySelector('${sel}').setAttribute('data-lifted', '')`);
        const strong = await p.evalJS(`window.resolved('--color-primary-strong')`);
        const accent = { band: await p.evalJS(`window.resolved('--color-primary-soft')`), line: strong, ring: strong };
        const seen = await look(p, sel);
        assert.deepEqual({ band: seen.band, line: seen.line, ring: (await ring(p, sel)).color }, accent, `${sel} ${theme}: accent look while lifted`);
        await p.evalJS(`document.querySelector('${sel}').removeAttribute('data-lifted')`);
        await p.evalJS(`document.getElementById('app').classList.remove('fdy-resizer--accent')`);
      }
    }
  });
});

// A gesture regression test: the tap lifts and the placing tap clears the look. The CSS guard is the test above,
// because in Chrome :focus-visible and --resizing already paint during a lift.
test('a tap lifts a pane handle and the placing tap ends the lift with the look cleared', { skip }, async () => {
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
        assert.deepEqual(await ring(p, '#h-right'), { style: 'solid', color: await p.evalJS(`window.resolved('--focus-ring')`), width }, `${theme}: ring while lifted`);
        assert.equal((await look(p, '#h-right')).line, await p.evalJS(`window.resolved('--color-control-border')`), `${theme}: line while lifted`);
        /* Past the 400px maximum, so the handle stops short of the finger. A tap's hover lands where the finger was,
           whenever the browser gets to it, so a handle placed under the finger could keep :hover after the pointer had
           been moved away. Here the tap point is never on the handle. */
        const placeX = Math.round(left) + 160;
        await tap(p, placeX, y);
        assert.equal(await lifted(p, '#h-right'), false, `${theme}: the second tap did not place`);
        assert.ok(await p.evalJS(`document.querySelector('#h-right').getBoundingClientRect().right`) < placeX, `${theme}: the placing tap landed on the handle`);
        // The handle keeps its script focus after the place, so blur it and park the pointer to read the look without :focus-visible or :hover.
        await p.evalJS(`document.activeElement.blur()`);
        await away(p);
        // The line's background has a transition to finish.
        await p.waitFor(`getComputedStyle(document.querySelector('#h-right'), '::after').backgroundColor === '${TRANSPARENT}'`);
        assert.equal((await ring(p, '#h-right')).style, 'none', `${theme}: ring after the place`);
        assert.equal((await look(p, '#h-right')).line, TRANSPARENT, `${theme}: line after the place`);
      }
    } finally {
      await p.cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
  });
});
