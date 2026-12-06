// A Vue app on FdyCalendar for browser/calendar-wrappers.mjs. #vc is controlled (month and view bound, with a probe
// that can refuse), today 2026-12-05 and the title as content, so its DOM can be compared with #raw, which
// FreedayCalendar.render draws from the same events. #vd takes every default: no slot (the key is the content), no
// today (the browser's date), no view binding (the wrapper keeps it). window.cal is the probe the suite drives.
import { createApp, h, ref } from 'vue';
import { FdyCalendar } from '../../adapters/vue/index.js';
import { ACCESSORS, EVENTS, asRaw } from './calendar-events.js';

const month = ref('2026-12');
const view = ref('month');
const events = ref(EVENTS);
const options = ref({ weekStart: 'monday', maxPerDay: 3 });

window.cal = {
  asked: [], opened: [], days: [], refuse: false, preventDay: false,
  get month() { return month.value; },
  get view() { return view.value; },
  get events() { return events.value; },
  setEvents: (list) => { events.value = list; },
  rename: (id, title) => { events.value = events.value.map((e) => (e.id === id ? { ...e, title } : e)); },
  setOptions: (next) => { options.value = { ...options.value, ...next }; },
};
window.renderRaw = (m, v, extra) => window.FreedayCalendar.render(document.getElementById('raw'), asRaw(events.value),
  { month: m, view: v, today: '2026-12-05', ...(extra || {}) });

const app = createApp({
  setup() {
    return () => h('div', { class: 'stack' }, [
      h(FdyCalendar, {
        id: 'vc', events: events.value, ...ACCESSORS, today: '2026-12-05',
        weekStart: options.value.weekStart, maxPerDay: options.value.maxPerDay,
        month: month.value, view: view.value,
        'onUpdate:month': (m) => { window.cal.asked.push('month:' + m); if (!window.cal.refuse) month.value = m; },
        'onUpdate:view': (v) => { window.cal.asked.push('view:' + v); if (!window.cal.refuse) view.value = v; },
        onOpen: (key) => window.cal.opened.push(key),
        onDay: (r) => { window.cal.days.push(r.date); if (window.cal.preventDay) r.preventDefault(); },
      }, { event: ({ event }) => event.title }),
      h(FdyCalendar, { id: 'vd', events: events.value, ...ACCESSORS, month: '2026-12', 'data-fdy-text-today': 'This month' }),
    ]);
  },
});
app.config.errorHandler = (err) => { window.reports.push(err.name + ': ' + err.message); };
app.mount('#app');
window.renderRaw('2026-12', 'month');
