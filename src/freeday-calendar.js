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
 * Needs freeday-popover.js (the day panel) and, for render, freeday-calendar-layout.js.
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
    empty: 'No events this month'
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
  var LOCALE = document.documentElement.getAttribute('lang') || 'en';
  var DAY_MS = 86400000;
  var fmtTitle = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'utc' });
  var fmtFull = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'utc' });
  var fmtWeekdayShort = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', timeZone: 'utc' });
  var fmtWeekdayLong = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', timeZone: 'utc' });
  var fmtTime = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: 'utc' });
  var MONDAY = Date.UTC(2024, 0, 1) / DAY_MS; // a known Monday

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
      renderEvent: typeof opts.renderEvent === 'function' ? opts.renderEvent : null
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
  }

  /* ---------- paint: every kit string, idempotent (writes only what differs) ---------- */

  function dateLabel(root, iso, count) {
    var date = fmtFull.format(utc(iso));
    if (count === 0) return date;
    return count === 1 ? textOf(root, 'dateOne', { date: date }) : textOf(root, 'dateMany', { date: date, count: String(count) });
  }

  function paint(root) {
    var month = root.getAttribute('data-month');
    var title = root.querySelector('.fdy-calendar__title');
    if (title && month) { ensureId(title); setText(title, fmtTitle.format(utc(month + '-01'))); }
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
      setAttr(abbr, 'title', fmtWeekdayLong.format(d));
      setText(abbr, fmtWeekdayShort.format(d));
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
        if (pt) { setAttr(panel, 'aria-labelledby', ensureId(pt)); setText(pt, fmtFull.format(utc(iso))); }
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
      if (h) setText(h, fmtFull.format(utc(sec.getAttribute('data-date'))));
    });
    q(root, '.fdy-calendar__time[datetime]').forEach(function (t) {
      var v = t.getAttribute('datetime');
      setText(t, fmtTime.format(new Date(Date.UTC(2000, 0, 1, +v.slice(0, 2), +v.slice(3, 5)))));
    });
    q(root, '[data-parts] .fdy-calendar__part').forEach(function (p) {
      var li = p.closest('[data-parts]');
      setText(p, textOf(root, 'part', { part: li.getAttribute('data-part'), parts: li.getAttribute('data-parts') }));
    });
    q(root, '.fdy-calendar__empty .fdy-state__title').forEach(function (t) { setText(t, textOf(root, 'empty')); });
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
    s.active = s.pending;
    s.pending = null;
    rove(root);
    kitFocus(root, btn);
    return true;
  }

  /* ---------- navigation ---------- */

  /* Polite live region for the new month: in the open modal <dialog> that holds the calendar (everything outside it
     is inert), else in <body>; created on first use, shared per page, like the board's. Nothing is added to the
     calendar's own markup. */
  function announceMonth(root) {
    var title = root.querySelector('.fdy-calendar__title');
    if (!title || title.textContent === '') return;
    var message = title.textContent;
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
      return;
    }
    if (!drawn) {
      if (s && month !== root.getAttribute('data-month')) s.awaitMonth = true;
      return; // markup another stack drew: that stack renders the answer
    }
    var next = {};
    for (var k in drawn.opts) if (Object.prototype.hasOwnProperty.call(drawn.opts, k)) next[k] = drawn.opts[k];
    if (!drawn.todayGiven) delete next.today; // the viewer's date moves on; an explicit today stays
    next.month = month;
    next.view = view;
    var before = root.getAttribute('data-month');
    render(root, drawn.events, next);
    if (month !== before) announceMonth(root);
  }

  /* ---------- init ---------- */

  function init(root) {
    if (root.dataset.fdyCalendarReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    root.dataset.fdyCalendarReady = '1';
    state.set(root, { active: null, pending: null, open: null, inside: false, mark: null, awaitMonth: false, kitFocusing: false, month: root.getAttribute('data-month') });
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
        if (s.awaitMonth) { s.awaitMonth = false; announceMonth(root); }
      }
      /* Only focus lost with its removed node is rescued; focus the app put on another live element stays. */
      var active = document.activeElement;
      if (s.inside && s.mark && (active === null || active === document.body)) restoreFocus(root, s.mark);
    }).observe(root, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-month', 'data-view', 'data-count', 'data-today', 'data-date', 'data-part', 'data-parts', 'data-span', 'style', 'datetime',
        'data-fdy-text-previous', 'data-fdy-text-next', 'data-fdy-text-today', 'data-fdy-text-views', 'data-fdy-text-month',
        'data-fdy-text-agenda', 'data-fdy-text-more', 'data-fdy-text-date-one', 'data-fdy-text-date-many', 'data-fdy-text-part',
        'data-fdy-text-empty']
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
      s.active = iso;
      rove(root);
      kitFocus(root, btn);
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

  function onGridKey(root, e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest('.fdy-calendar__panel')) return;
    var btn = e.target.closest('.fdy-calendar__date');
    if (!btn) return;
    var iso = btn.closest('[data-date]').getAttribute('data-date');
    var n = dayNum(iso);
    var head = root.querySelector('.fdy-calendar__weekdays [data-weekday]');
    var sundayFirst = head !== null && head.getAttribute('data-weekday') === '7';
    var wd = new Date(n * DAY_MS).getUTCDay();
    var col = sundayFirst ? wd : (wd + 6) % 7;
    var target = null;
    var paged = false;
    switch (e.key) {
      case 'ArrowLeft': target = isoDay(n - 1); break;
      case 'ArrowRight': target = isoDay(n + 1); break;
      case 'ArrowUp': target = isoDay(n - 7); break;
      case 'ArrowDown': target = isoDay(n + 7); break;
      case 'Home': target = isoDay(n - col); break;
      case 'End': target = isoDay(n + 6 - col); break;
      case 'PageUp': target = shiftMonthDay(iso, -1); paged = true; break;
      case 'PageDown': target = shiftMonthDay(iso, 1); paged = true; break;
      default: return;
    }
    e.preventDefault();
    focusDate(root, target, paged);
  }

  /* ---------- wiring ---------- */

  function wire(root) {
    root.addEventListener('focusin', function (e) {
      var s = state.get(root);
      s.inside = true;
      s.mark = markOf(e.target, root);
      /* The user moved focus on their own: a date a keyboard step was waiting for is no longer wanted. */
      if (!s.kitFocusing) s.pending = null;
    });
    /* Focus that leaves for something outside clears the rescue. Focus lost because its element was removed (a
       framework re-render) keeps it, so the observer can put focus back on the same event or date. */
    root.addEventListener('focusout', function (e) {
      if (e.relatedTarget && root.contains(e.relatedTarget)) return;
      if (e.relatedTarget) {
        var now = state.get(root);
        now.inside = false;
        now.pending = null;
        return;
      }
      var left = e.target;
      setTimeout(function () { if (left.isConnected) { var st = state.get(root); st.inside = false; st.pending = null; } }, 0);
    });

    root.addEventListener('click', function (e) {
      var t = e.target;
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

  window.FreedayCalendar = {
    render: render,
    init: init,
    initAll: initAll,
    openDay: openDay,
    closeDay: closeDay
  };
})();
