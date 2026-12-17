/* Freeday, event calendar (optional, zero-dependency; spec docs/superpowers/specs/2026-12-05-event-calendar-design.md).
 *
 * FreedayCalendar.render(el, events, opts) draws a month or an agenda from the layout core
 * (window.FreedayCalendarLayout, generated from adapters/core/calendar-layout.js). init(el) adds behaviour to markup
 * any stack drew: it fills every kit string (title, weekday names, date labels, "+N more", times, parts, phone dots)
 * and drives the keyboard grid, the day panel, navigation and opening an event. The kit never changes events: an app
 * that loads per month listens to fdy-calendar-navigate and calls render again.
 *
 * Dates are YYYY-MM-DD strings handled as day numbers, and times are formatted from dates built in UTC with
 * timeZone 'utc', so the browser's zone never moves anything. The one exception is the default "today", which is the
 * viewer's own date on purpose.
 *
 * With data-fdy-calendar-move on the root (3.39.0, spec §8) an event can be moved to another date: dragged in the
 * Month view, or lifted with its Move button and steered with the arrow keys and taps. The kit reports the move
 * (fdy-calendar-lift, fdy-calendar-move-check, fdy-calendar-move) and changes no data: the app applies it and renders.
 *
 * Needs freeday-popover.js (the day panel) and, for render and for rescheduling, freeday-calendar-layout.js.
 * Exposes window.FreedayCalendar { render, init, initAll, openDay, closeDay }.
 */
(function () {
  'use strict';

  /* User-facing strings. English by default; every one overridable on the calendar root with
   * data-fdy-text-<key> (kebab-case), so an app in another language never forks this file. */
  var TEXT = {
    previous: 'Previous month',
    next: 'Next month',
    today: 'Today',
    views: 'View',
    month: 'Month',
    agenda: 'Agenda',
    more: '+{count} more',
    dateOne: '{date}, 1 event',
    dateMany: '{date}, {count} events',
    part: 'Day {part} of {parts}',
    empty: 'No events this month',
    move: 'Move',
    moveLabel: 'Move {event}',
    lifted: '{event} lifted. Arrow keys pick a date, Enter drops, Escape cancels.',
    target: 'To {date}',
    targetRefused: 'To {date}: {reason}',
    checking: 'Checking',
    moved: '{event} moved to {date}',
    notMoved: '{event} was not moved',
    cancelled: 'Move cancelled',
    checkFailed: 'Could not check where {event} can go'
  };
  /* Kebab-cased for the lookup, see the note in freeday-upload.js. */
  function textAttr(root, key) {
    if (!root || !root.getAttribute) return null;
    var kebab = root.getAttribute('data-fdy-text-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    return kebab != null && kebab !== '' ? kebab : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key, vars) {
    var custom = textAttr(root, key);
    var s = custom != null && custom !== '' ? custom : TEXT[key];
    for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  var ROOT = '[data-fdy-calendar]';
  var PHONE = '(max-width: 599.98px)';
  var LEVELS = ['success', 'warning', 'danger', 'info'];
  var DAY_MS = 86400000;
  /* Dates are written in the nearest `lang`, read at every paint; a page or region that switches `lang` has every
     calendar painted again (the observer at the end), so an app that changes language without reloading does nothing
     else. */
  var FORMATS = {
    title: { month: 'long', year: 'numeric', timeZone: 'utc' },
    full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'utc' },
    weekdayShort: { weekday: 'short', timeZone: 'utc' },
    weekdayLong: { weekday: 'long', timeZone: 'utc' },
    time: { hour: '2-digit', minute: '2-digit', timeZone: 'utc' }
  };
  var formatters = {};
  function fmt(root, name) {
    var host = root.closest('[lang]');
    var locale = host !== null && host.getAttribute('lang') !== '' ? host.getAttribute('lang') : 'en';
    var key = locale + ' ' + name;
    if (!Object.prototype.hasOwnProperty.call(formatters, key)) formatters[key] = new Intl.DateTimeFormat(locale, FORMATS[name]);
    return formatters[key];
  }
  var MONDAY = Date.UTC(2024, 0, 1) / DAY_MS; // a known Monday
  /* Rescheduling (spec §8). WAIT_MS bounds two waits: a Move from Agenda for the render that draws Month, and a drop
     for the app's render (freeday-sortable.js waits FOCUS_WAIT_MS, the same 2s, for its moved item). */
  var MOVE = 'data-fdy-calendar-move';
  var WAIT_MS = 2000;
  /* The drag (spec §8). SLOP_PX and HOLD_MS are freeday-sortable.js's values, so a drag starts the same way in every
     kit list: past 6px of travel with a mouse or pen, after a 250ms hold with a finger. FLIP_MS is how long a drag
     rests on Previous or Next before the month changes. */
  var SLOP_PX = 6;
  var HOLD_MS = 250;
  var FLIP_MS = 700;
  var MARKS = ['is-drop-target', 'is-drop-refused', 'is-drop-checking'];

  var state = new WeakMap();
  var store = new WeakMap();
  var seq = 0;

  function need(name) {
    var api = window[name];
    if (!api) throw new TypeError('FreedayCalendar needs ' + name + ': load freeday.js, or freeday-calendar-layout.js and freeday-popover.js.');
    return api;
  }
  function q(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
  function dayNum(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS; }
  function isoDay(n) { var c = new Date(n * DAY_MS); return pad(c.getUTCFullYear(), 4) + '-' + pad(c.getUTCMonth() + 1, 2) + '-' + pad(c.getUTCDate(), 2); }
  function utc(iso) { return new Date(dayNum(iso) * DAY_MS); }
  function addMonths(month, n) {
    var c = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1));
    return pad(c.getUTCFullYear(), 4) + '-' + pad(c.getUTCMonth() + 1, 2);
  }
  function lastOfMonth(month) { return isoDay(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 1) / DAY_MS - 1); }
  /* The viewer's own date: the only place the browser's zone is read, deliberately. */
  function localToday() { var d = new Date(); return pad(d.getFullYear(), 4) + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
  function setText(node, s) { if (node.textContent !== s) node.textContent = s; }
  function setAttr(node, name, value) { if (node.getAttribute(name) !== value) node.setAttribute(name, value); }
  function esc(v) { return CSS.escape(v); }
  function ensureId(node) { if (!node.id) node.id = 'fdy-calendar-' + (++seq); return node.id; }
  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }
  function chevron(points) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    var path = document.createElementNS(NS, 'polyline');
    path.setAttribute('points', points);
    svg.appendChild(path);
    return svg;
  }

  /* ---------- render: markup from the layout core ---------- */

  function eventItem(ev, o, tabbable) {
    var level = ev.level == null ? null : ev.level;
    if (level !== null && LEVELS.indexOf(level) === -1) throw new TypeError('FreedayCalendar.render: event "' + ev.key + '" has level ' + JSON.stringify(level) + '; use success, warning, danger, info or none.');
    var allDay = ev.allDay == null ? String(ev.start).indexOf('T') === -1 : !!ev.allDay;
    var li = el('li', 'fdy-calendar__event' + (level ? ' fdy-calendar__event--' + level : ''), { 'data-key': ev.key });
    if (allDay) li.setAttribute('data-all-day', '');
    if (ev.locked) li.setAttribute('data-locked', '');
    var btn = el('button', 'fdy-calendar__open', { type: 'button' });
    if (!tabbable) btn.setAttribute('tabindex', '-1');
    if (!allDay) btn.appendChild(el('time', 'fdy-calendar__time', { datetime: String(ev.start).slice(11, 16) }));
    var label = el('span', 'fdy-calendar__label');
    if (o.renderEvent) o.renderEvent(ev, label);
    else label.textContent = ev.title == null ? ev.key : String(ev.title);
    btn.appendChild(label);
    li.appendChild(btn);
    /* A movable calendar (spec §5): the dates as given, and in the panel and the agenda (the places Tab reaches) a Move
       button after __open, rendered empty, unless the event is locked. */
    if (o.movable) {
      li.setAttribute('data-start', String(ev.start));
      if (ev.end != null) li.setAttribute('data-end', String(ev.end));
      if (tabbable && !ev.locked) li.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-btn--sm fdy-calendar__move', { type: 'button' }));
    }
    return li;
  }

  function toolbar(view) {
    var bar = el('div', 'fdy-calendar__toolbar');
    bar.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__prev', { type: 'button' }));
    bar.appendChild(el('button', 'fdy-btn fdy-calendar__today', { type: 'button' }));
    bar.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-btn--icon fdy-calendar__next', { type: 'button' }));
    bar.appendChild(el('h2', 'fdy-calendar__title'));
    var views = el('div', 'fdy-btn-group fdy-calendar__views', { role: 'group' });
    ['month', 'agenda'].forEach(function (v) {
      views.appendChild(el('button', 'fdy-btn', { type: 'button', 'data-view': v, 'aria-pressed': String(v === view) }));
    });
    bar.appendChild(views);
    return bar;
  }

  function monthView(result, byKey, o) {
    var grid = el('div', 'fdy-calendar__month', { role: 'grid' });
    var head = el('div', 'fdy-calendar__weekdays', { role: 'row' });
    (o.weekStart === 'monday' ? [1, 2, 3, 4, 5, 6, 7] : [7, 1, 2, 3, 4, 5, 6]).forEach(function (w) {
      head.appendChild(el('div', 'fdy-calendar__weekday', { role: 'columnheader', 'data-weekday': String(w) }));
    });
    grid.appendChild(head);
    result.weeks.forEach(function (week) {
      var row = el('div', 'fdy-calendar__week', { role: 'row' });
      week.days.forEach(function (day) {
        var cell = el('div', 'fdy-calendar__day', { role: 'gridcell', 'data-date': day.date });
        if (!day.inMonth) cell.setAttribute('data-outside', '');
        if (day.today) cell.setAttribute('data-today', '');
        var date = el('button', 'fdy-calendar__date', { type: 'button', tabindex: '-1', 'data-count': String(day.all.length) });
        date.textContent = String(+day.date.slice(8, 10));
        cell.appendChild(date);
        var rows = el('ul', 'fdy-calendar__rows');
        day.rows.forEach(function (r) {
          if (r.kind === 'spacer') { rows.appendChild(el('li', 'fdy-calendar__spacer', { 'aria-hidden': 'true' })); return; }
          var li = eventItem(byKey[r.key], o, false);
          if (r.span > 1) { li.setAttribute('data-span', String(r.span)); li.style.setProperty('--fdy-calendar-span', String(r.span)); }
          if (r.continuesBefore) li.setAttribute('data-continues-before', '');
          if (r.continuesAfter) li.setAttribute('data-continues-after', '');
          rows.appendChild(li);
        });
        cell.appendChild(rows);
        if (day.hidden.length > 0) cell.appendChild(el('button', 'fdy-calendar__more', { type: 'button', tabindex: '-1', 'data-count': String(day.hidden.length) }));
        cell.appendChild(el('span', 'fdy-calendar__dots', { 'aria-hidden': 'true' }));
        if (day.all.length > 0) {
          var panel = el('div', 'fdy-popover fdy-calendar__panel', { role: 'dialog', hidden: '' });
          panel.appendChild(el('h3', 'fdy-calendar__panel-title'));
          var list = el('ul', 'fdy-calendar__list');
          day.all.forEach(function (k) { list.appendChild(eventItem(byKey[k], o, true)); });
          panel.appendChild(list);
          cell.appendChild(panel);
        }
        row.appendChild(cell);
      });
      grid.appendChild(row);
    });
    return grid;
  }

  function agendaView(days, byKey, o) {
    var wrap = el('div', 'fdy-calendar__agenda');
    if (days.length === 0) {
      var st = el('div', 'fdy-state fdy-calendar__empty');
      st.appendChild(el('p', 'fdy-state__title'));
      wrap.appendChild(st);
      return wrap;
    }
    days.forEach(function (d) {
      var sec = el('section', 'fdy-calendar__agenda-day', { 'data-date': d.date });
      sec.appendChild(el('h3', 'fdy-calendar__agenda-date'));
      var list = el('ul', 'fdy-calendar__list');
      d.items.forEach(function (it) {
        var li = eventItem(byKey[it.key], o, true);
        if (it.parts > 1) {
          li.setAttribute('data-part', String(it.part));
          li.setAttribute('data-parts', String(it.parts));
          li.querySelector('.fdy-calendar__open').appendChild(el('span', 'fdy-calendar__part'));
        }
        list.appendChild(li);
      });
      sec.appendChild(list);
      wrap.appendChild(sec);
    });
    return wrap;
  }

  function render(root, events, opts) {
    if (!root || root.nodeType !== 1) throw new TypeError('FreedayCalendar.render: el must be an element.');
    if (!Array.isArray(events)) throw new TypeError('FreedayCalendar.render: events must be an array.');
    if (!opts || typeof opts.month !== 'string') throw new TypeError('FreedayCalendar.render: opts.month (YYYY-MM) is required.');
    var o = {
      month: opts.month,
      view: opts.view == null ? 'month' : opts.view,
      weekStart: opts.weekStart == null ? 'monday' : opts.weekStart,
      maxPerDay: opts.maxPerDay == null ? 3 : opts.maxPerDay,
      today: opts.today == null ? localToday() : opts.today,
      renderEvent: typeof opts.renderEvent === 'function' ? opts.renderEvent : null,
      /* The opt-in is the root's attribute (spec §8), put there before the first render; render never removes it. */
      movable: root.hasAttribute(MOVE)
    };
    if (o.view !== 'month' && o.view !== 'agenda') throw new RangeError('FreedayCalendar.render: view must be month or agenda, got ' + JSON.stringify(o.view) + '.');
    var layout = need('FreedayCalendarLayout');
    need('FreedayPopover');
    var byKey = Object.create(null);
    var entries = events.map(function (e) {
      byKey[e.key] = e;
      return { key: e.key, start: e.start, end: e.end == null ? null : e.end, allDay: e.allDay == null ? String(e.start).indexOf('T') === -1 : !!e.allDay };
    });
    /* Everything that can throw runs before the old content is touched. The month layout runs in every view, so
       a bad month, weekStart, maxPerDay or today throws here and not from a later click. */
    var laid = layout.layoutMonth(entries, { month: o.month, weekStart: o.weekStart, maxPerDay: o.maxPerDay, today: o.today });
    var body = o.view === 'month'
      ? monthView(laid, byKey, o)
      : agendaView(layout.agendaDays(entries, { from: o.month + '-01', to: lastOfMonth(o.month) }), byKey, o);
    var bar = toolbar(o.view);
    var mark = markOf(document.activeElement, root);
    var s = state.get(root);
    if (s && s.open) hideDay(root);
    root.classList.add('fdy-calendar');
    root.setAttribute('data-fdy-calendar', '');
    root.setAttribute('data-month', o.month);
    root.setAttribute('data-view', o.view);
    root.setAttribute('data-today', o.today);
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(bar);
    root.appendChild(body);
    store.set(root, { events: events, opts: o, todayGiven: opts.today != null });
    init(root);
    paint(root);
    /* A keyboard step into another month already chose where focus goes; the old mark must not undo it. */
    if (!applyPending(root) && mark) restoreFocus(root, mark);
    settle(root);
  }

  /* ---------- paint: every kit string, idempotent (writes only what differs) ---------- */

  function dateLabel(root, iso, count) {
    var date = fmt(root, 'full').format(utc(iso));
    if (count === 0) return date;
    return count === 1 ? textOf(root, 'dateOne', { date: date }) : textOf(root, 'dateMany', { date: date, count: String(count) });
  }

  function paint(root) {
    var month = root.getAttribute('data-month');
    var title = root.querySelector('.fdy-calendar__title');
    if (title && month) { ensureId(title); setText(title, fmt(root, 'title').format(utc(month + '-01'))); }
    q(root, '.fdy-calendar__prev').forEach(function (b) { setAttr(b, 'aria-label', textOf(root, 'previous')); if (!b.firstChild) b.appendChild(chevron('15 18 9 12 15 6')); });
    q(root, '.fdy-calendar__next').forEach(function (b) { setAttr(b, 'aria-label', textOf(root, 'next')); if (!b.firstChild) b.appendChild(chevron('9 18 15 12 9 6')); });
    q(root, '.fdy-calendar__today').forEach(function (b) { setText(b, textOf(root, 'today')); });
    q(root, '.fdy-calendar__views').forEach(function (g) { setAttr(g, 'aria-label', textOf(root, 'views')); });
    q(root, '.fdy-calendar__views [data-view]').forEach(function (b) {
      var v = b.getAttribute('data-view');
      setText(b, textOf(root, v === 'agenda' ? 'agenda' : 'month'));
      setAttr(b, 'aria-pressed', String(v === root.getAttribute('data-view')));
    });
    q(root, '.fdy-calendar__month').forEach(function (g) { if (title) setAttr(g, 'aria-labelledby', title.id); });
    q(root, '.fdy-calendar__weekdays [data-weekday]').forEach(function (h) {
      var d = new Date((MONDAY + (+h.getAttribute('data-weekday')) - 1) * DAY_MS);
      var abbr = h.querySelector('abbr');
      if (!abbr) { abbr = document.createElement('abbr'); h.appendChild(abbr); }
      setAttr(abbr, 'title', fmt(root, 'weekdayLong').format(d));
      setText(abbr, fmt(root, 'weekdayShort').format(d));
    });
    q(root, '.fdy-calendar__rows .fdy-calendar__event[data-span]').forEach(function (li) {
      var span = li.getAttribute('data-span');
      if (li.style.getPropertyValue('--fdy-calendar-span') !== span) li.style.setProperty('--fdy-calendar-span', span);
    });
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) {
      var iso = cell.getAttribute('data-date');
      var btn = cell.querySelector('.fdy-calendar__date');
      if (btn) {
        setAttr(btn, 'aria-label', dateLabel(root, iso, +(btn.getAttribute('data-count') || 0)));
        if (cell.hasAttribute('data-today')) setAttr(btn, 'aria-current', 'date');
        else if (btn.hasAttribute('aria-current')) btn.removeAttribute('aria-current');
      }
      var more = cell.querySelector('.fdy-calendar__more');
      if (more) setText(more, textOf(root, 'more', { count: more.getAttribute('data-count') || '0' }));
      var panel = cell.querySelector('.fdy-calendar__panel');
      if (panel) {
        var pt = panel.querySelector('.fdy-calendar__panel-title');
        if (pt) { setAttr(panel, 'aria-labelledby', ensureId(pt)); setText(pt, fmt(root, 'full').format(utc(iso))); }
      }
      var dots = cell.querySelector('.fdy-calendar__dots');
      if (dots) {
        var want = q(cell, '.fdy-calendar__panel [data-key]').slice(0, 3).map(function (li) {
          for (var i = 0; i < LEVELS.length; i++) if (li.classList.contains('fdy-calendar__event--' + LEVELS[i])) return 'fdy-calendar__dot fdy-calendar__dot--' + LEVELS[i];
          return 'fdy-calendar__dot';
        });
        var have = q(dots, '.fdy-calendar__dot').map(function (d) { return d.className; });
        if (want.join('|') !== have.join('|')) {
          while (dots.firstChild) dots.removeChild(dots.firstChild);
          want.forEach(function (cls) { dots.appendChild(el('span', cls)); });
        }
      }
    });
    q(root, '.fdy-calendar__agenda-day[data-date]').forEach(function (sec) {
      var h = sec.querySelector('.fdy-calendar__agenda-date');
      if (h) setText(h, fmt(root, 'full').format(utc(sec.getAttribute('data-date'))));
    });
    q(root, '.fdy-calendar__time[datetime]').forEach(function (t) {
      var v = t.getAttribute('datetime');
      setText(t, fmt(root, 'time').format(new Date(Date.UTC(2000, 0, 1, +v.slice(0, 2), +v.slice(3, 5)))));
    });
    q(root, '[data-parts] .fdy-calendar__part').forEach(function (p) {
      var li = p.closest('[data-parts]');
      setText(p, textOf(root, 'part', { part: li.getAttribute('data-part'), parts: li.getAttribute('data-parts') }));
    });
    q(root, '.fdy-calendar__empty .fdy-state__title').forEach(function (t) { setText(t, textOf(root, 'empty')); });
    q(root, '.fdy-calendar__move').forEach(function (b) {
      var li = b.closest('.fdy-calendar__event');
      setText(b, textOf(root, 'move'));
      setAttr(b, 'aria-label', textOf(root, 'moveLabel', { event: li !== null ? labelOf(li) : '' }));
    });
    rove(root);
  }

  /* One date button holds tabindex 0: the active date, else today in this month, else the month's first date. */
  function rove(root) {
    var dates = q(root, '.fdy-calendar__day[data-date] .fdy-calendar__date');
    if (dates.length === 0) return;
    var s = state.get(root);
    var pick = null;
    if (s && s.active) pick = root.querySelector('.fdy-calendar__day[data-date="' + esc(s.active) + '"] .fdy-calendar__date');
    if (!pick) pick = root.querySelector('.fdy-calendar__day[data-today]:not([data-outside]) .fdy-calendar__date');
    if (!pick) pick = root.querySelector('.fdy-calendar__day:not([data-outside]) .fdy-calendar__date');
    dates.forEach(function (b) { setAttr(b, 'tabindex', b === pick ? '0' : '-1'); });
  }

  /* ---------- focus by identity across renders ---------- */

  var CONTROLS = ['.fdy-calendar__prev', '.fdy-calendar__next', '.fdy-calendar__today'];

  function markOf(node, root) {
    if (!node || node === document.body || !root.contains(node)) return null;
    var view = node.closest('.fdy-calendar__views [data-view]');
    if (view) return { control: '.fdy-calendar__views [data-view="' + esc(view.getAttribute('data-view')) + '"]' };
    for (var i = 0; i < CONTROLS.length; i++) if (node.closest(CONTROLS[i])) return { control: CONTROLS[i] };
    var dated = node.closest('[data-date]');
    var li = node.closest('.fdy-calendar__event[data-key]');
    var inPanel = !!node.closest('.fdy-calendar__panel');
    return { key: li && !inPanel ? li.getAttribute('data-key') : null, date: dated ? dated.getAttribute('data-date') : null };
  }

  /* Focus the kit itself asks for: its focusin must not count as the user moving on (see wire). */
  function kitFocus(root, node) {
    var s = state.get(root);
    s.kitFocusing = true;
    try { node.focus(); } finally { s.kitFocusing = false; }
  }

  /* Make a date the active one and focus its button: the kit's own focus, never read as the user moving on. */
  function focusDateBtn(root, iso, btn) {
    state.get(root).active = iso;
    rove(root);
    kitFocus(root, btn);
  }

  function restoreFocus(root, mark) {
    var target = null;
    if (mark.control) target = root.querySelector(mark.control);
    if (!target && mark.key) {
      var li = root.querySelector('.fdy-calendar__agenda .fdy-calendar__event[data-key="' + esc(mark.key) + '"], .fdy-calendar__rows .fdy-calendar__event[data-key="' + esc(mark.key) + '"]');
      if (li) target = li.querySelector('.fdy-calendar__open');
    }
    if (!target && mark.date) target = root.querySelector('.fdy-calendar__day[data-date="' + esc(mark.date) + '"] .fdy-calendar__date');
    if (!target) target = root.querySelector('.fdy-calendar__date[tabindex="0"]') || root.querySelector('.fdy-calendar__open');
    if (target) kitFocus(root, target);
  }

  /* Focus the date a keyboard step asked for once a render shows it. True when it did. */
  function applyPending(root) {
    var s = state.get(root);
    if (!s || !s.pending) return false;
    var btn = root.querySelector('.fdy-calendar__day[data-date="' + esc(s.pending) + '"] .fdy-calendar__date');
    if (!btn) return false;
    var iso = s.pending;
    s.pending = null;
    focusDateBtn(root, iso, btn);
    return true;
  }

  /* ---------- navigation ---------- */

  /* The calendar's polite live region: in the open modal <dialog> that holds the calendar (everything outside it is
     inert), else in <body>; created on first use, shared per page, like the board's. Nothing is added to the
     calendar's own markup. It says the new month and every step of a move. */
  function announceMonth(root) {
    var title = root.querySelector('.fdy-calendar__title');
    if (!title || title.textContent === '') return;
    announce(root, title.textContent);
  }

  function announce(root, message) {
    var host = root.closest('dialog[open]') || document.body;
    var live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="calendar"]');
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('data-fdy-live', 'calendar');
      host.appendChild(live);
    }
    /* The same text twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + '\u00a0' : message;
  }

  /* Dispatch fdy-calendar-navigate and, on a calendar render drew, draw the answer. True when it drew it now. */
  function navigate(root, month, view, reason) {
    var s = state.get(root);
    /* Only a keyboard step wants its date focused later; any other navigation forgets it. */
    if (s && reason !== 'keyboard') s.pending = null;
    var ok = root.dispatchEvent(new CustomEvent('fdy-calendar-navigate', {
      bubbles: true, cancelable: true, detail: { month: month, view: view, reason: reason }
    }));
    var drawn = store.get(root);
    if (!ok) {
      /* Only kit-rendered roots have a default to undo. On markup another stack draws, the date reached stays
         pending until that stack draws it, and the redrawn month is announced then. */
      if (s && drawn) s.pending = null;
      else if (s && month !== root.getAttribute('data-month')) s.awaitMonth = true;
      return false;
    }
    if (!drawn) {
      if (s && month !== root.getAttribute('data-month')) s.awaitMonth = true;
      return false; // markup another stack drew: that stack renders the answer
    }
    var next = {};
    for (var k in drawn.opts) if (Object.prototype.hasOwnProperty.call(drawn.opts, k)) next[k] = drawn.opts[k];
    if (!drawn.todayGiven) delete next.today; // the viewer's date moves on; an explicit today stays
    next.month = month;
    next.view = view;
    var before = root.getAttribute('data-month');
    /* This redraw of the events the kit holds is no answer from the app: a drop's result watch sits it out, then
       counts the nodes it drew as seen, so only the app's next render is judged. */
    var watch = s ? s.result : null;
    if (watch !== null) s.result = null;
    render(root, drawn.events, next);
    if (watch !== null && s.result === null) {
      watch.seen = q(root, '.fdy-calendar__event[data-key="' + esc(watch.key) + '"]');
      s.result = watch;
    }
    /* A keyboard step during a lift is followed by the target announcement, which names the month; the title read
       after it would hide it. Previous, Next and Today move no target, so they say the month. */
    if (month !== before && !(s && s.move !== null && s.move.kind === 'lift' && reason === 'keyboard')) announceMonth(root);
    return true;
  }

  /* ---------- init ---------- */

  function init(root) {
    if (root.dataset.fdyCalendarReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    root.dataset.fdyCalendarReady = '1';
    var st = {
      active: null, pending: null, open: null, inside: false, mark: null, awaitMonth: false, kitFocusing: false, month: root.getAttribute('data-month'),
      /* Rescheduling: the gesture (lift or drag), a drop's result being watched, a Move from Agenda waiting for Month,
         a press inside the calendar, a pointer press on an event that may become a drag, and the touch listener that
         keeps a held finger from scrolling. */
      move: null, result: null, liftWait: null, pressInside: false, press: null, blockTouch: null, pill: null
    };
    /* Once a held finger has become a drag, its touchmoves are cancelled so the engine never pans and never sends
       pointercancel (freeday-sortable.js does the same). Non-passive by necessity, registered at the press. */
    st.blockTouch = function (ev) { if (st.move !== null && st.move.kind === 'drag' && ev.cancelable) ev.preventDefault(); };
    state.set(root, st);
    paint(root);
    new MutationObserver(function (records) {
      /* FreedayPopover.attach rewrites the panel's inline style on show, scroll and resize: only a bar's own
         style (its span) is worth a repaint. */
      var relevant = records.some(function (r) {
        return r.type !== 'attributes' || r.attributeName !== 'style' || r.target.matches('.fdy-calendar__rows .fdy-calendar__event[data-span]');
      });
      var cur = state.get(root);
      if (cur.open && !cur.open.panel.isConnected) hideDay(root);
      if (!relevant) return;
      paint(root);
      applyPending(root);
      var s = state.get(root);
      var month = root.getAttribute('data-month');
      if (month !== s.month) {
        s.month = month;
        if (s.awaitMonth) {
          s.awaitMonth = false;
          /* A lift's keyboard step is followed by a target announcement naming the month; any other month change is said. */
          if (s.move === null || s.move.kind !== 'lift' || s.move.want === null) announceMonth(root);
        }
      }
      /* Only focus lost with its removed node is rescued; focus the app put on another live element stays. */
      var active = document.activeElement;
      if (s.inside && s.mark && (active === null || active === document.body)) restoreFocus(root, s.mark);
      settle(root);
    }).observe(root, {
      /* characterData: a renamed event changes the text its Move button is named after. */
      childList: true, subtree: true, attributes: true, characterData: true,
      attributeFilter: ['data-month', 'data-view', 'data-count', 'data-today', 'data-date', 'data-part', 'data-parts', 'data-span', 'style', 'datetime',
        'data-start', 'data-fdy-text-previous', 'data-fdy-text-next', 'data-fdy-text-today', 'data-fdy-text-views', 'data-fdy-text-month',
        'data-fdy-text-agenda', 'data-fdy-text-more', 'data-fdy-text-date-one', 'data-fdy-text-date-many', 'data-fdy-text-part',
        'data-fdy-text-empty', 'data-fdy-text-move', 'data-fdy-text-move-label']
    });
    wire(root);
  }

  /* ---------- day panel ---------- */

  function cellOf(root, iso) { return root.querySelector('.fdy-calendar__day[data-date="' + esc(iso) + '"]'); }

  /* Shows the day's panel, placed by FreedayPopover.attach. False when the day has no events. */
  function openDay(root, iso) {
    var s = state.get(root);
    var cell = cellOf(root, iso);
    var panel = cell && cell.querySelector('.fdy-calendar__panel');
    if (!s || !panel) return false;
    if (s.open && s.open.panel === panel) return true;
    if (s.open) hideDay(root);
    var date = cell.querySelector('.fdy-calendar__date');
    var ctl = need('FreedayPopover').attach(panel, date, { matchWidth: false });
    ctl.show();
    s.open = { iso: iso, panel: panel, ctl: ctl };
    s.onPress = function (e) {
      if (s.open && !s.open.panel.contains(e.target) && !e.target.closest('.fdy-calendar__day[data-date="' + esc(s.open.iso) + '"]')) hideDay(root);
    };
    document.addEventListener('pointerdown', s.onPress, true);
    s.active = iso;
    rove(root);
    var first = panel.querySelector('.fdy-calendar__open');
    if (first) first.focus();
    return true;
  }

  /* Hide without touching focus: the right close for a press outside, which already put focus where it wanted. */
  function hideDay(root) {
    var s = state.get(root);
    if (!s || !s.open) return;
    s.open.ctl.hide();
    document.removeEventListener('pointerdown', s.onPress, true);
    s.onPress = null;
    s.open = null;
  }

  /* Close and give focus back to the day's date. */
  function closeDay(root) {
    var s = state.get(root);
    if (!s || !s.open) return;
    var iso = s.open.iso;
    hideDay(root);
    var date = root.querySelector('.fdy-calendar__day[data-date="' + esc(iso) + '"] .fdy-calendar__date');
    if (date) date.focus();
  }

  function requestDay(root, iso) {
    var open = state.get(root).open;
    if (open && open.iso === iso) return;
    var ok = root.dispatchEvent(new CustomEvent('fdy-calendar-day', { bubbles: true, cancelable: true, detail: { date: iso } }));
    if (ok) openDay(root, iso);
  }

  /* ---------- keyboard grid ---------- */

  /* Focus a date's button, or, when it is not on screen (or a month step was asked for), remember it and navigate. */
  function focusDate(root, iso, viaNavigation) {
    var s = state.get(root);
    var btn = root.querySelector('.fdy-calendar__day[data-date="' + esc(iso) + '"] .fdy-calendar__date');
    if (btn && !viaNavigation) {
      focusDateBtn(root, iso, btn);
      return;
    }
    s.pending = iso;
    navigate(root, iso.slice(0, 7), 'month', 'keyboard');
  }

  function shiftMonthDay(iso, n) {
    var y = +iso.slice(0, 4);
    var m = +iso.slice(5, 7) - 1 + n;
    var d = +iso.slice(8, 10);
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return isoDay(Date.UTC(y, m, Math.min(d, last)) / DAY_MS);
  }

  /* The date a grid key reaches from the focused date, and whether it is a month step; null for any other key. */
  function gridStep(root, e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return null;
    if (e.target.closest('.fdy-calendar__panel')) return null;
    var btn = e.target.closest('.fdy-calendar__date');
    if (!btn) return null;
    var iso = btn.closest('[data-date]').getAttribute('data-date');
    var n = dayNum(iso);
    var head = root.querySelector('.fdy-calendar__weekdays [data-weekday]');
    var sundayFirst = head !== null && head.getAttribute('data-weekday') === '7';
    var wd = new Date(n * DAY_MS).getUTCDay();
    var col = sundayFirst ? wd : (wd + 6) % 7;
    switch (e.key) {
      case 'ArrowLeft': return { target: isoDay(n - 1), paged: false };
      case 'ArrowRight': return { target: isoDay(n + 1), paged: false };
      case 'ArrowUp': return { target: isoDay(n - 7), paged: false };
      case 'ArrowDown': return { target: isoDay(n + 7), paged: false };
      case 'Home': return { target: isoDay(n - col), paged: false };
      case 'End': return { target: isoDay(n + 6 - col), paged: false };
      case 'PageUp': return { target: shiftMonthDay(iso, -1), paged: true };
      case 'PageDown': return { target: shiftMonthDay(iso, 1), paged: true };
      default: return null;
    }
  }

  function onGridKey(root, e) {
    var step = gridStep(root, e);
    if (step === null) return;
    e.preventDefault();
    focusDate(root, step.target, step.paged);
  }

  /* ---------- rescheduling (3.39.0, spec §8): lift, veto, result ---------- */

  function movable(root) { return root.hasAttribute(MOVE); }
  function fullDate(root, iso) { return fmt(root, 'full').format(utc(iso)); }
  function dateBtn(root, iso) {
    var cell = iso === null ? null : cellOf(root, iso);
    return cell === null ? null : cell.querySelector('.fdy-calendar__date');
  }
  function labelOf(li) {
    var label = li.querySelector('.fdy-calendar__label');
    return (label !== null ? label.textContent : li.getAttribute('data-key') || '').replace(/\s+/g, ' ').trim();
  }
  function levelOf(li) {
    for (var i = 0; i < LEVELS.length; i++) if (li.classList.contains('fdy-calendar__event--' + LEVELS[i])) return LEVELS[i];
    return null;
  }
  /* An error that must not unwind the caller (a promise callback, a listener): reportError, else an async throw. */
  function report(err) {
    if (typeof window.reportError === 'function') window.reportError(err);
    else setTimeout(function () { throw err; }, 0);
  }

  /* One lift or drag, kept in state.move across every render: it names the event by key, never by node. `from` are
     the dates data-start / data-end carry; `grab` is the date the shift counts from (the start date for a lift, the
     date under the pointer for a drag); `origin` is where focus goes back to; `target` is the date picked now;
     `reason` is the synchronous refusal of that target (null none, '' refused without a reason); `check` is the
     fdy-calendar-lift answer for the drawn month; `want` is a target waiting for its month to be drawn. */
  function gestureOf(li) {
    var from = { start: li.getAttribute('data-start'), end: li.getAttribute('data-end') };
    /* A bad data-start or data-end throws its TypeError here, at the start, not halfway through the gesture. */
    need('FreedayCalendarLayout').shiftCalendarDates(from, 0);
    var startDate = from.start.slice(0, 10);
    return {
      kind: 'lift', key: li.getAttribute('data-key'), label: labelOf(li), level: levelOf(li), from: from,
      grab: startDate, origin: startDate, target: null, reason: null, check: null, want: null,
      dropWaiting: false, toldChecking: false
    };
  }

  /* Each dispatch gets its own copy of the dates, so a listener that edits them cannot reach the gesture or the result. */
  function copyDates(d) { return { start: d.start, end: d.end }; }

  /* fdy-calendar-lift for the month drawn now (spec §8, decision 6): one target per day cell, with the dates the event
     would get there. A listener's wait(promise) is an async veto: until it settles every cell is is-drop-checking and
     a drop waits. Asked once per drawn month; an answer for a month no longer drawn, or a gesture that ended, is
     dropped (a rejection is still reported). */
  function askLift(root) {
    var s = state.get(root);
    var g = s.move;
    var month = root.getAttribute('data-month');
    if (g.check !== null && g.check.month === month) return;
    var layout = need('FreedayCalendarLayout');
    var targets = q(root, '.fdy-calendar__day[data-date]').map(function (cell) {
      var date = cell.getAttribute('data-date');
      return { date: date, to: layout.shiftCalendarDates(g.from, dayNum(date) - dayNum(g.grab)) };
    });
    var check = { month: month, pending: false, refused: {} };
    g.check = check;
    var waits = [];
    var open = true;
    root.dispatchEvent(new CustomEvent('fdy-calendar-lift', {
      bubbles: true, cancelable: false,
      detail: {
        key: g.key, from: copyDates(g.from), targets: targets,
        wait: function (promise) {
          if (!open) throw new TypeError('FreedayCalendar: wait() was called after fdy-calendar-lift was dispatched; call it inside the listener.');
          waits.push(promise);
        }
      }
    }));
    open = false;
    if (waits.length === 0) return;
    check.pending = true;
    Promise.all(waits).then(function (answers) {
      if (s.move !== g || g.check !== check) return;
      var refused = mergeAnswers(answers);
      if (refused instanceof Error) { failLift(root, g, month, refused); return; }
      check.pending = false;
      check.refused = refused;
      paintTarget(root);
      if (g.toldChecking) sayTarget(root);
      if (g.dropWaiting) { g.dropWaiting = false; drop(root); }
    }, function (cause) {
      if (s.move !== g || g.check !== check) { report(liftError(g, month, cause)); return; }
      failLift(root, g, month, cause);
    });
  }

  /* The refused dates the listeners' answers name, the first reason per date standing; a TypeError when an answer is
     not an object of strings. Double-quoted: developer text, read by test/docs.test.mjs as code, not UI. */
  function mergeAnswers(answers) {
    var refused = {};
    for (var i = 0; i < answers.length; i++) {
      var a = answers[i];
      if (a === null || typeof a !== 'object' || Array.isArray(a)) {
        return new TypeError("fdy-calendar-lift: wait() resolved to " + JSON.stringify(a) + ", not an object mapping refused dates to reasons.");
      }
      for (var date in a) {
        if (!Object.prototype.hasOwnProperty.call(a, date)) continue;
        if (typeof a[date] !== 'string') return new TypeError("fdy-calendar-lift: the reason for " + date + " is " + JSON.stringify(a[date]) + ", not a string.");
        if (!Object.prototype.hasOwnProperty.call(refused, date)) refused[date] = a[date];
      }
    }
    return refused;
  }

  function liftError(g, month, cause) {
    var err = new Error("FreedayCalendar: the fdy-calendar-lift check for \"" + g.key + "\" in " + month + " failed: " + (cause instanceof Error ? cause.message : String(cause)));
    err.cause = cause;
    return err;
  }

  /* The async veto failed: the gesture cannot know where the event may go, so it ends, says so, and reports why. */
  function failLift(root, g, month, cause) {
    cancelGesture(root, textOf(root, 'checkFailed', { event: g.label }));
    report(liftError(g, month, cause));
  }

  /* Where the gesture stands on its target: 'none', 'home' (the date the event already has), 'refused', 'checking'
     (the lift's answer is still out) or 'open'. A synchronous refusal stands even while the answer is out. */
  function verdictOf(g) {
    if (g.target === null) return 'none';
    if (g.target === g.grab) return 'home';
    if (g.reason !== null) return 'refused';
    if (g.check !== null && g.check.pending) return 'checking';
    if (g.check !== null && Object.prototype.hasOwnProperty.call(g.check.refused, g.target)) return 'refused';
    return 'open';
  }
  /* The reason a refused target shows ('' when it has none: no pill, and "not moved" on a drop). */
  function reasonOf(g) {
    if (g.reason !== null) return g.reason;
    return g.check !== null && Object.prototype.hasOwnProperty.call(g.check.refused, g.target) ? g.check.refused[g.target] : '';
  }

  /* Pick a target date (null: none) and, unless it is home, ask fdy-calendar-move-check; refuse() keeps the first
     reason. Then paint. */
  function setTarget(root, iso) {
    var g = state.get(root).move;
    if (g.target === iso) return;
    g.target = iso;
    g.reason = null;
    g.dropWaiting = false;
    if (iso !== null && iso !== g.grab) {
      var reason = null;
      var open = true;
      root.dispatchEvent(new CustomEvent('fdy-calendar-move-check', {
        bubbles: true, cancelable: false,
        detail: {
          key: g.key, from: copyDates(g.from), to: need('FreedayCalendarLayout').shiftCalendarDates(g.from, dayNum(iso) - dayNum(g.grab)), date: iso,
          refuse: function (why) {
            if (!open) throw new TypeError('FreedayCalendar: refuse() was called after fdy-calendar-move-check was dispatched; call it inside the listener.');
            if (reason === null) reason = typeof why === 'string' ? why : '';
          }
        }
      }));
      open = false;
      g.reason = reason;
    }
    paintTarget(root);
  }

  /* The gesture on the cells: all is-drop-checking while the lift's answer is out, the target is-drop-target or
     is-drop-refused, and a refusal with a reason in the pill. Classes only: no stacking context on a day cell. */
  function paintTarget(root) {
    var g = state.get(root).move;
    var checking = g.check !== null && g.check.pending;
    var verdict = verdictOf(g);
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) {
      var date = cell.getAttribute('data-date');
      cell.classList.toggle('is-drop-checking', checking);
      cell.classList.toggle('is-drop-target', date === g.target && verdict !== 'refused');
      cell.classList.toggle('is-drop-refused', date === g.target && verdict === 'refused');
    });
    var cell = g.target === null ? null : cellOf(root, g.target);
    if (verdict === 'refused' && reasonOf(g) !== '' && cell !== null) showPill(root, cell, reasonOf(g));
    else hidePill(root);
  }

  /* Say where the gesture is: "To {date}", "To {date}: {reason}", or "Checking" while the answer is out. Home is not
     said: during a lift, focus on its date already says it. */
  function sayTarget(root) {
    var g = state.get(root).move;
    var verdict = verdictOf(g);
    g.toldChecking = verdict === 'checking';
    if (verdict === 'none' || verdict === 'home') return;
    if (verdict === 'checking') { announce(root, textOf(root, 'checking')); return; }
    var date = fullDate(root, g.target);
    var why = verdict === 'refused' ? reasonOf(g) : '';
    announce(root, why !== '' ? textOf(root, 'targetRefused', { date: date, reason: why }) : textOf(root, 'target', { date: date }));
  }

  /* The refusal's reason where a pointer user is looking, placed and clamped as freeday-sortable.js places its pill:
     at the cell's corner, kept in the viewport, inside the open modal <dialog> when the calendar is in one. Spoken
     through the live region, so aria-hidden; pointer-events:none in CSS, or a hit test would find it. */
  function showPill(root, cell, reason) {
    var s = state.get(root);
    var host = root.closest('dialog[open]') || document.body;
    var pill = s.pill;
    /* Each calendar keeps its own pill, so ending one gesture never hides another calendar's. */
    if (pill === null || pill.parentNode !== host) {
      if (pill !== null) pill.remove();
      pill = el('div', 'fdy-calendar__refusal', { 'aria-hidden': 'true' });
      host.appendChild(pill);
      s.pill = pill;
    }
    pill.textContent = reason;
    var rect = cell.getBoundingClientRect();
    var left = Math.min(Math.max(rect.left, 0), Math.max(0, window.innerWidth - pill.offsetWidth));
    var top = Math.min(Math.max(rect.top, 0), Math.max(0, window.innerHeight - pill.offsetHeight));
    pill.style.left = left + 'px';
    pill.style.top = top + 'px';
    /* An ancestor with a transform or a backdrop-filter (a glass dialog) is the containing block of a fixed box, so
       those offsets land relative to it: shift the pill by however far it missed. */
    var placed = pill.getBoundingClientRect();
    if (Math.abs(placed.left - left) > 0.5 || Math.abs(placed.top - top) > 0.5) {
      pill.style.left = (left + left - placed.left) + 'px';
      pill.style.top = (top + top - placed.top) + 'px';
    }
  }
  /* Off the page, so a calendar taken away leaves no pill behind; showPill makes a new one. */
  function hidePill(root) {
    var s = state.get(root);
    if (s.pill === null) return;
    s.pill.remove();
    s.pill = null;
  }

  /* Start a lift (spec §8): say it, ask fdy-calendar-lift, and put the target on the start date. */
  function beginLift(root, g) {
    var s = state.get(root);
    if (s.move !== null) endGesture(root);
    s.move = g;
    root.setAttribute('data-lifted', '');
    announce(root, textOf(root, 'lifted', { event: g.label }));
    askLift(root);
    liftTo(root, g.grab, false);
  }

  /* Move a lift's target: focus the date when it is drawn, else ask for its month as a keyboard step does; settle()
     takes the target when that month is drawn. */
  function liftTo(root, iso, paged) {
    var s = state.get(root);
    var g = s.move;
    var btn = dateBtn(root, iso);
    if (btn !== null && !paged) {
      g.want = null;
      focusDateBtn(root, iso, btn);
      setTarget(root, iso);
      sayTarget(root);
      return;
    }
    g.want = iso;
    s.pending = iso;
    if (!navigate(root, iso.slice(0, 7), 'month', 'keyboard') && store.get(root) && s.move === g) g.want = null;
  }

  /* Keys while lifted (spec §8): Escape and Tab cancel; arrows, Home, End and the Page keys move the target as they
     move focus. Enter and Space are left to the date button, whose click picks or drops (pickDate). */
  function liftKey(root, e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelGesture(root, textOf(root, 'cancelled'));
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      cancelGesture(root, textOf(root, 'cancelled'));
      return;
    }
    var step = gridStep(root, e);
    if (step === null) return;
    e.preventDefault();
    liftTo(root, step.target, step.paged);
  }

  /* A click or tap on a date while lifted: on the target it drops, on any other date it makes that the target. */
  function pickDate(root, btn) {
    var s = state.get(root);
    var iso = btn.closest('[data-date]').getAttribute('data-date');
    if (iso === s.move.target) { drop(root); return; }
    focusDateBtn(root, iso, btn);
    setTarget(root, iso);
    sayTarget(root);
  }

  /* The Move button (spec §8). In a day panel it closes the panel and lifts the event, the panel's date being the
     origin. In Agenda it asks for the Month view first; the lift starts on the render that draws Month, and a render
     that keeps Agenda (or none within WAIT_MS) cancels it. */
  function startMove(root, btn) {
    var li = btn.closest('.fdy-calendar__event[data-key]');
    if (li === null || li.hasAttribute('data-locked')) return;
    var s = state.get(root);
    var g = gestureOf(li);
    var panel = btn.closest('.fdy-calendar__panel');
    if (panel !== null) {
      g.origin = panel.closest('.fdy-calendar__day[data-date]').getAttribute('data-date');
      hideDay(root);
      beginLift(root, g);
      return;
    }
    if (s.move !== null) endGesture(root);
    clearLiftWait(s);
    var wait = { g: g, timer: 0 };
    s.liftWait = wait;
    wait.timer = setTimeout(function () {
      if (s.liftWait !== wait) return;
      s.liftWait = null;
      announce(root, textOf(root, 'cancelled'));
    }, WAIT_MS);
    if (!navigate(root, root.getAttribute('data-month'), 'month', 'view') && store.get(root) && s.liftWait === wait) {
      clearLiftWait(s);
      announce(root, textOf(root, 'cancelled'));
    }
  }
  function clearLiftWait(s) {
    if (s.liftWait === null) return;
    clearTimeout(s.liftWait.timer);
    s.liftWait = null;
  }

  /* Drop on the target (spec §8). Home or nowhere cancels. A refused target does nothing and the gesture stays on; one
     whose lift answer is still out waits for it. An allowed one dispatches the cancelable fdy-calendar-move: a cancel
     refuses the target with no reason shown; otherwise the gesture ends, focus goes to the origin date and
     checkResult watches WAIT_MS for the app's render (a render inside a listener is seen at once). */
  function drop(root) {
    var s = state.get(root);
    var g = s.move;
    var verdict = verdictOf(g);
    if (verdict === 'none' || verdict === 'home') { cancelGesture(root, textOf(root, 'cancelled')); return; }
    if (verdict === 'checking') { g.dropWaiting = true; return; }
    if (verdict === 'refused') {
      var why = reasonOf(g);
      announce(root, why !== '' ? textOf(root, 'targetRefused', { date: fullDate(root, g.target), reason: why }) : textOf(root, 'notMoved', { event: g.label }));
      return;
    }
    var days = dayNum(g.target) - dayNum(g.grab);
    var detail = { key: g.key, days: days, from: copyDates(g.from), to: need('FreedayCalendarLayout').shiftCalendarDates(g.from, days) };
    if (s.result !== null) clearTimeout(s.result.timer);
    var watch = {
      key: g.key, from: copyDates(g.from), to: copyDates(detail.to), date: g.target, label: g.label, origin: g.origin,
      seen: q(root, '.fdy-calendar__event[data-key="' + esc(g.key) + '"]'), focused: null, timer: 0
    };
    s.result = watch;
    if (!root.dispatchEvent(new CustomEvent('fdy-calendar-move', { bubbles: true, cancelable: true, detail: detail }))) {
      if (s.result === watch) s.result = null;
      g.reason = '';
      paintTarget(root);
      announce(root, textOf(root, 'notMoved', { event: g.label }));
      return;
    }
    endGesture(root);
    if (s.result !== watch) return;
    var back = dateBtn(root, g.origin);
    if (back !== null) {
      focusDateBtn(root, g.origin, back);
      watch.focused = back;
    }
    watch.timer = setTimeout(function () { if (s.result === watch) s.result = null; }, WAIT_MS);
  }

  /* The first render after a drop that draws the event says whether the app applied the move. Drawn with the new
     data-start: focus goes to it (its row in a cell, else the date) and the move is announced. Drawn afresh with the
     old one: focus goes back to the origin date and "not moved" is announced. Focus moves only while it is where the
     kit left it, or was lost to the re-render. */
  function checkResult(root) {
    var s = state.get(root);
    var r = s.result;
    if (r === null) return;
    var lis = q(root, '.fdy-calendar__event[data-key="' + esc(r.key) + '"]');
    var moved = lis.filter(function (li) { return li.getAttribute('data-start') === r.to.start; });
    var stale = lis.filter(function (li) { return r.seen.indexOf(li) === -1 && li.getAttribute('data-start') === r.from.start; });
    if (moved.length === 0 && stale.length === 0) return;
    s.result = null;
    clearTimeout(r.timer);
    var now = document.activeElement;
    var free = r.focused === null || !r.focused.isConnected || now === r.focused || now === null || now === document.body;
    if (moved.length > 0) {
      var row = moved.filter(function (li) { return li.closest('.fdy-calendar__rows') !== null; })[0];
      var target = row !== undefined ? row.querySelector('.fdy-calendar__open') : dateBtn(root, r.date);
      if (free && target !== null) focusDateBtn(root, r.date, target);
      announce(root, textOf(root, 'moved', { event: r.label, date: fullDate(root, r.date) }));
      return;
    }
    var back = dateBtn(root, r.origin);
    if (free && back !== null) focusDateBtn(root, r.origin, back);
    announce(root, textOf(root, 'notMoved', { event: r.label }));
  }

  /* Take the gesture off the page: marks, pill, data-lifted. Returns it, or null when none was on. */
  function endGesture(root) {
    var s = state.get(root);
    var g = s.move;
    if (g === null) return null;
    s.move = null;
    if (g.unbind) g.unbind();
    if (g.ghost) g.ghost.remove();
    q(root, '.fdy-calendar__day[data-date]').forEach(function (cell) { cell.classList.remove.apply(cell.classList, MARKS); });
    hidePill(root);
    root.removeAttribute('data-lifted');
    return g;
  }

  /* End a lift the user stepped away from: focus stays where they put it, and the live region says the move is off. */
  function leaveLift(root) {
    endGesture(root);
    announce(root, textOf(root, 'cancelled'));
  }

  /* End the gesture, put focus back on the origin date when it is drawn, and say why. */
  function cancelGesture(root, message) {
    var s = state.get(root);
    var g = endGesture(root);
    if (g === null) return;
    var back = dateBtn(root, g.origin);
    if (back !== null) focusDateBtn(root, g.origin, back);
    announce(root, message);
  }

  /* After every render (render() itself, or the observer on markup another stack draws): start a lift that waited
     for Month, carry the gesture onto the new DOM (a new month is asked again), and look for a drop's result. */
  function settle(root) {
    var s = state.get(root);
    if (s.liftWait !== null) {
      var w = s.liftWait;
      clearLiftWait(s);
      if (root.querySelector('.fdy-calendar__month') !== null) beginLift(root, w.g);
      else announce(root, textOf(root, 'cancelled'));
    }
    var g = s.move;
    if (g !== null) {
      if (root.querySelector('.fdy-calendar__month') === null) {
        cancelGesture(root, textOf(root, 'cancelled'));
      } else {
        askLift(root);
        if (g.want !== null && dateBtn(root, g.want) !== null) {
          var want = g.want;
          g.want = null;
          setTarget(root, want);
          sayTarget(root);
        }
        /* A drag's target is whichever cell the pointer is over in the new DOM. */
        if (g.kind === 'drag') track(root);
        else paintTarget(root);
      }
    }
    checkResult(root);
  }

  /* ---------- rescheduling: the pointer drag (Month view, 600px and wider) ---------- */

  /* The day cell under a point. A bar overlaps the cells after its first, so the topmost element there is often the
     bar, inside an earlier cell: walk the whole stack and take the cell whose own box holds the point. */
  function dateAt(root, x, y) {
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i++) {
      var n = stack[i];
      if (!n.matches('.fdy-calendar__day[data-date]') || !root.contains(n)) continue;
      var r = n.getBoundingClientRect();
      if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return n.getAttribute('data-date');
    }
    return null;
  }

  /* -1 over Previous, 1 over Next, 0 anywhere else. The ghost and the pill take no pointer events. */
  function flipAt(root, x, y) {
    var hit = document.elementFromPoint(x, y);
    var b = hit && hit.closest ? hit.closest('.fdy-calendar__prev, .fdy-calendar__next') : null;
    if (b === null || !root.contains(b)) return 0;
    return b.classList.contains('fdy-calendar__prev') ? -1 : 1;
  }

  /* A press on an event in a day cell (spec §8). It becomes a drag past SLOP_PX of travel with a mouse or pen, or
     after HOLD_MS with a finger; otherwise it stays a click, which still opens the event. The press listens on the
     document, so travel that leaves the calendar still counts, and takes no pointer capture, which would retarget
     that click. Locked events, the phone layout and a calendar without the attribute never press. */
  function pressEvent(root, e) {
    var s = state.get(root);
    if (s.press !== null) dropPress(root);
    if (e.button !== 0 || !e.isPrimary || !movable(root) || window.matchMedia(PHONE).matches) return;
    if (s.move !== null && s.move.kind === 'drag') return;
    var open = e.target.closest ? e.target.closest('.fdy-calendar__rows .fdy-calendar__event[data-key] > .fdy-calendar__open') : null;
    if (open === null || !root.contains(open) || open.parentElement.hasAttribute('data-locked')) return;
    var grab = dateAt(root, e.clientX, e.clientY);
    if (grab === null) return;
    var r = open.getBoundingClientRect();
    var p = {
      li: open.parentElement, key: open.parentElement.getAttribute('data-key'), id: e.pointerId, x: e.clientX, y: e.clientY,
      dx: e.clientX - r.left, dy: e.clientY - r.top, width: r.width, grab: grab, touch: e.pointerType === 'touch', timer: 0, off: null
    };
    var onMove = function (ev) { if (ev.pointerId === p.id && s.press === p) pressMove(root, ev); };
    var onEnd = function (ev) { if (ev.pointerId === p.id && s.press === p) dropPress(root); };
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onEnd, true);
    document.addEventListener('pointercancel', onEnd, true);
    p.off = function () {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', onEnd, true);
      document.removeEventListener('pointercancel', onEnd, true);
    };
    s.press = p;
    if (p.touch) {
      /* Registered at the press, not the drag: the engine decides at touchstart whether a move may be cancelled. */
      document.addEventListener('touchmove', s.blockTouch, { passive: false });
      p.timer = setTimeout(function () { if (s.press === p) beginDrag(root, p.x, p.y); }, HOLD_MS);
    }
  }

  function pressMove(root, e) {
    var p = state.get(root).press;
    var far = Math.abs(e.clientX - p.x) > SLOP_PX || Math.abs(e.clientY - p.y) > SLOP_PX;
    /* A finger that travels before the hold completes is scrolling: leave it to the engine. */
    if (p.touch) { if (far) dropPress(root); return; }
    /* The release happened where this press never heard it: no button is held, so no press. */
    if ((e.buttons & 1) === 0) { dropPress(root); return; }
    if (far) beginDrag(root, e.clientX, e.clientY);
  }

  function dropPress(root) {
    var s = state.get(root);
    var p = s.press;
    if (p === null) return;
    s.press = null;
    clearTimeout(p.timer);
    p.off();
    if (p.touch) document.removeEventListener('touchmove', s.blockTouch, { passive: false });
  }

  /* The press became a drag: the pointer is captured on the root (which outlives a re-render, while the event's own
     button does not), the ghost appears, fdy-calendar-lift is asked, and the pointer is followed. */
  function beginDrag(root, x, y) {
    var s = state.get(root);
    var p = s.press;
    s.press = null;
    clearTimeout(p.timer);
    p.off();
    /* The gesture is keyed: an app that drew the calendar again since the press drew the same event anew, so find it
       by its key. Only an event that is gone (or now locked), or a calendar taken off the page, drops the press. */
    var li = p.li.isConnected ? p.li : root.querySelector('.fdy-calendar__rows .fdy-calendar__event[data-key="' + esc(p.key) + '"]');
    if (!root.isConnected || li === null || li.hasAttribute('data-locked')) {
      if (p.touch) document.removeEventListener('touchmove', s.blockTouch, { passive: false });
      return;
    }
    /* A hold on another event while a lift is on replaces the lift: say so, as any other way out of a lift does. */
    if (s.move !== null && endGesture(root).kind === 'lift') announce(root, textOf(root, 'cancelled'));
    if (s.open) hideDay(root);
    clearLiftWait(s);
    var g = gestureOf(li);
    g.kind = 'drag';
    g.grab = p.grab;
    g.origin = p.grab;
    g.id = p.id;
    g.touch = p.touch;
    g.x = x;
    g.y = y;
    g.dx = p.dx;
    g.dy = p.dy;
    g.width = p.width;
    g.host = root.closest('dialog[open]') || document.body;
    g.ghost = null;
    g.ox = 0;
    g.oy = 0;
    g.flip = 0;
    g.flipDir = 0;
    s.move = g;
    root.setAttribute('data-lifted', '');
    root.setPointerCapture(g.id);
    var onMove = function (ev) {
      if (ev.pointerId !== g.id) return;
      g.x = ev.clientX;
      g.y = ev.clientY;
      track(root);
    };
    /* The release point is the drop point: a pointerup can land somewhere no pointermove reported. */
    var onUp = function (ev) {
      if (ev.pointerId !== g.id) return;
      g.x = ev.clientX;
      g.y = ev.clientY;
      track(root);
      if (s.move === g) releaseDrag(root);
    };
    var onCancel = function (ev) { if (ev.pointerId === g.id) cancelGesture(root, textOf(root, 'cancelled')); };
    /* As freeday-sortable.js does: losing the capture ends the drag, heard on the document, since a calendar taken off
       the page (a wrapper unmounting it) loses the capture there and the root never hears it. The element pressed
       first loses a touch's implicit capture when the root takes it, and that event bubbles to the root: it is not
       ours while the root still holds the capture. */
    var onLost = function (ev) {
      if (ev.pointerId === g.id && !root.hasPointerCapture(ev.pointerId)) cancelGesture(root, textOf(root, 'cancelled'));
    };
    var onKey = function (ev) {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      cancelGesture(root, textOf(root, 'cancelled'));
    };
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onCancel);
    document.addEventListener('lostpointercapture', onLost, true);
    document.addEventListener('keydown', onKey, true);
    g.unbind = function () {
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onCancel);
      document.removeEventListener('lostpointercapture', onLost, true);
      document.removeEventListener('keydown', onKey, true);
      if (g.touch) document.removeEventListener('touchmove', s.blockTouch, { passive: false });
      clearTimeout(g.flip);
      if (root.hasPointerCapture(g.id)) root.releasePointerCapture(g.id);
    };
    askLift(root);
    track(root);
  }

  /* Follow the pointer: move the ghost, make the cell under it the target, and over Previous or Next start the
     FLIP_MS timer that changes the month. After a flip the new render calls this again (settle), so a pointer
     still resting on Next flips once more after another FLIP_MS. */
  function track(root) {
    var s = state.get(root);
    var g = s.move;
    showGhost(g);
    var flip = flipAt(root, g.x, g.y);
    if (flip !== g.flipDir) {
      clearTimeout(g.flip);
      g.flip = 0;
      g.flipDir = flip;
      if (flip !== 0) {
        g.flip = setTimeout(function () {
          if (s.move !== g) return;
          /* A calendar taken off the page under a resting pointer: the engine reports the lost capture only with the
             pointer's next event, so end the drag here rather than draw months on a detached root. */
          if (!root.isConnected) { cancelGesture(root, textOf(root, 'cancelled')); return; }
          g.flip = 0;
          g.flipDir = 0;
          navigate(root, addMonths(root.getAttribute('data-month'), flip), 'month', 'drag');
        }, FLIP_MS);
      }
    }
    var date = dateAt(root, g.x, g.y);
    if (date !== g.target) {
      setTarget(root, date);
      sayTarget(root);
    } else {
      paintTarget(root);
    }
  }

  /* The ghost (spec §8): kit-owned, aria-hidden, fixed, the event's level class and its label's text, no cloned
     nodes, following the pointer with no transition. */
  function showGhost(g) {
    if (g.ghost === null) {
      g.ghost = el('div', 'fdy-calendar__ghost fdy-calendar__event' + (g.level !== null ? ' fdy-calendar__event--' + g.level : ''), { 'aria-hidden': 'true' });
      g.ghost.textContent = g.label;
      g.ghost.style.width = g.width + 'px';
      g.ghost.style.left = (g.x - g.dx) + 'px';
      g.ghost.style.top = (g.y - g.dy) + 'px';
      g.host.appendChild(g.ghost);
      /* An ancestor with a transform or a backdrop-filter (a glass dialog) is the containing block of a fixed box:
         measure how far the first placement missed and correct every one after it. */
      var placed = g.ghost.getBoundingClientRect();
      g.ox = (g.x - g.dx) - placed.left;
      g.oy = (g.y - g.dy) - placed.top;
    }
    g.ghost.style.left = (g.x - g.dx + g.ox) + 'px';
    g.ghost.style.top = (g.y - g.dy + g.oy) + 'px';
  }

  /* The pointer is up. The drag becomes a lift on the date it was released over, and drops: an allowed target moves,
     home or nowhere cancels, and a refused or still-checking target keeps the event lifted on that date with focus on
     it (the gesture stays on, spec §8), so a tap or the keyboard can pick another. */
  function releaseDrag(root) {
    var s = state.get(root);
    var g = s.move;
    g.unbind();
    g.unbind = null;
    swallowNextClick(root);
    if (g.ghost !== null) { g.ghost.remove(); g.ghost = null; }
    g.kind = 'lift';
    drop(root);
    if (s.move !== g) return;
    var btn = dateBtn(root, g.target);
    if (btn !== null) focusDateBtn(root, g.target, btn);
  }

  /* A released drag can be followed by a click: a finger's tap after a hold, on the event it pressed (pointer capture
     does not retarget a click the engine makes from a tap). Drop that one click before it opens the event. Copied
     from freeday-sortable.js's swallowNextClick: a keyboard or assistive-tech click (detail 0) goes through, and the
     window closes at the next press or after 1s, since a tap's click comes after touchend. */
  function swallowNextClick(root) {
    var timer = 0;
    var stop = function () {
      clearTimeout(timer);
      root.removeEventListener('click', drop, true);
      document.removeEventListener('pointerdown', stop, true);
    };
    var drop = function (e) {
      if (e.detail === 0) { stop(); return; }
      e.stopPropagation();
      e.preventDefault();
      stop();
    };
    timer = setTimeout(stop, 1000);
    root.addEventListener('click', drop, true);
    document.addEventListener('pointerdown', stop, true);
  }

  /* ---------- wiring ---------- */

  function wire(root) {
    root.addEventListener('focusin', function (e) {
      var s = state.get(root);
      s.inside = true;
      s.mark = markOf(e.target, root);
      /* The user moved focus on their own: a date a keyboard step was waiting for is no longer wanted. */
      if (!s.kitFocusing) s.pending = null;
      /* A lift lives on the dates, and the toolbar may serve it (Previous, Next). Focus the user puts anywhere else
         in the calendar ends it. */
      if (s.move !== null && s.move.kind === 'lift' && !s.kitFocusing && !e.target.closest('.fdy-calendar__date, .fdy-calendar__toolbar')) leaveLift(root);
    });
    /* Focus that leaves for something outside clears the rescue and ends a lift. Focus lost because its element was
       removed (a framework re-render) keeps both, so the observer can put focus back on the same event or date. */
    root.addEventListener('focusout', function (e) {
      if (e.relatedTarget && root.contains(e.relatedTarget)) return;
      if (e.relatedTarget) {
        var now = state.get(root);
        now.inside = false;
        now.pending = null;
        if (now.move !== null && now.move.kind === 'lift') leaveLift(root);
        return;
      }
      var left = e.target;
      setTimeout(function () {
        if (!left.isConnected) return;
        var st = state.get(root);
        st.inside = false;
        st.pending = null;
        /* Focus that really left (a click on the page) cancels a lift. A window blur leaves document.activeElement on
           the date, and a press inside the calendar off any control is no move away either. */
        if (st.move !== null && st.move.kind === 'lift' && !st.pressInside && !root.contains(document.activeElement)) leaveLift(root);
      }, 0);
    });
    /* A press inside the calendar that lands on no control blurs the focused date; it is not focus leaving. The flag
       lives until the press ends, which is after the blur has been judged. */
    root.addEventListener('pointerdown', function () {
      var st = state.get(root);
      st.pressInside = true;
      /* Whichever of the two ends the press removes both, or the other one would stay behind on every press. */
      var end = function () {
        st.pressInside = false;
        document.removeEventListener('pointerup', end, true);
        document.removeEventListener('pointercancel', end, true);
        /* A press on no control (the weekday header, the gap between cells) left focus on <body>, where the root's
           keys are not heard and no later focusout comes: the lift's date takes the kit's focus back. When that date is
           not drawn (WebKit leaves no toolbar button focused after Previous or Next), the date holding the roving
           tabindex does. */
        var now = document.activeElement;
        if (st.move !== null && st.move.kind === 'lift' && (now === null || now === document.body)) {
          var btn = dateBtn(root, st.active);
          if (btn !== null) focusDateBtn(root, st.active, btn);
          else {
            var roving = root.querySelector('.fdy-calendar__day[data-date] .fdy-calendar__date[tabindex="0"]');
            if (roving !== null) kitFocus(root, roving);
          }
        }
      };
      document.addEventListener('pointerup', end, true);
      document.addEventListener('pointercancel', end, true);
    });

    root.addEventListener('click', function (e) {
      var t = e.target;
      var s = state.get(root);
      /* A click on an event in a cell, or on its "+N more", ends a lift and then opens the event or the day. Chromium
         has already ended it by then (focus on the button, see focusin); WebKit does not focus a button on a click
         (Safari on a desktop, a tap on an iPad), so the lift is still on here and ends the same way. */
      if (s.move !== null && s.move.kind === 'lift' && t.closest('.fdy-calendar__rows .fdy-calendar__event, .fdy-calendar__more')) leaveLift(root);
      var lifted = s.move !== null && s.move.kind === 'lift';
      /* While lifted, a date is a pick (or, already the target, the drop), never a day click. */
      var picked = lifted ? t.closest('.fdy-calendar__date') : null;
      /* The whole cell is the date: a click anywhere else in it outside a panel is the same pick. */
      if (picked === null && lifted && !t.closest('.fdy-calendar__panel')) {
        var tapped = t.closest('.fdy-calendar__day[data-date]');
        if (tapped !== null) picked = tapped.querySelector('.fdy-calendar__date');
      }
      if (picked !== null) { pickDate(root, picked); return; }
      var moveBtn = t.closest('.fdy-calendar__move');
      if (moveBtn !== null) { if (movable(root)) startMove(root, moveBtn); return; }
      if (t.closest('.fdy-calendar__prev')) { navigate(root, addMonths(root.getAttribute('data-month'), -1), root.getAttribute('data-view'), 'prev'); return; }
      if (t.closest('.fdy-calendar__next')) { navigate(root, addMonths(root.getAttribute('data-month'), 1), root.getAttribute('data-view'), 'next'); return; }
      if (t.closest('.fdy-calendar__today')) { navigate(root, (root.getAttribute('data-today') || localToday()).slice(0, 7), root.getAttribute('data-view'), 'today'); return; }
      var view = t.closest('.fdy-calendar__views [data-view]');
      if (view) {
        if (view.getAttribute('data-view') !== root.getAttribute('data-view')) navigate(root, root.getAttribute('data-month'), view.getAttribute('data-view'), 'view');
        return;
      }
      var openBtn = t.closest('.fdy-calendar__open');
      if (openBtn) {
        var li = openBtn.closest('[data-key]');
        root.dispatchEvent(new CustomEvent('fdy-calendar-open', { bubbles: true, cancelable: false, detail: { key: li.getAttribute('data-key') } }));
        return;
      }
      if (t.closest('.fdy-calendar__panel')) return;
      var cell = t.closest('.fdy-calendar__day[data-date]');
      if (!cell) return;
      /* Spec section 6: on desktop only the date and "+N more" are day clicks; on a phone the whole cell is. */
      if (t.closest('.fdy-calendar__date, .fdy-calendar__more') || window.matchMedia(PHONE).matches) requestDay(root, cell.getAttribute('data-date'));
    });

    root.addEventListener('keydown', function (e) {
      var s = state.get(root);
      if (s.move !== null && s.move.kind === 'lift') { liftKey(root, e); return; }
      if (s.open && e.target.closest('.fdy-calendar__panel')) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDay(root); return; }
        if (e.key === 'Tab') {
          var items = q(s.open.panel, 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])').filter(function (n) { return !n.disabled && n.getClientRects().length > 0; });
          var edge = e.shiftKey ? items[0] : items[items.length - 1];
          if (e.target === edge) { e.preventDefault(); closeDay(root); }
        }
        return;
      }
      var date = e.target.closest('.fdy-calendar__date');
      if (e.key === 'Escape' && s.open && date && date.closest('[data-date]').getAttribute('data-date') === s.open.iso) {
        e.preventDefault(); e.stopPropagation(); closeDay(root); return;
      }
      onGridKey(root, e);
    });

    root.addEventListener('pointerdown', function (e) { pressEvent(root, e); });
    /* A long press opens the browser's menu on a touch screen: not while it is becoming a drag. */
    root.addEventListener('contextmenu', function (e) {
      var s = state.get(root);
      if (s.press !== null || (s.move !== null && s.move.kind === 'drag')) e.preventDefault();
    });
    /* The browser's own drag (of a selection or an image in event content) would cancel the pointer stream. */
    root.addEventListener('dragstart', function (e) {
      if (movable(root) && e.target.closest && e.target.closest('.fdy-calendar__rows .fdy-calendar__event')) e.preventDefault();
    });
  }

  function initAll(ctx) {
    var scope = ctx && ctx.querySelectorAll ? ctx : document;
    if (scope.matches && scope.matches(ROOT)) init(scope);
    q(scope, '[data-fdy-calendar]').forEach(init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  new MutationObserver(function () {
    q(document, ROOT).forEach(function (root) { if (state.has(root)) paint(root); });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'], subtree: true });

  window.FreedayCalendar = {
    render: render,
    init: init,
    initAll: initAll,
    openDay: openDay,
    closeDay: closeDay
  };
})();
