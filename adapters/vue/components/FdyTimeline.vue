<script setup lang="ts" generic="T extends FdyTimelineEvent">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useFreeday } from '../useFreeday.js';
import { groupByDay } from '../../core/timeline-layout.js';
import type { FdyTimelineDay, FdyTimelineEvent } from '../../core/timeline-layout';

// A Vue wrapper over the kit's activity timeline (freeday-timeline.js), as FdyCalendar is over the calendar. It draws
// the feed markup of spec 2026-12-15-activity-timeline-design.md §2 from the layout core (groupByDay), leaves every
// kit-owned element empty, and hands the kit loadMore and filter as promises that resolve only after Vue has drawn the
// app's answer (spec 2026-12-15-timeline-wrappers-design.md §3.1), so the kit counts, announces and moves focus on the
// final DOM. Needs `import '@cahyo-dimas/freeday'` once at app entry.

/** One chip of the filter row: the event type it shows, and its label. */
export interface FdyTimelineType { value: string; label: string }

/** Where a type filter runs: in the browser (`local`), or in the app through `filter` (`remote`). */
export type FdyTimelineFilterMode = 'local' | 'remote';

interface TimelineCalls {
  loadMore: (() => Promise<void>) | null;
  onFilter: ((types: string[], signal: AbortSignal) => Promise<void>) | null;
}
interface TimelineHandle { destroy: () => void }
interface TimelineApi { init: (el: HTMLElement, calls: TimelineCalls) => TimelineHandle | null }
interface TimelineModel<E extends FdyTimelineEvent> { days: FdyTimelineDay<E>[]; pressed: ReadonlyArray<string> }

const props = defineProps<{
  events: ReadonlyArray<T>;
  types?: ReadonlyArray<FdyTimelineType>;
  filterMode?: FdyTimelineFilterMode;
  hasMore?: boolean;
  loadMore?: () => Promise<void>;
  filter?: (types: string[], signal: AbortSignal) => Promise<void>;
  autoLoad?: boolean;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  today?: string;
  hasDetails?: (event: T) => boolean;
}>();

/* Bound with v-model:selected, the parent owns it; unbound, the wrapper keeps it. Undefined is every type. */
const selected = defineModel<ReadonlyArray<string>>('selected');

const slots = defineSlots<{
  item?: (scope: { event: T }) => unknown;
  details?: (scope: { event: T }) => unknown;
}>();

const root = ref<HTMLElement | null>(null);
useFreeday(root);
let handle: TimelineHandle | null = null;

const level = computed<number>(() => props.headingLevel ?? 3);
const typeKey = computed<string>(() => JSON.stringify((props.types ?? []).map((t) => [t.value, t.label])));

/* Everything render() refuses, refused here too, so nothing is dropped silently (spec §3.4). */
const model = computed<TimelineModel<T>>(() => {
  const days = groupByDay(props.events);
  const values = (props.types ?? []).map((t) => t.value);
  if (props.types !== undefined) {
    for (const ev of props.events) {
      if (!values.includes(ev.type)) {
        throw new TypeError(`FdyTimeline: event "${ev.key}" has type ${JSON.stringify(ev.type)}, which no type in types shows; add it to types.`);
      }
    }
  }
  /* Only a selection the parent passes is checked. One the wrapper kept may hold a type the app has since dropped; it
     presses no chip, since a chip is drawn per type. defineModel's prop sits on the same props object at runtime and,
     unlike the model ref, is undefined when the parent passes nothing. */
  const passed = (props as unknown as { selected?: ReadonlyArray<string> }).selected;
  for (const v of passed ?? []) {
    if (!values.includes(v)) throw new TypeError(`FdyTimeline: selected holds ${JSON.stringify(v)}, which is not a value in types.`);
  }
  const pressed = selected.value ?? values;
  if (props.hasMore && props.loadMore === undefined) throw new TypeError('FdyTimeline: hasMore needs loadMore.');
  if (props.filterMode === 'remote' && props.filter === undefined) throw new TypeError('FdyTimeline: filterMode "remote" needs filter.');
  if (props.hasDetails !== undefined && slots.details === undefined) throw new TypeError('FdyTimeline: hasDetails needs a #details slot.');
  return { days, pressed };
});

function itemClass(ev: T): string {
  return ev.level == null ? 'fdy-timeline__item' : 'fdy-timeline__item fdy-timeline__item--' + ev.level;
}
function detailsOf(ev: T): boolean {
  return slots.details !== undefined && (props.hasDetails === undefined || props.hasDetails(ev));
}

/** The kit's timeline API; the app loads it once with `import '@cahyo-dimas/freeday'`. */
function timelineApi(): TimelineApi {
  const api = (window as unknown as { FreedayTimeline?: TimelineApi }).FreedayTimeline;
  if (api === undefined) throw new TypeError("FdyTimeline needs window.FreedayTimeline: import '@cahyo-dimas/freeday' once at app entry.");
  return api;
}

/** What the kit waits on: the app's answer, then Vue's render of it. */
async function load(): Promise<void> {
  const fn = props.loadMore;
  if (fn === undefined) throw new TypeError('FdyTimeline: the kit asked for more, but loadMore is no longer set.');
  await fn();
  await nextTick();
}
async function applyFilter(types: string[], signal: AbortSignal): Promise<void> {
  const fn = props.filter;
  if (fn === undefined) throw new TypeError('FdyTimeline: the kit asked for a filter, but filter is no longer set.');
  await fn(types, signal);
  await nextTick();
}

/* init on mount, and again when a callback comes or goes or the chip row is redrawn; on a feed that has it, init
   swaps the callbacks and hydrates the new chips. Not on every render: it re-reads the applied selection. */
function bind(): void {
  const el = root.value;
  if (el === null) throw new TypeError('FdyTimeline: the root element is not rendered.');
  handle = timelineApi().init(el, {
    loadMore: props.loadMore === undefined ? null : load,
    onFilter: props.filter === undefined ? null : applyFilter,
  });
}
function onApplied(e: Event): void {
  selected.value = (e as CustomEvent<{ types: string[] }>).detail.types;
}
onMounted(bind);
watch(() => (props.loadMore === undefined ? '0' : '1') + (props.filter === undefined ? '0' : '1') + typeKey.value, bind, { flush: 'post' });
onBeforeUnmount(() => {
  if (handle !== null) handle.destroy();
  handle = null;
});
</script>

<template>
  <div ref="root" class="fdy-timeline-feed" data-fdy-timeline :data-filter="filterMode ?? 'local'" :data-heading-level="level"
       :data-today="today" :data-has-more="hasMore ? 'true' : undefined" :data-auto-load="autoLoad ? 'true' : undefined"
       @fdy-timeline-filter="onApplied">
    <div v-if="types !== undefined" :key="typeKey" class="fdy-chips fdy-timeline-feed__filters" data-fdy-chips>
      <button v-for="t in types" :key="t.value" class="fdy-chip fdy-chip--filter" type="button" :data-value="t.value"
              :aria-pressed="model.pressed.includes(t.value) ? 'true' : 'false'">{{ t.label }}</button>
    </div>
    <section v-for="day in model.days" :key="day.date" class="fdy-timeline-feed__day" :data-date="day.date">
      <component :is="'h' + level" class="fdy-timeline-feed__date" />
      <ol class="fdy-timeline">
        <li v-for="ev in day.events" :key="ev.key" :class="itemClass(ev)" :data-key="ev.key" :data-type="ev.type">
          <span class="fdy-timeline__marker"></span>
          <time class="fdy-timeline__time" :datetime="ev.at"></time>
          <slot name="item" :event="ev">
            <p class="fdy-timeline__title">{{ ev.title }}</p>
            <p v-if="ev.text != null && ev.text !== ''" class="fdy-timeline__text">{{ ev.text }}</p>
          </slot>
          <details v-if="detailsOf(ev)" class="fdy-timeline__details">
            <summary class="fdy-timeline__summary"></summary>
            <slot name="details" :event="ev"></slot>
          </details>
        </li>
      </ol>
    </section>
    <p class="fdy-timeline-feed__empty" hidden></p>
    <div class="fdy-timeline-feed__more">
      <p class="fdy-timeline-feed__error" hidden></p>
      <button class="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden></button>
    </div>
  </div>
</template>
