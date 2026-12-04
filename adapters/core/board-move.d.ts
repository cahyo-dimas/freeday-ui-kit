// Types for the kanban move helper (adapters/core/board-move.js).

/**
 * The cards after a `move`: a new array, the input untouched. With `laneOf`, `to.index` is relative to the
 * destination cell (column and lane). Throws TypeError for an unknown key, for `withLane` without `laneOf`,
 * for a move that has a lane when `laneOf` is missing, and for a lane change without `withLane`.
 */
export declare function applyBoardMove<T>(
  cards: readonly T[],
  // Structural on purpose, so no framework typings load: any FdyBoardMoveDetail satisfies it.
  move: { key: string; from?: { lane?: string | null }; to: { column: string; index: number; lane?: string | null } },
  opts: {
    cardKey: (card: T) => string;
    columnOf: (card: T) => string;
    withColumn: (card: T, column: string) => T;
    laneOf?: (card: T) => string | null;
    withLane?: (card: T, lane: string | null) => T;
  },
): T[];
