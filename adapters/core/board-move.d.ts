// Types for the kanban move helper (adapters/core/board-move.js).
import type { FdyBoardMoveDetail } from '../vue/index';

/** The cards after a `move`: a new array, the input untouched. Throws TypeError for an unknown key. */
export declare function applyBoardMove<T>(
  cards: readonly T[],
  move: FdyBoardMoveDetail,
  opts: { cardKey: (card: T) => string; columnOf: (card: T) => string; withColumn: (card: T, column: string) => T },
): T[];
