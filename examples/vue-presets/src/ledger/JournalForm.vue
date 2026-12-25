<script setup lang="ts">
/* The journal form (spec §7.4): Jurnal baru, Edit and Salin sebagai baru. The form wraps the modal body
 * only, and the footer buttons are type="button" outside it: a form around header, body and footer would
 * take the dialog's flex column from them, and Enter in a field never saves. Messages show once a save was
 * tried and then follow every change; the totals always do. Batal, × and Escape (FdyModal's close) all go
 * through closeForm, which asks before it drops a change and does nothing while a save runs. */
import { computed, nextTick, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { FdyCfl, FdyDatepicker, FdyModal, singleRow } from '@cahyo-dimas/freeday/vue';
import { PERIODS, TODAY, postJournal, saveJournal } from './data';
import type { Journal, JournalInput } from './data';
import { checkJournal, draftsOf, formatAmount, parseAmount, toInput } from './ledger';
import type { JournalCheck, LineDraft } from './ledger';
import { ACCOUNT_COLUMNS, accountKey, accountRow, accountText, fetchAccounts } from './accounts';
import type { AccountRow } from './accounts';
import { DATEPICKER_TEXT } from './calendar';
import { ask, fail, postQuestion, succeed } from './feedback';

export type JournalFormMode = 'new' | 'edit' | 'copy';
/** One line as the form holds it: its draft, and a number that keys it and its element ids. */
interface FormLine { id: number; draft: LineDraft }
type AmountField = 'debit' | 'credit';

const props = defineProps<{
  open: boolean;
  mode: JournalFormMode;
  /** The journal Edit loads or Salin sebagai baru copies; null for a new journal. */
  source: Journal | null;
}>();
const emit = defineEmits<{
  /** Saved (and posted, when `posted`); the toast is shown. */
  saved: [journal: Journal, posted: boolean];
  /** Saved as a draft, but posting it failed: the register should show the draft; the form stays open. */
  kept: [journal: Journal];
  close: [];
}>();

const number: Ref<string | null> = ref(null);
const date: Ref<string> = ref(TODAY);
const description: Ref<string> = ref('');
const lines: Ref<FormLine[]> = ref([]);
/** A save was tried: the messages show from then on. */
const attempted: Ref<boolean> = ref(false);
/** The save button whose call is running, or null. */
const saving: Ref<'draft' | 'post' | null> = ref(null);
const formEl: Ref<HTMLFormElement | null> = ref(null);
const addLineEl: Ref<HTMLButtonElement | null> = ref(null);
const descEl: Ref<HTMLInputElement | null> = ref(null);
let lineSeq: number = 0;
/** The form's text when it opened (or was last saved), to tell whether it changed. */
let snapshot: string = '';
/** The "Buang perubahan?" answer while the form still waits for it, or null. */
let discard: Promise<boolean> | null = null;

const title: ComputedRef<string> = computed((): string => (number.value === null ? 'Jurnal baru' : `Edit ${number.value}`));
const drafts: ComputedRef<LineDraft[]> = computed((): LineDraft[] => lines.value.map((l: FormLine): LineDraft => l.draft));
const check: ComputedRef<JournalCheck> = computed((): JournalCheck => checkJournal(date.value, description.value, drafts.value, PERIODS));

function blankLine(): LineDraft { return { account: '', debit: '', credit: '', note: '' }; }
function formLine(draft: LineDraft): FormLine { lineSeq += 1; return { id: lineSeq, draft }; }
function readForm(): string { return JSON.stringify({ number: number.value, date: date.value, description: description.value, lines: drafts.value }); }

/* Each opening starts from its mode: new is dated today with two empty lines, edit loads the draft as
   saved, copy takes its description and lines as a new draft dated today. */
function reset(): void {
  const j: Journal | null = props.source;
  if (props.mode !== 'new' && j === null) throw new Error(`JournalForm: mode "${props.mode}" needs a source journal`);
  number.value = props.mode === 'edit' && j !== null ? j.number : null;
  date.value = props.mode === 'edit' && j !== null ? j.date : TODAY;
  description.value = props.mode === 'new' || j === null ? '' : j.description;
  lines.value = (props.mode === 'new' || j === null ? [blankLine(), blankLine()] : draftsOf(j)).map(formLine);
  attempted.value = false;
  saving.value = null;
  snapshot = readForm();
}
watch((): boolean => props.open, (open: boolean): void => {
  if (!open) return;
  reset();
  void nextTick((): void => descEl.value?.focus());
}, { immediate: true });

function setLine(id: number, patch: Partial<LineDraft>): void {
  lines.value = lines.value.map((l: FormLine): FormLine => (l.id === id ? { id, draft: { ...l.draft, ...patch } } : l));
}
function onAmount(id: number, field: AmountField, e: Event): void {
  setLine(id, field === 'debit' ? { debit: (e.target as HTMLInputElement).value } : { credit: (e.target as HTMLInputElement).value });
}
function onNote(id: number, e: Event): void { setLine(id, { note: (e.target as HTMLInputElement).value }); }
function onAccount(id: number, value: AccountRow | AccountRow[] | null): void {
  const row: AccountRow | null = singleRow(value);
  if (row === null) throw new Error(`JournalForm: line ${id} got no account from a picker that cannot be cleared`);
  setLine(id, { account: row.code });
}
function lineAccount(l: FormLine): AccountRow | null { return l.draft.account === '' ? null : accountRow(l.draft.account); }

async function addLine(): Promise<void> {
  const line: FormLine = formLine(blankLine());
  lines.value = [...lines.value, line];
  await nextTick();
  const trigger: HTMLElement | null | undefined = formEl.value?.querySelector<HTMLElement>(`[data-line="${line.id}"] .fdy-input-group__btn`);
  trigger?.focus();
}
function removeLine(id: number): void {
  lines.value = lines.value.filter((l: FormLine): boolean => l.id !== id);
  addLineEl.value?.focus();
}

/* What a line's message is about: the account for "Pilih akun", the amount that is not a number for
   "Nominal hanya angka", both amounts otherwise. */
function lineError(index: number): string | null { return attempted.value ? check.value.lineErrors[index] : null; }
function accountInvalid(index: number): boolean { return lineError(index) === 'Pilih akun'; }
function amountInvalid(index: number, l: FormLine, field: AmountField): boolean {
  const message: string | null = lineError(index);
  if (message === null || message === 'Pilih akun') return false;
  if (message === 'Nominal hanya angka') return parseAmount(l.draft[field]) === null;
  return true;
}
function shown(message: string | null): string | null { return attempted.value ? message : null; }

/** The form as the data module's input when every check passes. Otherwise null, with the messages shown
 *  and focus on the first field at fault. */
async function checkedInput(): Promise<JournalInput | null> {
  attempted.value = true;
  const c: JournalCheck = check.value;
  if (c.ok) return toInput(number.value, date.value, description.value, drafts.value);
  await nextTick();
  const first: HTMLElement | null | undefined = formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]');
  if (first !== null && first !== undefined) first.focus();
  else if (c.countError !== null) addLineEl.value?.focus();
  return null;
}

async function saveDraft(): Promise<void> {
  const input: JournalInput | null = await checkedInput();
  if (input === null) return;
  saving.value = 'draft';
  try {
    const saved: Journal = await saveJournal(input);
    succeed(`${saved.number} disimpan sebagai draft`);
    emit('saved', saved, false);
  } catch (err: unknown) {
    fail(err);
  } finally {
    saving.value = null;
  }
}
async function saveAndPost(): Promise<void> {
  const input: JournalInput | null = await checkedInput();
  if (input === null) return;
  if (!(await ask(postQuestion(input.number === null ? 'jurnal baru' : input.number, input.lines)))) return;
  saving.value = 'post';
  try {
    const saved: Journal = await saveJournal(input);
    const posted: Journal = await postJournal(saved.number).catch((err: unknown): never => keepSavedDraft(saved, err));
    succeed(`${posted.number} diposting`);
    emit('saved', posted, true);
  } catch (err: unknown) {
    fail(err);
  } finally {
    saving.value = null;
  }
}
/** The post failed after the save worked: the form becomes the saved draft's Edit, with that as its
 *  baseline, so closing does not ask about a journal that is already stored; the register shows it. The
 *  saved number goes into the form here, so a retry updates that draft and never saves a second copy,
 *  and the title reads Edit {no} only after such a failure. */
function keepSavedDraft(saved: Journal, err: unknown): never {
  number.value = saved.number;
  snapshot = readForm();
  emit('kept', saved);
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
  if (saving.value !== null) return;
  const pending: Promise<boolean> | null = discard;
  if (pending !== null) {
    if (await pending) return;
    /* Compared with the answer awaited, not with null: the asking call may not have cleared it yet. */
    const merged: Promise<boolean> | null = discard;
    if (merged !== null && merged !== pending) { await merged; return; }
  }
  if (readForm() === snapshot) { emit('close'); return; }
  const asked: Promise<boolean> = ask({ title: 'Buang perubahan?', acceptText: 'Buang', rejectText: 'Lanjut mengedit' });
  discard = asked;
  try {
    if (await asked) emit('close');
  } finally {
    if (discard === asked) discard = null;
  }
}
</script>

<template>
  <FdyModal id="journal-modal" :open="open" size="lg" :title="title" close-label="Tutup" @close="closeForm">
    <form ref="formEl" class="fdy-page-section" id="journal-form" novalidate @submit.prevent>
      <div class="fdy-form-grid">
        <div class="fdy-field">
          <span class="fdy-label" id="jf-date-label">Tanggal</span>
          <FdyDatepicker v-model="date" min="2026-12-01" max="2027-01-31" aria-labelledby="jf-date-label" describedby="jf-date-msg"
                         :invalid="shown(check.dateError) !== null" v-bind="DATEPICKER_TEXT" />
          <p class="fdy-help fdy-help--error" id="jf-date-msg" :hidden="shown(check.dateError) === null">{{ shown(check.dateError) }}</p>
        </div>
        <div class="fdy-field fdy-field--full">
          <label class="fdy-label" for="jf-desc">Keterangan</label>
          <input ref="descEl" class="fdy-input" id="jf-desc" :value="description" required
                 :aria-invalid="shown(check.descriptionError) !== null ? 'true' : undefined"
                 :aria-describedby="shown(check.descriptionError) !== null ? 'jf-desc-msg' : undefined"
                 @input="description = ($event.target as HTMLInputElement).value">
          <p v-if="shown(check.descriptionError) !== null" class="fdy-help fdy-help--error" id="jf-desc-msg">{{ shown(check.descriptionError) }}</p>
        </div>
      </div>
      <div class="fdy-page-section" id="jf-lines">
        <div v-for="(l, i) in lines" :key="l.id" :data-line="l.id" role="group" :aria-label="`Baris ${i + 1}`">
          <div class="fdy-filterbar">
            <div class="fdy-field fdy-field--w-lg">
              <label class="fdy-label" :for="`jf-l${l.id}-account`">Akun</label>
              <FdyCfl :id="`jf-l${l.id}-account`" :model-value="lineAccount(l)" :fetch-page="fetchAccounts" :columns="ACCOUNT_COLUMNS"
                      :display="accountText" :row-key="accountKey" title="Pilih akun" search-placeholder="Cari akun"
                      loading-text="Memuat akun…" empty-text="Tidak ada akun yang cocok." hint-text="Klik baris untuk memilihnya"
                      close-label="Tutup" open-label="Pilih akun" :invalid="accountInvalid(i)" :describedby="`jf-l${l.id}-msg`"
                      @update:model-value="(v: AccountRow | AccountRow[] | null) => onAccount(l.id, v)" />
            </div>
            <div class="fdy-field fdy-field--w-sm">
              <label class="fdy-label" :for="`jf-l${l.id}-debit`">Debit</label>
              <input class="fdy-input" :id="`jf-l${l.id}-debit`" data-field="debit" inputmode="decimal" :value="l.draft.debit"
                     :aria-invalid="amountInvalid(i, l, 'debit') ? 'true' : undefined" :aria-describedby="`jf-l${l.id}-msg`"
                     @input="onAmount(l.id, 'debit', $event)">
            </div>
            <div class="fdy-field fdy-field--w-sm">
              <label class="fdy-label" :for="`jf-l${l.id}-credit`">Kredit</label>
              <input class="fdy-input" :id="`jf-l${l.id}-credit`" data-field="credit" inputmode="decimal" :value="l.draft.credit"
                     :aria-invalid="amountInvalid(i, l, 'credit') ? 'true' : undefined" :aria-describedby="`jf-l${l.id}-msg`"
                     @input="onAmount(l.id, 'credit', $event)">
            </div>
            <div class="fdy-field fdy-field--w-grow">
              <label class="fdy-label" :for="`jf-l${l.id}-note`">Catatan</label>
              <input class="fdy-input" :id="`jf-l${l.id}-note`" data-field="note" :value="l.draft.note" :aria-describedby="`jf-l${l.id}-msg`"
                     @input="onNote(l.id, $event)">
            </div>
            <button class="fdy-btn fdy-btn--ghost fdy-btn--sm" type="button" data-remove-line @click="removeLine(l.id)">Hapus baris</button>
          </div>
          <p class="fdy-help fdy-help--error" :id="`jf-l${l.id}-msg`" :hidden="lineError(i) === null">{{ lineError(i) }}</p>
        </div>
      </div>
      <div>
        <button ref="addLineEl" class="fdy-btn fdy-btn--ghost" type="button" id="jf-add-line" @click="addLine">Tambah baris</button>
        <p class="fdy-help fdy-help--error" id="jf-count-msg" :hidden="shown(check.countError) === null">{{ shown(check.countError) }}</p>
      </div>
      <dl class="fdy-dl fdy-dl--rows" id="jf-totals">
        <dt>Total debit</dt><dd class="fdy-mono" id="jf-total-debit">{{ formatAmount(check.debit) }}</dd>
        <dt>Total kredit</dt><dd class="fdy-mono" id="jf-total-credit">{{ formatAmount(check.credit) }}</dd>
        <dt>Selisih</dt><dd class="fdy-mono" id="jf-total-diff">{{ formatAmount(Math.abs(check.debit - check.credit)) }}</dd>
      </dl>
      <p class="fdy-help fdy-help--error" id="jf-diff" role="status">{{ shown(check.diffError) ?? '' }}</p>
    </form>
    <template #footer>
      <!-- The footer itself does not wrap; .fdy-page__actions does, so on a phone Batal stays on screen. -->
      <div class="fdy-page__actions">
        <button class="fdy-btn fdy-btn--ghost" type="button" :disabled="saving !== null" @click="closeForm">Batal</button>
        <button class="fdy-btn fdy-btn--neutral" type="button" id="jf-save-draft" :disabled="saving !== null" @click="saveDraft">
          Simpan sebagai draft<span v-if="saving === 'draft'" class="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span>
        </button>
        <button class="fdy-btn" type="button" id="jf-save-post" :disabled="saving !== null" @click="saveAndPost">
          Simpan &amp; posting<span v-if="saving === 'post'" class="fdy-spinner fdy-spinner--sm" role="status" aria-label="Memproses"></span>
        </button>
      </div>
    </template>
  </FdyModal>
</template>
