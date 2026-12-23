import type { JSX, ReactNode } from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FdyShellState, FdyWidthBounds } from '../../core/app-shell.js';
import {
  NAV_QUERY,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  applyShellState,
  bindResizer,
  clampWidth,
  focusPanel,
  restoreFocus,
  syncResizer,
  toggleFrom,
  trapTab,
  watchParts,
  writeSidebarWidth,
} from '../../core/app-shell.js';
import { hasContent } from '../hasContent';

// A React wrapper over freeday's `.fdy-app` shell (src/components/app-shell.css). React port of
// adapters/vue/components/FdyAppShell.vue, sharing adapters/core/app-shell.js so the two cannot
// drift into two different focus traps.
//
// ONE model: `navOpen` means "the nav is visible to the reader". Above the nav breakpoint a hidden
// nav is `--nav-collapsed`, below it a visible nav is `--nav-open`, the kit owns that mapping so an
// app never reasons about the viewport to answer a question about its own UI.
//
// Omit `navOpen` and the component keeps its own, defaulting BY VIEWPORT: a column on a wide screen,
// hidden on a narrow one. That default is why the prop is optional, a parent cannot express it as a
// single initial value before it knows the viewport.

export interface FdyAppShellProps {
  navOpen?: boolean;
  onNavOpenChange?: (open: boolean) => void;
  /** The topbar's `<h1>`. Leave it out for a topbar that carries a breadcrumb: no heading renders (#146). */
  title?: ReactNode;
  toggleLabel?: string;
  toggleIcon?: ReactNode;
  skip?: ReactNode;
  brand?: ReactNode;
  nav?: ReactNode;
  topbar?: ReactNode;
  children?: ReactNode;
  /**
   * How a VISIBLE nav sits on a wide viewport: `push` (default) makes it a column that displaces
   * the content, `overlay` floats it over the page with a backdrop. Below the nav breakpoint it is
   * ignored — the nav is off-canvas there by definition, so there is nothing to choose.
   */
  navMode?: 'push' | 'overlay';
  /** `false` renders no topbar and marks the root `fdy-app--no-topbar`; put a button with `data-fdy-app-toggle` in the page instead (#146). */
  showTopbar?: boolean;
  /** A notice between the topbar and `<main>`, sticky under the topbar (#146). */
  banner?: ReactNode;
  /** An optional phone navigation (`<nav class="fdy-bottomnav">`), rendered as the root's last child; the root
   *  then gains `fdy-app--has-bottomnav`, which reserves room under the content. Omit it for another phone
   *  navigation. */
  bottomnav?: ReactNode;
  /** `<main>` without padding and without a share of the page scroll, for a screen that scrolls inside itself (#146). */
  mainFlush?: boolean;
  /** A drag handle on the sidebar's edge: pointer, arrow keys (16px), Home and End (the bounds), double-click (the stylesheet's default) (#146). */
  resizable?: boolean;
  /** The narrowest the handle makes the sidebar, in px. Default 192. */
  sidebarMin?: number;
  /** The widest the handle makes the sidebar, in px. Default 480. */
  sidebarMax?: number;
  /** The width in px; `undefined` is the stylesheet's default. The app stores it; the kit reports a width when it settles and stores none itself. */
  sidebarWidth?: number;
  /** The width settled: a drag ended, a key moved it, a double-click reset it (`undefined`), or a stored width was clamped. */
  onSidebarWidthChange?: (width: number | undefined) => void;
  /** The handle's accessible name. Default `Resize navigation`. */
  resizeLabel?: string;
  /** Text overrides (e.g. `data-fdy-text-resize-lifted`); they land on the root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

export function FdyAppShell(props: FdyAppShellProps): JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
  const restoreToRef = useRef<Element | null>(null);
  /* aria-controls on every toggle needs an id to point at. */
  const sidebarId: string = 'fdy-app-sidebar-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  /* Set while a viewport change is driving the state, so the effect below reconciles `inert` and
     the classes but leaves FOCUS alone: a resize is not a reader asking to go somewhere. */
  const fromResizeRef = useRef<boolean>(false);
  /* The viewport half of the answer, kept separate from `overlay` now that a prop can also decide
     it: a mode switch and a resize both change whether the nav floats, and only one of them is a
     viewport event. The ref shadows the state because the media listener subscribes once and must
     read the CURRENT value without resubscribing. */
  const [wide, setWide] = useState<boolean>(true);
  const wideRef = useRef<boolean>(true);
  const [uncontrolled, setUncontrolled] = useState<boolean>(true);

  const navMode: 'push' | 'overlay' = props.navMode ?? 'push';
  const navModeRef = useRef<'push' | 'overlay'>(navMode);
  navModeRef.current = navMode;

  const overlay: boolean = !wide || navMode === 'overlay';
  const controlled: boolean = props.navOpen !== undefined;
  const navVisible: boolean = controlled ? props.navOpen === true : uncontrolled;
  const showTopbar: boolean = props.showTopbar !== false;
  const resizable: boolean = props.resizable === true;
  const minWidth: number = props.sidebarMin ?? SIDEBAR_MIN;
  const maxWidth: number = props.sidebarMax ?? SIDEBAR_MAX;
  /* Read by the resizer's listeners, which bind once per `resizable`. */
  const boundsRef = useRef<FdyWidthBounds>({ min: minWidth, max: maxWidth });
  boundsRef.current = { min: minWidth, max: maxWidth };
  const onWidthRef = useRef<((width: number | undefined) => void) | undefined>(props.onSidebarWidthChange);
  onWidthRef.current = props.onSidebarWidthChange;
  const wasResizableRef = useRef<boolean>(false);
  /* Read by the observer below, which subscribes once. */
  const stateRef = useRef<FdyShellState>({ navVisible, overlay });
  stateRef.current = { navVisible, overlay };

  const setVisible = useCallback((next: boolean): void => {
    if (!controlled) setUncontrolled(next);
    if (props.onNavOpenChange !== undefined) props.onNavOpenChange(next);
  }, [controlled, props.onNavOpenChange]);

  /* The media listener reads these through refs and subscribes ONCE. Depending on navVisible would
     resubscribe on every toggle and re-run the handler, and its "narrowing with the nav visible
     hides it" rule would then fire on an ordinary open, closing the panel in the same tick the
     reader opened it. */
  const navVisibleRef = useRef<boolean>(navVisible);
  navVisibleRef.current = navVisible;
  const setVisibleRef = useRef<(next: boolean) => void>(setVisible);
  setVisibleRef.current = setVisible;

  // The media query owns `overlay`, and the two directions are not symmetrical. Narrowing with the
  // nav visible would drop an overlay panel over a page nobody asked to leave, so it is hidden;
  // widening is harmless, since a visible nav simply becomes the column again.
  useEffect((): (() => void) => {
    const media: MediaQueryList = window.matchMedia(NAV_QUERY);
    const onChange = (): void => {
      const nowWide: boolean = media.matches;
      if (nowWide === wideRef.current) return;
      const mode: 'push' | 'overlay' = navModeRef.current;
      const wasOverlay: boolean = !wideRef.current || mode === 'overlay';
      const nextOverlay: boolean = !nowWide || mode === 'overlay';
      /* Only when the effect below will actually re-run. In overlay MODE, crossing the breakpoint
         changes neither `overlay` nor `navVisible`, and a flag left standing here would silently
         swallow the focus move of the next real toggle. */
      if (wasOverlay !== nextOverlay) fromResizeRef.current = true;
      wideRef.current = nowWide;
      setWide(nowWide);
      if (nextOverlay && !wasOverlay && navVisibleRef.current) setVisibleRef.current(false);
    };
    // Mount: adopt the viewport without the hide-on-narrow side effect, nothing is open yet.
    wideRef.current = media.matches;
    setWide(media.matches);
    /* An overlay nav starts CLOSED even on a wide screen: it covers the page, so opening it unasked
       is the same intrusion it would be on a phone. A pushing column starts open. */
    if (!controlled) setUncontrolled(media.matches && navModeRef.current !== 'overlay');
    media.addEventListener('change', onChange);
    return (): void => media.removeEventListener('change', onChange);
  }, [controlled]);

  /* Switching mode is not a reader asking to go somewhere either, so focus stays put. Turning
     overlay ON over a visible column would drop a panel across a page nobody asked to leave, so it
     closes; turning it OFF leaves visibility alone, because `navOpen` is the reader's answer and a
     mode change is not a reason to overrule it. */
  const prevModeRef = useRef<'push' | 'overlay'>(navMode);
  useEffect((): void => {
    if (prevModeRef.current === navMode) return;
    prevModeRef.current = navMode;
    fromResizeRef.current = true;
    if (navMode === 'overlay' && wideRef.current && navVisibleRef.current) setVisibleRef.current(false);
  }, [navMode]);

  // Focus moves only after the class change has been painted, or the panel is still off-canvas and
  // the browser refuses to focus what it cannot lay out.
  useEffect((): void => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el === null) return;
    applyShellState(el, { navVisible, overlay });
    if (fromResizeRef.current) {
      fromResizeRef.current = false;
      return;
    }
    if (!overlay) return;
    if (navVisible) restoreToRef.current = focusPanel(el);
    else restoreFocus(el, restoreToRef.current);
  }, [navVisible, overlay]);

  /* The handle's listeners, bound while `resizable` is on. Turning it off drops the width the kit
     wrote, so the stylesheet (or the app's own value) applies again. */
  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el === null) return undefined;
    if (!resizable) {
      if (wasResizableRef.current) writeSidebarWidth(el, null);
      wasResizableRef.current = false;
      return undefined;
    }
    wasResizableRef.current = true;
    return bindResizer(el, {
      bounds: (): FdyWidthBounds => boundsRef.current,
      onChange: (width: number | null): void => {
        if (onWidthRef.current !== undefined) onWidthRef.current(width === null ? undefined : width);
      },
    });
  }, [resizable]);

  /* A stored width, applied while the handle exists. A clamp the app did not ask for is reported
     back, so the app's copy follows. */
  useEffect((): void => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el === null || !resizable) return;
    if (props.sidebarWidth === undefined) {
      writeSidebarWidth(el, null);
    } else {
      const width: number = clampWidth(props.sidebarWidth, boundsRef.current);
      writeSidebarWidth(el, width);
      if (width !== props.sidebarWidth && onWidthRef.current !== undefined) onWidthRef.current(width);
    }
    syncResizer(el, boundsRef.current);
  }, [resizable, props.sidebarWidth]);

  useEffect((): void => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el !== null && resizable) syncResizer(el, boundsRef.current);
  }, [resizable, minWidth, maxWidth]);

  /* A toggle that mounts later, a routed chat header, gets its ARIA state on arrival (#146). */
  useEffect((): (() => void) | undefined => {
    const el: HTMLDivElement | null = rootRef.current;
    if (el === null) return undefined;
    return watchParts(el, (): void => applyShellState(el, stateRef.current));
  }, []);

  useEffect((): (() => void) => {
    const onKeydown = (e: KeyboardEvent): void => {
      const el: HTMLDivElement | null = rootRef.current;
      if (el === null || !overlay || !navVisible) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setVisible(false);
        return;
      }
      trapTab(el, e);
    };
    document.addEventListener('keydown', onKeydown);
    return (): void => document.removeEventListener('keydown', onKeydown);
  }, [overlay, navVisible, setVisible]);

  /* `--nav-overlay` rides on the MODE, not on the viewport: below the breakpoint the stylesheet's
     own media query already makes the nav off-canvas, so the class would be redundant there, and
     carrying it anyway is what lets one class answer "is this shell in overlay mode?" at any width. */
  const modeClass: string = navMode === 'overlay' ? ' fdy-app--nav-overlay' : '';
  const barClass: string = showTopbar ? '' : ' fdy-app--no-topbar';
  const bottomClass: string = hasContent(props.bottomnav) ? ' fdy-app--has-bottomnav' : '';
  const shellClass: string = overlay
    ? `fdy-app${modeClass}${barClass}${bottomClass}${navVisible ? ' fdy-app--nav-open' : ''}`
    : `fdy-app${modeClass}${barClass}${bottomClass}${navVisible ? '' : ' fdy-app--nav-collapsed'}`;

  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));
  return (
    <div
      ref={rootRef}
      {...texts}
      className={shellClass}
      onClick={(e): void => {
        // One listener for every toggle, the topbar's and the app's, a toggle mounted later included (#146).
        const el: HTMLDivElement | null = rootRef.current;
        if (el !== null && toggleFrom(el, e.target) !== null) setVisible(!navVisible);
      }}
    >
      {props.skip}

      <aside
        id={sidebarId}
        className="fdy-app__sidebar"
        onClick={(e): void => {
          // Following a link in an overlay nav means "take me there", the panel must not stay over
          // the page it was just asked for. On a wide viewport the nav is a column: nothing to close.
          if (!overlay || !navVisible) return;
          const target: HTMLElement | null = e.target as HTMLElement | null;
          if (target !== null && target.closest('.fdy-nav__item') !== null) setVisible(false);
        }}
      >
        {props.brand}
        {props.nav}
      </aside>

      {/* `hidden` stays as rendered: the shell state owns it (adapters/core/app-shell.js). */}
      {resizable ? (
        <div
          className="fdy-app__resizer"
          role="separator"
          aria-orientation="vertical"
          tabIndex={0}
          aria-label={props.resizeLabel ?? 'Resize navigation'}
          hidden
        />
      ) : null}

      <div className="fdy-app__content">
        {showTopbar ? (
          <header className="fdy-app__topbar">
            <button
              className="fdy-app__navtoggle"
              type="button"
              aria-label={props.toggleLabel ?? 'Toggle navigation'}
            >{props.toggleIcon ?? '☰'}</button>

            {hasContent(props.title) ? <h1 className="fdy-app__title">{props.title}</h1> : null}

            {props.topbar}
          </header>
        ) : null}

        {hasContent(props.banner) ? <div className="fdy-app__banner">{props.banner}</div> : null}

        <main className={props.mainFlush === true ? 'fdy-app__main fdy-app__main--flush' : 'fdy-app__main'} id="main" tabIndex={-1}>{props.children}</main>
      </div>

      <div
        className="fdy-app__backdrop"
        onClick={(): void => {
          if (overlay && navVisible) setVisible(false);
        }}
      />
      {hasContent(props.bottomnav) ? props.bottomnav : null}
    </div>
  );
}
