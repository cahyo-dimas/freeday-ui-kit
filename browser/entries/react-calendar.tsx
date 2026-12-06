// A React app on FdyCalendar: mirrors vue-calendar.js (same events, probe and fixture contract), so
// browser/calendar-wrappers.mjs runs one suite on both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyCalendar } from '../../adapters/react/index.js';
import type { FdyCalendarView } from '../../adapters/react/index';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

interface CalEvent { id: string; title: string; from: string; to?: string; level?: 'success' | 'warning' | 'danger' | 'info'; locked?: boolean }
interface Options { weekStart: 'monday' | 'sunday'; maxPerDay: number }
interface Probe {
  asked: string[]; opened: string[]; days: string[]; refuse: boolean; preventDay: boolean;
  readonly month: string; readonly view: FdyCalendarView; readonly events: CalEvent[];
  setEvents: (list: CalEvent[]) => void; rename: (id: string, title: string) => void; setOptions: (next: Partial<Options>) => void;
}
declare global {
  interface Window {
    cal: Probe; reports: string[];
    renderRaw: (month: string, view: FdyCalendarView, extra?: Partial<Options>) => void;
    FreedayCalendar: { render: (el: HTMLElement, events: unknown[], opts: object) => void };
  }
}

let current: { month: string; view: FdyCalendarView; events: CalEvent[] } = { month: '2026-12', view: 'month', events: EVENTS };
window.cal = {
  asked: [], opened: [], days: [], refuse: false, preventDay: false,
  get month() { return current.month; },
  get view() { return current.view; },
  get events() { return current.events; },
  setEvents: () => undefined, rename: () => undefined, setOptions: () => undefined,
};
window.renderRaw = (m, v, extra) => window.FreedayCalendar.render(document.getElementById('raw') as HTMLElement, asRaw(current.events),
  { month: m, view: v, today: '2026-12-05', ...(extra || {}) });

function App(): JSX.Element {
  const [month, setMonth] = useState<string>('2026-12');
  const [view, setView] = useState<FdyCalendarView>('month');
  const [events, setEvents] = useState<CalEvent[]>(EVENTS);
  const [options, setOptions] = useState<Options>({ weekStart: 'monday', maxPerDay: 3 });
  current = { month, view, events };
  window.cal.setEvents = (list) => setEvents(list);
  window.cal.rename = (id, title) => setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, title } : e)));
  window.cal.setOptions = (next) => setOptions((prev) => ({ ...prev, ...next }));
  return (
    <div className="stack">
      <FdyCalendar<CalEvent> id="vc" events={events} {...ACCESSORS} today="2026-12-05"
        weekStart={options.weekStart} maxPerDay={options.maxPerDay} month={month} view={view}
        onMonthChange={(m) => { window.cal.asked.push('month:' + m); if (!window.cal.refuse) setMonth(m); }}
        onViewChange={(v) => { window.cal.asked.push('view:' + v); if (!window.cal.refuse) setView(v); }}
        onOpen={(key) => { window.cal.opened.push(key); }}
        onDay={(r) => { window.cal.days.push(r.date); if (window.cal.preventDay) r.preventDefault(); }}
        renderEvent={(e) => e.title} />
      <FdyCalendar<CalEvent> id="vd" events={events} {...ACCESSORS} month="2026-12" data-fdy-text-today="This month" />
    </div>
  );
}

createRoot(document.getElementById('app') as HTMLElement, {
  onUncaughtError: (err: unknown) => { const e = err as Error; window.reports.push(e.name + ': ' + e.message); },
}).render(<App />);
window.renderRaw('2026-12', 'month');
