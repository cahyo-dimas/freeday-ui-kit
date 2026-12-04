/* Freeday. The kanban board on WebKit (iPhone 7 descriptor): a mouse whole-card drag under WebKit's
 * pointer capture, and a tap on a card's title that opens it without moving it. Cross-column drag
 * and auto-scroll are covered by the CDP suite (browser/board.mjs), not here. Press-and-hold on touch is not testable here:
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

test('a mouse drag from a card body reorders it', async ({ page }) => {
  await ready(page);
  /* Everything stays inside Antre, which is fully on screen at 375px: no auto-scroll is involved. */
  const from = await page.locator('#mA').boundingBox();
  const c = await page.locator('#antre > li[data-key="c"]').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height * 0.8, { steps: 10 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.lanes())).toBe('antre:bca dikerjakan:d qc:q selesai:');
  const moves = await page.evaluate(() => window.events.filter((e) => e.type === 'fdy-board-move').map((e) => e.detail.to.column));
  expect(moves).toEqual(['antre']);
});

test('a tap on a title opens the card and moves nothing', async ({ page }) => {
  await ready(page);
  await page.locator('#oB').tap();
  await expect.poll(() => page.evaluate(() => window.events.filter((e) => e.type === 'fdy-board-open').map((e) => e.detail.key))).toEqual(['b']);
  expect(await page.evaluate(() => window.lanes())).toBe('antre:abc dikerjakan:d qc:q selesai:');
});

const LANES = '/browser/fixtures/vanilla-board-lanes.html';

test('a tap on the collapse button collapses a column and a second tap expands it', async ({ page }) => {
  await page.goto(LANES);
  await page.waitForFunction(() => document.readyState === 'complete' && document.querySelector('#board[data-fdy-board-ready]'));
  const head = page.locator('#board .fdy-board__head[data-column="kerja"]');
  const button = head.locator('.fdy-board__collapse-btn');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await button.tap();
  await expect(head).toHaveAttribute('data-collapsed', '');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#bKerja')).toHaveAttribute('data-collapsed', '');
  await button.tap();
  await expect(head).not.toHaveAttribute('data-collapsed', '');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#bKerja')).not.toHaveAttribute('data-collapsed', '');
  const asked = await page.evaluate(() => window.events.filter((e) => e.type === 'fdy-board-collapse').map((e) => e.detail));
  expect(asked).toEqual([{ column: 'kerja', collapsed: true }, { column: 'kerja', collapsed: false }]);
});
