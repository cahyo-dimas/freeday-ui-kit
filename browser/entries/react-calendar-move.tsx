// A React app on a movable FdyCalendar: mirrors vue-calendar-move.js (same events, probe and fixture contract), so
// browser/calendar-wrappers.mjs runs one move suite on both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyCalendar, applyCalendarMove } from '../../adapters/react/index.js';
import type { FdyCalendarDates, FdyCalendarMove, FdyCalendarView } from '../../adapters/react/index';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

interface CalEvent { id: string; title: string; from: string; to?: string; level?: 'success' | 'warning' | 'danger' | 'info'; locked?: boolean }
interface MoveProbe {
  moves: FdyCalendarMove[]; checked: string[]; prevented: boolean[]; apply: boolean; throws: boolean;
  readonly events: CalEvent[]; rename: (id: string, title: string) => void;
}
declare global {
  interface Window {
    mcal: MoveProbe; reports: string[];
    renderRawMove: (month: string, view: FdyCalendarView) => void;
    FreedayCalendar: { render: (el: HTMLElement, events: unknown[], opts: object) => void };
  }
}

let current: CalEvent[] = EVENTS;
window.mcal = {
  moves: [], checked: [], prevented: [], apply: true, throws: false,
  get events() { return current; },
  rename: () => undefined,
};
window.renderRawMove = (m, v) => window.FreedayCalendar.render(document.getElementById('rawm') as HTMLElement, asRaw(current),
  { month: m, view: v, today: '2026-12-05' });

const canMove = (event: CalEvent, to: FdyCalendarDates): string | null => {
  window.mcal.checked.push(event.id + '>' + to.start);
  if (window.mcal.throws) throw new Error('canMove broke');
  return to.start.slice(0, 10) === '2026-12-10' ? 'Stocktake day' : null;
};

function App(): JSX.Element {
  const [events, setEvents] = useState<CalEvent[]>(EVENTS);
  const [view, setView] = useState<FdyCalendarView>('month');
  current = events;
  window.mcal.rename = (id, title) => setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, title } : e)));
  const onMove = (move: FdyCalendarMove): void => {
    window.mcal.moves.push(move);
    if (!window.mcal.apply) return;
    setEvents((prev) => applyCalendarMove(prev, move, {
      eventKey: (e) => e.id,
      withDates: (e, start, end) => ({ ...e, from: start, to: end === null ? undefined : end }),
    }));
  };
  return (
    <FdyCalendar<CalEvent> id="vm" events={events} {...ACCESSORS} today="2026-12-05" month="2026-12" movable canMove={canMove}
      view={view} onViewChange={setView} onMove={onMove} renderEvent={(e) => e.title} />
  );
}

createRoot(document.getElementById('app') as HTMLElement, {
  onUncaughtError: (err: unknown) => { const e = err as Error; window.reports.push(e.name + ': ' + e.message); },
}).render(<App />);
document.addEventListener('fdy-calendar-move', (e) => window.mcal.prevented.push(e.defaultPrevented));
window.renderRawMove('2026-12', 'month');
