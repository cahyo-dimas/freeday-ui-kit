/* The journal form (spec §7.4): Jurnal baru, Edit and Salin sebagai baru. The form wraps the modal body
 * only, and the footer buttons are type="button" outside it: a form around header, body and footer would
 * take the dialog's flex column from them, and Enter in a field never saves. Messages show once a save was
 * tried and then follow every change; the totals always do. Batal, × and Escape (FdyModal's onClose) all go
 * through closeForm, which asks before it drops a change and does nothing while a save runs.
 * The screen mounts a fresh form for every opening (a new `key`), so each starts from its mode. */
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactElement, RefObject } from 'react';
import { FdyCfl, FdyDatepicker, FdyModal, singleRow } from '@cahyo-dimas/freeday/react';
import { PERIODS, TODAY, postJournal, saveJournal } from './data';
import type { Journal, JournalInput } from './data';
import { checkJournal, draftsOf, formatAmount, parseAmount, toInput } from './ledger';
import type { JournalCheck, LineDraft } from './ledger';
import { ACCOUNT_COLUMNS, accountKey, accountRow, accountText, fetchAccounts } from './accounts';
import type { AccountRow } from './accounts';
import { DATEPICKER_TEXT } from './calendar';
import { ask, fail, postQuestion, succeed } from './feedback';
import { useAfterRender } from './useAfterRender';

export type JournalFormMode = 'new' | 'edit' | 'copy';
/** One line as the form holds it: its draft, and a number that keys it and its element ids. */
interface FormLine { id: number; draft: LineDraft }
/** What the reader can change; its JSON tells whether the form changed since it opened or last saved. */
interface FormState { number: string | null; date: string; description: string; lines: FormLine[] }
type AmountField = 'debit' | 'credit';
type SaveKind = 'draft' | 'post';

export interface JournalFormProps {
  open: boolean;
  mode: JournalFormMode;
  /** The journal Edit loads or Salin sebagai baru copies; null for a new journal. */
  source: Journal | null;
  /** Saved (and posted, when `posted`); the toast is shown. */
  onSaved: (journal: Journal, posted: boolean) => void;
  /** Saved as a draft, but posting it failed: the register should show the draft; the form stays open. */
  onKept: (journal: Journal) => void;
  onClose: () => void;
}

function blankLine(): LineDraft { return { account: '', debit: '', credit: '', note: '' }; }
/* Each opening starts from its mode: new is dated today with two empty lines, edit loads the draft as
   saved, copy takes its description and lines as a new draft dated today. */
function startOf(mode: JournalFormMode, source: Journal | null): FormState {
  if (mode !== 'new' && source === null) throw new Error(`JournalForm: mode "${mode}" needs a source journal`);
  const drafts: LineDraft[] = mode === 'new' || source === null ? [blankLine(), blankLine()] : draftsOf(source);
  return {
    number: mode === 'edit' && source !== null ? source.number : null,
    date: mode === 'edit' && source !== null ? source.date : TODAY,
    description: mode === 'new' || source === null ? '' : source.description,
    lines: drafts.map((draft: LineDraft, i: number): FormLine => ({ id: i + 1, draft })),
  };
}
function draftsIn(f: FormState): LineDraft[] { return f.lines.map((l: FormLine): LineDraft => l.draft); }
function textOf(f: FormState): string {
  return JSON.stringify({ number: f.number, date: f.date, description: f.description, lines: draftsIn(f) });
}

export function JournalForm(props: JournalFormProps): ReactElement {
  const [form, setForm] = useState<FormState>((): FormState => startOf(props.mode, props.source));
  /** A save was tried: the messages show from then on. */
  const [attempted, setAttempted] = useState<boolean>(false);
  /** The save button whose call is running, or null. */
  const [saving, setSaving] = useState<SaveKind | null>(null);
  const formEl: RefObject<HTMLFormElement | null> = useRef<HTMLFormElement | null>(null);
  const addLineEl: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement | null>(null);
  const descEl: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement | null>(null);
  /** The form as last rendered, for the async save paths, which outlive the render that started them. */
  const latest: RefObject<FormState> = useRef<FormState>(form);
  latest.current = form;
  /** The form's text when it opened (or was last saved), to tell whether it changed. */
  const snapshot: RefObject<string> = useRef<string>(textOf(form));
  /** The highest line id given out. */
  const lastId: RefObject<number> = useRef<number>(form.lines.length);
  /** The "Buang perubahan?" answer while the form still waits for it, or null. */
  const discard: RefObject<Promise<boolean> | null> = useRef<Promise<boolean> | null>(null);
  const after: (fn: () => void) => void = useAfterRender();

  const title: string = form.number === null ? 'Jurnal baru' : `Edit ${form.number}`;
  const drafts: LineDraft[] = draftsIn(form);
  const check: JournalCheck = checkJournal(form.date, form.description, drafts, PERIODS);

  /* An opening is a mount (see above). This runs after FdyModal's own effect has shown the dialog. */
  useEffect((): void => {
    if (props.open) descEl.current?.focus();
  }, []);

  function setLine(id: number, patch: Partial<LineDraft>): void {
    setForm((f: FormState): FormState => ({
      ...f, lines: f.lines.map((l: FormLine): FormLine => (l.id === id ? { id, draft: { ...l.draft, ...patch } } : l)),
    }));
  }
  function onAmount(id: number, field: AmountField, value: string): void {
    setLine(id, field === 'debit' ? { debit: value } : { credit: value });
  }
  function onAccount(id: number, value: AccountRow | AccountRow[] | null): void {
    const row: AccountRow | null = singleRow(value);
    if (row === null) throw new Error(`JournalForm: line ${id} got no account from a picker that cannot be cleared`);
    setLine(id, { account: row.code });
  }
  function lineAccount(l: FormLine): AccountRow | null { return l.draft.account === '' ? null : accountRow(l.draft.account); }

  function addLine(): void {
    const id: number = lastId.current + 1;
    lastId.current = id;
    setForm((f: FormState): FormState => ({ ...f, lines: [...f.lines, { id, draft: blankLine() }] }));
    after((): void => {
      formEl.current?.querySelector<HTMLElement>(`[data-line="${id}"] .fdy-input-group__btn`)?.focus();
    });
  }
  function removeLine(id: number): void {
    setForm((f: FormState): FormState => ({ ...f, lines: f.lines.filter((l: FormLine): boolean => l.id !== id) }));
    addLineEl.current?.focus();
  }

  /* What a line's message is about: the account for "Pilih akun", the amount that is not a number for
     "Nominal hanya angka", both amounts otherwise. */
  function lineError(index: number): string | null { return attempted ? check.lineErrors[index] : null; }
  function accountInvalid(index: number): boolean { return lineError(index) === 'Pilih akun'; }
  function amountInvalid(index: number, l: FormLine, field: AmountField): boolean {
    const message: string | null = lineError(index);
    if (message === null || message === 'Pilih akun') return false;
    if (message === 'Nominal hanya angka') return parseAmount(l.draft[field]) === null;
    return true;
  }
  function shown(message: string | null): string | null { return attempted ? message : null; }

  /** The form as the data module's input when every check passes. Otherwise null, with the messages shown
   *  and focus on the first field at fault once they render. */
  function checkedInput(): JournalInput | null {
    setAttempted(true);
    if (check.ok) return toInput(form.number, form.date, form.description, drafts);
    const countError: string | null = check.countError;
    after((): void => {
      const first: HTMLElement | null | undefined = formEl.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (first !== null && first !== undefined) first.focus();
      else if (countError !== null) addLineEl.current?.focus();
    });
    return null;
  }

  async function saveDraft(): Promise<void> {
    const input: JournalInput | null = checkedInput();
    if (input === null) return;
    setSaving('draft');
    try {
      const saved: Journal = await saveJournal(input);
      succeed(`${saved.number} disimpan sebagai draft`);
      props.onSaved(saved, false);
    } catch (err: unknown) {
      fail(err);
    } finally {
      setSaving(null);
    }
  }
  async function saveAndPost(): Promise<void> {
    const input: JournalInput | null = checkedInput();
    if (input === null) return;
    if (!(await ask(postQuestion(input.number === null ? 'jurnal baru' : input.number, input.lines)))) return;
    setSaving('post');
    try {
      const saved: Journal = await saveJournal(input);
      const posted: Journal = await postJournal(saved.number).catch((err: unknown): never => keepSavedDraft(saved, err));
      succeed(`${posted.number} diposting`);
      props.onSaved(posted, true);
    } catch (err: unknown) {
      fail(err);
    } finally {
      setSaving(null);
    }
  }
  /** The post failed after the save worked: the form becomes the saved draft's Edit, with that as its
   *  baseline, so closing does not ask about a journal that is already stored; the register shows it. The
   *  saved number goes into the form here, so a retry updates that draft and never saves a second copy,
   *  and the title reads Edit {no} only after such a failure. */
  function keepSavedDraft(saved: Journal, err: unknown): never {
    const kept: FormState = { ...latest.current, number: saved.number };
    setForm(kept);
    snapshot.current = textOf(kept);
    props.onKept(saved);
    throw err;
  }

  /** The confirmation leaves the page, and focus is back in the form, before its answer arrives: the kit
   *  settles an Escape on the dialog's close event, a task later. A close request in that gap waits for the
   *  answer instead of being dropped: a discard has closed the form, keep editing lets the request ask again.
   *  Every request in one gap is one intention (a held Escape repeats): the first to see the answer asks once
   *  more, and the rest wait for that question's answer and stop, so keeping the edit on it ends them all.
   *  While the confirmation is open no request gets here, because it is modal and FdyModal takes an Escape
   *  only from inside its own dialog. */
  async function closeForm(): Promise<void> {
    if (saving !== null) return;
    const pending: Promise<boolean> | null = discard.current;
    if (pending !== null) {
      if (await pending) return;
      /* Compared with the answer awaited, not with null: the asking call may not have cleared it yet. */
      const merged: Promise<boolean> | null = discard.current;
      if (merged !== null && merged !== pending) { await merged; return; }
    }
    if (textOf(latest.current) === snapshot.current) { props.onClose(); return; }
    const asked: Promise<boolean> = ask({ title: 'Buang perubahan?', acceptText: 'Buang', rejectText: 'Lanjut mengedit' });
    discard.current = asked;
    try {
      if (await asked) props.onClose();
    } finally {
      if (discard.current === asked) discard.current = null;
    }
  }
  const onClose = (): void => { void closeForm(); };

  return (
    <div id="journal-modal">
      <FdyModal open={props.open} size="lg" title={title} closeLabel="Tutup" onClose={onClose} footer={(
        /* The footer itself does not wrap; .fdy-page__actions does, so on a phone Batal stays on screen. */
        <div className="fdy-page__actions">
          <button className="fdy-btn fdy-btn--ghost" type="button" disabled={saving !== null} onClick={onClose}>Batal</button>
          <button className="fdy-btn fdy-btn--neutral" type="button" id="jf-save-draft" disabled={saving !== null} onClick={(): void => { void saveDraft(); }}>
            Simpan sebagai draft{saving === 'draft' ? <span className="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span> : null}
          </button>
          <button className="fdy-btn" type="button" id="jf-save-post" disabled={saving !== null} onClick={(): void => { void saveAndPost(); }}>
            Simpan &amp; posting{saving === 'post' ? <span className="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span> : null}
          </button>
        </div>
      )}>
        <form ref={formEl} className="fdy-page-section" id="journal-form" noValidate onSubmit={(e: FormEvent<HTMLFormElement>): void => e.preventDefault()}>
          <div className="fdy-form-grid">
            <div className="fdy-field">
              <span className="fdy-label" id="jf-date-label">Tanggal</span>
              <FdyDatepicker value={form.date} onChange={(v: string): void => setForm((f: FormState): FormState => ({ ...f, date: v }))}
                             min="2026-12-01" max="2027-01-31" ariaLabelledby="jf-date-label" describedby="jf-date-msg"
                             invalid={shown(check.dateError) !== null} {...DATEPICKER_TEXT} />
              <p className="fdy-help fdy-help--error" id="jf-date-msg" hidden={shown(check.dateError) === null}>{shown(check.dateError)}</p>
            </div>
            <div className="fdy-field fdy-field--full">
              <label className="fdy-label" htmlFor="jf-desc">Keterangan</label>
              <input ref={descEl} className="fdy-input" id="jf-desc" value={form.description} required
                     aria-invalid={shown(check.descriptionError) !== null ? 'true' : undefined}
                     aria-describedby={shown(check.descriptionError) !== null ? 'jf-desc-msg' : undefined}
                     onChange={(e: ChangeEvent<HTMLInputElement>): void => { const v: string = e.target.value; setForm((f: FormState): FormState => ({ ...f, description: v })); }} />
              {shown(check.descriptionError) !== null ? <p className="fdy-help fdy-help--error" id="jf-desc-msg">{shown(check.descriptionError)}</p> : null}
            </div>
          </div>
          <div className="fdy-page-section" id="jf-lines">
            {form.lines.map((l: FormLine, i: number): ReactElement => (
              <div key={l.id} data-line={l.id} role="group" aria-label={`Baris ${i + 1}`}>
                <div className="fdy-filterbar">
                  <div className="fdy-field fdy-field--w-lg">
                    <label className="fdy-label" htmlFor={`jf-l${l.id}-account`}>Akun</label>
                    <FdyCfl<AccountRow> id={`jf-l${l.id}-account`} value={lineAccount(l)} fetchPage={fetchAccounts} columns={ACCOUNT_COLUMNS}
                                        display={accountText} rowKey={accountKey} title="Pilih akun" searchPlaceholder="Cari akun"
                                        loadingText="Memuat akun…" emptyText="Tidak ada akun yang cocok." hintText="Klik baris untuk memilihnya"
                                        closeLabel="Tutup" openLabel="Pilih akun" invalid={accountInvalid(i)} describedby={`jf-l${l.id}-msg`}
                                        onChange={(v: AccountRow | AccountRow[] | null): void => onAccount(l.id, v)} />
                  </div>
                  <div className="fdy-field fdy-field--w-sm">
                    <label className="fdy-label" htmlFor={`jf-l${l.id}-debit`}>Debit</label>
                    <input className="fdy-input" id={`jf-l${l.id}-debit`} data-field="debit" inputMode="decimal" value={l.draft.debit}
                           aria-invalid={amountInvalid(i, l, 'debit') ? 'true' : undefined} aria-describedby={`jf-l${l.id}-msg`}
                           onChange={(e: ChangeEvent<HTMLInputElement>): void => onAmount(l.id, 'debit', e.target.value)} />
                  </div>
                  <div className="fdy-field fdy-field--w-sm">
                    <label className="fdy-label" htmlFor={`jf-l${l.id}-credit`}>Kredit</label>
                    <input className="fdy-input" id={`jf-l${l.id}-credit`} data-field="credit" inputMode="decimal" value={l.draft.credit}
                           aria-invalid={amountInvalid(i, l, 'credit') ? 'true' : undefined} aria-describedby={`jf-l${l.id}-msg`}
                           onChange={(e: ChangeEvent<HTMLInputElement>): void => onAmount(l.id, 'credit', e.target.value)} />
                  </div>
                  <div className="fdy-field fdy-field--w-grow">
                    <label className="fdy-label" htmlFor={`jf-l${l.id}-note`}>Catatan</label>
                    <input className="fdy-input" id={`jf-l${l.id}-note`} data-field="note" value={l.draft.note} aria-describedby={`jf-l${l.id}-msg`}
                           onChange={(e: ChangeEvent<HTMLInputElement>): void => setLine(l.id, { note: e.target.value })} />
                  </div>
                  <button className="fdy-btn fdy-btn--ghost fdy-btn--sm" type="button" data-remove-line="" onClick={(): void => removeLine(l.id)}>Hapus baris</button>
                </div>
                <p className="fdy-help fdy-help--error" id={`jf-l${l.id}-msg`} hidden={lineError(i) === null}>{lineError(i)}</p>
              </div>
            ))}
          </div>
          <div>
            <button ref={addLineEl} className="fdy-btn fdy-btn--ghost" type="button" id="jf-add-line" onClick={addLine}>Tambah baris</button>
            <p className="fdy-help fdy-help--error" id="jf-count-msg" hidden={shown(check.countError) === null}>{shown(check.countError)}</p>
          </div>
          <dl className="fdy-dl fdy-dl--rows" id="jf-totals">
            <dt>Total debit</dt><dd className="fdy-mono" id="jf-total-debit">{formatAmount(check.debit)}</dd>
            <dt>Total kredit</dt><dd className="fdy-mono" id="jf-total-credit">{formatAmount(check.credit)}</dd>
            <dt>Selisih</dt><dd className="fdy-mono" id="jf-total-diff">{formatAmount(Math.abs(check.debit - check.credit))}</dd>
          </dl>
          <p className="fdy-help fdy-help--error" id="jf-diff" role="status">{shown(check.diffError) ?? ''}</p>
        </form>
      </FdyModal>
    </div>
  );
}
