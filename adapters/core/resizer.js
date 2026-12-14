// Freeday resize handle behaviour, framework-agnostic (DOM helpers, zero dependencies, #150).
//
// One primitive for both handles: FdyResizer in the Vue and React adapters drives a pane handle with
// it, and bindResizer in app-shell.js drives the shell's sidebar handle with it. Blazor binds the raw
// enhancers (src/freeday-resizer.js, src/freeday-app-shell.js) instead. The rules are the raw
// enhancer's, and browser/resizer-wrappers.mjs and browser/shell-resize-wrappers.mjs hold the
// wrappers to them.
//
// State stays with the caller: these read and write the DOM and nothing else.

/** The size range in px when the app sets none, and how far one arrow key moves a handle. The same
 *  numbers as src/freeday-resizer.js and src/freeday-app-shell.js. */
export const RESIZER_MIN = 192;
export const RESIZER_MAX = 480;
export const RESIZE_STEP = 16;

/**
 * A size clamped to the bounds, in whole px.
 * @param {number} px
 * @param {{min: number, max: number}} bounds
 * @returns {number}
 */
export function clampWidth(px, bounds) {
  return Math.min(bounds.max, Math.max(bounds.min, Math.round(px)));
}

const EDGES = ['left', 'right', 'top', 'bottom'];
/* The arrow that moves the handle away from the pane (the pane grows), and the one that moves it back. */
const GROW = { left: 'ArrowLeft', right: 'ArrowRight', top: 'ArrowUp', bottom: 'ArrowDown' };
const SHRINK = { left: 'ArrowRight', right: 'ArrowLeft', top: 'ArrowDown', bottom: 'ArrowUp' };
/* Every key a handle can act on, whatever its edge: the arrows of both axes, Home and End. */
const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

/** How far a press may travel and still be a click that lifts, not a drag: a finger jitters. */
const SLOP = 3;

/* The lift's sentences, English by default, overridable with data-fdy-text-<kebab key> on the
   options' textRoot, as on the raw path. */
const TEXT = {
  resizeLifted: 'Click where the edge should go, or press Escape to cancel.',
  resizePlaced: 'Size {px} pixels.',
  resizeCancelled: 'Resize cancelled.',
};

/**
 * @param {HTMLElement} root
 * @param {'resizeLifted'|'resizePlaced'|'resizeCancelled'} key
 * @returns {string}
 */
function textOf(root, key) {
  const kebab = root.getAttribute(`data-fdy-text-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`);
  const custom = kebab !== null && kebab !== '' ? kebab : root.getAttribute(`data-fdy-text-${key}`);
  return custom !== null && custom !== '' ? custom : TEXT[key];
}

/**
 * Say `message` in the polite live region of the handle's host, the open dialog it sits in or
 * <body>. One region per host, the one the raw enhancer uses too.
 * @param {string} message
 * @param {HTMLElement} near
 */
function announce(message, near) {
  const host = near.closest('dialog[open]') ?? document.body;
  let live = host.querySelector(':scope > .fdy-visually-hidden[aria-live][data-fdy-live="resizer"]');
  if (live === null) {
    live = document.createElement('div');
    live.className = 'fdy-visually-hidden';
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('data-fdy-live', 'resizer');
    host.appendChild(live);
  }
  /* The same sentence twice in a row is no change, and a live region announces changes. */
  live.textContent = live.textContent === message ? `${message}\u00a0` : message;
}

/* Stop the click that follows a press the lift took, so a link or a button under it does not fire.
   The next press or key clears it, and so does a 1s timeout, so a press that produced no click eats
   nothing later. A click with detail 0 is a keyboard or assistive-tech activation, not the press's
   click: it passes through. A dblclick still fires after a swallowed click. */
function swallowClick() {
  const timer = setTimeout(() => done(), 1000);
  const onClick = (e) => {
    if (e.detail === 0) {
      done();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  const done = () => {
    clearTimeout(timer);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('pointerdown', done, true);
    document.removeEventListener('keydown', done, true);
  };
  document.addEventListener('click', onClick, true);
  document.addEventListener('pointerdown', done, true);
  document.addEventListener('keydown', done, true);
}

/**
 * Throws an Error naming the first required prop that is missing or invalid.
 * @param {{controls: unknown, edge: unknown, property: unknown}} props
 */
export function assertResizerProps(props) {
  if (typeof props.controls !== 'string' || props.controls.trim() === '') {
    throw new Error('FdyResizer: controls must be the id of the pane the handle resizes.');
  }
  if (!EDGES.includes(props.edge)) {
    throw new Error(`FdyResizer: edge must be 'left', 'right', 'top' or 'bottom', got ${JSON.stringify(props.edge)}.`);
  }
  if (typeof props.property !== 'string' || !props.property.startsWith('--')) {
    throw new Error(`FdyResizer: property must name a custom property starting with --, got ${JSON.stringify(props.property)}.`);
  }
}

/**
 * Left and right split vertically, top and bottom horizontally.
 * @param {'left'|'right'|'top'|'bottom'} edge
 * @returns {'vertical'|'horizontal'}
 */
export function orientationOf(edge) {
  return edge === 'left' || edge === 'right' ? 'vertical' : 'horizontal';
}

/**
 * The pane a handle resizes. Throws when the id names no element: a handle that silently does
 * nothing is the bug #150 reported.
 * @param {string} controls
 * @returns {HTMLElement}
 */
export function paneOf(controls) {
  const pane = document.getElementById(controls);
  if (pane === null) {
    throw new Error(`FdyResizer: controls="${controls}" names no element; it must be the id of the pane the handle resizes.`);
  }
  return pane;
}

/**
 * The pane's border box along the handle's axis, in whole px.
 * @param {HTMLElement} pane
 * @param {'left'|'right'|'top'|'bottom'} edge
 * @returns {number}
 */
export function paneSize(pane, edge) {
  const r = pane.getBoundingClientRect();
  return Math.round(orientationOf(edge) === 'vertical' ? r.width : r.height);
}

/**
 * Write the size on the handle's parent, or remove it with `null`.
 * @param {HTMLElement} handle
 * @param {string} property
 * @param {number|null} px
 */
export function writeSize(handle, property, px) {
  const parent = handle.parentElement;
  if (parent === null) return;
  if (px === null) parent.style.removeProperty(property);
  else parent.style.setProperty(property, `${px}px`);
}

/**
 * The handle's ARIA values, from the bounds and the pane's size now.
 * @param {HTMLElement} handle
 * @param {import('./resizer.js').FdyPaneConfig} config
 */
export function syncPaneResizer(handle, config) {
  handle.setAttribute('aria-valuemin', String(config.bounds.min));
  handle.setAttribute('aria-valuemax', String(config.bounds.max));
  handle.setAttribute('aria-valuenow', String(config.measure()));
}

/* How much the pane grows for a pointer move of (dx, dy): it grows as the handle moves away. */
function growth(edge, dx, dy) {
  if (edge === 'left') return -dx;
  if (edge === 'right') return dx;
  if (edge === 'top') return -dy;
  return dy;
}

/**
 * Pointer, keys, double-click and the lift on a handle, the pane's or the shell's sidebar's.
 * `config()` is read on every use, so a changed prop applies without rebinding. The size is written
 * while it moves and handed to `onChange` when it settles: each key that changed it, the end of a
 * drag that changed it, a placed lift that changed it, and `null` after a reset that removed a
 * property.
 *
 * WCAG 2.5.7: a click or a tap without a move lifts the handle, and the next primary press places
 * the edge at the pointer. A press inside the box the handle had at the lift, Escape, or focus
 * leaving cancels. While a mouse is lifted the edge follows it, so the handle is always under the
 * pointer: the box is taken once, at the lift, in viewport coordinates.
 * @param {HTMLElement} handle
 * @param {import('./resizer.js').FdyPaneResizerOptions} options
 * @returns {() => void} ends a lift and removes the listeners
 */
export function bindPaneResizer(handle, options) {
  /** @type {{id: number, x: number, y: number, from: number, moved: boolean}|null} */
  let drag = null;
  /** @type {{from: number, prior: string, x: number, y: number, box: DOMRect}|null} */
  let lift = null;

  /* Mid-drag and mid-lift only the size and aria-valuenow change, and both are known: no measure. */
  const preview = (c, px) => {
    writeSize(handle, c.property, px);
    handle.setAttribute('aria-valuenow', String(px));
  };
  const say = (key) => announce(textOf(options.textRoot, key), handle);

  /* Ends the lift and keeps the size written now; returns the lift that ended. */
  const endLift = () => {
    const l = lift;
    lift = null;
    handle.removeAttribute('data-lifted');
    document.removeEventListener('pointerdown', onLiftedPress, true);
    document.removeEventListener('pointermove', onLiftedMove, true);
    handle.removeEventListener('focusout', onLiftedBlur);
    options.onActive(false);
    return l;
  };
  /* The value the property had at the lift, back on the parent. */
  const restore = (l) => {
    const c = options.config();
    if (l.prior === '') writeSize(handle, c.property, null);
    else if (handle.parentElement !== null) handle.parentElement.style.setProperty(c.property, l.prior);
  };
  /* The reader cancelled: the size goes back and nothing is reported. */
  const cancelLift = () => {
    restore(endLift());
    syncPaneResizer(handle, options.config());
    say('resizeCancelled');
  };
  /* The handle was hidden or removed, which is the page going away, not the reader: the lift ends
     without a word. */
  const abandonLift = () => {
    restore(endLift());
  };
  /* The handle can no longer be the target of a lift: removed, or not rendered (its own hidden, an
     ancestor's display:none, a media query). Checked on every lifted event, not only on focusout:
     Firefox fires no focusout for a removed element. */
  const gone = () => !handle.isConnected || handle.getClientRects().length === 0;
  /* Tab, a click elsewhere the lift did not take, or the handle going away. */
  const onLiftedBlur = () => {
    if (lift === null) return;
    if (gone()) {
      abandonLift();
      return;
    }
    /* A removal fires focusout (in Chrome) while the handle is still connected: look again once the
       removal is done. */
    setTimeout(() => {
      if (lift === null) return;
      if (gone()) abandonLift();
      else cancelLift();
    }, 0);
  };
  /* A mouse or a pen that hovers: the edge follows it, as a drag would. A finger has no hover. */
  const onLiftedMove = (e) => {
    if (lift === null) return;
    if (gone()) {
      abandonLift();
      return;
    }
    if (e.pointerType === 'touch' || e.buttons !== 0) return;
    const c = options.config();
    preview(c, clampWidth(lift.from + growth(c.edge, e.clientX - lift.x, e.clientY - lift.y), c.bounds));
  };
  const onLiftedPress = (e) => {
    if (lift === null) return;
    if (gone()) {
      abandonLift();
      return;
    }
    if (e.button !== 0) return;
    /* The press belongs to the lift: nothing under it, the handle's own drag included, sees it. */
    e.stopPropagation();
    swallowClick();
    const b = lift.box;
    if (e.clientX >= b.left && e.clientX < b.right && e.clientY >= b.top && e.clientY < b.bottom) {
      cancelLift();
      return;
    }
    e.preventDefault();
    const c = options.config();
    const l = endLift();
    writeSize(handle, c.property, clampWidth(l.from + growth(c.edge, e.clientX - l.x, e.clientY - l.y), c.bounds));
    syncPaneResizer(handle, c);
    const settled = c.measure();
    if (settled !== l.from) options.onChange(settled);
    announce(textOf(options.textRoot, 'resizePlaced').replace('{px}', String(settled)), handle);
  };
  const startLift = (from) => {
    const box = handle.getBoundingClientRect();
    const parent = handle.parentElement;
    lift = { from, prior: parent === null ? '' : parent.style.getPropertyValue(options.config().property), x: box.left, y: box.top, box };
    handle.setAttribute('data-lifted', '');
    handle.focus({ preventScroll: true });
    document.addEventListener('pointerdown', onLiftedPress, true);
    document.addEventListener('pointermove', onLiftedMove, true);
    handle.addEventListener('focusout', onLiftedBlur);
    say('resizeLifted');
  };

  /* A press that moves past SLOP is a drag: it writes the size on every move and reports once, on
     release, if it changed. A press released before that is a click, and lifts. */
  const onDown = (e) => {
    if (drag !== null || e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    /* The start size is read once here, so a move only does arithmetic. */
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: options.config().measure(), moved: false };
    options.onActive(true);
  };
  const onMove = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) <= SLOP && Math.abs(dy) <= SLOP) return;
    drag.moved = true;
    const c = options.config();
    preview(c, clampWidth(drag.from + growth(c.edge, dx, dy), c.bounds));
  };
  const settle = (d) => {
    options.onActive(false);
    const settled = options.config().measure();
    handle.setAttribute('aria-valuenow', String(settled));
    if (settled !== d.from) options.onChange(settled);
  };
  const onUp = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) settle(d);
    else startLift(d.from);
  };
  /* pointercancel, or capture lost without a pointerup (handle removed or hidden, browser release).
     A drag still settles; a press that never moved lifts nothing. */
  const onLost = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) settle(d);
    else options.onActive(false);
  };
  const onKey = (e) => {
    if (lift !== null && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelLift();
      return;
    }
    /* Match the key first, as the raw enhancer does: config() looks the pane up and measure forces a
       layout, and Tab should pay for neither. The axis is known only from config(). */
    if (!KEYS.has(e.key)) return;
    const c = options.config();
    let step = 0;
    if (e.key === GROW[c.edge]) step = RESIZE_STEP;
    else if (e.key === SHRINK[c.edge]) step = -RESIZE_STEP;
    else if (e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const now = c.measure();
    /* A step while lifted starts from the live size and is reported against the size at the lift. */
    const before = lift !== null ? lift.from : now;
    let next;
    if (step !== 0) next = now + step;
    else if (e.key === 'Home') next = c.bounds.min;
    else next = c.bounds.max;
    if (lift !== null) endLift();
    writeSize(handle, c.property, clampWidth(next, c.bounds));
    syncPaneResizer(handle, c);
    const after = c.measure();
    if (after !== before) options.onChange(after);
  };
  const onDouble = () => {
    const c = options.config();
    const parent = handle.parentElement;
    const overridden = parent !== null && parent.style.getPropertyValue(c.property) !== '';
    writeSize(handle, c.property, null);
    syncPaneResizer(handle, c);
    if (overridden) options.onChange(null);
  };
  handle.addEventListener('pointerdown', onDown);
  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', onUp);
  handle.addEventListener('pointercancel', onLost);
  handle.addEventListener('lostpointercapture', onLost);
  handle.addEventListener('keydown', onKey);
  handle.addEventListener('dblclick', onDouble);
  return () => {
    if (lift !== null) abandonLift();
    if (drag !== null) {
      drag = null;
      options.onActive(false);
    }
    handle.removeEventListener('pointerdown', onDown);
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', onUp);
    handle.removeEventListener('pointercancel', onLost);
    handle.removeEventListener('lostpointercapture', onLost);
    handle.removeEventListener('keydown', onKey);
    handle.removeEventListener('dblclick', onDouble);
  };
}
