/* Freeday, browser interaction harness (dev-only, zero runtime dependency).
 *
 * Drives a real headless Chrome over the DevTools Protocol to guard the class of
 * focus / blur / pointer bugs that `node --test` (jsdom-less, no layout) cannot see,
 * the ones that actually shipped: combo mouse-select (v1.6.1 vanilla, v1.13.1 adapters)
 * and datetime disabled/invalid propagation timing (v1.14.0). Trusted `Input.*` gestures
 * are mandatory: a synthetic `el.click()` skips the real focusout that hides those bugs
 * (see [[verify-interactive-ui-with-real-mouse]]).
 *
 * NOT part of the default `node --test` gate or CI, it needs a Chrome binary and lives
 * outside test/ on purpose. Run with `npm run test:browser`; it auto-skips when no Chrome
 * is found (set CHROME_BIN to point at one). Uses the isolated `chrome-headless-shell`
 * from the puppeteer cache because the machine's regular Chrome, when running, refuses to
 * bind a fresh --headless debug port.
 */
import { spawn } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { existsSync, mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { parse, compileScript } from 'vue/compiler-sfc';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(HERE);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A `waitFor` that ran out. Its own type, so a caller can relabel a timeout without relabelling a page that threw. */
class WaitTimeoutError extends Error {}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

/** Serve the repository over http://127.0.0.1 on a free port, for specs whose behaviour depends on a
 *  real origin. A file:// page in Chrome on Linux does not reliably keep one localStorage area across a
 *  reload: measured on the CI runner, 4 to 8 of 30 reloads opened an empty area and the next reload went
 *  back to the old one. Returns { url(pathFromRepoRoot), close() }. Only GET of files inside the repo. */
export async function serveRepo() {
  const server = createServer(async (req, res) => {
    try {
      const path = normalize(join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
      if (path !== REPO && !path.startsWith(REPO + sep)) { res.writeHead(403).end(); return; }
      const body = await readFile(path);
      res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' }).end(body);
    } catch (e) {
      res.writeHead(e.code === 'ENOENT' ? 404 : 500).end(String(e.code || e));
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  return {
    url: (rel) => `http://127.0.0.1:${port}/${rel.replace(/^\/+/, '')}`,
    close: () => new Promise((r) => server.close(() => r())),
  };
}

/** Locate a headless Chrome binary, or null when none is available (→ tests skip). */
export function findChrome() {
  const env = process.env.CHROME_BIN;
  if (env !== undefined && env !== '' && existsSync(env)) return env;
  const base = join(homedir(), '.cache', 'puppeteer', 'chrome-headless-shell');
  if (!existsSync(base)) return null;
  for (const version of readdirSync(base)) {
    const versionDir = join(base, version);
    let inner;
    try {
      inner = readdirSync(versionDir);
    } catch {
      continue;
    }
    for (const name of inner) {
      const bin = join(versionDir, name, 'chrome-headless-shell');
      if (existsSync(bin)) return bin;
    }
  }
  return null;
}

async function readDevToolsPort(userDataDir) {
  const portFile = join(userDataDir, 'DevToolsActivePort');
  for (let i = 0; i < 120; i++) {
    try {
      const raw = await readFile(portFile, 'utf8');
      const port = raw.split('\n')[0].trim();
      if (port !== '') return Number(port);
    } catch {
      /* not written yet */
    }
    await sleep(50);
  }
  throw new Error('Chrome never wrote DevToolsActivePort');
}

/* A launch is not an assertion, so retrying one weakens nothing.
 *
 * On a hosted runner three Chromes start at once (the suite runs at --test-concurrency=3) and one
 * of them sometimes dies before writing DevToolsActivePort, taking five or six coordinate tests red
 * with it as collateral. HANDOFF's answer was to re-run the job, which is right and costs a whole
 * release run each time: it refused 3.1.0 once, on a commit whose only changes were CSS widths.
 *
 * Each attempt gets its OWN profile directory — a half-initialised one is a reason the next launch
 * fails too — and Chrome's stderr is kept rather than discarded, so a launch that never recovers
 * says why instead of only that it did not appear. That was the other half of the problem: with
 * `stdio: 'ignore'` the process could explain itself and nobody was listening. */
const LAUNCH_ATTEMPTS = 3;

async function launchChrome(chrome, args) {
  let lastError = null;
  for (let attempt = 1; attempt <= LAUNCH_ATTEMPTS; attempt++) {
    const userDataDir = await mkdtemp(join(tmpdir(), 'fdy-cdp-'));
    let stderr = '';
    const proc = spawn(chrome, [`--user-data-dir=${userDataDir}`, ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    proc.stderr.on('data', (chunk) => { stderr += chunk; });
    proc.on('error', () => { /* surfaced by the port read failing below */ });
    try {
      const port = await readDevToolsPort(userDataDir);
      return { proc, userDataDir, port };
    } catch (err) {
      proc.kill();
      await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
      const said = stderr.trim().split('\n').filter(Boolean).slice(-3).join(' / ');
      lastError = new Error(
        `${err.message} (attempt ${attempt} of ${LAUNCH_ATTEMPTS})`
        + (said === '' ? ', and it printed nothing' : `, chrome said: ${said}`));
    }
  }
  throw lastError;
}

async function firstPageTarget(port) {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page' && typeof t.webSocketDebuggerUrl === 'string');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* devtools http not up yet */
    }
    await sleep(75);
  }
  throw new Error('no CDP page target');
}

/**
 * Launch Chrome on `fileUrl`, hand a driver to `fn`, then always tear the browser down.
 * The driver exposes just enough CDP to open a control and click it like a person would.
 */
export async function withPage(fileUrl, fn) {
  const chrome = findChrome();
  if (chrome === null) throw new Error('no Chrome binary (set CHROME_BIN)');
  /* chrome-headless-shell is headless by construction; a normal Chrome binary is not, and on a
     machine with no display it goes looking for one and dies. Telling the two apart is also what
     lets CHROME_BIN point at any installed Chrome, which is how #048 was settled, by running the
     same fixtures against a second engine. --no-sandbox only under CI: a developer keeps the
     sandbox, a hosted runner usually cannot have it.
     CHROME_HEADFUL=1 keeps a normal Chrome headful, for a machine that has a display (CI gives it
     one with xvfb-run). Chrome 158.0.8127.108 under --headless=new stops dispatching a <dialog>'s
     `close` once any modal dialog has been closed with Escape; the same binary headful fires it,
     so the headless mode was failing tests that real browsers pass. */
  const headless = chrome.includes('headless-shell') || process.env.CHROME_HEADFUL === '1' ? [] : ['--headless=new'];
  const sandbox = process.env.CI ? ['--no-sandbox'] : [];

  const { proc, userDataDir, port } = await launchChrome(chrome, [
    ...headless,
    ...sandbox,
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--window-size=1000,900',
    /* Not the fixture: a page given on the command line is the session's first document, and its
       localStorage writes were LOST on its first reload in full Chrome (the engine CI runs). Measured
       with full Chrome on a laptop: 2 of 72 reloads, always the first of a session, the value still
       absent half a second later. theme-pref failed so on CI three times. The fixture is loaded by
       an ordinary navigation below instead, which is how every real page arrives. */
    'about:blank',
  ]);

  let ws = null;
  try {
    const wsUrl = await firstPageTarget(port);
    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP socket error')), { once: true });
    });

    let nextId = 0;
    const pending = new Map();
    /* Every error the page reports, from the navigation on: an uncaught exception, a console.error or failed
       console.assert, and the browser's own error entries (a 404 for a script, a blocked request). A spec that
       requires a clean page asserts this is empty. */
    const errors = [];
    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        errors.push(`exception: ${d.exception && d.exception.description ? d.exception.description : d.text} (${d.url || ''}:${d.lineNumber + 1})`);
      } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'assert')) {
        errors.push(`console.${msg.params.type}: ` + msg.params.args.map((a) => a.value !== undefined ? String(a.value) : a.description || a.type).join(' '));
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        errors.push(`log: ${msg.params.entry.text} ${msg.params.entry.url || ''}`.trim());
      }
    });
    const cmd = (method, params = {}) =>
      new Promise((resolve) => {
        const id = ++nextId;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });

    const evalJS = async (expression) => {
      const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) {
        throw new Error('page eval threw: ' + JSON.stringify(r.result.exceptionDetails.exception));
      }
      return r.result && r.result.result ? r.result.result.value : undefined;
    };

    /* THROWS on timeout, and that is the whole point of the change. It used to return `false`, and
       most of its 191 callers never read the result: a wait that gave up then measured whatever the
       page happened to be and failed later on an assertion diff that named the wrong thing. CI
       found `['Code','Name','Row actions','Sortable actions']` against `[]` and the real sentence
       was "the Vue table never mounted inside four seconds on a loaded runner". A guard that can
       quietly not guard is the failure this suite kept repeating.

       No caller wants `false`: the few that read the result store it and assert it is truthy, and
       every `=== false` in the specs is inside the EXPRESSION, waiting for something to become
       false, not waiting for this function to give up. */
    const waitFor = async (expression, { timeout = 4000, interval = 50 } = {}) => {
      const deadline = Date.now() + timeout;
      for (;;) {
        if (await evalJS(`Boolean(${expression})`)) return true;
        if (Date.now() > deadline) {
          throw new WaitTimeoutError(`waited ${timeout}ms and this never became true: ${expression}`);
        }
        await sleep(interval);
      }
    };

    const centerOf = (selector) =>
      evalJS(
        `(() => { const el = document.querySelector(${JSON.stringify(selector)});
          if (!el) return null; const r = el.getBoundingClientRect();
          return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()`,
      );

    const clickAt = async (x, y) => {
      await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await sleep(40);
      await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await sleep(60);
    };

    /* A real pointer drag: press at one point, travel in steps, release at another. Pointer Events
       fire from these exactly as from a hand on a mouse, which a synthetic dispatch would not prove.
       `beforeRelease` runs with the button still held, to read the mid-drag state or press Escape. */
    const dragFromTo = async (x1, y1, x2, y2, beforeRelease) => {
      await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1 });
      await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', buttons: 1, clickCount: 1 });
      const steps = 8;
      for (let i = 1; i <= steps; i++) {
        const x = Math.round(x1 + ((x2 - x1) * i) / steps), y = Math.round(y1 + ((y2 - y1) * i) / steps);
        await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 });
        await sleep(16);
      }
      if (beforeRelease) await beforeRelease();
      await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', buttons: 1, clickCount: 1 });
      await sleep(60);
    };

    /* A finger: press at (x1,y1), hold `holdMs`, slide to (x2,y2) in steps, lift. Real touch input
       through CDP with touch emulation on, so the engine applies touch-action and scrolls the page
       for a swipe exactly as it would for a finger, which synthetic TouchEvents never do. */
    const touchDrag = async (x1, y1, x2, y2, holdMs) => {
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
      await sleep(holdMs);
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const x = Math.round(x1 + ((x2 - x1) * i) / steps), y = Math.round(y1 + ((y2 - y1) * i) / steps);
        await cmd('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
        await sleep(16);
      }
      await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(80);
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
    };

    /* A click is aimed at coordinates, so the target must have stopped moving before they are
       measured. The combo listbox animates in from translateY(-4px), and a click measured mid-flight
       lands 4px off, usually still inside the option, occasionally in the padding between two of
       them, which is a test that fails once a fortnight on a loaded runner and never on a laptop.
       The wait walks the ANCESTORS too: the animation runs on the listbox, not on the option being
       clicked. The wait is short and throws when it runs out, naming the target: an element under a
       permanently animating parent (a spinner, a shimmer) fails the click instead of hanging the suite. */
    const ANIMATION_SETTLE_MS = 600; // longer than --dur-slow; kit animations are all shorter
    /* The 600ms window assumes an animation starts when it is created. Headful Chrome can hold a
       top-layer entry animation (a toast, a confirmation) pending, with no first frame, for half a
       second, reporting playState 'running' and currentTime 0 the whole time, so the window ran out
       before anything had moved. The settle first waits for every animation on the target and its
       ancestors to have started, bounded, and only then counts the 600ms. */
    const ANIMATION_START_MS = 3000;

    /* A missing element reports nothing pending: stillMoving decides what a missing target means. */
    const stillPending = (selector) => `(function () {
      var el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      for (var n = el; n; n = n.parentElement) {
        var all = n.getAnimations ? n.getAnimations() : [];
        for (var i = 0; i < all.length; i++) {
          if (all[i].pending) return true;
        }
      }
      return false;
    })()`;

    const stillMoving = (selector) => `(function () {
      var el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return true;
      for (var n = el; n; n = n.parentElement) {
        var running = n.getAnimations ? n.getAnimations() : [];
        for (var i = 0; i < running.length; i++) {
          if (running[i].playState === 'running') return true;
        }
      }
      return false;
    })()`;

    /** Wait until `selector` and its ancestors have started every animation, then until none still runs. */
    const settle = async (selector, verb) => {
      try {
        await waitFor(`!${stillPending(selector)}`, { timeout: ANIMATION_START_MS });
      } catch (err) {
        if (!(err instanceof WaitTimeoutError)) throw err;
        throw new Error(`${verb} ${selector}: an animation on it or an ancestor was still waiting for its first frame after ${ANIMATION_START_MS}ms`, { cause: err });
      }
      try {
        await waitFor(`!${stillMoving(selector)}`, { timeout: ANIMATION_SETTLE_MS });
      } catch (err) {
        if (!(err instanceof WaitTimeoutError)) throw err;
        throw new Error(`${verb} ${selector}: an animation on it or an ancestor was still running after ${ANIMATION_SETTLE_MS}ms`, { cause: err });
      }
    };

    /* Does the point exist at all. A click is delivered to COORDINATES, so a target below the fold
       is clicked at a spot nobody can see and the run fails as an assertion three lines later,
       naming a symptom. That is what CI going red on a docs-only commit looked like: three
       coordinate-clicking specs failing at once on a runner whose window is not this laptop's.

       Interception is deliberately NOT judged here. The obvious rule — reject when something else
       is on top — fails on the kit's own stretch pattern, where .fdy-btn--stretch covers its card
       through an ::after pseudo-element that getBoundingClientRect cannot see, and a test clicking
       the card title is asserting exactly that the overlay takes it. A check with false positives
       on a documented pattern is worse than no check. */
    const hitTest = (selector, x, y) => `(function () {
      var el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return { ok: false, why: 'gone' };
      if (!document.elementFromPoint(${x}, ${y})) {
        return { ok: false, why: 'nothing', vw: innerWidth, vh: innerHeight,
                 rect: el.getBoundingClientRect().toJSON() };
      }
      return { ok: true };
    })()`;

    const clickCenter = async (selector) => {
      await settle(selector, 'clickCenter');
      /* Bring it into view first: a viewport shorter than the author's leaves the target below the
         fold, and a click at coordinates nobody can see is a silent no-op. */
      await evalJS(`(function () {
        var el = document.querySelector(${JSON.stringify(selector)});
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' });
        return true;
      })()`);
      await settle(selector, 'clickCenter');

      const c = await centerOf(selector);
      if (c === null) throw new Error('cannot click missing element: ' + selector);

      const hit = JSON.parse(await evalJS(`JSON.stringify(${hitTest(selector, '(' + c.x + ')', '(' + c.y + ')')})`));
      if (!hit.ok) {
        const detail = hit.why === 'gone'
          ? 'the element disappeared between measuring and clicking'
          : `the point is empty — viewport ${hit.vw}x${hit.vh}, element at ${JSON.stringify(hit.rect)}`;
        throw new Error(`click on ${selector} would not reach it: ${detail}`);
      }
      await clickAt(c.x, c.y);
    };

    /* A real key, not a synthetic KeyboardEvent, only a trusted one moves focus, which is the whole
       point when the claim under test is about tab order. */
    /* A key without its virtual-key code is delivered to the page but not acted on by the browser:
       Escape with vkCode 0 reaches a keydown listener yet never closes a native <dialog>, so a
       dismissal guard written with it passes for the wrong reason and reports a broken kit as fine. */
    const VK = { Tab: 9, Enter: 13, Escape: 27, Space: 32, End: 35, Home: 36,
                 ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
    /* The pointer resting on an element, no button: what a hover preview listens for. Brought into
       view and settled the way clickCenter is, for the same reason. */
    const hoverCenter = async (selector) => {
      await evalJS(`(function () {
        var el = document.querySelector(${JSON.stringify(selector)});
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center' });
        return true;
      })()`);
      await settle(selector, 'hoverCenter');
      const c = await centerOf(selector);
      if (c === null) throw new Error('cannot hover missing element: ' + selector);
      await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y });
      await sleep(40);
    };
    const pressKey = async (key, { shift = false } = {}) => {
      const vk = VK[key] || 0;
      const params = { key, code: key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: shift ? 8 : 0 };
      await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...params });
      await cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
      await sleep(40);
    };
    /* Enter as a keyboard types it: a keyDown WITH text, so the engine runs the button's activation
       behaviour (a click whose detail is 0). pressKey sends rawKeyDown without text, which a button
       ignores. */
    const pressEnter = async () => {
      const params = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
      await cmd('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', unmodifiedText: '\r', ...params });
      await cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
      await sleep(40);
    };

    /* Text as a keyboard would enter it into the focused field: real `input` events, which is what
       a framework's controlled input listens to. */
    const insertText = async (text) => {
      await cmd('Input.insertText', { text });
      await sleep(40);
    };

    /* The ACCESSIBLE NAME as the browser computes it, not textContent. CSS generated content never
       appears in textContent, so a tick painted through ::after is invisible to a DOM-level assert
       while a screen reader still reads it. Two kit features now hinge on that difference
       (.fdy-label--required and the combo's selected tick), so the guard has to ask the engine. */
    const axName = async (selector) => {
      await cmd('DOM.enable');
      await cmd('Accessibility.enable');
      const doc = await cmd('DOM.getDocument', { depth: -1 });
      const root = doc.result && doc.result.root ? doc.result.root.nodeId : null;
      if (root === null) throw new Error('no DOM root');
      const found = await cmd('DOM.querySelector', { nodeId: root, selector });
      const nodeId = found.result ? found.result.nodeId : 0;
      if (!nodeId) throw new Error('axName: no element for ' + selector);
      const ax = await cmd('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
      const nodes = (ax.result && ax.result.nodes) || [];
      const self = nodes[nodes.length - 1];
      return self && self.name ? self.name.value : null;
    };

    /* The accessible DESCRIPTION, computed by the engine for the same reason as axName: which
       aria-describedby targets are read depends on whether they are hidden and HOW they are
       referenced, a rule textContent knows nothing about (#068). */
    const axDescription = async (selector) => {
      await cmd('DOM.enable');
      await cmd('Accessibility.enable');
      const doc = await cmd('DOM.getDocument', { depth: -1 });
      const root = doc.result && doc.result.root ? doc.result.root.nodeId : null;
      if (root === null) throw new Error('no DOM root');
      const found = await cmd('DOM.querySelector', { nodeId: root, selector });
      const nodeId = found.result ? found.result.nodeId : 0;
      if (!nodeId) throw new Error('axDescription: no element for ' + selector);
      const ax = await cmd('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
      const nodes = (ax.result && ax.result.nodes) || [];
      const self = nodes[nodes.length - 1];
      return self && self.description ? self.description.value : null;
    };

    /* The VIEWPORT the page believes it has. Media queries and matchMedia('change') both respond
       to it, so this is what makes a responsive contract testable at all, and the only way to
       exercise the moment a layout CROSSES a breakpoint, which is where an app shell can strand an
       `inert` attribute on content nobody can reach any more. */
    /* Waits for the viewport to BE the size asked for, and then for a frame painted against it.
       This used to be `sleep(120)`, and 120ms is enough on an idle laptop and not always enough on
       a loaded CI runner: a measurement taken too early reads the OLD media query, so the failure
       lands on whichever assertion happened to lose the race rather than on the resize. That made
       `bottom-nav` look flaky for a long time, and it finally held up a release twice, failing a
       different test each run. A deadline is not a condition; this waits for the condition. */
    const setViewport = async (width, height) => {
      await cmd('Emulation.setDeviceMetricsOverride', {
        width, height, deviceScaleFactor: 1, mobile: false,
      });
      const resized = await waitFor(`window.innerWidth === ${width} && window.innerHeight === ${height}`);
      if (!resized) {
        throw new Error(`viewport never reported ${width}x${height}, so every measurement after `
          + 'this would have been taken against the previous one');
      }
      /* The right size is not yet a recalculated style on a painted frame. Two frames guarantee it:
         the first callback runs before the next paint, the second only after that paint happened. */
      await evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    };

    /* The OS light/dark setting, as a page sees it. Waits until matchMedia agrees, for the same
       reason setViewport waits for its size: a read before the switch lands reports the old one. */
    /* prefers-reduced-motion, for code that reads it. An enhancer that reads it once at init needs a
       reload after this; the emulation survives the navigation. */
    const setReducedMotion = async (on) => {
      await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }] });
      await waitFor(`matchMedia('(prefers-reduced-motion: reduce)').matches === ${on ? 'true' : 'false'}`);
    };
    const setColorScheme = async (scheme) => {
      await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
      const switched = await waitFor(`matchMedia('(prefers-color-scheme: ${scheme})').matches`);
      if (!switched) throw new Error(`prefers-color-scheme never reported ${scheme}`);
      /* `matches` flips at once, but the MediaQueryList change event is dispatched in the rendering
         step, and polling over CDP never runs one: a listener stays silent until a frame is drawn.
         Measured: no event after 4s of polling, one event after two animation frames. */
      await evalJS('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    };

    /* Every AX node UNDER an element, ignored ones included, the only instrument that can tell
       "the spec says this subtree is presentational" apart from "the browser actually prunes it".
       role="img" is Children Presentational per ARIA, but a UA is free to keep the nodes and leave
       the skipping to the AT, and a source read cannot see which one you got. */
    const axSubtree = async (selector) => {
      await cmd('DOM.enable');
      await cmd('Accessibility.enable');
      const doc = await cmd('DOM.getDocument', { depth: -1 });
      const root = doc.result && doc.result.root ? doc.result.root.nodeId : null;
      if (root === null) throw new Error('no DOM root');
      const found = await cmd('DOM.querySelector', { nodeId: root, selector });
      const nodeId = found.result ? found.result.nodeId : 0;
      if (!nodeId) throw new Error('axSubtree: no element for ' + selector);
      const q = await cmd('Accessibility.queryAXTree', { nodeId });
      return ((q.result && q.result.nodes) || []).map((n) => ({
        role: n.role ? n.role.value : null,
        name: n.name ? n.name.value : '',
        ignored: n.ignored === true,
      }));
    };

    /* The PIXEL the browser actually painted at a point.
     *
     * The only honest way to ask "is this on top?" once a modal <dialog> is involved. The obvious
     * instrument, elementFromPoint, answers a different question: a modal dialog makes the rest of
     * the document inert, so a hit test anywhere outside it returns the dialog whatever the paint
     * order is, it reports the dialog as "on top" of an element that is plainly visible above it.
     * Compositing cannot be argued with.
     *
     * Clipped to 1x1 so the PNG is one pixel: with no left or upper neighbour every PNG filter
     * type reduces to the identity, so the scanline is [filter, R, G, B(, A)] and needs no
     * unfiltering pass. scale 1 keeps one CSS pixel one device pixel.
     */
    const pixelAt = async (x, y) => {
      const shot = await cmd('Page.captureScreenshot', {
        format: 'png',
        clip: { x, y, width: 1, height: 1, scale: 1 },
      });
      const data = shot.result && shot.result.data;
      if (!data) throw new Error('pixelAt: no screenshot came back');
      const png = Buffer.from(data, 'base64');
      let offset = 8; // past the 8-byte signature
      const chunks = [];
      while (offset < png.length) {
        const length = png.readUInt32BE(offset);
        const type = png.toString('ascii', offset + 4, offset + 8);
        if (type === 'IDAT') chunks.push(png.subarray(offset + 8, offset + 8 + length));
        offset += 12 + length; // length + type + data + CRC
      }
      const raw = inflateSync(Buffer.concat(chunks));
      return { r: raw[1], g: raw[2], b: raw[3] };
    };

    /* Where a selector is on screen, for pixelAt. */
    const centerXY = async (selector) => {
      const c = await centerOf(selector);
      if (c === null) throw new Error('centerXY: no element for ' + selector);
      return c;
    };

    /* Chrome opens the fixture as its start page, and the socket can attach while the tab is still on
       about:blank, whose readyState is already "complete". A spec that waited only for that went on
       to read `document.documentElement` while the fixture's document was replacing it, and got
       null: palette-os-dark failed so in the 3.25.0 run, and six more specs wait the same way. The
       page is handed over once the fixture itself has loaded. */
    await cmd('Runtime.enable');
    await cmd('Log.enable');
    await cmd('Page.navigate', { url: fileUrl });
    await waitFor(`location.href !== 'about:blank' && document.readyState === 'complete'`, { timeout: 10000 });
    return await fn({ evalJS, waitFor, clickCenter, hoverCenter, clickAt, dragFromTo, touchDrag, cmd, pressKey, pressEnter, insertText, axName, axDescription, axSubtree, pixelAt, centerXY, setViewport, setColorScheme, setReducedMotion, errors });
  } finally {
    if (ws !== null) {
      try {
        ws.close();
      } catch {
        /* already closed */
      }
    }
    proc.kill();
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
}

const vueSfcPlugin = {
  name: 'vue-sfc',
  setup(build) {
    build.onLoad({ filter: /\.vue$/ }, async (args) => {
      const src = await readFile(args.path, 'utf8');
      const { descriptor } = parse(src, { filename: args.path });
      const id = 'fdy' + Buffer.from(args.path).toString('hex').slice(0, 8);
      const script = compileScript(descriptor, { id, inlineTemplate: true });
      return { contents: script.content, loader: script.lang === 'ts' ? 'ts' : 'js', resolveDir: dirname(args.path) };
    });
  },
};

/**
 * Bundle the Vue/React mount entries (framework runtime inlined) into self-contained
 * IIFEs the fixtures load over file://, no import maps, no dev server. Written to
 * browser/.build/ (gitignored). Call once before the adapter specs run.
 *
 * Every spec file runs in its own process, three at a time, and each one calls this, so one process
 * rewrites a bundle while another's page is loading it. esbuild writes by truncating first: measured
 * on a laptop, 27 of 90,477 reads during concurrent rebuilds saw a 0-byte file, and a page that loads
 * an empty script never mounts. On a CI runner that surfaced as `cfl-narrow` and `theme-pref` timing
 * out on the release tag while the same commit passed on main. So the bundles are built in memory and
 * each lands by rename, which is atomic on one filesystem: a reader sees the old file or the new one,
 * whole, and both hold the same code.
 */
export async function buildEntries() {
  const result = await esbuild.build({
    entryPoints: [
      join(HERE, 'entries', 'vue-combo.js'),
      join(HERE, 'entries', 'react-combo.tsx'),
      join(HERE, 'entries', 'vue-table-pageindex.js'),
      join(HERE, 'entries', 'react-table-pageindex.tsx'),
      join(HERE, 'entries', 'vue-cfl-clear.js'),
      join(HERE, 'entries', 'react-cfl-clear.tsx'),
      join(HERE, 'entries', 'vue-cal-drill.js'),
      join(HERE, 'entries', 'react-cal-drill.tsx'),
      join(HERE, 'entries', 'vue-table-pager-off.js'),
      join(HERE, 'entries', 'vue-table-pagesize.js'),
      join(HERE, 'entries', 'vue-cfl-multi.js'),
      join(HERE, 'entries', 'react-cfl-multi.tsx'),
      join(HERE, 'entries', 'vue-cfl-dialog-only.js'),
      join(HERE, 'entries', 'react-cfl-dialog-only.tsx'),
      join(HERE, 'entries', 'vue-table-label-hidden.js'),
      join(HERE, 'entries', 'react-table-label-hidden.tsx'),
      join(HERE, 'entries', 'vue-app-shell.js'),
      join(HERE, 'entries', 'react-app-shell.tsx'),
      join(HERE, 'entries', 'vue-table-select.js'),
      join(HERE, 'entries', 'react-table-select.tsx'),
      join(HERE, 'entries', 'vue-daterange.js'),
      join(HERE, 'entries', 'react-daterange.tsx'),
      join(HERE, 'entries', 'vue-daterange-single.js'),
      join(HERE, 'entries', 'react-daterange-single.tsx'),
      join(HERE, 'entries', 'vue-child-hydration.js'),
      join(HERE, 'entries', 'react-child-hydration.tsx'),
      join(HERE, 'entries', 'vue-cfl-async.js'),
      join(HERE, 'entries', 'react-cfl-async.tsx'),
      join(HERE, 'entries', 'react-table-process.tsx'),
      join(HERE, 'entries', 'vue-table-process.js'),
      join(HERE, 'entries', 'vue-modal-locked.js'),
      join(HERE, 'entries', 'vue-modal-keeps-open.js'),
      join(HERE, 'entries', 'react-modal-keeps-open.tsx'),
      join(HERE, 'entries', 'vue-modal-nested.js'),
      join(HERE, 'entries', 'react-modal-nested.tsx'),
      join(HERE, 'entries', 'react-modal-locked.tsx'),
      join(HERE, 'entries', 'vue-use-load.js'),
      join(HERE, 'entries', 'react-use-load.tsx'),
      join(HERE, 'entries', 'vue-table-empty.js'),
      join(HERE, 'entries', 'react-table-empty.tsx'),
      join(HERE, 'entries', 'vue-table-footer-text.js'),
      join(HERE, 'entries', 'react-table-footer-text.tsx'),
      join(HERE, 'entries', 'vue-table-forward-text.js'),
      join(HERE, 'entries', 'react-table-forward-text.tsx'),
      join(HERE, 'entries', 'vue-popover-align.js'),
      join(HERE, 'entries', 'vue-popover-vshow.js'),
      join(HERE, 'entries', 'react-popover-align.tsx'),
      join(HERE, 'entries', 'vue-table-loading-text.js'),
      join(HERE, 'entries', 'react-table-loading-text.tsx'),
      join(HERE, 'entries', 'vue-table-hover.js'),
      join(HERE, 'entries', 'react-table-hover.tsx'),
      join(HERE, 'entries', 'vue-monthpicker.js'),
      join(HERE, 'entries', 'react-monthpicker.tsx'),
      join(HERE, 'entries', 'vue-timepicker.js'),
      join(HERE, 'entries', 'react-timepicker.tsx'),
      join(HERE, 'entries', 'vue-form-required.js'),
      join(HERE, 'entries', 'react-form-required.tsx'),
      join(HERE, 'entries', 'vue-form-required-rest.js'),
      join(HERE, 'entries', 'react-form-required-rest.tsx'),
      join(HERE, 'entries', 'vue-autocomplete-attrs.js'),
      join(HERE, 'entries', 'react-autocomplete-attrs.tsx'),
      join(HERE, 'entries', 'vue-picker-in-modal.js'),
      join(HERE, 'entries', 'vue-page-scan.js'),
      join(HERE, 'entries', 'vue-sortable.js'),
      join(HERE, 'entries', 'vue-sortable-group.js'),
      join(HERE, 'entries', 'vue-board.js'),
      join(HERE, 'entries', 'vue-kanban.js'),
      join(HERE, 'entries', 'react-kanban.tsx'),
      join(HERE, 'entries', 'vue-kanban-lanes.js'),
      join(HERE, 'entries', 'react-kanban-lanes.tsx'),
      join(HERE, 'entries', 'vue-calendar.js'),
      join(HERE, 'entries', 'react-calendar.tsx'),
      join(HERE, 'entries', 'vue-calendar-move.js'),
      join(HERE, 'entries', 'react-calendar-move.tsx'),
      join(HERE, 'entries', 'vue-popover.js'),
      join(HERE, 'entries', 'react-popover.tsx'),
      join(HERE, 'entries', 'vue-empty-ref.js'),
      join(HERE, 'entries', 'react-empty-ref.tsx'),
      join(HERE, 'entries', 'vue-theme.js'),
      join(HERE, 'entries', 'react-theme.tsx'),
      join(HERE, 'entries', 'vue-shell-regions.js'),
      join(HERE, 'entries', 'react-shell-regions.tsx'),
      join(HERE, 'entries', 'vue-shell-resize.js'),
      join(HERE, 'entries', 'react-shell-resize.tsx'),
      join(HERE, 'entries', 'vue-menu.js'),
      join(HERE, 'entries', 'react-menu.tsx'),
      join(HERE, 'entries', 'vue-menu-header.js'),
      join(HERE, 'entries', 'react-menu-header.tsx'),
      join(HERE, 'entries', 'vue-trigger-disabled.js'),
      join(HERE, 'entries', 'react-trigger-disabled.tsx'),
      join(HERE, 'entries', 'vue-resizer.js'),
      join(HERE, 'entries', 'react-resizer.tsx'),
      join(HERE, 'entries', 'vue-chart-count.js'),
      join(HERE, 'entries', 'react-chart-count.tsx'),
      join(HERE, 'entries', 'vue-number.js'),
      join(HERE, 'entries', 'react-number.tsx'),
      join(HERE, 'entries', 'vue-timeline.js'),
      join(HERE, 'entries', 'react-timeline.tsx'),
      join(HERE, 'entries', 'vue-table-current.js'),
      join(HERE, 'entries', 'react-table-current.tsx'),
      join(HERE, 'entries', 'vue-table-freeze.js'),
      join(HERE, 'entries', 'react-table-freeze.tsx'),
    ],
    outdir: join(HERE, '.build'),
    write: false,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    logLevel: 'silent',
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_OPTIONS_API__: 'true',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
    plugins: [vueSfcPlugin],
  });
  mkdirSync(join(HERE, '.build'), { recursive: true });
  for (const file of result.outputFiles) {
    const temp = `${file.path}.${process.pid}.tmp`;
    writeFileSync(temp, file.contents);
    renameSync(temp, file.path);
  }
}
