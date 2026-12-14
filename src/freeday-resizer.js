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
 * The same rules drive the shell's sidebar handle, through the internal FreedayResizer.bindHandle.
 *
 * WCAG 2.5.7: a click or a tap without a move (3px or less) lifts the handle (data-lifted, focus,
 * announced in a polite live region), and the next primary press places the edge at the pointer;
 * the press is swallowed and its click stopped. A press back on the handle, Escape, or focus leaving
 * cancels. A mouse moves the edge live while lifted. The three sentences are data-fdy-text-resize-lifted,
 * -resize-placed ({px}) and -resize-cancelled on the handle.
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
  /* How far a press may travel and still be a click that lifts, not a drag: a finger jitters. */
  var SLOP = 3;
  /* Which axis each edge splits, and the arrow that moves the handle away from the pane. */
  var EDGES = { left: 'vertical', right: 'vertical', top: 'horizontal', bottom: 'horizontal' };
  var GROW = { left: 'ArrowLeft', right: 'ArrowRight', top: 'ArrowUp', bottom: 'ArrowDown' };
  var SHRINK = { left: 'ArrowRight', right: 'ArrowLeft', top: 'ArrowDown', bottom: 'ArrowUp' };

  /* User-facing strings, English by default and overridable per handle with data-fdy-text-<key>,
     like every enhancer string. */
  var TEXT = {
    resize: 'Resize panel',
    resizeLifted: 'Click where the edge should go, or press Escape to cancel.',
    resizePlaced: 'Size {px} pixels.',
    resizeCancelled: 'Resize cancelled.'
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

  /* The live region a handle speaks through: one per host, the open dialog the handle sits in or
     <body>, as freeday-sortable.js does it. */
  function announce(message, near) {
    var host = near.closest('dialog[open]') || document.body;
    var live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="resizer"]');
    if (live === null) {
      live = document.createElement('div');
      live.className = 'fdy-visually-hidden';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('data-fdy-live', 'resizer');
      host.appendChild(live);
    }
    /* The same sentence twice in a row is no change, and a live region announces changes. */
    live.textContent = live.textContent === message ? message + '\u00a0' : message;
  }

  /* Stop the click that follows a press the lift took, so a link or a button under it does not
     fire. The next press or key clears it, and so does a 1s timeout, so a press that produced no
     click eats nothing later. A click with detail 0 is a keyboard or assistive-tech activation, not
     the press's click: it passes through. A dblclick still fires after a swallowed click. */
  function swallowClick() {
    var timer = setTimeout(done, 1000);
    function done() {
      clearTimeout(timer);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerdown', done, true);
      document.removeEventListener('keydown', done, true);
    }
    function onClick(e) {
      if (e.detail === 0) { done(); return; }
      e.preventDefault();
      e.stopPropagation();
      done();
    }
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerdown', done, true);
    document.addEventListener('keydown', done, true);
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

  /* How much the pane grows for a pointer move of (dx, dy): it grows as the handle moves away. */
  function growth(edge, dx, dy) {
    if (edge === 'left') return -dx;
    if (edge === 'right') return dx;
    if (edge === 'top') return -dy;
    return dy;
  }

  /* Pointer, keys, double-click and the lift on one handle: the rules the pane handle and the
     shell's sidebar handle share. Internal: freeday-app-shell.js reaches it as
     FreedayResizer.bindHandle. Every option is required:
       edge          'left' | 'right' | 'top' | 'bottom', the pane edge the handle sits on
       prop          the custom property written on the handle's parent
       bounds()      {min, max} in px, read on every use
       measure()     the current size in px
       onActive(on)  a press on the handle began (true), or the drag or lift after it ended (false)
       report(size)  a settled size, or null after a reset
       textRoot      the element data-fdy-text-resize-lifted, -placed and -cancelled are read from
     WCAG 2.5.7: a click or a tap without a move lifts the handle, and the next primary press places
     the edge at the pointer. A press inside the box the handle had at the lift, Escape, or focus
     leaving cancels. While a mouse is lifted the edge follows it, so the handle is always under the
     pointer: the box is taken once, at the lift, in viewport coordinates.
     Returns {sync, setSize, unbind}. */
  function bindHandle(handle, o) {
    var parent = handle.parentElement;
    var drag = null;
    var lift = null;

    function clamp(px) {
      var b = o.bounds();
      return Math.min(b.max, Math.max(b.min, Math.round(px)));
    }
    function sync() {
      var b = o.bounds();
      handle.setAttribute('aria-valuemin', String(b.min));
      handle.setAttribute('aria-valuemax', String(b.max));
      handle.setAttribute('aria-valuenow', String(o.measure()));
    }
    function write(px) {
      if (px === null) parent.style.removeProperty(o.prop);
      else parent.style.setProperty(o.prop, px + 'px');
      sync();
    }
    /* Mid-drag and mid-lift only the size and aria-valuenow change, and both are known: no measure. */
    function preview(px) {
      parent.style.setProperty(o.prop, px + 'px');
      handle.setAttribute('aria-valuenow', String(px));
    }
    function say(key) {
      announce(textOf(o.textRoot, key), handle);
    }

    /* Ends the lift and keeps the size written now; returns the lift that ended. */
    function endLift() {
      var l = lift;
      lift = null;
      handle.removeAttribute('data-lifted');
      document.removeEventListener('pointerdown', onLiftedPress, true);
      document.removeEventListener('pointermove', onLiftedMove, true);
      handle.removeEventListener('focusout', onLiftedBlur);
      o.onActive(false);
      return l;
    }
    /* The value the property had at the lift, back on the parent. */
    function restore(l) {
      if (l.prior === '') parent.style.removeProperty(o.prop);
      else parent.style.setProperty(o.prop, l.prior);
    }
    /* The reader cancelled: the size goes back and nothing is reported. */
    function cancelLift() {
      restore(endLift());
      sync();
      say('resizeCancelled');
    }
    /* The handle was hidden or removed, which is the page going away, not the reader: the lift
       ends without a word. */
    function abandonLift() {
      restore(endLift());
    }
    /* The handle can no longer be the target of a lift: removed, or not rendered (its own hidden,
       an ancestor's display:none, a media query). Checked on every lifted event, not only on
       focusout: Firefox fires no focusout for a removed element. */
    function gone() {
      return !handle.isConnected || handle.getClientRects().length === 0;
    }
    /* Tab, a click elsewhere the lift did not take, or the handle going away. Chrome blurs a focused
       handle that is hidden or removed, so it ends the lift here; Firefox does not, and there the
       next lifted event ends it (gone). */
    function onLiftedBlur() {
      if (!lift) return;
      if (gone()) {
        abandonLift();
        return;
      }
      /* A removal fires focusout (in Chrome) while the handle is still connected: look again once
         the removal is done. */
      setTimeout(function () {
        if (!lift) return;
        if (gone()) abandonLift();
        else cancelLift();
      }, 0);
    }
    /* A mouse or a pen that hovers: the edge follows it, as a drag would. A finger has no hover. */
    function onLiftedMove(e) {
      if (!lift) return;
      if (gone()) {
        abandonLift();
        return;
      }
      if (e.pointerType === 'touch' || e.buttons !== 0) return;
      preview(clamp(lift.from + growth(o.edge, e.clientX - lift.x, e.clientY - lift.y)));
    }
    function onLiftedPress(e) {
      if (!lift) return;
      if (gone()) {
        abandonLift();
        return;
      }
      if (e.button !== 0) return;
      /* The press belongs to the lift: nothing under it, the handle's own drag included, sees it. */
      e.stopPropagation();
      swallowClick();
      var b = lift.box;
      if (e.clientX >= b.left && e.clientX < b.right && e.clientY >= b.top && e.clientY < b.bottom) {
        cancelLift();
        return;
      }
      e.preventDefault();
      var l = endLift();
      write(clamp(l.from + growth(o.edge, e.clientX - l.x, e.clientY - l.y)));
      var settled = o.measure();
      if (settled !== l.from) o.report(settled);
      announce(textOf(o.textRoot, 'resizePlaced').replace('{px}', String(settled)), handle);
    }
    function startLift(from) {
      var box = handle.getBoundingClientRect();
      lift = { from: from, prior: parent.style.getPropertyValue(o.prop), x: box.left, y: box.top, box: box };
      handle.setAttribute('data-lifted', '');
      handle.focus({ preventScroll: true });
      document.addEventListener('pointerdown', onLiftedPress, true);
      document.addEventListener('pointermove', onLiftedMove, true);
      handle.addEventListener('focusout', onLiftedBlur);
      say('resizeLifted');
    }

    /* A press that moves past SLOP is a drag: it writes the size on every move and reports once, on
       release, if it changed. A press released before that is a click, and lifts. */
    function onDown(e) {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      /* The start size is read once here, so a move only does arithmetic. */
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: o.measure(), moved: false };
      o.onActive(true);
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      var dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) <= SLOP && Math.abs(dy) <= SLOP) return;
      drag.moved = true;
      preview(clamp(drag.from + growth(o.edge, dx, dy)));
    }
    function settle(d) {
      o.onActive(false);
      var settled = o.measure();
      handle.setAttribute('aria-valuenow', String(settled));
      if (settled !== d.from) o.report(settled);
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      if (d.moved) settle(d);
      else startLift(d.from);
    }
    /* pointercancel, or capture lost without a pointerup: the handle removed or hidden, or the
       browser releasing it. A drag still settles; a press that never moved lifts nothing. */
    function onLost(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      if (d.moved) settle(d);
      else o.onActive(false);
    }
    /* WAI-ARIA APG window splitter: the arrows of the axis step, Home and End go to the bounds.
       Enter is left alone. While lifted, Escape cancels, and a step ends the lift at the new size. */
    function onKey(e) {
      if (lift && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancelLift();
        return;
      }
      /* Match the key first: measure() forces a layout, and Tab should not pay for one. */
      var step;
      if (e.key === GROW[o.edge]) step = STEP;
      else if (e.key === SHRINK[o.edge]) step = -STEP;
      else if (e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      var b = o.bounds();
      var now = o.measure();
      /* A step while lifted starts from the live size and is reported against the size at the lift. */
      var before = lift ? lift.from : now;
      var next;
      if (step !== undefined) next = now + step;
      else if (e.key === 'Home') next = b.min;
      else next = b.max;
      if (lift) endLift();
      write(clamp(next));
      var after = o.measure();
      if (after !== before) o.report(after);
    }
    function onDouble() {
      var overridden = parent.style.getPropertyValue(o.prop) !== '';
      write(null);
      if (overridden) o.report(null);
    }

    handle.addEventListener('pointerdown', onDown);
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onLost);
    handle.addEventListener('lostpointercapture', onLost);
    handle.addEventListener('keydown', onKey);
    handle.addEventListener('dblclick', onDouble);

    return {
      sync: sync,
      /* A stored size: null goes back to the stylesheet's default, a number is clamped. */
      setSize: function (px) { write(px === null ? null : clamp(px)); },
      unbind: function () {
        if (lift) abandonLift();
        if (drag) {
          drag = null;
          o.onActive(false);
        }
        handle.removeEventListener('pointerdown', onDown);
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onLost);
        handle.removeEventListener('lostpointercapture', onLost);
        handle.removeEventListener('keydown', onKey);
        handle.removeEventListener('dblclick', onDouble);
      },
    };
  }

  function initHandle(handle) {
    if (handle.dataset.fdyResizerReady === '1') return;
    if (handle.closest('[data-fdy-ignore]')) return;
    var c = config(handle);
    handle.dataset.fdyResizerReady = '1';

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
    var ops = bindHandle(handle, {
      edge: c.edge,
      prop: c.prop,
      bounds: function () { return { min: bound('min', SIZE_MIN), max: bound('max', SIZE_MAX) }; },
      measure: function () {
        var r = paneOf(handle).getBoundingClientRect();
        return Math.round(c.vertical ? r.width : r.height);
      },
      onActive: function (on) { handle.classList.toggle('fdy-resizer--resizing', on); },
      report: function (size) {
        handle.dispatchEvent(new CustomEvent('fdy-resize', { bubbles: true, detail: { size: size } }));
      },
      textRoot: handle,
    });

    /* The bounds are read on every use; this keeps their ARIA copy in step when the app changes them. */
    new MutationObserver(ops.sync).observe(handle, { attributes: true, attributeFilter: ['data-fdy-resizer-min', 'data-fdy-resizer-max'] });

    handle._fdyResizer = {
      /* Apply a stored size: null goes back to the stylesheet's default, a number is clamped. */
      setSize: function (px) {
        assertSize(px);
        ops.setSize(px);
      },
    };
    ops.sync();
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
    /* Internal: the shell's sidebar handle runs on the same rules (freeday-app-shell.js). */
    bindHandle: bindHandle,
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
