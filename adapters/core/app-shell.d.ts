// Types for the framework-agnostic app-shell behaviour (adapters/core/app-shell.js).
// Shared by FdyAppShell in the Vue and React adapters; Blazor binds the raw enhancer (src/freeday-app-shell.js).

/** The parts the shell's behaviour touches. Any of them may be absent from a partial shell. */
export interface FdyShellParts {
  sidebar: HTMLElement | null;
  content: HTMLElement | null;
  /** The first toggle that belongs to this shell. */
  toggle: HTMLElement | null;
  backdrop: HTMLElement | null;
  /** The resize handle, a direct child of the root (#146). */
  resizer: HTMLElement | null;
}

/** The handle's bounds in px. */
export interface FdyWidthBounds {
  min: number;
  max: number;
}

/** What bindResizer needs: the bounds, read on every use, and where a settled width goes (`null` after a reset). */
export interface FdyResizerOptions {
  bounds: () => FdyWidthBounds;
  onChange: (width: number | null) => void;
}

/**
 * What the DOM should reflect right now.
 * `navVisible` is the single idea the app owns: is the nav showing? `overlay` is whether the
 * viewport is currently below the nav breakpoint, where a visible nav covers the page.
 */
export interface FdyShellState {
  navVisible: boolean;
  overlay: boolean;
}

/** The media query the shell switches at, built from tokens/breakpoints.mjs (`nav`). */
export declare const NAV_QUERY: string;

/** Every nav toggle: `.fdy-app__navtoggle` and `[data-fdy-app-toggle]` (#146). */
export declare const TOGGLE_SELECTOR: string;

export declare function shellParts(root: HTMLElement): FdyShellParts;
/** This shell's toggles; a shell nested inside it keeps its own. */
export declare function shellToggles(root: HTMLElement): HTMLElement[];
/** The toggle a click landed on, if it belongs to this shell. */
export declare function toggleFrom(root: HTMLElement, target: EventTarget | null): HTMLElement | null;
/** Calls `onAdded` when a toggle (or the resize handle) mounts inside the shell; returns the stop function. */
export declare function watchParts(root: HTMLElement, onAdded: () => void): () => void;
export declare function focusablesIn(el: HTMLElement): HTMLElement[];
export declare function applyShellState(root: HTMLElement, state: FdyShellState): void;
export declare function focusPanel(root: HTMLElement): Element | null;
export declare function restoreFocus(root: HTMLElement, previous: Element | null): void;
export declare function trapTab(root: HTMLElement, event: KeyboardEvent): boolean;

/** The sidebar's width range in px when the app sets none (192 and 480), and one arrow key's step (16). */
export declare const SIDEBAR_MIN: number;
export declare const SIDEBAR_MAX: number;
export declare const RESIZE_STEP: number;
export declare function clampWidth(px: number, bounds: FdyWidthBounds): number;
/** The width the stylesheet resolves now, read from a probe. */
export declare function sidebarWidth(root: HTMLElement): number;
/** `null` clears the root's width back to the stylesheet's default. */
export declare function writeSidebarWidth(root: HTMLElement, px: number | null): void;
export declare function syncResizer(root: HTMLElement, bounds: FdyWidthBounds): void;
/** Binds the handle's pointer, keys and double-click; returns the unbind function. */
export declare function bindResizer(root: HTMLElement, options: FdyResizerOptions): () => void;
