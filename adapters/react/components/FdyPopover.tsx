import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';

// A React wrapper over the kit's popover panel (freeday-popover.js, #129). The enhancer owns the
// behaviour; this renders its markup, cancels every request and reports the boolean through
// onOpenChange, then applies the app's answer with FreedayPopover.open/close. Needs
// `import '@cahyo-dimas/freeday'` once at app entry.

export interface FdyPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  trigger: ReactNode;
  /** aria-label for the trigger; required in practice when the trigger shows an avatar or an icon. */
  triggerLabel?: string;
  triggerClass?: string;
  align?: 'start' | 'end';
  /** The trigger's native disabled (#149). Turning it on while the panel is open closes the panel and reports false. */
  triggerDisabled?: boolean;
  id?: string;
  children?: ReactNode;
}

interface FreedayPopoverApi { init(root: HTMLElement): boolean; open(root: HTMLElement): void; close(root: HTMLElement): void }

function kit(): FreedayPopoverApi {
  const found = (window as unknown as { FreedayPopover?: Partial<FreedayPopoverApi> }).FreedayPopover;
  if (found === undefined || typeof found.init !== 'function' || typeof found.open !== 'function' || typeof found.close !== 'function') {
    throw new TypeError("FdyPopover: window.FreedayPopover.init/open/close is missing. Import '@cahyo-dimas/freeday' once at app entry.");
  }
  return found as FreedayPopoverApi;
}

export function FdyPopover(props: FdyPopoverProps): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const panelId: string = 'fdy-popover-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const titleId: string = `${panelId}-title`;
  const latest = useRef(props);
  latest.current = props;

  /* Custom DOM events: native listeners reading the latest props through a ref. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onOpen = (e: Event): void => { e.preventDefault(); latest.current.onOpenChange(true); };
    const onClose = (e: Event): void => { e.preventDefault(); latest.current.onOpenChange(false); };
    /* Bind explicitly: inside a data-fdy-ignore subtree (a drawer) initAll skips this root. */
    if (!kit().init(el)) {
      throw new TypeError('FdyPopover: the popover markup was not bound; the root has no trigger or panel.');
    }
    el.addEventListener('fdy-popover-open', onOpen);
    el.addEventListener('fdy-popover-close', onClose);
    return () => {
      el.removeEventListener('fdy-popover-open', onOpen);
      el.removeEventListener('fdy-popover-close', onClose);
      kit().close(el);
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    if (props.open) kit().open(el); else kit().close(el);
  }, [props.open]);

  /* A disabled trigger cannot take focus back, so a panel left open would be stranded behind it: close
     it and report false. Only the turn counts. */
  const wasDisabled = useRef<boolean>(props.triggerDisabled === true);
  useEffect((): void => {
    const disabled: boolean = props.triggerDisabled === true;
    const turned: boolean = disabled && !wasDisabled.current;
    wasDisabled.current = disabled;
    const el: HTMLDivElement | null = root.current;
    if (turned && el !== null && props.open) {
      kit().close(el);
      props.onOpenChange(false);
    }
  }, [props.triggerDisabled]);

  return (
    <div ref={root} id={props.id} data-fdy-popover="">
      <button className={props.triggerClass ?? 'fdy-btn fdy-btn--ghost'} type="button" aria-haspopup="dialog"
              aria-expanded="false" aria-controls={panelId} aria-label={props.triggerLabel}
              disabled={props.triggerDisabled === true}>{props.trigger}</button>
      <div className={props.align === 'end' ? 'fdy-popover fdy-popover--end' : 'fdy-popover'} id={panelId}
           role="dialog" aria-labelledby={titleId} hidden>
        <div className="fdy-popover__header"><h2 className="fdy-popover__title" id={titleId}>{props.title}</h2></div>
        {props.children}
      </div>
    </div>
  );
}
