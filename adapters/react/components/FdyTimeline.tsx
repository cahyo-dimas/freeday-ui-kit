import { useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';
import { groupByDay } from '../../core/timeline-layout.js';
import type { FdyTimelineDay, FdyTimelineEvent } from '../../core/timeline-layout';

// A React wrapper over the kit's activity timeline (freeday-timeline.js), as FdyCalendar is over the calendar. It draws
// the feed markup of spec 2026-12-15-activity-timeline-design.md §2 from the layout core (groupByDay), leaves every
// kit-owned element empty, and hands the kit loadMore and filter as promises that resolve only after React has
// committed the app's answer (spec 2026-12-15-timeline-wrappers-design.md §3.2): each forces one commit, and a layout
// effect that runs after every commit releases it, so a load that changed nothing still resolves. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

/** One chip of the filter row: the event type it shows, and its label. */
export interface FdyTimelineType { value: string; label: string }

/** Where a type filter runs: in the browser (`local`), or in the app through `filter` (`remote`). */
export type FdyTimelineFilterMode = 'local' | 'remote';

export interface FdyTimelineProps<T extends FdyTimelineEvent> {
  events: ReadonlyArray<T>;
  types?: ReadonlyArray<FdyTimelineType>;
  /** The chips pressed. Given, the parent owns it (with onSelectedChange); left out, the wrapper keeps it. */
  selected?: ReadonlyArray<string>;
  onSelectedChange?: (types: string[]) => void;
  filterMode?: FdyTimelineFilterMode;
  hasMore?: boolean;
  loadMore?: () => Promise<void>;
  filter?: (types: string[], signal: AbortSignal) => Promise<void>;
  autoLoad?: boolean;
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  today?: string;
  renderItem?: (event: T) => ReactNode;
  renderDetails?: (event: T) => ReactNode;
  hasDetails?: (event: T) => boolean;
  id?: string;
  /** Text overrides for the feed (e.g. `data-fdy-text-timeline-more`); they land on the root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

interface TimelineCalls {
  loadMore: (() => Promise<void>) | null;
  onFilter: ((types: string[], signal: AbortSignal) => Promise<void>) | null;
}
interface TimelineHandle { destroy: () => void }
interface TimelineApi { init: (el: HTMLElement, calls: TimelineCalls) => TimelineHandle | null }
type HeadingTag = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/** The kit's timeline API; the app loads it once with `import '@cahyo-dimas/freeday'`. */
function timelineApi(): TimelineApi {
  const api = (window as unknown as { FreedayTimeline?: TimelineApi }).FreedayTimeline;
  if (api === undefined) throw new TypeError("FdyTimeline needs window.FreedayTimeline: import '@cahyo-dimas/freeday' once at app entry.");
  return api;
}

function itemClass(ev: FdyTimelineEvent): string {
  return ev.level == null ? 'fdy-timeline__item' : 'fdy-timeline__item fdy-timeline__item--' + ev.level;
}

export function FdyTimeline<T extends FdyTimelineEvent>(props: FdyTimelineProps<T>): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const latest = useRef<FdyTimelineProps<T>>(props);
  latest.current = props;
  const handle = useRef<TimelineHandle | null>(null);
  const waiting = useRef<Array<() => void>>([]);
  const [, setTick] = useState<number>(0);
  const [localSelected, setLocalSelected] = useState<ReadonlyArray<string> | null>(null);

  const values = useMemo<string[]>(() => (props.types ?? []).map((t) => t.value), [props.types]);
  /* Everything render() refuses, refused here too, so nothing is dropped silently (spec §3.4). */
  const days = useMemo<FdyTimelineDay<T>[]>(() => {
    const grouped = groupByDay(props.events);
    if (props.types !== undefined) {
      for (const ev of props.events) {
        if (!values.includes(ev.type)) {
          throw new TypeError(`FdyTimeline: event "${ev.key}" has type ${JSON.stringify(ev.type)}, which no type in types shows; add it to types.`);
        }
      }
    }
    return grouped;
  }, [props.events, props.types, values]);
  /* Only a selection the parent passes is checked. One the wrapper kept may hold a type the app has since dropped; it
     presses no chip, since a chip is drawn per type. */
  for (const v of props.selected ?? []) {
    if (!values.includes(v)) throw new TypeError(`FdyTimeline: selected holds ${JSON.stringify(v)}, which is not a value in types.`);
  }
  const selected: ReadonlyArray<string> = props.selected ?? localSelected ?? values;
  if (props.hasMore === true && props.loadMore === undefined) throw new TypeError('FdyTimeline: hasMore needs loadMore.');
  if (props.filterMode === 'remote' && props.filter === undefined) throw new TypeError('FdyTimeline: filterMode "remote" needs filter.');
  if (props.hasDetails !== undefined && props.renderDetails === undefined) throw new TypeError('FdyTimeline: hasDetails needs renderDetails.');

  /* Releases the promises handed to the kit once React has committed. */
  useLayoutEffect(() => {
    const due = waiting.current;
    waiting.current = [];
    due.forEach((resolve) => { resolve(); });
  });
  /** Resolves after the next commit, which the tick forces even when the app changed nothing. */
  const drawn = (): Promise<void> => new Promise<void>((resolve) => {
    waiting.current.push(resolve);
    setTick((n) => n + 1);
  });
  const load = (): Promise<void> => {
    const fn = latest.current.loadMore;
    if (fn === undefined) return Promise.reject(new TypeError('FdyTimeline: the kit asked for more, but loadMore is no longer set.'));
    return fn().then(drawn);
  };
  const applyFilter = (types: string[], signal: AbortSignal): Promise<void> => {
    const fn = latest.current.filter;
    if (fn === undefined) return Promise.reject(new TypeError('FdyTimeline: the kit asked for a filter, but filter is no longer set.'));
    return fn(types, signal).then(drawn);
  };

  /* The applied selection, and the teardown. A native listener: React has no synthetic handler for a custom event. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onApplied = (e: Event): void => {
      const types = (e as CustomEvent<{ types: string[] }>).detail.types;
      latest.current.onSelectedChange?.(types);
      if (latest.current.selected === undefined) setLocalSelected(types);
    };
    el.addEventListener('fdy-timeline-filter', onApplied);
    return () => {
      el.removeEventListener('fdy-timeline-filter', onApplied);
      if (handle.current !== null) handle.current.destroy();
      handle.current = null;
      const due = waiting.current;
      waiting.current = [];
      due.forEach((resolve) => { resolve(); });
    };
  }, []);

  /* init on mount, and again when a callback comes or goes or the chip row is redrawn; on a feed that has it, init
     swaps the callbacks and hydrates the new chips. Not on every render: it re-reads the applied selection. */
  const typeKey = JSON.stringify((props.types ?? []).map((t) => [t.value, t.label]));
  const bindKey = (props.loadMore === undefined ? '0' : '1') + (props.filter === undefined ? '0' : '1') + typeKey;
  useEffect(() => {
    const el = root.current;
    if (el === null) throw new TypeError('FdyTimeline: the root element is not rendered.');
    handle.current = timelineApi().init(el, {
      loadMore: latest.current.loadMore === undefined ? null : load,
      onFilter: latest.current.filter === undefined ? null : applyFilter,
    });
  }, [bindKey]);

  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));
  const level = props.headingLevel ?? 3;
  const Heading = `h${level}` as HeadingTag;
  const showDetails = (ev: T): boolean => props.renderDetails !== undefined && (props.hasDetails === undefined || props.hasDetails(ev));

  return (
    <div ref={root} {...texts} id={props.id} className="fdy-timeline-feed" data-fdy-timeline="" data-filter={props.filterMode ?? 'local'}
         data-heading-level={level} data-today={props.today} data-has-more={props.hasMore === true ? 'true' : undefined}
         data-auto-load={props.autoLoad === true ? 'true' : undefined}>
      {props.types !== undefined ? (
        <div key={typeKey} className="fdy-chips fdy-timeline-feed__filters" data-fdy-chips="">
          {props.types.map((t) => (
            <button key={t.value} className="fdy-chip fdy-chip--filter" type="button" data-value={t.value}
                    aria-pressed={selected.includes(t.value) ? 'true' : 'false'}>{t.label}</button>
          ))}
        </div>
      ) : null}
      {days.map((day) => (
        <section key={day.date} className="fdy-timeline-feed__day" data-date={day.date}>
          <Heading className="fdy-timeline-feed__date" />
          <ol className="fdy-timeline">
            {day.events.map((ev) => (
              <li key={ev.key} className={itemClass(ev)} data-key={ev.key} data-type={ev.type}>
                <span className="fdy-timeline__marker" />
                <time className="fdy-timeline__time" dateTime={ev.at} />
                {props.renderItem !== undefined ? props.renderItem(ev) : (
                  <>
                    <p className="fdy-timeline__title">{ev.title}</p>
                    {ev.text != null && ev.text !== '' ? <p className="fdy-timeline__text">{ev.text}</p> : null}
                  </>
                )}
                {showDetails(ev) ? (
                  <details className="fdy-timeline__details">
                    <summary className="fdy-timeline__summary" />
                    {props.renderDetails !== undefined ? props.renderDetails(ev) : null}
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="fdy-timeline-feed__empty" hidden />
      <div className="fdy-timeline-feed__more">
        <p className="fdy-timeline-feed__error" hidden />
        <button className="fdy-btn fdy-btn--ghost fdy-timeline-feed__load" type="button" hidden />
      </div>
    </div>
  );
}
