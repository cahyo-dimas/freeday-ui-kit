// Freeday, activity timeline layout (pure, zero dependencies).
//
// The events of a feed grouped by day: days newest first, events newest first inside a day, equal times in input
// order. Every stack renders from this, and FdyTimelineLayout (C#, 4.6.0) mirrors it on the same fixtures
// (test/fixtures/timeline). Times are wall-clock strings read with Date.UTC, never local Date objects, so the
// browser's zone, the server's zone and daylight saving time cannot move an event (spec 2026-12-15 §4.1).
//
// tokens/build.mjs turns this module into src/freeday-timeline-layout.js for the raw enhancer by deleting the
// `export ` keywords. Keep it plain script apart from them: no import, no export list, no top-level await.

const WALL_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.([0-9]{1,9}))?)?$/;
const ZONE_RE = /T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})$/i;
const TIMELINE_LEVELS = ['success', 'warning', 'danger', 'muted'];

/* The reasons below are template literals on purpose: test/docs.test.mjs reads every single-quoted literal in the
   generated src/freeday-timeline-layout.js as possible UI text, and these go to a developer's console only. */
function refuse(key, field, value, why) {
  return new TypeError(`timeline: event ${JSON.stringify(key)} ${field} ${JSON.stringify(value)} ${why}`);
}

/* An event's at as milliseconds since 1970 on the wall clock. */
function readAt(key, value) {
  if (typeof value !== `string`) throw refuse(key, `at`, value, `must be a string.`);
  if (ZONE_RE.test(value)) throw refuse(key, `at`, value, `carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).`);
  const m = WALL_RE.exec(value);
  if (m === null) throw refuse(key, `at`, value, `is not YYYY-MM-DDTHH:mm (seconds and a fraction are allowed).`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4]);
  const min = Number(m[5]);
  const s = m[6] ? Number(m[6]) : 0;
  const ms = m[7] ? Number((m[7] + `00`).slice(0, 3)) : 0;
  const t = Date.UTC(y, mo - 1, d, h, min, s, ms);
  const c = new Date(t);
  if (y < 1000 || h > 23 || min > 59 || s > 59
    || c.getUTCFullYear() !== y || c.getUTCMonth() !== mo - 1 || c.getUTCDate() !== d) {
    throw refuse(key, `at`, value, `is not a real date and time.`);
  }
  return t;
}

/* Every event checked, in input order, with its time and its index for the stable sort. */
function readAll(events) {
  if (!Array.isArray(events)) throw new TypeError(`timeline: events must be an array, got ${JSON.stringify(events)}.`);
  const seen = new Set();
  return events.map((event, index) => {
    if (event === null || typeof event !== `object`) throw new TypeError(`timeline: event ${index} must be an object.`);
    const key = event.key;
    if (typeof key !== `string` || key === ``) throw new TypeError(`timeline: event ${index} needs a non-empty string key, got ${JSON.stringify(key)}.`);
    if (seen.has(key)) throw new TypeError(`timeline: event ${JSON.stringify(key)} appears twice; every key must be unique.`);
    seen.add(key);
    const at = readAt(key, event.at);
    if (typeof event.type !== `string` || event.type === ``) throw refuse(key, `type`, event.type, `must be a non-empty string.`);
    if (typeof event.title !== `string`) throw refuse(key, `title`, event.title, `must be a string.`);
    if (event.text != null && typeof event.text !== `string`) throw refuse(key, `text`, event.text, `must be a string or null.`);
    if (event.level != null && TIMELINE_LEVELS.indexOf(event.level) === -1) {
      throw new RangeError(`timeline: event ${JSON.stringify(key)} level ${JSON.stringify(event.level)} is not success, warning, danger, muted or null.`);
    }
    return { event, at, day: event.at.slice(0, 10), index };
  });
}

/** The events grouped by day: days newest first, events newest first inside a day, equal times in input order.
 *  Returns the caller's own objects. Throws TypeError or RangeError naming the event that breaks the contract. */
export function groupByDay(events) {
  const rows = readAll(events).sort((a, b) => (b.at - a.at) || (a.index - b.index));
  const days = [];
  for (const row of rows) {
    const last = days.length === 0 ? null : days[days.length - 1];
    if (last !== null && last.date === row.day) last.events.push(row.event);
    else days.push({ date: row.day, events: [row.event] });
  }
  return days;
}
