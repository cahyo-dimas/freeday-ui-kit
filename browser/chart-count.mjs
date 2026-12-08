/* Browser regression spec: chart plot knobs and format="count" whole-number ticks (#151).
 * Run via `npm run test:browser`. Auto-skips without Chrome.
 *
 * Tick text is read from the rendered .fdy-chart-xy__tick elements, the tooltip through a real mouse move. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;

before(async () => { if (skip === false) await buildEntries(); });

const ticksOf = (p, id) => p.evalJS(
  `JSON.stringify([...document.querySelectorAll('#${id} .fdy-chart-xy__tick')].map((t) => t.textContent))`,
).then((s) => JSON.parse(s));
const waitDrawn = (p, id) => p.waitFor(`!!document.querySelector('#${id} .fdy-chart-xy__tick')`);

test('format="count" draws whole-number ticks for small and large series (#151)', { skip }, async () => {
  await withPage(fixture('vanilla-chart-count.html'), async (p) => {
    await p.waitFor('document.readyState === "complete"');
    const expected = {
      c1: ['0', '1'],
      c2: ['0', '1', '2'],
      c3: ['0', '1', '2', '3'],
      c5: ['0', '2', '4', '6'],
      c10: ['0', '5', '10'],
      c100: ['0', '25', '50', '75', '100'],
    };
    for (const [id, ticks] of Object.entries(expected)) {
      await waitDrawn(p, id);
      assert.deepEqual(await ticksOf(p, id), ticks, `count chart ${id}`);
    }
  });
});

test('a number chart keeps its quarter ticks (#151)', { skip }, async () => {
  await withPage(fixture('vanilla-chart-count.html'), async (p) => {
    await waitDrawn(p, 'n1');
    assert.deepEqual(await ticksOf(p, 'n1'), ['0', '0.25', '0.5', '0.75', '1']);
  });
});

test('a count chart tooltip shows a whole number (#151)', { skip }, async () => {
  await withPage(fixture('vanilla-chart-count.html'), async (p) => {
    await p.waitFor('!!document.querySelector("#tip .fdy-chart-xy__band")');
    await p.hoverCenter('#tip .fdy-chart-xy__band');
    await p.waitFor('!!document.querySelector("#tip .fdy-chart__tip.is-visible")');
    assert.equal(await p.evalJS('document.querySelector("#tip .fdy-chart__tip").textContent'), 'Jan · 3');
  });
});

/* An infinite value used to spin countAxis forever. The chart is added after load, so a hang shows up in
 * this test's own reads instead of in the page load every other test here waits on. */
test('a count chart with an infinite value still renders and the page still answers', { skip }, async () => {
  await withPage(fixture('vanilla-chart-count.html'), async (p) => {
    await waitDrawn(p, 'c1');
    /* Every read is raced against a timer: a page stuck in a loop never answers, and a rejection here
       is what lets withPage close Chrome. */
    const answers = async (expression) => {
      let timer;
      const hung = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`the page stopped answering: ${expression}`)), 5000); });
      try { return await Promise.race([p.evalJS(expression), hung]); } finally { clearTimeout(timer); }
    };
    assert.equal(await answers(`(() => {
      const box = document.createElement('div');
      box.style.width = '400px';
      box.innerHTML = '<div id="inf" data-fdy-chart="line" data-labels="Jan,Feb" data-fdy-format="count" data-values="0,Infinity" role="img" aria-label="a"></div>';
      document.body.appendChild(box);
      window.FreedayChart.init(document.getElementById('inf'));
      return 'drawn';
    })()`), 'drawn');
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(await answers(`!!document.querySelector('#inf .fdy-chart-xy__plot')`), true, 'the chart renders on the shared axis');
  });
});

const plotOf = (p, id) => p.evalJS(`JSON.stringify((() => {
  const plot = document.querySelector('#${id} .fdy-chart-xy__plot');
  const r = plot.getBoundingClientRect();
  const tick = document.querySelector('#${id} .fdy-chart-xy__tick');
  return { w: r.width, h: r.height, tick: parseFloat(getComputedStyle(tick).fontSize),
           want: parseFloat(getComputedStyle(plot).getPropertyValue('--fdy-chart-tick-size')) || null,
           size: parseFloat(getComputedStyle(plot).fontSize) };
})())`).then((s) => JSON.parse(s));

test('--fdy-chart-plot-max-h on an ancestor caps the height and keeps the width and the tick size (#151)', { skip }, async () => {
  await withPage(fixture('vanilla-chart-count.html'), async (p) => {
    await waitDrawn(p, 'cap'); await waitDrawn(p, 'free');
    const free = await plotOf(p, 'free');
    const cap = await plotOf(p, 'cap');
    assert.ok(Math.abs(free.h - free.w * 9 / 16) <= 1, `uncapped plot is 16:9, got ${free.w} x ${free.h}`);
    assert.ok(Math.abs(cap.h - 320) <= 1, `capped plot is 320px tall, got ${cap.h}`);
    assert.ok(cap.w > 1900, `the capped plot keeps its width, got ${cap.w}`);
    assert.ok(Math.abs(cap.tick - free.tick) < 0.01 && Math.abs(cap.tick - cap.size) < 0.01,
      `tick type keeps the declared size: capped ${cap.tick}px, free ${free.tick}px, declared ${cap.size}px`);
  });
});

test('--fdy-chart-plot-ratio changes the aspect ratio (#151)', { skip }, async () => {
  await withPage(fixture('vanilla-chart-count.html'), async (p) => {
    await waitDrawn(p, 'rat');
    const r = await plotOf(p, 'rat');
    assert.ok(Math.abs(r.h - r.w / 2) <= 1, `a 2 / 1 plot is half as tall as wide, got ${r.w} x ${r.h}`);
  });
});

for (const [stack, file] of [['Vue', 'vue-chart-count.html'], ['React', 'react-chart-count.html']]) {
  test(`${stack}: format="count" reaches data-fdy-format and draws whole ticks (#151)`, { skip }, async () => {
    await withPage(fixture(file), async (p) => {
      await waitDrawn(p, 'cc');
      assert.equal(await p.evalJS(`document.querySelector('#cc [data-fdy-chart]').getAttribute('data-fdy-format')`), 'count');
      assert.deepEqual(await ticksOf(p, 'cc'), ['0', '1']);
    });
  });
}

/* The neutral colour (#154): a category that is neither good nor bad news paints the same grey as a plain
 * .fdy-status dot. The expected colour is read from a probe that uses var(--color-text-subtle) itself, so the
 * assertion follows the token in both themes. */
const probeColor = (p) => p.evalJS(`getComputedStyle(document.getElementById('probe')).color`);
const setTheme = (p, theme) => p.evalJS(`document.documentElement.setAttribute('data-theme', '${theme}')`);

for (const theme of ['light', 'dark']) {
  test(`neutral paints the third donut slice with --color-text-subtle (${theme}, #154)`, { skip }, async () => {
    await withPage(fixture('vanilla-chart-neutral.html'), async (p) => {
      await p.waitFor('!!document.querySelector("#dn .fdy-donut__ring")');
      await setTheme(p, theme);
      const subtle = await probeColor(p);
      const ring = await p.evalJS(`getComputedStyle(document.querySelector('#dn .fdy-donut__ring')).backgroundImage`);
      assert.ok(ring.endsWith(`${subtle} 360deg)`) || ring.includes(`${subtle} 252.0deg`),
        `the last stop of ${ring} should be ${subtle}`);
    });
  });

  test(`data-fdy-color="neutral" fills a bar with --color-text-subtle (${theme}, #154)`, { skip }, async () => {
    await withPage(fixture('vanilla-chart-neutral.html'), async (p) => {
      await p.waitFor('!!document.querySelector("#bn .fdy-bars__bar")');
      await setTheme(p, theme);
      const subtle = await probeColor(p);
      /* A single-series bar chart colours its bars through currentColor, set from --fdy-chart on the root. */
      assert.equal(await p.evalJS(`getComputedStyle(document.getElementById('bn')).color`), subtle);
    });
  });
}
