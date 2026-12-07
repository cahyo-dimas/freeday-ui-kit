// Types for the event calendar layout core (adapters/core/calendar-layout.js).

/** One event as the layout reads it. All-day: YYYY-MM-DD, end inclusive. Timed: YYYY-MM-DDTHH:mm, optional
 *  :ss and .fraction, end exclusive. No zone: Z or an offset throws. A null end is one day, or a point in time. */
export interface FdyCalendarEntry {
  key: string;
  start: string;
  end: string | null;
  allDay: boolean;
}

export type FdyCalendarWeekStart = 'monday' | 'sunday';

/** An event's level: the badge vocabulary (`fdy-calendar__event--success` and the rest). null is neutral. */
export type FdyCalendarLevel = 'success' | 'warning' | 'danger' | 'info';

export interface FdyCalendarMonthOptions {
  /** YYYY-MM */
  month: string;
  weekStart: FdyCalendarWeekStart;
  /** Visible rows per day, at least 2; a crowded day shows maxPerDay - 1 rows and "+N more". */
  maxPerDay: number;
  /** YYYY-MM-DD, or null for no highlight. Never read from the clock here. */
  today: string | null;
}

/** A row that starts a run of `span` days here, or a spacer that keeps rows aligned. */
export type FdyCalendarRow =
  | { kind: 'event'; key: string; span: number; continuesBefore: boolean; continuesAfter: boolean }
  | { kind: 'spacer' };

export interface FdyCalendarDay {
  /** YYYY-MM-DD */
  date: string;
  inMonth: boolean;
  today: boolean;
  /** Visible rows, top to bottom. */
  rows: FdyCalendarRow[];
  /** Keys covering this date that no visible row shows; "+N more" shows hidden.length. */
  hidden: string[];
  /** Every key covering this date, in the Agenda's order: the day panel's list. */
  all: string[];
}

export interface FdyCalendarWeek {
  days: FdyCalendarDay[];
}

export interface FdyCalendarMonth {
  weeks: FdyCalendarWeek[];
}

export interface FdyAgendaDay {
  date: string;
  items: { key: string; part: number; parts: number }[];
}

/** One day in milliseconds. */
export declare const DAY_MS: number;

/** A day number (days since 1970-01-01) as YYYY-MM-DD. */
export declare function isoOf(day: number): string;

/** YYYY-MM-DD as a day number, or null when it is not a valid date. */
export declare function dayNumber(iso: string): number | null;

export declare function layoutMonth(entries: readonly FdyCalendarEntry[], opts: FdyCalendarMonthOptions): FdyCalendarMonth;

export declare function agendaDays(entries: readonly FdyCalendarEntry[], opts: { from: string; to: string }): FdyAgendaDay[];

/** An event's dates as the move layer reports them, in the input's own string forms (spec §8). */
export interface FdyCalendarDates {
  start: string;
  end: string | null;
}

/** `fdy-calendar-move`'s detail: `to` is `from` moved by `days` whole days. */
export interface FdyCalendarMove {
  key: string;
  days: number;
  from: FdyCalendarDates;
  to: FdyCalendarDates;
}

/** The dates moved by `days` whole days, times and a null end kept as written. Throws TypeError for dates that do
 *  not parse (naming the value) and RangeError for a non-integer `days` or a result outside the years 1000 to 9999. */
export declare function shiftCalendarDates(dates: FdyCalendarDates, days: number): FdyCalendarDates;

/** A new array with the moved event replaced in place by `withDates(event, to.start, to.end)`, the input untouched.
 *  Throws TypeError for a key no event has, or a `to` that is not `from` moved by `days`. */
export declare function applyCalendarMove<T>(events: readonly T[], move: FdyCalendarMove, opts: {
  eventKey: (event: T) => string;
  withDates: (event: T, start: string, end: string | null) => T;
}): T[];
