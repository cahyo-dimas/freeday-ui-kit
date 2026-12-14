// Types for the framework-agnostic pane resizer behaviour (adapters/core/resizer.js, #150).
// Shared by FdyResizer and the app shell in the Vue and React adapters; Blazor binds the raw enhancer (src/freeday-resizer.js).
import type { FdyWidthBounds } from './app-shell.js';

/** The pane edge a handle sits on. Left and right split vertically, top and bottom horizontally. */
export type FdyResizerEdge = 'left' | 'right' | 'top' | 'bottom';

/** What a handle needs on every use, read fresh so a changed prop applies without rebinding. */
export interface FdyPaneConfig {
  edge: FdyResizerEdge;
  property: string;
  bounds: FdyWidthBounds;
  /** The current size in px: a pane's border box along the axis, or the shell's width probe. */
  measure: () => number;
}

/** What bindPaneResizer needs. */
export interface FdyPaneResizerOptions {
  config: () => FdyPaneConfig;
  /** A settled size, or `null` after a reset. */
  onChange: (size: number | null) => void;
  /** A press on the handle began (`true`), or the drag or lift after it ended (`false`). */
  onActive: (on: boolean) => void;
  /** The element data-fdy-text-resize-lifted, -placed and -cancelled are read from: the handle for
   *  a pane, the shell root for the sidebar handle. */
  textRoot: HTMLElement;
}

/** The props every FdyResizer checks before it renders. */
export interface FdyResizerRequired {
  controls: unknown;
  edge: unknown;
  property: unknown;
}

export declare const RESIZER_MIN: number;
export declare const RESIZER_MAX: number;
export declare const RESIZE_STEP: number;
export declare function clampWidth(px: number, bounds: FdyWidthBounds): number;
/** Throws an Error naming the first required prop that is missing or invalid. */
export declare function assertResizerProps(props: FdyResizerRequired): void;
export declare function orientationOf(edge: FdyResizerEdge): 'vertical' | 'horizontal';
/** Throws an Error when the id names no element. */
export declare function paneOf(controls: string): HTMLElement;
export declare function paneSize(pane: HTMLElement, edge: FdyResizerEdge): number;
/** `null` removes the property from the handle's parent. */
export declare function writeSize(handle: HTMLElement, property: string, px: number | null): void;
export declare function syncPaneResizer(handle: HTMLElement, config: FdyPaneConfig): void;
/** Binds the handle's pointer, keys and double-click; returns the unbind function. */
export declare function bindPaneResizer(handle: HTMLElement, options: FdyPaneResizerOptions): () => void;
