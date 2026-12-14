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
 * Pointer, keys and double-click on a handle, the pane's or the shell's sidebar's. `config()` is read on every use, so a changed prop
 * applies without rebinding. The size is written while it moves and handed to `onChange` when it
 * settles: each key that changed it, the end of a drag that changed it, and `null` after a reset
 * that removed a property.
 * @param {HTMLElement} handle
 * @param {import('./resizer.js').FdyPaneResizerOptions} options
 * @returns {() => void} removes the listeners
 */
export function bindPaneResizer(handle, options) {
  /** @type {{id: number, x: number, y: number, from: number, moved: boolean}|null} */
  let drag = null;
  const onDown = (e) => {
    if (drag !== null || e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const c = options.config();
    /* The start size is read once here, so a move only does arithmetic. */
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: c.measure(), moved: false };
    options.onActive(true);
  };
  const onMove = (e) => {
    if (drag === null || e.pointerId !== drag.id) return;
    drag.moved = true;
    const c = options.config();
    const px = clampWidth(drag.from + growth(c.edge, e.clientX - drag.x, e.clientY - drag.y), c.bounds);
    writeSize(handle, c.property, px);
    handle.setAttribute('aria-valuenow', String(px));
  };
  const endDrag = () => {
    const d = drag;
    drag = null;
    if (d !== null) options.onActive(false);
    if (d === null || !d.moved) return;
    const c = options.config();
    const settled = c.measure();
    handle.setAttribute('aria-valuenow', String(settled));
    if (settled !== d.from) options.onChange(settled);
  };
  const onEnd = (e) => {
    if (drag !== null && e.pointerId === drag.id) endDrag();
  };
  const onKey = (e) => {
    /* Match the key first, as the raw enhancer does: config() looks the pane up and paneSize forces a
       layout, and Tab should pay for neither. The axis is known only from config(). */
    if (!KEYS.has(e.key)) return;
    const c = options.config();
    let step = 0;
    if (e.key === GROW[c.edge]) step = RESIZE_STEP;
    else if (e.key === SHRINK[c.edge]) step = -RESIZE_STEP;
    else if (e.key !== 'Home' && e.key !== 'End') return;
    const before = c.measure();
    let next;
    if (step !== 0) next = before + step;
    else if (e.key === 'Home') next = c.bounds.min;
    else next = c.bounds.max;
    e.preventDefault();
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
  handle.addEventListener('pointerup', onEnd);
  handle.addEventListener('pointercancel', onEnd);
  /* Capture can be lost without a pointerup (handle removed or hidden, browser release). */
  handle.addEventListener('lostpointercapture', onEnd);
  handle.addEventListener('keydown', onKey);
  handle.addEventListener('dblclick', onDouble);
  return () => {
    handle.removeEventListener('pointerdown', onDown);
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', onEnd);
    handle.removeEventListener('pointercancel', onEnd);
    handle.removeEventListener('lostpointercapture', onEnd);
    handle.removeEventListener('keydown', onKey);
    handle.removeEventListener('dblclick', onDouble);
  };
}
