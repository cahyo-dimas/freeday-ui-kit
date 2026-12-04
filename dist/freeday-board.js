/* Freeday, kanban board enhancer (optional, zero-dependency beyond the kit).
 * A board of columns whose cells are sortable lists in one group (freeday-sortable.js): dragging,
 * lift-and-carry, refusal, move(), auto-scroll and focus all come from sortable. The board adds
 * counts and WIP limits, one fdy-board-move event in columns (and lanes), fdy-board-open, a "Move to…"
 * menu and an add-card region. It never creates a card and never writes inside app DOM except the
 * kit-owned regions, which the app renders empty: .fdy-board__count, .fdy-board__add, in a board with
 * lanes also .fdy-board__lane-picker, .fdy-board__lane-count and the title of the unassigned lane.
 * A board with lanes also gets data-label on a lane cell when the app wrote none ("Column, Lane").
 *
 * Markup contract (spec docs/superpowers/specs/2026-11-27-kanban-board-design.md §3):
 *  <div class="fdy-board" data-fdy-board="servis">
 *    <header class="fdy-board__head" data-column="dikerjakan" data-label="Dikerjakan" data-limit="3" data-limit-strict>
 *      <span class="fdy-board__title">Dikerjakan</span><span class="fdy-board__count"></span></header>
 *    <ul class="fdy-board__cell fdy-sortable" data-fdy-sortable="servis" data-fdy-sort-whole
 *        data-key="dikerjakan" data-column="dikerjakan" data-label="Dikerjakan">
 *      <li class="fdy-board__card" data-key="rem" data-label="Servis rem">
 *        <button class="fdy-board__open" type="button">Servis rem</button> …
 *        <button class="fdy-sortable__handle" type="button">…</button>
 *        <button class="fdy-board__menu" type="button">…</button></li></ul>
 *    <div class="fdy-board__add" data-column="dikerjakan"></div></div>
 *
 * With lanes the board is class fdy-board--lanes: a .fdy-board__lane-picker, a .fdy-board__heads row
 * (a .fdy-board__corner and the headers), then one .fdy-board__lane row per lane (data-lane,
 * data-label; no data-lane = the unassigned lane, class fdy-board__lane--unassigned) holding a
 * .fdy-board__lane-head (.fdy-board__title, .fdy-board__lane-count) and one .fdy-board__slot per
 * column around that column's cell (data-column, data-lane) and add region. data-lane-locked on the
 * board refuses every move that changes lane.
 *
 * Collapsing: a header may hold a .fdy-board__collapse region, which the kit fills with a button
 * (.fdy-board__collapse-btn, aria-expanded, named "Collapse X" / "Expand X"). A press dispatches
 * fdy-board-collapse { column, collapsed } on the header, cancelable; not cancelled, the kit toggles the
 * header's data-collapsed. Whoever sets data-collapsed on a header (the kit, or an app that cancelled the
 * event), the column's cells, slots, add regions and .fdy-board__col follow it. A collapsed cell keeps
 * taking cards (they land at its end) and hides its own. Focus inside a column that collapses moves to
 * its button. The kit never remembers the state.
 *
 * Events: fdy-board-collapse (cancelable, see above), fdy-board-move (cancelable; cancelling it cancels the sort change; from and to carry
 * column, lane and index, lane null for the unassigned lane), fdy-board-open, fdy-board-add. Needs freeday-sortable.js and freeday-popover.js, looked up when used: in the
 * bundle this file runs before both. Exposes window.FreedayBoard { init, initAll }.
 */
(function () {
  'use strict';

  var TEXT = {
    count: '{count}',
    countLimit: '{count} / {limit}',
    overLimit: '{count} / {limit}, over the limit',
    full: '{column} is full ({count} of {limit}).',
    transitionRefused: '{label} cannot go from {from} to {to}.',
    moveTo: 'Move {label} to…',
    menuCurrent: '{column} (current)',
    unassigned: 'Unassigned',
    laneLocked: '{label} cannot change lane.',
    collapse: 'Collapse {column}',
    expand: 'Expand {column}',
    lanePicker: 'Lane',
    menuLanes: 'Move to lane',
    cellLabel: '{column}, {lane}',
    add: 'Add card',
    addMore: 'More…',
    addPlaceholder: 'Card title'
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

  var BOARD = '[data-fdy-board]';
  var HEAD = '.fdy-board__head[data-column]';
  var CELL = '.fdy-board__cell[data-column]';
  var OPEN = '.fdy-board__open';
  var MENU_BUTTON = '.fdy-board__menu';
  var LANE = '.fdy-board__lane';
  var PICKER = '.fdy-board__lane-picker';

  /* In the open modal <dialog> that holds `near` (everything outside it is inert), else in <body>. */
  function announce(message, near) {
    var host = near.closest('dialog[open]') || document.body;
    var live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="board"]');
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('data-fdy-live', 'board');
      host.appendChild(live);
    }
    /* The same sentence twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + '\u00a0' : message;
  }

  /* A kit module this one needs, looked up when used. */
  function need(name) {
    var api = window[name];
    if (!api) throw new TypeError('FreedayBoard needs ' + name + ': load freeday.js, or freeday-sortable.js and freeday-popover.js.');
    return api;
  }

  function slice(list) { return Array.prototype.slice.call(list); }
  function own(board) { return function (el) { return el.closest(BOARD) === board; }; }
  function heads(board) { return slice(board.querySelectorAll(HEAD)).filter(own(board)); }
  function cells(board) { return slice(board.querySelectorAll(CELL)).filter(own(board)); }
  function cellsOf(board, column) { return cells(board).filter(function (c) { return c.getAttribute('data-column') === column; }); }
  function headOf(board, column) { return heads(board).filter(function (h) { return h.getAttribute('data-column') === column; })[0] || null; }
  function cardByKey(board, key) {
    return cells(board).reduce(function (found, cell) {
      return found || slice(cell.children).filter(function (c) { return c.getAttribute('data-key') === key; })[0] || null;
    }, null);
  }
  function cellByKey(board, key) { return cells(board).filter(function (c) { return c.getAttribute('data-key') === key; })[0] || null; }
  function countOf(board, column) { return cellsOf(board, column).reduce(function (n, c) { return n + c.children.length; }, 0); }
  function limitOf(head) {
    var n = parseInt(head.getAttribute('data-limit'), 10);
    return n >= 1 ? n : null;
  }
  function laneOf(el) { return el.getAttribute('data-lane'); }
  /* The board's own lane rows, in document order. */
  function lanesOf(board) { return slice(board.querySelectorAll(LANE)).filter(own(board)); }
  function laneKey(row) { return row.getAttribute('data-lane'); }
  function laneLabel(board, row) {
    var label = row.getAttribute('data-label');
    if (label) return label;
    var key = laneKey(row);
    return key !== null ? key : textOf(board, 'unassigned', {});
  }
  function columnLabel(head) { return head.getAttribute('data-label') || head.getAttribute('data-column'); }
  function cardLabel(card) {
    var label = card.getAttribute('data-label');
    return label !== null ? label : (card.textContent || '').replace(/\s+/g, ' ').trim();
  }
  /* The card `node` is in, when that card sits in one of this board's cells. */
  function cardOf(board, node) {
    for (var n = node; n && n !== board; n = n.parentElement) {
      var parent = n.parentElement;
      if (parent && parent.matches(CELL) && parent.closest(BOARD) === board) return n;
    }
    return null;
  }

  function report(err) {
    if (typeof window.reportError === 'function') window.reportError(err);
    else setTimeout(function () { throw err; }, 0);
  }

  var BROKEN = {};
  /* The status map in `raw`, or a TypeError saying why it is not one. */
  function parseTransitions(board, raw) {
    var parsed = null;
    var why = null;
    try { parsed = JSON.parse(raw); } catch (err) { why = err.message; }
    var shaped = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).every(function (k) {
      return Array.isArray(parsed[k]) && parsed[k].every(function (c) { return typeof c === 'string'; });
    });
    if (why === null && !shaped) why = 'expected an object like {"antre": ["dikerjakan"]}';
    if (why !== null) throw new TypeError('Freeday board "' + board.getAttribute('data-fdy-board') + '": data-transitions is not valid (' + why + '); every move between columns is refused until it is.');
    return parsed;
  }
  /* The board's status map, parsed when the attribute changes: null for none, BROKEN for invalid
     JSON (reported once per change of the attribute; the board then refuses every cross-column move: a broken
     workflow rule fails closed). */
  function transitionsOf(board) {
    var raw = board.getAttribute('data-transitions');
    if (raw === null || raw === '') return null;
    if (board._fdyTransitionsRaw === raw) return board._fdyTransitions;
    board._fdyTransitionsRaw = raw;
    try {
      board._fdyTransitions = parseTransitions(board, raw);
    } catch (err) {
      board._fdyTransitions = BROKEN;
      report(err);
    }
    return board._fdyTransitions;
  }

  /* The aria-label the kit wrote on each menu button. A card's data-label that changes rewrites only
     that one; a label the app wrote, or rewrote, is the app's and stays. */
  var kitLabels = new WeakMap();
  /* The same for what the kit wrote as an unassigned lane's title and as a lane cell's data-label. */
  var kitTexts = new WeakMap();
  var kitCellLabels = new WeakMap();
  var pickerSeq = 0;

  /* Write `text` as a kit-owned value: when the element holds none, or holds what the kit wrote last. */
  function writeKit(el, memory, current, text, write) {
    if (current !== null && current !== '' && current !== memory.get(el)) return;
    if (current !== text) write(text);
    memory.set(el, text);
  }

  /* One lane at a time on a phone: a select over the lane rows. Built once, its options rebuilt only
     when the list of lanes changes, so a focused select keeps its focus. */
  function syncPicker(board) {
    var picker = slice(board.querySelectorAll(PICKER)).filter(own(board))[0] || null;
    var rows = lanesOf(board);
    if (picker === null) {
      rows.forEach(function (row) { if (row.hasAttribute('data-lane-hidden')) row.removeAttribute('data-lane-hidden'); });
      return;
    }
    if (rows.length < 2) {
      if (picker.firstChild !== null) { picker.textContent = ''; delete picker.dataset.fdyBoardPickerReady; }
      rows.forEach(function (row) { if (row.hasAttribute('data-lane-hidden')) row.removeAttribute('data-lane-hidden'); });
      return;
    }
    var select;
    if (picker.dataset.fdyBoardPickerReady !== '1') {
      picker.dataset.fdyBoardPickerReady = '1';
      var id = 'fdy-board-lane-' + (++pickerSeq);
      var label = document.createElement('label');
      label.className = 'fdy-label';
      label.setAttribute('for', id);
      select = document.createElement('select');
      select.className = 'fdy-select';
      select.id = id;
      select.addEventListener('change', function () {
        board._fdyLane = select.value;
        syncPicker(board);
      });
      picker.appendChild(label);
      picker.appendChild(select);
    }
    select = picker.querySelector('select');
    var caption = picker.querySelector('label');
    var captionText = textOf(board, 'lanePicker', {});
    if (caption.textContent !== captionText) caption.textContent = captionText;
    var entries = rows.map(function (row) { var k = laneKey(row); return { value: k === null ? '' : k, text: laneLabel(board, row) }; });
    var signature = JSON.stringify(entries);
    if (select._fdySig !== signature) {
      select._fdySig = signature;
      select.textContent = '';
      entries.forEach(function (entry) {
        var option = document.createElement('option');
        option.value = entry.value;
        option.textContent = entry.text;
        select.appendChild(option);
      });
    }
    var chosen = entries.filter(function (entry) { return entry.value === board._fdyLane; })[0] || entries[0];
    if (select.value !== chosen.value) select.value = chosen.value;
    rows.forEach(function (row, i) {
      var hidden = entries[i].value !== chosen.value;
      if (row.hasAttribute('data-lane-hidden') !== hidden) row.toggleAttribute('data-lane-hidden', hidden);
    });
  }

  var CHEVRON = '<svg class="fdy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>';
  var COLLAPSE_BUTTON = '.fdy-board__collapse-btn';
  /* Header state at the last sync, and the elements whose data-collapsed the kit (not the app) wrote. */
  var wasCollapsed = new WeakMap();
  var kitCollapsed = new WeakSet();

  /* The elements that follow a column header's data-collapsed: its cells, slots and add regions, and a
     .fdy-board__col parent. */
  function mirrorsOf(board, head, byColumn) {
    var found = (byColumn.get(head.getAttribute('data-column')) || []).slice();
    if (head.parentElement !== null && head.parentElement.matches('.fdy-board__col') && own(board)(head.parentElement)) found.push(head.parentElement);
    return found;
  }

  /* Every non-header element carrying data-column, grouped by column: one scan per sync. */
  function partsByColumn(board) {
    var byColumn = new Map();
    slice(board.querySelectorAll('[data-column]')).forEach(function (el) {
      if (el.matches(HEAD) || !own(board)(el)) return;
      var column = el.getAttribute('data-column');
      if (!byColumn.has(column)) byColumn.set(column, []);
      byColumn.get(column).push(el);
    });
    return byColumn;
  }

  /* The expand/collapse button in each header's .fdy-board__collapse region, and data-collapsed on the
     header mirrored onto the column's other parts. A mirrored attribute the app set itself is the app's:
     the kit removes only what it wrote. Focus inside a column that has just collapsed, or lost to <body> inside one (a card dropped
     into it), goes to its button. */
  function syncCollapse(board, headList) {
    var byColumn = partsByColumn(board);
    headList.forEach(function (head) {
      var collapsed = head.hasAttribute('data-collapsed');
      var mirrors = mirrorsOf(board, head, byColumn);
      mirrors.forEach(function (el) {
        if (collapsed && !el.hasAttribute('data-collapsed')) { el.setAttribute('data-collapsed', ''); kitCollapsed.add(el); }
        else if (!collapsed && el.hasAttribute('data-collapsed') && kitCollapsed.has(el)) { el.removeAttribute('data-collapsed'); kitCollapsed.delete(el); }
      });
      var region = head.querySelector('.fdy-board__collapse');
      var button = region === null ? null : region.querySelector(COLLAPSE_BUTTON);
      if (region !== null && button === null) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'fdy-btn fdy-btn--text fdy-btn--sm fdy-btn--icon fdy-board__collapse-btn';
        button.innerHTML = CHEVRON;
        region.appendChild(button);
      }
      if (button !== null) {
        var expanded = collapsed ? 'false' : 'true';
        if (button.getAttribute('aria-expanded') !== expanded) button.setAttribute('aria-expanded', expanded);
        var name = textOf(board, collapsed ? 'expand' : 'collapse', { column: columnLabel(head) });
        writeKit(button, kitLabels, button.getAttribute('aria-label'), name, function (t) { button.setAttribute('aria-label', t); });
      }
      var previous = wasCollapsed.get(head);
      wasCollapsed.set(head, collapsed);
      if (collapsed && button !== null) {
        var active = document.activeElement;
        var inside = function (node) { return node !== null && node !== undefined && mirrors.some(function (el) { return el.contains(node); }); };
        var key = board._fdyLastFocus;
        if (previous === false && inside(active)) button.focus();
        /* Rescue only for a card that went away (moved into the strip, or re-created by a wrapper under
           its new parent): found again by its key, now inside this column's collapsed parts. Never from
           the header's own controls, where the user may simply have clicked away. */
        else if (active === document.body && key && inside(cardByKey(board, key))) {
          button.focus();
          board._fdyLastFocus = null;
        }
      }
    });
  }

  /* Counts, limits, and the attributes the kit puts on app elements. Writes only what differs, so
     its own writes settle the observer that called it. */
  function sync(board) {
    var headList = heads(board);
    var cellList = cells(board);
    var headByColumn = new Map();
    var countByColumn = new Map();
    var totalByLane = new Map();
    headList.forEach(function (head) { var c = head.getAttribute('data-column'); if (!headByColumn.has(c)) headByColumn.set(c, head); });
    cellList.forEach(function (cell) {
      var column = cell.getAttribute('data-column');
      countByColumn.set(column, (countByColumn.get(column) || 0) + cell.children.length);
      var row = cell.closest(LANE);
      if (row !== null) totalByLane.set(row, (totalByLane.get(row) || 0) + cell.children.length);
    });
    headList.forEach(function (head) {
      var column = head.getAttribute('data-column');
      var count = countByColumn.get(column) || 0;
      var limit = limitOf(head);
      var over = limit !== null && count > limit;
      var text = limit === null
        ? textOf(board, 'count', { count: String(count) })
        : textOf(board, over ? 'overLimit' : 'countLimit', { count: String(count), limit: String(limit) });
      var slot = head.querySelector('.fdy-board__count');
      if (slot !== null && slot.textContent !== text) slot.textContent = text;
      if (head.classList.contains('is-over-limit') !== over) head.classList.toggle('is-over-limit', over);
    });
    lanesOf(board).forEach(function (row) {
      var total = totalByLane.get(row) || 0;
      var tally = row.querySelector('.fdy-board__lane-count');
      var tallyText = textOf(board, 'count', { count: String(total) });
      if (tally !== null && tally.textContent !== tallyText) tally.textContent = tallyText;
      if (laneKey(row) === null) {
        var title = row.querySelector('.fdy-board__lane-head .fdy-board__title');
        if (title !== null) writeKit(title, kitTexts, title.textContent, textOf(board, 'unassigned', {}), function (t) { title.textContent = t; });
      }
    });
    cellList.forEach(function (cell) {
      var row = cell.closest(LANE);
      if (row === null) return;
      var head = headByColumn.get(cell.getAttribute('data-column')) || null;
      if (head === null) return;
      var text = textOf(board, 'cellLabel', { column: columnLabel(head), lane: laneLabel(board, row) });
      writeKit(cell, kitCellLabels, cell.getAttribute('data-label'), text, function (t) { cell.setAttribute('data-label', t); });
    });
    syncCollapse(board, headList);
    if (board.classList.contains('fdy-board--lanes')) {
      var cols = headList.map(function (head) { return head.hasAttribute('data-collapsed') ? 'var(--fdy-board-col-collapsed)' : 'var(--fdy-board-col)'; }).join(' ');
      if (board.style.getPropertyValue('--fdy-board-cols') !== cols) board.style.setProperty('--fdy-board-cols', cols);
    }
    syncPicker(board);
    settleLanding(board);
    cellList.forEach(function (cell) {
      slice(cell.children).forEach(function (card) {
        var open = card.querySelector(OPEN);
        if (open !== null && !open.hasAttribute('data-fdy-sort-grab')) open.setAttribute('data-fdy-sort-grab', '');
        var menu = card.querySelector(MENU_BUTTON);
        if (menu !== null) {
          if (menu.getAttribute('aria-haspopup') !== 'menu') menu.setAttribute('aria-haspopup', 'menu');
          if (!menu.hasAttribute('aria-expanded')) menu.setAttribute('aria-expanded', 'false');
          var name = menu.getAttribute('aria-label');
          if (name === null || name === kitLabels.get(menu)) {
            var label = textOf(board, 'moveTo', { label: cardLabel(card) });
            if (name !== label) menu.setAttribute('aria-label', label);
            kitLabels.set(menu, label);
          }
        }
      });
    });
    slice(board.querySelectorAll('.fdy-board__add[data-column]')).filter(own(board)).forEach(function (region) {
      if (region.dataset.fdyBoardAddReady !== '1') renderAdd(board, region);
    });
  }

  /* A move into a lane the phone picker hides leaves the trigger in a display:none row: focus the
     picker's select and say where the card went. Does nothing when the card's row is shown. */
  function landOnPicker(board, card) {
    var cell = card.parentElement;
    var row = cell === null ? null : cell.closest(LANE);
    var select = slice(board.querySelectorAll(PICKER + ' select')).filter(own(board))[0] || null;
    if (row === null || !row.hasAttribute('data-lane-hidden') || select === null || select.getClientRects().length === 0) return;
    select.focus();
    announce(cell.getAttribute('data-label') || '', board);
  }

  /* A cancelled menu move: the card key and the cell key it was sent to, kept for a moment. */
  var LANDING_MS = 1500;
  function clearLanding(board) {
    if (!board._fdyLanding) return;
    clearTimeout(board._fdyLanding.timer);
    board._fdyLanding = null;
  }
  function planLanding(board, key, cellKey) {
    clearLanding(board);
    if (key === null || cellKey === null) return;
    board._fdyLanding = { key: key, cell: cellKey, timer: setTimeout(function () { board._fdyLanding = null; }, LANDING_MS) };
  }
  /* Called from sync(): once the card shows up in the cell it was sent to, land on the picker. */
  function settleLanding(board) {
    var plan = board._fdyLanding;
    if (!plan) return;
    var card = null;
    cells(board).forEach(function (cell) {
      if (cell.getAttribute('data-key') !== plan.cell) return;
      slice(cell.children).forEach(function (c) { if (c.getAttribute('data-key') === plan.key) card = c; });
    });
    if (card === null) return;
    clearLanding(board);
    /* Like sortable's focus guard: a late re-render must not take focus from where the user went. */
    var active = document.activeElement;
    if (active === null || active === document.body || board.contains(active)) landOnPicker(board, card);
  }

  /* ---- "Move to…": one menu at a time, kit-owned, in <body> ---- */

  var openMenu = null;
  var menuWatch = null;
  var menuSeq = 0;

  function menuItems(panel) {
    return slice(panel.querySelectorAll('[role="menuitem"]'));
  }
  function closeMenu(refocus) {
    var m = openMenu;
    if (m === null) return;
    openMenu = null;
    document.removeEventListener('pointerdown', onOutside, true);
    if (menuWatch !== null) { menuWatch.disconnect(); menuWatch = null; }
    if (m.place !== null) {
      window.removeEventListener('scroll', m.place, true);
      window.removeEventListener('resize', m.place);
    }
    if (m.pop !== null) m.pop.hide();
    m.panel.remove();
    m.trigger.setAttribute('aria-expanded', 'false');
    if (refocus) m.trigger.focus();
  }
  function onOutside(e) {
    if (openMenu !== null && !openMenu.panel.contains(e.target) && !openMenu.trigger.contains(e.target)) closeMenu(false);
  }

  /* One menu item moving `card` to `cell`, appended to `parent`. The current place is marked and
     disabled; one that would refuse stays focusable with aria-disabled and shows its reason. */
  function menuItem(board, parent, sortable, card, label, cell, isCurrent) {
    var li = document.createElement('li');
    li.setAttribute('role', 'none');
    var item = document.createElement('button');
    item.type = 'button';
    item.className = 'fdy-menu__item';
    item.setAttribute('role', 'menuitem');
    item.tabIndex = -1;
    var reason = null;
    if (isCurrent) {
      item.textContent = textOf(board, 'menuCurrent', { column: label });
      item.setAttribute('aria-current', 'true');
      item.setAttribute('aria-disabled', 'true');
    } else {
      item.textContent = label;
      reason = sortable.refusal(card, cell);
      if (reason !== null) item.setAttribute('aria-disabled', 'true');
    }
    li.appendChild(item);
    if (reason !== null) {
      var why = document.createElement('span');
      why.className = 'fdy-board__menu-reason';
      why.setAttribute('aria-hidden', 'true');
      why.id = 'fdy-board-reason-' + (++menuSeq);
      why.textContent = reason;
      item.setAttribute('aria-describedby', why.id);
      li.appendChild(why);
    }
    parent.appendChild(li);
    return { item: item, cell: cell, reason: reason };
  }
  /* The menu lists every column in header order, in the card's own lane, then (with two or more lanes,
     unless the board is data-lane-locked) every lane, in the card's own column. The card's column is marked
     current; a column that would refuse stays focusable with aria-disabled, so its reason is heard,
     and the reason is shown under it. The answer is FreedaySortable.refusal(): the menu refuses for
     exactly the reasons a drag would. */
  /* focusIndex: the item that takes focus, 0 for the first, -1 for the last. */
  function toggleMenu(board, card, trigger, focusIndex) {
    if (openMenu !== null && openMenu.trigger === trigger) {
      closeMenu(true);
      return;
    }
    closeMenu(false);
    clearLanding(board);
    var sortable = need('FreedaySortable');
    var popover = need('FreedayPopover');
    var source = card.parentElement;
    var current = source.getAttribute('data-column');
    var lane = laneOf(source);
    var panel = document.createElement('ul');
    panel.className = 'fdy-menu fdy-board__move-menu';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', trigger.getAttribute('aria-label') || textOf(board, 'moveTo', { label: cardLabel(card) }));
    panel.hidden = true;
    var targets = [];
    heads(board).forEach(function (head) {
      var column = head.getAttribute('data-column');
      var cell = cellsOf(board, column).filter(function (c) { return laneOf(c) === lane; })[0];
      if (!cell) return;
      targets.push(menuItem(board, panel, sortable, card, columnLabel(head), cell, column === current));
    });
    var rows = lanesOf(board);
    if (rows.length >= 2 && !board.hasAttribute('data-lane-locked')) {
      var sep = document.createElement('li');
      sep.setAttribute('role', 'separator');
      sep.className = 'fdy-menu__sep';
      panel.appendChild(sep);
      var wrap = document.createElement('li');
      wrap.setAttribute('role', 'none');
      var group = document.createElement('ul');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', textOf(board, 'menuLanes', {}));
      var heading = document.createElement('li');
      heading.setAttribute('role', 'presentation');
      heading.setAttribute('aria-hidden', 'true');
      heading.className = 'fdy-board__menu-heading';
      heading.textContent = textOf(board, 'menuLanes', {});
      group.appendChild(heading);
      rows.forEach(function (row) {
        var cell = cellsOf(board, current).filter(function (c) { return c.closest(LANE) === row; })[0];
        if (!cell) return;
        targets.push(menuItem(board, group, sortable, card, laneLabel(board, row), cell, cell === source));
      });
      wrap.appendChild(group);
      panel.appendChild(wrap);
    }
    /* Inside an open modal <dialog> everything outside it is inert, so the menu goes in the dialog. */
    (trigger.closest('dialog[open]') || document.body).appendChild(panel);
    var placement = { matchWidth: false, align: 'end' };
    var pop = popover.attach(panel, trigger, placement);
    pop.show();
    /* Without the Popover API (Safari before 17) show() only unhides the panel, which then sits at the
       start of <body>: place it against the button, and keep it there while anything scrolls. */
    var place = null;
    if (!popover.supported) {
      place = function () { popover.place(panel, trigger, placement); };
      place();
      window.addEventListener('scroll', place, true);
      window.addEventListener('resize', place);
    }
    trigger.setAttribute('aria-expanded', 'true');
    openMenu = { panel: panel, pop: pop, board: board, card: card, key: card.getAttribute('data-key'), trigger: trigger, targets: targets, place: place };
    document.addEventListener('pointerdown', onOutside, true);
    /* The app may re-render the card while the menu is open: a menu on a gone card has nothing to
       move, and focus, which was in the menu, goes to the re-rendered card's button when there is one.
       A board removed without a press (a route change) takes its menu with it. Watched from <body>,
       since a board's own subtree never sees the board leave. */
    menuWatch = new MutationObserver(function () {
      var m = openMenu;
      if (m === null) return;
      if (!m.board.isConnected) { closeMenu(false); return; }
      if (m.card.isConnected && m.trigger.isConnected) return;
      var focused = m.panel.contains(document.activeElement);
      closeMenu(false);
      var again = m.key === null ? null : cells(m.board).reduce(function (found, cell) {
        return found || slice(cell.children).filter(function (c) { return c.getAttribute('data-key') === m.key; })[0] || null;
      }, null);
      var button = again !== null ? again.querySelector(MENU_BUTTON) : null;
      if (focused && button !== null) button.focus();
    });
    menuWatch.observe(document.body, { childList: true, subtree: true });

    panel.addEventListener('keydown', function (e) {
      var its = menuItems(panel);
      var i = its.indexOf(document.activeElement);
      var next = null;
      if (e.key === 'ArrowDown') next = its[(i + 1) % its.length];
      else if (e.key === 'ArrowUp') next = its[(i - 1 + its.length) % its.length];
      else if (e.key === 'Home') next = its[0];
      else if (e.key === 'End') next = its[its.length - 1];
      else if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); return; }
      else if (e.key === 'Tab') { closeMenu(true); return; }
      if (next) { e.preventDefault(); next.focus(); }
    });
    panel.addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('[role="menuitem"]') : null;
      var m = openMenu;
      if (item === null || m === null || !m.card.isConnected) return;
      var target = m.targets.filter(function (t) { return t.item === item; })[0];
      if (item.getAttribute('aria-disabled') === 'true') {
        if (target.reason !== null) announce(target.reason, m.board);
        return;
      }
      closeMenu(true);
      var sent = sortable.move(m.card, target.cell, target.cell.children.length);
      if (m.card.parentElement === target.cell) landOnPicker(m.board, m.card);
      /* A wrapper cancels the move and re-renders later: remember where the card is going, and let
         sync() land focus when it arrives. */
      else if (sent) planLanding(m.board, m.card.getAttribute('data-key'), target.cell.getAttribute('data-key'));
    });

    var all = menuItems(panel);
    var first = focusIndex < 0 ? all[all.length + focusIndex] : all[focusIndex];
    if (first) first.focus();
  }

  /* ---- Add card ----
     The region is the app's element, rendered empty; the kit fills it once. A title the user types
     goes out in fdy-board-add; "More…" sends title null, the app's cue to open its full form. The
     kit never makes a card: the app adds one to its state and its render puts it in the cell. */
  function renderAdd(board, region) {
    region.dataset.fdyBoardAddReady = '1';
    var openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'fdy-btn fdy-btn--text fdy-btn--sm fdy-board__add-open';
    openBtn.textContent = textOf(board, 'add', {});
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'fdy-input fdy-board__add-input';
    input.placeholder = textOf(board, 'addPlaceholder', {});
    input.setAttribute('aria-label', textOf(board, 'addPlaceholder', {}));
    input.hidden = true;
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'fdy-btn fdy-btn--text fdy-btn--sm fdy-board__add-more';
    more.textContent = textOf(board, 'addMore', {});
    region.appendChild(openBtn);
    region.appendChild(input);
    region.appendChild(more);

    function emit(title) {
      region.dispatchEvent(new CustomEvent('fdy-board-add', {
        bubbles: true,
        detail: { column: region.getAttribute('data-column'), lane: laneOf(region), title: title }
      }));
    }
    function close(refocus) {
      input.value = '';
      input.hidden = true;
      openBtn.hidden = false;
      if (refocus) openBtn.focus();
    }
    openBtn.addEventListener('click', function () {
      openBtn.hidden = true;
      input.hidden = false;
      input.focus();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        /* An Enter that confirms an IME candidate is not a submit. */
        if (e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        var title = input.value.trim();
        if (title === '') return;
        input.value = '';
        emit(title);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      }
    });
    /* Only when focus leaves the region: a press on More… blurs the input first, and closing then
       would move the button out from under the click. */
    region.addEventListener('focusout', function (e) {
      if (!region.contains(e.relatedTarget) && input.value.trim() === '') close(false);
    });
    more.addEventListener('click', function () { emit(null); });
  }

  function initBoard(board) {
    if (board.dataset.fdyBoardReady === '1') return;
    if (board.closest('[data-fdy-ignore]')) return;
    board.dataset.fdyBoardReady = '1';
    sync(board);
    /* sync() writes data-label on lane cells it names, which calls it back once; that second pass finds
       nothing to change, so the observer settles. Its writes to --fdy-board-cols (a style) are not observed. */
    new MutationObserver(function () { sync(board); }).observe(board, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-limit', 'data-limit-strict', 'data-column', 'data-label', 'data-lane', 'data-lane-locked', 'data-collapsed', 'data-fdy-text-unassigned', 'data-fdy-text-cell-label', 'data-fdy-text-celllabel', 'data-fdy-text-lane-picker', 'data-fdy-text-lanepicker', 'data-fdy-text-collapse', 'data-fdy-text-expand']
    });

    /* One event in columns. Dispatched from inside sortable's, so cancelling it cancels the move in
       the same turn. */
    board.addEventListener('fdy-sort-change', function (e) {
      if (e.defaultPrevented) return;
      var to = e.target;
      if (!to.matches || !to.matches(CELL) || to.closest(BOARD) !== board) return;
      var d = e.detail;
      var from = cellByKey(board, d.fromList);
      if (from === null) return;
      var ev = new CustomEvent('fdy-board-move', {
        bubbles: true,
        cancelable: true,
        detail: {
          key: d.key,
          from: { column: from.getAttribute('data-column'), lane: laneOf(from), index: d.from },
          to: { column: to.getAttribute('data-column'), lane: laneOf(to), index: d.to },
          order: d.order,
          fromOrder: d.fromOrder
        }
      });
      to.dispatchEvent(ev);
      if (ev.defaultPrevented) e.preventDefault();
    });

    /* Board rules, in the capture phase so they run before any listener an app or wrapper adds on
       or above the board, whatever order they were added in: transitions first, then the lane
       lock, then the strict WIP limit. refuse() keeps the first reason. Through sortable's own question, so pointer,
       keyboard, move() and the menu all meet them, and it never touches data-fdy-sort-refuse,
       which stays the app's. */
    board.addEventListener('fdy-sort-check', function (e) {
      var to = e.target;
      if (!to.matches || !to.matches(CELL) || to.closest(BOARD) !== board) return;
      var column = to.getAttribute('data-column');
      var from = cellByKey(board, e.detail.fromList);
      var sameColumn = from !== null && from.getAttribute('data-column') === column;
      var laneMoves = from !== null && laneOf(from) !== laneOf(to);
      if (from !== null && sameColumn && !laneMoves) return;
      if (!sameColumn) {
        /* A source outside this board (a same-group list elsewhere on the page) has no column here,
           so only the limit below applies to it. */
        var fromColumn = from !== null ? from.getAttribute('data-column') : null;
        var allowedTo = fromColumn !== null ? transitionsOf(board) : null;
        if (allowedTo === BROKEN || (allowedTo !== null && Object.prototype.hasOwnProperty.call(allowedTo, fromColumn) && allowedTo[fromColumn].indexOf(column) === -1)) {
          var fromHead = headOf(board, fromColumn), toHead = headOf(board, column);
          var card = cardByKey(board, e.detail.key);
          e.detail.refuse(textOf(board, 'transitionRefused', {
            label: card !== null ? cardLabel(card) : e.detail.key,
            from: fromHead !== null ? columnLabel(fromHead) : (from.getAttribute('data-label') || fromColumn),
            to: toHead !== null ? columnLabel(toHead) : (to.getAttribute('data-label') || column)
          }));
          return;
        }
      }
      if (laneMoves && board.hasAttribute('data-lane-locked')) {
        var moving = cardByKey(board, e.detail.key);
        e.detail.refuse(textOf(board, 'laneLocked', { label: moving !== null ? cardLabel(moving) : e.detail.key }));
        return;
      }
      if (sameColumn) return;
      var head = headOf(board, column);
      if (head === null || !head.hasAttribute('data-limit-strict')) return;
      var limit = limitOf(head);
      if (limit === null) return;
      var count = countOf(board, column);
      if (count >= limit) e.detail.refuse(textOf(board, 'full', { column: columnLabel(head), count: String(count), limit: String(limit) }));
    }, true);

    board.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var trigger = e.target.closest ? e.target.closest(MENU_BUTTON) : null;
      var owner = trigger !== null ? cardOf(board, trigger) : null;
      if (owner === null || (openMenu !== null && openMenu.trigger === trigger)) return;
      e.preventDefault();
      toggleMenu(board, owner, trigger, e.key === 'ArrowDown' ? 0 : -1);
    });

    /* The key of the card that holds focus, never the element: a wrapper re-creates a moved card, and
       a reference would keep the removed subtree alive. */
    board.addEventListener('focusin', function (e) {
      var card = cardOf(board, e.target);
      board._fdyLastFocus = card === null ? null : card.getAttribute('data-key');
    });
    /* Any other gesture on the board ends a pending menu landing: it must not fire out of context. */
    ['pointerdown', 'keydown', 'fdy-sort-change'].forEach(function (type) {
      board.addEventListener(type, function () { clearLanding(board); }, true);
    });

    board.addEventListener('click', function (e) {
      var toggle = e.target.closest ? e.target.closest(COLLAPSE_BUTTON) : null;
      var head = toggle !== null ? toggle.closest(HEAD) : null;
      if (head !== null && own(board)(head)) {
        var asked = !head.hasAttribute('data-collapsed');
        var ask = new CustomEvent('fdy-board-collapse', { bubbles: true, cancelable: true, detail: { column: head.getAttribute('data-column'), collapsed: asked } });
        head.dispatchEvent(ask);
        if (!ask.defaultPrevented) head.toggleAttribute('data-collapsed', asked);
        return;
      }
      var trigger = e.target.closest ? e.target.closest(MENU_BUTTON) : null;
      var owner = trigger !== null ? cardOf(board, trigger) : null;
      if (owner !== null) {
        e.preventDefault();
        toggleMenu(board, owner, trigger, 0);
        return;
      }
      var open = e.target.closest ? e.target.closest(OPEN) : null;
      var card = open !== null ? cardOf(board, open) : null;
      if (card === null) return;
      var cell = card.parentElement;
      card.dispatchEvent(new CustomEvent('fdy-board-open', {
        bubbles: true,
        detail: { key: card.getAttribute('data-key'), column: cell.getAttribute('data-column'), lane: laneOf(cell) }
      }));
    });
  }

  function initAll(context) {
    var root = context || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches(BOARD)) initBoard(root);
    Array.prototype.forEach.call(root.querySelectorAll(BOARD), initBoard);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayBoard = { init: initBoard, initAll: initAll };
})();
