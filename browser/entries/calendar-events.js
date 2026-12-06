// The events both FdyCalendar fixtures (vue-calendar.js, react-calendar.tsx) render, in an app's own shape (id,
// from, to), with the accessors that read them, and the same events in the shape FreedayCalendar.render takes, for
// the raw calendar browser/calendar-wrappers.mjs compares the wrappers against. December 2026, Monday first:
// the 3rd holds four events (a bar and three timed ones), so with maxPerDay 3 it shows two rows and "+2 more".
export const EVENTS = [
  { id: 'cuti', title: 'Ani on leave', from: '2026-12-03', to: '2026-12-05', level: 'warning' },
  { id: 'proyek', title: 'Warehouse move', from: '2026-12-06', to: '2026-12-09', level: 'info' },
  { id: 'rapat', title: 'Standup', from: '2026-12-03T09:00', to: '2026-12-03T10:00' },
  { id: 'audit', title: 'Stock audit', from: '2026-12-03T13:30', to: '2026-12-03T15:00', level: 'danger' },
  { id: 'demo', title: 'Vendor demo', from: '2026-12-03T16:00' },
  { id: 'malam', title: 'Night shift', from: '2026-12-10T22:00', to: '2026-12-11T02:00' },
  { id: 'libur', title: 'Christmas', from: '2026-12-25', level: 'success', locked: true },
  { id: 'tahun', title: 'Year end', from: '2026-12-31', to: '2027-01-01' },
];

/** The wrapper props that read EVENTS. allDayOf is left out on purpose: its default (no time in startOf) is under test. */
export const ACCESSORS = {
  eventKey: (e) => e.id,
  startOf: (e) => e.from,
  endOf: (e) => e.to ?? null,
  levelOf: (e) => e.level ?? null,
  lockedOf: (e) => e.locked === true,
};

/** The same events as FreedayCalendar.render takes them. */
export const asRaw = (list) => list.map((e) => ({
  key: e.id, title: e.title, start: e.from, end: e.to ?? null, level: e.level ?? null, locked: e.locked === true,
}));
