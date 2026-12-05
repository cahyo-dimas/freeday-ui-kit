// Freeday, event calendar layout (pure, zero dependencies).
//
// One month of events as data: the weeks, the visible rows of each day, where a multi-date event runs as a bar,
// and what hides behind "+N more". Every stack renders from this, and FdyCalendarLayout (C#) mirrors it on the
// same fixtures (test/fixtures/calendar). Dates are day numbers from Date.UTC, never local Date objects, so the
// browser's zone, the server's zone and daylight saving time cannot move an event (spec 2026-12-05 §3).
//
// tokens/build.mjs turns this module into src/freeday-calendar-layout.js for the raw enhancer by deleting the
// `export ` keywords. Keep it plain script apart from them: no import, no export list, no top-level await.

export const DAY_MS = 86400000;
const DATE_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const WALL_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.([0-9]{1,9}))?)?$/;
const ZONE_RE = /T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})$/i;
const MONTH_RE = /^([0-9]{4})-([0-9]{2})$/;

/* The day number of a calendar date, or null when it is not a real date (2026-02-30, year below 1000). */
function dayOf(y, m, d) {
  if (y < 1000 || m < 1 || m > 12 || d < 1) return null;
  const t = Date.UTC(y, m - 1, d);
  const c = new Date(t);
  if (c.getUTCFullYear() !== y || c.getUTCMonth() !== m - 1 || c.getUTCDate() !== d) return null;
  return t / DAY_MS;
}

function pad(n, width) {
  let s = String(n);
  while (s.length < width) s = '0' + s;
  return s;
}

/** A day number as YYYY-MM-DD. */
export function isoOf(day) {
  const c = new Date(day * DAY_MS);
  return pad(c.getUTCFullYear(), 4) + '-' + pad(c.getUTCMonth() + 1, 2) + '-' + pad(c.getUTCDate(), 2);
}

/** YYYY-MM-DD as a day number, or null. */
export function dayNumber(iso) {
  const m = typeof iso === 'string' ? DATE_RE.exec(iso) : null;
  return m ? dayOf(Number(m[1]), Number(m[2]), Number(m[3])) : null;
}

const cmpKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byMulti = (a, b) => (a.startDay - b.startDay)
  || ((b.lastDay - b.startDay) - (a.lastDay - a.startDay))
  || (Number(b.allDay) - Number(a.allDay))
  || (a.at - b.at)
  || cmpKey(a.key, b.key);
const bySingle = (a, b) => (Number(b.allDay) - Number(a.allDay)) || (a.at - b.at) || cmpKey(a.key, b.key);
const byAt = (a, b) => (a.at - b.at) || cmpKey(a.key, b.key);

/* The reasons below are double-quoted on purpose: test/docs.test.mjs reads every single-quoted literal in the
   generated src/freeday-calendar-layout.js as possible UI text, and these go to a developer's console only. */
function refuse(key, field, value, why) {
  return new TypeError(`calendar: event "${key}" ${field} ${JSON.stringify(value)} ${why}`);
}

function readDay(key, field, value) {
  if (typeof value !== 'string') throw refuse(key, field, value, "must be a string.");
  if (value.indexOf('T') !== -1) throw refuse(key, field, value, "is not a date: an all-day event takes YYYY-MM-DD, without a time.");
  const day = dayNumber(value);
  if (day === null) throw refuse(key, field, value, "is not a valid YYYY-MM-DD date.");
  return day;
}

function readWall(key, field, value) {
  if (typeof value !== 'string') throw refuse(key, field, value, "must be a string.");
  if (ZONE_RE.test(value)) throw refuse(key, field, value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
  if (DATE_RE.test(value)) throw refuse(key, field, value, "has no time: a timed event takes YYYY-MM-DDTHH:mm.");
  const m = WALL_RE.exec(value);
  const day = m ? dayOf(Number(m[1]), Number(m[2]), Number(m[3])) : null;
  const h = m ? Number(m[4]) : 0;
  const min = m ? Number(m[5]) : 0;
  const s = m && m[6] ? Number(m[6]) : 0;
  if (day === null || h > 23 || min > 59 || s > 59) throw refuse(key, field, value, "is not a valid YYYY-MM-DDTHH:mm time.");
  const ms = m[7] ? Number((m[7] + '00').slice(0, 3)) : 0;
  return day * DAY_MS + h * 3600000 + min * 60000 + s * 1000 + ms;
}

/* One entry as numbers: the first and last date it covers, and its start instant for ordering. */
function readEntry(e) {
  const key = e && e.key;
  if (typeof key !== 'string' || key === '') throw new TypeError('calendar: every event needs a non-empty string key.');
  const end = e.end == null ? null : e.end;
  if (e.allDay) {
    const startDay = readDay(key, 'start', e.start);
    const lastDay = end === null ? startDay : readDay(key, 'end', end);
    if (lastDay < startDay) throw new TypeError(`calendar: event "${key}" ends (${end}) before it starts (${e.start}).`);
    return { key, allDay: true, startDay, lastDay, at: startDay * DAY_MS };
  }
  const at = readWall(key, 'start', e.start);
  const endAt = end === null ? at : readWall(key, 'end', end);
  if (endAt < at) throw new TypeError(`calendar: event "${key}" ends (${end}) before it starts (${e.start}).`);
  const startDay = Math.floor(at / DAY_MS);
  return { key, allDay: false, startDay, lastDay: endAt === at ? startDay : Math.floor((endAt - 1) / DAY_MS), at };
}

function readAll(entries) {
  if (!Array.isArray(entries)) throw new TypeError('calendar: events must be an array.');
  const seen = new Set();
  return entries.map((e) => {
    const item = readEntry(e);
    if (seen.has(item.key)) throw new TypeError(`calendar: two events share the key "${item.key}".`);
    seen.add(item.key);
    return item;
  });
}

/* The events covering day d in the Agenda's order: all-day and continuing first, then timed ones that start on d. */
function dayOrder(items, d) {
  const on = items.filter((x) => x.startDay <= d && x.lastDay >= d);
  const early = on.filter((x) => x.allDay || x.startDay < d).sort(byAt);
  const timed = on.filter((x) => !x.allDay && x.startDay === d).sort(byAt);
  return early.concat(timed);
}

function layoutWeek(items, ws, first, last, today, max) {
  const we = ws + 6;
  const covering = items.filter((x) => x.startDay <= we && x.lastDay >= ws);
  const multi = covering.filter((x) => x.lastDay > x.startDay).sort(byMulti);
  const single = covering.filter((x) => x.lastDay === x.startDay).sort(bySingle);
  const lanes = [[], [], [], [], [], [], []];
  const free = (c0, c1, lane) => {
    for (let c = c0; c <= c1; c++) if (lanes[c][lane] !== undefined) return false;
    return true;
  };
  const placed = [];
  for (const x of multi) {
    const c0 = Math.max(x.startDay, ws) - ws;
    const c1 = Math.min(x.lastDay, we) - ws;
    let lane = 0;
    while (!free(c0, c1, lane)) lane++;
    for (let c = c0; c <= c1; c++) lanes[c][lane] = x;
    placed.push({ item: x, c0, c1, lane });
  }
  for (const x of single) {
    const c = x.startDay - ws;
    let lane = 0;
    while (lanes[c][lane] !== undefined) lane++;
    lanes[c][lane] = x;
    placed.push({ item: x, c0: c, c1: c, lane });
  }
  /* A day whose highest used lane fits shows every lane; otherwise one row goes to "+N more". */
  const visible = lanes.map((col) => (col.length <= max ? col.length : max - 1));
  const rows = visible.map((n) => {
    const r = [];
    for (let i = 0; i < n; i++) r.push({ kind: 'spacer' });
    return r;
  });
  for (const p of placed) {
    let c = p.c0;
    while (c <= p.c1) {
      if (p.lane >= visible[c]) { c++; continue; }
      let end = c;
      while (end + 1 <= p.c1 && p.lane < visible[end + 1]) end++;
      rows[c][p.lane] = {
        kind: 'event', key: p.item.key, span: end - c + 1,
        continuesBefore: p.item.startDay < ws + c, continuesAfter: p.item.lastDay > ws + end,
      };
      c = end + 1;
    }
  }
  const days = [];
  for (let c = 0; c < 7; c++) {
    const d = ws + c;
    const hidden = [];
    for (let lane = visible[c]; lane < lanes[c].length; lane++) if (lanes[c][lane] !== undefined) hidden.push(lanes[c][lane].key);
    days.push({
      date: isoOf(d), inMonth: d >= first && d <= last, today: d === today,
      rows: rows[c], hidden, all: dayOrder(covering, d).map((x) => x.key),
    });
  }
  return { days };
}

/**
 * The weeks of one month, laid out. See calendar-layout.d.ts for the shapes.
 * @throws {TypeError} for an event that does not parse (the message names its key)
 * @throws {RangeError} for a malformed month or today, a weekStart other than monday/sunday, or maxPerDay below 2
 */
export function layoutMonth(entries, opts) {
  const m = MONTH_RE.exec(opts && typeof opts.month === 'string' ? opts.month : '');
  const first = m ? dayOf(Number(m[1]), Number(m[2]), 1) : null;
  if (first === null) throw new RangeError(`layoutMonth: month must be YYYY-MM, got ${JSON.stringify(opts && opts.month)}.`);
  if (opts.weekStart !== 'monday' && opts.weekStart !== 'sunday') throw new RangeError(`layoutMonth: weekStart must be monday or sunday, got ${JSON.stringify(opts.weekStart)}.`);
  if (!Number.isInteger(opts.maxPerDay) || opts.maxPerDay < 2) throw new RangeError(`layoutMonth: maxPerDay must be an integer of at least 2, got ${JSON.stringify(opts.maxPerDay)}.`);
  let today = null;
  if (opts.today != null) {
    today = dayNumber(opts.today);
    if (today === null) throw new RangeError(`layoutMonth: today must be YYYY-MM-DD, got ${JSON.stringify(opts.today)}.`);
  }
  const items = readAll(entries);
  const last = Date.UTC(Number(m[1]), Number(m[2]), 1) / DAY_MS - 1;
  const lead = (d) => {
    const wd = new Date(d * DAY_MS).getUTCDay();
    return opts.weekStart === 'monday' ? (wd + 6) % 7 : wd;
  };
  const weeks = [];
  for (let ws = first - lead(first); ws <= last + 6 - lead(last); ws += 7) {
    weeks.push(layoutWeek(items, ws, first, last, today, opts.maxPerDay));
  }
  return { weeks };
}

/**
 * Every date from `from` to `to` (inclusive) that has events, with each event's part of its run.
 * @throws {TypeError} for an event that does not parse
 * @throws {RangeError} for a malformed bound or `to` before `from`
 */
export function agendaDays(entries, opts) {
  const from = dayNumber(opts && opts.from);
  const to = dayNumber(opts && opts.to);
  if (from === null || to === null || to < from) throw new RangeError(`agendaDays: from and to must be YYYY-MM-DD with from <= to, got ${JSON.stringify(opts)}.`);
  const items = readAll(entries);
  const out = [];
  for (let d = from; d <= to; d++) {
    const list = dayOrder(items, d);
    if (list.length === 0) continue;
    out.push({ date: isoOf(d), items: list.map((x) => ({ key: x.key, part: d - x.startDay + 1, parts: x.lastDay - x.startDay + 1 })) });
  }
  return out;
}
