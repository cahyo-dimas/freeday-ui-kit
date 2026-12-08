/* Freeday, app shell enhancer (optional, zero-dependency).
 * Opt in with <div class="fdy-app" data-fdy-app>; the markup is otherwise unchanged.
 *
 * The shell has always shipped the state classes and no behaviour, which left every consumer to
 * assemble the toggle, Escape, focus trap, focus restore and `inert` themselves, and the two
 * hand-rolled copies in this repo's own docs already disagreed about which of those exist. Below
 * 721px the sidebar is an OVERLAY (app-shell.css: position:fixed + translateX(-100%)), so it needs
 * the same treatment a modal drawer gets; at or above 721px it is a column that merely collapses.
 *
 * One rule covers both a hidden nav and a hidden page:
 *   - `__sidebar` is inert whenever the nav is NOT visible. Off-canvas and collapsed panels stay in
 *     the tab order otherwise, translateX(-100%) and width:0 hide a thing from the eye, not from
 *     the keyboard, which is how a nav nobody can see still swallows Tab.
 *   - `__content` is inert only while the nav is an OPEN OVERLAY, so Tab cannot wander behind the
 *     backdrop.
 *
 * Emits a bubbling `fdy-app-nav` CustomEvent (detail {visible}) whenever the nav's visibility
 * changes, and takes `FreedayAppShell.setVisible(root, visible)` from outside. Those two exist for
 * the same reason the other enhancers have them: a host that keeps its own state, the Blazor
 * wrapper binding @bind-NavOpen, an app persisting the collapsed preference, has to be able to
 * hear the change and to drive it, without owning the behaviour twice.
 *
 * Toggles are `.fdy-app__navtoggle` and every `[data-fdy-app-toggle]` that belongs to this shell,
 * handled by one click listener on the root (#146). Only `__sidebar` is required, so a shell with
 * no topbar can put its toggle in a chat header, and a toggle rendered after init gets its ARIA
 * state on arrival.
 *
 * data-fdy-app-resizable adds a drag handle on the sidebar's edge (#146): a `.fdy-app__resizer`
 * with role="separator", inserted after the sidebar unless the markup already has one, which is
 * adopted as written. Pointer, ArrowLeft/ArrowRight (16px), Home/End (the bounds) and a
 * double-click (the stylesheet's default) resize the sidebar between data-fdy-app-sidebar-min and
 * data-fdy-app-sidebar-max (192 and 480 by default). The width goes on the root as
 * --fdy-app-sidebar-w and is reported as a bubbling `fdy-app-resize` (detail {width}, null after a
 * reset) when it settles: each key, each reset, the end of a drag. The app stores it and gives it
 * back with FreedayAppShell.setWidth(root, px).
 * FreedayAppShell.init(root) for late-mounted markup.
 */
(function () {
  'use strict';

  /* Must match app-shell.css, which switches at (min-width:721px) / (max-width:720px). */
  var WIDE = '(min-width: 721px)';

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),'
    + ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /* Every nav toggle: the topbar's own button and any button the app marks. */
  var TOGGLE = '.fdy-app__navtoggle, [data-fdy-app-toggle]';
  /* The resize handle, a direct child of the root. */
  var RESIZER = '.fdy-app__resizer';
  /* What can mount after init and needs its ARIA state on arrival. */
  var LATE = TOGGLE + ',' + RESIZER;
  var sidebarSeq = 0;

  /* The sidebar's width range in px when the root sets none, and how far one arrow key moves it.
     The adapters' core (adapters/core/app-shell.js) holds the same three numbers. */
  var SIDEBAR_MIN = 192;
  var SIDEBAR_MAX = 480;
  var STEP = 16;

  /* User-facing strings, English by default and overridable per shell with data-fdy-text-<key>,
     like every enhancer string. */
  var TEXT = {
    resize: 'Resize navigation'
  };
  /* HTML lowercases attribute names, so the key is kebab-cased for the lookup; the run-together
     spelling still resolves. */
  function textAttr(root, key) {
    if (!root || !root.getAttribute) return null;
    var kebab = root.getAttribute('data-fdy-text-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    return kebab != null && kebab !== '' ? kebab : root.getAttribute('data-fdy-text-' + key);
  }
  function textOf(root, key) {
    var custom = textAttr(root, key);
    return custom != null && custom !== '' ? custom : TEXT[key];
  }

  /* getClientRects(), not offsetParent: an overlay sidebar is position:fixed, and a fixed element
     reports no offsetParent at all, filtering on it would call every nav item invisible. */
  function focusables(root) {
    return Array.prototype.filter.call(root.querySelectorAll(FOCUSABLE), function (el) {
      return el.getClientRects().length > 0;
    });
  }

  function setInert(el, on) {
    if (!el) return;
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }

  /* One guard for the public and the per-instance setWidth: a stored width is a finite number or null. */
  function assertWidth(px) {
    if (px !== null && (typeof px !== 'number' || !isFinite(px))) {
      throw new TypeError('FreedayAppShell.setWidth: px must be a finite number or null, got ' + String(px));
    }
  }

  function initShell(app) {
    if (app.dataset.fdyAppShellReady === '1') return;
    if (app.closest('[data-fdy-ignore]')) return;
    app.dataset.fdyAppShellReady = '1';

    var sidebar = app.querySelector('.fdy-app__sidebar');
    if (!sidebar) return;
    var content = app.querySelector('.fdy-app__content');
    var backdrop = app.querySelector('.fdy-app__backdrop');
    /* aria-controls needs an id to point at. */
    if (!sidebar.id) sidebar.id = 'fdy-app-sidebar-' + (++sidebarSeq);

    /* A resizable shell without a handle in its markup gets one, labelled from TEXT. */
    if (app.hasAttribute('data-fdy-app-resizable') && !app.querySelector(':scope > ' + RESIZER)) {
      var handle = document.createElement('div');
      handle.className = 'fdy-app__resizer';
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('tabindex', '0');
      handle.setAttribute('aria-label', textOf(app, 'resize'));
      sidebar.insertAdjacentElement('afterend', handle);
    }

    var mqWide = window.matchMedia(WIDE);
    var restoreTo = null;
    var lastVisible = null;

    function isOverlayOpen() { return app.classList.contains('fdy-app--nav-open'); }
    function isCollapsed() { return app.classList.contains('fdy-app--nav-collapsed'); }
    /* Whether the nav FLOATS. Two ways to be true, and only one of them is the viewport: below the
       breakpoint it is off-canvas by definition, and above it `--nav-overlay` says the app chose to
       float a nav that could have been a column. Everything downstream — which class means visible,
       what the toggle does, whether the content goes inert — asks this instead of the media query,
       so overlay mode reuses the drawer's whole code path rather than growing a second one. */
    function isOverlayMode() { return !mqWide.matches || app.classList.contains('fdy-app--nav-overlay'); }
    function navVisible() { return isOverlayMode() ? isOverlayOpen() : !isCollapsed(); }

    /* This shell's toggles. A shell nested inside it (the docs page embeds one) keeps its own. */
    function toggles() {
      return Array.prototype.filter.call(app.querySelectorAll(TOGGLE), function (el) {
        return el.closest('.fdy-app') === app;
      });
    }

    /* Where focus goes when the control that opened the panel is gone: the first toggle a reader
       can see, then the page. */
    function fallbackFocus() {
      var shown = toggles().filter(function (el) { return el.getClientRects().length > 0; });
      return shown.length > 0 ? shown[0] : app.querySelector('#main');
    }

    function resizer() { return app.querySelector(':scope > ' + RESIZER); }
    /* The bounds, read on every use so a host can change them without re-init. */
    function bound(name, fallback) {
      var n = parseInt(app.getAttribute('data-fdy-app-sidebar-' + name), 10);
      return n > 0 ? n : fallback;
    }
    function clamp(px) {
      return Math.min(bound('max', SIDEBAR_MAX), Math.max(bound('min', SIDEBAR_MIN), Math.round(px)));
    }
    /* The width the stylesheet resolves now, from a probe. The sidebar's own box is 0 wide while
       collapsed and mid-transition after a key press. 15.5rem matches app-shell.css. */
    function currentWidth() {
      var probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--fdy-app-sidebar-w,15.5rem)';
      app.appendChild(probe);
      var w = Math.round(probe.getBoundingClientRect().width);
      app.removeChild(probe);
      return w;
    }
    function syncResizer() {
      var r = resizer();
      if (!r) return;
      r.setAttribute('aria-controls', sidebar.id);
      r.setAttribute('aria-valuemin', String(bound('min', SIDEBAR_MIN)));
      r.setAttribute('aria-valuemax', String(bound('max', SIDEBAR_MAX)));
      r.setAttribute('aria-valuenow', String(currentWidth()));
      /* Nothing to resize while the nav floats or is hidden. */
      var hide = isOverlayMode() || !navVisible();
      /* A hidden element cannot keep focus, so hand it to the shell's usual fallback first. */
      var lostFocus = hide && !r.hidden && document.activeElement === r;
      r.hidden = hide;
      if (lostFocus) {
        var target = fallbackFocus();
        if (target) target.focus();
      }
    }
    function writeWidth(px) {
      if (px === null) app.style.removeProperty('--fdy-app-sidebar-w');
      else app.style.setProperty('--fdy-app-sidebar-w', px + 'px');
      syncResizer();
    }
    /* Reported when the width settles, never per pointer move: a Blazor Server host would pay a
       round trip for every move, and its echo would fight the pointer. */
    function report(width) {
      app.dispatchEvent(new CustomEvent('fdy-app-resize', { bubbles: true, detail: { width: width } }));
    }

    /* aria-expanded answers "is the nav showing?" in BOTH modes, the two state classes are the
       kit's business, not the reader's. */
    function sync() {
      var visible = navVisible();
      toggles().forEach(function (el) {
        el.setAttribute('aria-expanded', String(visible));
        el.setAttribute('aria-controls', sidebar.id);
      });
      setInert(sidebar, !visible);
      setInert(content, isOverlayMode() && visible);
      syncResizer();
      /* Announce only real changes. The first sync() runs at init to describe the state the markup
         arrived in, which is not something a host asked for and must not look like one. */
      if (lastVisible !== null && visible !== lastVisible) {
        app.dispatchEvent(new CustomEvent('fdy-app-nav', { bubbles: true, detail: { visible: visible } }));
      }
      lastVisible = visible;
    }

    function open() {
      if (isOverlayOpen()) return;
      restoreTo = document.activeElement;
      app.classList.add('fdy-app--nav-open');
      sync();
      var first = focusables(sidebar)[0];
      if (first) {
        first.focus();
      } else {
        sidebar.setAttribute('tabindex', '-1');
        sidebar.focus();
      }
    }

    /* restoreFocus is false when the viewport closed it rather than the user, a resize must not
       yank focus out from under whatever the reader was doing. */
    function close(restoreFocus) {
      if (!isOverlayOpen()) return;
      app.classList.remove('fdy-app--nav-open');
      sync();
      if (restoreFocus === false) return;
      /* Back to the control that opened it. document.body is where a keyboard user gets stranded,
         so anything that is gone, detached or the body itself falls back to a visible toggle, then
         to #main. */
      var target = (restoreTo && restoreTo !== document.body && document.contains(restoreTo))
        ? restoreTo : fallbackFocus();
      if (target && typeof target.focus === 'function') target.focus();
    }

    function toggleNav() {
      if (!isOverlayMode()) {
        app.classList.toggle('fdy-app--nav-collapsed');
        sync();
      } else if (isOverlayOpen()) {
        close();
      } else {
        open();
      }
    }

    /* One listener for every toggle, a toggle rendered after init included. */
    app.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest(TOGGLE) : null;
      if (el && el.closest('.fdy-app') === app) toggleNav();
    });

    /* The handle, delegated like the toggles so an adopted or late handle needs no binding. A drag
       writes the width on every move and reports once, on release. */
    var drag = null;
    app.addEventListener('pointerdown', function (e) {
      var r = resizer();
      if (drag || !r || !r.contains(e.target) || e.button !== 0) return;
      e.preventDefault();
      r.setPointerCapture(e.pointerId);
      /* The start width is read once here, so a move only does arithmetic. */
      var w = currentWidth();
      drag = { id: e.pointerId, x: e.clientX, w: w, from: w, moved: false };
      app.classList.add('fdy-app--resizing');
    });
    app.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.moved = true;
      /* Only the width and aria-valuenow change mid-drag, and both are known here: skip
         syncResizer, whose probe would force a layout on every move. */
      var px = clamp(drag.w + e.clientX - drag.x);
      app.style.setProperty('--fdy-app-sidebar-w', px + 'px');
      var r = resizer();
      if (r) r.setAttribute('aria-valuenow', String(px));
    });
    /* Ends the drag and reports once, and only when the width really changed. */
    function endDrag() {
      var d = drag;
      drag = null;
      app.classList.remove('fdy-app--resizing');
      if (!d || !d.moved) return;
      var w = currentWidth();
      if (w !== d.from) report(w);
    }
    function endOwnDrag(e) { if (drag && e.pointerId === drag.id) endDrag(); }
    app.addEventListener('pointerup', endOwnDrag);
    app.addEventListener('pointercancel', endOwnDrag);
    /* Capture can be lost without a pointerup: the handle removed or hidden, or the browser
       releasing it. Without this the root would stay in --resizing and keep following the pointer.
       lostpointercapture does not bubble, so listen in the capture phase on the root. */
    app.addEventListener('lostpointercapture', endOwnDrag, true);
    /* WAI-ARIA APG window splitter: arrows step, Home and End go to the bounds. Enter is left alone:
       the splitter pattern gives it the collapse job, and the toggle already collapses the nav. */
    app.addEventListener('keydown', function (e) {
      var r = resizer();
      if (!r || !r.contains(e.target)) return;
      var next;
      if (e.key === 'ArrowLeft') next = currentWidth() - STEP;
      else if (e.key === 'ArrowRight') next = currentWidth() + STEP;
      else if (e.key === 'Home') next = bound('min', SIDEBAR_MIN);
      else if (e.key === 'End') next = bound('max', SIDEBAR_MAX);
      else return;
      e.preventDefault();
      var before = currentWidth();
      writeWidth(clamp(next));
      var after = currentWidth();
      if (after !== before) report(after);
    });
    app.addEventListener('dblclick', function (e) {
      var r = resizer();
      if (!r || !r.contains(e.target)) return;
      var overridden = app.style.getPropertyValue('--fdy-app-sidebar-w') !== '';
      writeWidth(null);
      if (overridden) report(null);
    });

    if (backdrop) backdrop.addEventListener('click', function () { close(); });

    /* Following a link inside an overlay nav means "take me there", leaving the panel open over
       the page you just asked for is the one thing every hand-rolled copy in this repo disagreed on. */
    sidebar.addEventListener('click', function (e) {
      if (!isOverlayOpen()) return;
      if (e.target.closest && e.target.closest('.fdy-nav__item')) close();
    });

    document.addEventListener('keydown', function (e) {
      if (!isOverlayOpen()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      /* The trap. `inert` on the content stops Tab reaching the page, but without this the focus
         would walk out of the document into the browser's own chrome instead of cycling. */
      var items = focusables(sidebar);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    /* Crossing the breakpoint with the overlay open would otherwise leave --nav-open set and the
       content inert forever: the panel becomes a static column again, and the page it is covering
       can no longer be clicked or read. */
    mqWide.addEventListener('change', function () {
      /* Only when the panel stops floating. In overlay MODE it floats at every width, so widening
         must leave an open panel exactly as it is — closing it there would be the shell overruling
         a reader who never asked for anything. */
      if (mqWide.matches && !isOverlayMode() && isOverlayOpen()) close(false);
      else sync();
    });

    /* A toggle that mounts later, a routed chat header, gets aria-expanded and aria-controls now
       instead of at the next nav change. */
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        for (var j = 0; j < records[i].addedNodes.length; j++) {
          var node = records[i].addedNodes[j];
          if (node.nodeType === 1 && (node.matches(LATE) || node.querySelector(LATE))) {
            sync();
            return;
          }
        }
      }
    }).observe(app, { childList: true, subtree: true });

    sync();

    /* The same handle the other enhancers expose (`_fdyCombo` and friends): a host that binds its
       own state needs to drive this without reaching for the class names the kit reserves. */
    app._fdyAppShell = {
      isVisible: navVisible,
      /* Apply a stored width. null goes back to the stylesheet's default; a number is clamped to the
         bounds, and the clamped value is reported when it differs, so the host's copy follows. */
      setWidth: function (px) {
        assertWidth(px);
        if (px === null) {
          writeWidth(null);
          return;
        }
        var w = clamp(px);
        writeWidth(w);
        if (w !== px) report(w);
      },
      /* Re-read the DOM and reconcile `inert` + `aria-expanded`. Needed when something OUTSIDE the
         enhancer changes what the state classes mean — switching `--nav-overlay` on or off does
         exactly that, because it moves the answer to "is the nav visible?" from `--nav-collapsed`
         to `--nav-open`. Without this a mode switch leaves a visible sidebar marked inert. */
      refresh: sync,
      setVisible: function (visible) {
        if (visible === navVisible()) return;
        if (!isOverlayMode()) {
          app.classList.toggle('fdy-app--nav-collapsed', !visible);
          sync();
        } else if (visible) {
          open();
        } else {
          close();
        }
      },
    };
  }

  function initShells(context) {
    var ctx = context || document;
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON
       the widget. */
    if (ctx.matches && ctx.matches('[data-fdy-app]')) initShell(ctx);
    Array.prototype.forEach.call(ctx.querySelectorAll('[data-fdy-app]'), initShell);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initShells(); });
  } else {
    initShells();
  }

  window.FreedayAppShell = {
    init: initShells,
    initAll: initShells,
    /* Both take the shell root. A missing or un-initialised root is a no-op rather than a throw:
       a host may race the enhancer on first render, and a crash there is worse than a late sync. */
    setVisible: function (root, visible) {
      if (root && root._fdyAppShell) root._fdyAppShell.setVisible(visible === true);
    },
    isVisible: function (root) {
      return !!(root && root._fdyAppShell && root._fdyAppShell.isVisible());
    },
    /* Call after changing `--nav-overlay` from outside; see the note on the handle above. */
    refresh: function (root) {
      if (root && root._fdyAppShell) root._fdyAppShell.refresh();
    },
    /* The sidebar width in px, or null for the stylesheet's default (#146). */
    setWidth: function (root, px) {
      assertWidth(px);
      if (root && root._fdyAppShell) root._fdyAppShell.setWidth(px);
    },
  };
})();
