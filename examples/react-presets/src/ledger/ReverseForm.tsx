/* The reversal form (spec §7.7). Freeday.confirm has no input field, so this is a modal of its own: the
 * reversal date and a required reason. While the reversal saves, the form cannot be closed. The screen
 * mounts a fresh one for every opening (a new `key`), so each starts dated today with no reason. */
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactElement, RefObject } from 'react';
import { FdyDatepicker, FdyModal } from '@cahyo-dimas/freeday/react';
import { TODAY, reverseJournal } from './data';
import type { Journal, ReversalResult } from './data';
import { DATEPICKER_TEXT } from './calendar';
import { fail, succeed } from './feedback';

export interface ReverseFormProps {
  open: boolean;
  /** The posted journal to reverse; null while the form is closed. */
  source: Journal | null;
  onReversed: (result: ReversalResult) => void;
  onClose: () => void;
}

export function ReverseForm(props: ReverseFormProps): ReactElement {
  const [date, setDate] = useState<string>(TODAY);
  const [reason, setReason] = useState<string>('');
  const [attempted, setAttempted] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const reasonEl: RefObject<HTMLTextAreaElement | null> = useRef<HTMLTextAreaElement | null>(null);

  const title: string = props.source === null ? 'Balik jurnal' : `Balik ${props.source.number}`;
  const missing: boolean = attempted && reason.trim() === '';

  /* An opening is a mount (see above). This runs after FdyModal's own effect has shown the dialog. */
  useEffect((): void => {
    if (props.open) reasonEl.current?.focus();
  }, []);

  function close(): void {
    if (!saving) props.onClose();
  }
  /** An empty reason is refused (aria-invalid and its message, focus on the field); otherwise reverse. */
  async function save(): Promise<void> {
    const j: Journal | null = props.source;
    if (j === null) throw new Error('ReverseForm: save with no journal to reverse');
    setAttempted(true);
    if (reason.trim() === '') {
      reasonEl.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const result: ReversalResult = await reverseJournal(j.number, date, reason);
      succeed(`${j.number} dibalik dengan ${result.reversal.number}`);
      props.onReversed(result);
    } catch (err: unknown) {
      fail(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div id="reverse-modal">
      <FdyModal open={props.open} size="sm" title={title} closeLabel="Tutup" onClose={close} footer={(
        <>
          <button className="fdy-btn fdy-btn--ghost" type="button" disabled={saving} onClick={close}>Batal</button>
          <button className="fdy-btn" type="button" id="rv-save" disabled={saving} onClick={(): void => { void save(); }}>
            Balik jurnal{saving ? <span className="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span> : null}
          </button>
        </>
      )}>
        <form className="fdy-page-section" id="reverse-form" noValidate onSubmit={(e: FormEvent<HTMLFormElement>): void => e.preventDefault()}>
          <div className="fdy-field fdy-field--full">
            <span className="fdy-label" id="rv-date-label">Tanggal pembalikan</span>
            <FdyDatepicker value={date} onChange={setDate} min="2026-12-01" max="2027-01-31" ariaLabelledby="rv-date-label" {...DATEPICKER_TEXT} />
          </div>
          <div className="fdy-field fdy-field--full">
            <label className="fdy-label" htmlFor="rv-reason">Alasan</label>
            <textarea ref={reasonEl} className="fdy-textarea" id="rv-reason" rows={3} required value={reason}
                      aria-invalid={missing ? 'true' : undefined} aria-describedby={missing ? 'rv-reason-msg' : undefined}
                      onChange={(e: ChangeEvent<HTMLTextAreaElement>): void => setReason(e.target.value)}></textarea>
            {missing ? <p className="fdy-help fdy-help--error" id="rv-reason-msg">Alasan wajib diisi</p> : null}
          </div>
        </form>
      </FdyModal>
    </div>
  );
}
