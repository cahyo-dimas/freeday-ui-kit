/* Freeday, sortable list enhancer (optional, zero-dependency).
 * Reorder the children of a list by dragging a handle, or from the keyboard; and, for lists that
 * share a group, move items between them. The keyboard path is not an extra: drag-only reordering
 * locks out every keyboard and screen-reader user (CATATAN-FREEDAY §15).
 *
 * Markup contract:
 *  <ul class="fdy-sortable" data-fdy-sortable>            (or a <tbody>, or a <div>)
 *    <li data-key="ketua" data-label="Ketua">
 *      <button class="fdy-sortable__handle" type="button">…icon…</button> Ketua
 *    </li>
 *    <li data-key="sistem" data-fdy-sort-fixed>…</li>     (never moves, and nothing passes it)
 *  </ul>
 * The items are the container's element children. `data-key` names each in the event; `data-label`
 * is what the handle's default aria-label and the announcements call it (the item text otherwise);
 * that default follows a rename, and an aria-label the app wrote is never touched.
 * `data-disabled` on the container switches it off, and the handles follow through aria-disabled.
 *
 * GROUPS. A value, `data-fdy-sortable="board"`, joins every list on the page with the same value:
 * items move between them. A list with no value (`data-fdy-sortable` alone) is a list on its own,
 * as before. Each grouped list needs a `data-key` (its name in events) and is called by
 * `data-label` or `aria-label`. Across lists a fixed item keeps its END: it never leaves, and
 * nothing lands above the fixed run at a list's start or below the one at its end.
 * `data-fdy-sort-refuse="reason"` on a grouped list refuses every arriving item; a bubbling
 * `fdy-sort-check` {key, fromList, toList, refuse(reason)} asks the app per item, once per list per
 * gesture, before the drop.
 *
 * Emits a bubbling, CANCELABLE "fdy-sort-change" on the DESTINATION list, detail {key, from, to,
 * order, fromList, toList, fromOrder}: `order` is the destination's keys after the move, `fromOrder`
 * the source's (the same array within one list). Not cancelled, the kit moves the element. A
 * framework that renders the list from state cancels it and moves its state instead. Either way the
 * kit announces the move and, after a keyboard step or move(), puts focus on the moved item's
 * handle, found by data-key in the destination once the app has rendered it.
 *
 * The drag shows where the item will land (is-drop-before / is-drop-after on an item, is-drop-into
 * on an empty list) and moves nothing until the pointer is released; Escape cancels it.
 * On a board grid (lists with data-column and, per lane row, data-lane) ←/→ stay in the lift's lane
 * and ↑/↓ past a list's edge cross to the same column in the next rendered lane; a list with
 * data-collapsed takes arrivals at its end and shows the mark on the list itself.
 * Exposes window.FreedaySortable { init, initAll, move(item, toList, index), refusal(item, toList) }.
 */
(function () {
  'use strict';

  var TEXT = {
    handle: 'Move {label}. Drag, or press the up and down arrow keys.',
    handleGroup: 'Move {label}. Drag, or press Space to lift it.',
    lifted: '{label} lifted. {list}, position {position} of {total}. Arrow keys move it, Space drops it, Escape cancels.',
    over: '{list}, position {position} of {total}.',
    moved: '{label} moved to position {position} of {total}.',
    movedTo: '{label} moved to {list}, position {position} of {total}.',
    cancelled: 'Move cancelled. {label} is back in {list}, position {position}.',
    refused: '{list} does not take {label}.'
  };
  /* Kebab-cased for the lookup, see the note in freeday-upload.js. */
  function ownTextAttr(root, key) {
    var kebab = root.getAttribute('data-fdy-text-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    if (kebab != null && kebab !== '') return kebab;
    return root.getAttribute('data-fdy-text-' + key);
  }
  /* A list inside a board reads its strings from the board root too: a framework wrapper renders the
     lists itself, so the board root is the only element the app can put the attribute on. */
  function textAttr(root, key) {
    if (!root || !root.getAttribute) return null;
    var own = ownTextAttr(root, key);
    if (own != null && own !== '') return own;
    var board = root.closest ? root.closest('[data-fdy-board]') : null;
    return board && board !== root ? ownTextAttr(board, key) : own;
  }
  function textOf(root, key, vars) {
    var custom = textAttr(root, key);
    var s = custom != null && custom !== '' ? custom : TEXT[key];
    for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  var HANDLE = '.fdy-sortable__handle';
  var LIST = '[data-fdy-sortable]';
  var MARKS = ['is-drop-before', 'is-drop-after', 'is-drop-into', 'is-drop-refused'];
  var FOCUS_WAIT_MS = 2000;
  var WHOLE = 'data-fdy-sort-whole';
  var GRAB = 'data-fdy-sort-grab';
  var SLOP_PX = 6;
  var HOLD_MS = 250;
  /* Controls inside an item keep their own press: only these, or a button marked data-fdy-sort-grab,
     can begin a whole-item drag when they are the thing pressed. */
  var OWN_PRESS = 'a[href],input,select,textarea,[contenteditable]:not([contenteditable="false"]),button,[role="button"],'
    + '[role="checkbox"],[role="switch"],[role="link"],[role="tab"],summary,label';

  /* Where a region or pill goes: inside the open modal <dialog> that holds `near`, since a modal makes
     everything outside it inert; <body> otherwise. One of each per host. */
  function hostOf(near) {
    return near.closest('dialog[open]') || document.body;
  }
  function announce(message, near) {
    var host = hostOf(near);
    var live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="sortable"]');
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('data-fdy-live', 'sortable');
      host.appendChild(live);
    }
    /* The same sentence twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + '\u00a0' : message;
  }

  function items(root) {
    return Array.prototype.slice.call(root.children);
  }
  function keyOf(item, index) {
    var key = item.getAttribute('data-key');
    return key !== null ? key : String(index);
  }
  function labelOf(item) {
    var label = item.getAttribute('data-label');
    return label !== null ? label : (item.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function disabled(root) {
    return root.hasAttribute('data-disabled');
  }
  function itemOf(root, node) {
    for (var n = node; n && n !== root; n = n.parentElement) {
      if (n.parentElement === root) return n;
    }
    return null;
  }

  /* ---- Lists and groups ---- */

  function groupOf(list) {
    return list.getAttribute('data-fdy-sortable') || '';
  }
  function listKey(list) {
    return list.getAttribute('data-key');
  }
  function listLabel(list) {
    return list.getAttribute('data-label') || list.getAttribute('aria-label') || listKey(list) || '';
  }
  /* Page-wide, in document order: the order ←/→ walk. */
  function groupLists(group) {
    return Array.prototype.slice.call(document.querySelectorAll('[data-fdy-sortable="' + CSS.escape(group) + '"]'));
  }
  /* The list of `group` that `node` is in, or null. */
  function listAt(group, node) {
    var list = node && node.closest ? node.closest(LIST) : null;
    return list !== null && groupOf(list) === group ? list : null;
  }

  /* ---- Where an item may land ---- */

  /* Within one list: a move is allowed only if it shifts no fixed item, which is the same as saying
     the item does not start fixed and does not cross one on its way. */
  function allowed(list, from, to) {
    if (from === to || to < 0 || to >= list.length) return false;
    var lo = Math.min(from, to), hi = Math.max(from, to);
    for (var i = lo; i <= hi; i++) if (list[i].hasAttribute('data-fdy-sort-fixed')) return false;
    return true;
  }
  function leadingFixed(list) {
    var n = 0;
    while (n < list.length && list[n].hasAttribute('data-fdy-sort-fixed')) n++;
    return n;
  }
  function trailingFixed(list) {
    var n = 0;
    while (n < list.length && list[list.length - 1 - n].hasAttribute('data-fdy-sort-fixed')) n++;
    return n;
  }
  /* The slots an item arriving from another list may take: after the fixed run at the start of the
     destination, before the one at its end. A fixed item in the middle blocks nothing. */
  function arrivalRange(dest) {
    var list = items(dest);
    return { lo: leadingFixed(list), hi: list.length - trailingFixed(list) };
  }

  /* One drag, lift or move() call: the item, where it came from, and the refusals heard so far. */
  function gestureFor(item) {
    var source = item.parentElement;
    return { item: item, source: source, group: groupOf(source), verdicts: [] };
  }
  function fromOf(g) {
    return items(g.source).indexOf(g.item);
  }

  /* Whether `dest` could take the item at all, before anyone is asked: an initialised, connected,
     enabled list that is the item's own, or one of its group when the item is not fixed. */
  function reachable(g, dest) {
    if (!dest.isConnected || dest.dataset.fdySortableReady !== '1' || disabled(dest) || disabled(g.source)) return false;
    if (dest === g.source) return true;
    return g.group !== '' && groupOf(dest) === g.group && !g.item.hasAttribute('data-fdy-sort-fixed');
  }

  /* Whether the item may land at insertion index `slot` of `dest`, against the DOM as it is NOW, so
     a list disabled or removed mid-gesture is not dropped into. Refusals are verdict()'s. */
  function legal(g, dest, slot) {
    if (!g.item.isConnected || g.item.parentElement !== g.source || !reachable(g, dest)) return false;
    if (dest === g.source) {
      var from = fromOf(g);
      return allowed(items(dest), from, slot > from ? slot - 1 : slot);
    }
    var range = arrivalRange(dest);
    return slot >= range.lo && slot <= range.hi;
  }

  /* A list on a board grid: it has a column and (or no) lane, and the lift walks it as a grid. */
  function gridded(list) { return list.hasAttribute('data-column'); }
  /* A collapsed board column: its items are hidden, so an arrival lands at its end and is shown on the list. */
  function closed(list) { return list.hasAttribute('data-collapsed'); }
  /* Rendered at all (a lane the phone picker hides is not). */
  function shown(list) { return list.getClientRects().length > 0; }

  /* The element and class that show a landing at `slot`. */
  function landing(dest, slot) {
    var list = items(dest);
    if (list.length === 0 || closed(dest)) return { el: dest, cls: 'is-drop-into' };
    return slot < list.length ? { el: list[slot], cls: 'is-drop-before' } : { el: list[list.length - 1], cls: 'is-drop-after' };
  }

  function clearMarks(g) {
    var lists = g.group === '' ? [g.source] : groupLists(g.group);
    lists.forEach(function (list) {
      list.classList.remove.apply(list.classList, MARKS);
      items(list).forEach(function (el) { el.classList.remove.apply(el.classList, MARKS); });
    });
    hidePill();
  }

  /* ---- Refusal, before the drop ---- */

  function refusedText(g, dest) {
    return textOf(g.source, 'refused', { label: labelOf(g.item), list: listLabel(dest) });
  }
  /* The reason `dest` refuses the item, or null when it takes it. The attribute is read live every
     time, so a binding that changes mid-gesture is honoured; the app's fdy-sort-check is asked once
     per list per gesture. refuse() takes effect when called: an exception thrown inside a listener
     is swallowed by dispatchEvent, so a refuse() that threw on a bad reason would be a refusal the
     kit never saw. */
  function verdict(g, dest) {
    if (dest === g.source) return null;
    var attr = dest.getAttribute('data-fdy-sort-refuse');
    if (attr !== null) return attr !== '' ? attr : refusedText(g, dest);
    for (var i = 0; i < g.verdicts.length; i++) if (g.verdicts[i].list === dest) return g.verdicts[i].reason;
    var reason = null;
    var detail = {
      key: keyOf(g.item, fromOf(g)),
      fromList: listKey(g.source),
      toList: listKey(dest),
      /* The first refusal stands: rules run in a fixed order (the board's in the capture phase), and
         the reason shown is the first rule's. */
      refuse: function (why) {
        if (reason !== null) return;
        reason = typeof why === 'string' && why !== '' ? why : refusedText(g, dest);
      }
    };
    Object.defineProperty(detail, 'refused', { enumerable: true, get: function () { return reason !== null; } });
    dest.dispatchEvent(new CustomEvent('fdy-sort-check', { bubbles: true, cancelable: false, detail: detail }));
    g.verdicts.push({ list: dest, reason: reason });
    return reason;
  }

  /* The reason, where a pointer user is looking. Spoken through the live region, so hidden from the
     accessibility tree here; and pointer-events:none in CSS, or elementFromPoint would find it. */
  function pillOf(host) {
    return host.querySelector(':scope > .fdy-sortable__refusal');
  }
  function showPill(list, reason) {
    var host = hostOf(list);
    var pill = pillOf(host);
    if (pill === null) {
      pill = document.createElement('div');
      pill.className = 'fdy-sortable__refusal';
      pill.setAttribute('aria-hidden', 'true');
      host.appendChild(pill);
    }
    pill.textContent = reason;
    pill.hidden = false;
    var rect = list.getBoundingClientRect();
    var left = Math.min(Math.max(rect.left, 0), Math.max(0, window.innerWidth - pill.offsetWidth));
    var top = Math.min(Math.max(rect.top, 0), Math.max(0, window.innerHeight - pill.offsetHeight));
    pill.style.left = left + 'px';
    pill.style.top = top + 'px';
    /* An ancestor with a transform or a backdrop-filter (a glass dialog) is the containing block of a
       fixed box, so those offsets land relative to it: shift the pill by however far it missed. */
    var placed = pill.getBoundingClientRect();
    if (Math.abs(placed.left - left) > 0.5 || Math.abs(placed.top - top) > 0.5) {
      pill.style.left = (left + left - placed.left) + 'px';
      pill.style.top = (top + top - placed.top) + 'px';
    }
  }
  function hidePill() {
    Array.prototype.forEach.call(document.querySelectorAll('.fdy-sortable__refusal'), function (pill) { pill.hidden = true; });
  }

  /* Where a pointer at (x, y) would land the item: over an item, before or after it by its midpoint;
     over a grouped list but no item, its end. An ungrouped list keeps 3.27.0's rule, items only. */
  function pointAt(g, x, y) {
    var hit = document.elementFromPoint(x, y);
    var dest = g.group === '' ? (hit && g.source.contains(hit) ? g.source : null) : listAt(g.group, hit);
    if (dest === null) return null;
    var list = items(dest);
    var over = itemOf(dest, hit);
    if (over !== null) {
      var rect = over.getBoundingClientRect();
      var after = y > rect.top + rect.height / 2;
      return { list: dest, slot: list.indexOf(over) + (after ? 1 : 0), el: over, cls: after ? 'is-drop-after' : 'is-drop-before' };
    }
    if (g.group === '') return null;
    var mark = landing(dest, list.length);
    return { list: dest, slot: list.length, el: mark.el, cls: mark.cls };
  }

  /* ---- The move ---- */

  function commit(g, dest, slot, refocus) {
    var source = g.source, item = g.item;
    var sourceItems = items(source);
    var from = sourceItems.indexOf(item);
    var key = keyOf(item, from);
    var same = dest === source;
    var to = same && slot > from ? slot - 1 : slot;
    var fromOrder = sourceItems.map(keyOf);
    fromOrder.splice(from, 1);
    var order = same ? fromOrder.slice() : items(dest).map(keyOf);
    order.splice(to, 0, key);
    if (same) fromOrder = order;
    var total = same ? sourceItems.length : items(dest).length + 1;
    var ev = new CustomEvent('fdy-sort-change', {
      bubbles: true,
      cancelable: true,
      detail: { key: key, from: from, to: to, order: order, fromList: listKey(source), toList: listKey(dest), fromOrder: fromOrder }
    });
    dest.dispatchEvent(ev);
    if (!ev.defaultPrevented) {
      if (same) source.insertBefore(item, to > from ? sourceItems[to].nextSibling : sourceItems[to]);
      else dest.insertBefore(item, items(dest)[to] || null);
    }
    announce(same
      ? textOf(source, 'moved', { label: labelOf(item), position: String(to + 1), total: String(total) })
      : textOf(source, 'movedTo', { label: labelOf(item), list: listLabel(dest), position: String(to + 1), total: String(total) }), source);
    if (refocus) focusMoved(dest, item, key);
  }

  /* Focus the moved item's handle in `dest` once it is there. A framework renders when it renders:
     Vue and React before the next task, Blazor after an interop round trip. So: look now, look after
     the current task, and look on every change to `dest` for FOCUS_WAIT_MS. Only while focus is
     still where it was when the move was made, on the source handle, or lost to <body> (the focused
     element removed): a user who has moved on keeps their focus. If the item never arrives (the app
     reverted), nothing happens and focus stays on the source handle. One watch at a time: a newer
     move ends the last one, whose item would otherwise take focus back when the next re-render
     drops it to <body>. */
  var focusWatch = null;
  function focusMoved(dest, item, key) {
    if (focusWatch !== null) {
      focusWatch.observer.disconnect();
      clearTimeout(focusWatch.soon);
      clearTimeout(focusWatch.stop);
      focusWatch = null;
    }
    var before = document.activeElement;
    var sourceHandle = item.querySelector(HANDLE);
    function attempt() {
      var now = document.activeElement;
      if (now !== null && now !== document.body && now !== before && now !== sourceHandle) return;
      var moved = item.parentElement === dest ? item : items(dest).filter(function (el, i) { return keyOf(el, i) === key; })[0];
      var handle = moved ? moved.querySelector(HANDLE) : null;
      if (handle && now !== handle) handle.focus();
    }
    attempt();
    var w = { observer: new MutationObserver(attempt), soon: setTimeout(attempt, 0), stop: 0 };
    w.observer.observe(dest, { childList: true, subtree: true });
    w.stop = setTimeout(function () {
      w.observer.disconnect();
      if (focusWatch === w) focusWatch = null;
    }, FOCUS_WAIT_MS);
    focusWatch = w;
  }

  /* The aria-label the kit wrote on each handle. A renamed item (its data-label, or its text) rewrites
     only that one; a label the app wrote, or rewrote, is the app's and is never touched. */
  var kitLabels = new WeakMap();

  function syncHandles(root) {
    var off = disabled(root) ? 'true' : 'false';
    var textKey = groupOf(root) === '' ? 'handle' : 'handleGroup';
    items(root).forEach(function (item) {
      var handle = item.querySelector(HANDLE);
      if (!handle) return;
      if (handle.getAttribute('aria-disabled') !== off) handle.setAttribute('aria-disabled', off);
      var name = handle.getAttribute('aria-label');
      if (name === null || name === kitLabels.get(handle)) {
        var label = textOf(root, textKey, { label: labelOf(item) });
        if (name !== label) handle.setAttribute('aria-label', label);
        kitLabels.set(handle, label);
      }
    });
  }

  /* The guard move() and refusal() share: both take an item of a sortable list and a sortable list. */
  function sortableArgs(item, toList, who) {
    var source = item && item.parentElement;
    if (!source || !source.matches || !source.matches(LIST)) throw new TypeError('FreedaySortable.' + who + ': the item is not a child of a [data-fdy-sortable] list.');
    if (!toList || !toList.matches || !toList.matches(LIST)) throw new TypeError('FreedaySortable.' + who + ': toList is not a [data-fdy-sortable] list.');
  }

  /* Why `toList` would refuse `item`, or null when it would take it: its refuse attribute, the app's
     fdy-sort-check, or the kit's `refused` string for a list that cannot take the item at all. A
     fresh gesture each call; nothing moves. A "Move to…" menu asks this to say, before anything is
     chosen, why a column is closed. */
  function refusal(item, toList) {
    sortableArgs(item, toList, 'refusal');
    var g = gestureFor(item);
    if (toList === g.source) return null;
    if (!reachable(g, toList)) return refusedText(g, toList);
    var range = arrivalRange(toList);
    if (range.lo > range.hi) return refusedText(g, toList);
    return verdict(g, toList);
  }

  /* The drag-free path (WCAG 2.5.7): an app's "Move to…" menu or "Move up" button. Same refusal,
     legality, event, announcement and focus as a drop. `index` is the item's final position in
     `toList`. Returns true when a change was dispatched (even if the app then cancels it), false
     when the move is not allowed or is refused (a refusal's reason is announced). Throws TypeError
     for an item outside a sortable list, a `toList` that is not one, or a non-integer index. */
  function move(item, toList, index) {
    sortableArgs(item, toList, 'move');
    var source = item.parentElement;
    if (typeof index !== 'number' || Math.floor(index) !== index) throw new TypeError('FreedaySortable.move: index must be an integer, got ' + String(index) + '.');
    var g = gestureFor(item);
    var from = fromOf(g);
    var slot = toList === source && index > from ? index + 1 : index;
    if (!reachable(g, toList)) return false;
    var reason = verdict(g, toList);
    if (reason !== null) {
      announce(reason, g.source);
      return false;
    }
    if (!legal(g, toList, slot)) return false;
    commit(g, toList, slot, true);
    return true;
  }

  /* ---- Keyboard in a group: lift, carry, drop ----
     One lift per page. Nothing in the DOM moves until the drop, so the handle keeps focus throughout,
     and the keys keep arriving at the source list's listener even while the mark is in another list.
     Lift and drop hang off the button's ACTIVATION (a click with detail 0), not a keydown: a screen
     reader in browse mode activates a button with a synthesized click and never sends the key. */

  var lift = null;

  function liftSlot() {
    var from = fromOf(lift.g);
    return lift.list === lift.g.source && lift.to > from ? lift.to + 1 : lift.to;
  }
  /* The final positions the item can take in `list`. */
  function liftRange(g, list) {
    return list === g.source ? { lo: 0, hi: items(list).length - 1 } : arrivalRange(list);
  }

  function startLift(root, handle) {
    var item = itemOf(root, handle);
    if (item === null || item.hasAttribute('data-fdy-sort-fixed')) return;
    var g = gestureFor(item);
    var from = fromOf(g);
    lift = { g: g, handle: handle, list: root, to: from, from: from, watch: new MutationObserver(liftWatch) };
    lift.watch.observe(document.body, { childList: true, subtree: true });
    /* A screen reader's activation need not move focus; the keys and the blur guard need it here. */
    handle.focus();
    handle.addEventListener('blur', liftBlur);
    item.classList.add('is-lifted');
    root.classList.add('is-sorting');
    announce(textOf(root, 'lifted', { label: labelOf(item), list: listLabel(root), position: String(from + 1), total: String(items(root).length) }), root);
  }
  function endLift() {
    var l = lift;
    lift = null;
    l.watch.disconnect();
    l.handle.removeEventListener('blur', liftBlur);
    clearMarks(l.g);
    l.g.item.classList.remove('is-lifted');
    l.g.source.classList.remove('is-sorting');
    return l;
  }
  function cancelLift() {
    var l = endLift();
    announce(textOf(l.g.source, 'cancelled', { label: labelOf(l.g.item), list: listLabel(l.g.source), position: String(l.from + 1) }), l.g.source);
  }
  function liftBlur() {
    if (lift !== null) cancelLift();
  }
  /* A realtime re-render that removes the item or the marked list ends the lift: no change may fire
     for an item that no longer exists. */
  function liftWatch() {
    if (lift !== null && (!lift.g.item.isConnected || !lift.list.isConnected || !lift.handle.isConnected || lift.g.item.parentElement !== lift.g.source)) cancelLift();
  }

  /* verdict(), plus: a list with no slot an arriving item may take (only fixed rows) refuses too. */
  function liftRefusal(g, list) {
    var reason = verdict(g, list);
    if (reason !== null) return reason;
    var r = arrivalRange(list);
    return list !== g.source && r.lo > r.hi ? refusedText(g, list) : null;
  }

  function showLift() {
    var g = lift.g, list = lift.list;
    clearMarks(g);
    var total = items(list).length + (list === g.source ? 0 : 1);
    var where = textOf(g.source, 'over', { list: listLabel(list), position: String(lift.to + 1), total: String(total) });
    var reason = liftRefusal(g, list);
    if (reason !== null) {
      list.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      list.classList.add('is-drop-refused');
      showPill(list, reason);
      announce(where + ' ' + reason, g.source);
      return;
    }
    if (!(list === g.source && lift.to === fromOf(g))) {
      var mark = landing(list, liftSlot());
      mark.el.classList.add(mark.cls);
      mark.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    announce(where, g.source);
  }

  /* Lists the lift may visit: the source, and every reachable list of the group; a grid list only when rendered. */
  function liftLists(g) {
    return groupLists(g.group).filter(function (l) { return (l === g.source || reachable(g, l)) && (!gridded(l) || shown(l)); });
  }
  /* Move the lift to `next`, at slot `to` clamped into what it can take; a closed list takes its end. */
  function liftTo(next, to) {
    var g = lift.g;
    var range = liftRange(g, next);
    lift.list = next;
    lift.to = closed(next) ? range.hi : Math.max(range.lo, Math.min(range.hi, to));
    /* Back home, a position across a fixed item is not one the item can take: return it to its own. */
    if (next === g.source && lift.to !== fromOf(g) && !legal(g, next, liftSlot())) lift.to = fromOf(g);
    showLift();
  }
  /* ↑/↓ past a grid list's edge: the same column in the previous/next lane row, at its end/start. */
  function liftStepLane(dy) {
    var here = lift.list;
    if (!gridded(here)) return;
    var column = here.getAttribute('data-column');
    var lists = liftLists(lift.g).filter(function (l) { return l.getAttribute('data-column') === column; });
    var next = lists[lists.indexOf(here) + dy];
    if (!next) return;
    liftTo(next, dy > 0 ? 0 : Infinity);
  }
  function liftStepWithin(dy) {
    var g = lift.g, list = lift.list;
    var range = liftRange(g, list);
    var to = lift.to + dy;
    if (closed(list) || to < range.lo || to > range.hi) {
      liftStepLane(dy);
      return;
    }
    var home = list === g.source && to === fromOf(g);
    var slot = list === g.source && to > fromOf(g) ? to + 1 : to;
    if (!home && !legal(g, list, slot)) return;
    lift.to = to;
    showLift();
  }
  /* ←/→: document order; on a grid, only the lists of the lift's lane row (no data-lane = the unassigned row). */
  function liftStepAcross(dx) {
    var here = lift.list;
    var lists = liftLists(lift.g);
    if (gridded(here)) {
      var lane = here.getAttribute('data-lane');
      lists = lists.filter(function (l) { return !gridded(l) || l.getAttribute('data-lane') === lane; });
    }
    var next = lists[lists.indexOf(here) + dx];
    if (!next) return;
    liftTo(next, lift.to);
  }

  function liftDrop() {
    var g = lift.g, list = lift.list;
    var reason = liftRefusal(g, list);
    if (reason !== null) {
      announce(reason, g.source);
      return;
    }
    if (list === g.source && lift.to === fromOf(g)) {
      cancelLift();
      return;
    }
    var slot = liftSlot();
    if (!legal(g, list, slot)) {
      announce(refusedText(g, list), g.source);
      return;
    }
    endLift();
    commit(g, list, slot, true);
  }

  function liftKey(e, root, handle) {
    if (lift === null || lift.handle !== handle) return;
    var rtl = getComputedStyle(root).direction === 'rtl';
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelLift();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      liftStepWithin(e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      /* The arrow points where the mark goes: mirrored in a right-to-left board. */
      liftStepAcross((e.key === 'ArrowRight') !== rtl ? 1 : -1);
    }
  }

  /* ---- Auto-scroll during a pointer drag ---- */

  var EDGE_MAX_PX = 48;
  var EDGE_SHARE = 0.15;
  var SPEED_MAX_PX = 16;

  /* Pixels per frame toward the nearer edge: negative toward `start`, positive toward `end`, 0
     outside both bands. The band is the smaller of 48px and 15% of the container on that axis. */
  function edgeSpeed(pos, start, end) {
    var band = Math.min(EDGE_MAX_PX, (end - start) * EDGE_SHARE);
    if (band <= 0) return 0;
    if (pos < start + band) return -Math.ceil(SPEED_MAX_PX * Math.min(1, (start + band - pos) / band));
    if (pos > end - band) return Math.ceil(SPEED_MAX_PX * Math.min(1, (pos - (end - band)) / band));
    return 0;
  }
  /* Whether `el` can still scroll by `v` on `axis`. Right to left, scrollLeft runs from 0 down to
     minus the overflow. */
  function canScroll(el, axis, v) {
    if (axis === 'y') return v < 0 ? el.scrollTop > 0 : el.scrollTop < el.scrollHeight - el.clientHeight - 1;
    var max = el.scrollWidth - el.clientWidth;
    var rtl = getComputedStyle(el).direction === 'rtl';
    var lo = rtl ? -max : 0, hi = rtl ? 0 : max;
    return v < 0 ? el.scrollLeft > lo + 0.5 : el.scrollLeft < hi - 0.5;
  }
  /* A scroll-snap container snaps each programmatic step back, so a drag could never scroll it.
     The first time a drag scrolls an element its inline snap type is saved and set to none;
     releaseSnap() puts it back at the end of the drag, and the browser re-snaps to the nearest point. */
  var unsnapped = [];
  function unsnap(el) {
    for (var i = 0; i < unsnapped.length; i++) if (unsnapped[i].el === el) return;
    unsnapped.push({ el: el, prev: el.style.scrollSnapType });
    el.style.scrollSnapType = 'none';
  }
  function releaseSnap() {
    unsnapped.forEach(function (u) { u.el.style.scrollSnapType = u.prev; });
    unsnapped = [];
  }
  /* Scrolls `el` by `v` on `axis` at once. behavior:'instant' is not accepted by every engine the kit
     supports, and CSS smooth would turn each per-frame step into an animation that restarts. */
  function scrollNow(el, axis, v) {
    unsnap(el);
    var previous = el.style.scrollBehavior;
    el.style.scrollBehavior = 'auto';
    if (axis === 'y') el.scrollTop += v;
    else el.scrollLeft += v;
    el.style.scrollBehavior = previous;
  }
  /* One frame: per axis, the nearest scrollable ancestor of what is under the pointer that can still
     scroll toward the edge the pointer is near, else the page. Axes are independent, so a long
     column scrolls down while the wide board around it scrolls sideways. */
  function scrollStep(x, y) {
    var hit = document.elementFromPoint(x, y);
    var moved = false;
    ['x', 'y'].forEach(function (axis) {
      for (var n = hit; n !== null && n !== document.body && n !== document.documentElement; n = n.parentElement) {
        var style = getComputedStyle(n);
        var overflow = axis === 'y' ? style.overflowY : style.overflowX;
        if (overflow !== 'auto' && overflow !== 'scroll') continue;
        var rect = n.getBoundingClientRect();
        var v = axis === 'y' ? edgeSpeed(y, rect.top, rect.bottom) : edgeSpeed(x, rect.left, rect.right);
        if (v !== 0 && canScroll(n, axis, v)) {
          scrollNow(n, axis, v);
          moved = true;
          return;
        }
      }
      var page = document.scrollingElement;
      var w = axis === 'y' ? edgeSpeed(y, 0, window.innerHeight) : edgeSpeed(x, 0, window.innerWidth);
      if (w !== 0 && page !== null && canScroll(page, axis, w)) {
        scrollNow(page, axis, w);
        moved = true;
      }
    });
    return moved;
  }

  function initSortable(root) {
    if (root.dataset.fdySortableReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    if (groupOf(root) !== '' && listKey(root) === null) {
      throw new TypeError('Freeday sortable: a list in group "' + groupOf(root) + '" has no data-key, so a move into or out of it cannot say which list it was.');
    }
    root.dataset.fdySortableReady = '1';
    syncHandles(root);
    /* Rows a framework adds later get their aria-label, a renamed row (data-label, or its text) gets
       the new one, and data-disabled reaches every handle. syncHandles writes none of the watched
       attributes, so its own writes never call it back. */
    new MutationObserver(function () { syncHandles(root); }).observe(root, {
      childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-disabled', 'data-label']
    });

    root.addEventListener('keydown', function (e) {
      var handle = e.target.closest ? e.target.closest(HANDLE) : null;
      if (!handle || !root.contains(handle)) return;
      if (groupOf(root) !== '') {
        liftKey(e, root, handle);
        return;
      }
      if (disabled(root)) return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      var list = items(root);
      var from = list.indexOf(itemOf(root, handle));
      var to = from + (e.key === 'ArrowUp' ? -1 : 1);
      if (from !== -1 && allowed(list, from, to)) commit(gestureFor(list[from]), root, to > from ? to + 1 : to, true);
    });

    /* detail 0: Space, Enter, or a screen reader's synthesized click. A real pointer click (detail
       1+) is a press without travel, which moves nothing. While the pointer holds an item, the
       drag owns the gesture: a key that activates the handle starts no lift. */
    root.addEventListener('click', function (e) {
      var handle = e.target.closest ? e.target.closest(HANDLE) : null;
      if (!handle || !root.contains(handle) || groupOf(root) === '' || e.detail !== 0 || drag !== null) return;
      e.preventDefault();
      if (lift !== null && lift.handle === handle) liftDrop();
      else if (lift === null && !disabled(root)) startLift(root, handle);
    });

    var drag = null;
    /* A press on an item of a whole-item list, not yet a drag: it becomes one past SLOP_PX of travel. */
    var press = null;

    /* Once a held touch has become a drag, every touchmove of that gesture is cancelled, so the engine
       never starts a pan and never sends pointercancel. Non-passive by necessity, and registered at
       touch press, not at the lift: the engine decides at touchstart whether moves may be cancelled. */
    function blockScroll(e) {
      if (drag !== null && drag.whole && e.cancelable) e.preventDefault();
    }
    function dropPress() {
      if (press !== null) clearTimeout(press.timer);
      press = null;
      document.removeEventListener('touchmove', blockScroll, { passive: false });
    }

    function beginWholeDrag(x, y) {
      var p = press;
      press = null;
      p.item.setPointerCapture(p.id);
      drag = { id: p.id, g: gestureFor(p.item), started: true, list: null, slot: null, x: x, y: y, raf: 0, told: [], whole: true, cap: p.item };
      p.item.classList.add('is-dragging');
      root.classList.add('is-sorting');
      document.addEventListener('keydown', onEscape, true);
      document.addEventListener('lostpointercapture', onLostCapture, true);
      track();
    }
    /* A drag that travelled ends with a click on whatever it was released over, often the card's own
       title: drop that one click, before it reaches the app. */
    function swallowNextClick() {
      var stop = function () {
        clearTimeout(timer);
        root.removeEventListener('click', drop, true);
        document.removeEventListener('pointerdown', stop, true);
      };
      var drop = function (e) {
        /* A keyboard or assistive-tech activation is not the tap's click: let it through. */
        if (e.detail === 0) { stop(); return; }
        e.stopPropagation(); e.preventDefault(); stop(); };
      /* A touch tap's click comes after touchend, so the window stays open until the next press or 1s. */
      var timer = setTimeout(stop, 1000);
      root.addEventListener('click', drop, true);
      document.addEventListener('pointerdown', stop, true);
    }

    function track() {
      var d = drag;
      clearMarks(d.g);
      d.list = null;
      d.slot = null;
      var at = pointAt(d.g, d.x, d.y);
      if (at === null || !reachable(d.g, at.list)) return;
      var reason = verdict(d.g, at.list);
      if (reason !== null) {
        at.list.classList.add('is-drop-refused');
        showPill(at.list, reason);
        if (d.told.indexOf(at.list) === -1) {
          d.told.push(at.list);
          announce(reason, d.g.source);
        }
        return;
      }
      if (!legal(d.g, at.list, at.slot)) return;
      d.list = at.list;
      d.slot = at.slot;
      at.el.classList.add(at.cls);
    }
    function end(apply) {
      if (drag === null) return;
      var d = drag;
      drag = null;
      document.removeEventListener('touchmove', blockScroll, { passive: false });
      releaseSnap();
      if (d.raf !== 0) cancelAnimationFrame(d.raf);
      document.removeEventListener('keydown', onEscape, true);
      document.removeEventListener('lostpointercapture', onLostCapture, true);
      clearMarks(d.g);
      d.g.item.classList.remove('is-dragging');
      root.classList.remove('is-sorting');
      if (d.whole) swallowNextClick();
      if (apply && d.started && d.list !== null && verdict(d.g, d.list) === null && legal(d.g, d.list, d.slot)) commit(d.g, d.list, d.slot, false);
    }
    /* Keeps scrolling while the pointer is held still in a band, which sends no pointermove; the
       landing is recomputed after each step from the last pointer position. */
    function autoScroll() {
      var d = drag;
      if (d.raf !== 0) return;
      d.raf = requestAnimationFrame(function tick() {
        d.raf = 0;
        if (drag !== d) return;
        if (scrollStep(d.x, d.y)) {
          track();
          d.raf = requestAnimationFrame(tick);
        }
      });
    }
    function onEscape(e) {
      if (e.key === 'Escape') { e.preventDefault(); end(false); }
    }
    /* The app may move or re-render the very item a drag holds. Its pointer capture goes with it, the
       release reaches some other element, and the drag would never end: page scrolling blocked, the
       list is-sorting, no new press heard. Losing the capture ends it. After an ordinary drop the
       drag has already ended, and this is a no-op. The element pressed first loses the touch's
       implicit capture when the drag takes it: that one is not ours, since ours still holds it. */
    function onLostCapture(e) {
      if (drag !== null && e.pointerId === drag.id && !drag.cap.hasPointerCapture(e.pointerId)) end(false);
    }

    root.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || !e.isPrimary || disabled(root)) return;
      /* A new primary press means the last gesture is over, whatever this list heard of its end: a
         press released outside the list, or a drag whose item the app moved or re-rendered away.
         That drag's own click is long gone, so it opens no swallow window for this press. */
      if (press !== null) dropPress();
      if (drag !== null && (!drag.g.item.isConnected || drag.g.item.parentElement !== drag.g.source)) {
        drag.whole = false;
        end(false);
      }
      if (drag !== null) return;
      var handle = e.target.closest ? e.target.closest(HANDLE) : null;
      if (handle && root.contains(handle)) {
        var item = itemOf(root, handle);
        if (!item) return;
        if (lift !== null) cancelLift();
        e.preventDefault();
        handle.focus();
        handle.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, g: gestureFor(item), started: false, list: null, slot: null, x: e.clientX, y: e.clientY, raf: 0, told: [], whole: false, cap: handle };
        document.addEventListener('keydown', onEscape, true);
        document.addEventListener('lostpointercapture', onLostCapture, true);
        return;
      }
      if (!root.hasAttribute(WHOLE)) return;
      var card = itemOf(root, e.target);
      if (card === null || card.hasAttribute('data-fdy-sort-fixed')) return;
      var control = e.target.closest(OWN_PRESS);
      if (control !== null && card.contains(control) && !control.hasAttribute(GRAB)) return;
      if (lift !== null) cancelLift();
      /* No preventDefault: a press that never travels is a click, and it keeps the click and focus
         the engine would give it. */
      press = { item: card, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', timer: 0, at: e.timeStamp };
      if (press.touch) {
        document.addEventListener('touchmove', blockScroll, { passive: false });
        var held = press;
        held.timer = setTimeout(function () {
          if (press !== held) return;
          /* The app removed or moved the card while the finger was down, or a keyboard lift began:
             a capture on a removed card throws, and a lifted item must not get a drag as well. */
          if (!held.item.isConnected || held.item.parentElement !== root || lift !== null) {
            dropPress();
            return;
          }
          beginWholeDrag(held.x, held.y);
          drag.deadline = held.at + HOLD_MS;
          drag.ox = held.x;
          drag.oy = held.y;
          if (navigator.vibrate) navigator.vibrate(10);
        }, HOLD_MS);
      }
    });

    /* The pressed element holds pointer capture, so every move reaches this list's listener wherever
       the pointer is, including over another list of the group. */
    root.addEventListener('pointermove', function (e) {
      if (press !== null && e.pointerId === press.id) {
        if (press.touch) {
          /* Travel past the slop before the hold completes is a scroll: let the engine have it. */
          if (Math.abs(e.clientX - press.x) > SLOP_PX || Math.abs(e.clientY - press.y) > SLOP_PX) {
            dropPress();
          }
          return;
        }
        /* The release happened where this list never heard it: no button is held, so no press. Touch
           reports buttons 1 while the finger is down. */
        if ((e.buttons & 1) === 0) {
          press = null;
          return;
        }
        if (Math.abs(e.clientX - press.x) <= SLOP_PX && Math.abs(e.clientY - press.y) <= SLOP_PX) return;
        beginWholeDrag(e.clientX, e.clientY);
        autoScroll();
        return;
      }
      if (drag === null || e.pointerId !== drag.id) return;
      if (drag.deadline !== undefined) {
        /* The timer fires by the clock, but a busy page delivers the finger's travel late, coalesced
           into one move: each coalesced sample keeps its own stamp. A sample from before the hold
           completed that travelled past the slop is a swipe, so the lift is undone and the pan proceeds.
           Where getCoalescedEvents is absent (some WebKit) only the dispatched event is seen, so a slow
           swipe through the deadline on a busy page is not caught here. */
        var samples = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        if (samples.length === 0) samples = [e];
        for (var i = 0; i < samples.length; i++) {
          if (samples[i].timeStamp >= drag.deadline) {
            drag.deadline = undefined;
            break;
          }
          if (Math.abs(samples[i].clientX - drag.ox) > SLOP_PX || Math.abs(samples[i].clientY - drag.oy) > SLOP_PX) {
            drag.whole = false;
            end(false);
            return;
          }
        }
      }
      /* No travel threshold for the handle: a press that never leaves its own row resolves to
         to === from, which allowed() refuses, so a click on the handle cannot reorder anything. */
      if (!drag.started) {
        drag.started = true;
        drag.g.item.classList.add('is-dragging');
        root.classList.add('is-sorting');
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      track();
      autoScroll();
    });

    /* The browser's own image or link drag would cancel the pointer stream: inside a whole-item list
       the item's drag is the only one. */
    root.addEventListener('dragstart', function (e) {
      if (root.hasAttribute(WHOLE) && itemOf(root, e.target) !== null) e.preventDefault();
    });

    root.addEventListener('pointerup', function (e) {
      if (press !== null && e.pointerId === press.id) dropPress();
      if (drag !== null && e.pointerId === drag.id) end(true);
    });
    root.addEventListener('pointercancel', function (e) {
      if (press !== null && e.pointerId === press.id) dropPress();
      if (drag !== null && e.pointerId === drag.id) end(false);
    });
    /* A long press opens the browser's menu on a touch screen: not while one is a drag in the making. */
    root.addEventListener('contextmenu', function (e) {
      if (press !== null || (drag !== null && drag.whole)) e.preventDefault();
    });
  }

  /* An uncaught error that does not unwind the caller: useFreeday and FreedayBlazor.initAll run every
     enhancer in one loop, and a throw from this one would leave every enhancer after it unhydrated. */
  function report(err) {
    if (typeof window.reportError === 'function') window.reportError(err);
    else setTimeout(function () { throw err; }, 0);
  }

  function initAll(context) {
    var root = context || document;
    var lists = Array.prototype.slice.call(root.querySelectorAll(LIST));
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches(LIST)) lists.unshift(root);
    lists.forEach(function (list) {
      try { initSortable(list); } catch (err) { report(err); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedaySortable = { init: initSortable, initAll: initAll, move: move, refusal: refusal };
})();
