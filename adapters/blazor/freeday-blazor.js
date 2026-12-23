/* Freeday. Blazor JS interop (classic IIFE; registers window.FreedayBlazor).
 * Consistent with the other Freeday enhancers (plain <script>, no ES module),
 * so it serves from any static host without module-MIME strictness.
 *
 * Load it after dist/freeday.js in wwwroot, then call from a component:
 *   await JS.InvokeVoidAsync("FreedayBlazor.initAll", elementRef);        // after render
 *   var token = await JS.InvokeAsync<int>("FreedayBlazor.on",
 *                 elementRef, "fdy-cascade-change", dotNetRef, "OnCascade"); // [JSInvokable]
 *   await JS.InvokeVoidAsync("FreedayBlazor.off", token);                  // on dispose
 *   var t = await JS.InvokeAsync<int>("FreedayBlazor.sortOn", listRef, dotNetRef, "OnSortChange");
 *   var b = await JS.InvokeAsync<int>("FreedayBlazor.boardOn", boardRef, dotNetRef,
 *                 new { move = "OnMove", open = "OnOpen", add = "OnAdd", collapse = "OnCollapse" });
 *                 // collapse is optional: named, it is cancelled and forwarded; off(b) on dispose
 *
 * Requires dist/freeday.js loaded first (registers window.Freeday*). The
 * enhancers stay the source of truth; this only bridges hydrate + events to .NET.
 */
(function () {
  'use strict';

  // Re-run every registered Freeday enhancer over an element (or the whole document).
  function initAll(element) {
    var names = Object.getOwnPropertyNames(window);
    for (var i = 0; i < names.length; i++) {
      var key = names[i];
      if (key.slice(0, 7) === 'Freeday' && key !== 'FreedayBlazor') {
        var api = window[key];
        if (api && typeof api.initAll === 'function') api.initAll(element || undefined);
      }
    }
  }

  // JSON-safe copy of an event detail so it can cross to .NET (drop DOM nodes /
  // functions; a Date serialises to an ISO string, which .NET parses fine).
  function safeDetail(detail) {
    if (detail == null) return null;
    try {
      return JSON.parse(JSON.stringify(detail, function (k, v) {
        if (v instanceof Node) return undefined;
        if (typeof v === 'function') return undefined;
        return v;
      }));
    } catch (e) {
      return null;
    }
  }

  var subs = {};
  var seq = 0;

  // Subscribe to a bubbling fdy-* event on `element` (or document), forwarding the
  // event detail to a .NET [JSInvokable] method. Returns a token for off().
  function on(element, eventName, dotNetRef, methodName) {
    var el = element || document;
    var handler = function (e) { dotNetRef.invokeMethodAsync(methodName, safeDetail(e.detail)); };
    el.addEventListener(eventName, handler);
    var token = ++seq;
    subs[token] = { el: el, type: eventName, fn: handler };
    return token;
  }

  // Subscribe to a daterange's child datepicker changes, forwarding {value, role} so a Blazor
  // wrapper can bind From/To separately, both children emit the same fdy-datepicker-change, so
  // the originating child's data-role is what tells them apart.
  function dateRangeOn(element, dotNetRef, methodName) {
    var handler = function (e) {
      var origin = e.target && e.target.closest ? e.target.closest('[data-role]') : null;
      dotNetRef.invokeMethodAsync(methodName, {
        value: (e.detail && e.detail.value) || '',
        role: origin ? origin.getAttribute('data-role') : null
      });
    };
    element.addEventListener('fdy-datepicker-change', handler);
    var token = ++seq;
    subs[token] = { el: element, type: 'fdy-datepicker-change', fn: handler };
    return token;
  }

  // Subscribe to fdy-sort-change and CANCEL it in the same turn, then forward the detail. on() cannot
  // do this: .NET answers asynchronously, after the kit has already moved DOM that Blazor owns. The
  // [JSInvokable] method moves the item in the app's collection, Blazor renders it, and the kit puts
  // focus back on the moved handle by data-key. Returns a token for off().
  function sortOn(element, dotNetRef, methodName) {
    var handler = function (e) {
      e.preventDefault();
      dotNetRef.invokeMethodAsync(methodName, safeDetail(e.detail));
    };
    element.addEventListener('fdy-sort-change', handler);
    var token = ++seq;
    subs[token] = { el: element, type: 'fdy-sort-change', fn: handler };
    return token;
  }

  // A board's events to .NET. fdy-board-move is CANCELLED in the same turn (Blazor answers too
  // late to cancel it, and the DOM is Blazor's); open and add are forwarded as they are. `methods`
  // names the [JSInvokable] method for each: { move, open, add, collapse? }. When `collapse` is named,
  // fdy-board-collapse is cancelled too and { column, collapsed } forwarded: .NET then sets data-collapsed
  // through its own render. Without it the kit toggles the column itself. Returns one token for off().
  function boardOn(board, dotNetRef, methods) {
    ['move', 'open', 'add'].forEach(function (k) {
      if (!methods || typeof methods[k] !== 'string' || methods[k] === '') {
        throw new TypeError('FreedayBlazor.boardOn: methods.' + k + ' must name a [JSInvokable] method');
      }
    });
    if (methods.collapse != null && (typeof methods.collapse !== 'string' || methods.collapse === '')) {
      throw new TypeError('FreedayBlazor.boardOn: methods.collapse must name a [JSInvokable] method');
    }
    var forward = function (method) {
      return function (e) { dotNetRef.invokeMethodAsync(method, safeDetail(e.detail)); };
    };
    var onMove = function (e) {
      e.preventDefault();
      dotNetRef.invokeMethodAsync(methods.move, safeDetail(e.detail));
    };
    var onOpen = forward(methods.open);
    var onAdd = forward(methods.add);
    board.addEventListener('fdy-board-move', onMove);
    board.addEventListener('fdy-board-open', onOpen);
    board.addEventListener('fdy-board-add', onAdd);
    var extra = [['fdy-board-open', onOpen], ['fdy-board-add', onAdd]];
    if (methods.collapse != null) {
      var onCollapse = function (e) {
        e.preventDefault();
        dotNetRef.invokeMethodAsync(methods.collapse, safeDetail(e.detail));
      };
      board.addEventListener('fdy-board-collapse', onCollapse);
      extra.push(['fdy-board-collapse', onCollapse]);
    }
    var token = ++seq;
    subs[token] = { el: board, type: 'fdy-board-move', fn: onMove, extra: extra };
    return token;
  }

  // A calendar's events to .NET. fdy-calendar-navigate is CANCELLED in the same turn: the markup is Blazor's, and
  // .NET answers by rendering the month and view it accepts. open is forwarded as it is. When `day` is named,
  // fdy-calendar-day is cancelled too and { date } forwarded, and .NET opens the panel with FreedayCalendar.openDay;
  // without it the kit opens the panel itself. For a movable calendar (3.39.0): .NET cannot answer a drag in the same
  // turn, so `lift` names the method that answers fdy-calendar-lift once per gesture and month, and the promise of its
  // answer (refused date -> reason) goes to the kit's wait(); `move` forwards fdy-calendar-move, never cancelled (the
  // kit changes no data, .NET applies the move and renders it). methods: { navigate, open, day?, lift?, move? }.
  // Returns one token for off().
  function calendarOn(root, dotNetRef, methods) {
    ['navigate', 'open'].forEach(function (k) {
      if (!methods || typeof methods[k] !== 'string' || methods[k] === '') {
        throw new TypeError('FreedayBlazor.calendarOn: methods.' + k + ' must name a [JSInvokable] method');
      }
    });
    ['day', 'lift', 'move'].forEach(function (k) {
      if (methods[k] != null && (typeof methods[k] !== 'string' || methods[k] === '')) {
        throw new TypeError('FreedayBlazor.calendarOn: methods.' + k + ' must name a [JSInvokable] method');
      }
    });
    var onNavigate = function (e) {
      e.preventDefault();
      dotNetRef.invokeMethodAsync(methods.navigate, safeDetail(e.detail));
    };
    var onOpen = function (e) { dotNetRef.invokeMethodAsync(methods.open, safeDetail(e.detail)); };
    root.addEventListener('fdy-calendar-navigate', onNavigate);
    root.addEventListener('fdy-calendar-open', onOpen);
    var extra = [['fdy-calendar-open', onOpen]];
    if (methods.day != null) {
      var onDay = function (e) {
        e.preventDefault();
        dotNetRef.invokeMethodAsync(methods.day, safeDetail(e.detail));
      };
      root.addEventListener('fdy-calendar-day', onDay);
      extra.push(['fdy-calendar-day', onDay]);
    }
    if (methods.lift != null) {
      /* wait() must be called while the event is dispatched: invokeMethodAsync returns its promise at once. safeDetail
         drops wait itself from what crosses to .NET. */
      var onLift = function (e) { e.detail.wait(dotNetRef.invokeMethodAsync(methods.lift, safeDetail(e.detail))); };
      root.addEventListener('fdy-calendar-lift', onLift);
      extra.push(['fdy-calendar-lift', onLift]);
    }
    if (methods.move != null) {
      var onMove = function (e) { dotNetRef.invokeMethodAsync(methods.move, safeDetail(e.detail)); };
      root.addEventListener('fdy-calendar-move', onMove);
      extra.push(['fdy-calendar-move', onMove]);
    }
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-calendar-navigate', fn: onNavigate, extra: extra };
    return token;
  }

  // The activity timeline's callbacks into .NET (FdyTimeline). loadMore calls HandleLoadMore; onFilter gives each call
  // an id, calls HandleFilter(id, types), and HandleCancelFilter(id) when the kit aborts it. .NET answers after the
  // app's EventCallback has re-rendered, so the kit counts what the reader sees. .NET answers a cancellation of the
  // call's own token, so a rejection is always the app's error and goes to the kit as it is. fdy-timeline-filter is
  // forwarded to HandleApplied. A second call on the same root
  // (a callback came or went, or the chip row was redrawn) inits the feed again and returns the same token for off().
  var timelines = new WeakMap();
  var filterSeq = 0;
  function timelineOn(root, dotNetRef, hasLoadMore, hasFilter) {
    if (typeof hasLoadMore !== 'boolean' || typeof hasFilter !== 'boolean') {
      throw new TypeError('FreedayBlazor.timelineOn: hasLoadMore and hasFilter must be booleans');
    }
    var known = timelines.get(root);
    var entry = known === undefined ? null : subs[known];
    /* Off once off() runs: a cancel must not reach a .NET object that is being disposed. */
    var live = entry === null ? { on: true } : entry.live;
    var loadMore = hasLoadMore ? function () { return dotNetRef.invokeMethodAsync('HandleLoadMore'); } : null;
    var onFilter = hasFilter ? function (types, signal) {
      var id = ++filterSeq;
      var cancel = function () { if (live.on) dotNetRef.invokeMethodAsync('HandleCancelFilter', id); };
      signal.addEventListener('abort', cancel);
      var done = function () { signal.removeEventListener('abort', cancel); };
      return dotNetRef.invokeMethodAsync('HandleFilter', id, types).then(done, function (err) { done(); throw err; });
    } : null;
    var handle = window.FreedayTimeline.init(root, { loadMore: loadMore, onFilter: onFilter });
    if (entry !== null) {
      entry.timeline = handle;
      return known;
    }
    var onApplied = function (e) { dotNetRef.invokeMethodAsync('HandleApplied', safeDetail(e.detail)); };
    root.addEventListener('fdy-timeline-filter', onApplied);
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-timeline-filter', fn: onApplied, timeline: handle, live: live };
    timelines.set(root, token);
    return token;
  }

  // The browser's own local date as YYYY-MM-DD. The calendar's "today" comes from here: on Blazor Server,
  // DateTime.Today is the server's date, which is a different day for a user far enough away.
  function today() {
    var d = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // A popover's open/close requests to .NET. Both are CANCELLED in the same turn (.NET answers too
  // late to cancel), and .NET applies its answer through FreedayPopover.open/close. methodName is a
  // [JSInvokable] method taking the requested bool. Returns one token for off().
  function popoverOn(root, dotNetRef, methodName) {
    if (typeof methodName !== 'string' || methodName === '') {
      throw new TypeError('FreedayBlazor.popoverOn: methodName must name a [JSInvokable] method');
    }
    var onOpen = function (e) { e.preventDefault(); dotNetRef.invokeMethodAsync(methodName, true); };
    var onClose = function (e) { e.preventDefault(); dotNetRef.invokeMethodAsync(methodName, false); };
    root.addEventListener('fdy-popover-open', onOpen);
    root.addEventListener('fdy-popover-close', onClose);
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-popover-open', fn: onOpen, extra: [['fdy-popover-close', onClose]] };
    return token;
  }

  // The menu twin of popoverOn (#148). Cancels fdy-menu-open/close and fdy-menu-select, forwards the
  // requested bool to requestMethod and the chosen item's data-key to selectMethod. The key is read
  // here because safeDetail drops DOM nodes. A checkbox keeps the menu open, so its item gets focus
  // back here, before .NET answers. Returns one token for menuOff().
  function menuOn(root, dotNetRef, requestMethod, selectMethod) {
    if (typeof requestMethod !== 'string' || requestMethod === '' || typeof selectMethod !== 'string' || selectMethod === '') {
      throw new TypeError('FreedayBlazor.menuOn: requestMethod and selectMethod must name [JSInvokable] methods');
    }
    // The requests bubble: a raw menu nested in an item template reaches this root too, so only
    // events dispatched on the root itself are answered.
    var onOpen = function (e) { if (e.target !== root) return; e.preventDefault(); dotNetRef.invokeMethodAsync(requestMethod, true); };
    // Tab is not cancelled: the enhancer hides the menu without moving focus, so the browser's Tab
    // leaves from the item. .NET's false then finds the menu closed and moves nothing.
    var onClose = function (e) {
      if (e.target !== root) return;
      if (e.detail.reason !== 'tab') e.preventDefault();
      dotNetRef.invokeMethodAsync(requestMethod, false);
    };
    var onSelect = function (e) {
      if (e.target !== root) return;
      e.preventDefault();
      var key = e.detail.item.getAttribute('data-key');
      if (key === null) throw new TypeError('FreedayBlazor.menuOn: the chosen item has no data-key');
      if (e.detail.role === 'menuitemcheckbox') e.detail.item.focus();
      dotNetRef.invokeMethodAsync(selectMethod, key);
    };
    root.addEventListener('fdy-menu-open', onOpen);
    root.addEventListener('fdy-menu-close', onClose);
    root.addEventListener('fdy-menu-select', onSelect);
    var token = ++seq;
    subs[token] = { el: root, type: 'fdy-menu-open', fn: onOpen, extra: [['fdy-menu-close', onClose], ['fdy-menu-select', onSelect]] };
    return token;
  }

  // Close a menu by its subscription token, then unsubscribe; the menu twin of popoverOff.
  function menuOff(token) {
    var s = subs[token];
    if (s) window.FreedayMenu.close(s.el);
    off(token);
  }

  // Fire a .NET callback when a pointerdown lands outside `element`, or Escape is pressed,
  // the light-dismiss primitive for Blazor-owned popovers (e.g. FdyTable's column filter, which
  // is position:fixed in the top layer and so escapes the table's overflow). Returns an off() token.
  function onOutside(element, dotNetRef, methodName) {
    if (!element) return 0;
    var onPointer = function (e) { if (!element.contains(e.target)) dotNetRef.invokeMethodAsync(methodName); };
    var onKey = function (e) { if (e.key === 'Escape') dotNetRef.invokeMethodAsync(methodName); };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    var token = ++seq;
    subs[token] = { el: document, type: 'pointerdown', fn: onPointer, key: onKey, capture: true };
    return token;
  }

  // Measure a typed table's frozen header cells (thead th.fdy-table__freeze, in order) now and whenever
  // one of them resizes, and hand their widths to a .NET [JSInvokable] method taking double[]. FdyTable
  // turns them into each frozen column's --fdy-freeze-left. Returns a token for off(), which disconnects.
  function freezeOn(table, dotNetRef, methodName) {
    if (!table) throw new TypeError('FreedayBlazor.freezeOn: no table element');
    if (typeof methodName !== 'string' || methodName === '') {
      throw new TypeError('FreedayBlazor.freezeOn: methodName must name a [JSInvokable] method');
    }
    var heads = Array.prototype.slice.call(table.querySelectorAll('thead th.fdy-table__freeze'));
    var observer = new ResizeObserver(function () {
      dotNetRef.invokeMethodAsync(methodName, heads.map(function (th) { return th.getBoundingClientRect().width; }));
    });
    heads.forEach(function (th) { observer.observe(th); });
    var token = ++seq;
    subs[token] = { observer: observer };
    return token;
  }

  // Remove a subscription created by on() / onOutside() / freezeOn(); removes with the same capture flag
  // it was added with (a bubble-phase listener can't be removed with capture:true and vice versa).
  function off(token) {
    var s = subs[token];
    if (s && s.observer) {
      s.observer.disconnect();
      delete subs[token];
      return;
    }
    if (s) {
      s.el.removeEventListener(s.type, s.fn, s.capture === true);
      if (s.key) s.el.removeEventListener('keydown', s.key, true);
      if (s.extra) s.extra.forEach(function (pair) { s.el.removeEventListener(pair[0], pair[1]); });
      if (s.live) s.live.on = false;
      if (s.timeline !== undefined) {
        if (s.timeline !== null) s.timeline.destroy();
        timelines.delete(s.el);
      }
      delete subs[token];
    }
  }

  // Close a popover by its subscription token, then unsubscribe. The close uses the element the
  // subscription holds: by dispose time Blazor can no longer resolve the ElementReference (the node
  // is already removed), so a Root-based close would reach JS as null.
  function popoverOff(token) {
    var s = subs[token];
    if (s) window.FreedayPopover.close(s.el);
    off(token);
  }

  // Passthrough to the Freeday toast API.
  function toast(options) {
    /* The enhancer's own default is Indonesian, deliberate for the raw path, wrong for a Blazor
     * app, which COMPONENTS.md promises is English throughout. Defaulted here so the promise is
     * kept without changing what a hand-written page gets. */
    options = options || {};
    if (options.closeLabel == null || options.closeLabel === '') options.closeLabel = 'Close';
    if (window.Freeday && typeof window.Freeday.toast === 'function') window.Freeday.toast(options);
  }

  // Passthrough to a combo's programmatic setter (window.FreedayCombo.setValue) so a
  // Blazor @bind-Value can push an external value change onto the enhancer-owned DOM
  // without the enhancer echoing an fdy-change back.
  function comboSetValue(element, value) {
    if (window.FreedayCombo && typeof window.FreedayCombo.setValue === 'function') {
      window.FreedayCombo.setValue(element, value);
    }
  }

  // Repaint a chart from its current data-* attributes. FdyChart keeps the outer <div> +
  // attributes under Blazor's control and calls this after each render, so the SVG re-renders
  // when the bound data changes (window.FreedayChart.update === renderChart).
  function chartUpdate(element) {
    if (element && window.FreedayChart && typeof window.FreedayChart.update === 'function') {
      window.FreedayChart.update(element);
    }
  }

  // --- Native <dialog> control for FdyModal ---------------------------------
  // The kit styles `.fdy-modal` as a <dialog> but nothing drives it; Blazor can't call
  // showModal()/close() from C#, and Esc/backdrop dismissal must route through .NET state
  // (not close the DOM behind its back). dialogInit wires cancel + backdrop → a [JSInvokable]
  // dismiss callback; showModal()/close() are guarded (showModal on an open dialog throws).
  var dialogSubs = {};
  var dialogSeq = 0;

  function dialogInit(dialog, dotNetRef, dismissMethod, dismissible) {
    if (!dialog) return 0;
    var onCancel = function (e) {
      e.preventDefault(); // stop the native close; app state is the single source of truth
      if (dismissible) dotNetRef.invokeMethodAsync(dismissMethod);
    };
    /* Escape on keydown, not only through `cancel`: Chrome honours a prevented `cancel` once per user
       activation, so an app that keeps Open true lost the dialog on the second Escape. A cancelled
       keydown never starts the close request. cancel and close below stay as the backstop for close
       requests that are not a keydown.
       An inner widget keeps an Escape it uses (WAI-ARIA APG). The listener sits on window, in the
       bubble phase, so the popover enhancer's document handler has decided first; a key it or any
       other widget consumed is left alone. And the key must come from inside this dialog and not from
       a nested one, which has its own listener here. */
    var onKeydown = function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented || !dialog.open) return;
      if (!(e.target instanceof Element) || e.target.closest('dialog') !== dialog) return;
      e.preventDefault();
      if (dismissible) dotNetRef.invokeMethodAsync(dismissMethod);
    };
    var onClick = function (e) {
      // The ::backdrop is not a separate element, a click whose target is the dialog box
      // itself (not its content) is a backdrop click.
      if (dismissible && e.target === dialog) dotNetRef.invokeMethodAsync(dismissMethod);
    };
    /* A close nobody here asked for: Chrome honours a prevented `cancel` once per user activation,
       so a second Escape closes the dialog regardless, while .NET still holds Open=true and cannot
       reopen it. dialogClose marks its own closes; any other one is reported when dismissible, and
       undone when not, because that is what Dismissible=false promises. */
    var onClose = function () {
      if (dialog._fdyClosing) { dialog._fdyClosing = false; return; }
      if (dismissible) dotNetRef.invokeMethodAsync(dismissMethod);
      else if (typeof dialog.showModal === 'function') dialog.showModal();
    };
    window.addEventListener('keydown', onKeydown);
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('close', onClose);
    var token = ++dialogSeq;
    dialogSubs[token] = { el: dialog, keydown: onKeydown, cancel: onCancel, click: onClick, close: onClose };
    return token;
  }

  function dialogShow(dialog) {
    if (dialog && typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
  }

  function dialogClose(dialog) {
    if (dialog && dialog.open) {
      dialog._fdyClosing = true;
      dialog.close();
    }
  }

  function dialogDispose(token) {
    var s = dialogSubs[token];
    if (s) {
      window.removeEventListener('keydown', s.keydown);
      s.el.removeEventListener('cancel', s.cancel);
      s.el.removeEventListener('click', s.click);
      s.el.removeEventListener('close', s.close);
      delete dialogSubs[token];
    }
  }

  // `indeterminate` is a DOM PROPERTY with no matching HTML attribute, so Blazor's renderer cannot
  // express it and a tri-state select-all box would silently render as a plain unchecked one. Vue
  // and React set the property directly; this is Blazor's way to the same place.
  function setIndeterminate(element, value) {
    if (element) element.indeterminate = !!value;
  }

  // The device's theme preference, through the same core Vue and React use (freeday-theme.js, in
  // freeday.js): stored per device, 'system' follows the OS, and every toggle on the page agrees.
  function themeCore() {
    if (!window.FreedayTheme) {
      throw new Error('FreedayBlazor: window.FreedayTheme is missing. Load freeday.js (which includes '
        + 'freeday-theme.js) before freeday-blazor.js.');
    }
    return window.FreedayTheme;
  }
  function toggleTheme() { themeCore().toggle(); }
  function setTheme(theme) { themeCore().set(theme); }
  function getTheme() { return themeCore().get(); }
  function getResolvedTheme() { return themeCore().resolved(); }

  window.FreedayBlazor = {
    initAll: initAll, on: on, off: off, onOutside: onOutside, toast: toast, toggleTheme: toggleTheme,
    setTheme: setTheme, getTheme: getTheme, getResolvedTheme: getResolvedTheme,
    comboSetValue: comboSetValue, dateRangeOn: dateRangeOn, sortOn: sortOn, boardOn: boardOn, calendarOn: calendarOn, timelineOn: timelineOn, today: today, popoverOn: popoverOn, popoverOff: popoverOff, menuOn: menuOn, menuOff: menuOff, chartUpdate: chartUpdate,
    setIndeterminate: setIndeterminate, freezeOn: freezeOn,
    dialogInit: dialogInit, dialogShow: dialogShow, dialogClose: dialogClose, dialogDispose: dialogDispose,
  };
})();
