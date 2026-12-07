<script setup lang="ts" generic="T">
import { computed, ref } from 'vue';
import { useFreeday } from '../useFreeday.js';
import { DAY_MS, agendaDays, isoOf, layoutMonth } from '../../core/calendar-layout.js';
import type { FdyAgendaDay, FdyCalendarDates, FdyCalendarEntry, FdyCalendarLevel, FdyCalendarMonth, FdyCalendarMove, FdyCalendarWeekStart } from '../../core/calendar-layout';

// A Vue wrapper over the kit's event calendar (freeday-calendar.js), as FdyKanban is over the board. It renders the
// markup of spec 2026-12-05-event-calendar-design.md §5 from the shared layout core, leaves every kit-owned element
// empty, and lets the enhancer fill the strings and run the keyboard grid, the day panel and focus. Every navigation
// is cancelled and reported, so the month and the view change only when the app passes them back. With `movable`,
// the enhancer runs rescheduling (§8): `canMove` answers its synchronous check and `move` reports a drop, which the
// wrapper never cancels; the app applies it (applyCalendarMove) and passes the new events back. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** The two views the calendar draws. */
export type FdyCalendarView = 'month' | 'agenda';

/** A day click: a date, "+N more", Enter or Space on a date, or a tap on a phone cell. preventDefault() keeps the
 *  kit's day panel shut, so the app can open its own form instead. */
export interface FdyCalendarDayRequest { date: string; preventDefault: () => void }

/** What one event renders with, wherever it appears. `start` and `end` become data-start / data-end when movable. */
interface CalendarItem<E> { event: E; cls: string; allDay: boolean; locked: boolean; time: string | null; start: string; end: string | null }
interface CalendarModel<E> { items: Map<string, CalendarItem<E>>; month: FdyCalendarMonth; agenda: FdyAgendaDay[]; today: string }
/** `fdy-calendar-move-check`'s detail: the kit asks on every target of a lift or drag. */
interface MoveCheckDetail { key: string; from: FdyCalendarDates; to: FdyCalendarDates; date: string; refuse: (reason: string) => void }

const LEVELS: ReadonlyArray<string> = ['success', 'warning', 'danger', 'info'];
const MONDAY_FIRST: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6, 7];
const SUNDAY_FIRST: ReadonlyArray<number> = [7, 1, 2, 3, 4, 5, 6];

const props = defineProps<{
  events: ReadonlyArray<T>;
  eventKey: (event: T) => string;
  startOf: (event: T) => string;
  endOf?: (event: T) => string | null;
  allDayOf?: (event: T) => boolean;
  levelOf?: (event: T) => FdyCalendarLevel | null;
  lockedOf?: (event: T) => boolean;
  month: string;
  weekStart?: FdyCalendarWeekStart;
  maxPerDay?: number;
  today?: string;
  movable?: boolean;
  canMove?: (event: T, to: FdyCalendarDates) => string | null;
}>();

/* Bound with v-model:view, the parent owns the view and may keep the old one; unbound, the wrapper keeps it. */
const view = defineModel<FdyCalendarView>('view', { default: 'month' });

const emit = defineEmits<{
  'update:month': [month: string];
  open: [key: string];
  day: [request: FdyCalendarDayRequest];
  move: [move: FdyCalendarMove];
}>();

defineSlots<{ event?: (scope: { event: T }) => unknown }>();

const root = ref<HTMLElement | null>(null);
useFreeday(root);
let canMoveReported = false;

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

const model = computed<CalendarModel<T>>(() => {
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
  const agenda = view.value === 'agenda' ? agendaDays(entries, { from: props.month + '-01', to: lastOfMonth(props.month) }) : [];
  return { items, month, agenda, today };
});

const weekdays = computed<ReadonlyArray<number>>(() => ((props.weekStart ?? 'monday') === 'monday' ? MONDAY_FIRST : SUNDAY_FIRST));

/** The render data of one event. The layout only names keys it was given, so a miss is a bug, reported as one. */
function item(key: string): CalendarItem<T> {
  const found = model.value.items.get(key);
  if (found === undefined) throw new TypeError(`FdyCalendar: the layout named the key "${key}", which no event has.`);
  return found;
}

function onNavigate(e: Event): void {
  /* The markup is Vue's: cancel the kit's request and hand the values to the parent, which renders what it accepts. */
  e.preventDefault();
  const asked = (e as CustomEvent<{ month: string; view: FdyCalendarView }>).detail;
  if (asked.view !== view.value) view.value = asked.view;
  if (asked.month !== props.month) emit('update:month', asked.month);
}
function onOpen(e: Event): void {
  emit('open', (e as CustomEvent<{ key: string }>).detail.key);
}
function onDay(e: Event): void {
  const date = (e as CustomEvent<{ date: string }>).detail.date;
  emit('day', { date, preventDefault: () => e.preventDefault() });
}
/** canMove answers the kit's synchronous check: null allows, a string refuses with that reason. A rule that throws,
 *  or a key the layout no longer has, fails closed (refused with no reason shown), and a throw is reported once per
 *  calendar: dispatchEvent would swallow it and let the move through. */
function onMoveCheck(e: Event): void {
  if (!props.canMove) return;
  const detail = (e as CustomEvent<MoveCheckDetail>).detail;
  const found = model.value.items.get(detail.key);
  if (found === undefined) { detail.refuse(''); return; }
  let reason: string | null;
  try { reason = props.canMove(found.event, detail.to); }
  catch (err) { reportOnce(err); detail.refuse(''); return; }
  if (reason !== null) detail.refuse(reason);
}
function reportOnce(err: unknown): void {
  if (canMoveReported) return;
  canMoveReported = true;
  if (typeof window.reportError === 'function') window.reportError(err);
  else setTimeout(() => { throw err; }, 0);
}
/** Forwarded, never cancelled: the kit changes no data, the app applies the move and passes the new events back. */
function onMove(e: Event): void {
  emit('move', (e as CustomEvent<FdyCalendarMove>).detail);
}
</script>

<template>
  <div ref="root" class="fdy-calendar" data-fdy-calendar :data-month="month" :data-view="view" :data-today="model.today"
       :data-fdy-calendar-move="movable ? '' : undefined"
       @fdy-calendar-navigate="onNavigate" @fdy-calendar-open="onOpen" @fdy-calendar-day="onDay"
       @fdy-calendar-move-check="onMoveCheck" @fdy-calendar-move="onMove">
    <div class="fdy-calendar__toolbar">
      <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev" type="button"></button>
      <button class="fdy-btn fdy-calendar__today" type="button"></button>
      <button class="fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next" type="button"></button>
      <h2 class="fdy-calendar__title"></h2>
      <div class="fdy-btn-group fdy-calendar__views" role="group">
        <button class="fdy-btn" type="button" data-view="month" :aria-pressed="view === 'month' ? 'true' : 'false'"></button>
        <button class="fdy-btn" type="button" data-view="agenda" :aria-pressed="view === 'agenda' ? 'true' : 'false'"></button>
      </div>
    </div>
    <div v-if="view === 'month'" class="fdy-calendar__month" role="grid">
      <div class="fdy-calendar__weekdays" role="row">
        <div v-for="w in weekdays" :key="w" class="fdy-calendar__weekday" role="columnheader" :data-weekday="w"></div>
      </div>
      <div v-for="week in model.month.weeks" :key="week.days[0].date" class="fdy-calendar__week" role="row">
        <div v-for="day in week.days" :key="day.date" class="fdy-calendar__day" role="gridcell" :data-date="day.date"
             :data-outside="day.inMonth ? undefined : ''" :data-today="day.today ? '' : undefined">
          <button class="fdy-calendar__date" type="button" tabindex="-1" :data-count="day.all.length">{{ dayOfMonth(day.date) }}</button>
          <ul class="fdy-calendar__rows">
            <template v-for="(row, i) in day.rows" :key="row.kind === 'event' ? 'e:' + row.key : 's:' + i">
              <li v-if="row.kind === 'event'" :class="item(row.key).cls" :data-key="row.key"
                  :data-all-day="item(row.key).allDay ? '' : undefined" :data-locked="item(row.key).locked ? '' : undefined"
                  :data-span="row.span > 1 ? row.span : undefined"
                  :data-continues-before="row.continuesBefore ? '' : undefined" :data-continues-after="row.continuesAfter ? '' : undefined"
                  :data-start="movable ? item(row.key).start : undefined" :data-end="movable && item(row.key).end !== null ? item(row.key).end : undefined">
                <button class="fdy-calendar__open" type="button" tabindex="-1">
                  <time v-if="item(row.key).time !== null" class="fdy-calendar__time" :datetime="item(row.key).time ?? undefined"></time>
                  <span class="fdy-calendar__label"><slot name="event" :event="item(row.key).event">{{ row.key }}</slot></span>
                </button>
              </li>
              <li v-else class="fdy-calendar__spacer" aria-hidden="true"></li>
            </template>
          </ul>
          <button v-if="day.hidden.length > 0" class="fdy-calendar__more" type="button" tabindex="-1" :data-count="day.hidden.length"></button>
          <span class="fdy-calendar__dots" aria-hidden="true"></span>
          <div v-if="day.all.length > 0" class="fdy-popover fdy-calendar__panel" role="dialog" hidden>
            <h3 class="fdy-calendar__panel-title"></h3>
            <ul class="fdy-calendar__list">
              <li v-for="k in day.all" :key="k" :class="item(k).cls" :data-key="k"
                  :data-all-day="item(k).allDay ? '' : undefined" :data-locked="item(k).locked ? '' : undefined"
                  :data-start="movable ? item(k).start : undefined" :data-end="movable && item(k).end !== null ? item(k).end : undefined">
                <button class="fdy-calendar__open" type="button">
                  <time v-if="item(k).time !== null" class="fdy-calendar__time" :datetime="item(k).time ?? undefined"></time>
                  <span class="fdy-calendar__label"><slot name="event" :event="item(k).event">{{ k }}</slot></span>
                </button>
                <button v-if="movable && !item(k).locked" class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="fdy-calendar__agenda">
      <div v-if="model.agenda.length === 0" class="fdy-state fdy-calendar__empty"><p class="fdy-state__title"></p></div>
      <section v-for="d in model.agenda" :key="d.date" class="fdy-calendar__agenda-day" :data-date="d.date">
        <h3 class="fdy-calendar__agenda-date"></h3>
        <ul class="fdy-calendar__list">
          <li v-for="it in d.items" :key="it.key" :class="item(it.key).cls" :data-key="it.key"
              :data-all-day="item(it.key).allDay ? '' : undefined" :data-locked="item(it.key).locked ? '' : undefined"
              :data-part="it.parts > 1 ? it.part : undefined" :data-parts="it.parts > 1 ? it.parts : undefined"
              :data-start="movable ? item(it.key).start : undefined" :data-end="movable && item(it.key).end !== null ? item(it.key).end : undefined">
            <button class="fdy-calendar__open" type="button">
              <time v-if="item(it.key).time !== null" class="fdy-calendar__time" :datetime="item(it.key).time ?? undefined"></time>
              <span class="fdy-calendar__label"><slot name="event" :event="item(it.key).event">{{ it.key }}</slot></span>
              <span v-if="it.parts > 1" class="fdy-calendar__part"></span>
            </button>
            <button v-if="movable && !item(it.key).locked" class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move" type="button"></button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
