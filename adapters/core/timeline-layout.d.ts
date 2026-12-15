// Types for the activity timeline layout core (adapters/core/timeline-layout.js).

/** An event's status: the item modifier (`fdy-timeline__item--success` and the rest). null is neutral. */
export type FdyTimelineLevel = 'success' | 'warning' | 'danger' | 'muted';

/** One event. `at` is wall-clock YYYY-MM-DDTHH:mm, optional :ss and .fraction, with no zone: Z or an offset throws.
 *  `title` and `text` are written as text, never as HTML. */
export interface FdyTimelineEvent {
  key: string;
  at: string;
  /** The event type a filter chip shows. */
  type: string;
  title: string;
  text?: string | null;
  level?: FdyTimelineLevel | null;
}

/** One day of the feed. */
export interface FdyTimelineDay<T extends FdyTimelineEvent> {
  /** YYYY-MM-DD */
  date: string;
  /** Newest first; the caller's own objects. */
  events: T[];
}

/** Days newest first, events newest first inside a day, equal times in input order. Throws TypeError or RangeError. */
export function groupByDay<T extends FdyTimelineEvent>(events: readonly T[]): FdyTimelineDay<T>[];
