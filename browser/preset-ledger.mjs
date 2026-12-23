/* Browser scenario: the ledger identity preset (spec §10.2) on every target. Run via `npm run test:browser`.
 * Real CDP mouse and keyboard only. The smoke tests run on every stack from the start; the full scenario runs
 * on the stacks in FULL, and each stack joins FULL once its screen passes (plan Tasks 8 to 10). Every stack
 * renders the same DOM contract (spec §9.3), so every assertion is written once. */
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { withPage } from './harness.mjs';
import { STACKS, presetTargets, skipFor } from './preset-targets.mjs';

const FULL = ['vanilla', 'vanilla-file'];
const live = STACKS.filter((s) => skipFor(s) === false);
let targets = null;
before(async () => { if (live.length > 0) targets = await presetTargets('ledger', live); });
after(async () => { if (targets !== null) await targets.close(); });

const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));
const TITLE = `document.querySelector('.fdy-app__title')?.textContent.trim() === 'Buku besar'`;

/** Load `query` on `stack` at a viewport, reloaded at that size so the page starts there. */
async function at(p, w, h, ready) {
  await p.setViewport(w, h);
  await p.evalJS('window.__sized = true');
  await p.cmd('Page.reload', {});
  await p.waitFor(`window.__sized === undefined && document.readyState === 'complete'`, { timeout: 30000 });
  await p.waitFor(ready, { timeout: 30000 });
}

for (const stack of STACKS) {
  test(`${stack}: loads clean at 1280px and 390px with the ledger identity applied`, { skip: skipFor(stack) }, async () => {
    await withPage(targets.url(stack, ''), async (p) => {
      for (const [w, h, density, control] of [[1280, 900, 'compact', '#new-journal'], [390, 844, 'touch', '#new-journal-mobile']]) {
        await at(p, w, h, TITLE);
        await p.waitFor(`!!document.querySelector(${JSON.stringify(control)})`, { timeout: 10000 });
        const look = await json(p, `(() => { const s = getComputedStyle(document.documentElement); const d = document.documentElement.dataset;
          return { primary: d.primary, neutral: d.neutral, density: d.density, radius: s.getPropertyValue('--radius-md').trim(),
            shadow: s.getPropertyValue('--shadow-1').trim(), control: document.querySelector(${JSON.stringify(control)}).getBoundingClientRect().height }; })()`);
        assert.deepEqual(look, { primary: 'indigo', neutral: 'grey', density, radius: '3px', shadow: '0 1px 0 rgba(16,14,30,.06)', control: density === 'compact' ? 32 : 44 }, `at ${w}px`);
        assert.deepEqual(p.errors, [], `errors at ${w}px`);
      }
    });
  });
}
