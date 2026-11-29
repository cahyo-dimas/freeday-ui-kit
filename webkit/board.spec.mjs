/* Freeday. The kanban board on WebKit (iPhone 7 descriptor): a mouse whole-card drag, and a tap on a
 * card's title that opens it without moving it. Press-and-hold on touch is not testable here:
 * Playwright's WebKit has no real touch-drag input, and its synthetic TouchEvents produce neither
 * pointer events nor scrolling. That path (and the touch busy-thread guard, which falls back to the
 * dispatched event where WebKit has no reliable getCoalescedEvents) is covered by CDP touch in
 * browser/board.mjs and by the manual iPhone check in the release checklist. Runs only in CI's
 * WebKit job (see webkit/engine.spec.mjs for why not on a mac14-arm64 laptop). */
import { test, expect } from '@playwright/test';

const BOARD = '/browser/fixtures/vanilla-board.html';

async function ready(page) {
  await page.goto(BOARD);
  await page.waitForFunction(() => document.readyState === 'complete' && document.querySelector('#board[data-fdy-board-ready]'));
}

test('a mouse drag from a card body moves it to another column', async ({ page }) => {
  await ready(page);
  const from = await page.locator('#mA').boundingBox();
  const board = await page.locator('#board').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  /* At 375px Dikerjakan starts beyond the board's clipped right edge (body padding plus the
   * 18rem column), so no part of it can be pointed at. Hold inside the board's right auto-scroll
   * band instead and let sortable carry the board (it suspends scroll-snap for the drag). */
  await page.mouse.move(board.x + board.width - 4, from.y + from.height / 2, { steps: 10 });
  await expect.poll(async () => {
    const cell = await page.locator('#dikerjakan').boundingBox();
    return cell.x + cell.width / 2 < board.x + board.width - 60;
  }, { timeout: 5000 }).toBe(true);
  /* The column is now on screen: drop near the bottom of its cell, below Delta, so the card lands after it. */
  const to = await page.locator('#dikerjakan').boundingBox();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height - 4, { steps: 6 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.lanes())).toBe('antre:bc dikerjakan:da qc:q selesai:');
});

test('a tap on a title opens the card and moves nothing', async ({ page }) => {
  await ready(page);
  await page.locator('#oB').tap();
  await expect.poll(() => page.evaluate(() => window.events.filter((e) => e.type === 'fdy-board-open').map((e) => e.detail.key))).toEqual(['b']);
  expect(await page.evaluate(() => window.lanes())).toBe('antre:abc dikerjakan:d qc:q selesai:');
});
