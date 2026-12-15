import { useEffect, useRef, type JSX } from 'react';
import {
  RESIZER_MAX,
  RESIZER_MIN,
  assertResizerProps,
  bindPaneResizer,
  clampWidth,
  orientationOf,
  paneOf,
  paneSize,
  syncPaneResizer,
  writeSize,
} from '../../core/resizer.js';
import type { FdyPaneConfig, FdyResizerEdge } from '../../core/resizer.js';

// A React wrapper for a pane resize handle (#150). It renders the handle only, without the raw hook
// (a page-wide useFreeday() would otherwise bind freeday-resizer.js to it as a second owner), and
// drives it through adapters/core/resizer.js, which follows the raw enhancer's rules. The size is
// written as `property` on the handle's parent and reported through onSizeChange when it settles.

export interface FdyResizerProps {
  /** The id of the pane the handle resizes. */
  controls: string;
  /** The pane edge the handle sits on: left and right split vertically, top and bottom horizontally. */
  edge: FdyResizerEdge;
  /** The custom property the size is written to, on the handle's parent. Starts with --. */
  property: string;
  min?: number;
  max?: number;
  /** The size in px; undefined is the stylesheet's default. */
  size?: number;
  /** The size settled: a key, the end of a drag, or undefined after a double-click reset. */
  onSizeChange?: (size: number | undefined) => void;
  /** The handle's accessible name. Default `Resize panel`. */
  label?: string;
  /** Adds fdy-resizer--accent: a primary-strong line and focus ring over a primary-soft band. */
  accent?: boolean;
  id?: string;
  /** Text overrides for the lift (e.g. `data-fdy-text-resize-placed`); they land on the handle. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

export function FdyResizer(props: FdyResizerProps): JSX.Element {
  assertResizerProps(props);
  const handle = useRef<HTMLDivElement | null>(null);
  const min: number = props.min ?? RESIZER_MIN;
  const max: number = props.max ?? RESIZER_MAX;
  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));
  /* Read by the listeners, which bind once. */
  const latest = useRef<FdyResizerProps>(props);
  latest.current = props;
  const config = (): FdyPaneConfig => {
    const p: FdyResizerProps = latest.current;
    return {
      edge: p.edge,
      property: p.property,
      bounds: { min: p.min ?? RESIZER_MIN, max: p.max ?? RESIZER_MAX },
      measure: (): number => paneSize(paneOf(p.controls), p.edge),
    };
  };

  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = handle.current;
    if (el === null) return undefined;
    return bindPaneResizer(el, {
      config,
      onChange: (size: number | null): void => {
        const report = latest.current.onSizeChange;
        if (report !== undefined) report(size === null ? undefined : size);
      },
      onActive: (on: boolean): void => { el.classList.toggle('fdy-resizer--resizing', on); },
      textRoot: el,
    });
  }, []);

  /* A stored size. A clamp the app did not ask for is reported back, so the app's copy follows. */
  useEffect((): void => {
    const el: HTMLDivElement | null = handle.current;
    if (el === null) return;
    const c: FdyPaneConfig = config();
    if (props.size === undefined) {
      writeSize(el, c.property, null);
    } else {
      const size: number = clampWidth(props.size, c.bounds);
      writeSize(el, c.property, size);
      if (size !== props.size && props.onSizeChange !== undefined) props.onSizeChange(size);
    }
    syncPaneResizer(el, c);
  }, [props.size]);

  useEffect((): void => {
    const el: HTMLDivElement | null = handle.current;
    if (el !== null) syncPaneResizer(el, config());
  }, [min, max]);

  return (
    <div ref={handle} {...texts} id={props.id} className={props.accent === true ? 'fdy-resizer fdy-resizer--accent' : 'fdy-resizer'}
         role="separator" tabIndex={0} aria-orientation={orientationOf(props.edge)} aria-controls={props.controls}
         aria-label={props.label ?? 'Resize panel'} data-fdy-resizer-edge={props.edge} />
  );
}
