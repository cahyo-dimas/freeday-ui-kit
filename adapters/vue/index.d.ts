import type { Ref } from 'vue';

export { useFreeday, type UseFreedayReturn } from './useFreeday';

/** A theme preference. `'system'` removes `data-theme`, so the tokens follow the OS, live. */
export type FdyTheme = 'light' | 'dark' | 'system';
/** What is actually on screen once `'system'` is resolved against the OS. */
export type FdyResolvedTheme = 'light' | 'dark';
/** `event.detail` of `fdy-theme-change`, fired on `document`. */
export interface FdyThemeChangeDetail { theme: FdyTheme; resolved: FdyResolvedTheme }

export interface UseThemeReturn {
  /** The stored preference, per device; `'system'` until one is chosen. */
  theme: Readonly<Ref<FdyTheme>>;
  /** The theme on screen. Use it for the toggle's icon and label, not `theme`. */
  resolved: Readonly<Ref<FdyResolvedTheme>>;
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
export declare function useTheme(rootRef?: Ref<HTMLElement | null>): UseThemeReturn;

export type { LoadState } from '../core/load-state';

export interface UseLoadReturn<T> {
  /** The load, as one value: 'idle', 'loading' (with `previous`), 'ready' (with `data`) or 'error'
   *  (with `error` and `previous`). Narrow on `status` before reading the rest. */
  state: Readonly<Ref<import('../core/load-state').LoadState<T>>>;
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

/**
 * Which of the panel's edges lines up with the trigger's. `'start'` (the default) puts the panel's
 * LEFT edge on the trigger's left edge, right for an input-shaped dropdown; `'end'` puts its RIGHT
 * edge on the trigger's right edge, which is what a panel much wider than its trigger needs when
 * the trigger sits in a right-hand gutter or a table header. Either way the panel is kept inside
 * the viewport, so `'end'` near the left edge slides right instead of hanging off it. Same two
 * names as the raw `FreedayPopover.place()`.
 */
export type FdyPopoverAlign = 'start' | 'end';

/**
 * Anchor a dropdown panel to its trigger in the top layer, so it escapes any ancestor overflow clip
 *, `.fdy-card` is `overflow:hidden`, so a panel positioned inside one is otherwise cut at the card's
 * edge. The panel element must carry `popover="manual"`. This is the plumbing every kit dropdown
 * uses; it is exported so a control the kit does not ship can behave like one that it does, instead
 * of each app re-implementing it from the description.
 */
export declare function usePopover(
  panelRef: Ref<HTMLElement | null>,
  triggerRef: Ref<HTMLElement | null>,
  open: Ref<boolean>,
  align?: FdyPopoverAlign,
  matchWidth?: boolean,
): void;

export { default as FdyCombo } from './components/FdyCombo.vue';
export { default as FdyDatepicker } from './components/FdyDatepicker.vue';
/** A picker that answers with a whole month, `YYYY-MM`. `FdyDatepicker` answers with a day. */
export { default as FdyMonthpicker } from './components/FdyMonthpicker.vue';
export type { FdyMonth } from '../core/month-grid';
export { default as FdyDateRange } from './components/FdyDateRange.vue';
export { default as FdyTimepicker } from './components/FdyTimepicker.vue';
export type { DateRangeValue, FdyDateRangeLayout } from './components/FdyDateRange.vue';
export { default as FdyAutocomplete } from './components/FdyAutocomplete.vue';
export { default as FdyCascade } from './components/FdyCascade.vue';
export type { CascadeNode } from './components/FdyCascade.vue';
export { default as FdyCfl } from './components/FdyCfl.vue';
/** Narrow `FdyCfl`'s `Row | Row[] | null` to the `Row | null` a single-select can produce; throws
 *  on the array only a `multiple` field emits. */
export { singleRow } from '../core/cfl-value';
/** The cards after a kanban `move` event: a new array, the input untouched. */
export { applyBoardMove } from '../core/board-move';
export { layoutMonth, agendaDays, shiftCalendarDates, applyCalendarMove } from '../core/calendar-layout';
export type { FdyCalendarEntry, FdyCalendarWeekStart, FdyCalendarLevel, FdyCalendarMonthOptions, FdyCalendarRow, FdyCalendarDay, FdyCalendarWeek, FdyCalendarMonth, FdyAgendaDay, FdyCalendarDates, FdyCalendarMove } from '../core/calendar-layout';
export { default as FdyChart } from './components/FdyChart.vue';
export { default as FdyKanban } from './components/FdyKanban.vue';
export type { FdyKanbanColumn, FdyKanbanLane } from './components/FdyKanban.vue';
export { default as FdyCalendar } from './components/FdyCalendar.vue';
export type { FdyCalendarView, FdyCalendarDayRequest } from './components/FdyCalendar.vue';
export { groupByDay } from '../core/timeline-layout';
export type { FdyTimelineEvent, FdyTimelineLevel, FdyTimelineDay } from '../core/timeline-layout';
export { default as FdyTimeline } from './components/FdyTimeline.vue';
export type { FdyTimelineType, FdyTimelineFilterMode } from './components/FdyTimeline.vue';
export { default as FdyTable } from './components/FdyTable.vue';
/** The table's own footer, standalone, for a responsive list whose table is hidden at some
 *  breakpoints and so cannot host it. */
export { default as FdyTableFooter } from './components/FdyTableFooter.vue';
export { default as FdyModal } from './components/FdyModal.vue';
export { default as FdyDrawer } from './components/FdyDrawer.vue';
export { default as FdyPopover } from './components/FdyPopover.vue';
export { default as FdyMenu } from './components/FdyMenu.vue';
export type { FdyMenuEntry, FdyMenuGroup, FdyMenuItem, FdyMenuRow } from './components/FdyMenu.vue';
export { default as FdyAppShell } from './components/FdyAppShell.vue';
export { default as FdyResizer } from './components/FdyResizer.vue';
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

/** One data series for the cartesian chart types (line / area / multi-series & stacked bar). */
export interface FdyChartSeries {
  label: string;
  values: number[];
  role?: string;
}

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
