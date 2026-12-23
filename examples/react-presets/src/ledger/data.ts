/* ledger sample data and its loader (spec §4): the one file an app replaces with its API.
 * In memory and deterministic: "today" is a constant and nothing reads the real clock.
 * The query parameter demo=error|slow|empty reaches the load states on purpose; delete it together with
 * the sample data. Same data as presets/ledger/data.js and Pages/Ledger/LedgerData.cs. */

export type JournalStatus = 'draft' | 'posted' | 'reversed';
export interface Account { code: string; name: string; normal: 'debit' | 'credit' }
export interface Period { id: string; label: string; open: boolean }
export interface Line { account: string; debit: number; credit: number; note: string }
export interface Journal {
  number: string; date: string; description: string; status: JournalStatus; lines: Line[];
  createdBy: string; createdAt: string; postedAt: string | null;
  reversalOf: string | null; reversedBy: string | null; reason: string | null;
}
export interface Register { period: string; account: string; opening: number; journals: Journal[] }
export interface JournalInput { number: string | null; date: string; description: string; lines: Line[] }
export interface ReversalResult { original: Journal; reversal: Journal }

export const TODAY: string = '2026-12-23';
export const COMPANY: string = 'PT Contoh Sejahtera';
export const DEFAULT_PERIOD: string = '2026-12';
export const DEFAULT_ACCOUNT: string = '1-1100';
const USER: string = 'Rina';
const LATENCY_MS: number = 400;
const SLOW_MS: number = 3000;

export const ACCOUNTS: readonly Account[] = [
  { code: '1-1100', name: 'Kas', normal: 'debit' },
  { code: '1-1200', name: 'Bank', normal: 'debit' },
  { code: '1-1300', name: 'Piutang usaha', normal: 'debit' },
  { code: '2-1100', name: 'Utang usaha', normal: 'credit' },
  { code: '4-1000', name: 'Pendapatan', normal: 'credit' },
  { code: '6-1000', name: 'Beban gaji', normal: 'debit' },
  { code: '6-2000', name: 'Beban sewa', normal: 'debit' },
  { code: '6-3000', name: 'Beban listrik dan air', normal: 'debit' },
];
export const PERIODS: readonly Period[] = [
  { id: '2026-11', label: 'November 2026', open: false },
  { id: '2026-12', label: 'Desember 2026', open: true },
  { id: '2027-01', label: 'Januari 2027', open: true },
];
/* Balances on 1 November 2026, the first day the sample covers, in each account's normal sign. */
const OPENING: Readonly<Record<string, number>> = {
  '1-1100': 20000000, '1-1200': 2000000, '1-1300': 35000000, '2-1100': 18000000,
  '4-1000': 0, '6-1000': 0, '6-2000': 0, '6-3000': 0,
};

function line(account: string, debit: number, credit: number): Line { return { account, debit, credit, note: '' }; }
function journal(number: string, date: string, description: string, status: JournalStatus, lines: Line[]): Journal {
  return { number, date, description, status, lines, createdBy: USER, createdAt: `${date}T09:00`,
    postedAt: status === 'draft' ? null : `${date}T16:00`, reversalOf: null, reversedBy: null, reason: null };
}

/* ponytail: module state stands in for the server; every change replaces the array, never edits a journal. */
let journals: readonly Journal[] = [
  journal('JV-2026-0001', '2026-11-05', 'Penjualan tunai November', 'posted', [line('1-1100', 4500000, 0), line('4-1000', 0, 4500000)]),
  journal('JV-2026-0002', '2026-11-15', 'Sewa kantor November', 'posted', [line('6-2000', 6000000, 0), line('1-1100', 0, 6000000)]),
  journal('JV-2026-0003', '2026-11-28', 'Setor kas ke bank', 'posted', [line('1-1200', 10000000, 0), line('1-1100', 0, 10000000)]),
  journal('JV-2026-0004', '2026-12-01', 'Penjualan tunai minggu pertama', 'posted', [line('1-1100', 7250000, 0), line('4-1000', 0, 7250000)]),
  journal('JV-2026-0005', '2026-12-02', 'Tarik tunai untuk kas kecil', 'posted', [line('1-1100', 5000000, 0), line('1-1200', 0, 5000000)]),
  journal('JV-2026-0006', '2026-12-03', 'Sewa kantor Desember', 'posted', [line('6-2000', 6000000, 0), line('1-1100', 0, 6000000)]),
  journal('JV-2026-0007', '2026-12-05', 'Pelunasan piutang Toko Maju', 'posted', [line('1-1100', 3200000, 0), line('1-1300', 0, 3200000)]),
  journal('JV-2026-0008', '2026-12-08', 'Pembayaran utang pemasok', 'posted', [line('2-1100', 4750000, 0), line('1-1100', 0, 4750000)]),
  { ...journal('JV-2026-0009', '2026-12-10', 'Penjualan tunai minggu kedua', 'reversed', [line('1-1100', 2900000, 0), line('4-1000', 0, 2900000)]),
    reversedBy: 'JV-2026-0009-R' },
  { ...journal('JV-2026-0009-R', '2026-12-11', 'Pembalikan JV-2026-0009', 'posted', [line('4-1000', 2900000, 0), line('1-1100', 0, 2900000)]),
    reversalOf: 'JV-2026-0009', reason: 'Nominal salah, diganti JV-2026-0010' },
  journal('JV-2026-0010', '2026-12-11', 'Penjualan tunai minggu kedua, koreksi', 'posted', [line('1-1100', 2950000, 0), line('4-1000', 0, 2950000)]),
  journal('JV-2026-0011', '2026-12-15', 'Gaji karyawan Desember', 'posted', [line('6-1000', 12500000, 0), line('1-1200', 0, 12500000)]),
  journal('JV-2026-0012', '2026-12-18', 'Setor kas ke bank', 'posted', [line('1-1200', 5000000, 0), line('1-1100', 0, 5000000)]),
  journal('JV-2026-0013', '2026-12-20', 'Penjualan tunai minggu ketiga', 'draft', [line('1-1100', 1800000, 0), line('4-1000', 0, 1800000)]),
  journal('JV-2026-0014', '2026-12-22', 'Tagihan listrik dan air', 'draft', [line('6-3000', 850000, 0), line('1-1100', 0, 850000)]),
  journal('JV-2026-0015', '2026-12-23', 'Air minum kantor', 'posted', [line('6-3000', 300000, 0), line('1-1100', 0, 300000)]),
];

const demo: string | null = new URLSearchParams(location.search).get('demo');
let failedOnce: boolean = false;

function found<T>(x: T | undefined, what: string): T { if (x === undefined) throw new Error(what); return x; }
function accountOf(code: string): Account { return found(ACCOUNTS.find((a) => a.code === code), `LedgerData: unknown account "${code}"`); }
function periodOf(id: string): Period { return found(PERIODS.find((p) => p.id === id), `LedgerData: unknown period "${id}"`); }
function journalOf(number: string): Journal { return found(journals.find((j) => j.number === number), `LedgerData: no journal "${number}"`); }
function moves(j: Journal): boolean { return j.status !== 'draft'; }
function net(j: Journal, code: string): number {
  return j.lines.filter((l) => l.account === code).reduce((s: number, l: Line) => s + l.debit - l.credit, 0);
}
function openingOf(period: string, code: string): number {
  const sign: number = accountOf(code).normal === 'debit' ? 1 : -1;
  return journals.filter((j) => moves(j) && j.date < `${period}-01`).reduce((s: number, j: Journal) => s + sign * net(j, code), OPENING[code]);
}
function byDateThenNumber(a: Journal, b: Journal): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.number < b.number ? -1 : a.number > b.number ? 1 : 0;
}
function wait(ms: number, signal: AbortSignal | null): Promise<void> {
  return new Promise((resolve: () => void, reject: (reason: unknown) => void): void => {
    if (signal !== null && signal.aborted) { reject(signal.reason); return; }
    const timer: ReturnType<typeof setTimeout> = setTimeout(resolve, ms);
    if (signal !== null) signal.addEventListener('abort', (): void => { clearTimeout(timer); reject(signal.reason); }, { once: true });
  });
}
function checkOpen(date: string, what: string): void {
  const p: Period | undefined = PERIODS.find((x) => x.id === date.slice(0, 7));
  if (p === undefined || !p.open) throw new Error(`${what}: ${date} is not in an open period`);
}
function nextNumber(): string {
  const top: number = journals.reduce((m: number, j: Journal) => {
    const hit: RegExpExecArray | null = /^JV-2026-(\d{4})$/.exec(j.number);
    return hit === null ? m : Math.max(m, Number(hit[1]));
  }, 0);
  return `JV-2026-${String(top + 1).padStart(4, '0')}`;
}
function replace(updated: Journal): void { journals = journals.map((j) => (j.number === updated.number ? updated : j)); }
function total(lines: readonly Line[], side: 'debit' | 'credit'): number { return lines.reduce((s: number, l: Line) => s + l[side], 0); }

export async function loadRegister(period: string, account: string, signal: AbortSignal): Promise<Register> {
  periodOf(period);
  accountOf(account);
  await wait(demo === 'slow' ? SLOW_MS : LATENCY_MS, signal);
  if (demo === 'error' && !failedOnce) {
    failedOnce = true;
    throw new Error(`loadRegister(${period}, ${account}): the server did not answer (demo=error fails the first load)`);
  }
  const rows: Journal[] = demo === 'empty' ? [] : journals
    .filter((j) => j.date.slice(0, 7) === period && j.lines.some((l) => l.account === account))
    .sort(byDateThenNumber);
  return { period, account, opening: openingOf(period, account), journals: rows };
}

/** Journal `number`, whatever its period: a reversal link may name a journal dated in another month than the
 *  register shown. Same latency as loadRegister; throws when no journal has that number. */
export async function findJournal(number: string, signal: AbortSignal): Promise<Journal> {
  await wait(demo === 'slow' ? SLOW_MS : LATENCY_MS, signal);
  return journalOf(number);
}

export async function saveJournal(input: JournalInput): Promise<Journal> {
  await wait(LATENCY_MS, null);
  checkOpen(input.date, 'saveJournal');
  if (input.number === null) {
    const created: Journal = { ...journal(nextNumber(), input.date, input.description, 'draft', input.lines), createdAt: `${TODAY}T09:00` };
    journals = [...journals, created];
    return created;
  }
  const current: Journal = journalOf(input.number);
  if (current.status !== 'draft') throw new Error(`saveJournal: ${input.number} is ${current.status}, only a draft can be edited`);
  const updated: Journal = { ...current, date: input.date, description: input.description, lines: input.lines };
  replace(updated);
  return updated;
}

export async function postJournal(number: string): Promise<Journal> {
  await wait(LATENCY_MS, null);
  const j: Journal = journalOf(number);
  if (j.status !== 'draft') throw new Error(`postJournal: ${number} is ${j.status}, only a draft can be posted`);
  const d: number = total(j.lines, 'debit');
  const c: number = total(j.lines, 'credit');
  if (d !== c || d === 0) throw new Error(`postJournal: ${number} is not balanced (debit ${d}, credit ${c})`);
  const posted: Journal = { ...j, status: 'posted', postedAt: `${TODAY}T16:00` };
  replace(posted);
  return posted;
}

export async function deleteJournal(number: string): Promise<void> {
  await wait(LATENCY_MS, null);
  const j: Journal = journalOf(number);
  if (j.status !== 'draft') throw new Error(`deleteJournal: ${number} is ${j.status}, only a draft can be deleted`);
  journals = journals.filter((x) => x.number !== number);
}

export async function reverseJournal(number: string, date: string, reason: string): Promise<ReversalResult> {
  await wait(LATENCY_MS, null);
  const j: Journal = journalOf(number);
  if (j.status !== 'posted' || j.reversalOf !== null) {
    throw new Error(`reverseJournal: ${number} is ${j.status}${j.reversalOf !== null ? ' and is itself a reversal' : ''}, only a posted journal can be reversed`);
  }
  if (reason.trim() === '') throw new Error(`reverseJournal: ${number} needs a reason`);
  checkOpen(date, 'reverseJournal');
  const reversal: Journal = {
    ...journal(`${number}-R`, date, `Pembalikan ${number}`, 'posted', j.lines.map((l) => line(l.account, l.credit, l.debit))),
    createdAt: `${TODAY}T09:00`, postedAt: `${TODAY}T16:00`, reversalOf: number, reason: reason.trim(),
  };
  const original: Journal = { ...j, status: 'reversed', reversedBy: reversal.number };
  replace(original);
  journals = [...journals, reversal];
  return { original, reversal };
}
