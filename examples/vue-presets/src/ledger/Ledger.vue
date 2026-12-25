<script setup lang="ts">
/* The ledger screen (spec §6, §7) from the kit's typed wrappers: the register of one account for one
 * period, its filters and summary, the open journal beside it (from 1280px) or in a drawer, and the
 * actions that change journals. The read side comes first, then the write side. */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { FdyAppShell, FdyCfl, FdyDrawer, FdyMenu, FdyMonthpicker, FdyTable, singleRow, useLoad } from '@cahyo-dimas/freeday/vue';
import type { FdyMenuRow, FdyTableColumn, LoadState, UseLoadReturn } from '@cahyo-dimas/freeday/vue';
import { ACCOUNTS, COMPANY, DEFAULT_ACCOUNT, DEFAULT_PERIOD, PERIODS, deleteJournal, findJournal, loadRegister, postJournal } from './data';
import type { Account, Journal, JournalStatus, Period, Register, ReversalResult } from './data';
import { BADGE, STATUS_LABEL, filtering, formatAmount, formatDate, formatSide, matches, registerRows, totals } from './ledger';
import type { RegisterRow, Totals } from './ledger';
import { ACCOUNT_COLUMNS, accountKey, accountRow, accountText, fetchAccounts } from './accounts';
import type { AccountRow } from './accounts';
import { ACTION_LABEL, actionNamed, actionsOf } from './actions';
import type { DetailAction } from './actions';
import { ask, fail, postQuestion, succeed } from './feedback';
import { PHONE, WIDE } from './layout';
import { useMedia } from './useMedia';
import LedgerDetail from './LedgerDetail.vue';
import JournalForm from './JournalForm.vue';
import type { JournalFormMode } from './JournalForm.vue';
import ReverseForm from './ReverseForm.vue';
import { MONTHPICKER_TEXT } from './calendar';
import LedgerIcon from './LedgerIcon.vue';
import type { IconName } from './icons';

type View = 'ledger' | 'elsewhere';
type TotalKey = keyof Totals;
interface NavItem { href: string; label: string; icon: IconName }
interface StateBox { className: string; icon: IconName; title: string; text: string; action: 'retry' | 'new' | 'clear-filters'; label: string }
/** One item of the summary: its figure, its label's id, its icon and tone, and the operator before it. */
/** The kit's eight categorical tones (.fdy-icon-chip--tone-N). */
type Tone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
/** The equation's operators; the opening balance has none. */
type Operator = '' | '+' | '−' | '=';
interface TotalItem { key: TotalKey; id: string | undefined; icon: IconName; tone: Tone; op: Operator }

const NAV: readonly NavItem[] = [
  { href: '#buku-besar', label: 'Buku besar', icon: 'bookOpen' }, { href: '#akun', label: 'Akun', icon: 'listTree' },
  { href: '#laporan', label: 'Laporan', icon: 'chartColumn' }, { href: '#periode', label: 'Periode', icon: 'calendar' },
];
/** The destinations outside this example; any other hash (the skip link's #main too) is the ledger. */
const OUTSIDE: readonly string[] = ['#akun', '#laporan', '#periode'];
const STATUSES: readonly JournalStatus[] = ['draft', 'posted', 'reversed'];
/** The summary as the ledger equation: Saldo awal + Total debit − Total kredit = Saldo akhir. */
const TOTALS: readonly TotalItem[] = [
  { key: 'opening', id: undefined, icon: 'wallet', tone: 1, op: '' },
  { key: 'debit', id: 'summary-debit-label', icon: 'arrowDownLeft', tone: 3, op: '+' },
  { key: 'credit', id: 'summary-credit-label', icon: 'arrowUpRight', tone: 5, op: '−' },
  { key: 'closing', id: undefined, icon: 'scale', tone: 7, op: '=' },
];

const phone: Ref<boolean> = useMedia(PHONE);
const wide: Ref<boolean> = useMedia(WIDE);

/* ---- Read side: load, filters, selection, layout, navigation ------------------------------------- */

const period: Ref<string> = ref(DEFAULT_PERIOD);
const account: Ref<string> = ref(DEFAULT_ACCOUNT);
const query: Ref<string> = ref('');
const statuses: Ref<JournalStatus[]> = ref([]);
/** The journal whose detail is open, kept while its drawer is closed: it is still the selection. */
const current: Ref<string | null> = ref(null);
/** The location hash, kept in step by hashchange: it picks the view and the current nav item. */
const hash: Ref<string> = ref(location.hash);
const view: ComputedRef<View> = computed((): View => (OUTSIDE.includes(hash.value) ? 'elsewhere' : 'ledger'));
const drawerOpen: Ref<boolean> = ref(false);
/** The row that opened the drawer; refocused on close when the journal has no row of its own. */
let opener: HTMLElement | null = null;

const { state, load }: UseLoadReturn<Register> = useLoad((signal: AbortSignal): Promise<Register> => loadRegister(period.value, account.value, signal));
watch([period, account], (): void => {
  current.value = null;
  void load();
}, { immediate: true });

function accountOf(code: string): Account {
  const a: Account | undefined = ACCOUNTS.find((x: Account): boolean => x.code === code);
  if (a === undefined) throw new Error(`Ledger: unknown account "${code}"`);
  return a;
}
function periodOf(id: string): Period {
  const p: Period | undefined = PERIODS.find((x: Period): boolean => x.id === id);
  if (p === undefined) throw new Error(`Ledger: unknown period "${id}"`);
  return p;
}
function byId(id: string): HTMLElement {
  const found: HTMLElement | null = document.getElementById(id);
  if (found === null) throw new Error(`Ledger: no element #${id}`);
  return found;
}

const register: ComputedRef<Register | null> = computed((): Register | null => (state.value.status === 'ready' ? state.value.data : null));
/* While a load runs (or after it failed) the open journal keeps its detail; the answer decides what follows. */
const shownRegister: ComputedRef<Register | null> = computed((): Register | null => {
  const s: LoadState<Register> = state.value;
  if (s.status === 'ready') return s.data;
  return s.status === 'idle' ? null : s.previous;
});
const loading: ComputedRef<boolean> = computed((): boolean => state.value.status === 'idle' || state.value.status === 'loading');
const accountNow: ComputedRef<Account> = computed((): Account => accountOf(account.value));
const title: ComputedRef<string> = computed((): string => `${accountNow.value.code} ${accountNow.value.name}`);
const narrowed: ComputedRef<boolean> = computed((): boolean => filtering(query.value, statuses.value));
const allRows: ComputedRef<RegisterRow[]> = computed((): RegisterRow[] => (register.value === null ? [] : registerRows(register.value, accountNow.value)));
const shownRows: ComputedRef<RegisterRow[]> = computed((): RegisterRow[] => allRows.value.filter((r: RegisterRow): boolean => matches(r, query.value, statuses.value)));
const figures: ComputedRef<Record<TotalKey, string>> = computed((): Record<TotalKey, string> => {
  if (register.value === null) return { opening: '—', debit: '—', credit: '—', closing: '—' };
  const t: Totals = totals(register.value.opening, allRows.value, shownRows.value);
  return { opening: formatAmount(t.opening), debit: formatAmount(t.debit), credit: formatAmount(t.credit), closing: formatAmount(t.closing) };
});
function totalLabel(key: TotalKey): string {
  const base: Record<TotalKey, string> = { opening: 'Saldo awal', debit: 'Total debit', credit: 'Total kredit', closing: 'Saldo akhir' };
  return narrowed.value && (key === 'debit' || key === 'credit') ? `${base[key]} (terlihat)` : base[key];
}
/** The box #register-state holds instead of the register, or null while the register shows. An error is
 *  never the empty state, and it is shown, not logged. */
const stateBox: ComputedRef<StateBox | null> = computed((): StateBox | null => {
  if (state.value.status === 'error') {
    return { className: 'fdy-state fdy-state--danger', icon: 'cloudOff', title: 'Transaksi gagal dimuat', text: 'Periksa koneksi, lalu coba lagi.', action: 'retry', label: 'Coba lagi' };
  }
  if (register.value === null) return null;
  if (allRows.value.length === 0) return { className: 'fdy-state', icon: 'inbox', title: `Belum ada transaksi di ${periodOf(period.value).label}`, text: '', action: 'new', label: 'Jurnal baru' };
  if (shownRows.value.length === 0) return { className: 'fdy-state', icon: 'searchX', title: 'Tidak ada transaksi yang cocok', text: '', action: 'clear-filters', label: 'Hapus filter' };
  return null;
});

function balanceText(r: RegisterRow): string { return r.balance === null ? '—' : formatAmount(r.balance); }
function rowKey(r: RegisterRow): string { return r.journal.number; }
/* The running balance leaves the table while a filter is on: it would read as the account's balance. */
const columns: ComputedRef<FdyTableColumn<RegisterRow>[]> = computed((): FdyTableColumn<RegisterRow>[] => [
  { key: 'date', label: 'Tanggal', nowrap: true, freeze: true, value: (r: RegisterRow): string => formatDate(r.journal.date) },
  { key: 'number', label: 'No.', mono: true, nowrap: true, freeze: true, value: (r: RegisterRow): string => r.journal.number },
  { key: 'description', label: 'Keterangan', value: (r: RegisterRow): string => r.journal.description },
  { key: 'debit', label: 'Debit (Rp)', align: 'right', mono: true, value: (r: RegisterRow): string => formatSide(r.debit) },
  { key: 'credit', label: 'Kredit (Rp)', align: 'right', mono: true, value: (r: RegisterRow): string => formatSide(r.credit) },
  ...(narrowed.value ? [] : [{ key: 'balance', label: 'Saldo (Rp)', align: 'right', mono: true, value: balanceText } satisfies FdyTableColumn<RegisterRow>]),
  { key: 'status', label: 'Status', value: (r: RegisterRow): string => STATUS_LABEL[r.journal.status] },
  { key: 'actions', label: 'Aksi', labelHidden: true, value: (): string => '' },
]);

const accountPicked: ComputedRef<AccountRow> = computed((): AccountRow => accountRow(account.value));
function pickAccount(value: AccountRow | AccountRow[] | null): void {
  const row: AccountRow | null = singleRow(value);
  if (row === null) throw new Error('Ledger: the account picker cannot be cleared, yet it reported no account');
  account.value = row.code;
}
function toggleStatus(s: JournalStatus): void {
  statuses.value = statuses.value.includes(s) ? statuses.value.filter((x: JournalStatus): boolean => x !== s) : [...statuses.value, s];
}
function clearFilters(): void {
  query.value = '';
  statuses.value = [];
  byId('search').focus();
}

/** The visible register row (table or list) of journal `number`, or null. A table row is found by the
 *  text of its No. cell, as the DOM contract says (spec §9.3). */
function rowFor(number: string): HTMLElement | null {
  const tableRows: HTMLElement[] = [...document.querySelectorAll<HTMLElement>('#register tbody tr')]
    .filter((r: HTMLElement): boolean => r.children[1]?.textContent?.trim() === number);
  const listRows: HTMLElement[] = [...document.querySelectorAll<HTMLElement>('#register-list .fdy-list__row[data-number]')]
    .filter((r: HTMLElement): boolean => r.dataset.number === number);
  const hit: HTMLElement | undefined = [...tableRows, ...listRows].find((r: HTMLElement): boolean => r.getClientRects().length > 0);
  return hit === undefined ? null : hit;
}

/** Open journal `number`: mark its row and fill the detail; below 1280 also open the drawer and move
 *  focus to its title. `from` is the row that opened the drawer (null when the drawer is already open,
 *  as for the links between a journal and its reversal). */
function select(number: string, from: HTMLElement | null): void {
  current.value = number;
  if (wide.value) return;
  if (!drawerOpen.value) {
    opener = from;
    drawerOpen.value = true;
  }
  void nextTick(focusDetailTitle);
}
/** Focus the open journal's title, or #main when the detail shows none. */
function focusDetailTitle(): void {
  const title: HTMLElement | null = document.getElementById('detail-title');
  (title === null ? byId('main') : title).focus();
}
function onRowActivate(r: RegisterRow): void { select(r.journal.number, rowFor(r.journal.number)); }
function onListRow(number: string, e: MouseEvent): void { select(number, e.currentTarget instanceof HTMLElement ? e.currentTarget : null); }

/* Closing the drawer returns focus to the open journal's row. An action taken in the drawer reloads the
   register, so that row may be a new element; failing that the opener, failing that #main. */
function closeDrawer(): void {
  drawerOpen.value = false;
  void nextTick((): void => {
    const row: HTMLElement | null = current.value === null ? null : rowFor(current.value);
    const back: HTMLElement | null = row !== null ? row : opener !== null && opener.isConnected ? opener : null;
    opener = null;
    (back === null ? byId('main') : back).focus();
  });
}
watch(wide, (isWide: boolean): void => { if (isWide) drawerOpen.value = false; });

const active: ComputedRef<string> = computed((): string => (view.value === 'ledger' ? '#buku-besar' : hash.value));
/* A change of view moves focus to #main, so the reader starts at the top of what replaced the page. */
function onHashChange(): void {
  const before: View = view.value;
  hash.value = location.hash;
  if (view.value !== before) void nextTick((): void => byId('main').focus());
}
function backToLedger(): void { location.hash = '#buku-besar'; }
onMounted((): void => window.addEventListener('hashchange', onHashChange));
onBeforeUnmount((): void => window.removeEventListener('hashchange', onHashChange));

async function onStateAction(action: StateBox['action']): Promise<void> {
  if (action === 'clear-filters') { clearFilters(); return; }
  if (action === 'new') { openForm('new', null); return; }
  await load();
  byId('main').focus();
}

/* ---- Write side: the journal form, posting, deleting, reversing (spec §7.3 to §7.7) -------------- */

const formOpen: Ref<boolean> = ref(false);
const formMode: Ref<JournalFormMode> = ref('new');
const formSource: Ref<Journal | null> = ref(null);
const reverseOpen: Ref<boolean> = ref(false);
const reverseSource: Ref<Journal | null> = ref(null);
/** The detail action whose change is running: the other actions and the row menus wait for it. */
const pending: Ref<DetailAction | null> = ref(null);
const menuFor: Ref<string | null> = ref(null);

const detailJournal: ComputedRef<Journal | null> = computed((): Journal | null => {
  const r: Register | null = shownRegister.value;
  const hit: Journal | undefined = current.value === null || r === null ? undefined : r.journals.find((j: Journal): boolean => j.number === current.value);
  return hit === undefined ? null : hit;
});
function currentJournal(): Journal {
  const r: Register | null = register.value;
  const j: Journal | undefined = r === null ? undefined : r.journals.find((x: Journal): boolean => x.number === current.value);
  if (j === undefined) throw new Error(`Ledger: journal "${current.value}" is not in the register (load ${state.value.status})`);
  return j;
}
function menuItems(j: Journal): FdyMenuRow[] {
  return actionsOf(j).map((key: DetailAction): FdyMenuRow => ({ key, label: ACTION_LABEL[key], danger: key === 'delete' }));
}

function openForm(mode: JournalFormMode, source: Journal | null): void {
  formMode.value = mode;
  formSource.value = source;
  formOpen.value = true;
}

/** After a change: select `number` (null: nothing), reload, show its row, and put focus back if the change
 *  took the focused element away (the rows and the detail's buttons are rendered again). */
async function afterChange(number: string | null): Promise<void> {
  current.value = number;
  await load();
  const r: Register | null = register.value;
  if (number !== null && r !== null && !r.journals.some((j: Journal): boolean => j.number === number)) {
    leaveForMain();
    return;
  }
  await nextTick();
  const row: HTMLElement | null = number === null ? null : rowFor(number);
  if (row !== null) row.scrollIntoView({ block: 'nearest' });
  const focused: Element | null = document.activeElement;
  if (focused === null || focused === document.body) refocus(row);
}
/** The changed journal is not in the register shown (another period, or no line on this account): nothing
 *  is selected, the drawer closes, and focus goes to #main. The toast has already named the journal. */
function leaveForMain(): void {
  current.value = null;
  opener = null;
  /* closeDrawer finds no row and no opener, so it focuses #main. */
  if (drawerOpen.value) closeDrawer();
  else void nextTick((): void => byId('main').focus());
}
function refocus(row: HTMLElement | null): void {
  if (current.value === null) {
    if (drawerOpen.value) closeDrawer();
    else byId('main').focus();
    return;
  }
  const title: HTMLElement | null = document.getElementById('detail-title');
  if ((drawerOpen.value || wide.value) && title !== null) title.focus();
  else if (row !== null) row.focus();
  else byId('main').focus();
}

async function postCurrent(): Promise<void> {
  const j: Journal = currentJournal();
  if (!(await ask(postQuestion(j.number, j.lines)))) return;
  pending.value = 'post';
  try {
    await postJournal(j.number);
  } catch (err: unknown) {
    fail(err);
  } finally {
    pending.value = null;
  }
  succeed(`${j.number} diposting`);
  await afterChange(j.number);
}
async function deleteCurrent(): Promise<void> {
  const j: Journal = currentJournal();
  const yes: boolean = await ask({ tone: 'danger', title: `Hapus ${j.number}?`, details: [`${j.lines.length} baris jurnal ikut terhapus`],
    acceptText: `Hapus ${j.number}`, rejectText: 'Batal' });
  if (!yes) return;
  pending.value = 'delete';
  try {
    await deleteJournal(j.number);
  } catch (err: unknown) {
    fail(err);
  } finally {
    pending.value = null;
  }
  succeed(`${j.number} dihapus`);
  await afterChange(null);
}

/** What each action does, from the detail and from a row's menu alike (spec §7.3). */
async function runAction(name: DetailAction): Promise<void> {
  if (name === 'edit') openForm('edit', currentJournal());
  else if (name === 'copy') openForm('copy', currentJournal());
  else if (name === 'post') await postCurrent();
  else if (name === 'delete') await deleteCurrent();
  else if (name === 'reverse') { reverseSource.value = currentJournal(); reverseOpen.value = true; }
  else if (name === 'open-reversal') await follow(linked(currentJournal().reversedBy));
  else await follow(linked(currentJournal().reversalOf));
}
function linked(number: string | null): string {
  if (number === null) throw new Error(`Ledger: ${current.value} has no linked journal`);
  return number;
}
/** The AbortController of the reversal link being looked up. */
let following: AbortController | null = null;
/** A reversal link: open journal `number`. In the register shown it is selected as a row is. Otherwise the
 *  register moves to that journal's period, on the same account (a journal and its reversal touch the same
 *  accounts), and the journal is selected once that register is back: its row current and in view, the pane
 *  or the drawer the link was in showing it, focus on its title. */
async function follow(number: string): Promise<void> {
  const r: Register | null = register.value;
  if (r !== null && r.journals.some((j: Journal): boolean => j.number === number)) { select(number, null); return; }
  if (following !== null) following.abort();
  const ctl: AbortController = new AbortController();
  following = ctl;
  const from: string | null = current.value;
  let found: Journal;
  try {
    found = await findJournal(number, ctl.signal);
  } catch (err: unknown) {
    if (following !== ctl) return; /* a newer link was followed */
    following = null;
    fail(err);
  }
  if (following !== ctl) return;
  following = null;
  if (current.value !== from) return; /* the reader moved on while it was looked up */
  period.value = found.date.slice(0, 7);
  /* The period watcher clears the selection and starts a load; afterChange then selects and reloads. */
  await nextTick();
  await afterChange(number);
}
/** A row menu item: the menu has closed by now. Select the row, then act as the detail would. */
async function onMenuSelect(number: string, key: string): Promise<void> {
  select(number, rowFor(number));
  await runAction(actionNamed(key));
}

async function onSaved(j: Journal): Promise<void> {
  formOpen.value = false;
  await afterChange(j.number);
}
async function onReversed(r: ReversalResult): Promise<void> {
  reverseOpen.value = false;
  await afterChange(r.reversal.number);
}
</script>

<template>
  <FdyAppShell title="Buku besar" toggle-label="Navigasi">
    <template #skip><a class="fdy-skip" href="#main">Langsung ke isi</a></template>
    <template #brand><span class="fdy-app__brand"><span class="fdy-app__brand-text"><span class="fdy-app__brand-title">Pembukuan</span></span></span></template>
    <template #nav>
      <nav class="fdy-nav" aria-label="Menu">
        <a v-for="n in NAV" :key="n.href" class="fdy-nav__item" :href="n.href" :aria-current="active === n.href ? 'page' : undefined"><span class="fdy-nav__icon"><LedgerIcon :name="n.icon" /></span><span class="fdy-nav__label">{{ n.label }}</span></a>
      </nav>
    </template>
    <template #bottomnav>
      <nav class="fdy-bottomnav" aria-label="Menu">
        <a v-for="n in NAV" :key="n.href" class="fdy-bottomnav__item" :href="n.href" :aria-current="active === n.href ? 'page' : undefined"><span class="fdy-bottomnav__icon"><LedgerIcon :name="n.icon" /></span><span class="fdy-bottomnav__label">{{ n.label }}</span></a>
      </nav>
    </template>

    <!-- Akun, Laporan and Periode are outside this example: they land here, so no link is dead. -->
    <div class="fdy-state" id="elsewhere" :hidden="view !== 'elsewhere'">
      <h2 class="fdy-state__title">Halaman ini bukan bagian dari contoh</h2>
      <p class="fdy-state__text">Contoh ini hanya memuat Buku besar.</p>
      <div class="fdy-state__actions"><button class="fdy-btn" type="button" id="back-to-ledger" @click="backToLedger">Kembali ke Buku besar</button></div>
    </div>

    <div class="fdy-page" id="ledger-page" :hidden="view !== 'ledger'">
      <header class="fdy-page__header">
        <div class="fdy-page__heading">
          <h2 class="fdy-title-page" id="register-title">{{ title }}</h2>
          <p class="fdy-page__desc" id="register-period">{{ periodOf(period).label }}</p>
          <div><span class="fdy-chip">{{ COMPANY }}</span></div>
        </div>
        <div v-if="!phone" class="fdy-page__actions"><button class="fdy-btn" type="button" id="new-journal" @click="openForm('new', null)"><span class="fdy-btn__icon"><LedgerIcon name="plus" /></span>Jurnal baru</button></div>
      </header>

      <div class="fdy-filterbar">
        <!-- #period sits on the field: the picker stays its direct child, which lifts the kit's standalone width cap, so the picker fills the field as in vanilla. -->
        <div class="fdy-field" id="period">
          <span class="fdy-label" id="lbl-period">Periode</span>
          <FdyMonthpicker v-model="period" min="2026-11" max="2027-01" aria-labelledby="lbl-period" v-bind="MONTHPICKER_TEXT" />
        </div>
        <div class="fdy-field">
          <span class="fdy-label" id="lbl-account">Akun</span>
          <div id="account">
            <FdyCfl :model-value="accountPicked" :fetch-page="fetchAccounts" :columns="ACCOUNT_COLUMNS" :display="accountText" :row-key="accountKey"
                    title="Pilih akun" search-placeholder="Cari akun" loading-text="Memuat akun…" empty-text="Tidak ada akun yang cocok."
                    hint-text="Klik baris untuk memilihnya" close-label="Tutup" aria-labelledby="lbl-account" @update:model-value="pickAccount" />
          </div>
        </div>
        <div class="fdy-field fdy-field--w-grow">
          <label class="fdy-label" for="search">Cari</label>
          <input class="fdy-input" id="search" type="search" placeholder="Cari nomor atau keterangan" :value="query"
                 @input="query = ($event.target as HTMLInputElement).value">
        </div>
        <div class="fdy-field fdy-field--w-xl">
          <span class="fdy-label">Status</span>
          <!-- Plain buttons: Vue owns which are pressed, so the chip enhancer is not used. -->
          <div class="fdy-chips" id="status-chips" role="group" aria-label="Status">
            <button v-for="s in STATUSES" :key="s" class="fdy-chip fdy-chip--filter" type="button" :aria-pressed="statuses.includes(s) ? 'true' : 'false'"
                    :data-value="s" @click="toggleStatus(s)">
              <span class="fdy-chip__check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg></span>{{ STATUS_LABEL[s] }}
            </button>
          </div>
        </div>
      </div>

      <!-- The ledger equation. Opening and closing cover the whole period; the middle two cover the visible posted rows.
           The operators are aria-hidden: a screen reader hears each label and its figure. -->
      <dl class="fdy-stats" id="summary">
        <div v-for="t in TOTALS" :key="t.key" class="fdy-stat">
          <dt class="fdy-stat__label"><span v-if="t.op !== ''" class="ledger-op" aria-hidden="true">{{ t.op }}</span><span :class="`fdy-icon-chip fdy-icon-chip--lg fdy-icon-chip--tone-${t.tone}`" aria-hidden="true"><LedgerIcon :name="t.icon" /></span><span :id="t.id">{{ totalLabel(t.key) }}</span></dt>
          <dd class="fdy-stat__value fdy-mono" :data-total="t.key">{{ figures[t.key] }}</dd>
        </div>
      </dl>
      <p class="fdy-text-muted" id="filter-note" :hidden="!narrowed">Saldo berjalan disembunyikan selama filter aktif</p>

      <div class="fdy-page__columns" id="ledger-columns">
        <div class="fdy-page__main">
          <div id="register-state" :hidden="stateBox === null">
            <div v-if="stateBox !== null" :class="stateBox.className">
              <span class="fdy-state__icon" aria-hidden="true"><LedgerIcon :name="stateBox.icon" /></span>
              <h3 class="fdy-state__title">{{ stateBox.title }}</h3>
              <p v-if="stateBox.text !== ''" class="fdy-state__text">{{ stateBox.text }}</p>
              <div class="fdy-state__actions">
                <button class="fdy-btn fdy-btn--ghost" type="button" :data-action="stateBox.action" @click="onStateAction(stateBox.action)">{{ stateBox.label }}</button>
              </div>
            </div>
          </div>

          <!-- From md: the table. -->
          <div class="fdy-hide-below-md" id="register" :hidden="stateBox !== null">
            <FdyTable :columns="columns" :rows="shownRows" :row-key="rowKey" :current-key="current ?? undefined" :pager="false" row-activatable
                      :loading="loading" loading-text="Memuat transaksi…" :aria-label="title" @row-activate="onRowActivate">
              <template #cell-status="{ row }"><span :class="BADGE[row.journal.status]">{{ STATUS_LABEL[row.journal.status] }}</span></template>
              <template #cell-actions="{ row }">
                <!-- .stop: a click on the menu is not a click on the row. -->
                <FdyMenu :open="menuFor === row.journal.number" :items="menuItems(row.journal)" align="end"
                         trigger-class="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-btn--icon" :trigger-label="`Aksi untuk ${row.journal.number}`"
                         :trigger-disabled="pending !== null || register === null" @click.stop
                         @update:open="(o: boolean) => (menuFor = o ? row.journal.number : null)"
                         @select="(key: string) => onMenuSelect(row.journal.number, key)">
                  <template #trigger>&#8943;</template>
                </FdyMenu>
              </template>
            </FdyTable>
          </div>

          <!-- Below md: the same rows as a flat list. -->
          <ul class="fdy-list fdy-hide-above-md" id="register-list" :hidden="stateBox !== null">
            <li v-if="loading" class="fdy-list__row" role="status">Memuat transaksi…</li>
            <template v-else>
              <li v-for="r in shownRows" :key="r.journal.number">
                <button class="fdy-list__row fdy-list__row--button" type="button" :data-number="r.journal.number"
                        :aria-current="current === r.journal.number ? 'true' : undefined" @click="onListRow(r.journal.number, $event)">
                  <span class="fdy-list__main">
                    <span class="fdy-list__title">{{ r.journal.description }}</span>
                    <span class="fdy-list__meta"><span>{{ r.journal.number }} · {{ formatDate(r.journal.date) }}</span><span>{{ r.debit > 0 ? 'Debit' : 'Kredit' }}</span><span v-if="!narrowed" class="fdy-mono">Saldo {{ balanceText(r) }}</span><span :class="BADGE[r.journal.status]">{{ STATUS_LABEL[r.journal.status] }}</span></span>
                  </span>
                  <span class="fdy-list__aside fdy-mono">{{ formatAmount(r.debit > 0 ? r.debit : r.credit) }}</span>
                </button>
              </li>
            </template>
          </ul>
        </div>

        <!-- From 1280 the detail sits beside the register; below that it opens in the drawer. -->
        <aside v-if="wide" class="fdy-page__aside fdy-hide-below-lg" id="detail-pane" aria-label="Detail jurnal">
          <LedgerDetail :journal="detailJournal" :accounts="ACCOUNTS" :pending="pending" :waiting="register === null" @action="runAction" />
        </aside>
      </div>

      <div v-if="phone" class="fdy-actionbar" id="actionbar">
        <button class="fdy-btn" type="button" id="new-journal-mobile" @click="openForm('new', null)"><span class="fdy-btn__icon"><LedgerIcon name="plus" /></span>Jurnal baru</button>
      </div>
    </div>

    <FdyDrawer v-if="!wide" id="detail-drawer" side="right" title="Detail jurnal" close-label="Tutup" :open="drawerOpen" @close="closeDrawer">
      <LedgerDetail :journal="detailJournal" :accounts="ACCOUNTS" :pending="pending" :waiting="register === null" @action="runAction" />
    </FdyDrawer>
    <JournalForm :open="formOpen" :mode="formMode" :source="formSource" @saved="onSaved" @kept="() => load()" @close="formOpen = false" />
    <ReverseForm :open="reverseOpen" :source="reverseSource" @reversed="onReversed" @close="reverseOpen = false" />
  </FdyAppShell>
</template>
