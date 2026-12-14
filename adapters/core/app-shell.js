// Freeday app-shell behaviour, framework-agnostic (DOM helpers, zero dependencies).
//
// The focus trap, `inert` bookkeeping and focus restore shared by FdyAppShell in the Vue and React
// adapters (Blazor binds to src/freeday-app-shell.js instead). Kept here, plain ESM with a .d.ts
// sidecar, for the same reason as
// table-model.js: three copies of a focus trap is three chances to write it differently, and the
// one that gets it wrong strands a keyboard user with no way out of a nav panel.
//
// The vanilla enhancer (src/freeday-app-shell.js) deliberately does NOT import this: dist/freeday.js
// is a plain IIFE concatenation with no module system. That leaves exactly two implementations, and
// browser/adapter.mjs holds them to the same observable behaviour.
//
// State stays with the caller. These functions read and write the DOM and nothing else, so a
// controlled wrapper can own `navOpen` as a prop and still get the parts that are easy to forget.

import { breakpoints } from '../../tokens/breakpoints.mjs';
import { RESIZER_MAX, RESIZER_MIN, RESIZE_STEP, bindPaneResizer, clampWidth } from './resizer.js';

/** The media query the shell switches at, the same 721px app-shell.css uses. */
export const NAV_QUERY = `(min-width: ${breakpoints.nav}px)`;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),'
  + ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Every nav toggle: the topbar's own button and any button the app marks (#146). */
export const TOGGLE_SELECTOR = '.fdy-app__navtoggle, [data-fdy-app-toggle]';

/* What can mount after the shell and needs its ARIA state on arrival. */
const LATE_PARTS = `${TOGGLE_SELECTOR}, .fdy-app__resizer`;

/** The sidebar's width range in px when the app sets none, and how far one arrow key moves it:
 *  the resizer's, which owns them. */
export const SIDEBAR_MIN = RESIZER_MIN;
export const SIDEBAR_MAX = RESIZER_MAX;
export { RESIZE_STEP, clampWidth };

/**
 * This shell's toggles, in document order. A shell nested inside it keeps its own.
 * @param {HTMLElement} root
 * @returns {HTMLElement[]}
 */
export function shellToggles(root) {
  return Array.from(root.querySelectorAll(TOGGLE_SELECTOR)).filter((el) => el.closest('.fdy-app') === root);
}

/**
 * The toggle a click landed on, if it belongs to this shell.
 * @param {HTMLElement} root
 * @param {EventTarget|null} target
 * @returns {HTMLElement|null}
 */
export function toggleFrom(root, target) {
  if (!(target instanceof Element)) return null;
  const el = target.closest(TOGGLE_SELECTOR);
  return el !== null && el.closest('.fdy-app') === root ? el : null;
}

/**
 * Call `onAdded` when a toggle (or, from the resizer on, the handle) mounts inside the shell, so a
 * part rendered after the last state change still gets its ARIA state.
 * @param {HTMLElement} root
 * @param {() => void} onAdded
 * @returns {() => void} stops watching
 */
export function watchParts(root, onAdded) {
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof Element && (node.matches(LATE_PARTS) || node.querySelector(LATE_PARTS) !== null)) {
          onAdded();
          return;
        }
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/**
 * The shell's parts, or nulls. Callers pass the root element they rendered.
 * @param {HTMLElement} root
 */
export function shellParts(root) {
  return {
    sidebar: root.querySelector('.fdy-app__sidebar'),
    content: root.querySelector('.fdy-app__content'),
    toggle: shellToggles(root)[0] ?? null,
    backdrop: root.querySelector('.fdy-app__backdrop'),
    resizer: root.querySelector(':scope > .fdy-app__resizer'),
  };
}

/**
 * Focusable descendants, in tab order, that are actually rendered.
 * getClientRects() rather than offsetParent: an overlay sidebar is position:fixed, and a fixed
 * element reports no offsetParent at all, filtering on that calls every nav item invisible.
 * @param {HTMLElement} el
 * @returns {HTMLElement[]}
 */
export function focusablesIn(el) {
  return Array.prototype.filter.call(el.querySelectorAll(FOCUSABLE), (node) => node.getClientRects().length > 0);
}

/**
 * Reconcile the parts of the shell that are not classes: `inert` and `aria-expanded`.
 *
 * One rule for both modes: the sidebar is inert whenever the nav is not visible. `width:0` (collapsed)
 * and `translateX(-100%)` (off-canvas) hide a panel from the eye and neither hides it from the
 * keyboard, so without this a nav nobody can see still swallows Tab on the way into the page.
 * The content is inert only while the nav is an open overlay.
 *
 * @param {HTMLElement} root
 * @param {{navVisible: boolean, overlay: boolean}} state
 */
export function applyShellState(root, state) {
  const { sidebar, content, resizer } = shellParts(root);
  /* Nothing to resize while the nav floats or is hidden. */
  if (resizer !== null) {
    const hide = state.overlay || !state.navVisible;
    /* A hidden element cannot keep focus, so hand it to the shell's usual fallback first. */
    const lostFocus = hide && !resizer.hidden && document.activeElement === resizer;
    resizer.hidden = hide;
    if (lostFocus) fallbackFocus(root)?.focus();
  }
  for (const toggle of shellToggles(root)) {
    toggle.setAttribute('aria-expanded', String(state.navVisible));
    if (sidebar !== null && sidebar.id !== '') toggle.setAttribute('aria-controls', sidebar.id);
  }
  setInert(sidebar, !state.navVisible);
  setInert(content, state.overlay && state.navVisible);
}

/**
 * Move focus into the panel, and hand back whatever had it. The caller keeps that until close.
 * @param {HTMLElement} root
 * @returns {Element|null} the element that was focused before
 */
export function focusPanel(root) {
  const previous = document.activeElement;
  const { sidebar } = shellParts(root);
  if (sidebar === null) return previous;
  const first = focusablesIn(sidebar)[0];
  if (first !== undefined) {
    first.focus();
  } else {
    sidebar.setAttribute('tabindex', '-1');
    sidebar.focus();
  }
  return previous;
}

/**
 * Put focus back where it came from. Anything gone, detached, or the body itself falls back to the
 * first toggle a reader can see, then to #main: document.body is where a keyboard user gets
 * stranded with nothing to press.
 * @param {HTMLElement} root
 * @param {Element|null} previous
 */
export function restoreFocus(root, previous) {
  const usable = previous !== null && previous !== document.body && document.contains(previous)
    && typeof previous.focus === 'function';
  const target = usable ? previous : fallbackFocus(root);
  if (target !== null && typeof target.focus === 'function') target.focus();
}

/** @param {HTMLElement} root @returns {HTMLElement|null} */
function fallbackFocus(root) {
  const shown = shellToggles(root).find((el) => el.getClientRects().length > 0);
  return shown ?? root.querySelector('#main');
}

/**
 * Cycle Tab inside the panel. Call from a keydown handler while the overlay is open.
 * `inert` on the content stops Tab reaching the page; without this the focus would still walk out
 * of the document into the browser's own chrome.
 * @param {HTMLElement} root
 * @param {KeyboardEvent} event
 * @returns {boolean} true when focus was moved
 */
export function trapTab(root, event) {
  if (event.key !== 'Tab') return false;
  const { sidebar } = shellParts(root);
  if (sidebar === null) return false;
  const items = focusablesIn(sidebar);
  if (items.length === 0) {
    event.preventDefault();
    return false;
  }
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

/**
 * The width the stylesheet resolves now, from a probe. The sidebar's own box is 0 wide while
 * collapsed and mid-transition after a key press. 15.5rem matches app-shell.css.
 * @param {HTMLElement} root
 * @returns {number}
 */
export function sidebarWidth(root) {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--fdy-app-sidebar-w,15.5rem)';
  root.appendChild(probe);
  const width = Math.round(probe.getBoundingClientRect().width);
  probe.remove();
  return width;
}

/**
 * Write the width on the root, or clear it back to the stylesheet's default with `null`.
 * @param {HTMLElement} root
 * @param {number|null} px
 */
export function writeSidebarWidth(root, px) {
  if (px === null) root.style.removeProperty('--fdy-app-sidebar-w');
  else root.style.setProperty('--fdy-app-sidebar-w', `${px}px`);
}

/**
 * The handle's ARIA values and its aria-controls, from the bounds and the current width.
 * @param {HTMLElement} root
 * @param {{min: number, max: number}} bounds
 */
export function syncResizer(root, bounds) {
  const { sidebar, resizer } = shellParts(root);
  if (resizer === null) return;
  if (sidebar !== null && sidebar.id !== '') resizer.setAttribute('aria-controls', sidebar.id);
  resizer.setAttribute('aria-valuemin', String(bounds.min));
  resizer.setAttribute('aria-valuemax', String(bounds.max));
  resizer.setAttribute('aria-valuenow', String(sidebarWidth(root)));
}

/**
 * The handle's pointer, keys and double-click, through bindPaneResizer. Bound lazily, at the first
 * press or key that reaches the handle, and bound again when the wrapper renders a new handle
 * element. A listener added to the target during the capture phase still runs for that event, so the
 * first press is handled. The width is written while it moves and handed to `onChange` when it
 * settles: each key, the end of a drag, and `null` after a reset.
 * @param {HTMLElement} root
 * @param {{bounds: () => {min: number, max: number}, onChange: (width: number|null) => void}} options
 * @returns {() => void} removes the listeners
 */
export function bindResizer(root, options) {
  /** @type {{handle: HTMLElement, unbind: () => void}|null} */
  let binding = null;
  const ensure = (e) => {
    const { resizer } = shellParts(root);
    if (resizer === null || !(e.target instanceof Node) || !resizer.contains(e.target)) return;
    if (binding !== null && binding.handle === resizer) return;
    if (binding !== null) binding.unbind();
    binding = {
      handle: resizer,
      unbind: bindPaneResizer(resizer, {
        config: () => ({ edge: 'right', property: '--fdy-app-sidebar-w', bounds: options.bounds(), measure: () => sidebarWidth(root) }),
        onChange: options.onChange,
        onActive: (on) => { root.classList.toggle('fdy-app--resizing', on); },
        textRoot: root,
      }),
    };
  };
  root.addEventListener('pointerdown', ensure, true);
  root.addEventListener('keydown', ensure, true);
  return () => {
    root.removeEventListener('pointerdown', ensure, true);
    root.removeEventListener('keydown', ensure, true);
    if (binding !== null) binding.unbind();
  };
}

function setInert(el, on) {
  if (el === null) return;
  if (on) el.setAttribute('inert', '');
  else el.removeAttribute('inert');
}
