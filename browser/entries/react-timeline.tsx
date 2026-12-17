// A React app on FdyTimeline: mirrors vue-timeline.js (same events, probe and fixture contract), so
// browser/timeline-wrappers.mjs runs one suite on both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyTimeline } from '../../adapters/react/index.js';
import type { FdyTimelineType } from '../../adapters/react/index';
import type { FdyTimelineEvent } from '../../adapters/core/timeline-layout';
import { PAGE1, TYPES, makeProbe, pending, recordResolves, renderRaw } from './timeline-events.js';

interface Page { events: FdyTimelineEvent[]; hasMore: boolean }
interface Probe {
  calls: unknown[]; deferred: unknown[]; signals: AbortSignal[]; drawnAtResolve: string[]; applied: string[][];
  page2: FdyTimelineEvent[];
  setSelected: (next: string[]) => void; rename: (key: string, title: string) => void; relabel: (suffix: string) => void;
  dropRemoteType: (value: string) => void;
}
declare global {
  interface Window { tl: Probe; reports: string[] }
}

window.tl = {
  ...makeProbe(), setSelected: () => undefined, rename: () => undefined, relabel: () => undefined, dropRemoteType: () => undefined,
};
recordResolves();

function App(): JSX.Element {
  const [events, setEvents] = useState<FdyTimelineEvent[]>(PAGE1);
  const [remoteEvents, setRemoteEvents] = useState<FdyTimelineEvent[]>(PAGE1);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [types, setTypes] = useState<FdyTimelineType[]>(TYPES);
  const [remoteTypes, setRemoteTypes] = useState<FdyTimelineType[]>(TYPES);
  const [selected, setSelected] = useState<string[]>(TYPES.map((t: FdyTimelineType) => t.value));
  window.tl.setSelected = (next) => setSelected(next);
  window.tl.rename = (key, title) => setEvents((prev) => prev.map((e) => (e.key === key ? { ...e, title } : e)));
  window.tl.relabel = (suffix) => setTypes(TYPES.map((t: FdyTimelineType) => ({ value: t.value, label: t.label + suffix })));
  window.tl.dropRemoteType = (value) => {
    setRemoteTypes((prev) => prev.filter((t) => t.value !== value));
    setRemoteEvents((prev) => prev.filter((e) => e.type !== value));
  };
  const loadMore = (): Promise<void> => pending('loadMore', [], (page: Page) => {
    if (page.events.length > 0) setEvents((prev) => [...prev, ...page.events]);
    setHasMore(page.hasMore);
  });
  const filter = (next: string[], signal: AbortSignal): Promise<void> => {
    window.tl.signals.push(signal);
    return pending('filter', [next], (page: Page) => { setRemoteEvents(page.events); });
  };
  return (
    <div className="stack">
      <FdyTimeline<FdyTimelineEvent> id="wl" events={events} types={types} today="2026-12-15" hasMore={hasMore}
        loadMore={loadMore} hasDetails={(ev) => ev.type === 'payment'}
        renderDetails={(ev) => <p className="detail">{'Ref ' + ev.key}</p>}
        selected={selected} onSelectedChange={(next) => { window.tl.applied.push(next); setSelected(next); }} />
      <FdyTimeline<FdyTimelineEvent> id="wr" events={remoteEvents} types={remoteTypes} today="2026-12-15" filterMode="remote"
        filter={filter} data-fdy-text-timeline-no-match="No match here" />
    </div>
  );
}

createRoot(document.getElementById('app') as HTMLElement, {
  onUncaughtError: (err: unknown) => { const e = err as Error; window.reports.push(e.name + ': ' + e.message); },
}).render(<App />);
renderRaw();
