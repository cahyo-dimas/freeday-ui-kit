import type { RefObject } from 'react';

export { useFreeday, type UseFreedayReturn } from './useFreeday';

/** A theme preference. `'system'` removes `data-theme`, so the tokens follow the OS, live. */
export type FdyTheme = 'light' | 'dark' | 'system';
/** What is actually on screen once `'system'` is resolved against the OS. */
export type FdyResolvedTheme = 'light' | 'dark';
/** `event.detail` of `fdy-theme-change`, fired on `document`. */
export interface FdyThemeChangeDetail { theme: FdyTheme; resolved: FdyResolvedTheme }

export interface UseThemeReturn {
  /** The stored preference, per device; `'system'` until one is chosen. */
  theme: FdyTheme;
  /** The theme on screen. Use it for the toggle's icon and label, not `theme`. */
  resolved: FdyResolvedTheme;
  /** Store and apply a preference. Throws a TypeError for any other value. */
  setTheme: (theme: FdyTheme) => void;
  /** Switch to the opposite of what is on screen, so the first press always changes it. */
  toggleTheme: () => void;
}

/**
 * The device's light/dark preference, applied to `<html>`, kept in `localStorage` and shared by
 * every caller on the page. Pass a ref to also apply it to that element, for a region whose markup
 * fixes its own `data-theme`. Loads the theme core itself: no `import '@cahyo-dimas/freeday'`
 * needed. Apply the stored value before first paint with the `<head>` snippet in COMPONENTS.md.
 */
export declare function useTheme(rootRef?: RefObject<HTMLElement | null>): UseThemeReturn;

export type { LoadState } from '../core/load-state';

export interface UseLoadReturn<T> {
  /** The load, as one value: 'idle', 'loading' (with `previous`), 'ready' (with `data`) or 'error'
   *  (with `error` and `previous`). Narrow on `status` before reading the rest. */
  state: import('../core/load-state').LoadState<T>;
  /** Starts a load, aborting the one before it. Settles when this load does; never rejects. */
  load: () => Promise<void>;
}

/**
 * One data load as one state. The fetcher receives an AbortSignal; a newer `load()` aborts the older
 * request and discards its answer, so a quick change of filter can never leave the older result on
 * screen. Unmounting aborts what is in flight. The states are those docs/screen-states.md lists for a
 * data area: render loading, error and ready from `state.status`, and an error never as empty.
 */
export declare function useLoad<T>(fetcher: (signal: AbortSignal) => Promise<T>): UseLoadReturn<T>;

/** `event.detail` shapes for the bubbling `fdy-*` CustomEvents. */
export interface FdyChangeDetail { value: string }
export interface FdyAutocompleteSelectDetail { value: string }
export interface FdyCascadeChangeDetail { value: string; path: string; labels: string[] }
export interface FdyDatepickerChangeDetail { value: string; date: Date | null }
export interface FdyTimeSelectDetail { value: string }
export interface FdyDatetimeChangeDetail { date: string; time: string; value: string }
export interface FdyMaskDetail { value: string; raw: string }
export interface FdyFormInvalidDetail { invalid: HTMLElement[] }
export interface FdyChipChangeDetail { value: string; pressed: boolean; selected: string[] }
export interface FdyChipRemoveDetail { value: string }
/** `fdy-sort-change`, cancelable, dispatched on the destination list. `order` is the destination's
 *  keys after the move; `fromOrder` the source's (the same array within one list). `fromList` /
 *  `toList` are the lists' `data-key`, null on a list without one. */
export interface FdySortChangeDetail {
  key: string;
  from: number;
  to: number;
  order: string[];
  fromList: string | null;
  toList: string | null;
  fromOrder: string[];
}
/** `fdy-sort-check`, dispatched on a list of the same group the first time a gesture reaches it.
 *  Call `refuse(reason)` to keep the item out; the reason is shown and announced. */
export interface FdySortCheckDetail {
  key: string;
  fromList: string;
  toList: string;
  /** True once a rule has refused; the first refusal stands. */
  readonly refused: boolean;
  refuse(reason: string): void;
}
/** A card's place on a board: `lane` is null on a board without swimlanes. */
export interface FdyBoardPlace { column: string; lane: string | null; index: number }
/** `fdy-board-move`, cancelable, on the destination cell. Cancel it and move the card in your state. */
export interface FdyBoardMoveDetail { key: string; from: FdyBoardPlace; to: FdyBoardPlace; order: string[]; fromOrder: string[] }
/** `fdy-board-open`: the card's title was activated (never after a drag). */
export interface FdyBoardOpenDetail { key: string; column: string; lane: string | null }
/** `fdy-board-add`: `title` is the quick-add text, or null for "More…" (open your form). */
export interface FdyBoardAddDetail { column: string; lane: string | null; title: string | null }
/** `fdy-board-collapse`, cancelable: `collapsed` is the state asked for. The wrappers cancel it and report the new list. */
export interface FdyBoardCollapseDetail { column: string; collapsed: boolean }
export interface FdyCflSelectDetail { row?: unknown; rows?: unknown[] }
export interface FdyTableChangeDetail { page: number; sort: string | null; query: string }

// Re-exports of React components and hooks
export { usePopover, type FdyPopoverAlign } from './usePopover';
export { FdyCombo, type FdyComboProps, type FdyComboOption } from './components/FdyCombo';
export { FdyDatepicker, type FdyDatepickerProps } from './components/FdyDatepicker';
/** A picker that answers with a whole month, `YYYY-MM`. `FdyDatepicker` answers with a day. */
export { FdyMonthpicker, type FdyMonthpickerProps } from './components/FdyMonthpicker';
export type { FdyMonth } from '../core/month-grid';
export { FdyDateRange, type FdyDateRangeProps, type DateRangeValue, type FdyDateRangeLayout } from './components/FdyDateRange';
export { FdyTimepicker, type FdyTimepickerProps } from './components/FdyTimepicker';
export { FdyAutocomplete, type FdyAutocompleteProps } from './components/FdyAutocomplete';
export { FdyCascade, type FdyCascadeProps, type CascadeNode } from './components/FdyCascade';
export { FdyCfl, type FdyCflProps, type FdyCflHandle, type CflColumn, type CflPage } from './components/FdyCfl';
/** Narrow `FdyCfl`'s `Row | Row[] | null` to the `Row | null` a single-select can produce; throws
 *  on the array only a `multiple` field emits. */
export { singleRow } from '../core/cfl-value';
/** The cards after a kanban `move` event: a new array, the input untouched. */
export { applyBoardMove } from '../core/board-move';
export { layoutMonth, agendaDays, shiftCalendarDates, applyCalendarMove } from '../core/calendar-layout';
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarLevel, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay, FdyCalendarDates, FdyCalendarMove } from '../core/calendar-layout';
export { FdyKanban, type FdyKanbanProps, type FdyKanbanColumn, type FdyKanbanLane } from './components/FdyKanban';
export { FdyCalendar, type FdyCalendarProps, type FdyCalendarView, type FdyCalendarDayRequest } from './components/FdyCalendar';
export { groupByDay } from '../core/timeline-layout';
export type { FdyTimelineEvent, FdyTimelineLevel, FdyTimelineDay } from '../core/timeline-layout';
export { FdyTimeline, type FdyTimelineProps, type FdyTimelineType, type FdyTimelineFilterMode } from './components/FdyTimeline';
export { FdyChart, type FdyChartProps, type FdyChartSeries } from './components/FdyChart';
export { FdyTable, type FdyTableProps, type FdyTableEmptyContext } from './components/FdyTable';
/** The table's own footer, standalone, for a responsive list whose table is hidden at some
 *  breakpoints and so cannot host it. */
export { FdyTableFooter, type FdyTableFooterProps } from './components/FdyTableFooter';
export { FdyModal, type FdyModalProps } from './components/FdyModal';
export { FdyDrawer, type FdyDrawerProps } from './components/FdyDrawer';
export { FdyPopover, type FdyPopoverProps } from './components/FdyPopover';
export { FdyMenu, type FdyMenuProps, type FdyMenuEntry, type FdyMenuGroup, type FdyMenuItem, type FdyMenuRow } from './components/FdyMenu';
export { FdyAppShell, type FdyAppShellProps } from './components/FdyAppShell';
export { FdyResizer, type FdyResizerProps } from './components/FdyResizer';
export type { FdyResizerEdge } from '../core/resizer.js';

/** Controlled data-table types (shared, framework-agnostic core). */
export type {
  FdyTableColumn,
  FdySortState,
  FdySortDir,
  FdyColumnType,
  FdyColumnAlign,
  FdyColumnFilterType,
  FdyColumnFilter,
  FdyFilterMap,
  FdyPageState,
} from '../core/table-model';
