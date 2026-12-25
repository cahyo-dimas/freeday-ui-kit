import type { JSX, ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';

// A controlled React wrapper over freeday's `.fdy-modal` native <dialog> (src/components/modal.css).
// React port of adapters/vue/components/FdyModal.vue: reconciles the reactive `open` boolean with a
// DOM element whose open/close is a method call, showModal()/close() guarded against the
// already-open/closed cases (showModal() on an open dialog throws), onCancel + preventDefault so Esc
// routes through app state instead of closing the DOM behind its back, and backdrop-click detection
// via `event.target === dialogEl`. Native <dialog> already gives the focus trap, focus restore,
// top-layer stacking and inert background. `dismissible` (default true) gates Esc + backdrop.

export interface FdyModalProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  /* 'cfl' is the choose-from-list width (46rem); see the Vue wrapper for why it was missing. */
  size?: 'sm' | 'md' | 'lg' | 'wide' | 'cfl';
  dismissible?: boolean;
  /** aria-label for the × button. Default 'Close'. */
  closeLabel?: string;
  footer?: ReactNode;
  children?: ReactNode;
}

export function FdyModal(props: FdyModalProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId: string = `${useId()}-title`;
  const dismissible: boolean = props.dismissible !== false;
  const modalClass: string = props.size !== undefined ? `fdy-modal fdy-modal--${props.size}` : 'fdy-modal';

  // Reconcile `open` with the dialog's method-driven state (runs on mount and whenever open changes).
  // showModal() on an already-open dialog throws, so guard both directions.
  useEffect((): void => {
    const el: HTMLDialogElement | null = dialogRef.current;
    if (el === null) return;
    if (props.open && !el.open) el.showModal();
    else if (!props.open && el.open) el.close();
  }, [props.open]);

  /* Escape is handled on keydown, not only through `cancel`. Chrome honours a prevented `cancel`
     once per user activation, so an app that keeps `open` true lost the dialog on the second Escape.
     A cancelled keydown never starts the close request. `cancel` and `close` stay as the backstop.
     An inner widget keeps an Escape it uses (WAI-ARIA APG). The listener sits on window, in the
     bubble phase, so the popover enhancer's document handler has decided first; a key it or any
     other widget consumed (defaultPrevented) is left alone. And the key must come from inside this
     dialog and not from a nested one: a choose-from-list renders its <dialog> inline and leaves
     Escape to that dialog's own cancel. */
  const onClose: () => void = props.onClose;
  useEffect((): (() => void) => {
    const onKeydown = (e: KeyboardEvent): void => {
      const el: HTMLDialogElement | null = dialogRef.current;
      if (e.key !== 'Escape' || e.defaultPrevented || el === null || !el.open) return;
      if (!(e.target instanceof Element) || e.target.closest('dialog') !== el) return;
      e.preventDefault();
      if (dismissible) onClose();
    };
    window.addEventListener('keydown', onKeydown);
    return (): void => window.removeEventListener('keydown', onKeydown);
  }, [dismissible, onClose]);

  return (
    <dialog
      ref={dialogRef}
      className={modalClass}
      aria-labelledby={titleId}
      onCancel={(e): void => {
        /* React hands this handler the cancel and close of a nested <dialog> (a choose-from-list) as
           if they bubbled. Only this dialog's own events are the modal's. */
        if (e.target !== dialogRef.current) return;
        e.preventDefault(); // stop the native close; app state stays the single source of truth
        if (dismissible) props.onClose();
      }}
      onClose={(e): void => {
        if (e.target !== dialogRef.current) return; // a nested dialog's close, see onCancel
        /* The dialog closed while the app still says open. Chrome's close watcher honours a prevented
           `cancel` once per user activation, so a second Escape with no click between closes the
           dialog regardless. Left alone, the app held open=true over a closed dialog and could not
           reopen it, since the value never changed. A dismissible modal reports the close; one that
           may not be dismissed is shown again, because that is what dismissible=false promises. */
        const el: HTMLDialogElement | null = dialogRef.current;
        if (!props.open || el === null) return;
        if (dismissible) props.onClose();
        else el.showModal();
      }}
      onClick={(e): void => {
        // The ::backdrop is not a separate element, target === the dialog box means a backdrop click.
        if (dismissible && e.target === dialogRef.current) props.onClose();
      }}
    >
      <div className="fdy-modal__header">
        <h3 id={titleId} className="fdy-modal__title">{props.title}</h3>
        {dismissible && (
          <button className="fdy-modal__close" type="button" aria-label={props.closeLabel ?? 'Close'} onClick={props.onClose}>&times;</button>
        )}
      </div>

      <div className="fdy-modal__body">{props.children}</div>

      {props.footer !== undefined && <div className="fdy-modal__footer">{props.footer}</div>}
    </dialog>
  );
}
