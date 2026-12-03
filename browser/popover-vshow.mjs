/* Browser regression spec, Vue usePopover on a panel hidden with v-show (#124). Run via `npm run test:browser`.
 * usePopover places the panel from a `flush: 'post'` watcher; v-show removes `display:none` in its own hook,
 * later in the same flush, so the panel was measured at width 0 and an end-aligned one opened with its left
 * edge on the trigger's right edge (127px off a 1440px screen). `hidden` is patched during render and always
 * worked: it is the positive pair. Measured edges, since the fault is a coordinate. */
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEntries, findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
before(async () => {
  if (skip === false) await buildEntries();
});

for (const id of ['vshow', 'hidden']) {
  test(`usePopover, panel hidden with ${id === 'vshow' ? 'v-show' : 'hidden'}: an end-aligned panel opens under its trigger, right edges flush, on screen`, { skip }, async () => {
    await withPage(fixture('vue-popover-vshow.html'), async (p) => {
      await p.setViewport(1440, 800);
      await p.waitFor(`document.getElementById(${JSON.stringify(id)})`);
      await p.clickCenter('#' + id);
      await p.waitFor(`document.getElementById(${JSON.stringify(id + 'Panel')}).matches(':popover-open')`);
      /* Read on the next frame: the first paint is what the user sees, and a fix that places late would show the wrong spot first. */
      const m = JSON.parse(await p.evalJS(`new Promise((done) => requestAnimationFrame(() => {
        const t = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();
        const pn = document.getElementById(${JSON.stringify(id + 'Panel')}).getBoundingClientRect();
        done(JSON.stringify({ tRight: t.right, tBottom: t.bottom, pRight: pn.right, pTop: pn.top, pWidth: pn.width, vw: document.documentElement.clientWidth }));
      }))`));
      assert.ok(m.pWidth > 100, `premise: the panel is wider than its trigger (${m.pWidth})`);
      assert.ok(Math.abs(m.pRight - m.tRight) <= 1, `right edges: panel ${m.pRight}, trigger ${m.tRight}`);
      assert.ok(m.pRight <= m.vw, `on screen: panel right ${m.pRight}, viewport ${m.vw}`);
      assert.ok(m.pTop >= m.tBottom, 'below the trigger');
    });
  });
}
