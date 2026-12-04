// Freeday, kanban move as data (pure, zero dependencies).
//
// FdyKanban emits `move` and never changes the cards itself: the app's array is the only truth.
// Turning the event into the next array is easy to get wrong (an index is relative to the
// destination column, not the array), so it is written once, here, and Blazor's
// FdyBoard.ApplyMove mirrors it case for case.

/**
 * The cards after `move`: a new array, the input untouched.
 *
 * With `laneOf`, `to.index` is relative to the destination cell (column and lane) and the card's own lane decides
 * whether the lane changes. Without it the board must have no lanes: a move whose `from.lane` or `to.lane` is not
 * null throws, because the index could not be placed. `withColumn` runs only on a column change and `withLane` only
 * on a lane change (after `withColumn`). The unassigned lane is `null`. Pass `laneOf` and `withLane` only while the
 * board renders lanes.
 *
 * @template T
 * @param {readonly T[]} cards the app's cards, in display order
 * @param {{ key: string, from?: { lane?: string | null }, to: { column: string, index: number, lane?: string | null } }} move the `move` event's detail
 * @param {{ cardKey: (c: T) => string, columnOf: (c: T) => string, withColumn: (c: T, column: string) => T,
 *           laneOf?: (c: T) => string | null, withLane?: (c: T, lane: string | null) => T }} opts
 * @returns {T[]}
 * @throws {TypeError} when no card has the moved key, when `withLane` is given without `laneOf`, when the move
 *   has a lane and `laneOf` is missing, or when the lane changes and `withLane` is missing
 */
export function applyBoardMove(cards, move, opts) {
  if (opts.withLane && !opts.laneOf) throw new TypeError('applyBoardMove: withLane needs laneOf.');
  const at = cards.findIndex((c) => opts.cardKey(c) === move.key);
  if (at === -1) throw new TypeError(`applyBoardMove: no card has the key "${move.key}".`);
  const card = cards[at];
  const toLane = move.to.lane ?? null;
  if (!opts.laneOf && ((move.from?.lane ?? null) !== null || toLane !== null)) {
    throw new TypeError(`applyBoardMove: card "${move.key}" moves on a board with lanes; laneOf is required when the move has lanes.`);
  }
  const fromLane = opts.laneOf ? (opts.laneOf(card) ?? null) : null;
  const laneChanges = fromLane !== toLane;
  if (laneChanges && !opts.withLane) {
    throw new TypeError(`applyBoardMove: card "${move.key}" moves from lane ${JSON.stringify(fromLane)} to ${JSON.stringify(toLane)}; pass withLane.`);
  }
  const columned = opts.columnOf(card) === move.to.column ? card : opts.withColumn(card, move.to.column);
  const moved = laneChanges ? opts.withLane(columned, toLane) : columned;
  const rest = cards.filter((_, i) => i !== at);
  const inCell = rest.filter((c) => opts.columnOf(c) === move.to.column && (!opts.laneOf || (opts.laneOf(c) ?? null) === toLane));
  // An index past the cell's end (or negative) finds no card, so the card is appended at the end.
  const before = inCell[move.to.index];
  const insertAt = before === undefined ? rest.length : rest.indexOf(before);
  return [...rest.slice(0, insertAt), moved, ...rest.slice(insertAt)];
}
