/* Freeday, date picker enhancer (optional, zero-dependency).
 * Builds an input-styled trigger + calendar popover from an empty wrapper.
 * Locale comes from <html lang> (via Intl), month/weekday/value formatting is not hardcoded.
 *
 * Markup contract:
 *  - Single:  <div data-fdy-datepicker data-value="2026-07-21" data-label="Upload date"
 *               data-placeholder="Choose a date" data-min="2026-01-01" data-max="2026-12-31"></div>
 *  - Range:   <div data-fdy-daterange role="group" aria-label="Date range">
 *               <div data-fdy-datepicker data-role="from" data-placeholder="From"></div>
 *               <span class="fdy-daterange__sep">–</span>
 *               <div data-fdy-datepicker data-role="to" data-placeholder="To"></div>
 *             </div>
 *    The range links the two: the end can never precede the start (out-of-range days disable).
 *  - Range in ONE field: <div data-fdy-daterange data-layout="single" data-value="2026-11-01/2026-11-30"
 *               data-label="Period"></div>
 *    One trigger, one calendar: the first day picked is the start, the second the end. The value is
 *    "start/end" (ISO 8601 interval) or "", and it changes only when the range is whole, announced
 *    by "fdy-daterange-settled" {from, to} on the root. Escape or a click outside drops half a range.
 *  - Month:  <div data-fdy-datepicker data-mode="month" data-value="2026-10"></div>
 *    The calendar opens ON the month grid and stops there; the value is "YYYY-MM".
 *
 * Emits a bubbling "fdy-datepicker-change" CustomEvent on the wrapper: detail {value, date}.
 * Keyboard in the grid: ←/→ ±1 day, ↑/↓ ±1 week, Home/End week edge, PageUp/Down ±month,
 * Shift+PageUp/Down ±year, Enter/Space select, Esc close (focus returns to the trigger).
 */
(function () {
  'use strict';

  /* The nearest `lang` wins, which is the better escape hatch than any attribute the kit could
     invent: an Indonesian app writes <html lang="id"> and gets Indonesian month and weekday names
     back automatically, and a region with its own `lang` gets its own. It is read at every draw,
     and a `lang` that changes draws every picker again (the observer at the end). The FALLBACK
     follows the kit's default language, or a page without `lang` would read English labels
     around Indonesian month names. */
  var FORMATS = {
    month: { month: 'long', year: 'numeric' },
    value: { day: '2-digit', month: 'short', year: 'numeric' },
    dayLabel: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    monthCell: { month: 'short' },
    weekday: { weekday: 'short' }
  };
  var formatters = {};
  function fmt(root, name) {
    var host = root.closest('[lang]');
    var locale = host !== null && host.getAttribute('lang') !== '' ? host.getAttribute('lang') : 'en';
    var key = locale + ' ' + name;
    if (!Object.prototype.hasOwnProperty.call(formatters, key)) formatters[key] = new Intl.DateTimeFormat(locale, FORMATS[name]);
    return formatters[key];
  }
  /* Each picker's redraw for a new `lang`: the trigger's value and, when open, the panel. */
  var relang = new WeakMap();

  /* User-facing strings. English by default, and every one overridable per element with
   * `data-fdy-text-<key>`, so a host that speaks another language (an Indonesian app on the raw
   * path, and every Blazor app, whose picker IS this enhancer) supplies its own without forking
   * this file.
   *
   * This table arrived late, in 2.2.0: the ten labels below were written as literals passed to
   * `navButton()` / `titleButton()`, so the guard that proves no enhancer string is hard-coded
   * never saw them — it looks for the line that writes to the DOM, and here that line only ever
   * sees a variable. Month and weekday names are NOT here on purpose: they come from `Intl`
   * through the page's `lang`, which is a better hatch than anything the kit could invent.
   * The `{label}` in the three title strings is the period the button drills into. */
  var TEXT = {
    label: 'Date',
    placeholder: 'Choose a date',
    /* The month mode's own pair. Reusing `label` and `placeholder` would name a month field "Date"
       and ask the reader to "Choose a date" on a control that cannot express a day, so every caller
       would have to pass both attributes to undo a default that was simply wrong for the mode. */
    labelMonth: 'Month',
    placeholderMonth: 'Choose a month',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    prevYear: 'Previous year',
    nextYear: 'Next year',
    prevYears: 'Previous years',
    nextYears: 'Next years',
    chooseMonth: '{label}, choose month',
    chooseYear: '{label}, choose year',
    backToMonths: '{start} to {end}, back to months',
    /* The single-field range's own pair, for the same reason month mode has one: "Choose a date"
       on a field that wants two of them tells the reader half the job. */
    labelRange: 'Date range',
    placeholderRange: 'Choose dates',
    /* Appended to a day's accessible name, so an end of the range is not told by colour alone. */
    rangeStart: 'range start',
    rangeEnd: 'range end'
  };
  /* HTML lowercases attribute names, so a camelCase key like `prevMonth` can only ever be written
     as `data-fdy-text-prevmonth`, while the kebab form anybody would reach for,
     `data-fdy-text-prev-month`, becomes a DIFFERENT attribute the enhancer never reads, and the
     override fails silently. So the key is kebab-cased for the lookup; the run-together spelling
     still resolves. */
  function textAttr(root, key) {
    if (!root || !root.getAttribute) return null;
    var kebab = root.getAttribute('data-fdy-text-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    return kebab != null && kebab !== '' ? kebab : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key, vars) {
    var custom = textAttr(root, key);
    var s = custom != null && custom !== '' ? custom : TEXT[key];
    if (vars) for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }
  var uidSeq = 0;
  function uid(p) { uidSeq += 1; return p + '-' + uidSeq; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function toISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function toISOMonth(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function parseISO(s) {
    if (!s) return null;
    var p = String(s).split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  /* Month mode reads BOTH shapes, and the day it drops is the point: a bound of "2026-03" lands on
     March 1st, and monthDisabled then compares a whole month against it correctly at either end,
     so an app can pass the same strings it stores. A full date still works for a host that keeps
     its bounds in one format across a form. */
  function parseISOMonth(s) {
    if (!s) return null;
    var p = String(s).split('-');
    if (p.length < 2) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, p.length > 2 ? Number(p[2]) : 1);
    return isNaN(d.getTime()) ? null : d;
  }
  /* "start/end", the ISO 8601 interval form, so a range is ONE `data-value` like every other kit
     control and `freeday-form.js` can require it without knowing it is a range. Half an interval,
     or an end before its start, reads as empty: the field never shows a range it would not commit. */
  function parseInterval(s) {
    var p = String(s || '').split('/');
    var a = p.length === 2 ? parseISO(p[0]) : null;
    var b = p.length === 2 ? parseISO(p[1]) : null;
    if (!a || !b || b.getTime() < a.getTime()) return { start: null, end: null };
    return { start: a, end: b };
  }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function sameDay(a, b) { return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function addMonths(d, n) { var x = new Date(d); x.setMonth(x.getMonth() + n); return x; }

  function weekdayHeaders(root) {
    var monday = new Date(2024, 0, 1); // a known Monday
    var out = [];
    for (var i = 0; i < 7; i++) out.push(fmt(root, 'weekday').format(addDays(monday, i)));
    return out;
  }

  var CAL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path></svg>';

  function initPicker(wrap) {
    if (wrap.dataset.fdyDpReady === '1') return wrap._fdyDp || null;
    if (wrap.closest('[data-fdy-ignore]')) return null;
    wrap.dataset.fdyDpReady = '1';
    wrap.classList.add('fdy-datepicker');

    /* `data-mode="month"` makes the month grid the DESTINATION rather than a waypoint: the panel
       opens on it, Enter and a click commit from it, the day grid is never built, and the value is
       "YYYY-MM". Anything else, including the attribute's absence, is the day picker unchanged. */
    var monthOnly = wrap.getAttribute('data-mode') === 'month';
    /* A `data-fdy-daterange` root reaches this function only for `data-layout="single"`: the range
       in one field. It is the same calendar with a different answer, so it lives here rather than
       in a second copy of everything below. `selected` holds the start and `selectedEnd` the end;
       `anchor` is a start picked in this opening and not yet answered by an end, and `preview` the
       day the pointer or the keyboard is on while it waits. */
    var rangeMode = wrap.hasAttribute('data-fdy-daterange');
    var parseVal = monthOnly ? parseISOMonth : parseISO;
    var placeholder = wrap.getAttribute('data-placeholder') || textOf(wrap, monthOnly ? 'placeholderMonth' : rangeMode ? 'placeholderRange' : 'placeholder');
    var label = wrap.getAttribute('data-label') || (rangeMode && wrap.getAttribute('aria-label')) || textOf(wrap, monthOnly ? 'labelMonth' : rangeMode ? 'labelRange' : 'label');
    var seed = rangeMode ? parseInterval(wrap.getAttribute('data-value')) : null;
    var selected = rangeMode ? seed.start : parseVal(wrap.getAttribute('data-value'));
    var selectedEnd = rangeMode ? seed.end : null;
    var anchor = null, preview = null;
    if (rangeMode) {
      wrap.classList.add('fdy-datepicker--range');
      /* The group role the split layout needs would wrap one button here; the trigger carries
         the name instead. */
      wrap.removeAttribute('role');
      wrap.removeAttribute('aria-label');
    }
    var minDate = parseVal(wrap.getAttribute('data-min'));
    var maxDate = parseVal(wrap.getAttribute('data-max'));
    var rangeStart = null, rangeEnd = null; // for in-range shading
    var view = startOfDay(selected || new Date());
    view = new Date(view.getFullYear(), view.getMonth(), 1);
    var focusDate = null;
    /* 'days' | 'months', the calendar drills one level up rather than growing furniture beside the
       title. Before this, the only pointer route to another month was one click per month: from
       August 2026 to March 2022 is fifty-three of them. Shift+PageUp already jumped a year, but a
       shortcut nobody can see is not an affordance, the repo's own test helper clicked "previous
       month" twenty-four times to reach a date two years back. */
    var mode = monthOnly ? 'months' : 'days';
    var focusMonth = null;
    var focusYear = null;

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'fdy-datepicker__trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', label);
    var valueSpan = document.createElement('span');
    valueSpan.className = 'fdy-datepicker__value';
    trigger.appendChild(valueSpan);
    // Icon variants (Freeday convention for JS-built controls): [data-fdy-no-icon] omits the
    // icon; a [data-fdy-icon] child supplies a custom SVG; otherwise the default calendar.
    if (!wrap.hasAttribute('data-fdy-no-icon')) {
      var customIcon = wrap.querySelector('[data-fdy-icon]');
      var icon = document.createElement('span');
      icon.className = 'fdy-datepicker__icon';
      icon.innerHTML = customIcon ? customIcon.innerHTML : CAL_ICON;
      if (customIcon) customIcon.remove();
      trigger.appendChild(icon);
    }

    var panel = document.createElement('div');
    panel.className = 'fdy-datepicker__panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'false');
    panel.setAttribute('aria-label', label);
    panel.hidden = true;

    wrap.appendChild(trigger);
    wrap.appendChild(panel);

    function rangeValue() {
      return selected && selectedEnd ? toISO(selected) + '/' + toISO(selectedEnd) : '';
    }

    function updateDisplay() {
      if (rangeMode) {
        wrap.setAttribute('data-value', rangeValue());
        if (selected && selectedEnd) {
          valueSpan.textContent = fmt(wrap, 'value').format(selected) + ' – ' + fmt(wrap, 'value').format(selectedEnd);
          valueSpan.classList.remove('fdy-datepicker__value--placeholder');
        } else {
          valueSpan.textContent = placeholder;
          valueSpan.classList.add('fdy-datepicker__value--placeholder');
        }
        return;
      }
      /* Mirror the value onto the ROOT, which until now only seeded it. `freeday-select.js` has
         always done this, so this makes the family agree rather than inventing a second idea, and
         it is what lets `freeday-form.js` require a kit control without knowing which control it
         is: one attribute instead of five event names (#096). */
      wrap.setAttribute('data-value', selected ? (monthOnly ? toISOMonth(selected) : toISO(selected)) : '');
      if (selected) {
        /* Through the same `Intl` formatter the month CELLS and the day grid's title already use,
           which is the whole reason this mode exists: <input type="month"> names the month in the
           browser's language, this names it in the page's. */
        valueSpan.textContent = fmt(wrap, monthOnly ? 'month' : 'value').format(selected);
        valueSpan.classList.remove('fdy-datepicker__value--placeholder');
      } else {
        valueSpan.textContent = placeholder;
        valueSpan.classList.add('fdy-datepicker__value--placeholder');
      }
    }

    function isDisabled(d) {
      if (minDate && startOfDay(d).getTime() < startOfDay(minDate).getTime()) return true;
      if (maxDate && startOfDay(d).getTime() > startOfDay(maxDate).getTime()) return true;
      return false;
    }

    function monthDisabled(year, month) {
      var last = new Date(year, month + 1, 0);
      var first = new Date(year, month, 1);
      if (minDate && startOfDay(last).getTime() < startOfDay(minDate).getTime()) return true;
      if (maxDate && startOfDay(first).getTime() > startOfDay(maxDate).getTime()) return true;
      return false;
    }

    function titleButton(text, aria, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'fdy-cal__title';
      b.id = uid('fdy-cal-title');
      b.textContent = text;
      b.setAttribute('aria-label', aria);
      b.addEventListener('click', onClick);
      return b;
    }

    /* Every arrow rebuilds the panel, and with it the arrow that was pressed, so focus fell to <body>
       and the next key press (another arrow, Escape) went nowhere. The arrow in the same place takes
       focus back, unless the handler already moved it somewhere in the panel on purpose. */
    function navButton(glyph, aria, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'fdy-cal__nav';
      b.textContent = glyph;
      b.setAttribute('aria-label', aria);
      var side = glyph === '‹' ? 'prev' : 'next';
      b.setAttribute('data-fdy-nav', side);
      b.addEventListener('click', function () {
        onClick();
        if (!panel.contains(document.activeElement)) {
          var again = panel.querySelector('.fdy-cal__nav[data-fdy-nav="' + side + '"]');
          if (again) again.focus();
        }
      });
      return b;
    }

    function render() {
      /* The floor of the drill, stated once here rather than at every caller that could lower it:
         in month mode there is no level below months, so the day grid is unreachable by
         construction instead of by every path remembering not to ask for it. */
      if (monthOnly && mode === 'days') mode = 'months';
      if (mode === 'years') { renderYears(); return; }
      if (mode === 'months') { renderMonths(); return; }
      panel.innerHTML = '';
      var head = document.createElement('div');
      head.className = 'fdy-cal__head';
      var title = titleButton(fmt(wrap, 'month').format(view), textOf(wrap, 'chooseMonth', { label: fmt(wrap, 'month').format(view) }), function () {
        mode = 'months';
        focusMonth = view.getMonth();
        render();
        focusMonthCell();
      });
      panel.setAttribute('aria-labelledby', title.id);
      head.appendChild(navButton('‹', textOf(wrap, 'prevMonth'), function () { view = addMonths(view, -1); render(); }));
      head.appendChild(title);
      head.appendChild(navButton('›', textOf(wrap, 'nextMonth'), function () { view = addMonths(view, 1); render(); }));
      panel.appendChild(head);

      var grid = document.createElement('div');
      grid.className = 'fdy-cal__grid';
      grid.setAttribute('role', 'grid');
      grid.setAttribute('aria-labelledby', title.id);
      weekdayHeaders(wrap).forEach(function (w) {
        var c = document.createElement('div');
        c.className = 'fdy-cal__dow';
        c.setAttribute('role', 'columnheader');
        c.setAttribute('aria-label', w);
        c.textContent = w;
        grid.appendChild(c);
      });

      var first = new Date(view.getFullYear(), view.getMonth(), 1);
      var offset = (first.getDay() + 6) % 7; // Monday-first
      var startCell = addDays(first, -offset);
      var today = new Date();
      if (!focusDate) focusDate = selected || today;
      // Keep the roving cell inside the visible month so the grid is always keyboard-reachable.
      if (focusDate.getMonth() !== view.getMonth() || focusDate.getFullYear() !== view.getFullYear()) {
        var dim = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
        focusDate = new Date(view.getFullYear(), view.getMonth(), Math.min(focusDate.getDate(), dim));
      }

      for (var i = 0; i < 42; i++) {
        var d = addDays(startCell, i);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fdy-cal__day';
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('aria-label', fmt(wrap, 'dayLabel').format(d));
        btn.textContent = d.getDate();
        if (d.getMonth() !== view.getMonth()) btn.classList.add('is-outside');
        if (sameDay(d, today)) btn.classList.add('is-today');
        if (rangeMode) paintRange(btn, d);
        else if (selected && sameDay(d, selected)) { btn.classList.add('is-selected'); btn.setAttribute('aria-selected', 'true'); }
        if (rangeStart && rangeEnd) {
          var t = startOfDay(d).getTime();
          if (t > startOfDay(rangeStart).getTime() && t < startOfDay(rangeEnd).getTime()) btn.classList.add('in-range');
        }
        if (isDisabled(d)) btn.disabled = true;
        btn.tabIndex = sameDay(d, focusDate) ? 0 : -1;
        btn._date = d;
        btn.addEventListener('click', (function (dd) { return function () { pick(dd); }; })(d));
        grid.appendChild(btn);
      }
      grid.addEventListener('keydown', onGridKey);
      if (rangeMode) grid.addEventListener('mouseover', onRangeHover);
      panel.appendChild(grid);
    }

    /* The two ends the grid shows. While a start waits for its end, the end is the day under the
       pointer or the keyboard, and only when it does not precede the start: a day before it would
       become the new start, so drawing a band backwards would promise something a click will not do. */
    function shownEnds() {
      if (anchor) {
        var to = preview && startOfDay(preview).getTime() >= anchor.getTime() ? startOfDay(preview) : null;
        return { from: anchor, to: to, pending: true };
      }
      return { from: selected, to: selectedEnd, pending: false };
    }

    /* Every range state of one day cell, written in full each time, so the same function serves the
       render and the cheaper repaint a hover asks for (rebuilding the grid under a moving pointer
       would replace the element the pointer is on). The ends are rounded on their outer side only,
       and a committed end is filled like a picked day. A previewed end is not filled: it is not an
       answer yet. Each end also says so in its accessible name, so the range is not colour alone. */
    function paintRange(btn, d) {
      var ends = shownEnds();
      var t = startOfDay(d).getTime();
      var isFrom = !!ends.from && sameDay(d, ends.from);
      var isTo = !!ends.to && sameDay(d, ends.to);
      var span = !!ends.from && !!ends.to && !sameDay(ends.from, ends.to);
      var filled = isFrom || (isTo && !ends.pending);
      btn.classList.toggle('is-selected', filled);
      if (filled) btn.setAttribute('aria-selected', 'true'); else btn.removeAttribute('aria-selected');
      btn.classList.toggle('is-range-start', isFrom && span);
      btn.classList.toggle('is-range-end', isTo && span);
      btn.classList.toggle('in-range', span && ((t > ends.from.getTime() && t < ends.to.getTime()) || (isTo && ends.pending)));
      var name = fmt(wrap, 'dayLabel').format(d);
      if (isFrom) name += ', ' + textOf(wrap, 'rangeStart');
      else if (isTo && !ends.pending) name += ', ' + textOf(wrap, 'rangeEnd');
      btn.setAttribute('aria-label', name);
    }

    function repaintRange() {
      Array.prototype.forEach.call(panel.querySelectorAll('.fdy-cal__day'), function (btn) {
        if (btn._date) paintRange(btn, btn._date);
      });
    }

    function onRangeHover(e) {
      if (!anchor) return;
      var cell = e.target && e.target.closest ? e.target.closest('.fdy-cal__day') : null;
      if (!cell || !cell._date || cell.disabled) return;
      if (preview && sameDay(preview, cell._date)) return;
      preview = cell._date;
      repaintRange();
    }

    /* First pick: the start, and the panel stays open for the end. Second pick on or after it: the
       range is whole, committed and announced, and the panel closes. A second pick BEFORE the start
       becomes the new start instead of silently swapping the two, which would leave the reader
       wondering which end they just moved. */
    function pickRange(d) {
      var day = startOfDay(d);
      focusDate = day;
      if (!anchor || day.getTime() < anchor.getTime()) {
        anchor = day;
        preview = day;
        render();
        focusFocusDate();
        return;
      }
      selected = anchor;
      selectedEnd = day;
      anchor = null;
      preview = null;
      updateDisplay();
      wrap.dispatchEvent(new CustomEvent('fdy-daterange-settled', {
        bubbles: true, detail: { from: toISO(selected), to: toISO(selectedEnd) }
      }));
      close(true);
    }

    function renderMonths() {
      panel.innerHTML = '';
      var year = view.getFullYear();
      var head = document.createElement('div');
      head.className = 'fdy-cal__head';
      var title = titleButton(String(year), textOf(wrap, 'chooseYear', { label: year }), function () {
        mode = 'years';
        focusYear = year;
        render();
        focusYearCell();
      });
      panel.setAttribute('aria-labelledby', title.id);
      head.appendChild(navButton('‹', textOf(wrap, 'prevYear'), function () { view = addMonths(view, -12); render(); focusMonthCell(); }));
      head.appendChild(title);
      head.appendChild(navButton('›', textOf(wrap, 'nextYear'), function () { view = addMonths(view, 12); render(); focusMonthCell(); }));
      panel.appendChild(head);

      var grid = document.createElement('div');
      grid.className = 'fdy-cal__grid fdy-cal__grid--months';
      grid.setAttribute('role', 'grid');
      grid.setAttribute('aria-labelledby', title.id);
      var today = new Date();
      if (focusMonth === null) focusMonth = view.getMonth();
      for (var m = 0; m < 12; m++) {
        var cellDate = new Date(year, m, 1);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fdy-cal__month';
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('aria-label', fmt(wrap, 'month').format(cellDate));
        btn.textContent = fmt(wrap, 'monthCell').format(cellDate);
        if (today.getFullYear() === year && today.getMonth() === m) btn.classList.add('is-today');
        if (selected && selected.getFullYear() === year && selected.getMonth() === m) {
          btn.classList.add('is-selected');
          btn.setAttribute('aria-selected', 'true');
        }
        if (monthDisabled(year, m)) btn.disabled = true;
        btn.tabIndex = m === focusMonth ? 0 : -1;
        btn.addEventListener('click', (function (mm) { return function () { chooseMonth(mm); }; })(m));
        grid.appendChild(btn);
      }
      grid.addEventListener('keydown', onMonthKey);
      panel.appendChild(grid);
    }

    /* A page of twelve years, aligned so pages TILE: 2016-2027, 2028-2039. Anchoring the page on
       the year in view instead would make ‹ and › land on overlapping windows, and the same year
       would appear at a different spot every time you stepped. */
    var YEARS_PER_PAGE = 12;
    function yearPageStart(y) { return Math.floor(y / YEARS_PER_PAGE) * YEARS_PER_PAGE; }

    /* A year is only unreachable when EVERY month in it falls outside min/max, the same rule
       monthDisabled applies one level down, for the same reason: a bound that sits inside the year
       disables neither end. */
    function yearDisabled(y) {
      if (minDate && new Date(y, 11, 31) < startOfDay(minDate)) return true;
      if (maxDate && new Date(y, 0, 1) > startOfDay(maxDate)) return true;
      return false;
    }

    function renderYears() {
      panel.innerHTML = '';
      var start = yearPageStart(view.getFullYear());
      var end = start + YEARS_PER_PAGE - 1;
      var head = document.createElement('div');
      head.className = 'fdy-cal__head';
      var title = titleButton(start + ' – ' + end, textOf(wrap, 'backToMonths', { start: start, end: end }), function () {
        mode = 'months';
        focusMonth = view.getMonth();
        render();
        focusMonthCell();
      });
      panel.setAttribute('aria-labelledby', title.id);
      head.appendChild(navButton('‹', textOf(wrap, 'prevYears'), function () { moveYearFocus(focusYear - YEARS_PER_PAGE); }));
      head.appendChild(title);
      head.appendChild(navButton('›', textOf(wrap, 'nextYears'), function () { moveYearFocus(focusYear + YEARS_PER_PAGE); }));
      panel.appendChild(head);

      var grid = document.createElement('div');
      grid.className = 'fdy-cal__grid fdy-cal__grid--years';
      grid.setAttribute('role', 'grid');
      grid.setAttribute('aria-labelledby', title.id);
      var thisYear = new Date().getFullYear();
      if (focusYear === null) focusYear = view.getFullYear();
      for (var i = 0; i < YEARS_PER_PAGE; i++) {
        var y = start + i;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fdy-cal__year';
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('aria-label', String(y));
        btn.textContent = String(y);
        if (y === thisYear) btn.classList.add('is-today');
        if (selected && selected.getFullYear() === y) {
          btn.classList.add('is-selected');
          btn.setAttribute('aria-selected', 'true');
        }
        if (yearDisabled(y)) btn.disabled = true;
        btn.tabIndex = y === focusYear ? 0 : -1;
        btn.addEventListener('click', (function (yy) { return function () { openYear(yy); }; })(y));
        grid.appendChild(btn);
      }
      grid.addEventListener('keydown', onYearKey);
      panel.appendChild(grid);
    }

    function focusYearCell() {
      var cell = panel.querySelector('.fdy-cal__year[tabindex="0"]');
      if (cell) cell.focus();
    }

    /* Picking a year is navigation, exactly like picking a month: it drops to the month grid of
       that year. Nothing is committed until a DAY is chosen. */
    function openYear(y) {
      view = new Date(y, view.getMonth(), 1);
      focusMonth = view.getMonth();
      mode = 'months';
      render();
      focusMonthCell();
    }

    function moveYearFocus(y) {
      focusYear = y;
      view = new Date(y, view.getMonth(), 1);
      render();
      focusYearCell();
    }

    function onYearKey(e) {
      var handled = true;
      switch (e.key) {
        case 'ArrowLeft': moveYearFocus(focusYear - 1); break;
        case 'ArrowRight': moveYearFocus(focusYear + 1); break;
        case 'ArrowUp': moveYearFocus(focusYear - 3); break;
        case 'ArrowDown': moveYearFocus(focusYear + 3); break;
        case 'Home': moveYearFocus(yearPageStart(focusYear)); break;
        case 'End': moveYearFocus(yearPageStart(focusYear) + YEARS_PER_PAGE - 1); break;
        case 'PageUp': moveYearFocus(focusYear - YEARS_PER_PAGE); break;
        case 'PageDown': moveYearFocus(focusYear + YEARS_PER_PAGE); break;
        case 'Enter':
        case ' ': openYear(focusYear); break;
        case 'Escape': close(true); break;
        default: handled = false;
      }
      if (handled) { e.preventDefault(); e.stopPropagation(); }
    }

    function focusMonthCell() {
      var cell = panel.querySelector('.fdy-cal__month[tabindex="0"]');
      if (cell) cell.focus();
    }

    /* What a month cell DOES, decided in one place for the click handler and the Enter key alike.
       In day mode a month is a step on the way down; in month mode it is the answer. */
    function chooseMonth(m) {
      if (monthOnly) pickMonth(m);
      else openMonth(m);
    }

    function pickMonth(m) {
      var year = view.getFullYear();
      if (monthDisabled(year, m)) return;
      selected = new Date(year, m, 1);
      focusMonth = m;
      focusDate = selected;
      updateDisplay();
      /* The same event name, so a host already listening keeps listening, and `date` is still a
         real Date (the first of the month) rather than a second shape to parse. */
      wrap.dispatchEvent(new CustomEvent('fdy-datepicker-change', {
        bubbles: true, detail: { value: toISOMonth(selected), date: new Date(selected) }
      }));
      close(true);
    }

    /* Picking a month is navigation, not selection: it drops back to the day grid with the roving
       cell clamped into the new month, so nothing is committed until a DAY is chosen. */
    function openMonth(m) {
      var dim = new Date(view.getFullYear(), m + 1, 0).getDate();
      var day = focusDate ? Math.min(focusDate.getDate(), dim) : 1;
      view = new Date(view.getFullYear(), m, 1);
      focusDate = new Date(view.getFullYear(), m, day);
      mode = 'days';
      render();
      focusFocusDate();
    }

    function moveMonthFocus(index, yearDelta) {
      if (yearDelta) view = addMonths(view, yearDelta * 12);
      focusMonth = (index + 12) % 12;
      render();
      focusMonthCell();
    }

    function onMonthKey(e) {
      var handled = true;
      switch (e.key) {
        case 'ArrowLeft': moveMonthFocus(focusMonth - 1, 0); break;
        case 'ArrowRight': moveMonthFocus(focusMonth + 1, 0); break;
        case 'ArrowUp': moveMonthFocus(focusMonth - 3, 0); break;
        case 'ArrowDown': moveMonthFocus(focusMonth + 3, 0); break;
        case 'Home': moveMonthFocus(0, 0); break;
        case 'End': moveMonthFocus(11, 0); break;
        case 'PageUp': moveMonthFocus(focusMonth, -1); break;
        case 'PageDown': moveMonthFocus(focusMonth, 1); break;
        case 'Enter':
        case ' ': chooseMonth(focusMonth); break;
        case 'Escape': close(true); break;
        default: handled = false;
      }
      if (handled) e.preventDefault();
    }

    function focusFocusDate() {
      var cell = panel.querySelector('.fdy-cal__day[tabindex="0"]');
      if (cell) cell.focus();
    }

    function moveFocus(next) {
      focusDate = next;
      /* The keyboard previews the band exactly as the pointer does, or a keyboard user would pick
         the end without ever seeing the range they are about to commit. */
      if (anchor) preview = startOfDay(next);
      if (next.getMonth() !== view.getMonth() || next.getFullYear() !== view.getFullYear()) {
        view = new Date(next.getFullYear(), next.getMonth(), 1);
      }
      render();
      focusFocusDate();
    }

    function onGridKey(e) {
      var handled = true;
      switch (e.key) {
        case 'ArrowLeft': moveFocus(addDays(focusDate, -1)); break;
        case 'ArrowRight': moveFocus(addDays(focusDate, 1)); break;
        case 'ArrowUp': moveFocus(addDays(focusDate, -7)); break;
        case 'ArrowDown': moveFocus(addDays(focusDate, 7)); break;
        case 'Home': moveFocus(addDays(focusDate, -((focusDate.getDay() + 6) % 7))); break;
        case 'End': moveFocus(addDays(focusDate, 6 - ((focusDate.getDay() + 6) % 7))); break;
        case 'PageUp': moveFocus(addMonths(focusDate, e.shiftKey ? -12 : -1)); break;
        case 'PageDown': moveFocus(addMonths(focusDate, e.shiftKey ? 12 : 1)); break;
        case 'Enter':
        case ' ': pick(focusDate); break;
        case 'Escape': close(true); break;
        default: handled = false;
      }
      if (handled) e.preventDefault();
    }

    function pick(d) {
      if (isDisabled(d)) return;
      if (rangeMode) { pickRange(d); return; }
      selected = startOfDay(d);
      focusDate = selected;
      updateDisplay();
      wrap.dispatchEvent(new CustomEvent('fdy-datepicker-change', {
        bubbles: true, detail: { value: toISO(selected), date: new Date(selected) }
      }));
      close(true);
    }

    var _pop = null;
    function popCtl() { if (_pop === null && window.FreedayPopover) _pop = window.FreedayPopover.attach(panel, trigger); return _pop; }

    /* The three field states the CSS has always styled (`:disabled`, `[aria-readonly="true"]`,
       `[aria-invalid="true"]`) and this enhancer never set, so only the stacks that re-implement
       the control natively had them. Read from the seed at init and settable afterwards, because
       a host that renders once — every Blazor wrapper does, `ShouldRender => false` — cannot
       express a later change any other way. */
    function flagOf(name) {
      var v = wrap.getAttribute('data-' + name);
      return v != null && v !== 'false';
    }
    /* Named `state*`, not `is*`: this file already has an `isDisabled(date)` deciding whether a
       DAY falls outside min/max, and shadowing it with a boolean made the day grid throw on every
       render — silently, since the panel still opened and only its cells went missing. */
    var stateDisabled = flagOf('disabled');
    var stateReadonly = flagOf('readonly');
    var stateInvalid = flagOf('invalid');
    /* `data-id` and `data-describedby`: the trigger this enhancer BUILDS is the element a form
       has to point its label and its error text at, and the raw path had no way to say so. */
    if (wrap.getAttribute('data-id')) trigger.id = wrap.getAttribute('data-id');
    if (wrap.getAttribute('data-describedby')) trigger.setAttribute('aria-describedby', wrap.getAttribute('data-describedby'));

    function applyState() {
      trigger.disabled = stateDisabled;
      if (stateReadonly) trigger.setAttribute('aria-readonly', 'true');
      else trigger.removeAttribute('aria-readonly');
      if ((stateDisabled || stateReadonly) && !panel.hidden) close(false);
    }
    /* `invalid` is written only when the HOST changes it. A render-once host (Blazor) pushes every
       state on every parent re-render, and rewriting an unchanged `false` erased the mark
       freeday-form.js had painted, leaving its message under a field no longer red (#114). */
    function applyInvalid() {
      if (stateInvalid) trigger.setAttribute('aria-invalid', 'true');
      else trigger.removeAttribute('aria-invalid');
      wrap.classList.toggle('fdy-datepicker--error', stateInvalid);
    }
    function setState(next) {
      if (!next) return;
      if (next.disabled != null) stateDisabled = !!next.disabled;
      if (next.readonly != null) stateReadonly = !!next.readonly;
      if (next.invalid != null && !!next.invalid !== stateInvalid) {
        stateInvalid = !!next.invalid;
        applyInvalid();
      }
      /* `required` too: a render-once host (Blazor) has no other way to change it later (#114). */
      if (next.required != null) wrap.toggleAttribute('data-fdy-required', !!next.required);
      applyState();
    }

    function open() {
      if (stateDisabled || stateReadonly) return;
      if (!panel.hidden) return;
      mode = monthOnly ? 'months' : 'days';
      focusDate = selected || focusDate || new Date();
      view = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1);
      if (monthOnly) focusMonth = view.getMonth();
      var p = popCtl(); if (p) p.show(); else panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      trigger.classList.add('is-open');
      render();
      if (monthOnly) focusMonthCell(); else focusFocusDate();
      document.addEventListener('click', onDocClick, true);
    }

    function close(returnFocus) {
      if (panel.hidden) return;
      /* Every way out that is not a second pick drops half a range: the value never held it, so
         there is nothing to restore, only the start this opening was waiting on. */
      anchor = null;
      preview = null;
      var p = popCtl(); if (p) p.hide(); else panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.classList.remove('is-open');
      document.removeEventListener('click', onDocClick, true);
      if (returnFocus === true) trigger.focus();
    }

    function onDocClick(e) {
      if (!wrap.contains(e.target)) close(false);
    }

    trigger.addEventListener('click', function () { panel.hidden ? open() : close(true); });
    /* Escape from anywhere in the panel. The grids handle it first and say so with preventDefault;
       this answers for the arrows and the title, where it used to do nothing. */
    panel.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      close(true);
    });
    /* Focus leaving the field closes it, as the Vue and React pickers always have. A null target is
       a rebuilt panel taking the focused element with it, which is not focus leaving. */
    wrap.addEventListener('focusout', function (e) {
      var next = e.relatedTarget;
      if (next && !wrap.contains(next)) close(false);
    });

    updateDisplay();

    applyState();
    applyInvalid();

    var api = {
      wrap: wrap,
      setState: setState,
      getValue: function () {
        if (rangeMode) return rangeValue();
        return selected ? (monthOnly ? toISOMonth(selected) : toISO(selected)) : '';
      },
      clear: function () { selected = null; selectedEnd = null; updateDisplay(); if (!panel.hidden) render(); },
      /* The host's own value, pushed in silently: no change event, so a binding that set it does
         not hear it back. A render-once host (Blazor) has no other way to change the shown date.
         The single-field range takes "start/end", the form its data-value already has. */
      setValue: function (next) {
        if (rangeMode) {
          var iv = parseInterval(next);
          selected = iv.start;
          selectedEnd = iv.end;
        } else {
          selected = parseVal(next);
        }
        anchor = null;
        preview = null;
        updateDisplay();
        if (!panel.hidden) render();
      },
      setMin: function (iso) { minDate = parseVal(iso); if (!panel.hidden) render(); },
      setMax: function (iso) { maxDate = parseVal(iso); if (!panel.hidden) render(); },
      setRange: function (fromIso, toIso) {
        rangeStart = parseISO(fromIso);
        rangeEnd = parseISO(toIso);
        if (!panel.hidden) render();
      }
    };
    wrap._fdyDp = api;
    relang.set(wrap, function () {
      updateDisplay();
      if (panel.hidden) return;
      /* The panel is rebuilt, so focus inside it goes back to the same cell. */
      var focused = panel.contains(document.activeElement);
      render();
      if (!focused) return;
      if (mode === 'years') focusYearCell();
      else if (mode === 'months') focusMonthCell();
      else focusFocusDate();
    });
    return api;
  }

  function initRange(root) {
    if (root.dataset.fdyDrReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    root.dataset.fdyDrReady = '1';
    /* One field: the root IS the picker, and the range logic lives in initPicker beside the
       calendar it draws on. The split layout below is unchanged. */
    if (root.getAttribute('data-layout') === 'single') { initPicker(root); return; }
    var fromEl = root.querySelector('[data-fdy-datepicker][data-role="from"]');
    var toEl = root.querySelector('[data-fdy-datepicker][data-role="to"]');
    if (!fromEl || !toEl) return;
    var fromApi = initPicker(fromEl);
    var toApi = initPicker(toEl);
    if (!fromApi || !toApi) return;

    function sync() {
      var f = fromApi.getValue();
      var t = toApi.getValue();
      toApi.setMin(f || null);   // end can't precede start (one-directional, per Foundation)
      fromApi.setRange(f, t);     // start stays free, picking a later start clears the end below
      toApi.setRange(f, t);
    }
    /* An end the new start overtook is cleared, and the clear is ANNOUNCED like a pick: a binding
     * that only hears picks (Blazor's To) otherwise keeps the end the range no longer has. */
    function clearEnd(el, api) {
      api.clear();
      el.dispatchEvent(new CustomEvent('fdy-datepicker-change', { bubbles: true, detail: { value: '' } }));
    }
    /* "Settled" = both ends chosen, or both empty: the only states worth a reload (#063). A pick of
     * the first end, or a start that overtook the end, is half a range. */
    function settle() {
      var f = fromApi.getValue(), t = toApi.getValue();
      if ((f === '') !== (t === '')) return;
      root.dispatchEvent(new CustomEvent('fdy-daterange-settled', { bubbles: true, detail: { from: f, to: t } }));
    }
    /* Both ends from the host at once, then the same linking a pick gets: the end's minimum and the
       band shading. Silent, like each picker's own setValue. */
    root._fdyDr = {
      setRange: function (f, t) {
        fromApi.setValue(f || '');
        toApi.setValue(t || '');
        sync();
      }
    };
    fromEl.addEventListener('fdy-datepicker-change', function () {
      var f = fromApi.getValue(), t = toApi.getValue();
      if (f && t && t < f) clearEnd(toEl, toApi);
      sync();
      settle();
    });
    toEl.addEventListener('fdy-datepicker-change', function () {
      var f = fromApi.getValue(), t = toApi.getValue();
      if (f && t && t < f) clearEnd(fromEl, fromApi);
      sync();
      settle();
    });
    sync();
  }

  function initAll(context) {
    var root = context || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches('[data-fdy-daterange]')) initRange(root);
    if (root.matches && root.matches('[data-fdy-datepicker]')) initPicker(root);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fdy-daterange]'), initRange);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fdy-datepicker]'), initPicker);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  new MutationObserver(function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-fdy-datepicker]'), function (wrap) {
      var redraw = relang.get(wrap);
      if (redraw) redraw();
    });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'], subtree: true });

  window.FreedayDatepicker = {
    init: initPicker,
    initAll: initAll,
    /* A host that rendered its seed once and cannot re-render it (Blazor) still has to be able to
       disable, lock or invalidate the field later. */
    setState: function (root, state) {
      var api = root && root._fdyDp ? root._fdyDp : null;
      if (api && api.setState) api.setState(state);
    },
    /* A picker's value from the host, silently: `YYYY-MM-DD`, `YYYY-MM` in month mode, or
       "start/end" on a single-field range. */
    setValue: function (root, value) {
      var api = root && root._fdyDp ? root._fdyDp : null;
      if (api) api.setValue(value);
    },
    /* Both ends of a two-picker range (the `data-fdy-daterange` root), relinked as after a pick. */
    setRange: function (root, from, to) {
      var dr = root && root._fdyDr ? root._fdyDr : null;
      if (dr) dr.setRange(from, to);
    }
  };
})();
