/* Blazor SERVER + prerender (NEXT-UP #2), the render mode bUnit cannot answer for.
 *
 * bUnit renders in-process against a mocked JS runtime, so every Blazor test in test/blazor/ starts
 * from a world where interop already works. Under Server with prerendering the first render happens
 * with NO JS at all: the markup is produced on the server, sent as HTML, and only later does a
 * circuit connect and the enhancers run. Three things can break there and nowhere else —
 * a component whose DOM the enhancer OWNS (FdyCombo stops rendering once hydrated), a native
 * <dialog> whose show/close is an interop call, and a two-way binding reconciled against a DOM the
 * enhancer mutates.
 *
 * Run via `npm run test:blazor-server`. Skips without Chrome or without the built harness. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DLL = join(ROOT, 'test', 'blazor-server', 'bin', 'Debug', 'net8.0', 'Freeday.Blazor.ServerHarness.dll');
const PORT = 5199;
const URL = `http://127.0.0.1:${PORT}/`;

const noChrome = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const noDotnet = spawnSync('dotnet', ['--version'], { stdio: 'ignore' }).status !== 0 ? 'no dotnet SDK' : false;
const skip = noChrome || noDotnet || false;

let server = null;

before(async () => {
  if (skip !== false) return;
  /* Built here, every time (incremental, a no-op when nothing changed): a harness that silently
     tests a stale binary is the same failure as one that silently skips. */
  const build = spawnSync('dotnet', ['build', join(ROOT, 'test', 'blazor-server'), '-v', 'quiet', '--nologo'], { stdio: 'inherit' });
  if (build.status !== 0 || !existsSync(DLL)) throw new Error('the Blazor Server harness did not build');
  server = spawn('dotnet', [DLL, '--urls', `http://127.0.0.1:${PORT}`], { stdio: 'ignore' });
  // Wait for the port rather than a fixed pause: a cold JIT on a loaded machine is slower than any
  // sleep a developer would pick.
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(URL);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`the Blazor Server harness never answered on ${URL}`);
});

after(() => {
  if (server !== null) server.kill('SIGTERM');
});

test('prerender emits the full markup with no JS having run (#2)', { skip }, async () => {
  const html = await (await fetch(URL)).text();

  // The server rendered real component markup, not a placeholder waiting for a circuit.
  for (const hook of ['data-fdy-app', 'data-fdy-combo', 'fdy-combo__listbox', 'fdy-app__navtoggle']) {
    assert.ok(html.includes(hook), `prerendered HTML is missing ${hook}`);
  }
  // …and nothing enhanced it. Every enhancer stamps a *-ready attribute when it hydrates; one in
  // the prerendered HTML would mean the server had somehow run browser code.
  assert.doesNotMatch(html, /data-fdy-[a-z-]+-ready/,
    'prerendered HTML must carry no hydration marker — the server has no DOM and no JS');
  assert.ok(html.includes('blazor.web.js'), 'the page must actually boot a circuit, or this proves nothing');
});

test('the enhancer hydrates once the circuit connects (#2)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    const hydrated = await p.waitFor(`!!document.querySelector('[data-fdy-combo-ready]')`);
    assert.ok(hydrated, 'FdyCombo never hydrated under Server — its DOM is owned by the enhancer, so it would stay inert');
    assert.equal(await p.evalJS(`document.querySelector('[data-fdy-app]')._fdyAppShell !== undefined`), true,
      'the app shell never got its handle, so nothing could drive the nav from Blazor');
  });
});

/* The check that first appeared to fail, and the correction is the useful part.
 *
 * It went red with a precise, plausible story: on a real click the combo opened and then closed
 * itself, focus landing on BODY with `relatedTarget=null` — which is what a browser does when the
 * focused node is DETACHED. The node really was detached. The wrong conclusion was WHO detached it.
 *
 * Not Blazor patching under the enhancer per click: Blazor replacing the whole PRERENDERED subtree
 * once, when the circuit connects. The enhancers auto-init on DOMContentLoaded, so they stamp
 * `data-fdy-*-ready` on markup that is about to be thrown away — and a test that waits on that
 * marker is waiting for the wrong thing. Waiting for the component to actually go interactive
 * (`window.__interactive`, set from OnAfterRenderAsync) makes it pass, three runs out of three.
 *
 * So the kit is fine here, and the real lesson is about hydration markers: under prerendering they
 * are true about a DOM with no future. That is worth knowing for any app on this render mode. */
test('a combo picked with a real mouse reaches the Blazor binding (#2)', { skip }, async () => {
  await withPage(URL, async (p) => {
    /* Wait for the circuit, not just for a hydration marker. The enhancers auto-init on
       DOMContentLoaded over the PRERENDERED markup, and Blazor replaces that wholesale when it goes
       interactive — so the marker can be true about a subtree that is about to be thrown away. */
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('[data-fdy-combo-ready]')`);
    await p.clickCenter('.fdy-combo__button');
    const opened = await p.waitFor(`document.querySelector('.fdy-combo__button').getAttribute('aria-expanded') === 'true'`);
    assert.ok(opened, 'the listbox must open under Server too');

    await p.clickCenter('.fdy-combo__option[data-value="b"]');
    /* The round trip that only Server can break: the pick happens in JS, crosses the circuit to
       .NET, and comes back as a re-render. The button label is the far end of that journey. */
    const committed = await p.waitFor(`document.querySelector('.fdy-combo__value').textContent.trim() === 'Badge'`);
    assert.ok(committed,
      `the pick never came back through the circuit, label reads "${await p.evalJS(`document.querySelector('.fdy-combo__value').textContent.trim()`)}"`);
  });
});

test('a <dialog> opened from .NET actually opens under Server (#2)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('[data-fdy-combo-ready]')`);
    assert.equal(await p.evalJS(`document.querySelector('dialog.fdy-modal').open`), false, 'starts shut');

    // Blazor sets a parameter; the bridge has to turn that into showModal() on the real element.
    await p.clickCenter('#open-modal');
    const open = await p.waitFor(`document.querySelector('dialog.fdy-modal').open === true`);
    assert.ok(open, 'the modal never opened — show/close is an interop call, and this is the ordering Server changes');

    await p.pressKey('Escape');
    const shut = await p.waitFor(`document.querySelector('dialog.fdy-modal').open === false`);
    assert.ok(shut, 'Escape must close it, and the close must travel back to .NET');
  });
});

test('FdyPopover on the real runtime: the trigger opens through OpenChanged, Escape closes it', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('#bp [data-fdy-popover-ready]')`);
    await p.evalJS(`window.pp = []; document.addEventListener('fdy-popover-open', (e) => window.pp.push(['open', e.defaultPrevented])); document.addEventListener('fdy-popover-close', (e) => window.pp.push(['close', e.defaultPrevented]))`);
    await p.clickCenter('#bp [data-fdy-popover] > button');
    await p.waitFor(`document.getElementById('bp-state').textContent === 'open' && !document.querySelector('#bp .fdy-popover').hidden`);
    assert.equal(await p.evalJS('document.activeElement && document.activeElement.id'), 'bp-en');
    await p.pressKey('Escape');
    await p.waitFor(`document.getElementById('bp-state').textContent === 'closed' && document.querySelector('#bp .fdy-popover').hidden`);
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#bp [data-fdy-popover] > button')`), true);
    assert.deepEqual(await p.evalJS('window.pp'), [['open', true], ['close', true]], 'both requests are cancelled in the same turn');
  });
});

test('FdyPopover removed while open: the circuit survives and the detached panel is hidden', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('#bp [data-fdy-popover-ready]')`);
    await p.clickCenter('#bp [data-fdy-popover] > button');
    await p.waitFor(`!document.querySelector('#bp .fdy-popover').hidden`);
    await p.evalJS(`window.oldPanel = document.querySelector('#bp .fdy-popover')`);
    await p.clickCenter('#bp-remove');
    await p.waitFor(`!document.getElementById('bp')`);
    assert.ok(await p.waitFor('window.oldPanel.hidden === true'), 'the removed panel must be closed before any other press');
    await p.clickCenter('#bp-count');
    assert.ok(await p.waitFor(`document.getElementById('bp-clicks').textContent === '1'`), 'the circuit died after the popover was removed');
    assert.equal(await p.evalJS('window.oldPanel.hidden'), true);
  });
});

/* FdyKanban is the one wrapper that is NOT render-once: its cards are Blazor's and re-render on every
   move. Under Server that means the enhancers must be re-run over new DOM (initAll after each render),
   the kit's own move must be cancelled in the same turn, and focus has to land on the NEW grip. */
test('a kanban card moved through the menu re-renders with focus, counts and a hydrated new column (#kanban)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('#kb .fdy-board__cell[data-fdy-sortable-ready]')`);
    await p.evalJS(`window.prevented = []; document.addEventListener('fdy-sort-change', (e) => window.prevented.push(e.defaultPrevented))`);

    await p.evalJS(`window.oldGrip = document.querySelector('#kb li[data-key="b"] .fdy-sortable__handle'); document.querySelector('#kb li[data-key="b"] .fdy-board__menu').focus()`);
    await p.pressEnter();
    await p.pressKey('ArrowDown');
    await p.pressEnter();

    assert.ok(await p.waitFor(`!!document.querySelector('#kb .fdy-board__cell[data-column="kerja"] li[data-key="b"]')`),
      'Bravo never reached the new column');
    assert.equal(await p.evalJS(`JSON.stringify(window.prevented)`), '[true]', 'the wrapper cancelled the sort change');
    assert.ok(await p.waitFor(`(() => { const a = document.activeElement; return a && a.matches('#kb li[data-key="b"] .fdy-sortable__handle') && a.isConnected && a !== window.oldGrip; })()`),
      'focus did not follow the card to its new grip');
    assert.ok(await p.waitFor(`Array.from(document.querySelectorAll('#kb .fdy-board__count')).every((c) => c.textContent.trim() !== '')`),
      'a column count went empty after the re-render');
    assert.ok(await p.waitFor(`document.querySelectorAll('#kb .fdy-board__add').length === 2 && Array.from(document.querySelectorAll('#kb .fdy-board__add')).every((a) => a.children.length > 0)`),
      'an add region lost its content after the re-render');

    await p.clickCenter('#add-column');
    assert.ok(await p.waitFor(`!!document.querySelector('#kb .fdy-board__cell[data-column="arsip"][data-fdy-sortable-ready]')`),
      'a column added after the first render was never hydrated');
  });
});

/* Lanes and collapse under Server: the lane move is applied through the ApplyMove lane overload and the DOM
   follows; the collapse button is cancelled in JS, bound through @bind-Collapsed and shown as text. */
test('a lane board moves a card to another lane through the menu and collapses a column through the bound list (#kanban-lanes)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('#kl .fdy-board__cell[data-fdy-sortable-ready]')`);
    const lane = (key) => `(() => { const li = document.querySelector('#kl li[data-key="${key}"]'); const c = li && li.closest('.fdy-board__cell'); return c ? c.dataset.column + '/' + (c.dataset.lane || '-') : null; })()`;
    assert.equal(await p.evalJS(lane('la')), 'antre/t1');

    await p.clickCenter('#kl li[data-key="la"] .fdy-board__menu');
    await p.waitFor(`!!document.querySelector('.fdy-board__move-menu:not([hidden])')`);
    await p.evalJS(`Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.firstChild && i.firstChild.textContent.trim() === 'Tim 2').click()`);
    assert.ok(await p.waitFor(`(() => { const li = document.querySelector('#kl li[data-key="la"]'); const c = li && li.closest('.fdy-board__cell'); return !!c && c.dataset.column === 'antre' && c.dataset.lane === 't2'; })()`),
      'the card never reached lane t2');
    assert.equal(await p.evalJS(lane('la')), 'antre/t2');

    assert.equal(await p.evalJS(`document.getElementById('kl-collapsed').textContent`), '');
    await p.clickCenter('#kl .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn');
    assert.ok(await p.waitFor(`document.getElementById('kl-collapsed').textContent === 'kerja'`), 'the bound list never showed the column');
    assert.ok(await p.waitFor(`document.querySelector('#kl .fdy-board__head[data-column="kerja"]').hasAttribute('data-collapsed')`));
    assert.equal(await p.evalJS(`document.querySelector('#kl .fdy-board__head[data-column="antre"]').hasAttribute('data-collapsed')`), false);
    /* A card moved into the collapsed column is re-created under its new parent; focus ends on the column's button. */
    await p.clickCenter('#kl li[data-key="la"] .fdy-board__menu');
    await p.waitFor(`!!document.querySelector('.fdy-board__move-menu:not([hidden])')`);
    await p.evalJS(`Array.from(document.querySelectorAll('.fdy-board__move-menu [role="menuitem"]')).find(i => i.firstChild && i.firstChild.textContent.trim() === 'Kerja').click()`);
    assert.ok(await p.waitFor(`(() => { const li = document.querySelector('#kl li[data-key="la"]'); const c = li && li.closest('.fdy-board__cell'); return !!c && c.dataset.column === 'kerja'; })()`), 'the card never reached kerja');
    assert.ok(await p.waitFor(`document.activeElement === document.querySelector('#kl .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn')`), 'focus did not land on the collapse button');
    await p.clickCenter('#kl .fdy-board__head[data-column="kerja"] .fdy-board__collapse-btn');
    assert.ok(await p.waitFor(`document.getElementById('kl-collapsed').textContent === ''`));
    assert.ok(await p.waitFor(`!document.querySelector('#kl .fdy-board__head[data-column="kerja"]').hasAttribute('data-collapsed')`));
  });
});

/* FdyCalendar's "today" is the browser's date (spec §3), read through FreedayBlazor.today() after the first render.
   On Blazor Server, DateTime.Today is the server's date, and for a user far enough away that is another day. The
   browser's zone is moved with CDP to one whose date differs from the server's: two zones 25 hours apart never share
   a date, so one of them always differs. */
test('FdyCalendar under Server: "today" is the browser\'s date, never the server\'s (#calendar)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    const serverToday = await p.evalJS(`document.getElementById('server-today').textContent`);
    const dateIn = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const zone = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].find((z) => dateIn(z) !== serverToday);
    const set = await p.cmd('Emulation.setTimezoneOverride', { timezoneId: zone });
    assert.equal(set.error, undefined, `CDP refused the zone ${zone}: ${JSON.stringify(set.error)}`);
    await p.evalJS('window.__stale = true');
    await p.cmd('Page.reload', {});
    await p.waitFor('window.__stale !== true && window.__interactive === true', { timeout: 10000 });
    const browserToday = await p.evalJS('FreedayBlazor.today()');
    assert.notEqual(browserToday, serverToday, `the zone ${zone} did not move the browser's date off the server's ${serverToday}`);
    assert.ok(await p.waitFor(`document.getElementById('cal').getAttribute('data-today') === ${JSON.stringify(browserToday)}`),
      `the calendar's today is not the browser's ${browserToday}`);
  });
});

/* The round trip only Server can break: Next is cancelled in JS, crosses the circuit as HandleNavigate, comes back
   through @bind-Month as a re-render, and the kit refills its strings on Blazor's new DOM. */
test('FdyCalendar under Server: Next goes through @bind-Month and keeps focus; OnOpen, the kit\'s panel and a local view work (#calendar)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.setViewport(1280, 900);
    await p.waitFor('window.__interactive === true');
    /* data-today appears only after OnHydratedAsync has wired calendarOn (the harness leaves Today null), so a click
       after this wait is always cancelled and forwarded. data-fdy-calendar-ready alone comes one round trip earlier. */
    await p.waitFor(`!!document.querySelector('#cal[data-fdy-calendar-ready]') && document.getElementById('cal').hasAttribute('data-today') && document.querySelector('#cal .fdy-calendar__title').textContent === 'December 2026'`);
    await p.evalJS(`window.navPrevented = []; document.addEventListener('fdy-calendar-navigate', (e) => window.navPrevented.push(e.defaultPrevented))`);

    await p.clickCenter('#cal .fdy-calendar__next');
    assert.ok(await p.waitFor(`document.getElementById('cal-month').textContent === '2027-01' && document.querySelector('#cal .fdy-calendar__title').textContent === 'January 2027'`),
      'the month never came back through @bind-Month');
    assert.equal(await p.evalJS('JSON.stringify(window.navPrevented)'), '[true]', 'the bridge cancelled the navigation');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('#cal .fdy-calendar__next')`), true, 'focus stays on Next');
    assert.equal(await p.evalJS(`document.querySelectorAll('#cal .fdy-calendar__weekday abbr').length`), 7, 'the weekday names survived the re-render');

    await p.clickCenter('#cal .fdy-calendar__prev');
    await p.waitFor(`document.querySelector('#cal .fdy-calendar__title').textContent === 'December 2026'`);
    await p.clickCenter('#cal [data-date="2026-12-03"] .fdy-calendar__rows [data-key="audit"] .fdy-calendar__open');
    assert.ok(await p.waitFor(`document.getElementById('cal-opened').textContent === 'audit'`), 'the open never reached OnOpen');

    await p.clickCenter('#cal [data-date="2026-12-03"] .fdy-calendar__date');
    assert.ok(await p.waitFor(`!document.querySelector('#cal [data-date="2026-12-03"] .fdy-calendar__panel').hidden`),
      'without OnDay the kit opens the panel itself');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#cal [data-date="2026-12-03"] .fdy-calendar__panel').hidden`);

    await p.clickCenter('#cal .fdy-calendar__views [data-view="agenda"]');
    assert.ok(await p.waitFor(`!!document.querySelector('#cal .fdy-calendar__agenda-day[data-date="2026-12-03"]')`),
      'an unbound view switches inside the component');
  });
});

/* 3.39.0: a drag in a movable FdyCalendar. CanMove runs in .NET once per lift (fdy-calendar-lift through the bridge),
   so a date it refuses can show closed only after a real round trip over the circuit; an allowed drop reaches OnMove,
   which applies it with FdyCalendarLayout.ApplyMove, and the moved event takes focus in Blazor's re-render. */
test('FdyCalendar under Server: a drag shows a CanMove-refused date closed, and an allowed drop round-trips through OnMove (#calendar-move)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.setViewport(1280, 900);
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('#mcal[data-fdy-calendar-ready]') && document.querySelector('#mcal .fdy-calendar__title').textContent === 'December 2026'`);
    await p.evalJS(`document.getElementById('mcal').scrollIntoView({ block: 'start' })`);
    await p.evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    const center = async (sel) => JSON.parse(await p.evalJS(`JSON.stringify((() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })())`));
    const mouse = (type, at) => p.cmd('Input.dispatchMouseEvent', type === 'mouseMoved'
      ? { type, x: at.x, y: at.y, button: 'left', buttons: 1 }
      : { type, x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    const glide = async (a, b) => {
      for (let i = 1; i <= 8; i++) {
        await mouse('mouseMoved', { x: Math.round(a.x + ((b.x - a.x) * i) / 8), y: Math.round(a.y + ((b.y - a.y) * i) / 8) });
        await new Promise((r) => setTimeout(r, 16));
      }
    };
    const from = await center('#mcal [data-date="2026-12-03"] .fdy-calendar__rows [data-key="audit"] .fdy-calendar__open');
    const d10 = await center('#mcal .fdy-calendar__day[data-date="2026-12-10"]');
    const d11 = await center('#mcal .fdy-calendar__day[data-date="2026-12-11"]');
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x, y: from.y });
    await mouse('mousePressed', from);
    await glide(from, d10);
    assert.ok(await p.waitFor(`document.querySelector('#mcal [data-date="2026-12-10"]').classList.contains('is-drop-refused')`),
      'CanMove\'s refusal never came back from .NET');
    assert.equal(await p.evalJS(`document.querySelector('body > .fdy-calendar__refusal').textContent`), 'Stocktake day');
    await glide(d10, d11);
    await p.waitFor(`document.querySelector('#mcal [data-date="2026-12-11"]').classList.contains('is-drop-target')`);
    await mouse('mouseReleased', d11);
    assert.ok(await p.waitFor(`document.getElementById('mcal-moved').textContent === 'audit:2026-12-11T13:30'`), 'the move never reached OnMove');
    await p.waitFor(`document.activeElement === document.querySelector('#mcal [data-date="2026-12-11"] .fdy-calendar__rows [data-key="audit"] .fdy-calendar__open')`);
    assert.equal(await p.evalJS(`document.querySelector('#mcal [data-date="2026-12-11"] .fdy-calendar__rows [data-key="audit"]').getAttribute('data-start')`), '2026-12-11T13:30');
  });
});

test('an app-owned [data-fdy-app-toggle] collapses the nav and @bind-NavOpen follows (#146)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.getElementById('nav-state').textContent === 'True'`);
    assert.equal(await p.evalJS(`document.getElementById('app-toggle').getAttribute('aria-expanded')`), 'true');
    assert.equal(await p.evalJS(`document.getElementById('app-toggle').getAttribute('aria-controls')`),
      await p.evalJS(`document.querySelector('[data-fdy-app] > .fdy-app__sidebar').id`));
    await p.clickCenter('#app-toggle');
    await p.waitFor(`document.getElementById('nav-state').textContent === 'False'`);
    assert.equal(await p.evalJS(`document.getElementById('app-toggle').getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.evalJS(`document.querySelector('[data-fdy-app]').classList.contains('fdy-app--nav-collapsed')`), true);
  });
});

test('a resizable FdyAppShell reports a key press and a reset through @bind-SidebarWidth (#146)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const HANDLE = '[data-fdy-app] > .fdy-app__resizer';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
    await p.evalJS(`document.querySelector('${HANDLE}').focus()`);
    await p.pressKey('ArrowRight');
    await p.waitFor(`document.getElementById('sidebar-width').textContent === '264'`);
    await p.waitFor(`Math.round(document.querySelector('[data-fdy-app] > .fdy-app__sidebar').getBoundingClientRect().width) === 264`);
    const { x, y } = await p.centerXY(HANDLE);
    await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (const clickCount of [1, 2]) {
      await p.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount });
      await p.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount });
    }
    await p.waitFor(`document.getElementById('sidebar-width').textContent === 'default'`);
    assert.equal(await p.evalJS(`document.querySelector('[data-fdy-app]').style.getPropertyValue('--fdy-app-sidebar-w')`), '');
  });
});

test('flipping ShowTopbar with the nav collapsed keeps the collapsed state, and one toggle click flips NavOpen once (#146)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const SIDEBAR = '[data-fdy-app] > .fdy-app__sidebar';
    const state = `document.getElementById('nav-state').textContent`;
    const consistent = async (open) => {
      assert.equal(await p.evalJS(`document.querySelector('${SIDEBAR}').hasAttribute('inert')`), !open, 'inert disagrees with NavOpen');
      assert.equal(await p.evalJS(`document.querySelector('[data-fdy-app]').classList.contains('fdy-app--nav-collapsed')`), !open);
      assert.equal(await p.evalJS(`[...document.querySelectorAll('[data-fdy-app] .fdy-app__navtoggle, [data-fdy-app-toggle]')].every((t) => t.getAttribute('aria-expanded') === '${open}')`), true, 'a toggle disagrees with NavOpen');
      assert.equal(await p.evalJS(state), open ? 'True' : 'False');
    };
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`${state} === 'True'`);
    await p.clickCenter('#app-toggle');
    await p.waitFor(`${state} === 'False'`);
    await consistent(false);
    // The binding must never see the wipe: the enhancer re-syncs against the rewritten class and
    // announces a transient "visible", which the wrapper has to drop. Record what the app is shown.
    await p.evalJS(`window.__navSeen = []; new MutationObserver(() => window.__navSeen.push(${state})).observe(document.getElementById('nav-state'), { childList: true, characterData: true, subtree: true })`);
    for (const wantTopbar of [false, true]) {
      await p.clickCenter('#flip-topbar');
      await p.waitFor(`document.querySelector('[data-fdy-app]').classList.contains('fdy-app--no-topbar') === ${!wantTopbar}`);
      await p.evalJS(`new Promise((r) => setTimeout(r, 400))`);
      await consistent(false);
    }
    assert.deepEqual(await p.evalJS(`window.__navSeen`), [], 'the binding was told the wipe, NavOpen flickered');
    await p.clickCenter('#app-toggle');
    await p.waitFor(`${state} === 'True'`);
    await p.evalJS(`new Promise((r) => setTimeout(r, 300))`);
    await consistent(true);
    assert.deepEqual(await p.evalJS(`window.__navSeen`), ['True'], 'one click must change NavOpen exactly once');
  });
});

test('toggling Resizable off and on brings the handle back visible with its aria values, and new bounds reach them (#146)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const HANDLE = '[data-fdy-app] > .fdy-app__resizer';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
    await p.clickCenter('#flip-resizable');
    await p.waitFor(`!document.querySelector('${HANDLE}')`);
    await p.clickCenter('#flip-resizable');
    await p.waitFor(`!!document.querySelector('${HANDLE}')`);
    await p.waitFor(`!document.querySelector('${HANDLE}').hidden`);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuemin')`), '192');
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuemax')`), '480');
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuenow')`), '248');
    await p.clickCenter('#flip-max');
    await p.waitFor(`document.querySelector('${HANDLE}').getAttribute('aria-valuemax') === '400'`);
  });
});

test('a resizable FdyAppShell lifts and places its edge with two clicks, on a handle a re-render replaced (WCAG 2.5.7)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const HANDLE = '[data-fdy-app] > .fdy-app__resizer';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
    /* Bind the first handle with a key, so the shell holds a binding to an element that then goes. */
    await p.evalJS(`window.__first = document.querySelector('${HANDLE}'); window.__first.focus()`);
    await p.pressKey('ArrowRight');
    await p.waitFor(`document.getElementById('sidebar-width').textContent === '264'`);
    await p.clickCenter('#flip-resizable');
    await p.waitFor(`!document.querySelector('${HANDLE}')`);
    await p.clickCenter('#flip-resizable');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && !document.querySelector('${HANDLE}').hidden`);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}') !== window.__first`), true, 'premise: Blazor rendered a new handle');
    const from = Number(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuenow')`));
    /* The sidebar's width transition runs after the re-render: measure once it has settled on the width. Within 1px
       is not settled: the transition's tail can sit at 263.5 for 264, and the expected width below rounds it the
       other way from where the kit places the edge. */
    await p.waitFor(`Math.abs(document.querySelector('${HANDLE}').getBoundingClientRect().left - ${from}) < 0.01`);
    const { x, y } = await p.centerXY(HANDLE);
    const left = await p.evalJS(`document.querySelector('${HANDLE}').getBoundingClientRect().left`);
    await p.clickAt(x, y);
    await p.waitFor(`document.querySelector('${HANDLE}').hasAttribute('data-lifted')`);
    const at = Math.round(left) + 60;
    const expected = Math.min(480, Math.round(from + at - left));
    await p.clickAt(at, y);
    await p.waitFor(`document.getElementById('sidebar-width').textContent === '${expected}'`);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').hasAttribute('data-lifted')`), false);
  });
});

test('FdyMenu: a radio chosen by keyboard reaches the app, and the menu closes on its answer (#148)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const TRIGGER = '#bm [aria-haspopup="menu"]';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.querySelector('#bm [data-fdy-menu]').dataset.fdyMenuReady === '1'`);
    await p.evalJS(`document.querySelector('${TRIGGER}').focus()`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`!document.querySelector('#bm .fdy-menu').hidden`);
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 'new'`);
    await p.pressKey('ArrowDown');
    await p.pressEnter();
    await p.waitFor(`document.getElementById('bm-sort').textContent === 'old'`);
    await p.waitFor(`document.querySelector('#bm .fdy-menu').hidden`);
    assert.equal(await p.evalJS(`document.querySelector('#bm [data-key="old"]').getAttribute('aria-checked')`), 'true');
    assert.equal(await p.evalJS(`document.querySelector('#bm [data-key="new"]').getAttribute('aria-checked')`), 'false');
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${TRIGGER}')`), true);
  });
});

test('FdyMenu: a raw menu nested in an item template opens and closes on its own; the outer Open is unchanged (#148)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.querySelector('#bn [data-fdy-menu]').dataset.fdyMenuReady === '1'`);
    await p.waitFor(`document.getElementById('raw-nested').dataset.fdyMenuReady === '1'`);
    await p.clickCenter('#bn > [data-fdy-menu] > button');
    await p.waitFor(`document.getElementById('bn-state').textContent === 'open'`);
    await p.clickCenter('#raw-trigger');
    await p.waitFor(`!document.getElementById('raw-list').hidden`);
    await p.clickCenter('#raw-item');
    await p.waitFor(`document.getElementById('raw-list').hidden`);
    assert.equal(await p.evalJS(`document.getElementById('bn-state').textContent`), 'open');
    assert.equal(await p.evalJS(`document.getElementById('bn-picked').textContent`), '');
    assert.equal(await p.evalJS(`!document.querySelector('#bn .fdy-menu').hidden`), true);
  });
});

test('FdyMenu: Shift+Tab from an item lands on the trigger, and the app\'s false finds the menu closed (#148)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const TRIGGER = '#bm [aria-haspopup="menu"]';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.querySelector('#bm [data-fdy-menu]').dataset.fdyMenuReady === '1'`);
    await p.evalJS(`document.querySelector('${TRIGGER}').focus()`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 'new'`);
    await p.pressKey('Tab', { shift: true });
    await p.waitFor(`document.querySelector('#bm .fdy-menu').hidden`);
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${TRIGGER}')`), true);
    await p.evalJS(`new Promise((r) => setTimeout(r, 300))`);
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${TRIGGER}')`), true);
    // Reopen, then Tab: focus must not return to the trigger when .NET's false arrives afterwards.
    // A document-level listener runs after the wrapper's own and reads the final defaultPrevented:
    // a cancelled Tab close would make the enhancer skip hiding, so the bridge must let it through.
    await p.evalJS(`window.__tabPrevented = null; document.addEventListener('fdy-menu-close', (e) => { window.__tabPrevented = e.defaultPrevented; })`);
    await p.pressKey('ArrowDown');
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 'new'`);
    await p.pressKey('Tab');
    await p.waitFor(`document.querySelector('#bm .fdy-menu').hidden`);
    assert.equal(await p.evalJS(`window.__tabPrevented`), false, 'the bridge must not cancel a Tab close');
    await p.evalJS(`new Promise((r) => setTimeout(r, 300))`);
    assert.equal(await p.evalJS(`document.activeElement === document.querySelector('${TRIGGER}')`), false);
  });
});

test('FdyMenu: a close request equal to the held false is applied directly, so the menu is not left open behind the app (#148)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const TRIGGER = '#bm [aria-haspopup="menu"]';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.querySelector('#bm [data-fdy-menu]').dataset.fdyMenuReady === '1'`);
    // Open through the raw API: the app still holds false, so Escape asks for the value it already holds.
    await p.evalJS(`FreedayMenu.open(document.querySelector('#bm [data-fdy-menu]'))`);
    await p.waitFor(`!document.querySelector('#bm .fdy-menu').hidden`);
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 'new'`);
    assert.equal(await p.evalJS(`document.getElementById('bm-state').textContent`), 'closed');
    await p.pressKey('Escape');
    await p.waitFor(`document.querySelector('#bm .fdy-menu').hidden`);
    assert.equal(await p.evalJS(`document.querySelector('${TRIGGER}').getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.evalJS(`document.getElementById('bm-state').textContent`), 'closed');
  });
});

test('FdyMenu: TriggerDisabled turning on while the menu is open closes it and reports false (#149)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const TRIGGER = '#bd [aria-haspopup="menu"]';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.querySelector('#bd [data-fdy-menu]').dataset.fdyMenuReady === '1'`);
    await p.clickCenter(TRIGGER);
    await p.waitFor(`document.getElementById('bd-state').textContent === 'open'`);
    await p.waitFor(`!document.querySelector('#bd .fdy-menu').hidden`);
    await p.clickCenter('#bd [data-key="lock"]');
    await p.waitFor(`document.querySelector('${TRIGGER}').disabled`);
    await p.waitFor(`document.querySelector('#bd .fdy-menu').hidden`);
    await p.waitFor(`document.getElementById('bd-state').textContent === 'closed'`);
    assert.equal(await p.evalJS(`document.querySelector('${TRIGGER}').getAttribute('aria-expanded')`), 'false');
    assert.equal(await p.evalJS(`document.querySelector('#bd .fdy-menu').contains(document.activeElement)`), false);
  });
});

test('FdyResizer: a drag reaches @bind-Size (#150)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const HANDLE = '#br > .fdy-resizer';
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.querySelector('${HANDLE}') && document.querySelector('${HANDLE}').dataset.fdyResizerReady === '1'`);
    assert.equal(await p.evalJS(`document.getElementById('br-size').textContent`), 'none');
    await p.evalJS(`document.getElementById('br').scrollIntoView({ block: 'center' })`);
    const { x, y } = await p.centerXY(HANDLE);
    await p.dragFromTo(x, y, x - 60, y);
    await p.waitFor(`document.getElementById('br-size').textContent === '360'`);
    assert.equal(await p.evalJS(`Math.round(document.getElementById('br-pane').getBoundingClientRect().width)`), 360);
    assert.equal(await p.evalJS(`document.querySelector('${HANDLE}').getAttribute('aria-valuenow')`), '360');
  });
});

test('a raw number group follows a bound value that a button sets from .NET (#153)', { skip }, async () => {
  await withPage(URL, async (p) => {
    const state = async () => JSON.parse(await p.evalJS(`JSON.stringify((() => {
      const [down, up] = document.querySelectorAll('#bq [data-fdy-number-step]');
      return { down: down.disabled, up: up.disabled, value: document.getElementById('bq-input').value };
    })())`));
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`document.getElementById('bq').dataset.fdyNumberReady === '1'`);
    assert.equal((await state()).down, true, 'bound to 0, minus starts disabled');
    await p.evalJS(`document.getElementById('bq').scrollIntoView({ block: 'center' })`);
    await p.clickCenter('#bq-three');
    await p.waitFor(`document.getElementById('bq-input').value === '3'`);
    assert.equal((await state()).down, false, 'the bound value 3 set from .NET enables minus');
    await p.clickCenter('#bq-zero');
    await p.waitFor(`document.getElementById('bq-input').value === '0'`);
    assert.equal((await state()).down, true, 'and setting 0 from .NET disables it again');
  });
});

test('FdyTimeline under Server: load more by a real click lands focus on the first new event and counts it (#timeline)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.getElementById('tl') && document.getElementById('tl').dataset.fdyTimelineReady === '1'`);
    await p.waitFor(`!document.querySelector('#tl .fdy-timeline-feed__load').hidden`);
    await p.evalJS(`document.getElementById('tl').scrollIntoView({ block: 'center' })`);
    await p.clickCenter('#tl .fdy-timeline-feed__load');
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 't3'`, { timeout: 10000 });
    assert.equal(await p.evalJS(`document.querySelector('[data-fdy-live="timeline"]').textContent.replace(/\\u00a0$/, '')`),
      '2 more events loaded. All activity loaded.');
    assert.equal(await p.evalJS(`document.querySelector('#tl .fdy-timeline-feed__load').hidden`), true);
  });
});

test('FdyTimeline under Server: a remote filter overtaken by another cancels its CancellationToken (#timeline)', { skip }, async () => {
  await withPage(URL, async (p) => {
    await p.waitFor('window.__interactive === true');
    await p.waitFor(`!!document.getElementById('tl') && document.getElementById('tl').dataset.fdyTimelineReady === '1'`);
    await p.evalJS(`document.getElementById('tl').scrollIntoView({ block: 'center' })`);
    await p.clickCenter('#tl .fdy-chip--filter[data-value="status"]');
    await p.clickCenter('#tl .fdy-chip--filter[data-value="note"]');
    await p.waitFor(`document.getElementById('tl-cancelled').textContent === '1'`, { timeout: 10000 });
  });
});
