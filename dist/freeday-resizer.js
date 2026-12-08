/* Freeday, pane resizer enhancer (optional, zero-dependency, #150).
 * A drag handle on any edge of a pane, with the shell handle's rules (WAI-ARIA APG window splitter).
 * Auto-inits [data-fdy-resizer].
 *
 * Markup: <div class="fdy-resizer" data-fdy-resizer aria-controls="art" data-fdy-resizer-edge="left"
 *   data-fdy-resizer-var="--art-w" data-fdy-resizer-min="320" data-fdy-resizer-max="720"></div>
 *
 * The handle sits beside the pane it resizes. data-fdy-resizer-edge names the pane edge it sits on:
 * left and right split vertically, top and bottom horizontally. The size is written, in px, as the
 * custom property data-fdy-resizer-var names, on the handle's PARENT, which both the container and the
 * pane can read; the pane's CSS gives the default as the property's fallback. The current size is the
 * pane's border box. The bounds (default 192 and 480, the shell's) are read on every use, so the app
 * can change them without re-init.
 *
 * A drag writes on every move. The arrows of the splitter's axis step 16px, and the pane grows when
 * the handle moves away from it (for `left`, ArrowLeft grows it). Home goes to the minimum, End to the
 * maximum, a double-click removes the property. Enter is left alone. A bubbling `fdy-resize`
 * (detail {size}, null after a reset) reports a size once it settles: each key that changed it, the
 * end of a drag that changed it, a reset that removed a property. Never per pointer move.
 *
 * A handle whose aria-controls names no element, whose edge is not one of the four, or whose property
 * does not start with -- throws a TypeError at init: a handle that silently does nothing is the bug
 * #150 reported. The pane is looked up by its id on every use, so a pane replaced under the same id is
 * the one resized, and a key, a drag or setSize after the pane is gone throws the same TypeError.
 *
 * API: window.FreedayResizer.init(root?) scans root (root included) and throws the TypeError of the
 * first misconfigured handle: it is the explicit call an app or a wrapper makes. initAll(root?) is the
 * same scan for the page-wide callers (the auto-init, useFreeday, FreedayBlazor.initAll): it reports
 * each handle's error through reportError and goes on with the next handle. And
 * setSize(handle, px): a finite number is clamped and written, null removes the property, anything
 * else throws a TypeError. setSize reports nothing. */
(function () {
  'use strict';

  var SIZE_MIN = 192;
  var SIZE_MAX = 480;
  var STEP = 16;
  /* Which axis each edge splits, and the arrow that moves the handle away from the pane. */
  var EDGES = { left: 'vertical', right: 'vertical', top: 'horizontal', bottom: 'horizontal' };
  var GROW = { left: 'ArrowLeft', right: 'ArrowRight', top: 'ArrowUp', bottom: 'ArrowDown' };
  var SHRINK = { left: 'ArrowRight', right: 'ArrowLeft', top: 'ArrowDown', bottom: 'ArrowUp' };

  /* User-facing strings, English by default and overridable per handle with data-fdy-text-<key>,
     like every enhancer string. */
  var TEXT = {
    resize: 'Resize panel'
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

  /* One guard for the public and the per-handle setSize: a stored size is a finite number or null. */
  function assertSize(px) {
    if (px !== null && (typeof px !== 'number' || !isFinite(px))) {
      throw new TypeError('FreedayResizer.setSize: px must be a finite number or null, got ' + String(px));
    }
  }

  /* The pane aria-controls names, looked up on every use: a framework re-render can swap the element
     behind the id, and a pane held from init would then be a detached one measuring 0. */
  function paneOf(handle) {
    var paneId = handle.getAttribute('aria-controls');
    var pane = paneId ? document.getElementById(paneId) : null;
    if (!pane) {
      throw new TypeError('FreedayResizer: aria-controls="' + String(paneId) + '" names no element; it must be the id of the pane the handle resizes.');
    }
    return pane;
  }

  /* The handle's configuration, checked once, before the handle is stamped. */
  function config(handle) {
    paneOf(handle);
    var edge = handle.getAttribute('data-fdy-resizer-edge');
    if (!Object.prototype.hasOwnProperty.call(EDGES, edge)) {
      throw new TypeError('FreedayResizer: data-fdy-resizer-edge must be left, right, top or bottom, got "' + String(edge) + '".');
    }
    var prop = handle.getAttribute('data-fdy-resizer-var');
    if (!prop || prop.indexOf('--') !== 0) {
      throw new TypeError('FreedayResizer: data-fdy-resizer-var must name a custom property starting with --, got "' + String(prop) + '".');
    }
    return { edge: edge, prop: prop, vertical: EDGES[edge] === 'vertical' };
  }

  function initHandle(handle) {
    if (handle.dataset.fdyResizerReady === '1') return;
    if (handle.closest('[data-fdy-ignore]')) return;
    var c = config(handle);
    handle.dataset.fdyResizerReady = '1';
    var parent = handle.parentElement;

    handle.setAttribute('role', 'separator');
    handle.setAttribute('tabindex', '0');
    handle.setAttribute('aria-orientation', c.vertical ? 'vertical' : 'horizontal');
    if (!handle.hasAttribute('aria-label') && !handle.hasAttribute('aria-labelledby')) {
      handle.setAttribute('aria-label', textOf(handle, 'resize'));
    }

    function bound(name, fallback) {
      var n = parseInt(handle.getAttribute('data-fdy-resizer-' + name), 10);
      return n > 0 ? n : fallback;
    }
    function clamp(px) {
      return Math.min(bound('max', SIZE_MAX), Math.max(bound('min', SIZE_MIN), Math.round(px)));
    }
    function size() {
      var r = paneOf(handle).getBoundingClientRect();
      return Math.round(c.vertical ? r.width : r.height);
    }
    function sync() {
      handle.setAttribute('aria-valuemin', String(bound('min', SIZE_MIN)));
      handle.setAttribute('aria-valuemax', String(bound('max', SIZE_MAX)));
      handle.setAttribute('aria-valuenow', String(size()));
    }
    function write(px) {
      if (px === null) parent.style.removeProperty(c.prop);
      else parent.style.setProperty(c.prop, px + 'px');
      sync();
    }
    function report(value) {
      handle.dispatchEvent(new CustomEvent('fdy-resize', { bubbles: true, detail: { size: value } }));
    }
    /* How much the pane grows for a pointer move of (dx, dy): it grows as the handle moves away. */
    function growth(dx, dy) {
      if (c.edge === 'left') return -dx;
      if (c.edge === 'right') return dx;
      if (c.edge === 'top') return -dy;
      return dy;
    }

    /* A drag writes the size on every move and reports once, on release, if it changed. */
    var drag = null;
    handle.addEventListener('pointerdown', function (e) {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      /* The start size is read once here, so a move only does arithmetic. */
      var from = size();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: from, moved: false };
      handle.classList.add('fdy-resizer--resizing');
    });
    handle.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.moved = true;
      var px = clamp(drag.from + growth(e.clientX - drag.x, e.clientY - drag.y));
      parent.style.setProperty(c.prop, px + 'px');
      handle.setAttribute('aria-valuenow', String(px));
    });
    function endDrag() {
      var d = drag;
      drag = null;
      handle.classList.remove('fdy-resizer--resizing');
      if (!d || !d.moved) return;
      var settled = size();
      handle.setAttribute('aria-valuenow', String(settled));
      if (settled !== d.from) report(settled);
    }
    function endOwnDrag(e) { if (drag && e.pointerId === drag.id) endDrag(); }
    handle.addEventListener('pointerup', endOwnDrag);
    handle.addEventListener('pointercancel', endOwnDrag);
    /* Capture can be lost without a pointerup: the handle removed or hidden, or the browser
       releasing it. Without this the handle would stay in --resizing. */
    handle.addEventListener('lostpointercapture', endOwnDrag);

    handle.addEventListener('keydown', function (e) {
      /* Match the key first: size() forces a layout, and Tab should not pay for one. */
      var step;
      if (e.key === GROW[c.edge]) step = STEP;
      else if (e.key === SHRINK[c.edge]) step = -STEP;
      else if (e.key !== 'Home' && e.key !== 'End') return;
      var before = size();
      var next;
      if (step !== undefined) next = before + step;
      else if (e.key === 'Home') next = bound('min', SIZE_MIN);
      else next = bound('max', SIZE_MAX);
      e.preventDefault();
      write(clamp(next));
      var after = size();
      if (after !== before) report(after);
    });
    handle.addEventListener('dblclick', function () {
      var overridden = parent.style.getPropertyValue(c.prop) !== '';
      write(null);
      if (overridden) report(null);
    });

    /* The bounds are read on every use; this keeps their ARIA copy in step when the app changes them. */
    new MutationObserver(sync).observe(handle, { attributes: true, attributeFilter: ['data-fdy-resizer-min', 'data-fdy-resizer-max'] });

    handle._fdyResizer = {
      /* Apply a stored size: null goes back to the stylesheet's default, a number is clamped. */
      setSize: function (px) {
        assertSize(px);
        write(px === null ? null : clamp(px));
      },
    };
    sync();
  }

  /* An uncaught error that does not unwind the caller: useFreeday and FreedayBlazor.initAll run every
     enhancer in one loop, and a throw from this one would leave every enhancer after it unhydrated. */
  function report(err) {
    if (typeof window.reportError === 'function') window.reportError(err);
    else setTimeout(function () { throw err; }, 0);
  }

  function handlesIn(context) {
    var ctx = context || document;
    var handles = Array.prototype.slice.call(ctx.querySelectorAll('[data-fdy-resizer]'));
    /* root included: querySelectorAll never matches its own root, and a framework ref often sits ON
       the handle. */
    if (ctx.matches && ctx.matches('[data-fdy-resizer]')) handles.unshift(ctx);
    return handles;
  }

  /* The explicit call: throws the TypeError of the first misconfigured handle. */
  function init(context) {
    handlesIn(context).forEach(initHandle);
  }

  /* The page-wide scan: a bad handle is reported and the scan goes on. */
  function initAll(context) {
    handlesIn(context).forEach(function (handle) {
      try { initHandle(handle); } catch (err) { report(err); }
    });
  }

  window.FreedayResizer = {
    init: init,
    initAll: initAll,
    /* The pane size in px, or null for the stylesheet's default. An un-initialised handle is a
       no-op, as FreedayAppShell.setWidth is for a root: a host may race the enhancer on first render. */
    setSize: function (handle, px) {
      assertSize(px);
      if (handle && handle._fdyResizer) handle._fdyResizer.setSize(px);
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { initAll(); });
  } else {
    initAll();
  }
})();
