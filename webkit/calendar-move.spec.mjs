/* Freeday. Rescheduling in the event calendar on WebKit: a mouse drag of an event to another day, and of a bar held
 * by its middle date, under WebKit's pointer capture and elementsFromPoint; a tap on an event that opens it and
 * lifts nothing; and a click on another event during a lift, which WebKit does not focus, that ends the lift and opens
 * it. Press-and-hold on touch is not testable here: Playwright's WebKit has no real touch-drag input, and
 * its synthetic TouchEvents produce neither pointer events nor scrolling (see webkit/board.spec.mjs). The hold is
 * covered by CDP touch in browser/calendar-move.mjs. The viewport is widened to 1024px, since below 600px the grid
 * shows dots and a drag never starts. Runs only in CI's WebKit job (see webkit/engine.spec.mjs for why not on a
 * mac14-arm64 laptop). */
import { test, expect } from '@playwright/test';

const PAGE = '/browser/fixtures/vanilla-calendar-move.html';
const RAPAT = '#cal .fdy-calendar__day[data-date="2026-12-03"] .fdy-calendar__rows [data-key="rapat"] .fdy-calendar__open';

async function ready(page) {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(PAGE);
  await page.waitForFunction(() => window.ready === true && document.querySelector('#cal[data-fdy-calendar-ready]'));
}
async function center(page, selector) {
  const box = await page.locator(selector).boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
const logOf = (page, type) => page.evaluate((t) => window.log.filter((e) => e.type === t).map((e) => e.detail), type);

test('a mouse drag moves an event by whole days', async ({ page }) => {
  await ready(page);
  const from = await center(page, RAPAT);
  const to = await center(page, '#cal .fdy-calendar__day[data-date="2026-12-10"]');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  expect(await logOf(page, 'fdy-calendar-move')).toEqual([
    { key: 'rapat', days: 7, from: { start: '2026-12-03T09:00', end: '2026-12-03T10:00' }, to: { start: '2026-12-10T09:00', end: '2026-12-10T10:00' } },
  ]);
  expect(await logOf(page, 'fdy-calendar-open')).toEqual([]);
});

test('a bar is held by the date under the pointer', async ({ page }) => {
  await ready(page);
  const bar = await page.locator('#cal .fdy-calendar__day[data-date="2026-12-03"] .fdy-calendar__rows [data-key="cuti"] .fdy-calendar__open').boundingBox();
  const fourth = await page.locator('#cal .fdy-calendar__day[data-date="2026-12-04"]').boundingBox();
  const to = await center(page, '#cal .fdy-calendar__day[data-date="2026-12-10"]');
  await page.mouse.move(fourth.x + fourth.width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  expect(await logOf(page, 'fdy-calendar-move')).toEqual([
    { key: 'cuti', days: 6, from: { start: '2026-12-03', end: '2026-12-05' }, to: { start: '2026-12-09', end: '2026-12-11' } },
  ]);
});

test('a tap on an event opens it and lifts nothing', async ({ page }) => {
  await ready(page);
  await page.locator(RAPAT).tap();
  await expect.poll(() => logOf(page, 'fdy-calendar-open')).toEqual([{ key: 'rapat' }]);
  expect(await logOf(page, 'fdy-calendar-lift')).toEqual([]);
});

test('a click on another event during a lift ends the lift and opens that event', async ({ page }) => {
  await ready(page);
  const day = (iso) => `#cal .fdy-calendar__day[data-date="${iso}"]`;
  await page.locator(`${day('2026-12-03')} .fdy-calendar__date`).click();
  await page.locator(`${day('2026-12-03')} .fdy-calendar__panel [data-key="rapat"] .fdy-calendar__move`).click();
  await page.waitForFunction(() => document.getElementById('cal').hasAttribute('data-lifted'));
  await page.locator(`${day('2026-12-07')} .fdy-calendar__date`).click();
  /* Warehouse move's bar over the 8th, on the segment that starts in the 7th's cell, which is the target: picking
     that cell would drop the lifted event there. Safari focuses no button on a click; this WebKit build may, and the
     outcome must be the same either way (browser/calendar-move.mjs imitates Safari's focus in Chrome). */
  const bar = await page.locator(`${day('2026-12-07')} .fdy-calendar__rows [data-key="proyek"] .fdy-calendar__open`).boundingBox();
  const eighth = await page.locator(day('2026-12-08')).boundingBox();
  await page.mouse.click(eighth.x + eighth.width / 2, bar.y + bar.height / 2);
  await expect.poll(() => logOf(page, 'fdy-calendar-open')).toEqual([{ key: 'proyek' }]);
  expect(await logOf(page, 'fdy-calendar-move')).toEqual([]);
  expect(await page.evaluate(() => document.getElementById('cal').hasAttribute('data-lifted'))).toBe(false);
  expect(await page.evaluate(() => document.querySelector('body > [data-fdy-live="calendar"]').textContent.replace(/ /g, ''))).toBe('Move cancelled');
});
