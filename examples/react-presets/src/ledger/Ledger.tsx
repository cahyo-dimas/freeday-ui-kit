/* The ledger screen (spec §6, §7) from the kit's typed wrappers: the register of one account for one
 * period, its filters and summary, the open journal beside it (from 1280px) or in a drawer, and the
 * actions that change journals. The read side comes first, then the write side. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, MouseEvent, ReactElement, ReactNode, RefObject } from 'react';
import { FdyAppShell, FdyCfl, FdyDrawer, FdyMenu, FdyMonthpicker, FdyTable, singleRow, useLoad } from '@cahyo-dimas/freeday/react';
import type { FdyMenuRow, FdyTableColumn, LoadState, UseLoadReturn } from '@cahyo-dimas/freeday/react';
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
import { useAfterRender } from './useAfterRender';
import { LedgerDetail } from './LedgerDetail';
import { JournalForm } from './JournalForm';
import type { JournalFormMode } from './JournalForm';
import { ReverseForm } from './ReverseForm';
import { MONTHPICKER_TEXT } from './calendar';
import { LedgerIcon } from './LedgerIcon';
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
/** One opening of the journal form. `seq` keys the form, so every opening mounts a fresh one. */
interface FormAsk { seq: number; open: boolean; mode: JournalFormMode; source: Journal | null }
interface ReverseAsk { seq: number; open: boolean; source: Journal | null }
/** A change is saved and the register reloads; `number` is the journal to show once it is back. */
interface Settling { number: string | null }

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
const BASE_LABEL: Readonly<Record<TotalKey, string>> = { opening: 'Saldo awal', debit: 'Total debit', credit: 'Total kredit', closing: 'Saldo akhir' };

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
/** Focus the open journal's title, or #main when the detail shows none. */
function focusDetailTitle(): void {
  const title: HTMLElement | null = document.getElementById('detail-title');
  (title === null ? byId('main') : title).focus();
}
function viewOf(hash: string): View { return OUTSIDE.includes(hash) ? 'elsewhere' : 'ledger'; }
function balanceText(r: RegisterRow): string { return r.balance === null ? '—' : formatAmount(r.balance); }
function rowKey(r: RegisterRow): string { return r.journal.number; }
function menuItems(j: Journal): FdyMenuRow[] {
  return actionsOf(j).map((key: DetailAction): FdyMenuRow => ({ key, label: ACTION_LABEL[key], danger: key === 'delete' }));
}
function linked(from: string, number: string | null): string {
  if (number === null) throw new Error(`Ledger: ${from} has no linked journal`);
  return number;
}
/* The running balance leaves the table while a filter is on: it would read as the account's balance. */
function columnsFor(narrowed: boolean): FdyTableColumn<RegisterRow>[] {
  const balance: FdyTableColumn<RegisterRow>[] = narrowed ? [] : [{ key: 'balance', label: 'Saldo (Rp)', align: 'right', mono: true, value: balanceText }];
  return [
    { key: 'date', label: 'Tanggal', nowrap: true, freeze: true, value: (r: RegisterRow): string => formatDate(r.journal.date) },
    { key: 'number', label: 'No.', mono: true, nowrap: true, freeze: true, value: (r: RegisterRow): string => r.journal.number },
    { key: 'description', label: 'Keterangan', value: (r: RegisterRow): string => r.journal.description },
    { key: 'debit', label: 'Debit (Rp)', align: 'right', mono: true, value: (r: RegisterRow): string => formatSide(r.debit) },
    { key: 'credit', label: 'Kredit (Rp)', align: 'right', mono: true, value: (r: RegisterRow): string => formatSide(r.credit) },
    ...balance,
    { key: 'status', label: 'Status', value: (r: RegisterRow): string => STATUS_LABEL[r.journal.status] },
    { key: 'actions', label: 'Aksi', labelHidden: true, value: (): string => '' },
  ];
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

export function Ledger(): ReactElement {
  const phone: boolean = useMedia(PHONE);
  const wide: boolean = useMedia(WIDE);
  const after: (fn: () => void) => void = useAfterRender();

  /* ---- Read side: load, filters, selection, layout, navigation ----------------------------------- */

  const [period, setPeriod] = useState<string>(DEFAULT_PERIOD);
  const [account, setAccount] = useState<string>(DEFAULT_ACCOUNT);
  const [query, setQuery] = useState<string>('');
  const [statuses, setStatuses] = useState<JournalStatus[]>([]);
  /** The journal whose detail is open, kept while its drawer is closed: it is still the selection. */
  const [current, setCurrent] = useState<string | null>(null);
  /** The location hash, kept in step by hashchange: it picks the view and the current nav item. */
  const [hash, setHash] = useState<string>(location.hash);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  /** The row that opened the drawer; refocused on close when the journal has no row of its own. */
  const opener: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
  /** `current` as last rendered, for focus moves queued before the render that changes it. */
  const currentNow: RefObject<string | null> = useRef<string | null>(current);
  currentNow.current = current;
  /** `drawerOpen` as last rendered, for a select() queued from the render that opened the drawer. */
  const drawerNow: RefObject<boolean> = useRef<boolean>(drawerOpen);
  drawerNow.current = drawerOpen;

  const { state, load }: UseLoadReturn<Register> = useLoad<Register>((signal: AbortSignal): Promise<Register> => loadRegister(period, account, signal));
  useEffect((): void => { void load(); }, [period, account, load]);

  const view: View = viewOf(hash);
  const register: Register | null = state.status === 'ready' ? state.data : null;
  /* While a load runs (or after it failed) the open journal keeps its detail; the answer decides what follows. */
  const shownRegister: Register | null = ((s: LoadState<Register>): Register | null => {
    if (s.status === 'ready') return s.data;
    return s.status === 'idle' ? null : s.previous;
  })(state);
  const loading: boolean = state.status === 'idle' || state.status === 'loading';
  const accountNow: Account = accountOf(account);
  const title: string = `${accountNow.code} ${accountNow.name}`;
  const narrowed: boolean = filtering(query, statuses);
  const allRows: RegisterRow[] = useMemo((): RegisterRow[] => (register === null ? [] : registerRows(register, accountNow)), [register, accountNow]);
  const shownRows: RegisterRow[] = useMemo((): RegisterRow[] => allRows.filter((r: RegisterRow): boolean => matches(r, query, statuses)), [allRows, query, statuses]);
  const columns: FdyTableColumn<RegisterRow>[] = useMemo((): FdyTableColumn<RegisterRow>[] => columnsFor(narrowed), [narrowed]);
  const figures: Record<TotalKey, string> = ((): Record<TotalKey, string> => {
    if (register === null) return { opening: '—', debit: '—', credit: '—', closing: '—' };
    const t: Totals = totals(register.opening, allRows, shownRows);
    return { opening: formatAmount(t.opening), debit: formatAmount(t.debit), credit: formatAmount(t.credit), closing: formatAmount(t.closing) };
  })();
  function totalLabel(key: TotalKey): string {
    return narrowed && (key === 'debit' || key === 'credit') ? `${BASE_LABEL[key]} (terlihat)` : BASE_LABEL[key];
  }
  /** The box #register-state holds instead of the register, or null while the register shows. An error is
   *  never the empty state, and it is shown, not logged. */
  const stateBox: StateBox | null = ((): StateBox | null => {
    if (state.status === 'error') {
      return { className: 'fdy-state fdy-state--danger', icon: 'cloudOff', title: 'Transaksi gagal dimuat', text: 'Periksa koneksi, lalu coba lagi.', action: 'retry', label: 'Coba lagi' };
    }
    if (register === null) return null;
    if (allRows.length === 0) return { className: 'fdy-state', icon: 'inbox', title: `Belum ada transaksi di ${periodOf(period).label}`, text: '', action: 'new', label: 'Jurnal baru' };
    if (shownRows.length === 0) return { className: 'fdy-state', icon: 'searchX', title: 'Tidak ada transaksi yang cocok', text: '', action: 'clear-filters', label: 'Hapus filter' };
    return null;
  })();

  /* A new period or account is a new register: nothing in it is selected yet. */
  function pickPeriod(value: string): void {
    setCurrent(null);
    setPeriod(value);
  }
  function pickAccount(value: AccountRow | AccountRow[] | null): void {
    const row: AccountRow | null = singleRow(value);
    if (row === null) throw new Error('Ledger: the account picker cannot be cleared, yet it reported no account');
    setCurrent(null);
    setAccount(row.code);
  }
  function toggleStatus(s: JournalStatus): void {
    setStatuses((was: JournalStatus[]): JournalStatus[] => (was.includes(s) ? was.filter((x: JournalStatus): boolean => x !== s) : [...was, s]));
  }
  function clearFilters(): void {
    setQuery('');
    setStatuses([]);
    byId('search').focus();
  }

  /** Open journal `number`: mark its row and fill the detail; below 1280 also open the drawer and move
   *  focus to its title. `from` is the row that opened the drawer (null when the drawer is already open,
   *  as for the links between a journal and its reversal). */
  function select(number: string, from: HTMLElement | null): void {
    setCurrent(number);
    if (wide) return;
    if (!drawerNow.current) {
      opener.current = from;
      setDrawerOpen(true);
    }
    after(focusDetailTitle);
  }
  function onRowActivate(r: RegisterRow): void { select(r.journal.number, rowFor(r.journal.number)); }
  function onListRow(number: string, e: MouseEvent<HTMLButtonElement>): void { select(number, e.currentTarget); }

  /* Closing the drawer returns focus to the open journal's row. An action taken in the drawer reloads the
     register, so that row may be a new element; failing that the opener, failing that #main. */
  function closeDrawer(): void {
    setDrawerOpen(false);
    after((): void => {
      const number: string | null = currentNow.current;
      const row: HTMLElement | null = number === null ? null : rowFor(number);
      const was: HTMLElement | null = opener.current;
      const back: HTMLElement | null = row !== null ? row : was !== null && was.isConnected ? was : null;
      opener.current = null;
      (back === null ? byId('main') : back).focus();
    });
  }
  useEffect((): void => { if (wide) setDrawerOpen(false); }, [wide]);

  const active: string = view === 'ledger' ? '#buku-besar' : hash;
  useEffect((): (() => void) => {
    const onHashChange = (): void => setHash(location.hash);
    window.addEventListener('hashchange', onHashChange);
    return (): void => window.removeEventListener('hashchange', onHashChange);
  }, []);
  /* A change of view moves focus to #main, so the reader starts at the top of what replaced the page. */
  const viewShown: RefObject<View> = useRef<View>(view);
  useEffect((): void => {
    if (viewShown.current === view) return;
    viewShown.current = view;
    byId('main').focus();
  }, [view]);
  function backToLedger(): void { location.hash = '#buku-besar'; }

  async function onStateAction(action: StateBox['action']): Promise<void> {
    if (action === 'clear-filters') { clearFilters(); return; }
    if (action === 'new') { openForm('new', null); return; }
    await load();
    byId('main').focus();
  }

  /* ---- Write side: the journal form, posting, deleting, reversing (spec §7.3 to §7.7) ------------ */

  const [formAsk, setFormAsk] = useState<FormAsk>({ seq: 0, open: false, mode: 'new', source: null });
  const [reverseAsk, setReverseAsk] = useState<ReverseAsk>({ seq: 0, open: false, source: null });
  /** The detail action whose change is running: the other actions and the row menus wait for it. */
  const [pending, setPending] = useState<DetailAction | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [settling, setSettling] = useState<Settling | null>(null);

  const detailJournal: Journal | null = ((): Journal | null => {
    const hit: Journal | undefined = current === null || shownRegister === null ? undefined : shownRegister.journals.find((j: Journal): boolean => j.number === current);
    return hit === undefined ? null : hit;
  })();
  /** Journal `number` in the register that is shown and ready: the one an action acts on. */
  function journalNamed(number: string): Journal {
    const j: Journal | undefined = register === null ? undefined : register.journals.find((x: Journal): boolean => x.number === number);
    if (j === undefined) throw new Error(`Ledger: journal "${number}" is not in the register (load ${state.status})`);
    return j;
  }

  function openForm(mode: JournalFormMode, source: Journal | null): void {
    setFormAsk((was: FormAsk): FormAsk => ({ seq: was.seq + 1, open: true, mode, source }));
  }
  function closeForm(): void { setFormAsk((was: FormAsk): FormAsk => ({ ...was, open: false })); }
  function openReverse(source: Journal): void {
    setReverseAsk((was: ReverseAsk): ReverseAsk => ({ seq: was.seq + 1, open: true, source }));
  }
  function closeReverse(): void { setReverseAsk((was: ReverseAsk): ReverseAsk => ({ ...was, open: false })); }

  /** After a change: select `number` (null: nothing) and reload. The effect below shows its row once the
   *  register is back, and puts focus back if the change took the focused element away. */
  function afterChange(number: string | null): void {
    setCurrent(number);
    setSettling({ number });
    void load();
  }
  useEffect((): void => {
    if (settling === null || state.status === 'idle' || state.status === 'loading') return;
    const number: string | null = settling.number;
    setSettling(null);
    if (number !== null && state.status === 'ready' && !state.data.journals.some((j: Journal): boolean => j.number === number)) {
      leaveForMain();
      return;
    }
    const row: HTMLElement | null = number === null ? null : rowFor(number);
    if (row !== null) row.scrollIntoView({ block: 'nearest' });
    const focused: Element | null = document.activeElement;
    if (focused === null || focused === document.body) refocus(row);
  }, [settling, state]);
  /** The changed journal is not in the register shown (another period, or no line on this account): nothing
   *  is selected, the drawer closes, and focus goes to #main. The toast has already named the journal. */
  function leaveForMain(): void {
    setCurrent(null);
    opener.current = null;
    /* closeDrawer finds no row and no opener, so it focuses #main. */
    if (drawerOpen) closeDrawer();
    else after((): void => byId('main').focus());
  }
  function refocus(row: HTMLElement | null): void {
    if (current === null) {
      if (drawerOpen) closeDrawer();
      else byId('main').focus();
      return;
    }
    const titleEl: HTMLElement | null = document.getElementById('detail-title');
    if ((drawerOpen || wide) && titleEl !== null) titleEl.focus();
    else if (row !== null) row.focus();
    else byId('main').focus();
  }

  async function postJournalNamed(number: string): Promise<void> {
    const j: Journal = journalNamed(number);
    if (!(await ask(postQuestion(j.number, j.lines)))) return;
    setPending('post');
    try {
      await postJournal(j.number);
    } catch (err: unknown) {
      fail(err);
    } finally {
      setPending(null);
    }
    succeed(`${j.number} diposting`);
    afterChange(j.number);
  }
  async function deleteJournalNamed(number: string): Promise<void> {
    const j: Journal = journalNamed(number);
    const yes: boolean = await ask({ tone: 'danger', title: `Hapus ${j.number}?`, details: [`${j.lines.length} baris jurnal ikut terhapus`],
      acceptText: `Hapus ${j.number}`, rejectText: 'Batal' });
    if (!yes) return;
    setPending('delete');
    try {
      await deleteJournal(j.number);
    } catch (err: unknown) {
      fail(err);
    } finally {
      setPending(null);
    }
    succeed(`${j.number} dihapus`);
    afterChange(null);
  }

  /** What each action does to journal `number`, from the detail and from a row's menu alike (spec §7.3).
   *  The number is passed, not read from `current`: a row menu selects its row in the same event. */
  async function runAction(name: DetailAction, number: string): Promise<void> {
    if (name === 'edit') openForm('edit', journalNamed(number));
    else if (name === 'copy') openForm('copy', journalNamed(number));
    else if (name === 'post') await postJournalNamed(number);
    else if (name === 'delete') await deleteJournalNamed(number);
    else if (name === 'reverse') openReverse(journalNamed(number));
    else if (name === 'open-reversal') follow(linked(number, journalNamed(number).reversedBy));
    else follow(linked(number, journalNamed(number).reversalOf));
  }
  /** The AbortController of the reversal link being looked up. */
  const following: RefObject<AbortController | null> = useRef<AbortController | null>(null);
  /** A reversal link: open journal `number`. In the register shown it is selected as a row is. Otherwise the
   *  register moves to that journal's period, on the same account (a journal and its reversal touch the same
   *  accounts), and the journal is selected once that register is back: its row current and in view, the pane
   *  or the drawer the link was in showing it, focus on its title. */
  function follow(number: string): void {
    if (register !== null && register.journals.some((j: Journal): boolean => j.number === number)) { select(number, null); return; }
    if (following.current !== null) following.current.abort();
    const ctl: AbortController = new AbortController();
    following.current = ctl;
    const from: string | null = currentNow.current;
    findJournal(number, ctl.signal).then((found: Journal): void => {
      if (following.current !== ctl) return; /* a newer link was followed */
      following.current = null;
      if (currentNow.current !== from) return; /* the reader moved on while it was looked up */
      /* The period effect loads the new register; afterChange's own load (still on the old period) gives way to it. */
      setPeriod(found.date.slice(0, 7));
      afterChange(number);
    }, (err: unknown): void => {
      if (following.current !== ctl) return;
      following.current = null;
      fail(err);
    });
  }
  function onDetailAction(name: DetailAction): void {
    if (current === null) throw new Error(`Ledger: action "${name}" with no journal open`);
    void runAction(name, current);
  }
  /** A row menu item: the menu has closed by now. Select the row, and once the drawer (below 1280) is
   *  open, act as the detail would, so a confirmation opens over it. */
  function onMenuSelect(number: string, key: string): void {
    const name: DetailAction = actionNamed(key);
    select(number, rowFor(number));
    after((): void => { void runAction(name, number); });
  }

  function onSaved(j: Journal): void {
    closeForm();
    afterChange(j.number);
  }
  function onReversed(r: ReversalResult): void {
    closeReverse();
    afterChange(r.reversal.number);
  }

  function renderCell(column: FdyTableColumn<RegisterRow>, row: RegisterRow): ReactNode {
    const j: Journal = row.journal;
    if (column.key === 'status') return <span className={BADGE[j.status]}>{STATUS_LABEL[j.status]}</span>;
    if (column.key !== 'actions') return undefined;
    return (
      /* The row is activatable: a click on its menu stops here, so it does not also open the row. */
      <div onClick={(e: MouseEvent<HTMLDivElement>): void => e.stopPropagation()}>
        <FdyMenu open={menuFor === j.number} items={menuItems(j)} align="end" trigger={'\u22EF'}
                 triggerClass="fdy-btn fdy-btn--ghost fdy-btn--sm fdy-btn--icon" triggerLabel={`Aksi untuk ${j.number}`}
                 triggerDisabled={pending !== null || register === null}
                 onOpenChange={(o: boolean): void => setMenuFor(o ? j.number : null)}
                 onSelect={(key: string): void => onMenuSelect(j.number, key)} />
      </div>
    );
  }

  const detail: ReactElement = (
    <LedgerDetail journal={detailJournal} accounts={ACCOUNTS} pending={pending} waiting={register === null} onAction={onDetailAction} />
  );

  return (
    <FdyAppShell
      title="Buku besar"
      toggleLabel="Navigasi"
      skip={<a className="fdy-skip" href="#main">Langsung ke isi</a>}
      brand={<span className="fdy-app__brand"><span className="fdy-app__brand-text"><span className="fdy-app__brand-title">Pembukuan</span></span></span>}
      nav={(
        <nav className="fdy-nav" aria-label="Menu">
          {NAV.map((n: NavItem): ReactElement => (
            <a key={n.href} className="fdy-nav__item" href={n.href} aria-current={active === n.href ? 'page' : undefined}><span className="fdy-nav__icon"><LedgerIcon name={n.icon} /></span><span className="fdy-nav__label">{n.label}</span></a>
          ))}
        </nav>
      )}
      bottomnav={(
        <nav className="fdy-bottomnav" aria-label="Menu">
          {NAV.map((n: NavItem): ReactElement => (
            <a key={n.href} className="fdy-bottomnav__item" href={n.href} aria-current={active === n.href ? 'page' : undefined}><span className="fdy-bottomnav__icon"><LedgerIcon name={n.icon} /></span><span className="fdy-bottomnav__label">{n.label}</span></a>
          ))}
        </nav>
      )}
    >
      {/* Akun, Laporan and Periode are outside this example: they land here, so no link is dead. */}
      <div className="fdy-state" id="elsewhere" hidden={view !== 'elsewhere'}>
        <h2 className="fdy-state__title">Halaman ini bukan bagian dari contoh</h2>
        <p className="fdy-state__text">Contoh ini hanya memuat Buku besar.</p>
        <div className="fdy-state__actions"><button className="fdy-btn" type="button" id="back-to-ledger" onClick={backToLedger}>Kembali ke Buku besar</button></div>
      </div>

      <div className="fdy-page" id="ledger-page" hidden={view !== 'ledger'}>
        <header className="fdy-page__header">
          <div className="fdy-page__heading">
            <h2 className="fdy-title-page" id="register-title">{title}</h2>
            <p className="fdy-page__desc" id="register-period">{periodOf(period).label}</p>
            <div><span className="fdy-chip">{COMPANY}</span></div>
          </div>
          {!phone ? <div className="fdy-page__actions"><button className="fdy-btn" type="button" id="new-journal" onClick={(): void => openForm('new', null)}><span className="fdy-btn__icon"><LedgerIcon name="plus" /></span>Jurnal baru</button></div> : null}
        </header>

        <div className="fdy-filterbar">
          {/* #period sits on the field: the picker stays its direct child, which lifts the kit's standalone width cap, so the picker fills the field as in vanilla. */}
          <div className="fdy-field" id="period">
            <span className="fdy-label" id="lbl-period">Periode</span>
            <FdyMonthpicker value={period} onChange={pickPeriod} min="2026-11" max="2027-01" ariaLabelledby="lbl-period" {...MONTHPICKER_TEXT} />
          </div>
          <div className="fdy-field">
            <span className="fdy-label" id="lbl-account">Akun</span>
            <div id="account">
              <FdyCfl<AccountRow> value={accountRow(account)} onChange={pickAccount} fetchPage={fetchAccounts} columns={ACCOUNT_COLUMNS} display={accountText} rowKey={accountKey}
                                  title="Pilih akun" searchPlaceholder="Cari akun" loadingText="Memuat akun…" emptyText="Tidak ada akun yang cocok."
                                  hintText="Klik baris untuk memilihnya" closeLabel="Tutup" ariaLabelledby="lbl-account" />
            </div>
          </div>
          <div className="fdy-field fdy-field--w-grow">
            <label className="fdy-label" htmlFor="search">Cari</label>
            <input className="fdy-input" id="search" type="search" placeholder="Cari nomor atau keterangan" value={query}
                   onChange={(e: ChangeEvent<HTMLInputElement>): void => setQuery(e.target.value)} />
          </div>
          <div className="fdy-field fdy-field--w-xl">
            <span className="fdy-label">Status</span>
            {/* Plain buttons: React owns which are pressed, so the chip enhancer is not used. */}
            <div className="fdy-chips" id="status-chips" role="group" aria-label="Status">
              {STATUSES.map((s: JournalStatus): ReactElement => (
                <button key={s} className="fdy-chip fdy-chip--filter" type="button" aria-pressed={statuses.includes(s) ? 'true' : 'false'}
                        data-value={s} onClick={(): void => toggleStatus(s)}>
                  <span className="fdy-chip__check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg></span>{STATUS_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* The ledger equation. Opening and closing cover the whole period; the middle two cover the visible posted rows.
            The operators are aria-hidden: a screen reader hears each label and its figure. */}
        <dl className="fdy-stats" id="summary">
          {TOTALS.map((t: TotalItem): ReactElement => (
            <div key={t.key} className="fdy-stat">
              <dt className="fdy-stat__label">
                {t.op !== '' ? <span className="ledger-op" aria-hidden="true">{t.op}</span> : null}
                <span className={`fdy-icon-chip fdy-icon-chip--lg fdy-icon-chip--tone-${t.tone}`} aria-hidden="true"><LedgerIcon name={t.icon} /></span>
                <span id={t.id}>{totalLabel(t.key)}</span>
              </dt>
              <dd className="fdy-stat__value fdy-mono" data-total={t.key}>{figures[t.key]}</dd>
            </div>
          ))}
        </dl>
        <p className="fdy-text-muted" id="filter-note" hidden={!narrowed}>Saldo berjalan disembunyikan selama filter aktif</p>

        <div className="fdy-page__columns" id="ledger-columns">
          <div className="fdy-page__main">
            <div id="register-state" hidden={stateBox === null}>
              {stateBox !== null ? (
                <div className={stateBox.className}>
                  <span className="fdy-state__icon" aria-hidden="true"><LedgerIcon name={stateBox.icon} /></span>
                  <h3 className="fdy-state__title">{stateBox.title}</h3>
                  {stateBox.text !== '' ? <p className="fdy-state__text">{stateBox.text}</p> : null}
                  <div className="fdy-state__actions">
                    <button className="fdy-btn fdy-btn--ghost" type="button" data-action={stateBox.action}
                            onClick={(): void => { void onStateAction(stateBox.action); }}>{stateBox.label}</button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* From md: the table. */}
            <div className="fdy-hide-below-md" id="register" hidden={stateBox !== null}>
              <FdyTable<RegisterRow> columns={columns} rows={shownRows} rowKey={rowKey} currentKey={current ?? undefined} pager={false} rowActivatable
                                     loading={loading} loadingText="Memuat transaksi…" ariaLabel={title} onRowActivate={onRowActivate} renderCell={renderCell} />
            </div>

            {/* Below md: the same rows as a flat list. */}
            <ul className="fdy-list fdy-hide-above-md" id="register-list" hidden={stateBox !== null}>
              {loading ? <li className="fdy-list__row" role="status">Memuat transaksi…</li> : shownRows.map((r: RegisterRow): ReactElement => (
                <li key={r.journal.number}>
                  <button className="fdy-list__row fdy-list__row--button" type="button" data-number={r.journal.number}
                          aria-current={current === r.journal.number ? 'true' : undefined}
                          onClick={(e: MouseEvent<HTMLButtonElement>): void => onListRow(r.journal.number, e)}>
                    <span className="fdy-list__main">
                      <span className="fdy-list__title">{r.journal.description}</span>
                      <span className="fdy-list__meta"><span>{r.journal.number} · {formatDate(r.journal.date)}</span><span>{r.debit > 0 ? 'Debit' : 'Kredit'}</span>{!narrowed ? <span className="fdy-mono">Saldo {balanceText(r)}</span> : null}<span className={BADGE[r.journal.status]}>{STATUS_LABEL[r.journal.status]}</span></span>
                    </span>
                    <span className="fdy-list__aside fdy-mono">{formatAmount(r.debit > 0 ? r.debit : r.credit)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* From 1280 the detail sits beside the register; below that it opens in the drawer. */}
          {wide ? <aside className="fdy-page__aside fdy-hide-below-lg" id="detail-pane" aria-label="Detail jurnal">{detail}</aside> : null}
        </div>

        {phone ? (
          <div className="fdy-actionbar" id="actionbar">
            <button className="fdy-btn" type="button" id="new-journal-mobile" onClick={(): void => openForm('new', null)}><span className="fdy-btn__icon"><LedgerIcon name="plus" /></span>Jurnal baru</button>
          </div>
        ) : null}
      </div>

      {/* FdyDrawer and FdyModal take no id: each id sits on a wrapper, so `#journal-modal .fdy-modal__title` still finds its part. */}
      {!wide ? (
        <div id="detail-drawer">
          <FdyDrawer side="right" title="Detail jurnal" closeLabel="Tutup" open={drawerOpen} onClose={closeDrawer}>{detail}</FdyDrawer>
        </div>
      ) : null}
      <JournalForm key={`form-${formAsk.seq}`} open={formAsk.open} mode={formAsk.mode} source={formAsk.source}
                   onSaved={onSaved} onKept={(): void => { void load(); }} onClose={closeForm} />
      <ReverseForm key={`reverse-${reverseAsk.seq}`} open={reverseAsk.open} source={reverseAsk.source} onReversed={onReversed} onClose={closeReverse} />
    </FdyAppShell>
  );
}
