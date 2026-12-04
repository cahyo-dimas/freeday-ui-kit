/* Freeday, popover positioning helper (optional, zero-dependency).
 * Lifts a dropdown panel into the top layer via the native Popover API so it escapes ANY
 * ancestor overflow clip (a .fdy-card with overflow:hidden, an app-shell main with
 * overflow:auto, …), then positions it `fixed` against its trigger, flipping above when
 * there is no room below, and matching the trigger width. The panel stays a DOM child of its
 * component, so focus, outside-click (.closest), and ARIA relationships keep working unchanged.
 *
 * Used by the select/combo, datepicker, timepicker, cascade, autocomplete and menu enhancers;
 * the freeday/vue adapter ships an equivalent `usePopover` composable.
 *
 * attach(panel, trigger, opts) -> { show(), hide() }, where opts is { matchWidth, align } and
 * both are described on place() below. show()/hide() also toggle the panel's [hidden]
 * attribute so callers keep using `!panel.hidden` for open-state and the `:not([hidden])`
 * entrance animation still fires. On browsers without the Popover API it degrades to that
 * [hidden] toggle over the panel's existing absolute-positioned CSS (clipped, but functional).
 *
 * It also drives the popover panel: `[data-fdy-popover]` (see below and COMPONENTS.md, Popover).
 */
(function () {
  'use strict';

  var GAP = 4; // ~ --space-1, breathing room between trigger and panel
  var supported = typeof HTMLElement !== 'undefined'
    && typeof HTMLElement.prototype.showPopover === 'function';

  // Position `panel` (already shown, so it has a measurable box) against `trigger`'s rect.
  // opts is the object attach() takes, and both keys are optional:
  //   matchWidth  (default true) floors the panel to the trigger width, right for input-shaped
  //               dropdowns (combo/cascade/date/time), skipped for menus that keep their own min-width.
  //   align       'start' (default) lines the panel's LEFT edge up with the trigger's left edge;
  //               'end' lines its RIGHT edge up with the trigger's right edge, which is what a
  //               control parked in a right-hand gutter needs. The panel is kept inside the
  //               viewport either way, so 'end' near the left edge slides right instead of
  //               hanging off it. freeday-menu.js reads it off `.fdy-menu--end`.
  function place(panel, trigger, opts) {
    var o = opts || {};
    /* Take the panel out of the flow BEFORE measuring anything, because until this runs the panel
     * is still `position:absolute` with `top:calc(100% + …)` from its component's stylesheet. An
     * author rule outranks the popover UA style, and in the top layer that `100%` resolves against
     * the viewport, so a panel that has just been shown sits one viewport height down the page and
     * drags the document's scrollable overflow with it. Where scrollbars take layout space (every
     * Windows and Linux browser; macOS overlay scrollbars hide it completely) the document gains a
     * classic scrollbar for the duration, documentElement.clientWidth drops by its width, and the
     * page relays out 15px narrower. A trigger rect read in that instant is a rect from a layout
     * that is about to be undone by the next three lines: measured 961 instead of 976 for an avatar
     * in a 24px gutter, so the menu landed a scrollbar's width to the left of it. */
    panel.style.position = 'fixed';
    panel.style.margin = '0';
    panel.style.inset = 'auto';                 // clear the UA popover centering
    var r = trigger.getBoundingClientRect();
    if (o.matchWidth !== false) panel.style.minWidth = r.width + 'px'; // at least as wide as the trigger
    var ph = panel.offsetHeight, pw = panel.offsetWidth;
    var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    var below = vh - r.bottom - GAP, above = r.top - GAP;
    // Prefer below; flip above only when it doesn't fit below and above has more room.
    var top = (ph <= below || below >= above) ? (r.bottom + GAP) : Math.max(GAP, r.top - GAP - ph);
    var left = (o.align === 'end') ? (r.right - pw) : r.left;
    /* Clamped on BOTH sides, and that is not belt-and-braces: the first line is what keeps a
       start-aligned panel on screen, the second is what keeps an end-aligned one on screen when
       the panel is wider than the room to the left of its trigger. Keeping only one of them
       trades an overflow on one edge for an overflow on the other. */
    if (left + pw > vw - GAP) left = vw - GAP - pw;
    if (left < GAP) left = GAP;
    panel.style.top = Math.round(top) + 'px';
    panel.style.left = Math.round(left) + 'px';
  }

  function attach(panel, trigger, opts) {
    if (supported) panel.setAttribute('popover', 'manual');
    function reposition() { if (supported && panel.matches(':popover-open')) place(panel, trigger, opts); }
    return {
      show: function () {
        panel.hidden = false;
        if (supported) {
          if (!panel.matches(':popover-open')) panel.showPopover();
          place(panel, trigger, opts);
          window.addEventListener('scroll', reposition, true); // capture: any scrolling ancestor
          window.addEventListener('resize', reposition);
        }
      },
      hide: function () {
        if (supported) {
          window.removeEventListener('scroll', reposition, true);
          window.removeEventListener('resize', reposition);
          if (panel.matches(':popover-open')) panel.hidePopover();
        }
        panel.hidden = true;
      }
    };
  }

  /* --- The popover panel (#129) -------------------------------------------------------------
   * A non-modal dialog opened from a button: `[data-fdy-popover]` holds one trigger
   * (`[aria-haspopup="dialog"]`) and one `.fdy-popover` panel. The panel stays open while the user
   * changes choices inside it. Every request to open or close is a cancelable event dispatched on
   * the root BEFORE anything changes (`fdy-popover-open`, `fdy-popover-close`, detail.reason), the
   * kit's app-owns-the-state pattern; the typed wrappers cancel them all and apply the app's answer
   * through open()/close(), which dispatch nothing. Focus on close has one rule: if it is inside the
   * panel, it goes back to the trigger; otherwise it is left where the user put it. */
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var openRoot = null;
  var panelSeq = 0;

  function request(root, type, reason) {
    return root.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail: { reason: reason } }));
  }

  function hidePanel(root) {
    var s = root._fdyPopover;
    if (!s || s.panel.hidden) return;
    s.ctl.hide();
    s.trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', s.onDocDown, true);
    document.removeEventListener('keydown', s.onDocKey);
    if (openRoot === root) openRoot = null;
  }

  function closePanel(root) {
    var s = root._fdyPopover;
    if (!s || s.panel.hidden) return;
    var hadFocus = s.panel.contains(document.activeElement);
    hidePanel(root);
    if (hadFocus) s.trigger.focus();
  }

  function openPanel(root) {
    var s = root._fdyPopover;
    if (!s || !s.panel.hidden) return;
    if (openRoot !== null && openRoot !== root) {
      var other = openRoot;
      if (!document.documentElement.contains(other)) openRoot = null;
      else if (request(other, 'fdy-popover-close', 'other-opened')) closePanel(other);
    }
    s.opts.align = s.panel.classList.contains('fdy-popover--end') ? 'end' : 'start';
    s.ctl.show();
    s.trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', s.onDocDown, true);
    document.addEventListener('keydown', s.onDocKey);
    openRoot = root;
    var first = s.panel.querySelector(FOCUSABLE);
    if (first) {
      first.focus();
      if (document.activeElement === first) return;
    }
    s.panel.setAttribute('tabindex', '-1');
    s.panel.focus();
  }

  /* data-fdy-ignore stops auto-hydration (initPanel, so initAll) only; an explicit init/open binds
     the root anyway, without stamping the ready flag. Returns whether the root has a panel to drive. */
  function bindPanel(root) {
    if (root._fdyPopover) return true;
    var trigger = root.querySelector('[aria-haspopup="dialog"]');
    var panel = root.querySelector('.fdy-popover');
    if (!trigger || !panel) return false;
    if (!panel.id) panel.id = 'fdy-popover-' + (++panelSeq);
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    var opts = { matchWidth: false, align: 'start' };
    var s = { trigger: trigger, panel: panel, opts: opts, ctl: attach(panel, trigger, opts) };
    /* A press outside the root (trigger and panel together, the panel is a DOM child even in the top
       layer). A root that left the DOM while open drops its own listener on the next press. */
    s.onDocDown = function (e) {
      if (!document.documentElement.contains(root)) {
        hidePanel(root);
        return;
      }
      if (root.contains(e.target)) return;
      if (request(root, 'fdy-popover-close', 'outside')) hidePanel(root);
    };
    /* Escape is decided on the document, in the bubble phase, after the page's own handlers: a typed
       React control inside the panel handles Escape on React's root container, above this root. A
       control that already handled it (an open combo, datepicker or menu) keeps it; otherwise it
       closes the popover and, being prevented, leaves an enclosing modal <dialog> open. */
    s.onDocKey = function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented || panel.hidden) return;
      if (!root.contains(e.target)) return;
      e.preventDefault();
      if (request(root, 'fdy-popover-close', 'escape')) closePanel(root);
    };
    root._fdyPopover = s;

    trigger.addEventListener('click', function () {
      if (panel.hidden) { if (request(root, 'fdy-popover-open', 'trigger')) openPanel(root); }
      else if (request(root, 'fdy-popover-close', 'trigger')) closePanel(root);
    });
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fdy-popover-close]');
      if (!b || !panel.contains(b)) return;
      if (request(root, 'fdy-popover-close', 'close-button')) closePanel(root);
    });
    /* Focus leaving the root. No relatedTarget is ignored: a pointer press is the outside rule's,
       and Safari on macOS does not focus a clicked button, so treating it as leaving would close the
       panel and let the same click reopen it. */
    root.addEventListener('focusout', function (e) {
      if (panel.hidden) return;
      var to = e.relatedTarget;
      if (to === null || root.contains(to)) return;
      if (request(root, 'fdy-popover-close', 'tab')) closePanel(root);
    });
    return true;
  }

  function initPanel(root) {
    if (root.dataset.fdyPopoverReady === '1') return;
    if (root.closest('[data-fdy-ignore]')) return;
    if (bindPanel(root)) root.dataset.fdyPopoverReady = '1';
  }

  function initAll(ctx) {
    var root = ctx || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON the widget. */
    if (root.matches && root.matches('[data-fdy-popover]')) initPanel(root);
    Array.prototype.forEach.call(root.querySelectorAll('[data-fdy-popover]'), initPanel);
  }

  /* Explicit init: binds the root even inside a data-fdy-ignore subtree, and stamps the ready flag
     only outside one, so a working popover never trips the "never enhanced" warning. */
  function init(root) {
    if (!bindPanel(root)) return false;
    if (!root.closest('[data-fdy-ignore]')) root.dataset.fdyPopoverReady = '1';
    return true;
  }

  function open(root) {
    if (!init(root)) throw new TypeError('FreedayPopover.open: [data-fdy-popover] needs one [aria-haspopup="dialog"] trigger and one .fdy-popover panel');
    openPanel(root);
  }
  function close(root) { closePanel(root); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }

  window.FreedayPopover = {
    attach: attach, place: place, supported: supported,
    init: init, initAll: initAll, open: open, close: close
  };
})();
