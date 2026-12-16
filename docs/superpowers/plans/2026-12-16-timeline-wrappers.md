# Activity timeline wrappers (4.6.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Typed `FdyTimeline` for Vue, React and Blazor over the vanilla activity timeline, plus the vanilla changes the
wrappers need: days stop being landmarks, chips are off during load more, remote filters get an `AbortSignal`, and the
error paths stop leaving the feed busy or replacing the app's error.

**Architecture:** The vanilla enhancer `src/freeday-timeline.js` stays the single source of behaviour. Each wrapper
draws the feed markup from the layout core (`groupByDay`, mirrored in C# as `FdyTimelineLayout`), leaves every kit-owned
element empty, calls `FreedayTimeline.init(el, { loadMore, onFilter })`, and resolves the promise it hands the kit only
after its framework has drawn the app's answer. Blazor reaches the kit through `FreedayBlazor.timelineOn`, whose
callbacks invoke `[JSInvokable]` methods that run the app's `EventCallback`s.

**Tech Stack:** Plain JS enhancers (IIFE), Vue 3 SFC (`<script setup lang="ts" generic>`), React 18 TSX, Blazor
(.NET 8 RCL, bUnit, xUnit), real-Chrome browser tests over CDP (`browser/harness.mjs`), Blazor Server harness.

**Spec:** `docs/superpowers/specs/2026-12-15-timeline-wrappers-design.md`. Read it before starting a task.

## Global Constraints

- After any change under `src/freeday-*.js`, run `node tokens/build.mjs`: `dist/` is committed and `dist/*.js` must be
  byte-identical to `src/`. Browser fixtures load `dist/freeday.js`.
- Every new guard is seen red first: run it before the code it guards exists, or under the named mutation for a guard
  over existing behaviour. Revert the mutation after seeing red. Record the red output in your report.
- Interaction tests use real CDP input (`p.clickCenter`, `p.pressEnter`, `p.cmd('Input.dispatchKeyEvent', …)`), never
  a synthetic `.click()` for the behaviour under test.
- Components touch only Tier 2/3 tokens; no raw hex or px in component CSS. This plan adds no CSS.
- Code comments in English. Strict typing. No default parameter values in new functions. No flag parameters that switch
  behaviour. Throw explicitly; never swallow an error. Functional style; do not mutate inputs.
- All prose (COMPONENTS.md, NEXT-UP.md, docs/index.html, commit messages) is plain and has no em dash or en dash.
  Task 11 runs the `/humanizer:humanizer` pass over the branch's prose.
- Never commit anything under `improvement-notes/`. Never bypass the pre-commit hook.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Check the trailer after each
  commit (`git log -1 --format=%B`); amend only your own last commit if it is wrong.
- No `npm publish`, no tag, no version bump in this plan. The release is a separate step that needs the owner.
- `aria-disabled="true"`, not `disabled`, on chips during load more (spec §2.2).
- `onFilter(types, signal)`: the second argument is new; `loadMore()` gets no signal (spec §2.3).
- Wrapper prop names (Vue and React): `events`, `types`, `selected`, `filterMode`, `hasMore`, `loadMore`, `filter`,
  `autoLoad`, `headingLevel`, `today`, `hasDetails`; React adds `onSelectedChange`, `renderItem`, `renderDetails`,
  `id`. Blazor parameters: `Events`, `Types`, `Selected`/`SelectedChanged`, `FilterMode`, `HasMore`, `LoadMore`,
  `Filter`, `AutoLoad`, `HeadingLevel` (default 3), `Today`, `ItemTemplate`, `DetailsTemplate`, `HasDetails`,
  `AdditionalAttributes`.
- Blazor `LoadMore` is `EventCallback` and `Filter` is `EventCallback<FdyTimelineFilterRequest>` (spec §3.3).

## File map

| File | Task | Responsibility |
|---|---|---|
| `src/freeday-timeline.js` | 1, 2, 3, 4, 11 | vanilla behaviour changes, header comment |
| `src/freeday-chip.js` | 2 | an `aria-disabled` chip ignores a press |
| `browser/timeline.mjs`, `browser/fixtures/vanilla-timeline.html` | 1 to 4 | vanilla guards |
| `adapters/blazor/FdyTimelineTypes.cs`, `adapters/blazor/FdyTimelineLayout.cs` | 5 | C# types and the layout mirror |
| `test/blazor/FdyTimelineLayoutTests.cs`, `test/blazor/Freeday.Blazor.Tests.csproj` | 5 | mirror held to the shared fixtures |
| `adapters/vue/components/FdyTimeline.vue` | 6 | Vue wrapper |
| `adapters/react/components/FdyTimeline.tsx` | 7 | React wrapper |
| `browser/entries/timeline-events.js`, `browser/entries/vue-timeline.js`, `browser/entries/react-timeline.tsx` | 6, 7 | wrapper test apps |
| `browser/fixtures/vue-timeline.html`, `browser/fixtures/react-timeline.html` | 6, 7 | wrapper fixtures |
| `browser/timeline-wrappers.mjs` | 6, 7 | one suite for both stacks |
| `adapters/vue/index.js`, `index.d.ts`, `adapters/react/index.js`, `index.d.ts`, docs lists | 8 | exports and the typed docs |
| `adapters/blazor/FdyTimeline.razor`, `.razor.cs`, `adapters/blazor/freeday-blazor.js` | 9 | Blazor wrapper and bridge |
| `test/blazor/FdyTimelineTests.cs`, `browser/timeline-blazor.mjs`, `browser/fixtures/blazor-timeline.html` | 9 | Blazor guards |
| `test/blazor-server/Components/Pages/Harness.razor`, `browser/blazor-server.mjs` | 10 | Blazor Server proof |
| `COMPONENTS.md`, `docs/index.html`, `NEXT-UP.md` | 8, 9, 11 | docs |

---

### Task 1: Days are not landmarks

**Files:**
- Modify: `src/freeday-timeline.js` (paint, around lines 175-182; state at 65-67 and 586-591)
- Test: `browser/timeline.mjs` (test 1, around line 49)

**Interfaces:**
- Consumes: nothing.
- Produces: `.fdy-timeline-feed__day` carries no `aria-labelledby`; `.fdy-timeline-feed__date` gets no `id` from the kit.
  The state object `s` loses `prefix`; the module loses `seq`.

- [ ] **Step 1: Write the failing test**

In `browser/timeline.mjs`, add this helper after the `tick` helper (around line 46):

```js
/* The engine's computed role for one element, read the way the harness reads axName. */
const axRole = async (p, selector) => {
  await p.cmd('DOM.enable');
  await p.cmd('Accessibility.enable');
  const doc = await p.cmd('DOM.getDocument', { depth: -1 });
  const found = await p.cmd('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector });
  if (!found.result || !found.result.nodeId) throw new Error('axRole: no element for ' + selector);
  const ax = await p.cmd('Accessibility.getPartialAXTree', { nodeId: found.result.nodeId, fetchRelatives: false });
  const nodes = (ax.result && ax.result.nodes) || [];
  return nodes[nodes.length - 1].role.value;
};
```

In test 1 (`render: day headings, times, summaries and the filter row come from the kit`), replace:

```js
    assert.equal(await p.axName('#feed .fdy-timeline-feed__day[data-date="2026-12-14"]'), 'Yesterday', 'each day is a region named by its heading');
```

with:

```js
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-timeline-feed__day')].map((d) => [d.hasAttribute('aria-labelledby'), d.querySelector('.fdy-timeline-feed__date').id])`),
      [[false, ''], [false, ''], [false, '']], 'a day is no landmark: no aria-labelledby, and no heading id written for one');
    assert.notEqual(await axRole(p, '#feed .fdy-timeline-feed__day[data-date="2026-12-14"]'), 'region', 'a day is not a region landmark');
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test --test-name-pattern="render: day headings" browser/timeline.mjs`
Expected: FAIL on the `aria-labelledby` deepEqual (actual `[[true, 'fdy-timeline-1-2026-12-15'], …]`).

- [ ] **Step 3: Write minimal implementation**

In `src/freeday-timeline.js` `paint`, replace:

```js
      if (heading !== null) {
        if (!heading.id) heading.id = s.prefix + '-' + date;
        setAttr(day, 'aria-labelledby', heading.id);
        setText(heading, labelOf(root, date, today));
      }
```

with:

```js
      /* A plain section: a named one is a region landmark, and sixty days would flood the landmark list (spec
         2026-12-15-timeline-wrappers-design.md §2.1). Heading navigation still reaches every day. */
      if (heading !== null) setText(heading, labelOf(root, date, today));
```

Delete `var seq = 0;` (line 67). In `init`, replace:

```js
      prefix: 'fdy-timeline-' + (seq += 1), loadMore: calls.loadMore, onFilter: calls.onFilter,
```

with:

```js
      loadMore: calls.loadMore, onFilter: calls.onFilter,
```

Then run `node tokens/build.mjs`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test browser/timeline.mjs`
Expected: PASS, all tests (21).

- [ ] **Step 5: Commit**

```bash
git add src/freeday-timeline.js dist browser/timeline.mjs
git commit -m "fix(timeline): a day is a plain section, not a region landmark

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Chips are off during load more

**Files:**
- Modify: `src/freeday-chip.js:66-74` (click handler)
- Modify: `src/freeday-timeline.js` (`paint`, `update`)
- Test: `browser/timeline.mjs` (three new tests at the end)

**Interfaces:**
- Consumes: Task 1's `paint`.
- Produces: while `s.loading`, every `.fdy-chip--filter` in the feed's row has `aria-disabled="true"`, dropped when
  not loading. `freeday-chip.js` ignores a press on a chip with `aria-disabled="true"` (no `aria-pressed` change, no
  `fdy-chip-change`). `FreedayTimeline.init` on a feed that already has it (the update path) runs
  `FreedayChip.initAll(root)`, so a chip row the app redrew is hydrated again. Task 6, 7 and 9 rely on this.

- [ ] **Step 1: Write the failing tests**

Append to `browser/timeline.mjs`:

```js
/* Space on the focused element as a keyboard sends it: keyDown with the text, then keyUp. */
const pressSpace = async (p) => {
  const params = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 };
  await p.cmd('Input.dispatchKeyEvent', { type: 'keyDown', text: ' ', unmodifiedText: ' ', ...params });
  await p.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
};

test('chips are off while load more is pending, and come back after a failure', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    const disabled = () => json(p, `[...document.querySelectorAll('#feed .fdy-chip--filter')].map((c) => c.getAttribute('aria-disabled'))`);
    assert.deepEqual(await disabled(), [null, null, null]);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
    assert.deepEqual(await disabled(), ['true', 'true', 'true']);
    await p.clickCenter(chip('#feed', 'status'));
    await tick(p);
    assert.equal(await attr(p, chip('#feed', 'status'), 'aria-pressed'), 'true', 'a press on an off chip changes nothing');
    assert.deepEqual(await json(p, 'window.log'), []);
    assert.deepEqual(await json(p, 'window.calls.map((c) => c.fn)'), ['loadMore']);
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 503'))`);
    await p.waitFor(`document.querySelector('${LOAD}').textContent === 'Try again'`);
    assert.deepEqual(await disabled(), [null, null, null], 'the chips come back when the load fails');
  });
});

test('chips come back after a load that succeeds', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`window.deferred[0].resolve({ events: PAGE2, hasMore: true })`);
    await p.waitFor(`document.querySelector('${LOAD}').textContent === 'Load more'`);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#feed .fdy-chip--filter')].map((c) => c.getAttribute('aria-disabled'))`), [null, null, null]);
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.log.length === 1');
  });
});

test('freeday-chip: an aria-disabled chip ignores a click, Enter and Space', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`(() => {
      const g = document.createElement('div');
      g.id = 'plain';
      g.className = 'fdy-chips';
      g.setAttribute('data-fdy-chips', '');
      g.innerHTML = '<button class="fdy-chip fdy-chip--choice" type="button" data-value="a" aria-pressed="false" aria-disabled="true">A</button>'
        + '<button class="fdy-chip fdy-chip--filter" type="button" data-value="b" aria-pressed="false" aria-disabled="true">B</button>'
        + '<button class="fdy-chip fdy-chip--filter" type="button" data-value="c" aria-pressed="false">C</button>';
      document.body.prepend(g);
      FreedayChip.initAll(g);
      window.chipEvents = [];
      g.addEventListener('fdy-chip-change', (e) => window.chipEvents.push(e.detail.value));
    })()`);
    await p.clickCenter('#plain [data-value="a"]');
    await p.evalJS(`document.querySelector('#plain [data-value="b"]').focus()`);
    await p.pressEnter();
    await pressSpace(p);
    await tick(p);
    assert.deepEqual(await json(p, `[...document.querySelectorAll('#plain .fdy-chip')].map((c) => c.getAttribute('aria-pressed'))`), ['false', 'false', 'false']);
    assert.deepEqual(await json(p, 'window.chipEvents'), []);
    /* The control: the same keys on an enabled chip do press it, so the silence above is the rule, not the keys. */
    await p.evalJS(`document.querySelector('#plain [data-value="c"]').focus()`);
    await pressSpace(p);
    await p.waitFor('window.chipEvents.length === 1');
    assert.equal(await attr(p, '#plain [data-value="c"]', 'aria-pressed'), 'true');
  });
});

test('init on a feed that has it hydrates a chip row the app redrew', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`(() => {
      const feed = document.getElementById('feed');
      const fresh = document.createElement('div');
      fresh.className = 'fdy-chips fdy-timeline-feed__filters';
      fresh.setAttribute('data-fdy-chips', '');
      fresh.innerHTML = TYPES.map((t) => '<button class="fdy-chip fdy-chip--filter" type="button" data-value="' + t.value + '" aria-pressed="true">' + t.label + ' (new)</button>').join('');
      feed.querySelector('.fdy-timeline-feed__filters').replaceWith(fresh);
      FreedayTimeline.init(feed, { loadMore: OPTS.loadMore, onFilter: null });
    })()`);
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.log.length === 1');
    assert.deepEqual(await json(p, 'window.log'), [['payment', 'status']]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test --test-name-pattern="chips|aria-disabled chip|redrew" browser/timeline.mjs`
Expected: FAIL. "chips are off" fails on `['true','true','true']` (actual nulls); "aria-disabled chip" fails on
`aria-pressed` (A turned `true`); "redrew" times out on `window.log.length === 1`. "chips come back after a load that
succeeds" may already pass (render rebuilds the row); that is fine, it guards the success path.

- [ ] **Step 3: Write minimal implementation**

`src/freeday-chip.js`, in `initGroup`, replace:

```js
      chip.addEventListener('click', function () {
        var wasPressed = chip.getAttribute('aria-pressed') === 'true';
```

with:

```js
      chip.addEventListener('click', function () {
        /* aria-disabled keeps the chip focusable, so the press has to be refused here (Enter and Space arrive as click). */
        if (chip.getAttribute('aria-disabled') === 'true') return;
        var wasPressed = chip.getAttribute('aria-pressed') === 'true';
```

`src/freeday-timeline.js`, in `paint`, after the line `var busy = s.loading || s.filtering;` add:

```js
    /* Off while a load is pending, so nothing can overtake it (spec 2026-12-15-timeline-wrappers-design.md §2.2). The
       kit owns each chip's aria-disabled in a feed. */
    chips.forEach(function (c) { if (s.loading) setAttr(c, 'aria-disabled', 'true'); else dropAttr(c, 'aria-disabled'); });
```

In `update`, replace:

```js
    s.applied = pressedOf(root);
    paint(root);
```

with:

```js
    s.applied = pressedOf(root);
    /* A chip row the app redrew (a wrapper keyed it on new labels) has no listeners yet. */
    if (window.FreedayChip) window.FreedayChip.initAll(root);
    paint(root);
```

Run `node tokens/build.mjs`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test browser/timeline.mjs`
Expected: PASS, every test.

- [ ] **Step 5: Mutation check**

Delete the `aria-disabled` line in `paint`, rebuild, run "chips are off": FAIL. Restore. Delete the guard in
`freeday-chip.js`, rebuild, run "aria-disabled chip": FAIL. Restore. Delete the `initAll` line in `update`, rebuild,
run "redrew": FAIL. Restore and rebuild.

- [ ] **Step 6: Commit**

```bash
git add src/freeday-chip.js src/freeday-timeline.js dist browser/timeline.mjs
git commit -m "feat(timeline): chips are off while load more is pending, and an aria-disabled chip ignores a press

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Remote filters get an `AbortSignal`

**Files:**
- Modify: `src/freeday-timeline.js` (`changeFilter`, `init` state, `destroy`)
- Modify: `browser/fixtures/vanilla-timeline.html` (record signals)
- Test: `browser/timeline.mjs`

**Interfaces:**
- Consumes: Task 2.
- Produces: `onFilter(types, signal)`. `s.abort` holds the pending call's `AbortController` or `null`. A change while a
  call is pending aborts it; `destroy()` aborts it. A rejection whose `name` is `AbortError` from a call the kit aborted
  is dropped (no error text, no announcement, not thrown). Task 9's bridge maps a .NET rejection after abort to an
  `AbortError` and relies on this.

- [ ] **Step 1: Make the fixture record signals**

In `browser/fixtures/vanilla-timeline.html`, after `window.errors = [];` add `window.signals = [];`, and replace:

```js
    onFilter: query.has('remote') ? function (types) { return pending('onFilter', [types]); } : null,
```

with:

```js
    onFilter: query.has('remote') ? function (types, signal) { window.signals.push(signal); return pending('onFilter', [types]); } : null,
```

- [ ] **Step 2: Write the failing tests**

Append to `browser/timeline.mjs`:

```js
test('a second remote change aborts the first signal, and its AbortError shows nothing', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.calls.length === 2');
    assert.deepEqual(await json(p, 'window.signals.map((s) => s instanceof AbortSignal && s.aborted)'), [true, false]);
    await p.evalJS(`window.deferred[0].reject(new DOMException('stopped', 'AbortError'))`);
    await tick(p);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__error'), true);
    assert.deepEqual(await json(p, 'window.errors'), [], 'the abort was the kit\\'s own request: not thrown again');
    await p.evalJS(`window.deferred[1].resolve({ events: PAGE1.filter((e) => e.type === 'payment'), hasMore: false })`);
    await p.waitFor('window.log.length === 1');
    assert.deepEqual(await json(p, 'window.log'), [['payment']]);
  });
});

test('an overtaken remote call that fails for another reason is still thrown', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.clickCenter(chip('#feed', 'note'));
    await p.waitFor('window.calls.length === 2');
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 500'))`);
    await p.waitFor(`window.errors.includes('HTTP 500')`);
    assert.equal(await hidden(p, '#feed .fdy-timeline-feed__error'), true, 'not current, so not shown');
  });
});

test('destroy() aborts a pending remote filter', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`FreedayTimeline.init(document.getElementById('feed'), { loadMore: OPTS.loadMore, onFilter: OPTS.onFilter }).destroy()`);
    assert.equal(await p.evalJS('window.signals[0].aborted'), true);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `node --test --test-name-pattern="abort|overtaken|destroy\\(\\)" browser/timeline.mjs`
Expected: FAIL. The first fails on the signals (`[false, false]`, since `signal` is undefined); "destroy" fails reading
`.aborted` of undefined. "overtaken" may pass already; it guards that the drop is narrow.

- [ ] **Step 4: Write minimal implementation**

In `init`, in the state literal, replace:

```js
      gen: 0, loading: false, filtering: false, error: null, applied: pressedOf(root),
```

with:

```js
      gen: 0, loading: false, filtering: false, error: null, applied: pressedOf(root), abort: null,
```

In `changeFilter`, replace from `s.gen += 1;` down to the end of the function's `return call(...)…;` statement with:

```js
    s.gen += 1;
    var gen = s.gen;
    var current = function () { return state.get(root) === s && s.gen === gen; };
    /* The change overtakes any pending call: abort it, the latest change still wins (spec §2.3). */
    if (s.abort !== null) s.abort.abort();
    var ctrl = new AbortController();
    s.abort = ctrl;
    s.filtering = true;
    s.loading = false;
    s.error = null;
    paint(root);
    return call(s.onFilter, [types.slice(), ctrl.signal], 'onFilter').then(function (page) {
      if (s.abort === ctrl) s.abort = null;
      if (!current()) return;
      var drawn = store.get(root);
      if (drawn !== undefined) {
        var next = readPage(page, 'onFilter');
        s.filtering = false;
        s.applied = types.slice();
        render(root, next.events, optsWith(drawn, { selected: types.slice(), hasMore: next.hasMore }));
      } else {
        s.filtering = false;
        s.applied = types.slice();
        paint(root);
      }
      settle(root, s, drawn !== undefined, function () { afterFilter(root, types); });
    }).then(null, function (err) {
      if (s.abort === ctrl) s.abort = null;
      /* The kit asked for this abort, so an AbortError is its own answer: dropped. Anything else goes on. */
      if (ctrl.signal.aborted && err !== null && typeof err === 'object' && err.name === 'AbortError') return;
      if (current()) {
        s.filtering = false;
        s.error = 'filter';
        chipsOf(root).forEach(function (c) { setAttr(c, 'aria-pressed', s.applied.indexOf(valueOf(c)) === -1 ? 'false' : 'true'); });
        paint(root);
        announce(root, textOf(root, 'timelineFilterFailed', {}));
      }
      throw err;
    });
```

In `destroy`, after `if (s.io !== null) s.io.disconnect();` add:

```js
    if (s.abort !== null) s.abort.abort();
```

Run `node tokens/build.mjs`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test browser/timeline.mjs`
Expected: PASS, every test.

- [ ] **Step 6: Mutation check**

Remove `if (s.abort !== null) s.abort.abort();` from `changeFilter`: the first test goes red. Restore. Remove the
`AbortError` return line: the first test goes red (`window.errors` holds `stopped`). Restore. Rebuild.

- [ ] **Step 7: Commit**

```bash
git add src/freeday-timeline.js dist browser/timeline.mjs browser/fixtures/vanilla-timeline.html
git commit -m "feat(timeline): remote filters get an AbortSignal; an overtaken or destroyed call is aborted

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Error paths

**Files:**
- Modify: `src/freeday-timeline.js` (`loadMore`, `changeFilter`, a new `paintAfterFailure`)
- Modify: `browser/fixtures/vanilla-timeline.html` (record page errors and `console.error`)
- Test: `browser/timeline.mjs`

**Interfaces:**
- Consumes: Task 3's `changeFilter`.
- Produces: `check(root, s)` runs before `loading`/`filtering` is set. In both rejection handlers the announcement comes
  first, a `paint` error goes to `console.error`, and the app's error is the one thrown again.

- [ ] **Step 1: Make the fixture record errors**

In `browser/fixtures/vanilla-timeline.html`, after the `unhandledrejection` listener add:

```js
  /* A throw inside a listener (broken markup) is recorded too, and so is what the kit sends to console.error. */
  window.pageErrors = [];
  window.addEventListener('error', function (e) { window.pageErrors.push(e.message); e.preventDefault(); });
  window.consoleErrors = [];
  var consoleError = console.error;
  console.error = function (err) {
    window.consoleErrors.push(err && err.message ? err.message : String(err));
    consoleError.apply(console, arguments);
  };
```

- [ ] **Step 2: Write the failing tests**

Append to `browser/timeline.mjs`. Removing a chip's `data-value` breaks the markup check without a repaint, because
`data-value` is not an attribute the kit observes.

```js
test('broken markup throws before the feed turns busy, so the next press still loads', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.evalJS(`document.querySelector('${chip('#feed', 'status')}').removeAttribute('data-value')`);
    await p.clickCenter(LOAD);
    await tick(p);
    assert.deepEqual(await json(p, 'window.calls'), []);
    assert.match(await p.evalJS('window.pageErrors.join("|")'), /every filter chip needs a data-value/);
    assert.equal(await p.evalJS(`document.getElementById('feed').hasAttribute('aria-busy')`), false);
    await p.evalJS(`document.querySelector('#feed .fdy-chip--filter:not([data-value])').setAttribute('data-value', 'status')`);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
  });
});

test('a failed load with broken markup throws the app\'s error, announces it, and logs the markup error', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html'), async (p) => {
    await open(p);
    await p.clickCenter(LOAD);
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`document.querySelector('${chip('#feed', 'status')}').removeAttribute('data-value')`);
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 503'))`);
    await p.waitFor('window.errors.length === 1');
    assert.deepEqual(await json(p, 'window.errors'), ['HTTP 503'], 'the app\'s error, never a markup TypeError');
    assert.equal(await said(p), 'Could not load more activity.');
    assert.match(await p.evalJS('window.consoleErrors.join("|")'), /every filter chip needs a data-value/);
  });
});

test('a failed remote filter with broken markup throws the app\'s error and announces it', { skip }, async () => {
  await withPage(fixture('vanilla-timeline.html') + '?remote', async (p) => {
    await open(p);
    await p.clickCenter(chip('#feed', 'status'));
    await p.waitFor('window.calls.length === 1');
    await p.evalJS(`document.querySelector('${chip('#feed', 'note')}').removeAttribute('data-value')`);
    await p.evalJS(`window.deferred[0].reject(new Error('HTTP 502'))`);
    await p.waitFor('window.errors.length === 1');
    assert.deepEqual(await json(p, 'window.errors'), ['HTTP 502']);
    assert.equal(await said(p), 'Could not apply the filter.');
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `node --test --test-name-pattern="broken markup" browser/timeline.mjs`
Expected: FAIL. The first: the second press never calls `loadMore` (`s.loading` stuck true) and times out. The second
and third: `window.errors` holds the markup `TypeError` message, not `HTTP 503`/`HTTP 502`.

- [ ] **Step 4: Write minimal implementation**

Add after `settle` in `src/freeday-timeline.js`:

```js
  /* paint after the app's failure: a markup error goes to the console, so the error thrown again stays the app's. */
  function paintAfterFailure(root) {
    try {
      paint(root);
    } catch (markup) {
      console.error(markup);
    }
  }
```

In `loadMore`, replace:

```js
    if (s.loading || s.filtering || s.loadMore === null) return null;
    var gen = s.gen;
```

with:

```js
    if (s.loading || s.filtering || s.loadMore === null) return null;
    /* Before any flag: broken markup throws here without leaving the feed busy. */
    check(root, s);
    var gen = s.gen;
```

and replace its rejection handler:

```js
    }).then(null, function (err) {
      if (current()) {
        s.loading = false;
        s.error = 'more';
        if (!byButton) s.autoFailed = true;
        paint(root);
        watch(root);
        announce(root, textOf(root, 'timelineMoreFailed', {}));
      }
      throw err;
    });
```

with:

```js
    }).then(null, function (err) {
      if (current()) {
        s.loading = false;
        s.error = 'more';
        if (!byButton) s.autoFailed = true;
        announce(root, textOf(root, 'timelineMoreFailed', {}));
        paintAfterFailure(root);
        watch(root);
      }
      throw err;
    });
```

In `changeFilter` (the remote branch from Task 3), insert `check(root, s);` right before `s.gen += 1;`, and in its
rejection handler replace:

```js
        paint(root);
        announce(root, textOf(root, 'timelineFilterFailed', {}));
```

with:

```js
        announce(root, textOf(root, 'timelineFilterFailed', {}));
        paintAfterFailure(root);
```

Run `node tokens/build.mjs`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test browser/timeline.mjs`
Expected: PASS, every test.

- [ ] **Step 6: Commit**

```bash
git add src/freeday-timeline.js dist browser/timeline.mjs browser/fixtures/vanilla-timeline.html
git commit -m "fix(timeline): check markup before the feed turns busy, and keep the app's error over a markup error

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Blazor types and the layout mirror

**Files:**
- Create: `adapters/blazor/FdyTimelineTypes.cs`
- Create: `adapters/blazor/FdyTimelineLayout.cs`
- Create: `test/blazor/FdyTimelineLayoutTests.cs`
- Modify: `test/blazor/Freeday.Blazor.Tests.csproj` (link the timeline fixtures)

**Interfaces:**
- Consumes: `test/fixtures/timeline/cases.json` and `expected.json` (shared with the JS core).
- Produces (namespace `Freeday.Blazor`):
  - `enum FdyTimelineLevel { Success, Warning, Danger, Muted }`
  - `enum FdyTimelineFilterMode { Local, Remote }`
  - `record FdyTimelineEvent(string Key, string At, string Type, string Title)` with `string? Text { get; init; }` and
    `FdyTimelineLevel? Level { get; init; }`, not sealed
  - `sealed record FdyTimelineType(string Value, string Label)`
  - `sealed record FdyTimelineDay<TEvent>(string Date, IReadOnlyList<TEvent> Events) where TEvent : FdyTimelineEvent`
  - `sealed record FdyTimelineFilterApplied(IReadOnlyList<string> Types)`
  - `sealed record FdyTimelineFilterRequest(IReadOnlyList<string> Types, CancellationToken Cancellation)`
  - `static IReadOnlyList<FdyTimelineDay<TEvent>> FdyTimelineLayout.GroupByDay<TEvent>(IReadOnlyList<TEvent> events)`;
    throws `ArgumentException` where the core throws `TypeError`, `ArgumentOutOfRangeException` where it throws
    `RangeError`.

- [ ] **Step 1: Write the failing test**

Add to `test/blazor/Freeday.Blazor.Tests.csproj`, inside the `ItemGroup` that links the calendar fixtures:

```xml
    <!-- The timeline layout fixtures the JS core is held to; FdyTimelineLayoutTests runs the C# mirror on them. -->
    <None Include="../fixtures/timeline/*.json" LinkBase="fixtures/timeline" CopyToOutputDirectory="PreserveNewest" />
```

Create `test/blazor/FdyTimelineLayoutTests.cs`:

```csharp
using System.Text.Json.Nodes;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyTimelineLayout against test/fixtures/timeline: the cases and golden output the JS core is held to.</summary>
public class FdyTimelineLayoutTests
{
    private static readonly string Dir = Path.Combine(AppContext.BaseDirectory, "fixtures", "timeline");

    /// <summary>Cases C#'s types rule out before the layout runs: a number as text, and events that are no list.</summary>
    private static readonly HashSet<string> JsOnly = new(StringComparer.Ordinal) { "text-not-string", "not-an-array" };

    private static JsonArray Cases() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "cases.json")))!.AsArray();

    private static JsonObject Expected() => JsonNode.Parse(File.ReadAllText(Path.Combine(Dir, "expected.json")))!.AsObject();

    public static IEnumerable<object[]> Names() => Cases()
        .Select(c => c!["name"]!.GetValue<string>())
        .Where(n => !JsOnly.Contains(n))
        .Select(n => new object[] { n });

    /// <summary>An unknown level string becomes an undefined enum value, which the layout refuses as the core does.</summary>
    private static FdyTimelineLevel? Level(JsonNode? node) => node?.GetValue<string>() switch
    {
        null => null,
        "success" => FdyTimelineLevel.Success,
        "warning" => FdyTimelineLevel.Warning,
        "danger" => FdyTimelineLevel.Danger,
        "muted" => FdyTimelineLevel.Muted,
        _ => (FdyTimelineLevel)(-1),
    };

    private static IReadOnlyList<FdyTimelineEvent> Events(JsonNode c) => c["events"]!.AsArray()
        .Select(e => new FdyTimelineEvent(e!["key"]!.GetValue<string>(), e["at"]!.GetValue<string>(),
            e["type"]?.GetValue<string>()!, e["title"]?.GetValue<string>()!)
        {
            Text = e["text"]?.GetValue<string>(),
            Level = Level(e["level"]),
        })
        .ToList();

    private static JsonNode Run(JsonNode c) => new JsonArray(FdyTimelineLayout.GroupByDay(Events(c))
        .Select(d => (JsonNode)new JsonObject
        {
            ["date"] = d.Date,
            ["keys"] = new JsonArray(d.Events.Select(e => (JsonNode)JsonValue.Create(e.Key)!).ToArray()),
        })
        .ToArray());

    [Theory]
    [MemberData(nameof(Names))]
    public void Matches_the_js_core(string name)
    {
        var c = Cases().First(x => x!["name"]!.GetValue<string>() == name)!;
        var expected = Expected()[name]!;
        var throws = expected is JsonObject o ? o["throws"]?.GetValue<string>() : null;
        if (throws == "TypeError") { Assert.Throws<ArgumentException>(() => Run(c)); return; }
        if (throws == "RangeError") { Assert.Throws<ArgumentOutOfRangeException>(() => Run(c)); return; }
        var actual = Run(c);
        Assert.True(JsonNode.DeepEquals(expected, actual), $"{name}\nexpected {expected.ToJsonString()}\nactual   {actual.ToJsonString()}");
    }

    [Fact]
    public void A_zone_names_the_event()
    {
        var e = Assert.Throws<ArgumentException>(() => FdyTimelineLayout.GroupByDay(
            new[] { new FdyTimelineEvent("z", "2026-12-15T09:00Z", "note", "T") }));
        Assert.Contains("\"z\"", e.Message);
        Assert.Contains("time zone", e.Message);
    }

    [Fact]
    public void Returns_the_callers_own_objects()
    {
        var ev = new FdyTimelineEvent("a", "2026-12-15T09:00", "note", "A");
        Assert.Same(ev, FdyTimelineLayout.GroupByDay(new[] { ev })[0].Events[0]);
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:blazor`
Expected: build FAIL, `FdyTimelineEvent` and `FdyTimelineLayout` do not exist.

- [ ] **Step 3: Write the types**

Create `adapters/blazor/FdyTimelineTypes.cs`:

```csharp
namespace Freeday.Blazor;

/// <summary>An event's status: the item modifier (<c>fdy-timeline__item--success</c> and the rest). Null is neutral.</summary>
public enum FdyTimelineLevel { Success, Warning, Danger, Muted }

/// <summary>Where a type filter runs: in the browser (<c>Local</c>), or in the app through <c>Filter</c> (<c>Remote</c>).</summary>
public enum FdyTimelineFilterMode { Local, Remote }

/// <summary>One event of an <see cref="FdyTimeline{TEvent}"/>. <see cref="At"/> is wall-clock
/// <c>YYYY-MM-DDTHH:mm</c>, optional seconds and fraction, with no zone: a Z or an offset throws. <see cref="Type"/> is
/// the event type a filter chip shows. Title and text are written as text, never as markup. Not sealed: an app's
/// record can inherit it and add its own fields, which the templates then see.</summary>
public record FdyTimelineEvent(string Key, string At, string Type, string Title)
{
    /// <summary>The line under the title; null or empty draws none.</summary>
    public string? Text { get; init; }

    /// <summary>The status modifier; null is neutral.</summary>
    public FdyTimelineLevel? Level { get; init; }
}

/// <summary>One chip of the filter row: the event type it shows, and its label.</summary>
public sealed record FdyTimelineType(string Value, string Label);

/// <summary>One day of the feed, <c>YYYY-MM-DD</c>, with its events newest first.</summary>
public sealed record FdyTimelineDay<TEvent>(string Date, IReadOnlyList<TEvent> Events) where TEvent : FdyTimelineEvent;

/// <summary><c>fdy-timeline-filter</c> as it crosses from JS: the selection the kit applied.</summary>
public sealed record FdyTimelineFilterApplied(IReadOnlyList<string> Types);

/// <summary>A remote filter call handed to <c>Filter</c>: the types to show, and a token the component cancels when the
/// kit aborts the call (a later change overtook it, or the component went away).</summary>
public sealed record FdyTimelineFilterRequest(IReadOnlyList<string> Types, CancellationToken Cancellation);
```

- [ ] **Step 4: Write the layout mirror**

Create `adapters/blazor/FdyTimelineLayout.cs`:

```csharp
using System.Globalization;
using System.Text.RegularExpressions;

namespace Freeday.Blazor;

/// <summary>
/// The activity timeline's layout core, a mirror of <c>adapters/core/timeline-layout.js</c> held to the same fixtures
/// (test/fixtures/timeline): days newest first, events newest first inside a day, equal times in input order. Times are
/// read as wall-clock values, so no zone moves an event. Where the JS core throws <c>TypeError</c> this throws
/// <see cref="ArgumentException"/>, and <see cref="ArgumentOutOfRangeException"/> where it throws <c>RangeError</c>.
/// </summary>
public static class FdyTimelineLayout
{
    private static readonly Regex WallRe = new("^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\\.([0-9]{1,9}))?)?\\z", RegexOptions.CultureInvariant);
    private static readonly Regex ZoneRe = new("T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})\\z", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase);

    /// <summary>One checked event with its wall-clock time in milliseconds and its input index for the stable sort.</summary>
    private sealed record Row<TEvent>(TEvent Event, long At, string Day, int Index);

    /// <summary>The events grouped by day. Returns the caller's own objects.</summary>
    /// <exception cref="ArgumentException">A null list or event, an empty or repeated key, an <c>At</c> that is not
    /// wall-clock time, an empty type or a null title.</exception>
    /// <exception cref="ArgumentOutOfRangeException">A <c>Level</c> outside the enum.</exception>
    public static IReadOnlyList<FdyTimelineDay<TEvent>> GroupByDay<TEvent>(IReadOnlyList<TEvent> events) where TEvent : FdyTimelineEvent
    {
        if (events is null) throw new ArgumentException("timeline: events must be a list, got null.", nameof(events));
        HashSet<string> seen = new(StringComparer.Ordinal);
        List<Row<TEvent>> rows = new(events.Count);
        for (int i = 0; i < events.Count; i++)
        {
            TEvent ev = events[i] ?? throw new ArgumentException($"timeline: event {i} must be an object.", nameof(events));
            if (string.IsNullOrEmpty(ev.Key)) throw new ArgumentException($"timeline: event {i} needs a non-empty string key.", nameof(events));
            if (!seen.Add(ev.Key)) throw new ArgumentException($"timeline: event \"{ev.Key}\" appears twice; every key must be unique.", nameof(events));
            long at = ReadAt(ev.Key, ev.At);
            if (string.IsNullOrEmpty(ev.Type)) throw Refuse(ev.Key, "type", ev.Type, "must be a non-empty string.");
            if (ev.Title is null) throw Refuse(ev.Key, "title", null, "must be a string.");
            if (ev.Level is { } level && !Enum.IsDefined(level))
            {
                throw new ArgumentOutOfRangeException(nameof(events), level,
                    $"timeline: event \"{ev.Key}\" level {(int)level} is not Success, Warning, Danger, Muted or null.");
            }
            rows.Add(new Row<TEvent>(ev, at, ev.At[..10], i));
        }
        rows.Sort((a, b) => b.At != a.At ? b.At.CompareTo(a.At) : a.Index.CompareTo(b.Index));
        List<FdyTimelineDay<TEvent>> days = new();
        List<TEvent>? open = null;
        string? openDate = null;
        foreach (Row<TEvent> row in rows)
        {
            if (open is not null && openDate == row.Day)
            {
                open.Add(row.Event);
                continue;
            }
            open = new List<TEvent> { row.Event };
            openDate = row.Day;
            days.Add(new FdyTimelineDay<TEvent>(row.Day, open));
        }
        return days;
    }

    /// <summary>An event's <c>At</c> as milliseconds on the wall clock.</summary>
    private static long ReadAt(string key, string? value)
    {
        if (value is null) throw Refuse(key, "at", null, "must be a string.");
        if (ZoneRe.IsMatch(value)) throw Refuse(key, "at", value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
        Match m = WallRe.Match(value);
        if (!m.Success) throw Refuse(key, "at", value, "is not YYYY-MM-DDTHH:mm (seconds and a fraction are allowed).");
        int y = Num(m.Groups[1].Value);
        int mo = Num(m.Groups[2].Value);
        int d = Num(m.Groups[3].Value);
        int h = Num(m.Groups[4].Value);
        int min = Num(m.Groups[5].Value);
        int s = m.Groups[6].Success ? Num(m.Groups[6].Value) : 0;
        int ms = m.Groups[7].Success ? Num((m.Groups[7].Value + "00")[..3]) : 0;
        if (y < 1000 || mo < 1 || mo > 12 || d < 1 || d > DateTime.DaysInMonth(y, mo) || h > 23 || min > 59 || s > 59)
        {
            throw Refuse(key, "at", value, "is not a real date and time.");
        }
        return new DateTime(y, mo, d, h, min, s, ms, DateTimeKind.Utc).Ticks / TimeSpan.TicksPerMillisecond;
    }

    private static int Num(string digits) => int.Parse(digits, NumberStyles.None, CultureInfo.InvariantCulture);

    private static ArgumentException Refuse(string key, string field, string? value, string why) =>
        new($"timeline: event \"{key}\" {field} {(value is null ? "null" : "\"" + value + "\"")} {why}");
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm run test:blazor`
Expected: PASS, with no build warnings in the output. The new theory runs 15 cases (17 minus the two JS-only).

- [ ] **Step 6: Commit**

```bash
git add adapters/blazor/FdyTimelineTypes.cs adapters/blazor/FdyTimelineLayout.cs test/blazor/FdyTimelineLayoutTests.cs test/blazor/Freeday.Blazor.Tests.csproj
git commit -m "feat(blazor): FdyTimelineLayout mirrors the timeline layout core on the shared fixtures

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Vue `FdyTimeline`

**Files:**
- Create: `adapters/vue/components/FdyTimeline.vue`
- Create: `browser/entries/timeline-events.js`, `browser/entries/vue-timeline.js`, `browser/fixtures/vue-timeline.html`
- Create: `browser/timeline-wrappers.mjs`
- Modify: `browser/harness.mjs` (`buildEntries` list), `package.json` (`test:browser` list), `test/docs.test.mjs:1001-1007`
  (`delegating`)

**Interfaces:**
- Consumes: Task 2 (update re-hydrates chips), Task 3 (`onFilter(types, signal)`), `groupByDay` from
  `adapters/core/timeline-layout.js`.
- Produces: `FdyTimeline.vue` with the props above, `v-model:selected`, slots `item` and `details`; exported types
  `FdyTimelineType` and `FdyTimelineFilterMode` from the SFC. Not exported from `adapters/vue/index.js` yet (Task 8):
  the test entry imports the SFC file directly. `timelineSuite(stack, file)` in `browser/timeline-wrappers.mjs`, used by
  Task 7.

- [ ] **Step 1: Write the shared test data**

Create `browser/entries/timeline-events.js`:

```js
// The events, the raw feed and the probe both timeline wrapper fixtures share, so browser/timeline-wrappers.mjs runs
// one suite on Vue and React. window.tl: calls and deferred (one per loadMore or filter call, settled by the suite with
// deferred[i].resolve(page) or reject(err)), signals (each filter call's AbortSignal), drawnAtResolve ("<id>:<items in
// the DOM>" when a wrapper's loadMore promise resolves to the kit), applied (each selection the wrapper reported),
// page2, and the setters each entry adds (setSelected, rename, relabel).
export const TYPES = [
  { value: 'payment', label: 'Payment' },
  { value: 'status', label: 'Status' },
  { value: 'note', label: 'Note' },
];
export const PAGE1 = [
  { key: 'p1', at: '2026-12-15T09:12', type: 'payment', title: 'Payment received', text: 'INV-1042 by bank transfer.', level: 'success' },
  { key: 's1', at: '2026-12-15T08:30', type: 'status', title: 'Order shipped' },
  { key: 'n1', at: '2026-12-14T16:05', type: 'note', title: 'Note added', text: 'Customer asked for a call.' },
  { key: 's2', at: '2026-12-14T10:00', type: 'status', title: 'Order packed', level: 'muted' },
  { key: 'p0', at: '2026-12-10T13:45', type: 'payment', title: 'Deposit received', level: 'success' },
];
export const PAGE2 = [
  { key: 's0', at: '2026-12-08T11:00', type: 'status', title: 'Order confirmed' },
  { key: 'n0', at: '2026-12-01T09:00', type: 'note', title: 'Order created' },
];

export function makeProbe() {
  return { calls: [], deferred: [], signals: [], drawnAtResolve: [], applied: [], page2: PAGE2 };
}

/** A promise the suite settles: deferred[i].resolve(page) hands page to apply (the app's state change), then resolves. */
export function pending(fn, args, apply) {
  window.tl.calls.push({ fn, args });
  return new Promise((resolve, reject) => {
    window.tl.deferred.push({ resolve: (page) => { apply(page); resolve(); }, reject });
  });
}

/** Records how many items a wrapper feed holds at the moment its loadMore promise resolves to the kit. Call before
 *  mounting: the wrappers read window.FreedayTimeline when they bind. */
export function recordResolves() {
  const init = window.FreedayTimeline.init;
  window.FreedayTimeline.init = (el, calls) => init(el, {
    loadMore: calls.loadMore === null ? null : () => calls.loadMore().then(() => {
      window.tl.drawnAtResolve.push(el.id + ':' + el.querySelectorAll('.fdy-timeline__item').length);
    }),
    onFilter: calls.onFilter,
  });
}

/** #raw: FreedayTimeline.render on the same events and options as #wl, for the markup comparison. */
export function renderRaw() {
  window.FreedayTimeline.render(document.getElementById('raw'), PAGE1, {
    types: TYPES, today: '2026-12-15', hasMore: true, loadMore: () => new Promise(() => undefined),
    hasDetails: (ev) => ev.type === 'payment',
    renderDetails: (ev, el) => {
      const p = document.createElement('p');
      p.className = 'detail';
      p.textContent = 'Ref ' + ev.key;
      el.appendChild(p);
    },
  });
}
```

- [ ] **Step 2: Write the Vue entry and fixture**

Create `browser/entries/vue-timeline.js`:

```js
// A Vue app on FdyTimeline for browser/timeline-wrappers.mjs. #wl filters in the browser, pages with loadMore and shows
// details for payments, so its DOM can be compared with #raw. #wr filters through `filter` and overrides one text.
import { createApp, h, ref } from 'vue';
import FdyTimeline from '../../adapters/vue/components/FdyTimeline.vue';
import { PAGE1, TYPES, makeProbe, pending, recordResolves, renderRaw } from './timeline-events.js';

const events = ref(PAGE1);
const remoteEvents = ref(PAGE1);
const hasMore = ref(true);
const types = ref(TYPES);
const selected = ref(TYPES.map((t) => t.value));

window.tl = {
  ...makeProbe(),
  setSelected: (next) => { selected.value = next; },
  rename: (key, title) => { events.value = events.value.map((e) => (e.key === key ? { ...e, title } : e)); },
  relabel: (suffix) => { types.value = TYPES.map((t) => ({ value: t.value, label: t.label + suffix })); },
};
recordResolves();

const loadMore = () => pending('loadMore', [], (page) => {
  if (page.events.length > 0) events.value = [...events.value, ...page.events];
  hasMore.value = page.hasMore;
});
const filter = (next, signal) => {
  window.tl.signals.push(signal);
  return pending('filter', [next], (page) => { remoteEvents.value = page.events; });
};

const app = createApp({
  setup() {
    return () => h('div', { class: 'stack' }, [
      h(FdyTimeline, {
        id: 'wl', events: events.value, types: types.value, today: '2026-12-15', hasMore: hasMore.value, loadMore,
        hasDetails: (ev) => ev.type === 'payment', selected: selected.value,
        'onUpdate:selected': (next) => { window.tl.applied.push(next); selected.value = next; },
      }, { details: ({ event }) => h('p', { class: 'detail' }, 'Ref ' + event.key) }),
      h(FdyTimeline, {
        id: 'wr', events: remoteEvents.value, types: TYPES, today: '2026-12-15', filterMode: 'remote', filter,
        'data-fdy-text-timeline-no-match': 'No match here',
      }),
    ]);
  },
});
app.config.errorHandler = (err) => { window.reports.push(err.name + ': ' + err.message); };
app.mount('#app');
renderRaw();
```

Create `browser/fixtures/vue-timeline.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<meta charset="utf-8">
<title>fixture: a Vue app on FdyTimeline</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<style>body { padding: 24px; } .stack, body { display: grid; gap: 32px; }</style>
<div id="app"></div>
<div id="raw"></div>
<script>
  window.reports = [];
  window.errors = [];
  /* The kit throws a failure again; the page records it instead of letting it reach the console. */
  window.addEventListener('unhandledrejection', function (e) { window.errors.push(e.reason && e.reason.message); e.preventDefault(); });
</script>
<script src="../../dist/freeday.js"></script>
<script src="../.build/vue-timeline.js"></script>
</html>
```

In `browser/harness.mjs` `buildEntries`, after `join(HERE, 'entries', 'react-number.tsx'),` add:

```js
      join(HERE, 'entries', 'vue-timeline.js'),
```

- [ ] **Step 3: Write the failing suite**

Create `browser/timeline-wrappers.mjs`:

```js
/* Browser regression spec, FdyTimeline (spec docs/superpowers/specs/2026-12-15-timeline-wrappers-design.md §4).
 * Run via `npm run test:browser`. Auto-skips without Chrome. timelineSuite(stack, file) runs the same cases on the Vue
 * and the React fixture. The fixture contract: #wl (local filter, loadMore, details for payments, selected bound),
 * #wr (remote filter, data-fdy-text-timeline-no-match="No match here"), #raw (FreedayTimeline.render on #wl's events),
 * window.tl (see browser/entries/timeline-events.js), window.errors and window.reports. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const text = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).textContent`);
const hidden = (p, sel) => p.evalJS(`document.querySelector(${JSON.stringify(sel)}).hidden`);
const said = (p) => p.evalJS(`(document.querySelector('[data-fdy-live="timeline"]') || { textContent: '' }).textContent.replace(/\\u00a0$/, '')`);
const shown = (p, feed) => json(p, `[...document.querySelectorAll('${feed} .fdy-timeline__item')].filter((i) => i.checkVisibility()).map((i) => i.dataset.key)`);
const chip = (feed, value) => `${feed} .fdy-chip--filter[data-value="${value}"]`;
const pressed = (p, feed) => json(p, `[...document.querySelectorAll('${feed} .fdy-chip--filter')].map((c) => c.getAttribute('aria-pressed'))`);
before(async () => {
  if (skip === false) await buildEntries();
});

/* One feed body as a string: tag, sorted attributes, the text of leaf elements, children in order. */
const SHAPE = `(function shape(n) {
  const attrs = [...n.attributes].map((a) => a.name + '=' + a.value).sort();
  const kids = [...n.children].map(shape).join('');
  return '<' + n.localName + ' ' + attrs.join(' ') + '>' + (n.children.length === 0 ? n.textContent : kids) + '</' + n.localName + '>';
})`;
const body = (p, sel) => p.evalJS(`[...document.querySelector(${JSON.stringify(sel)}).children].map(${SHAPE}).join('\\n')`);

export function timelineSuite(stack, file) {
  const ready = async (p) => {
    await p.setViewport(1000, 900);
    await p.waitFor(`window.tl && ['wl', 'wr', 'raw'].every((id) => document.getElementById(id) && document.getElementById(id).dataset.fdyTimelineReady === '1')`);
    await p.waitFor(`document.querySelector('#wl .fdy-timeline-feed__date').textContent === 'Today'`);
  };

  test(`${stack}: the wrapper draws what render() draws, kit strings filled`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      assert.equal(await body(p, '#wl'), await body(p, '#raw'), 'the wrapper renders what render() renders');
      /* Spot checks, so a breakage both share cannot pass. */
      assert.equal(await text(p, '#wl .fdy-timeline-feed__day[data-date="2026-12-14"] .fdy-timeline-feed__date'), 'Yesterday');
      assert.equal(await text(p, '#wl [data-key="p1"] time'), '09:12 AM');
      assert.equal(await text(p, '#wl [data-key="p1"] .detail'), 'Ref p1');
      assert.equal(await p.evalJS(`document.querySelectorAll('#wl .fdy-timeline__summary').length`), 2);
      assert.equal(await text(p, '#wl .fdy-timeline-feed__load'), 'Load more');
      assert.equal(await p.evalJS(`document.querySelectorAll('#wl [aria-labelledby]').length`), 0);
      assert.deepEqual(await json(p, 'window.reports'), []);
    });
  });

  test(`${stack}: load more by a real click resolves after the framework drew the answer`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wl .fdy-timeline-feed__load');
      await p.waitFor('window.tl.calls.length === 1');
      assert.equal(await text(p, '#wl .fdy-timeline-feed__load'), 'Loading…');
      await p.evalJS(`window.tl.deferred[0].resolve({ events: window.tl.page2, hasMore: false })`);
      await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 's0'`);
      assert.deepEqual(await json(p, 'window.tl.drawnAtResolve'), ['wl:7'], 'the promise resolved with the new items already in the DOM');
      assert.equal(await said(p), '2 more events loaded. All activity loaded.');
      assert.equal(await hidden(p, '#wl .fdy-timeline-feed__load'), true);
    });
  });

  test(`${stack}: a load that brings nothing still resolves`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter('#wl .fdy-timeline-feed__load');
      await p.waitFor('window.tl.calls.length === 1');
      await p.evalJS(`window.tl.deferred[0].resolve({ events: [], hasMore: true })`);
      await p.waitFor(`document.querySelector('#wl .fdy-timeline-feed__load').textContent === 'Load more'`);
      assert.equal(await said(p), '0 more events loaded.');
      assert.equal(await p.evalJS(`document.getElementById('wl').hasAttribute('aria-busy')`), false);
    });
  });

  test(`${stack}: a chip press reports the selection, and a selection passed in drives the chips`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter(chip('#wl', 'note'));
      await p.waitFor('window.tl.applied.length === 1');
      assert.deepEqual(await json(p, 'window.tl.applied'), [['payment', 'status']]);
      assert.deepEqual(await shown(p, '#wl'), ['p1', 's1', 's2', 'p0']);
      await p.evalJS(`window.tl.setSelected(['note'])`);
      await p.waitFor(`JSON.stringify([...document.querySelectorAll('#wl .fdy-timeline__item')].filter((i) => i.checkVisibility()).map((i) => i.dataset.key)) === '["n1"]'`);
      assert.deepEqual(await pressed(p, '#wl'), ['false', 'false', 'true']);
    });
  });

  test(`${stack}: remote filters in a row abort the first signal, and the latest answer wins`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.clickCenter(chip('#wr', 'status'));
      await p.waitFor('window.tl.calls.length === 1');
      await p.clickCenter(chip('#wr', 'note'));
      await p.waitFor('window.tl.calls.length === 2');
      assert.deepEqual(await json(p, 'window.tl.calls.map((c) => c.args[0])'), [['payment', 'note'], ['payment']]);
      assert.deepEqual(await json(p, 'window.tl.signals.map((s) => s.aborted)'), [true, false]);
      await p.evalJS(`window.tl.deferred[0].reject(new DOMException('stopped', 'AbortError'))`);
      await p.evalJS(`window.tl.deferred[1].resolve({ events: [] })`);
      await p.waitFor(`document.querySelector('#wr .fdy-timeline-feed__empty').textContent === 'No match here'`);
      assert.equal(await hidden(p, '#wr .fdy-timeline-feed__error'), true);
      assert.deepEqual(await json(p, 'window.errors'), []);
      assert.deepEqual(await pressed(p, '#wr'), ['true', 'false', 'false']);
    });
  });

  test(`${stack}: kit-owned text survives a framework re-render`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.tl.rename('p1', 'Payment cleared')`);
      await p.waitFor(`document.querySelector('#wl [data-key="p1"] .fdy-timeline__title').textContent === 'Payment cleared'`);
      assert.equal(await text(p, '#wl .fdy-timeline-feed__date'), 'Today');
      assert.equal(await text(p, '#wl [data-key="p1"] time'), '09:12 AM');
      assert.equal(await text(p, '#wl [data-key="p1"] .fdy-timeline__summary'), 'Details');
      assert.equal(await text(p, '#wl .fdy-timeline-feed__load'), 'Load more');
    });
  });

  test(`${stack}: relabelled types redraw the chip row, and the new chips still filter`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await ready(p);
      await p.evalJS(`window.tl.relabel(' (new)')`);
      await p.waitFor(`document.querySelector('${chip('#wl', 'note')}').textContent === 'Note (new)'`);
      await p.waitFor(`document.querySelector('${chip('#wl', 'note')}').querySelector('.fdy-chip__check') !== null`);
      await p.clickCenter(chip('#wl', 'note'));
      await p.waitFor('window.tl.applied.length === 1');
      assert.deepEqual(await shown(p, '#wl'), ['p1', 's1', 's2', 'p0']);
    });
  });
}

timelineSuite('Vue', 'vue-timeline.html');
```

In `package.json` `test:browser`, replace `browser/timeline.mjs browser/calendar-blazor.mjs` with
`browser/timeline.mjs browser/timeline-wrappers.mjs browser/calendar-blazor.mjs`.

- [ ] **Step 4: Run the suite to verify it fails**

Run: `node --test browser/timeline-wrappers.mjs`
Expected: FAIL, the build cannot resolve `../../adapters/vue/components/FdyTimeline.vue`.

- [ ] **Step 5: Write the Vue wrapper**

Create `adapters/vue/components/FdyTimeline.vue`:

```vue
<script setup lang="ts" generic="T extends FdyTimelineEvent">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useFreeday } from '../useFreeday.js';
import { groupByDay } from '../../core/timeline-layout.js';
import type { FdyTimelineDay, FdyTimelineEvent } from '../../core/timeline-layout';

// A Vue wrapper over the kit's activity timeline (freeday-timeline.js), as FdyCalendar is over the calendar. It draws
// the feed markup of spec 2026-12-15-activity-timeline-design.md §2 from the layout core (groupByDay), leaves every
// kit-owned element empty, and hands the kit loadMore and filter as promises that resolve only after Vue has drawn the
// app's answer (spec 2026-12-15-timeline-wrappers-design.md §3.1), so the kit counts, announces and moves focus on the
// final DOM. Needs `import '@cahyo-dimas/freeday'` once at app entry.

/** One chip of the filter row: the event type it shows, and its label. */
export interface FdyTimelineType { value: string; label: string }

/** Where a type filter runs: in the browser (`local`), or in the app through `filter` (`remote`). */
export type FdyTimelineFilterMode = 'local' | 'remote';

interface TimelineCalls {
  loadMore: (() => Promise<void>) | null;
  onFilter: ((types: string[], signal: AbortSignal) => Promise<void>) | null;
}
interface TimelineHandle { destroy: () => void }
interface TimelineApi { init: (el: HTMLElement, calls: TimelineCalls) => TimelineHandle | null }
interface TimelineModel<E extends FdyTimelineEvent> { days: FdyTimelineDay<E>[]; pressed: ReadonlyArray<string> }

const props = defineProps<{
  events: ReadonlyArray<T>;
  types?: ReadonlyArray<FdyTimelineType>;
  filterMode?: FdyTimelineFilterMode;
  hasMore?: boolean;
  loadMore?: () => Promise<void>;
  filter?: (types: string[], signal: AbortSignal) => Promise<void>;
  autoLoad?: boolean;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  today?: string;
  hasDetails?: (event: T) => boolean;
}>();

/* Bound with v-model:selected, the parent owns it; unbound, the wrapper keeps it. Undefined is every type. */
const selected = defineModel<ReadonlyArray<string>>('selected');

const slots = defineSlots<{
  item?: (scope: { event: T }) => unknown;
  details?: (scope: { event: T }) => unknown;
}>();

const root = ref<HTMLElement | null>(null);
useFreeday(root);
let handle: TimelineHandle | null = null;

const level = computed<number>(() => props.headingLevel ?? 3);
const typeKey = computed<string>(() => JSON.stringify((props.types ?? []).map((t) => [t.value, t.label])));

/* Everything render() refuses, refused here too, so nothing is dropped silently (spec §3.4). */
const model = computed<TimelineModel<T>>(() => {
  const days = groupByDay(props.events);
  const values = (props.types ?? []).map((t) => t.value);
  if (props.types !== undefined) {
    for (const ev of props.events) {
      if (!values.includes(ev.type)) {
        throw new TypeError(`FdyTimeline: event "${ev.key}" has type ${JSON.stringify(ev.type)}, which no type in types shows; add it to types.`);
      }
    }
  }
  const pressed = selected.value ?? values;
  for (const v of pressed) {
    if (!values.includes(v)) throw new TypeError(`FdyTimeline: selected holds ${JSON.stringify(v)}, which is not a value in types.`);
  }
  if (props.hasMore && props.loadMore === undefined) throw new TypeError('FdyTimeline: hasMore needs loadMore.');
  if (props.filterMode === 'remote' && props.filter === undefined) throw new TypeError('FdyTimeline: filterMode "remote" needs filter.');
  if (props.hasDetails !== undefined && slots.details === undefined) throw new TypeError('FdyTimeline: hasDetails needs a #details slot.');
  return { days, pressed };
});

function itemClass(ev: T): string {
  return ev.level == null ? 'fdy-timeline__item' : 'fdy-timeline__item fdy-timeline__item--' + ev.level;
}
function detailsOf(ev: T): boolean {
  return slots.details !== undefined && (props.hasDetails === undefined || props.hasDetails(ev));
}

/** The kit's timeline API; the app loads it once with `import '@cahyo-dimas/freeday'`. */
function timelineApi(): TimelineApi {
  const api = (window as unknown as { FreedayTimeline?: TimelineApi }).FreedayTimeline;
  if (api === undefined) throw new TypeError("FdyTimeline needs window.FreedayTimeline: import '@cahyo-dimas/freeday' once at app entry.");
  return api;
}

/** What the kit waits on: the app's answer, then Vue's render of it. */
async function load(): Promise<void> {
  const fn = props.loadMore;
  if (fn === undefined) throw new TypeError('FdyTimeline: the kit asked for more, but loadMore is no longer set.');
  await fn();
  await nextTick();
}
async function applyFilter(types: string[], signal: AbortSignal): Promise<void> {
  const fn = props.filter;
  if (fn === undefined) throw new TypeError('FdyTimeline: the kit asked for a filter, but filter is no longer set.');
  await fn(types, signal);
  await nextTick();
}

/* init on mount, and again when a callback comes or goes or the chip row is redrawn; on a feed that has it, init
   swaps the callbacks and hydrates the new chips. Not on every render: it re-reads the applied selection. */
function bind(): void {
  const el = root.value;
  if (el === null) throw new TypeError('FdyTimeline: the root element is not rendered.');
  handle = timelineApi().init(el, {
    loadMore: props.loadMore === undefined ? null : load,
    onFilter: props.filter === undefined ? null : applyFilter,
  });
}
function onApplied(e: Event): void {
  selected.value = (e as CustomEvent<{ types: string[] }>).detail.types;
}
onMounted(bind);
watch(() => (props.loadMore === undefined ? '0' : '1') + (props.filter === undefined ? '0' : '1') + typeKey.value, bind, { flush: 'post' });
onBeforeUnmount(() => {
  if (handle !== null) handle.destroy();
  handle = null;
});
</script>

<template>
  <div ref="root" class="fdy-timeline-feed" data-fdy-timeline :data-filter="filterMode ?? 'local'" :data-heading-level="level"
       :data-today="today" :data-has-more="hasMore ? 'true' : undefined" :data-auto-load="autoLoad ? 'true' : undefined"
       @fdy-timeline-filter="onApplied">
    <div v-if="types !== undefined" :key="typeKey" class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips>
      <button v-for="t in types" :key="t.value" class="fdy-chip fdy-chip--filter" type="button" :data-value="t.value"
              :aria-pressed="model.pressed.includes(t.value) ? 'true' : 'false'">{{ t.label }}</button>
    </div>
    <section v-for="day in model.days" :key="day.date" class="fdy-timeline-feed__day" :data-date="day.date">
      <component :is="'h' + level" class="fdy-timeline-feed__date" />
      <ol class="fdy-timeline">
        <li v-for="ev in day.events" :key="ev.key" :class="itemClass(ev)" :data-key="ev.key" :data-type="ev.type">
          <span class="fdy-timeline__marker"></span>
          <time class="fdy-timeline__time" :datetime="ev.at"></time>
          <slot name="item" :event="ev">
            <p class="fdy-timeline__title">{{ ev.title }}</p>
            <p v-if="ev.text != null && ev.text !== ''" class="fdy-timeline__text">{{ ev.text }}</p>
          </slot>
          <details v-if="detailsOf(ev)" class="fdy-timeline__details">
            <summary class="fdy-timeline__summary"></summary>
            <slot name="details" :event="ev"></slot>
          </details>
        </li>
      </ol>
    </section>
    <p class="fdy-timeline-feed__empty" hidden></p>
    <div class="fdy-timeline-feed__more">
      <p class="fdy-timeline-feed__error" hidden></p>
      <button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button>
    </div>
  </div>
</template>
```

In `test/docs.test.mjs`, in the `delegating` map (around line 1001), add before the closing `};`:

```js
    /* FdyTimeline draws the feed and its chip row for freeday-timeline.js to init; init hydrates the chips. */
    'FdyTimeline.vue': ['[data-fdy-timeline]', '[data-fdy-chips]'],
```

(Mind the comma after the previous `'FdyMenu.tsx'` entry.)

- [ ] **Step 6: Run tests to verify they pass**

Run: `node --test browser/timeline-wrappers.mjs && node --test`
Expected: PASS (7 Vue tests; the node gate passes).

- [ ] **Step 7: Mutation check**

Replace `await fn();` in `load` with `void fn();` (the wrapper stops waiting for the app): "load more by a real click"
goes red on `drawnAtResolve` (`['wl:5']`). Restore. Remove the `@fdy-timeline-filter="onApplied"` listener: the
selection test goes red. Restore.

Removing only `await nextTick()` does not go red in this fixture, and that is expected: the app changes its state
before it resolves, so Vue's flush microtask is queued ahead of the wrapper's continuation. `nextTick()` covers an
app whose state change lands later in the same tick; say so in your report instead of hunting a mutation for it.

- [ ] **Step 8: Commit**

```bash
git add adapters/vue/components/FdyTimeline.vue browser/entries/timeline-events.js browser/entries/vue-timeline.js browser/fixtures/vue-timeline.html browser/timeline-wrappers.mjs browser/harness.mjs package.json test/docs.test.mjs
git commit -m "feat(vue): FdyTimeline draws the feed and resolves the kit's promises after Vue has drawn the answer

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: React `FdyTimeline`

**Files:**
- Create: `adapters/react/components/FdyTimeline.tsx`
- Create: `browser/entries/react-timeline.tsx`, `browser/fixtures/react-timeline.html`
- Modify: `browser/timeline-wrappers.mjs` (register React), `browser/harness.mjs`, `test/docs.test.mjs` (`delegating`)

**Interfaces:**
- Consumes: Task 6's `timelineSuite` and `browser/entries/timeline-events.js`.
- Produces: `FdyTimeline<T extends FdyTimelineEvent>(props: FdyTimelineProps<T>)` with exported
  `FdyTimelineProps`, `FdyTimelineType`, `FdyTimelineFilterMode`. Not exported from `adapters/react/index.js` yet.

- [ ] **Step 1: Write the React entry and fixture**

Create `browser/entries/react-timeline.tsx`:

```tsx
// A React app on FdyTimeline: mirrors vue-timeline.js (same events, probe and fixture contract), so
// browser/timeline-wrappers.mjs runs one suite on both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyTimeline } from '../../adapters/react/components/FdyTimeline.tsx';
import type { FdyTimelineType } from '../../adapters/react/components/FdyTimeline';
import type { FdyTimelineEvent } from '../../adapters/core/timeline-layout';
import { PAGE1, TYPES, makeProbe, pending, recordResolves, renderRaw } from './timeline-events.js';

interface Page { events: FdyTimelineEvent[]; hasMore: boolean }
interface Probe {
  calls: unknown[]; deferred: unknown[]; signals: AbortSignal[]; drawnAtResolve: string[]; applied: string[][];
  page2: FdyTimelineEvent[];
  setSelected: (next: string[]) => void; rename: (key: string, title: string) => void; relabel: (suffix: string) => void;
}
declare global {
  interface Window { tl: Probe; reports: string[] }
}

window.tl = { ...makeProbe(), setSelected: () => undefined, rename: () => undefined, relabel: () => undefined };
recordResolves();

function App(): JSX.Element {
  const [events, setEvents] = useState<FdyTimelineEvent[]>(PAGE1);
  const [remoteEvents, setRemoteEvents] = useState<FdyTimelineEvent[]>(PAGE1);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [types, setTypes] = useState<FdyTimelineType[]>(TYPES);
  const [selected, setSelected] = useState<string[]>(TYPES.map((t: FdyTimelineType) => t.value));
  window.tl.setSelected = (next) => setSelected(next);
  window.tl.rename = (key, title) => setEvents((prev) => prev.map((e) => (e.key === key ? { ...e, title } : e)));
  window.tl.relabel = (suffix) => setTypes(TYPES.map((t: FdyTimelineType) => ({ value: t.value, label: t.label + suffix })));
  const loadMore = (): Promise<void> => pending('loadMore', [], (page: Page) => {
    if (page.events.length > 0) setEvents((prev) => [...prev, ...page.events]);
    setHasMore(page.hasMore);
  });
  const filter = (next: string[], signal: AbortSignal): Promise<void> => {
    window.tl.signals.push(signal);
    return pending('filter', [next], (page: Page) => { setRemoteEvents(page.events); });
  };
  return (
    <div className="stack">
      <FdyTimeline<FdyTimelineEvent> id="wl" events={events} types={types} today="2026-12-15" hasMore={hasMore}
        loadMore={loadMore} hasDetails={(ev) => ev.type === 'payment'}
        renderDetails={(ev) => <p className="detail">{'Ref ' + ev.key}</p>}
        selected={selected} onSelectedChange={(next) => { window.tl.applied.push(next); setSelected(next); }} />
      <FdyTimeline<FdyTimelineEvent> id="wr" events={remoteEvents} types={TYPES} today="2026-12-15" filterMode="remote"
        filter={filter} data-fdy-text-timeline-no-match="No match here" />
    </div>
  );
}

createRoot(document.getElementById('app') as HTMLElement, {
  onUncaughtError: (err: unknown) => { const e = err as Error; window.reports.push(e.name + ': ' + e.message); },
}).render(<App />);
renderRaw();
```

Create `browser/fixtures/react-timeline.html` with the same content as `vue-timeline.html`, except the title
`fixture: a React app on FdyTimeline` and the last script `../.build/react-timeline.js`.

In `browser/harness.mjs` `buildEntries`, after `join(HERE, 'entries', 'vue-timeline.js'),` add:

```js
      join(HERE, 'entries', 'react-timeline.tsx'),
```

At the end of `browser/timeline-wrappers.mjs`, after `timelineSuite('Vue', 'vue-timeline.html');`, add:

```js
timelineSuite('React', 'react-timeline.html');
```

- [ ] **Step 2: Run the suite to verify it fails**

Run: `node --test browser/timeline-wrappers.mjs`
Expected: FAIL, the build cannot resolve `../../adapters/react/components/FdyTimeline.tsx`.

- [ ] **Step 3: Write the React wrapper**

Create `adapters/react/components/FdyTimeline.tsx`:

```tsx
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';
import { groupByDay } from '../../core/timeline-layout.js';
import type { FdyTimelineDay, FdyTimelineEvent } from '../../core/timeline-layout';

// A React wrapper over the kit's activity timeline (freeday-timeline.js), as FdyCalendar is over the calendar. It draws
// the feed markup of spec 2026-12-15-activity-timeline-design.md §2 from the layout core (groupByDay), leaves every
// kit-owned element empty, and hands the kit loadMore and filter as promises that resolve only after React has
// committed the app's answer (spec 2026-12-15-timeline-wrappers-design.md §3.2): each forces one commit, and a layout
// effect that runs after every commit releases it, so a load that changed nothing still resolves. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** One chip of the filter row: the event type it shows, and its label. */
export interface FdyTimelineType { value: string; label: string }

/** Where a type filter runs: in the browser (`local`), or in the app through `filter` (`remote`). */
export type FdyTimelineFilterMode = 'local' | 'remote';

export interface FdyTimelineProps<T extends FdyTimelineEvent> {
  events: ReadonlyArray<T>;
  types?: ReadonlyArray<FdyTimelineType>;
  /** The chips pressed. Given, the parent owns it (with onSelectedChange); left out, the wrapper keeps it. */
  selected?: ReadonlyArray<string>;
  onSelectedChange?: (types: string[]) => void;
  filterMode?: FdyTimelineFilterMode;
  hasMore?: boolean;
  loadMore?: () => Promise<void>;
  filter?: (types: string[], signal: AbortSignal) => Promise<void>;
  autoLoad?: boolean;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  today?: string;
  renderItem?: (event: T) => ReactNode;
  renderDetails?: (event: T) => ReactNode;
  hasDetails?: (event: T) => boolean;
  id?: string;
  /** Text overrides for the feed (e.g. `data-fdy-text-timeline-more`); they land on the root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

interface TimelineCalls {
  loadMore: (() => Promise<void>) | null;
  onFilter: ((types: string[], signal: AbortSignal) => Promise<void>) | null;
}
interface TimelineHandle { destroy: () => void }
interface TimelineApi { init: (el: HTMLElement, calls: TimelineCalls) => TimelineHandle | null }
type HeadingTag = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/** The kit's timeline API; the app loads it once with `import '@cahyo-dimas/freeday'`. */
function timelineApi(): TimelineApi {
  const api = (window as unknown as { FreedayTimeline?: TimelineApi }).FreedayTimeline;
  if (api === undefined) throw new TypeError("FdyTimeline needs window.FreedayTimeline: import '@cahyo-dimas/freeday' once at app entry.");
  return api;
}

function itemClass(ev: FdyTimelineEvent): string {
  return ev.level == null ? 'fdy-timeline__item' : 'fdy-timeline__item fdy-timeline__item--' + ev.level;
}

export function FdyTimeline<T extends FdyTimelineEvent>(props: FdyTimelineProps<T>): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const latest = useRef<FdyTimelineProps<T>>(props);
  latest.current = props;
  const handle = useRef<TimelineHandle | null>(null);
  const waiting = useRef<Array<() => void>>([]);
  const [, setTick] = useState<number>(0);
  const [localSelected, setLocalSelected] = useState<ReadonlyArray<string> | null>(null);

  const values = useMemo<string[]>(() => (props.types ?? []).map((t) => t.value), [props.types]);
  /* Everything render() refuses, refused here too, so nothing is dropped silently (spec §3.4). */
  const days = useMemo<FdyTimelineDay<T>[]>(() => {
    const grouped = groupByDay(props.events);
    if (props.types !== undefined) {
      for (const ev of props.events) {
        if (!values.includes(ev.type)) {
          throw new TypeError(`FdyTimeline: event "${ev.key}" has type ${JSON.stringify(ev.type)}, which no type in types shows; add it to types.`);
        }
      }
    }
    return grouped;
  }, [props.events, props.types, values]);
  const selected: ReadonlyArray<string> = props.selected ?? localSelected ?? values;
  for (const v of selected) {
    if (!values.includes(v)) throw new TypeError(`FdyTimeline: selected holds ${JSON.stringify(v)}, which is not a value in types.`);
  }
  if (props.hasMore === true && props.loadMore === undefined) throw new TypeError('FdyTimeline: hasMore needs loadMore.');
  if (props.filterMode === 'remote' && props.filter === undefined) throw new TypeError('FdyTimeline: filterMode "remote" needs filter.');
  if (props.hasDetails !== undefined && props.renderDetails === undefined) throw new TypeError('FdyTimeline: hasDetails needs renderDetails.');

  /* Releases the promises handed to the kit once React has committed. */
  useLayoutEffect(() => {
    const due = waiting.current;
    waiting.current = [];
    due.forEach((resolve) => { resolve(); });
  });
  /** Resolves after the next commit, which the tick forces even when the app changed nothing. */
  const drawn = (): Promise<void> => new Promise<void>((resolve) => {
    waiting.current.push(resolve);
    setTick((n) => n + 1);
  });
  const load = (): Promise<void> => {
    const fn = latest.current.loadMore;
    if (fn === undefined) return Promise.reject(new TypeError('FdyTimeline: the kit asked for more, but loadMore is no longer set.'));
    return fn().then(drawn);
  };
  const applyFilter = (types: string[], signal: AbortSignal): Promise<void> => {
    const fn = latest.current.filter;
    if (fn === undefined) return Promise.reject(new TypeError('FdyTimeline: the kit asked for a filter, but filter is no longer set.'));
    return fn(types, signal).then(drawn);
  };

  /* The applied selection, and the teardown. A native listener: React has no synthetic handler for a custom event. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onApplied = (e: Event): void => {
      const types = (e as CustomEvent<{ types: string[] }>).detail.types;
      latest.current.onSelectedChange?.(types);
      if (latest.current.selected === undefined) setLocalSelected(types);
    };
    el.addEventListener('fdy-timeline-filter', onApplied);
    return () => {
      el.removeEventListener('fdy-timeline-filter', onApplied);
      if (handle.current !== null) handle.current.destroy();
      handle.current = null;
      const due = waiting.current;
      waiting.current = [];
      due.forEach((resolve) => { resolve(); });
    };
  }, []);

  /* init on mount, and again when a callback comes or goes or the chip row is redrawn; on a feed that has it, init
     swaps the callbacks and hydrates the new chips. Not on every render: it re-reads the applied selection. */
  const typeKey = JSON.stringify((props.types ?? []).map((t) => [t.value, t.label]));
  const bindKey = (props.loadMore === undefined ? '0' : '1') + (props.filter === undefined ? '0' : '1') + typeKey;
  useEffect(() => {
    const el = root.current;
    if (el === null) throw new TypeError('FdyTimeline: the root element is not rendered.');
    handle.current = timelineApi().init(el, {
      loadMore: latest.current.loadMore === undefined ? null : load,
      onFilter: latest.current.filter === undefined ? null : applyFilter,
    });
  }, [bindKey]);

  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));
  const level = props.headingLevel ?? 3;
  const Heading = `h${level}` as HeadingTag;
  const showDetails = (ev: T): boolean => props.renderDetails !== undefined && (props.hasDetails === undefined || props.hasDetails(ev));

  return (
    <div ref={root} {...texts} id={props.id} className="fdy-timeline-feed" data-fdy-timeline="" data-filter={props.filterMode ?? 'local'}
         data-heading-level={level} data-today={props.today} data-has-more={props.hasMore === true ? 'true' : undefined}
         data-auto-load={props.autoLoad === true ? 'true' : undefined}>
      {props.types !== undefined ? (
        <div key={typeKey} className="fdy-chips fdy-timeline-feed__filters" data-fdy-chips="">
          {props.types.map((t) => (
            <button key={t.value} className="fdy-chip fdy-chip--filter" type="button" data-value={t.value}
                    aria-pressed={selected.includes(t.value) ? 'true' : 'false'}>{t.label}</button>
          ))}
        </div>
      ) : null}
      {days.map((day) => (
        <section key={day.date} className="fdy-timeline-feed__day" data-date={day.date}>
          <Heading className="fdy-timeline-feed__date" />
          <ol className="fdy-timeline">
            {day.events.map((ev) => (
              <li key={ev.key} className={itemClass(ev)} data-key={ev.key} data-type={ev.type}>
                <span className="fdy-timeline__marker" />
                <time className="fdy-timeline__time" dateTime={ev.at} />
                {props.renderItem !== undefined ? props.renderItem(ev) : (
                  <>
                    <p className="fdy-timeline__title">{ev.title}</p>
                    {ev.text != null && ev.text !== '' ? <p className="fdy-timeline__text">{ev.text}</p> : null}
                  </>
                )}
                {showDetails(ev) ? (
                  <details className="fdy-timeline__details">
                    <summary className="fdy-timeline__summary" />
                    {props.renderDetails !== undefined ? props.renderDetails(ev) : null}
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="fdy-timeline-feed__empty" hidden />
      <div className="fdy-timeline-feed__more">
        <p className="fdy-timeline-feed__error" hidden />
        <button className="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden />
      </div>
    </div>
  );
}
```

In `test/docs.test.mjs` `delegating`, after the `'FdyTimeline.vue'` entry add:

```js
    'FdyTimeline.tsx': ['[data-fdy-timeline]', '[data-fdy-chips]'],
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test browser/timeline-wrappers.mjs && npm run typecheck:react && node --test`
Expected: PASS (14 tests, 7 per stack); `tsc` prints nothing; the node gate passes.

- [ ] **Step 5: Mutation check**

In `drawn`, delete `setTick((n) => n + 1);`: "a load that brings nothing still resolves" goes red (times out on
`Load more`). Restore. Replace `return fn().then(drawn);` with `return fn();`: "load more by a real click" goes red on
`drawnAtResolve` (`['wl:5']`). Restore.

- [ ] **Step 6: Commit**

```bash
git add adapters/react/components/FdyTimeline.tsx browser/entries/react-timeline.tsx browser/fixtures/react-timeline.html browser/timeline-wrappers.mjs browser/harness.mjs test/docs.test.mjs
git commit -m "feat(react): FdyTimeline resolves the kit's promises after React has committed the answer

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Exports and the typed docs (Vue and React)

**Files:**
- Modify: `adapters/vue/index.js`, `adapters/vue/index.d.ts`, `adapters/react/index.js`, `adapters/react/index.d.ts`
- Modify: `browser/entries/vue-timeline.js`, `browser/entries/react-timeline.tsx` (import from the index)
- Modify: `COMPONENTS.md` (line 45 list; a new typed section after the Activity timeline section)
- Modify: every typed-wrapper enumeration: `README.md:48`, `README.id.md:48`, `docs/getting-started.md:26` and `:476`,
  `docs/agent-onboarding.md:39`, `docs/integrations.md:184` and `:231`

**Interfaces:**
- Consumes: Tasks 6 and 7.
- Produces: `FdyTimeline`, `groupByDay` and the timeline types from `@cahyo-dimas/freeday/vue` and `/react`.

- [ ] **Step 1: Export and see the docs guards fail**

`adapters/vue/index.js`, after the `FdyCalendar` export line add:

```js
export { groupByDay } from '../core/timeline-layout.js';
export { default as FdyTimeline } from './components/FdyTimeline.vue';
```

`adapters/vue/index.d.ts`, after line 97 (`export type { FdyCalendarView, FdyCalendarDayRequest } …`) add:

```ts
export { groupByDay } from '../core/timeline-layout';
export type { FdyTimelineEvent, FdyTimelineLevel, FdyTimelineDay } from '../core/timeline-layout';
export { default as FdyTimeline } from './components/FdyTimeline.vue';
export type { FdyTimelineType, FdyTimelineFilterMode } from './components/FdyTimeline.vue';
```

`adapters/react/index.js`, after `export { FdyCalendar } from './components/FdyCalendar.tsx';` add:

```js
export { groupByDay } from '../core/timeline-layout.js';
export { FdyTimeline } from './components/FdyTimeline.tsx';
```

`adapters/react/index.d.ts`, after line 115 (the `FdyCalendar` export) add:

```ts
export { groupByDay } from '../core/timeline-layout';
export type { FdyTimelineEvent, FdyTimelineLevel, FdyTimelineDay } from '../core/timeline-layout';
export { FdyTimeline, type FdyTimelineProps, type FdyTimelineType, type FdyTimelineFilterMode } from './components/FdyTimeline';
```

In `browser/entries/vue-timeline.js` replace
`import FdyTimeline from '../../adapters/vue/components/FdyTimeline.vue';` with
`import { FdyTimeline } from '../../adapters/vue/index.js';`. In `browser/entries/react-timeline.tsx` replace the two
component imports with:

```tsx
import { FdyTimeline } from '../../adapters/react/index.js';
import type { FdyTimelineType } from '../../adapters/react/index';
```

Run: `node --test test/docs.test.mjs`
Expected: FAIL on "COMPONENTS.md documents the typed wrappers' props" (`FdyTimeline` has no Props table) and on
"every list of the typed wrappers names all of them" (lists omit `FdyTimeline`).

- [ ] **Step 2: Add `FdyTimeline` to every enumeration**

In each file below, add `FdyTimeline` right after `FdyCalendar`, in the list's own form:
- `COMPONENTS.md:45`: `` `FdyCalendar` · `FdyTimeline` · `FdyTable` ``
- `README.md:48` and `README.id.md:48`: `` `FdyCalendar` · `FdyTimeline` · `FdyTable` ``
- `docs/getting-started.md:26`: `` `FdyCalendar`, `FdyTimeline`, `FdyTable` ``
- `docs/getting-started.md:476` (Blazor list): `` **`FdyCalendar<TEvent>`** (`@bind-Month`, `@bind-View`) · **`FdyTimeline<TEvent>`** (`@bind-Selected`) · ``
- `docs/agent-onboarding.md:39`: `FdyCalendar · FdyTimeline · FdyTable`
- `docs/integrations.md:184`: `` `FdyCalendar` / `FdyTimeline` / `FdyTable` ``
- `docs/integrations.md:231`: `` `FdyCalendar<TEvent>` / `FdyTimeline<TEvent>` / `FdyTable<TRow>` ``

Check `docs/agent-onboarding.md:46` (the list of components with no wrapper) does not name the timeline; it does not
today. If the "every list" test from Step 1 names a file or line not listed above, add `FdyTimeline` there too, in that
list's form: the test output is the authority on which enumerations exist.

- [ ] **Step 3: Write the typed section**

In `COMPONENTS.md`, insert this section after the Activity timeline section's `**Errors**` paragraph and before the
`---` that precedes the closing note (around line 4571):

````markdown
## Activity timeline (typed): `FdyTimeline`

The activity timeline above, drawn from props. Hand it `events`, and optionally `types` for the filter row; the
enhancer fills every kit string and runs the filter, load more, the busy state and focus. Your events are never
changed by the component: `loadMore` and `filter` change them in your own state, and the promise you return resolves
once they are in it. The wrapper resolves the kit's promise only after the framework has drawn your answer, so the kit
counts the new events, announces them and moves focus on the final page.

> **Typed wrapper: `<FdyTimeline>`**. Like `FdyCalendar`, it runs on the enhancers: on Vue and React it needs
> `import '@cahyo-dimas/freeday'` once at app entry, and on Blazor the enhancer scripts (`FreedayBlazor`). Without them
> the markup renders with every kit string empty and nothing responds. In those stacks, use it instead of writing the
> raw feed markup yourself.

```vue
<FdyTimeline :events="events" :types="types" v-model:selected="selected" :has-more="hasMore" :load-more="loadMore">
  <template #details="{ event }">{{ event.text }}</template>
</FdyTimeline>
```

```tsx
<FdyTimeline events={events} types={types} selected={selected} onSelectedChange={setSelected}
  hasMore={hasMore} loadMore={loadMore} renderDetails={(e) => e.text} />
```

### Props — `<FdyTimeline>`

| Prop | Type | What it does |
|---|---|---|
| `events` | `ReadonlyArray<T>` | Every event to show, `T extends FdyTimelineEvent` (`{ key, at, type, title, text?, level? }`), so extra fields reach your templates. A bad event throws what `groupByDay` throws. Blazor: `Events`. |
| `types?` | `ReadonlyArray<{ value: string; label: string }>` | The filter row, one chip per type. Every event's `type` must be one of them. Left out, there is no row. |
| `selected?` | `ReadonlyArray<string>` | The chips pressed; default every type. It changes only when a selection is applied, so after a failed remote filter it still holds the old one. React: with `onSelectedChange`, the parent owns it; left out, the wrapper keeps it. Vue: `v-model:selected`. Blazor: `@bind-Selected`. |
| `onSelectedChange?` | `(types: string[]) => void` | React only: a selection was applied. Vue emits `update:selected`, Blazor raises `SelectedChanged`. |
| `filterMode?` | `'local' \| 'remote'` | `'local'` (default) hides the types not pressed. `'remote'` calls `filter`, and the latest change wins. |
| `hasMore?` | `boolean` | Shows the load button. Needs `loadMore`. |
| `loadMore?` | `() => Promise<void>` | Add the next events to your own array, then resolve. While it is pending the chips are off. A rejection shows the error, turns the button into `Try again`, and is thrown again. |
| `filter?` | `(types: string[], signal: AbortSignal) => Promise<void>` | Remote mode: replace your events with what the server returns for `types`, then resolve. A later change aborts `signal`; reject with an `AbortError` then and nothing is shown. |
| `autoLoad?` | `boolean` | Loads when the load area comes into view. |
| `headingLevel?` | `2 \| 3 \| 4 \| 5 \| 6` | The day heading level. Default 3. |
| `today?` | `string` | `'YYYY-MM-DD'`, for the `Today` and `Yesterday` labels. Default: the browser's local date. |
| `renderItem?` | `(event: T) => ReactNode` | React only: replaces the title and text. Vue uses the `item` slot, Blazor `ItemTemplate`. |
| `renderDetails?` | `(event: T) => ReactNode` | React only: fills the event's `<details>`. Vue uses the `details` slot, Blazor `DetailsTemplate`. |
| `hasDetails?` | `(event: T) => boolean` | Which events get `<details>`; default every event, when details content is given. Needs it. |
| `id?` | `string` | React only: the feed root's `id`. |

- **Text overrides** (`data-fdy-text-timeline-*`) pass through to the feed root in every stack.
- **The layout core** is exported too: `groupByDay` from `@cahyo-dimas/freeday/vue` and `/react`, for a server page or a
  test that wants the same grouping.
````

- [ ] **Step 4: Run the gates**

Run: `node --test && npm run typecheck:react && npm run typecheck:vue && node --test browser/timeline-wrappers.mjs`
Expected: PASS everywhere. `vue-tsc` checks `FdyTimeline.vue` now that `index.d.ts` re-exports it.

- [ ] **Step 5: Commit**

```bash
git add adapters/vue/index.js adapters/vue/index.d.ts adapters/react/index.js adapters/react/index.d.ts browser/entries/vue-timeline.js browser/entries/react-timeline.tsx COMPONENTS.md README.md README.id.md docs/getting-started.md docs/agent-onboarding.md docs/integrations.md
git commit -m "feat(adapters): export FdyTimeline and groupByDay from the Vue and React entries, with their docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Blazor `FdyTimeline` and its bridge

**Files:**
- Create: `adapters/blazor/FdyTimeline.razor`, `adapters/blazor/FdyTimeline.razor.cs`
- Modify: `adapters/blazor/freeday-blazor.js` (`timelineOn`, `off`, the export object)
- Create: `test/blazor/FdyTimelineTests.cs`
- Create: `browser/fixtures/blazor-timeline.html`, `browser/timeline-blazor.mjs`
- Modify: `package.json` (`test:browser`), `COMPONENTS.md` (Blazor parameter table in the typed section)

**Interfaces:**
- Consumes: Task 5 types and `FdyTimelineLayout.GroupByDay`; Task 2 (update re-hydrates chips); Task 3 (`AbortError`
  drop).
- Produces:
  - `FreedayBlazor.timelineOn(root, dotNetRef, hasLoadMore: boolean, hasFilter: boolean) => number` (a token for
    `FreedayBlazor.off`). Idempotent per root: a second call re-inits the feed with new callbacks and returns the same
    token. Its `loadMore` calls `HandleLoadMore()`. Its `onFilter(types, signal)` gives each call an id, calls
    `HandleFilter(id, types)`, calls `HandleCancelFilter(id)` when `signal` aborts, and turns a rejection after abort
    into a `DOMException` named `AbortError`. It forwards `fdy-timeline-filter` to `HandleApplied({ types })`.
    `off(token)` stops the cancel calls, destroys the feed and removes the listener.
  - `[JSInvokable] Task HandleLoadMore()`, `Task HandleFilter(int id, IReadOnlyList<string> types)`,
    `void HandleCancelFilter(int id)`, `Task HandleApplied(FdyTimelineFilterApplied applied)` on `FdyTimeline<TEvent>`.

- [ ] **Step 1: Write the failing bUnit tests**

Create `test/blazor/FdyTimelineTests.cs`:

```csharp
using Bunit;
using Bunit.JSInterop;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>FdyTimeline: the feed markup from FdyTimelineLayout, templates, @bind-Selected, the callbacks the bridge
/// invokes, and the parameter errors.</summary>
public class FdyTimelineTests : BunitContext
{
    private static readonly IReadOnlyList<FdyTimelineEvent> Page1 = new FdyTimelineEvent[]
    {
        new("p1", "2026-12-15T09:12", "payment", "Payment received") { Text = "INV-1042 by bank transfer.", Level = FdyTimelineLevel.Success },
        new("s1", "2026-12-15T08:30", "status", "Order shipped"),
        new("n1", "2026-12-14T16:05", "note", "Note added") { Text = "Customer asked for a call." },
        new("s2", "2026-12-14T10:00", "status", "Order packed") { Level = FdyTimelineLevel.Muted },
        new("p0", "2026-12-10T13:45", "payment", "Deposit received") { Level = FdyTimelineLevel.Success },
    };

    private static readonly IReadOnlyList<FdyTimelineType> AllTypes = new FdyTimelineType[]
    {
        new("payment", "Payment"), new("status", "Status"), new("note", "Note"),
    };

    public FdyTimelineTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.timelineOn", _ => true).SetResult(7);
    }

    private IRenderedComponent<FdyTimeline<FdyTimelineEvent>> Feed(Action<ComponentParameterCollectionBuilder<FdyTimeline<FdyTimelineEvent>>> more)
        => Render<FdyTimeline<FdyTimelineEvent>>(p =>
        {
            p.Add(c => c.Events, Page1);
            more(p);
        });

    private static IEnumerable<string?> Pressed(IRenderedComponent<FdyTimeline<FdyTimelineEvent>> cut) =>
        cut.FindAll(".fdy-chip--filter").Select(c => c.GetAttribute("aria-pressed"));

    [Fact]
    public void Draws_days_newest_first_with_every_kit_element_empty()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.Today, "2026-12-15"));
        Assert.Equal(new[] { "2026-12-15", "2026-12-14", "2026-12-10" }, cut.FindAll(".fdy-timeline-feed__day").Select(d => d.GetAttribute("data-date")));
        Assert.All(cut.FindAll(".fdy-timeline-feed__day"), d => Assert.False(d.HasAttribute("aria-labelledby")));
        Assert.All(cut.FindAll(".fdy-timeline-feed__date"), h => { Assert.Equal("H3", h.TagName); Assert.Equal("", h.TextContent); });
        Assert.Equal(new[] { "p1", "s1", "n1", "s2", "p0" }, cut.FindAll(".fdy-timeline__item").Select(i => i.GetAttribute("data-key")));
        Assert.Equal("fdy-timeline__item fdy-timeline__item--success", cut.Find("[data-key='p1']").ClassName);
        Assert.Equal("fdy-timeline__item", cut.Find("[data-key='s1']").ClassName);
        Assert.Equal("2026-12-15T09:12", cut.Find("[data-key='p1'] time").GetAttribute("datetime"));
        Assert.Equal("", cut.Find("[data-key='p1'] time").TextContent);
        Assert.Equal("Payment received", cut.Find("[data-key='p1'] .fdy-timeline__title").TextContent);
        Assert.Equal("INV-1042 by bank transfer.", cut.Find("[data-key='p1'] .fdy-timeline__text").TextContent);
        Assert.Empty(cut.FindAll("[data-key='s1'] .fdy-timeline__text"));
        Assert.Equal(new[] { "true", "true", "true" }, Pressed(cut));
        var root = cut.Find("[data-fdy-timeline]");
        Assert.Equal("local", root.GetAttribute("data-filter"));
        Assert.Equal("3", root.GetAttribute("data-heading-level"));
        Assert.Equal("2026-12-15", root.GetAttribute("data-today"));
        Assert.False(root.HasAttribute("data-has-more"));
        Assert.True(cut.Find(".fdy-timeline-feed__load").HasAttribute("hidden"));
        Assert.True(cut.Find(".fdy-timeline-feed__empty").HasAttribute("hidden"));
    }

    [Fact]
    public void Templates_replace_the_item_and_fill_the_details()
    {
        var cut = Feed(p => p.Add(c => c.HeadingLevel, 2)
            .Add(c => c.ItemTemplate, ev => $"<strong class=\"own\">{ev.Title}</strong>")
            .Add(c => c.DetailsTemplate, ev => $"<p class=\"detail\">Ref {ev.Key}</p>")
            .Add(c => c.HasDetails, ev => ev.Type == "payment"));
        Assert.Equal("H2", cut.Find(".fdy-timeline-feed__date").TagName);
        Assert.Equal("Payment received", cut.Find("[data-key='p1'] strong.own").TextContent);
        Assert.Empty(cut.FindAll(".fdy-timeline__title"));
        Assert.Equal(new[] { "p1", "p0" }, cut.FindAll(".fdy-timeline__details").Select(d => d.ParentElement!.GetAttribute("data-key")));
        Assert.Equal("", cut.Find("[data-key='p1'] .fdy-timeline__summary").TextContent);
        Assert.Equal("Ref p1", cut.Find("[data-key='p1'] .detail").TextContent);
    }

    [Fact]
    public async Task A_bound_selection_is_raised_and_the_parent_owns_it()
    {
        IReadOnlyList<string>? raised = null;
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.Selected, new[] { "payment" })
            .Add(c => c.SelectedChanged, (IReadOnlyList<string> v) => raised = v));
        Assert.Equal(new[] { "true", "false", "false" }, Pressed(cut));
        await cut.InvokeAsync(() => cut.Instance.HandleApplied(new FdyTimelineFilterApplied(new[] { "note" })));
        Assert.Equal(new[] { "note" }, raised);
        Assert.Equal(new[] { "true", "false", "false" }, Pressed(cut));
    }

    [Fact]
    public async Task An_unbound_selection_is_kept_by_the_component()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes));
        await cut.InvokeAsync(() => cut.Instance.HandleApplied(new FdyTimelineFilterApplied(new[] { "status" })));
        Assert.Equal(new[] { "false", "true", "false" }, Pressed(cut));
    }

    [Fact]
    public async Task HandleLoadMore_runs_LoadMore_and_timelineOn_learns_which_callbacks_exist()
    {
        int loads = 0;
        var cut = Feed(p => p.Add(c => c.HasMore, true).Add(c => c.LoadMore, () => { loads++; }));
        await cut.InvokeAsync(() => cut.Instance.HandleLoadMore());
        Assert.Equal(1, loads);
        Assert.Equal("true", cut.Find("[data-fdy-timeline]").GetAttribute("data-has-more"));
        var args = JSInterop.Invocations["FreedayBlazor.timelineOn"].Single().Arguments;
        Assert.True((bool)args[2]!);
        Assert.False((bool)args[3]!);
    }

    [Fact]
    public async Task HandleCancelFilter_cancels_the_token_of_that_call()
    {
        FdyTimelineFilterRequest? seen = null;
        TaskCompletionSource gate = new();
        var cut = Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.FilterMode, FdyTimelineFilterMode.Remote)
            .Add(c => c.Filter, async (FdyTimelineFilterRequest r) => { seen = r; await gate.Task; }));
        Task running = cut.InvokeAsync(() => cut.Instance.HandleFilter(4, new[] { "note" }));
        Assert.NotNull(seen);
        Assert.Equal(new[] { "note" }, seen.Types);
        Assert.False(seen.Cancellation.IsCancellationRequested);
        await cut.InvokeAsync(() => cut.Instance.HandleCancelFilter(4));
        Assert.True(seen.Cancellation.IsCancellationRequested);
        gate.SetResult();
        await running;
    }

    [Fact]
    public void New_type_labels_bind_the_feed_again()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes));
        cut.Render(p => p.Add(c => c.Types, AllTypes.Select(t => t with { Label = t.Label + "!" }).ToList()));
        Assert.Equal(2, JSInterop.Invocations["FreedayBlazor.timelineOn"].Count());
    }

    [Fact]
    public async Task Unsubscribes_the_timeline_token_on_dispose()
    {
        var cut = Feed(p => p.Add(c => c.Types, AllTypes));
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.off"], i => Equals(i.Arguments[0], 7));
    }

    [Fact]
    public void Parameter_errors_throw()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Feed(p => p.Add(c => c.HeadingLevel, 7)));
        Assert.Contains("Filter", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.FilterMode, FdyTimelineFilterMode.Remote))).Message);
        Assert.Contains("LoadMore", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.HasMore, true))).Message);
        Assert.Contains("DetailsTemplate", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.HasDetails, _ => true))).Message);
        Assert.Contains("\"n1\"", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.Types, AllTypes.Take(2).ToList()))).Message);
        Assert.Contains("\"info\"", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.Types, AllTypes).Add(c => c.Selected, new[] { "info" }))).Message);
        Assert.Contains("Today", Assert.ThrowsAny<ArgumentException>(() => Feed(p => p.Add(c => c.Today, "2026-02-30"))).Message);
        Assert.Contains("time zone", Assert.ThrowsAny<ArgumentException>(() => Render<FdyTimeline<FdyTimelineEvent>>(p =>
            p.Add(c => c.Events, new[] { new FdyTimelineEvent("z", "2026-12-15T09:00Z", "note", "T") }))).Message);
    }
}
```

Run: `npm run test:blazor`
Expected: build FAIL, `FdyTimeline<TEvent>` does not exist.

- [ ] **Step 2: Write the component**

Create `adapters/blazor/FdyTimeline.razor`:

```razor
@namespace Freeday.Blazor
@typeparam TEvent where TEvent : FdyTimelineEvent
@inherits FreedayComponentBase<FdyTimeline<TEvent>>

@* The kit's activity timeline (freeday-timeline.js) fills every kit string and runs the filter, load more, the busy
   state and focus. This draws the feed markup of spec 2026-12-15-activity-timeline-design.md §2 from
   FdyTimelineLayout, with every kit-owned element empty. It is NOT render-once: the markup is Blazor's, keyed, and the
   enhancer only observes it. FreedayBlazor.timelineOn hands the kit callbacks that run LoadMore and Filter; an
   EventCallback re-renders the app's component before its task completes, so the kit sees the drawn answer. *@
@* @attributes comes FIRST so the attributes the component sets itself win; class is merged by hand. *@
<div @attributes="AdditionalAttributes" @ref="Root" class="@RootClass" data-fdy-timeline="" data-filter="@FilterName"
     data-heading-level="@HeadingLevel" data-today="@Today" data-has-more="@(HasMore ? "true" : null)"
     data-auto-load="@(AutoLoad ? "true" : null)">
    @if (Types is not null)
    {
        @* Keyed on the values and labels: freeday-chip.js puts a check mark first in each chip, so a changed label
           gets a new row rather than an index-based patch next to that node. *@
        <div @key="TypeKey" class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips="">
            @foreach (FdyTimelineType type in Types)
            {
                <button @key="type.Value" class="fdy-chip fdy-chip--filter" type="button" data-value="@type.Value"
                        aria-pressed="@PressedOf(type.Value)">@type.Label</button>
            }
        </div>
    }
    @foreach (FdyTimelineDay<TEvent> day in _days)
    {
        <section @key="day.Date" class="fdy-timeline-feed__day" data-date="@day.Date">
            @Heading()
            <ol class="fdy-timeline">
                @foreach (TEvent ev in day.Events)
                {
                    <li @key="ev.Key" class="@ItemClass(ev)" data-key="@ev.Key" data-type="@ev.Type">
                        <span class="fdy-timeline__marker"></span>
                        <time class="fdy-timeline__time" datetime="@ev.At"></time>
                        @if (ItemTemplate is not null)
                        {
                            @ItemTemplate(ev)
                        }
                        else
                        {
                            <p class="fdy-timeline__title">@ev.Title</p>
                            @if (!string.IsNullOrEmpty(ev.Text))
                            {
                                <p class="fdy-timeline__text">@ev.Text</p>
                            }
                        }
                        @if (DetailsTemplate is not null && (HasDetails is null || HasDetails(ev)))
                        {
                            <details class="fdy-timeline__details">
                                <summary class="fdy-timeline__summary"></summary>
                                @DetailsTemplate(ev)
                            </details>
                        }
                    </li>
                }
            </ol>
        </section>
    }
    <p class="fdy-timeline-feed__empty" hidden></p>
    <div class="fdy-timeline-feed__more">
        <p class="fdy-timeline-feed__error" hidden></p>
        <button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button>
    </div>
</div>
```

Create `adapters/blazor/FdyTimeline.razor.cs`:

```csharp
using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>An activity timeline over the kit's timeline enhancer. The events are yours: <see cref="LoadMore"/> and
/// <see cref="Filter"/> change them in your own state, and the feed renders what you pass back.</summary>
public partial class FdyTimeline<TEvent> where TEvent : FdyTimelineEvent
{
    /// <summary>Every event to show; an app record can inherit <see cref="FdyTimelineEvent"/> to carry more fields.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<TEvent> Events { get; set; } = Array.Empty<TEvent>();

    /// <summary>The filter row, one chip per type. Every event's type must be one of them. Null: no row.</summary>
    [Parameter] public IReadOnlyList<FdyTimelineType>? Types { get; set; }

    /// <summary>The chips pressed; null is every type. Bound (<c>@bind-Selected</c>), the parent owns it; otherwise the
    /// component keeps it, starting from this value. It changes only when a selection is applied.</summary>
    [Parameter] public IReadOnlyList<string>? Selected { get; set; }

    /// <summary>A selection was applied (the kit's <c>fdy-timeline-filter</c>).</summary>
    [Parameter] public EventCallback<IReadOnlyList<string>> SelectedChanged { get; set; }

    /// <summary><c>Local</c> hides the types not pressed; <c>Remote</c> runs <see cref="Filter"/>.</summary>
    [Parameter] public FdyTimelineFilterMode FilterMode { get; set; }

    /// <summary>Shows the load button. Needs <see cref="LoadMore"/>.</summary>
    [Parameter] public bool HasMore { get; set; }

    /// <summary>Add the next events to your list. The kit waits for it, then counts, announces and moves focus.</summary>
    [Parameter] public EventCallback LoadMore { get; set; }

    /// <summary>Remote mode: replace your events with the server's answer for the request's types. A later change, or
    /// the component going away, cancels the request's token.</summary>
    [Parameter] public EventCallback<FdyTimelineFilterRequest> Filter { get; set; }

    /// <summary>Loads when the load area comes into view.</summary>
    [Parameter] public bool AutoLoad { get; set; }

    /// <summary>The day heading level, 2 to 6.</summary>
    [Parameter] public int HeadingLevel { get; set; } = 3;

    /// <summary><c>YYYY-MM-DD</c>, for the Today and Yesterday labels. Null: the kit reads the browser's date.</summary>
    [Parameter] public string? Today { get; set; }

    /// <summary>Replaces the title and text of each event.</summary>
    [Parameter] public RenderFragment<TEvent>? ItemTemplate { get; set; }

    /// <summary>Fills each event's <c>&lt;details&gt;</c>.</summary>
    [Parameter] public RenderFragment<TEvent>? DetailsTemplate { get; set; }

    /// <summary>Which events get <c>&lt;details&gt;</c>; default every event. Needs <see cref="DetailsTemplate"/>.</summary>
    [Parameter] public Func<TEvent, bool>? HasDetails { get; set; }

    /// <summary>Any other attribute lands on the root (<c>data-fdy-text-*</c>, <c>id</c>). <c>class</c> is merged with
    /// <c>fdy-timeline-feed</c>; the attributes the component sets itself win.</summary>
    [Parameter(CaptureUnmatchedValues = true)] public IReadOnlyDictionary<string, object>? AdditionalAttributes { get; set; }

    private IReadOnlyList<FdyTimelineDay<TEvent>> _days = Array.Empty<FdyTimelineDay<TEvent>>();
    private IReadOnlyList<string>? _localSelected;
    private readonly Dictionary<int, CancellationTokenSource> _filters = new();
    private string _boundKey = "";
    private int _token;
    private bool _disposed;

    private string RootClass => AdditionalAttributes is not null
        && AdditionalAttributes.TryGetValue("class", out object? extra) && extra?.ToString() is { Length: > 0 } text
        ? "fdy-timeline-feed " + text
        : "fdy-timeline-feed";

    private string FilterName => FilterMode == FdyTimelineFilterMode.Remote ? "remote" : "local";

    private IReadOnlyList<string> AllValues => Types is null ? Array.Empty<string>() : Types.Select(t => t.Value).ToList();

    private IReadOnlyList<string> Pressed => SelectedChanged.HasDelegate
        ? Selected ?? AllValues
        : _localSelected ?? Selected ?? AllValues;

    private string TypeKey => Types is null ? "" : string.Join("\u0001", Types.Select(t => t.Value + "\u0002" + t.Label));

    /// <summary>Which callbacks exist and which chip row is drawn: when it changes, the feed is bound again.</summary>
    private string BindKey => (LoadMore.HasDelegate ? "1" : "0") + (Filter.HasDelegate ? "1" : "0") + TypeKey;

    private string PressedOf(string value) => Pressed.Contains(value, StringComparer.Ordinal) ? "true" : "false";

    private static string ItemClass(TEvent ev) => ev.Level is { } level
        ? "fdy-timeline__item fdy-timeline__item--" + level.ToString().ToLowerInvariant()
        : "fdy-timeline__item";

    private RenderFragment Heading() => builder =>
    {
        builder.OpenElement(0, "h" + HeadingLevel.ToString(CultureInfo.InvariantCulture));
        builder.AddAttribute(1, "class", "fdy-timeline-feed__date");
        builder.CloseElement();
    };

    /// <summary>Everything the raw render refuses, refused here, so nothing is dropped silently.</summary>
    /// <exception cref="ArgumentOutOfRangeException">HeadingLevel outside 2 to 6, an undefined FilterMode, or an event's
    /// Level outside the enum.</exception>
    /// <exception cref="ArgumentException">A broken event, Remote without Filter, HasMore without LoadMore, HasDetails
    /// without DetailsTemplate, an event type or a selected value that no type has, or a Today that is no real date.</exception>
    protected override void OnParametersSet()
    {
        if (HeadingLevel is < 2 or > 6) throw new ArgumentOutOfRangeException(nameof(HeadingLevel), HeadingLevel, "FdyTimeline: HeadingLevel must be 2 to 6.");
        if (!Enum.IsDefined(FilterMode)) throw new ArgumentOutOfRangeException(nameof(FilterMode), FilterMode, "FdyTimeline: FilterMode must be Local or Remote.");
        if (FilterMode == FdyTimelineFilterMode.Remote && !Filter.HasDelegate) throw new ArgumentException("FdyTimeline: FilterMode Remote needs Filter.", nameof(Filter));
        if (HasMore && !LoadMore.HasDelegate) throw new ArgumentException("FdyTimeline: HasMore needs LoadMore.", nameof(LoadMore));
        if (HasDetails is not null && DetailsTemplate is null) throw new ArgumentException("FdyTimeline: HasDetails needs DetailsTemplate.", nameof(HasDetails));
        if (Today is not null && !DateOnly.TryParseExact(Today, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
        {
            throw new ArgumentException($"FdyTimeline: Today \"{Today}\" is not a real YYYY-MM-DD date.", nameof(Today));
        }
        IReadOnlyList<FdyTimelineDay<TEvent>> days = FdyTimelineLayout.GroupByDay(Events);
        if (Types is not null)
        {
            HashSet<string> values = new(Types.Select(t => t.Value), StringComparer.Ordinal);
            if (values.Count != Types.Count) throw new ArgumentException("FdyTimeline: a value appears twice in Types.", nameof(Types));
            foreach (TEvent ev in Events)
            {
                if (!values.Contains(ev.Type)) throw new ArgumentException($"FdyTimeline: event \"{ev.Key}\" has type \"{ev.Type}\", which no type in Types shows.", nameof(Events));
            }
            foreach (string v in Pressed)
            {
                if (!values.Contains(v)) throw new ArgumentException($"FdyTimeline: Selected holds \"{v}\", which is not a value in Types.", nameof(Selected));
            }
        }
        _days = days;
    }

    protected override ValueTask OnHydratedAsync() => Bind();

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!firstRender && Hydrated && !_disposed && BindKey != _boundKey) await Bind();
    }

    /// <summary>init the kit's feed through the bridge, or init it again with the callbacks that exist now.</summary>
    private async ValueTask Bind()
    {
        _boundKey = BindKey;
        int token = await JS.InvokeAsync<int>("FreedayBlazor.timelineOn", Root, Self, LoadMore.HasDelegate, Filter.HasDelegate);
        if (_disposed)
        {
            // Disposed while binding: release it, unless the circuit/runtime is already gone (as in the base class).
            try { await JS.InvokeVoidAsync("FreedayBlazor.off", token); }
            catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
            return;
        }
        _token = token;
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        foreach (CancellationTokenSource cts in _filters.Values) cts.Cancel();
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.off", _token);
    }

    /// <summary>Called from JS when the kit loads more; runs <see cref="LoadMore"/>, which re-renders the app's component
    /// before its task completes, so the JS promise resolves after the new events are drawn.</summary>
    [JSInvokable]
    public Task HandleLoadMore() => LoadMore.InvokeAsync();

    /// <summary>Called from JS for a remote filter call <paramref name="id"/>; runs <see cref="Filter"/> with a token
    /// <see cref="HandleCancelFilter"/> cancels.</summary>
    [JSInvokable]
    public async Task HandleFilter(int id, IReadOnlyList<string> types)
    {
        using CancellationTokenSource cts = new();
        _filters[id] = cts;
        try
        {
            await Filter.InvokeAsync(new FdyTimelineFilterRequest(types, cts.Token));
        }
        finally
        {
            _filters.Remove(id);
        }
    }

    /// <summary>Called from JS when the kit aborts filter call <paramref name="id"/>.</summary>
    [JSInvokable]
    public void HandleCancelFilter(int id)
    {
        if (_filters.TryGetValue(id, out CancellationTokenSource? cts)) cts.Cancel();
    }

    /// <summary>Called from JS on <c>fdy-timeline-filter</c>: raises <see cref="SelectedChanged"/>, or keeps the selection
    /// here when it is not bound.</summary>
    [JSInvokable]
    public async Task HandleApplied(FdyTimelineFilterApplied applied)
    {
        if (SelectedChanged.HasDelegate)
        {
            await SelectedChanged.InvokeAsync(applied.Types);
            return;
        }
        _localSelected = applied.Types;
        await InvokeAsync(StateHasChanged);
    }
}
```

- [ ] **Step 3: Run the bUnit tests**

Run: `npm run test:blazor`
Expected: PASS, no warnings.

- [ ] **Step 4: Write the bridge test and fixture**

Create `browser/fixtures/blazor-timeline.html`:

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>fixture: the timeline Blazor bridge on markup another stack drew</title>
<link rel="stylesheet" href="../../dist/freeday.bundle.css">
<script src="../../dist/freeday.js" defer></script>
<script src="../../adapters/blazor/freeday-blazor.js" defer></script>
</head>
<body>
<div id="tl" class="fdy-timeline-feed" data-fdy-timeline data-filter="remote" data-today="2026-12-15" data-has-more="true">
  <div class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips>
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="status" aria-pressed="true">Status</button>
    <button class="fdy-chip fdy-chip--filter" type="button" data-value="note" aria-pressed="true">Note</button>
  </div>
  <section class="fdy-timeline-feed__day" data-date="2026-12-15">
    <h3 class="fdy-timeline-feed__date"></h3>
    <ol class="fdy-timeline">
      <li class="fdy-timeline__item" data-key="t1" data-type="status"><span class="fdy-timeline__marker"></span><time class="fdy-timeline__time" datetime="2026-12-15T09:00"></time><p class="fdy-timeline__title">Order shipped</p></li>
    </ol>
  </section>
  <p class="fdy-timeline-feed__empty" hidden></p>
  <div class="fdy-timeline-feed__more"><p class="fdy-timeline-feed__error" hidden></p><button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button></div>
</div>
<script>
  window.calls = [];
  window.pending = [];
  window.errors = [];
  window.addEventListener('unhandledrejection', function (e) { window.errors.push(e.reason && e.reason.message); e.preventDefault(); });
  /* A fake DotNetObjectReference: every call is recorded; HandleLoadMore and HandleFilter wait for the test. */
  window.ref = {
    invokeMethodAsync: function (method) {
      window.calls.push({ method: method, args: Array.prototype.slice.call(arguments, 1) });
      if (method === 'HandleLoadMore' || method === 'HandleFilter') {
        return new Promise(function (resolve, reject) { window.pending.push({ resolve: resolve, reject: reject }); });
      }
      return Promise.resolve();
    }
  };
  document.addEventListener('DOMContentLoaded', function () { window.ready = true; });
</script>
</body>
</html>
```

Create `browser/timeline-blazor.mjs`:

```js
/* Browser regression spec, FreedayBlazor.timelineOn (spec docs/superpowers/specs/2026-12-15-timeline-wrappers-design.md
 * §3.3) on markup another stack drew, with a fake DotNetObjectReference. Run via `npm run test:browser`. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const said = (p) => p.evalJS(`(document.querySelector('[data-fdy-live="timeline"]') || { textContent: '' }).textContent.replace(/\\u00a0$/, '')`);
const ON = `window.token = FreedayBlazor.timelineOn(document.getElementById('tl'), window.ref, true, true)`;
const ready = async (p) => {
  await p.setViewport(1000, 800);
  await p.waitFor('window.ready === true');
};

test('timelineOn: load more calls HandleLoadMore, and the kit finishes once the answer is drawn', { skip }, async () => {
  await withPage(fixture('blazor-timeline.html'), async (p) => {
    await ready(p);
    await p.evalJS(ON);
    await p.clickCenter('#tl .fdy-timeline-feed__load');
    await p.waitFor('window.calls.length === 1');
    assert.deepEqual(await json(p, 'window.calls'), [{ method: 'HandleLoadMore', args: [] }]);
    await p.evalJS(`(() => {
      document.querySelector('#tl .fdy-timeline').insertAdjacentHTML('beforeend', '<li class="fdy-timeline__item" data-key="t2" data-type="note"><span class="fdy-timeline__marker"></span><time class="fdy-timeline__time" datetime="2026-12-15T08:00"></time><p class="fdy-timeline__title">Note added</p></li>');
      document.getElementById('tl').removeAttribute('data-has-more');
      window.pending[0].resolve(null);
    })()`);
    await p.waitFor(`document.activeElement && document.activeElement.dataset.key === 't2'`);
    assert.equal(await said(p), '1 more event loaded. All activity loaded.');
  });
});

test('timelineOn: an overtaken filter cancels through HandleCancelFilter, and its rejection becomes a silent AbortError', { skip }, async () => {
  await withPage(fixture('blazor-timeline.html'), async (p) => {
    await ready(p);
    await p.evalJS(ON);
    await p.clickCenter('#tl .fdy-chip--filter[data-value="status"]');
    await p.waitFor('window.calls.length === 1');
    await p.clickCenter('#tl .fdy-chip--filter[data-value="note"]');
    await p.waitFor('window.calls.length === 3');
    assert.deepEqual(await json(p, 'window.calls'), [
      { method: 'HandleFilter', args: [1, ['note']] },
      { method: 'HandleCancelFilter', args: [1] },
      { method: 'HandleFilter', args: [2, []] },
    ]);
    await p.evalJS(`window.pending[0].reject(new Error('Task was cancelled'))`);
    await new Promise((r) => setTimeout(r, 80));
    assert.deepEqual(await json(p, 'window.errors'), []);
    assert.equal(await p.evalJS(`document.querySelector('#tl .fdy-timeline-feed__error').hidden`), true);
    await p.evalJS(`window.pending[1].resolve(null)`);
    await p.waitFor(`window.calls.some((c) => c.method === 'HandleApplied')`);
    assert.deepEqual(await json(p, `window.calls.filter((c) => c.method === 'HandleApplied')`), [{ method: 'HandleApplied', args: [{ types: [] }] }]);
  });
});

test('timelineOn: a second call keeps the token; off() destroys the feed and stops forwarding', { skip }, async () => {
  await withPage(fixture('blazor-timeline.html'), async (p) => {
    await ready(p);
    await p.evalJS(ON);
    assert.equal(await p.evalJS(`FreedayBlazor.timelineOn(document.getElementById('tl'), window.ref, true, true) === window.token`), true);
    await p.clickCenter('#tl .fdy-chip--filter[data-value="status"]');
    await p.waitFor('window.calls.length === 1');
    await p.evalJS('FreedayBlazor.off(window.token)');
    assert.equal(await p.evalJS(`document.getElementById('tl').hasAttribute('data-fdy-timeline-ready')`), false);
    assert.deepEqual(await json(p, 'window.calls.map((c) => c.method)'), ['HandleFilter'], 'off() aborts without calling a disposed .NET object');
    const msg = await p.evalJS(`(() => { try { FreedayBlazor.timelineOn(document.getElementById('tl'), window.ref, 'yes', true); return 'no throw'; } catch (e) { return e.constructor.name + ': ' + e.message; } })()`);
    assert.match(msg, /^TypeError: FreedayBlazor\.timelineOn: hasLoadMore and hasFilter must be booleans/);
  });
});
```

In `package.json` `test:browser`, replace `browser/timeline-wrappers.mjs browser/calendar-blazor.mjs` with
`browser/timeline-wrappers.mjs browser/timeline-blazor.mjs browser/calendar-blazor.mjs`.

Run: `node --test browser/timeline-blazor.mjs`
Expected: FAIL, `FreedayBlazor.timelineOn is not a function`.

- [ ] **Step 5: Write the bridge**

In `adapters/blazor/freeday-blazor.js`, after `calendarOn` add:

```js
  // The activity timeline's callbacks into .NET (FdyTimeline). loadMore calls HandleLoadMore; onFilter gives each call
  // an id, calls HandleFilter(id, types), and HandleCancelFilter(id) when the kit aborts it. .NET answers after the
  // app's EventCallback has re-rendered, so the kit counts what the reader sees. A rejection after an abort becomes an
  // AbortError, which the kit drops. fdy-timeline-filter is forwarded to HandleApplied. A second call on the same root
  // (a callback came or went, or the chip row was redrawn) inits the feed again and returns the same token for off().
  var timelines = new WeakMap();
  var filterSeq = 0;
  function timelineOn(root, dotNetRef, hasLoadMore, hasFilter) {
    if (typeof hasLoadMore !== 'boolean' || typeof hasFilter !== 'boolean') {
      throw new TypeError('FreedayBlazor.timelineOn: hasLoadMore and hasFilter must be booleans');
    }
    var known = timelines.get(root);
    var entry = known === undefined ? null : subs[known];
    /* Off once off() runs: a cancel must not reach a .NET object that is being disposed. */
    var live = entry === null ? { on: true } : entry.live;
    var loadMore = hasLoadMore ? function () { return dotNetRef.invokeMethodAsync('HandleLoadMore'); } : null;
    var onFilter = hasFilter ? function (types, signal) {
      var id = ++filterSeq;
      var cancel = function () { if (live.on) dotNetRef.invokeMethodAsync('HandleCancelFilter', id); };
      signal.addEventListener('abort', cancel);
      return dotNetRef.invokeMethodAsync('HandleFilter', id, types).then(function () {
        signal.removeEventListener('abort', cancel);
      }, function (err) {
        signal.removeEventListener('abort', cancel);
        if (signal.aborted) throw new DOMException('FreedayBlazor: the filter was cancelled.', 'AbortError');
        throw err;
      });
    } : null;
    var handle = window.FreedayTimeline.init(root, { loadMore: loadMore, onFilter: onFilter });
    if (entry !== null) {
      entry.timeline = handle;
      return known;
    }
    var onApplied = function (e) { dotNetRef.invokeMethodAsync('HandleApplied', safeDetail(e.detail)); };
    root.addEventListener('fdy-timeline-filter', onApplied);
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-timeline-filter', fn: onApplied, timeline: handle, live: live };
    timelines.set(root, token);
    return token;
  }
```

In `off`, replace:

```js
      if (s.extra) s.extra.forEach(function (pair) { s.el.removeEventListener(pair[0], pair[1]); });
      delete subs[token];
```

with:

```js
      if (s.extra) s.extra.forEach(function (pair) { s.el.removeEventListener(pair[0], pair[1]); });
      if (s.live) s.live.on = false;
      if (s.timeline !== undefined) {
        if (s.timeline !== null) s.timeline.destroy();
        timelines.delete(s.el);
      }
      delete subs[token];
```

In the `window.FreedayBlazor = { … }` object, after `calendarOn: calendarOn,` add `timelineOn: timelineOn,`.

- [ ] **Step 6: Run the bridge tests**

Run: `node --test browser/timeline-blazor.mjs && npm run test:blazor`
Expected: PASS.

- [ ] **Step 7: Mutation check**

Delete `signal.addEventListener('abort', cancel);`: the second bridge test goes red (no `HandleCancelFilter`). Restore.
Delete the `if (signal.aborted) throw new DOMException(…)` line: the second test goes red (`window.errors` holds the
message). Restore. Delete `if (s.live) s.live.on = false;`: the third test goes red. Restore.

- [ ] **Step 8: Document the Blazor parameters**

In `COMPONENTS.md`, in the `FdyTimeline` section from Task 8, after the Props table's bullet list, add:

````markdown
```razor
<FdyTimeline TEvent="FdyTimelineEvent" Events="_events" Types="_types" @bind-Selected="_selected"
             HasMore="_hasMore" LoadMore="LoadMore">
    <DetailsTemplate Context="ev">@ev.Text</DetailsTemplate>
</FdyTimeline>
```

### Parameters — `<FdyTimeline>` (Blazor)

| Parameter | Type | What it does |
|---|---|---|
| `Events` | `IReadOnlyList<TEvent>` (`[EditorRequired]`), `TEvent : FdyTimelineEvent` | `FdyTimelineEvent(Key, At, Type, Title)` with init-only `Text` and `Level` (`FdyTimelineLevel?`). It is not sealed, so your own record can inherit it. |
| `Types` | `IReadOnlyList<FdyTimelineType>?` | `FdyTimelineType(Value, Label)`, the filter row. |
| `Selected`, `SelectedChanged` | `IReadOnlyList<string>?`, `EventCallback<IReadOnlyList<string>>` | `@bind-Selected`; `null` is every type. Unbound, the component keeps the selection. |
| `FilterMode` | `FdyTimelineFilterMode` | `Local` (default) or `Remote`. |
| `HasMore` | `bool` | Shows the load button. Needs `LoadMore`. |
| `LoadMore` | `EventCallback` | Add the next events to your list. It re-renders your component before it completes, so the kit sees them. |
| `Filter` | `EventCallback<FdyTimelineFilterRequest>` | Remote mode. `FdyTimelineFilterRequest(Types, Cancellation)`: the token is cancelled when a later change overtakes the call or the component goes away. |
| `AutoLoad` | `bool` | Loads when the load area comes into view. |
| `HeadingLevel` | `int` | 2 to 6, default 3. |
| `Today` | `string?` | `YYYY-MM-DD`; null reads the browser's date. |
| `ItemTemplate`, `DetailsTemplate` | `RenderFragment<TEvent>?` | The item content, and the `<details>` content. |
| `HasDetails` | `Func<TEvent, bool>?` | Which events get `<details>`. Needs `DetailsTemplate`. |
| `AdditionalAttributes` | captured | Lands on the root (`data-fdy-text-*`, `id`); `class` is merged. |

`FdyTimelineLayout.GroupByDay` is the C# mirror of `groupByDay`, held to the same fixtures. Bad parameters throw
`ArgumentException` or `ArgumentOutOfRangeException` when the component renders.
````

Run: `node --test`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add adapters/blazor/FdyTimeline.razor adapters/blazor/FdyTimeline.razor.cs adapters/blazor/freeday-blazor.js test/blazor/FdyTimelineTests.cs browser/fixtures/blazor-timeline.html browser/timeline-blazor.mjs package.json COMPONENTS.md
git commit -m "feat(blazor): FdyTimeline over the timeline enhancer, with timelineOn cancelling overtaken filters

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Blazor Server proof

**Files:**
- Modify: `test/blazor-server/Components/Pages/Harness.razor`
- Modify: `browser/blazor-server.mjs`

**Interfaces:**
- Consumes: Task 9.
- Produces: proof under a real circuit that load more lands focus on the first new event with the right count (the
  NEXT-UP §5 `settle` doubt), and that an overtaken remote filter cancels its token.

- [ ] **Step 1: Add the timeline to the harness**

In `Harness.razor`, after the movable calendar's `<span id="mcal-moved">@_moved</span>` add:

```razor
            @* FdyTimeline: LoadMore waits 150 ms (a server round trip) then appends two events; a remote Filter waits on its token. *@
            <FdyTimeline TEvent="FdyTimelineEvent" Events="_tlEvents" Types="TimelineTypes" FilterMode="FdyTimelineFilterMode.Remote"
                         HasMore="_tlHasMore" LoadMore="LoadTimeline" Filter="FilterTimeline" Today="2026-12-15" id="tl" />
            <span id="tl-cancelled">@_tlCancelled</span>
```

In its `@code` block, after `MoveCalendarEvent`, add:

```csharp
    private static readonly IReadOnlyList<FdyTimelineType> TimelineTypes = new FdyTimelineType[] { new("status", "Status"), new("note", "Note") };
    private List<FdyTimelineEvent> _tlEvents = new()
    {
        new("t1", "2026-12-15T09:00", "status", "Order shipped"),
        new("t2", "2026-12-14T16:00", "note", "Note added"),
    };
    private bool _tlHasMore = true;
    private int _tlCancelled;

    private async Task LoadTimeline()
    {
        await Task.Delay(150);
        _tlEvents = _tlEvents.Concat(new FdyTimelineEvent[]
        {
            new("t3", "2026-12-10T11:00", "status", "Order packed"),
            new("t4", "2026-12-08T09:00", "note", "Order created"),
        }).ToList();
        _tlHasMore = false;
    }

    /* Counts a cancelled call and returns, so the count renders; an app would let the cancellation propagate. */
    private async Task FilterTimeline(FdyTimelineFilterRequest request)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(5), request.Cancellation);
        }
        catch (OperationCanceledException)
        {
            _tlCancelled++;
        }
    }
```

- [ ] **Step 2: Write the Server tests**

Append to `browser/blazor-server.mjs`:

```js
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
```

- [ ] **Step 3: Run the Server suite**

Run: `npm run test:blazor-server`
Expected: PASS, including both new tests.

- [ ] **Step 4: Mutation check**

In `freeday-blazor.js` `timelineOn`, change `loadMore` to
`function () { dotNetRef.invokeMethodAsync('HandleLoadMore'); return Promise.resolve(); }`: the first Server test goes
red (focus never reaches `t3`; the live region says `0 more events loaded.`). Restore. Delete
`signal.addEventListener('abort', cancel);`: the second goes red (`tl-cancelled` stays `0`). Restore.

- [ ] **Step 5: Commit**

```bash
git add test/blazor-server/Components/Pages/Harness.razor browser/blazor-server.mjs
git commit -m "test(blazor-server): FdyTimeline load more counts and focuses after a real round trip, and a filter cancels

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Vanilla docs, NEXT-UP, prose pass and the full gate

**Files:**
- Modify: `src/freeday-timeline.js:1-15` (header comment), then `node tokens/build.mjs`
- Modify: `COMPONENTS.md` (Activity timeline section, chip section)
- Modify: `docs/index.html:2186` and `:2885`
- Modify: `NEXT-UP.md` (§5 feature row 4 and the deferred table)

**Interfaces:**
- Consumes: everything above.
- Produces: docs that match the code; the full gate green.

- [ ] **Step 1: Header comment**

In `src/freeday-timeline.js`, replace the header lines 3 to 8 (from ` * FreedayTimeline.render(el, events, opts)` to
`that stack draws the answer, and the kit finishes (announcement, focus) once it has.`) with:

```js
 * FreedayTimeline.render(el, events, opts) draws a feed, one .fdy-timeline per day, from the layout core
 * (window.FreedayTimelineLayout, generated from adapters/core/timeline-layout.js). init(el, { loadMore, onFilter })
 * adds the behaviour to markup any stack drew: it writes every kit string (day labels, times, summaries, the empty
 * text, the error and the load button), filters by event type, and owns the busy state while a promise the app
 * returned from loadMore() or onFilter(types, signal) is pending. Chips are aria-disabled while a load is pending; a
 * remote change aborts the signal of the call it overtakes. A day is a plain section, not a landmark. On markup another
 * stack drew the kit keeps no events of its own: that stack draws the answer, and the kit finishes (announcement,
 * focus) once it has. The typed wrappers (FdyTimeline) resolve their promise only after their framework has drawn.
```

Run `node tokens/build.mjs`.

- [ ] **Step 2: COMPONENTS.md, Activity timeline**

Replace `(`data-heading-level` / `headingLevel`, 2 to 6, default 3), and each day is a region named by it.` with:

```markdown
  (`data-heading-level` / `headingLevel`, 2 to 6, default 3). A day is a plain `<section>`, not a landmark, so a
  long feed does not flood the landmark list, and heading navigation still reaches every day. To make the whole feed
  one landmark, wrap it in your own named region.
```

Replace both `` `onFilter(types)` `` occurrences (the options line and the "return a promise" line) with
`` `onFilter(types, signal)` ``.

Replace:

```markdown
  settle once the app's state holds it. On that markup a remote filter can start while a load is still pending, so the
  app must drop a load answer that arrives after a filter change, for example with its own request token.
```

with:

```markdown
  settle once the app's state holds it.
```

In **Behaviour**, after the bullet that ends `when it was inside the feed and the load left it on the page body.`, add:

```markdown
- While `loadMore()` is pending every chip in the filter row carries `aria-disabled="true"`, so a press changes
  nothing; the kit removes it when the promise settles. The chips keep their focus. In a feed the kit owns each chip's
  `aria-disabled`.
- A remote change aborts the `signal` of the call it overtakes, and `destroy()` aborts the pending one. When a call the
  kit aborted rejects with an `AbortError`, the kit drops it: no error text, no announcement, not thrown again. Any
  other rejection is shown when current and always thrown again.
```

- [ ] **Step 3: COMPONENTS.md, chips**

After `` `data-single` for pick-one, `data-label` for the group name), give each `data-value`. `` (around line 3806)
add the sentence on the next line:

```markdown
A chip with `aria-disabled="true"` stays focusable and ignores a press: no `aria-pressed` change, no `fdy-chip-change`.
```

- [ ] **Step 4: docs/index.html**

At line 2186, before ` Butuh <code>freeday-timeline.js</code>`, insert:

```html
 Di Vue, React dan Blazor pakai <code>FdyTimeline</code>: ia menggambar feed dari event milik app, dan <code>loadMore</code> serta <code>filter</code>-nya baru selesai setelah framework menggambar jawabannya.
```

At line 2885, before ` Needs <code>freeday-timeline.js</code>`, insert:

```html
 On Vue, React and Blazor use <code>FdyTimeline</code>: it draws the feed from the app's events, and its <code>loadMore</code> and <code>filter</code> settle only after the framework has drawn the answer.
```

- [ ] **Step 5: NEXT-UP.md**

Replace the feature 4 row text after `| 4 | Timeline aktivitas | ` with:

```markdown
**Selesai.** Jalur vanilla di 4.5.0, wrapper Vue, React dan Blazor (`FdyTimeline`) di 4.6.0 (spec `2026-12-15-timeline-wrappers-design.md`). Isi: pengelompokan tanggal, butir yang dapat dibuka, saringan jenis event, dan muat lebih banyak |
```

Replace `**Timeline aktivitas, keputusan yang ditunda.** Hasil tinjauan akhir cabang 4.5.0.` with:

```markdown
**Timeline aktivitas, keputusan yang ditunda.** Hasil tinjauan akhir cabang 4.5.0. Kebijakan chip, bukti `settle` di
Blazor Server, landmark per hari, dan jalur galat ditutup di 4.6.0 (spec `2026-12-15-timeline-wrappers-design.md`).
```

Delete the four table rows that start with `| Kebijakan saringan saat muat`, `` | `settle` di `freeday-timeline.js` ``,
`| Keputusan owner: satu landmark region per hari` and `| Jalur galat:`. Keep the `LOCALE` row.

- [ ] **Step 6: Prose pass**

Run `/humanizer:humanizer` in file mode on the prose this branch added or changed: the new and edited paragraphs in
`COMPONENTS.md`, the two `docs/index.html` sentences and the `NEXT-UP.md` lines. Keep code, class names, attribute
names and table cells' code unchanged. No em or en dashes.

- [ ] **Step 7: Full gate**

Run each, in order, and record the summary lines:

```bash
node tokens/build.mjs && git diff --exit-code dist   # dist matches src
node --test
npm run typecheck:react
npm run typecheck:vue
npm run test:blazor
npm run test:browser
npm run test:blazor-server
```

Expected: every command passes; `npm run test:browser` reports 0 skipped; `npm run test:blazor` prints no warnings. If
a browser file times out only under machine load (load average far above the core count), rerun that file alone and
report both runs.

- [ ] **Step 8: Commit**

```bash
git add src/freeday-timeline.js dist COMPONENTS.md docs/index.html NEXT-UP.md
git commit -m "docs(timeline): no day landmarks, chips off during load more, onFilter(types, signal), and the wrappers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
