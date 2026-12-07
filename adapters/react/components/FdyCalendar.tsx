import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';
import { DAY_MS, agendaDays, isoOf, layoutMonth } from '../../core/calendar-layout.js';
import type { FdyAgendaDay, FdyCalendarDates, FdyCalendarEntry, FdyCalendarLevel, FdyCalendarMonth, FdyCalendarMove, FdyCalendarWeekStart } from '../../core/calendar-layout';

// A React wrapper over the kit's event calendar (freeday-calendar.js), as FdyKanban is over the board. It renders the
// markup of spec 2026-12-05-event-calendar-design.md §5 from the shared layout core, leaves every kit-owned element
// empty, and lets the enhancer fill the strings and run the keyboard grid, the day panel and focus. Every navigation
// is cancelled and reported, so the month and the view change only when the app passes them back. With `movable`,
// the enhancer runs rescheduling (§8): `canMove` answers its synchronous check and `onMove` reports a drop, which the
// wrapper never cancels; the app applies it (applyCalendarMove) and passes the new events back. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** The two views the calendar draws. */
export type FdyCalendarView = 'month' | 'agenda';

/** A day click: a date, "+N more", Enter or Space on a date, or a tap on a phone cell. preventDefault() keeps the
 *  kit's day panel shut, so the app can open its own form instead. */
export interface FdyCalendarDayRequest { date: string; preventDefault: () => void }

export interface FdyCalendarProps<T> {
  events: ReadonlyArray<T>;
  eventKey: (event: T) => string;
  startOf: (event: T) => string;
  endOf?: (event: T) => string | null;
  allDayOf?: (event: T) => boolean;
  levelOf?: (event: T) => FdyCalendarLevel | null;
  lockedOf?: (event: T) => boolean;
  month: string;
  onMonthChange?: (month: string) => void;
  view?: FdyCalendarView;
  onViewChange?: (view: FdyCalendarView) => void;
  weekStart?: FdyCalendarWeekStart;
  maxPerDay?: number;
  today?: string;
  movable?: boolean;
  /** Answers each target of a lift or drag: null allows, a string refuses with that reason. */
  canMove?: (event: T, to: FdyCalendarDates) => string | null;
  /** An allowed drop. The wrapper never cancels it: apply it (applyCalendarMove) and pass the new events back. */
  onMove?: (move: FdyCalendarMove) => void;
  renderEvent?: (event: T) => ReactNode;
  onOpen?: (key: string) => void;
  /** Called on a day click; preventDefault() works only when called synchronously inside this handler. */
  onDay?: (request: FdyCalendarDayRequest) => void;
  id?: string;
  /** Text overrides for the calendar (e.g. `data-fdy-text-today`); they land on the root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

/** What one event renders with, wherever it appears. `start` and `end` become data-start / data-end when movable. */
interface CalendarItem<E> { event: E; cls: string; allDay: boolean; locked: boolean; time: string | null; start: string; end: string | null }
interface CalendarModel<E> { items: Map<string, CalendarItem<E>>; month: FdyCalendarMonth; agenda: FdyAgendaDay[]; today: string }
/** Where one event is drawn: a row in a day cell, a line in a day panel, or a line in the agenda (`inList`: the
 *  panel and the agenda, where a movable event carries its Move button). */
interface EventPlace {
  key: string;
  tabIndex: number | undefined;
  span: number | undefined;
  before: boolean;
  after: boolean;
  part: number | undefined;
  parts: number | undefined;
  inList: boolean;
}
/** `fdy-calendar-move-check`'s detail: the kit asks on every target of a lift or drag. */
interface MoveCheckDetail { key: string; from: FdyCalendarDates; to: FdyCalendarDates; date: string; refuse: (reason: string) => void }

const LEVELS: ReadonlyArray<string> = ['success', 'warning', 'danger', 'info'];
const MONDAY_FIRST: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6, 7];
const SUNDAY_FIRST: ReadonlyArray<number> = [7, 1, 2, 3, 4, 5, 6];

/** The viewer's own date as YYYY-MM-DD: the one place the browser's zone is read, on purpose (spec §3). */
function localToday(): string {
  const d = new Date();
  return String(d.getFullYear()).padStart(4, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-'
    + String(d.getDate()).padStart(2, '0');
}

/** The last date of a YYYY-MM month that layoutMonth has already accepted. */
function lastOfMonth(month: string): string {
  return isoOf(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1) / DAY_MS - 1);
}

/** The number a date button shows. */
function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** A boolean data attribute: present and empty, or absent. */
function flag(on: boolean): '' | undefined {
  return on ? '' : undefined;
}

export function FdyCalendar<T>(props: FdyCalendarProps<T>): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const latest = useRef<FdyCalendarProps<T>>(props);
  latest.current = props;
  /* Given, `view` is the parent's and it may keep the old one; left out, the wrapper keeps it here. */
  const [localView, setLocalView] = useState<FdyCalendarView>('month');
  const view: FdyCalendarView = props.view ?? localView;
  const viewNow = useRef<FdyCalendarView>(view);
  viewNow.current = view;
  const canMoveReported = useRef<boolean>(false);

  const model = useMemo<CalendarModel<T>>(() => {
    const items = new Map<string, CalendarItem<T>>();
    const entries: FdyCalendarEntry[] = props.events.map((event: T): FdyCalendarEntry => {
      const key = props.eventKey(event);
      const start = props.startOf(event);
      const end = props.endOf ? (props.endOf(event) ?? null) : null;
      const allDay = props.allDayOf ? props.allDayOf(event) : typeof start === 'string' && start.indexOf('T') === -1;
      const level = props.levelOf ? (props.levelOf(event) ?? null) : null;
      if (level !== null && !LEVELS.includes(level)) {
        throw new TypeError(`FdyCalendar: event "${key}" has level ${JSON.stringify(level)}; use success, warning, danger, info or null.`);
      }
      items.set(key, {
        event,
        cls: level === null ? 'fdy-calendar__event' : 'fdy-calendar__event fdy-calendar__event--' + level,
        allDay,
        locked: props.lockedOf ? props.lockedOf(event) === true : false,
        time: allDay ? null : String(start).slice(11, 16),
        start,
        end,
      });
      return { key, start, end, allDay };
    });
    const today = props.today ?? localToday();
    /* The month layout runs in both views, so a bad event, month, weekStart, maxPerDay or today throws here, as
       FreedayCalendar.render does: nothing is dropped silently (spec §3). */
    const month = layoutMonth(entries, { month: props.month, weekStart: props.weekStart ?? 'monday', maxPerDay: props.maxPerDay ?? 3, today });
    const agenda = view === 'agenda' ? agendaDays(entries, { from: props.month + '-01', to: lastOfMonth(props.month) }) : [];
    return { items, month, agenda, today };
  }, [props.events, props.eventKey, props.startOf, props.endOf, props.allDayOf, props.levelOf, props.lockedOf,
    props.month, props.weekStart, props.maxPerDay, props.today, view]);
  const modelNow = useRef<CalendarModel<T>>(model);
  modelNow.current = model;
  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));

  /* Custom DOM events: React has no synthetic handlers for them, so they are native listeners that read the latest
     props through a ref. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onNavigate = (e: Event): void => {
      /* The markup is React's: cancel the kit's request and hand the values to the parent. */
      e.preventDefault();
      const asked = (e as CustomEvent<{ month: string; view: FdyCalendarView }>).detail;
      const now = latest.current;
      if (asked.view !== viewNow.current) {
        if (now.view === undefined) { viewNow.current = asked.view; setLocalView(asked.view); }
        now.onViewChange?.(asked.view);
      }
      if (asked.month !== now.month) now.onMonthChange?.(asked.month);
    };
    const onOpen = (e: Event): void => { latest.current.onOpen?.((e as CustomEvent<{ key: string }>).detail.key); };
    const onDay = (e: Event): void => {
      const date = (e as CustomEvent<{ date: string }>).detail.date;
      latest.current.onDay?.({ date, preventDefault: () => e.preventDefault() });
    };
    const reportOnce = (err: unknown): void => {
      if (canMoveReported.current) return;
      canMoveReported.current = true;
      if (typeof window.reportError === 'function') window.reportError(err);
      else setTimeout(() => { throw err; }, 0);
    };
    /* canMove answers the kit's synchronous check: null allows, a string refuses with that reason. A rule that
       throws, or a key the layout no longer has, fails closed (refused with no reason shown), and a throw is
       reported once per calendar: dispatchEvent would swallow it and let the move through. */
    const onMoveCheck = (e: Event): void => {
      const canMove = latest.current.canMove;
      if (!canMove) return;
      const detail = (e as CustomEvent<MoveCheckDetail>).detail;
      const found = modelNow.current.items.get(detail.key);
      if (found === undefined) { detail.refuse(''); return; }
      let reason: string | null;
      try { reason = canMove(found.event, detail.to); }
      catch (err) { reportOnce(err); detail.refuse(''); return; }
      if (reason !== null) detail.refuse(reason);
    };
    /* Forwarded, never cancelled: the kit changes no data, the app applies the move and passes the new events back. */
    const onMove = (e: Event): void => { latest.current.onMove?.((e as CustomEvent<FdyCalendarMove>).detail); };
    el.addEventListener('fdy-calendar-navigate', onNavigate);
    el.addEventListener('fdy-calendar-open', onOpen);
    el.addEventListener('fdy-calendar-day', onDay);
    el.addEventListener('fdy-calendar-move-check', onMoveCheck);
    el.addEventListener('fdy-calendar-move', onMove);
    return () => {
      el.removeEventListener('fdy-calendar-navigate', onNavigate);
      el.removeEventListener('fdy-calendar-open', onOpen);
      el.removeEventListener('fdy-calendar-day', onDay);
      el.removeEventListener('fdy-calendar-move-check', onMoveCheck);
      el.removeEventListener('fdy-calendar-move', onMove);
    };
  }, []);

  /** The render data of one event. The layout only names keys it was given, so a miss is a bug, reported as one. */
  const item = (key: string): CalendarItem<T> => {
    const found = model.items.get(key);
    if (found === undefined) throw new TypeError(`FdyCalendar: the layout named the key "${key}", which no event has.`);
    return found;
  };
  const movable = props.movable === true;
  const content = (key: string): ReactNode => (props.renderEvent ? props.renderEvent(item(key).event) : key);
  const eventItem = (place: EventPlace): JSX.Element => {
    const it = item(place.key);
    return (
      <li key={place.key} className={it.cls} data-key={place.key} data-all-day={flag(it.allDay)} data-locked={flag(it.locked)}
          data-span={place.span} data-continues-before={flag(place.before)} data-continues-after={flag(place.after)}
          data-part={place.part} data-parts={place.parts}
          data-start={movable ? it.start : undefined} data-end={movable && it.end !== null ? it.end : undefined}>
        <button className="fdy-calendar__open" type="button" tabIndex={place.tabIndex}>
          {it.time !== null ? <time className="fdy-calendar__time" dateTime={it.time} /> : null}
          <span className="fdy-calendar__label">{content(place.key)}</span>
          {place.parts !== undefined ? <span className="fdy-calendar__part" /> : null}
        </button>
        {movable && place.inList && !it.locked ? <button className="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button" /> : null}
      </li>
    );
  };
  const weekdays = (props.weekStart ?? 'monday') === 'monday' ? MONDAY_FIRST : SUNDAY_FIRST;

  return (
    <div ref={root} {...texts} id={props.id} className="fdy-calendar" data-fdy-calendar="" data-month={props.month}
         data-view={view} data-today={model.today} data-fdy-calendar-move={movable ? '' : undefined}>
      <div className="fdy-calendar__toolbar">
        <button className="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button" />
        <button className="fdy-btn fdy-calendar__today" type="button" />
        <button className="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button" />
        <h2 className="fdy-calendar__title" />
        <div className="fdy-btn-group fdy-calendar__views" role="group">
          <button className="fdy-btn" type="button" data-view="month" aria-pressed={view === 'month' ? 'true' : 'false'} />
          <button className="fdy-btn" type="button" data-view="agenda" aria-pressed={view === 'agenda' ? 'true' : 'false'} />
        </div>
      </div>
      {/* The keys keep React from reusing the month's element for the agenda, which would keep the aria-labelledby the kit wrote on it. */}
      {view === 'month' ? (
        <div key="month" className="fdy-calendar__month" role="grid">
          <div className="fdy-calendar__weekdays" role="row">
            {weekdays.map((w) => <div key={w} className="fdy-calendar__weekday" role="columnheader" data-weekday={w} />)}
          </div>
          {model.month.weeks.map((week) => (
            <div key={week.days[0].date} className="fdy-calendar__week" role="row">
              {week.days.map((day) => (
                <div key={day.date} className="fdy-calendar__day" role="gridcell" data-date={day.date}
                     data-outside={flag(!day.inMonth)} data-today={flag(day.today)}>
                  <button className="fdy-calendar__date" type="button" tabIndex={-1} data-count={day.all.length}>{dayOfMonth(day.date)}</button>
                  <ul className="fdy-calendar__rows">
                    {day.rows.map((row, i) => (row.kind === 'event'
                      ? eventItem({ key: row.key, tabIndex: -1, span: row.span > 1 ? row.span : undefined, before: row.continuesBefore,
                        after: row.continuesAfter, part: undefined, parts: undefined, inList: false })
                      : <li key={'\u0000spacer' + i} className="fdy-calendar__spacer" aria-hidden="true" />))}
                  </ul>
                  {day.hidden.length > 0
                    ? <button className="fdy-calendar__more" type="button" tabIndex={-1} data-count={day.hidden.length} />
                    : null}
                  <span className="fdy-calendar__dots" aria-hidden="true" />
                  {day.all.length > 0 ? (
                    <div className="fdy-popover fdy-calendar__panel" role="dialog" hidden>
                      <h3 className="fdy-calendar__panel-title" />
                      <ul className="fdy-calendar__list">
                        {day.all.map((k) => eventItem({ key: k, tabIndex: undefined, span: undefined, before: false, after: false, part: undefined, parts: undefined, inList: true }))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div key="agenda" className="fdy-calendar__agenda">
          {model.agenda.length === 0 ? <div className="fdy-state fdy-calendar__empty"><p className="fdy-state__title" /></div> : null}
          {model.agenda.map((d) => (
            <section key={d.date} className="fdy-calendar__agenda-day" data-date={d.date}>
              <h3 className="fdy-calendar__agenda-date" />
              <ul className="fdy-calendar__list">
                {d.items.map((it) => eventItem({ key: it.key, tabIndex: undefined, span: undefined, before: false, after: false,
                  part: it.parts > 1 ? it.part : undefined, parts: it.parts > 1 ? it.parts : undefined, inList: true }))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
