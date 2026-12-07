// A Vue app on a movable FdyCalendar for browser/calendar-wrappers.mjs (calendarMoveSuite). #vm is movable, with a
// canMove that refuses the 10th ("Stocktake day") and a move handler that applies the move with applyCalendarMove;
// #rawm is FreedayCalendar.render on the same events with data-fdy-calendar-move, the markup #vm must match.
// window.mcal is the probe the suite drives.
import { createApp, h, ref } from 'vue';
import { FdyCalendar, applyCalendarMove } from '../../adapters/vue/index.js';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

const events = ref(EVENTS);
const view = ref('month');

window.mcal = {
  moves: [], checked: [], prevented: [], apply: true, throws: false,
  get events() { return events.value; },
  rename: (id, title) => { events.value = events.value.map((e) => (e.id === id ? { ...e, title } : e)); },
};
window.renderRawMove = (m, v) => window.FreedayCalendar.render(document.getElementById('rawm'), asRaw(events.value),
  { month: m, view: v, today: '2026-12-05' });

const canMove = (event, to) => {
  window.mcal.checked.push(event.id + '>' + to.start);
  if (window.mcal.throws) throw new Error('canMove broke');
  return to.start.slice(0, 10) === '2026-12-10' ? 'Stocktake day' : null;
};
const onMove = (move) => {
  window.mcal.moves.push(move);
  if (!window.mcal.apply) return;
  events.value = applyCalendarMove(events.value, move, {
    eventKey: (e) => e.id,
    withDates: (e, start, end) => ({ ...e, from: start, to: end === null ? undefined : end }),
  });
};

createApp({
  setup() {
    return () => h(FdyCalendar, {
      id: 'vm', events: events.value, ...ACCESSORS, today: '2026-12-05', month: '2026-12', movable: true, canMove,
      view: view.value, 'onUpdate:view': (v) => { view.value = v; }, onMove,
    }, { event: ({ event }) => event.title });
  },
}).mount('#app');
/* On the document, after the wrapper's own listener on the root: did anything cancel the move? */
document.addEventListener('fdy-calendar-move', (e) => window.mcal.prevented.push(e.defaultPrevented));
window.renderRawMove('2026-12', 'month');
