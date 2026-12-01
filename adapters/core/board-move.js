// Freeday, kanban move as data (pure, zero dependencies).
//
// FdyKanban emits `move` and never changes the cards itself: the app's array is the only truth.
// Turning the event into the next array is easy to get wrong (an index is relative to the
// destination column, not the array), so it is written once, here, and Blazor's
// FdyBoard.ApplyMove mirrors it case for case.

/**
 * The cards after `move`: a new array, the input untouched.
 *
 * @template T
 * @param {readonly T[]} cards the app's cards, in display order
 * @param {{ key: string, to: { column: string, index: number } }} move the `move` event's detail
 * @param {{ cardKey: (c: T) => string, columnOf: (c: T) => string, withColumn: (c: T, column: string) => T }} opts
 * @returns {T[]}
 * @throws {TypeError} when no card has the moved key
 */
export function applyBoardMove(cards, move, opts) {
  const at = cards.findIndex((c) => opts.cardKey(c) === move.key);
  if (at === -1) throw new TypeError(`applyBoardMove: no card has the key "${move.key}".`);
  const card = cards[at];
  const moved = opts.columnOf(card) === move.to.column ? card : opts.withColumn(card, move.to.column);
  const rest = cards.filter((_, i) => i !== at);
  const inColumn = rest.filter((c) => opts.columnOf(c) === move.to.column);
  // An index past the column's end (or negative) finds no card, so the card is appended at the end.
  const before = inColumn[move.to.index];
  const insertAt = before === undefined ? rest.length : rest.indexOf(before);
  return [...rest.slice(0, insertAt), moved, ...rest.slice(insertAt)];
}
