/* Browser regression spec, icon boxes centre what they hold (#126). Run via `npm run test:browser`.
 * The kit ships no icons, only boxes for them, and every box assumed the svg fills it (`svg{width:100%}`).
 * An app icon component that sizes its own svg with a more specific rule then sat in the box's top-left
 * corner: 16px in an 18.4px nav box, 1.2px above its label. A box that centres its content costs nothing
 * for an svg that does fill it. Measured, not read from the stylesheet: the fault is a coordinate. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, withPage } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => 'file://' + join(HERE, 'fixtures', name);
const skip = findChrome() === null ? 'no Chrome binary (set CHROME_BIN to run browser tests)' : false;
const json = async (p, expr) => JSON.parse(await p.evalJS(`JSON.stringify(${expr})`));

/* Centre of the box and of the svg inside it, in px. */
const centres = (p, id) => json(p, `(() => {
  const box = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();
  const svg = document.querySelector('#' + ${JSON.stringify(id)} + ' svg').getBoundingClientRect();
  return { box: [box.x + box.width / 2, box.y + box.height / 2], svg: [svg.x + svg.width / 2, svg.y + svg.height / 2],
           boxW: box.width, svgW: svg.width };
})()`);

for (const [id, viewport] of [['nav', 1280], ['bottom', 390], ['icon', 1280], ['alert', 1280], ['state', 1280]]) {
  test(`icon box #${id}: an icon smaller than its box sits in the middle of it`, { skip }, async () => {
    await withPage(fixture('icon-box.html'), async (p) => {
      await p.setViewport(viewport, 800);
      await p.waitFor('document.readyState === "complete"');
      const c = await centres(p, id);
      assert.ok(c.boxW > c.svgW, `premise: the svg (${c.svgW}px) is smaller than its box (${c.boxW}px)`);
      assert.ok(Math.abs(c.box[0] - c.svg[0]) < 0.5, `horizontal centre: box ${c.box[0]}, svg ${c.svg[0]}`);
      assert.ok(Math.abs(c.box[1] - c.svg[1]) < 0.5, `vertical centre: box ${c.box[1]}, svg ${c.svg[1]}`);
    });
  });
}

test('.fdy-icon on the svg itself still renders a 1em square (centring the wrapper did not change the bare form)', { skip }, async () => {
  await withPage(fixture('icon-box.html'), async (p) => {
    await p.setViewport(1280, 800);
    await p.waitFor('document.readyState === "complete"');
    const r = await json(p, `(() => { const s = document.getElementById('bare').getBoundingClientRect(); return [s.width, s.height]; })()`);
    assert.deepEqual(r, [24, 24], 'font-size 24px → a 24px square');
  });
});
