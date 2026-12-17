/* Freeday, activity timeline (optional, zero-dependency; spec docs/superpowers/specs/2026-12-15-activity-timeline-design.md).
 *
 * FreedayTimeline.render(el, events, opts) draws a feed, one .fdy-timeline per day, from the layout core
 * (window.FreedayTimelineLayout, generated from adapters/core/timeline-layout.js). init(el, { loadMore, onFilter })
 * adds the behaviour to markup any stack drew: it writes every kit string (day labels, times, summaries, the empty
 * text, the error and the load button), filters by event type, and owns the busy state while a promise the app
 * returned from loadMore() or onFilter(types, signal) is pending. Chips are aria-disabled while a load is pending, and
 * a remote change aborts the signal of the call it overtakes. A day is a plain section, not a landmark. On markup
 * another stack drew the kit keeps no events of its own: that stack draws the answer, and the kit finishes
 * (announcement, focus) once it has. The typed wrappers (FdyTimeline) resolve their promise only after their
 * framework has drawn.
 *
 * Times are wall-clock strings, formatted from dates built in UTC with timeZone 'utc', so the browser's zone never
 * moves anything. The one exception is the default "today", which is the viewer's own date on purpose.
 *
 * Needs freeday-chip.js for a filter row and, for render, freeday-timeline-layout.js; all three are in freeday.js.
 * Exposes window.FreedayTimeline { render, init, initAll }.
 */
(function () {
  'use strict';

  /* User-facing strings. English by default; every one overridable on the feed with data-fdy-text-<key>
   * (kebab-case), so an app in another language never forks this file. */
  var TEXT = {
    timelineToday: 'Today',
    timelineYesterday: 'Yesterday',
    timelineFilter: 'Event types',
    timelineDetails: 'Details',
    timelineMore: 'Load more',
    timelineLoading: 'Loading…',
    timelineRetry: 'Try again',
    timelineMoreFailed: 'Could not load more activity.',
    timelineFilterFailed: 'Could not apply the filter.',
    timelineLoadedOne: '1 more event loaded.',
    timelineLoaded: '{n} more events loaded.',
    timelineAllLoaded: 'All activity loaded.',
    timelineShownOne: '1 event shown.',
    timelineShown: '{n} events shown.',
    timelineEmpty: 'No activity yet.',
    timelineNoMatch: 'Nothing matches the filter.'
  };
  function kebab(key) { return key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }); }
  /* Kebab-cased for the lookup, see the note in freeday-upload.js. */
  function textAttr(root, key) {
    var dashed = root.getAttribute('data-fdy-text-' + kebab(key));
    return dashed != null && dashed !== '' ? dashed : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key, vars) {
    var custom = textAttr(root, key);
    var s = custom != null && custom !== '' ? custom : TEXT[key];
    for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  var ROOT = '[data-fdy-timeline]';
  var DAY_MS = 86400000;
  var DATE_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
  var AT_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::[0-9]{2}(?:\.[0-9]{1,9})?)?$/;
  /* Dates are written in the nearest `lang`, read at every paint; a page or region that switches `lang` has every feed
     painted again (the observer at the end), so an app that changes language without reloading does nothing else. */
  var FORMATS = {
    day: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'utc' },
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
  /* What the observer repaints on: the markup the kit reads, and every text override in both spellings. */
  var WATCHED = ['data-filter', 'data-today', 'data-has-more', 'data-auto-load', 'data-date', 'data-type', 'datetime',
    'aria-pressed', 'data-label'].concat(Object.keys(TEXT).reduce(function (all, key) {
    return all.concat(['data-fdy-text-' + kebab(key), 'data-fdy-text-' + key.toLowerCase()]);
  }, []));

  var state = new WeakMap();
  var store = new WeakMap();

  function need(name) {
    var api = window[name];
    if (!api) throw new TypeError('FreedayTimeline needs ' + name + ': load freeday.js, or freeday-timeline-layout.js and freeday-chip.js.');
    return api;
  }
  function q(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }
  /* The viewer's own date: the only place the browser's zone is read, deliberately. */
  function localToday() { var d = new Date(); return pad(d.getFullYear(), 4) + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
  function isDate(iso) {
    var m = typeof iso === 'string' ? DATE_RE.exec(iso) : null;
    if (m === null) return false;
    var c = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return c.getUTCFullYear() === +m[1] && c.getUTCMonth() === +m[2] - 1 && c.getUTCDate() === +m[3];
  }
  function dayNum(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS; }
  function setText(node, s) { if (node.textContent !== s) node.textContent = s; }
  function setAttr(node, name, value) { if (node.getAttribute(name) !== value) node.setAttribute(name, value); }
  function dropAttr(node, name) { if (node.hasAttribute(name)) node.removeAttribute(name); }
  function setHidden(node, value) { if (node.hidden !== value) node.hidden = value; }
  /* A boolean attribute: present and not "false". */
  function flag(root, name) { var v = root.getAttribute(name); return v !== null && v !== 'false'; }
  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }

  /* ---------- reading markup ---------- */

  function modeOf(root) {
    var v = root.getAttribute('data-filter');
    if (v === null || v === 'local') return 'local';
    if (v === 'remote') return 'remote';
    throw new RangeError('FreedayTimeline: data-filter ' + JSON.stringify(v) + ' is not local or remote.');
  }
  function todayOf(root) {
    var v = root.getAttribute('data-today');
    if (v === null) return dayNum(localToday());
    if (!isDate(v)) throw new TypeError('FreedayTimeline: data-today ' + JSON.stringify(v) + ' is not a valid YYYY-MM-DD date.');
    return dayNum(v);
  }
  /* An item's datetime as a UTC date for the formatter. */
  function wallOf(item, value) {
    var m = typeof value === 'string' ? AT_RE.exec(value) : null;
    if (m === null || !isDate(value.slice(0, 10)) || +m[4] > 23 || +m[5] > 59) {
      throw new TypeError('FreedayTimeline: item "' + item.getAttribute('data-key') + '" has datetime ' + JSON.stringify(value) + '; use YYYY-MM-DDTHH:mm without a zone.');
    }
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  }
  function chipsOf(root) {
    var group = root.querySelector('.fdy-timeline-feed__filters');
    return group === null ? [] : q(group, '.fdy-chip--filter');
  }
  function valueOf(chip) { return chip.getAttribute('data-value'); }
  function pressedOf(root) {
    return chipsOf(root).filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; }).map(valueOf);
  }
  function keysOf(root) { return q(root, '.fdy-timeline__item').map(function (i) { return i.getAttribute('data-key'); }); }
  function labelOf(root, iso, today) {
    var n = dayNum(iso);
    if (n === today) return textOf(root, 'timelineToday', {});
    if (n === today - 1) return textOf(root, 'timelineYesterday', {});
    return fmt(root, 'day').format(new Date(n * DAY_MS));
  }

  /* Everything markup or callbacks can get wrong, checked before anything is written, so paint never stops halfway. */
  function check(root, calls) {
    var mode = modeOf(root);
    if (mode === 'remote' && calls.onFilter === null) throw new TypeError('FreedayTimeline: data-filter="remote" needs onFilter; pass it to init or render.');
    if (flag(root, 'data-has-more') && calls.loadMore === null) throw new TypeError('FreedayTimeline: data-has-more needs loadMore; pass it to init or render.');
    todayOf(root);
    var chips = chipsOf(root);
    if (chips.length > 0) need('FreedayChip');
    var values = chips.map(function (c) {
      if (!c.getAttribute('data-value')) throw new TypeError('FreedayTimeline: every filter chip needs a data-value, the event type it shows.');
      return valueOf(c);
    });
    q(root, '.fdy-timeline-feed__day').forEach(function (day) {
      var d = day.getAttribute('data-date');
      if (!isDate(d)) throw new TypeError('FreedayTimeline: a day has data-date ' + JSON.stringify(d) + '; use YYYY-MM-DD.');
    });
    q(root, '.fdy-timeline__item').forEach(function (item) {
      var type = item.getAttribute('data-type');
      if (values.length > 0 && values.indexOf(type) === -1) {
        throw new TypeError('FreedayTimeline: item "' + item.getAttribute('data-key') + '" has type ' + JSON.stringify(type) + ', which no filter chip shows.');
      }
      var time = item.querySelector('.fdy-timeline__time');
      if (time !== null) wallOf(item, time.getAttribute('datetime'));
    });
  }

  /* ---------- paint: every kit string and state, from the markup and the feed's state ---------- */

  /* Changes nothing when nothing changed, so the observer that calls it settles. Returns how many items show. */
  function paint(root) {
    var s = state.get(root);
    check(root, s);
    var remote = modeOf(root) === 'remote';
    var today = todayOf(root);
    var chips = chipsOf(root);
    var on = pressedOf(root);
    var group = root.querySelector('.fdy-timeline-feed__filters');
    if (group !== null && !group.hasAttribute('data-label')) setAttr(group, 'aria-label', textOf(root, 'timelineFilter', {}));
    var shown = 0;
    q(root, '.fdy-timeline-feed__day').forEach(function (day) {
      var date = day.getAttribute('data-date');
      var heading = day.querySelector('.fdy-timeline-feed__date');
      /* A plain section: a named one is a region landmark, and sixty days would flood the landmark list (spec
         2026-12-15-timeline-wrappers-design.md §2.1). Heading navigation still reaches every day. */
      if (heading !== null) setText(heading, labelOf(root, date, today));
      var visible = 0;
      q(day, '.fdy-timeline__item').forEach(function (item) {
        var time = item.querySelector('.fdy-timeline__time');
        if (time !== null) setText(time, fmt(root, 'time').format(wallOf(item, time.getAttribute('datetime'))));
        var summary = item.querySelector('.fdy-timeline__summary');
        if (summary !== null) setText(summary, textOf(root, 'timelineDetails', {}));
        var show = remote || chips.length === 0 || on.indexOf(item.getAttribute('data-type')) !== -1;
        setHidden(item, !show);
        if (show) visible += 1;
      });
      setHidden(day, visible === 0);
      shown += visible;
    });
    var empty = root.querySelector('.fdy-timeline-feed__empty');
    if (empty !== null) {
      var noEvents = q(root, '.fdy-timeline__item').length === 0 && !(remote && on.length < chips.length);
      setText(empty, textOf(root, on.length < chips.length && !noEvents ? 'timelineNoMatch' : 'timelineEmpty', {}));
      setHidden(empty, shown > 0);
    }
    var busy = s.loading || s.filtering;
    /* Off while a load is pending, so nothing can overtake it (spec 2026-12-15-timeline-wrappers-design.md §2.2). The
       kit owns each chip's aria-disabled in a feed. */
    chips.forEach(function (c) { if (s.loading) setAttr(c, 'aria-disabled', 'true'); else dropAttr(c, 'aria-disabled'); });
    var button = root.querySelector('.fdy-timeline-feed__load');
    if (button !== null) {
      setText(button, textOf(root, s.loading ? 'timelineLoading' : s.error === 'more' ? 'timelineRetry' : 'timelineMore', {}));
      setHidden(button, !flag(root, 'data-has-more'));
      if (busy) setAttr(button, 'aria-disabled', 'true'); else dropAttr(button, 'aria-disabled');
    }
    var error = root.querySelector('.fdy-timeline-feed__error');
    if (error !== null) {
      setText(error, s.error === null ? '' : textOf(root, s.error === 'more' ? 'timelineMoreFailed' : 'timelineFilterFailed', {}));
      setHidden(error, s.error === null);
    }
    var more = root.querySelector('.fdy-timeline-feed__more');
    if (more !== null) setHidden(more, (button === null || button.hidden) && (error === null || error.hidden));
    if (busy) setAttr(root, 'aria-busy', 'true'); else dropAttr(root, 'aria-busy');
    return shown;
  }

  /* The feed's polite live region: in the open modal <dialog> that holds the feed (everything outside it is inert),
     else in <body>; created on first use, shared per page, like the calendar's. */
  function announce(root, message) {
    var host = root.closest('dialog[open]') || document.body;
    var live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="timeline"]');
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('data-fdy-live', 'timeline');
      host.appendChild(live);
    }
    /* The same text twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + '\u00a0' : message;
  }

  /* ---------- the app's promises ---------- */

  /* The app's callback as a promise: a synchronous throw, or a value that is no promise, rejects like a failure. */
  function call(fn, args, name) {
    return new Promise(function (resolve) {
      var result = fn.apply(null, args);
      if (result === null || typeof result !== 'object' || typeof result.then !== 'function') {
        throw new TypeError('FreedayTimeline: ' + name + ' must return a Promise, got ' + typeof result + '.');
      }
      resolve(result);
    });
  }
  function readPage(page, name) {
    if (page === null || typeof page !== 'object' || !Array.isArray(page.events) || typeof page.hasMore !== 'boolean') {
      throw new TypeError('FreedayTimeline: on a feed render drew, ' + name + ' must resolve to { events, hasMore }, got ' + JSON.stringify(page) + '.');
    }
    return page;
  }
  /* render's options for this feed with patch on top, for its next render. */
  function optsWith(drawn, patch) {
    var next = {};
    var k;
    for (k in drawn.opts) if (Object.prototype.hasOwnProperty.call(drawn.opts, k)) next[k] = drawn.opts[k];
    for (k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) next[k] = patch[k];
    return next;
  }
  /* Runs then() once the feed shows the answer: at once on a feed render drew (render just drew it), two frames later
     on markup another stack draws, which updates its DOM after the promise settles. */
  function settle(root, s, drawnNow, then) {
    if (drawnNow) { then(); return; }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { if (state.get(root) === s) then(); });
    });
  }

  /* paint after the app's failure: a markup error goes to the console, so the error thrown again stays the app's. */
  function paintAfterFailure(root) {
    try {
      paint(root);
    } catch (markup) {
      console.error(markup);
    }
  }

  /* Load more (spec §3.1). Returns the promise, which rejects with the app's error; null when the press is ignored. */
  function loadMore(root, byButton) {
    var s = state.get(root);
    if (s.loading || s.filtering || s.loadMore === null) return null;
    /* Before any flag: broken markup throws here without leaving the feed busy. */
    check(root, s);
    var gen = s.gen;
    var current = function () { return state.get(root) === s && s.gen === gen; };
    var before = keysOf(root);
    var hadFocus = root.contains(document.activeElement);
    s.loading = true;
    s.error = null;
    paint(root);
    return call(s.loadMore, [], 'loadMore').then(function (page) {
      if (!current()) return;
      var drawn = store.get(root);
      if (drawn !== undefined) {
        var next = readPage(page, 'loadMore');
        s.loading = false;
        render(root, drawn.events.concat(next.events), optsWith(drawn, { hasMore: next.hasMore }));
      } else {
        s.loading = false;
        paint(root);
      }
      settle(root, s, drawn !== undefined, function () { afterMore(root, s, before, byButton, hadFocus); });
    }).then(null, function (err) {
      if (current()) {
        s.loading = false;
        s.error = 'more';
        if (!byButton) s.autoFailed = true;
        announce(root, textOf(root, 'timelineMoreFailed', {}));
        paintAfterFailure(root);
        watch(root);
      }
      throw err;
    });
  }

  /* Says what came, and after a press moves focus to the first new event the filter shows, else the button, else the
     last event, so focus never drops to the page when the button leaves. An automatic load moves focus only to rescue it:
     when it sat in the feed and the load left it on the page. */
  function afterMore(root, s, before, byButton, hadFocus) {
    var items = q(root, '.fdy-timeline__item').filter(function (i) { return !i.hidden; });
    var fresh = items.filter(function (i) { return before.indexOf(i.getAttribute('data-key')) === -1; });
    var hasMore = flag(root, 'data-has-more');
    var sentences = [];
    if (fresh.length > 0 || hasMore) sentences.push(textOf(root, fresh.length === 1 ? 'timelineLoadedOne' : 'timelineLoaded', { n: String(fresh.length) }));
    if (!hasMore) sentences.push(textOf(root, 'timelineAllLoaded', {}));
    announce(root, sentences.join(' '));
    if (!byButton) {
      s.watched = null;
      watch(root);
    }
    var active = document.activeElement;
    var lost = active === null || active === document.body;
    if (byButton ? !lost && !root.contains(active) : !(hadFocus && lost)) return; // the reader moved on, or never was here
    var button = root.querySelector('.fdy-timeline-feed__load');
    var target = fresh.length > 0 ? fresh[0]
      : button !== null && !button.hidden ? button
        : items.length > 0 ? items[items.length - 1] : null;
    if (target === null) return;
    if (target !== button) target.setAttribute('tabindex', '-1');
    target.focus();
  }

  /* A chip changed (spec §3.2). Local: hide and say. Remote: ask the app, latest change wins. */
  function changeFilter(root, types) {
    var s = state.get(root);
    if (modeOf(root) === 'local') {
      s.applied = types.slice();
      var kept = store.get(root);
      if (kept !== undefined) store.set(root, { events: kept.events, opts: optsWith(kept, { selected: types.slice() }) });
      afterFilter(root, types);
      return null;
    }
    check(root, s);
    s.gen += 1;
    var gen = s.gen;
    var current = function () { return state.get(root) === s && s.gen === gen; };
    /* The change overtakes any pending call: abort it, the latest change still wins (spec §2.3). */
    if (s.abort !== null) s.abort.abort();
    var ctrl = new AbortController();
    s.abort = ctrl;
    s.filtering = true;
    s.loading = false;
    s.error = null;
    paint(root);
    return call(s.onFilter, [types.slice(), ctrl.signal], 'onFilter').then(function (page) {
      if (s.abort === ctrl) s.abort = null;
      if (!current()) return;
      var drawn = store.get(root);
      if (drawn !== undefined) {
        var next = readPage(page, 'onFilter');
        s.filtering = false;
        s.applied = types.slice();
        render(root, next.events, optsWith(drawn, { selected: types.slice(), hasMore: next.hasMore }));
      } else {
        s.filtering = false;
        s.applied = types.slice();
        paint(root);
      }
      settle(root, s, drawn !== undefined, function () { afterFilter(root, types); });
    }).then(null, function (err) {
      if (s.abort === ctrl) s.abort = null;
      /* The kit asked for this abort, so an AbortError is its own answer: dropped. Anything else goes on. */
      if (ctrl.signal.aborted && err !== null && typeof err === 'object' && err.name === 'AbortError') return;
      if (current()) {
        s.filtering = false;
        s.error = 'filter';
        chipsOf(root).forEach(function (c) { setAttr(c, 'aria-pressed', s.applied.indexOf(valueOf(c)) === -1 ? 'false' : 'true'); });
        announce(root, textOf(root, 'timelineFilterFailed', {}));
        paintAfterFailure(root);
      }
      throw err;
    });
  }
  function afterFilter(root, types) {
    var n = paint(root);
    announce(root, textOf(root, n === 1 ? 'timelineShownOne' : 'timelineShown', { n: String(n) }));
    root.dispatchEvent(new CustomEvent('fdy-timeline-filter', { bubbles: true, detail: { types: types.slice() } }));
  }

  /* autoLoad: loads when the "Load more" area comes into view. Re-armed after an automatic load, so a page that leaves
     the area in view goes on; dropped after one failed automatic load, so a failing server is not hammered. */
  function watch(root) {
    var s = state.get(root);
    var more = root.querySelector('.fdy-timeline-feed__more');
    var want = flag(root, 'data-auto-load') && !s.autoFailed && more !== null && typeof IntersectionObserver === 'function';
    if (want && s.watched === more) return;
    if (s.io !== null) s.io.disconnect();
    s.io = null;
    s.watched = null;
    if (!want) return;
    s.watched = more;
    s.io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; }) && flag(root, 'data-has-more')) loadMore(root, false);
    });
    s.io.observe(more);
  }

  /* ---------- render: markup from the layout core ---------- */

  function fnOrNull(value, name) {
    if (value == null) return null;
    if (typeof value !== 'function') throw new TypeError('FreedayTimeline: ' + name + ' must be a function or null, got ' + typeof value + '.');
    return value;
  }
  function boolOf(value, name) {
    if (value == null) return false;
    if (typeof value !== 'boolean') throw new TypeError('FreedayTimeline.render: ' + name + ' must be a boolean, got ' + typeof value + '.');
    return value;
  }
  function readOptions(opts) {
    if (opts === null || typeof opts !== 'object') throw new TypeError('FreedayTimeline.render: opts must be an object.');
    var types = opts.types == null ? null : opts.types;
    if (types !== null && !Array.isArray(types)) throw new TypeError('FreedayTimeline.render: types must be an array of { value, label }.');
    var values = types === null ? [] : types.map(function (t, i) {
      if (t === null || typeof t !== 'object' || typeof t.value !== 'string' || t.value === '' || typeof t.label !== 'string') {
        throw new TypeError('FreedayTimeline.render: types[' + i + '] must be { value, label } with a non-empty value.');
      }
      return t.value;
    });
    values.forEach(function (v, i) {
      if (values.indexOf(v) !== i) throw new TypeError('FreedayTimeline.render: type ' + JSON.stringify(v) + ' appears twice in types.');
    });
    var filter = opts.filter == null ? 'local' : opts.filter;
    if (filter !== 'local' && filter !== 'remote') throw new RangeError('FreedayTimeline.render: filter ' + JSON.stringify(filter) + ' is not local or remote.');
    var selected = opts.selected == null ? values.slice() : opts.selected;
    if (!Array.isArray(selected) || selected.some(function (v) { return values.indexOf(v) === -1; })) {
      throw new TypeError('FreedayTimeline.render: selected must list values from types, got ' + JSON.stringify(selected) + '.');
    }
    var level = opts.headingLevel == null ? 3 : opts.headingLevel;
    if (level !== 2 && level !== 3 && level !== 4 && level !== 5 && level !== 6) {
      throw new RangeError('FreedayTimeline.render: headingLevel ' + JSON.stringify(level) + ' is not 2 to 6.');
    }
    var today = opts.today == null ? null : opts.today;
    if (today !== null && !isDate(today)) throw new TypeError('FreedayTimeline.render: today ' + JSON.stringify(today) + ' is not a valid YYYY-MM-DD date.');
    var o = {
      types: types, values: values, filter: filter, selected: selected, headingLevel: level, today: today,
      hasMore: boolOf(opts.hasMore, 'hasMore'), autoLoad: boolOf(opts.autoLoad, 'autoLoad'),
      loadMore: fnOrNull(opts.loadMore, 'loadMore'), onFilter: fnOrNull(opts.onFilter, 'onFilter'),
      renderItem: fnOrNull(opts.renderItem, 'renderItem'), renderDetails: fnOrNull(opts.renderDetails, 'renderDetails'),
      hasDetails: fnOrNull(opts.hasDetails, 'hasDetails')
    };
    if (o.filter === 'remote' && o.onFilter === null) throw new TypeError('FreedayTimeline.render: filter remote needs onFilter.');
    if (o.hasMore && o.loadMore === null) throw new TypeError('FreedayTimeline.render: hasMore needs loadMore.');
    if (o.hasDetails !== null && o.renderDetails === null) throw new TypeError('FreedayTimeline.render: hasDetails needs renderDetails.');
    return o;
  }

  function chipRow(o) {
    var row = el('div', 'fdy-chips fdy-timeline-feed__filters', { 'data-fdy-chips': '' });
    o.types.forEach(function (t) {
      var chip = el('button', 'fdy-chip fdy-chip--filter', {
        type: 'button', 'data-value': t.value, 'aria-pressed': o.selected.indexOf(t.value) === -1 ? 'false' : 'true'
      });
      chip.textContent = t.label;
      row.appendChild(chip);
    });
    return row;
  }
  function detailsFor(ev, o) {
    if (o.hasDetails === null) return true;
    var want = o.hasDetails(ev);
    if (typeof want !== 'boolean') throw new TypeError('FreedayTimeline.render: hasDetails must return a boolean, got ' + typeof want + ' for event "' + ev.key + '".');
    return want;
  }
  function itemNode(ev, o, open) {
    var level = ev.level == null ? null : ev.level;
    var li = el('li', 'fdy-timeline__item' + (level === null ? '' : ' fdy-timeline__item--' + level), { 'data-key': ev.key, 'data-type': ev.type });
    li.appendChild(el('span', 'fdy-timeline__marker', {}));
    li.appendChild(el('time', 'fdy-timeline__time', { datetime: ev.at }));
    if (o.renderItem !== null) {
      o.renderItem(ev, li);
    } else {
      var title = el('p', 'fdy-timeline__title', {});
      title.textContent = ev.title;
      li.appendChild(title);
      if (ev.text != null && ev.text !== '') {
        var body = el('p', 'fdy-timeline__text', {});
        body.textContent = ev.text;
        li.appendChild(body);
      }
    }
    if (o.renderDetails !== null && detailsFor(ev, o)) {
      var details = el('details', 'fdy-timeline__details', {});
      if (open.indexOf(ev.key) !== -1) details.open = true;
      details.appendChild(el('summary', 'fdy-timeline__summary', {}));
      o.renderDetails(ev, details);
      li.appendChild(details);
    }
    return li;
  }
  function dayNode(day, o, open) {
    var section = el('section', 'fdy-timeline-feed__day', { 'data-date': day.date });
    section.appendChild(el('h' + o.headingLevel, 'fdy-timeline-feed__date', {}));
    var list = el('ol', 'fdy-timeline', {});
    day.events.forEach(function (ev) { list.appendChild(itemNode(ev, o, open)); });
    section.appendChild(list);
    return section;
  }
  function moreNode() {
    var more = el('div', 'fdy-timeline-feed__more', {});
    more.appendChild(el('p', 'fdy-timeline-feed__error', { hidden: '' }));
    more.appendChild(el('button', 'fdy-btn fdy-btn--ghost fdy-timeline-feed__load', { type: 'button', hidden: '' }));
    return more;
  }

  /* Where focus sits in the feed, as a selector render can find again in what it draws. */
  function focusMark(root) {
    var active = document.activeElement;
    if (active === null || !root.contains(active)) return null;
    var chip = active.closest('.fdy-chip--filter');
    if (chip !== null) return '.fdy-chip--filter[data-value="' + CSS.escape(valueOf(chip)) + '"]';
    if (active.closest('.fdy-timeline-feed__load') !== null) return '.fdy-timeline-feed__load';
    var item = active.closest('.fdy-timeline__item');
    if (item === null) return null;
    var at = '.fdy-timeline__item[data-key="' + CSS.escape(item.getAttribute('data-key')) + '"]';
    return active.matches('.fdy-timeline__summary') ? at + ' .fdy-timeline__summary' : at;
  }
  function restoreFocus(root, mark) {
    if (mark === null || root.contains(document.activeElement)) return;
    var target = root.querySelector(mark);
    if (target === null || target.closest('[hidden]') !== null) return;
    if (target.matches('.fdy-timeline__item')) target.setAttribute('tabindex', '-1');
    target.focus();
  }

  /* Draws the whole feed, after checking everything: a broken contract throws before the page changes. */
  function render(root, events, opts) {
    var layout = need('FreedayTimelineLayout');
    var o = readOptions(opts);
    var days = layout.groupByDay(events);
    if (o.types !== null) {
      need('FreedayChip');
      events.forEach(function (ev) {
        if (o.values.indexOf(ev.type) === -1) throw new TypeError('FreedayTimeline.render: event "' + ev.key + '" has type ' + JSON.stringify(ev.type) + ', which no filter chip shows; add it to types.');
      });
    }
    var mark = focusMark(root);
    var open = q(root, '.fdy-timeline__details[open]').map(function (d) { return d.closest('.fdy-timeline__item').getAttribute('data-key'); });
    var nodes = [];
    if (o.types !== null) nodes.push(chipRow(o));
    days.forEach(function (day) { nodes.push(dayNode(day, o, open)); });
    nodes.push(el('p', 'fdy-timeline-feed__empty', { hidden: '' }));
    nodes.push(moreNode());
    root.classList.add('fdy-timeline-feed');
    root.setAttribute('data-fdy-timeline', '');
    root.setAttribute('data-filter', o.filter);
    root.setAttribute('data-heading-level', String(o.headingLevel));
    if (o.today === null) dropAttr(root, 'data-today'); else root.setAttribute('data-today', o.today);
    if (o.hasMore) root.setAttribute('data-has-more', 'true'); else dropAttr(root, 'data-has-more');
    if (o.autoLoad) root.setAttribute('data-auto-load', 'true'); else dropAttr(root, 'data-auto-load');
    root.textContent = '';
    nodes.forEach(function (n) { root.appendChild(n); });
    store.set(root, { events: events.slice(), opts: opts });
    if (o.types !== null) window.FreedayChip.initAll(root);
    var handle = init(root, { loadMore: o.loadMore, onFilter: o.onFilter });
    restoreFocus(root, mark);
    return handle;
  }

  /* ---------- init ---------- */

  function readCallbacks(cb) {
    if (cb === null || typeof cb !== 'object') throw new TypeError('FreedayTimeline.init: pass { loadMore, onFilter }, each a function or null.');
    return { loadMore: fnOrNull(cb.loadMore, 'loadMore'), onFilter: fnOrNull(cb.onFilter, 'onFilter') };
  }
  /* init on a feed that already has it: new callbacks, the same handle. */
  function update(root, calls) {
    var s = state.get(root);
    check(root, calls);
    s.loadMore = calls.loadMore;
    s.onFilter = calls.onFilter;
    s.applied = pressedOf(root);
    /* A chip row the app redrew (a wrapper keyed it on new labels) has no listeners yet. */
    if (window.FreedayChip) window.FreedayChip.initAll(root);
    paint(root);
    watch(root);
    return s.handle;
  }

  function init(root, cb) {
    var calls = readCallbacks(cb);
    if (state.has(root)) return update(root, calls);
    if (root.closest('[data-fdy-ignore]')) return null;
    check(root, calls);
    root.dataset.fdyTimelineReady = '1';
    var s = {
      loadMore: calls.loadMore, onFilter: calls.onFilter,
      /* gen: bumped by a remote filter, so an answer to anything older is dropped. */
      gen: 0, loading: false, filtering: false, error: null, applied: pressedOf(root), abort: null,
      autoFailed: false, io: null, watched: null, mo: null, onChip: null, onClick: null, handle: null
    };
    s.onChip = function (e) {
      if (!e.target.matches('.fdy-timeline-feed__filters') || e.target.closest(ROOT) !== root) return;
      changeFilter(root, e.detail.selected);
    };
    s.onClick = function (e) {
      var button = e.target.closest('.fdy-timeline-feed__load');
      if (button === null || button.closest(ROOT) !== root) return;
      loadMore(root, true);
    };
    s.mo = new MutationObserver(function () { paint(root); watch(root); });
    s.handle = { destroy: function () { destroy(root); } };
    state.set(root, s);
    root.addEventListener('fdy-chip-change', s.onChip);
    root.addEventListener('click', s.onClick);
    if (window.FreedayChip) window.FreedayChip.initAll(root);
    paint(root);
    s.mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: WATCHED });
    watch(root);
    return s.handle;
  }

  function destroy(root) {
    var s = state.get(root);
    if (s === undefined) return;
    s.mo.disconnect();
    if (s.io !== null) s.io.disconnect();
    if (s.abort !== null) s.abort.abort();
    root.removeEventListener('fdy-chip-change', s.onChip);
    root.removeEventListener('click', s.onClick);
    state.delete(root);
    store.delete(root);
    delete root.dataset.fdyTimelineReady;
  }

  function initAll(ctx) {
    var scope = ctx && ctx.querySelectorAll ? ctx : document;
    var roots = q(scope, ROOT);
    if (scope.matches && scope.matches(ROOT)) roots.unshift(scope);
    roots.forEach(function (root) {
      /* A feed that pages or filters on the server waits for its callbacks: the app calls init or render itself. */
      if (state.has(root) || flag(root, 'data-has-more') || root.getAttribute('data-filter') === 'remote') return;
      init(root, { loadMore: null, onFilter: null });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  new MutationObserver(function () {
    q(document, ROOT).forEach(function (root) { if (state.has(root)) paint(root); });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'], subtree: true });

  window.FreedayTimeline = {
    render: render,
    init: init,
    initAll: initAll
  };
})();
