// Types for the kanban move helper (adapters/core/board-move.js).

/** The cards after a `move`: a new array, the input untouched. Throws TypeError for an unknown key. */
export declare function applyBoardMove<T>(
  cards: readonly T[],
  // Structural on purpose, so no framework typings load: any FdyBoardMoveDetail satisfies it.
  move: { key: string; to: { column: string; index: number } },
  opts: { cardKey: (card: T) => string; columnOf: (card: T) => string; withColumn: (card: T, column: string) => T },
): T[];
