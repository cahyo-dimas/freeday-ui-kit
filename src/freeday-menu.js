/* Freeday, menu enhancer (optional, zero-dependency).
 * Menu-button pattern (WAI-ARIA APG): a trigger with aria-haspopup="menu" toggles a role="menu"
 * popup. Items are role="menuitem", "menuitemradio" or "menuitemcheckbox" buttons (#148). A
 * role="group" list inside the menu holds one radio set; outside any group the menu's radios are
 * one set. Also powers the split button (main action + attached caret toggle). Auto-inits
 * [data-fdy-menu].
 *
 * Markup: <div data-fdy-menu><button aria-haspopup="menu" aria-expanded="false">…</button>
 *   <ul class="fdy-menu" role="menu" hidden><li role="none">
 *     <button class="fdy-menu__item" role="menuitem">…</button></li>…</ul></div>
 * Keyboard: on the trigger ArrowDown, Enter and Space open on the first item and ArrowUp on the
 * last, and Escape closes an open menu; in the menu the arrows, Home and End move, Escape closes,
 * Tab closes. An action or a radio closes the menu; a checkbox flips and keeps it open.
 *
 * Every request is a cancelable event dispatched on the root BEFORE anything changes, the kit's
 * app-owns-the-state pattern (the popover's): `fdy-menu-open` and `fdy-menu-close` (detail.reason:
 * trigger, key, escape, tab, outside, select) and `fdy-menu-select` (detail {item, role}). The typed
 * wrappers cancel them all, except a close for `tab` which the enhancer applies so focus leaves
 * naturally, and apply the app's answer through FreedayMenu.open/close, which dispatch nothing. Focus on close has one rule: if it is inside the menu, it goes back to the
 * trigger.
 */
(function () {
  'use strict';

  var ITEM = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';

  function request(root, type, detail) {
    return root.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail: detail }));
  }

  /* Read on every use: an app can render the items after init. */
  function menuItems(menu) {
    return Array.prototype.filter.call(menu.querySelectorAll(ITEM), function (i) { return !i.disabled && !i.hidden; });
  }

  /* Attached on first use: freeday-popover.js loads after this file in freeday.js. `.fdy-menu--end`
     is the kit's spelling for "line the right edges up", and the top layer drops the stylesheet's
     left:auto;right:0, so openMenu() re-reads it into opts.align before every show. */
  function popOf(s) {
    if (s.pop === null && window.FreedayPopover) s.pop = window.FreedayPopover.attach(s.menu, s.trigger, s.opts);
    return s.pop;
  }

  function focusAt(s, index) {
    var its = menuItems(s.menu);
    if (!its.length) return;
    its[(index + its.length) % its.length].focus();
  }

  /* A radio's set: the radios of its own role="group", or, outside any group, the menu's ungrouped radios. */
  function radioSet(menu, item) {
    var groupOf = function (el) {
      var g = el.closest('[role="group"]');
      return g && menu.contains(g) ? g : null;
    };
    var own = groupOf(item);
    return Array.prototype.filter.call(menu.querySelectorAll('[role="menuitemradio"]'), function (r) { return groupOf(r) === own; });
  }

  function hideMenu(root) {
    var s = root._fdyMenu;
    if (!s || s.menu.hidden) return;
    var p = popOf(s);
    if (p) p.hide(); else s.menu.hidden = true;
    s.trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', s.onDocClick, true);
  }

  function closeMenu(root) {
    var s = root._fdyMenu;
    if (!s || s.menu.hidden) return;
    var hadFocus = s.menu.contains(document.activeElement);
    hideMenu(root);
    if (hadFocus) s.trigger.focus();
  }

  /* Opens on the item a key asked for (s.pending: 0 the first, -1 the last), also when that key's
     request was refused and the host opens later through FreedayMenu.open. */
  function openMenu(root) {
    var s = root._fdyMenu;
    if (!s || !s.menu.hidden) return;
    Array.prototype.forEach.call(s.menu.querySelectorAll(ITEM), function (i) { i.setAttribute('tabindex', '-1'); });
    s.opts.align = s.menu.classList.contains('fdy-menu--end') ? 'end' : 'start';
    var p = popOf(s);
    if (p) p.show(); else s.menu.hidden = false;
    s.trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('click', s.onDocClick, true);
    focusAt(s, s.pending);
    s.pending = 0;
  }

  /* data-fdy-ignore stops auto-hydration (initMenu, so initAll) only; an explicit init/open binds the
     root anyway, without stamping the ready flag. Returns whether the root has a menu to drive. */
  function bindMenu(root) {
    if (root._fdyMenu) return true;
    var trigger = root.querySelector('[aria-haspopup="menu"]');
    var menu = root.querySelector('.fdy-menu, [role="menu"]');
    if (!trigger || !menu) return false;
    Array.prototype.forEach.call(menu.querySelectorAll(ITEM), function (i) { i.setAttribute('tabindex', '-1'); });
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    var s = { trigger: trigger, menu: menu, opts: { matchWidth: false, align: 'start' }, pop: null, pending: 0 };
    /* A click outside the root (trigger and menu together; the menu is a DOM child even in the top
       layer). A root that left the DOM while open drops its own listener on the next click. */
    s.onDocClick = function (e) {
      if (!document.documentElement.contains(root)) {
        hideMenu(root);
        return;
      }
      if (root.contains(e.target)) return;
      if (request(root, 'fdy-menu-close', { reason: 'outside' })) closeMenu(root);
    };
    root._fdyMenu = s;

    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      s.pending = 0;
      if (menu.hidden) {
        if (request(root, 'fdy-menu-open', { reason: 'trigger' })) openMenu(root);
      } else if (request(root, 'fdy-menu-close', { reason: 'trigger' })) {
        closeMenu(root);
      }
    });

    trigger.addEventListener('keydown', function (e) {
      /* The trigger keeps focus on a menu with no enabled item, so Escape has to work here too. */
      if (e.key === 'Escape') {
        if (menu.hidden) return;
        e.preventDefault();
        if (request(root, 'fdy-menu-close', { reason: 'escape' })) closeMenu(root);
        return;
      }
      var at = e.key === 'ArrowUp' ? -1 : (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') ? 0 : null;
      if (at === null) return;
      e.preventDefault();
      if (!menu.hidden) {
        focusAt(s, at);
        return;
      }
      s.pending = at;
      if (request(root, 'fdy-menu-open', { reason: 'key' })) openMenu(root);
    });

    /* A raw menu can nest in an item of another one: its events bubble here, and each root
       answers only for the items and keys of its own subtree. */
    var isOwn = function (el) { return el.closest('[data-fdy-menu]') === root; };

    menu.addEventListener('keydown', function (e) {
      if (!isOwn(e.target)) return;
      var its = menuItems(menu);
      var cur = its.indexOf(document.activeElement);
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); focusAt(s, cur + 1); break;
        case 'ArrowUp': e.preventDefault(); focusAt(s, cur - 1); break;
        case 'Home': e.preventDefault(); focusAt(s, 0); break;
        case 'End': e.preventDefault(); focusAt(s, its.length - 1); break;
        case 'Escape':
          e.preventDefault();
          if (request(root, 'fdy-menu-close', { reason: 'escape' })) closeMenu(root);
          break;
        case 'Tab':
          /* Hide without moving focus: the browser's own Tab then leaves from the item, so
             Shift+Tab lands on the trigger and Tab on whatever follows the menu. */
          if (request(root, 'fdy-menu-close', { reason: 'tab' })) hideMenu(root);
          break;
        default: break;
      }
    });

    menu.addEventListener('click', function (e) {
      var item = e.target.closest(ITEM);
      /* aria-disabled keeps an item focusable (APG) but it must not act. */
      if (!item || !isOwn(item) || item.disabled || item.getAttribute('aria-disabled') === 'true' || !menu.contains(item)) return;
      var role = item.getAttribute('role');
      if (!request(root, 'fdy-menu-select', { item: item, role: role })) return;
      /* A checkbox stays open so several can be flipped in one visit (APG). */
      if (role === 'menuitemcheckbox') {
        item.setAttribute('aria-checked', String(item.getAttribute('aria-checked') !== 'true'));
        item.focus();
        return;
      }
      if (role === 'menuitemradio') {
        radioSet(menu, item).forEach(function (r) { r.setAttribute('aria-checked', String(r === item)); });
      }
      if (request(root, 'fdy-menu-close', { reason: 'select' })) closeMenu(root);
    });
    return true;
  }

  function initMenu(wrap) {
    if (wrap.dataset.fdyMenuReady === '1') return;
    if (wrap.closest('[data-fdy-ignore]')) return;
    if (bindMenu(wrap)) wrap.dataset.fdyMenuReady = '1';
  }

  function initAll(ctx) {
    var root = ctx || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches('[data-fdy-menu]')) initMenu(root);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fdy-menu]'), initMenu);
  }

  /* Explicit init: binds the root even inside a data-fdy-ignore subtree, and stamps the ready flag
     only outside one, so a working menu never trips the "never enhanced" warning. */
  function init(root) {
    if (!bindMenu(root)) return false;
    if (!root.closest('[data-fdy-ignore]')) root.dataset.fdyMenuReady = '1';
    return true;
  }

  function open(root) {
    if (!init(root)) throw new TypeError('FreedayMenu.open: [data-fdy-menu] needs one [aria-haspopup="menu"] trigger and one .fdy-menu or [role="menu"] list');
    openMenu(root);
  }
  function close(root) { closeMenu(root); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayMenu = { init: init, initAll: initAll, open: open, close: close };
})();
