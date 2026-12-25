/* ledger rules (spec §5): balances, totals, formats and journal checks. Pure: nothing here reads the page.
 * Same functions as the vanilla page's LedgerRules and Pages/Ledger/LedgerRules.cs. */
import type { Account, Journal, JournalInput, JournalStatus, Line, Period, Register } from './data';

export interface RegisterRow { journal: Journal; debit: number; credit: number; balance: number | null }
export interface Totals { opening: number; debit: number; credit: number; closing: number }
/** A journal line as typed in the form: amounts are text until checked. */
export interface LineDraft { account: string; debit: string; credit: string; note: string }
export interface JournalCheck {
  lineErrors: Array<string | null>; countError: string | null; debit: number; credit: number;
  diffError: string | null; dateError: string | null; descriptionError: string | null; ok: boolean;
}

export const STATUS_LABEL: Readonly<Record<JournalStatus, string>> = { draft: 'Draf', posted: 'Diposting', reversed: 'Dibalik' };
export const BADGE: Readonly<Record<JournalStatus, string>> = {
  draft: 'fdy-badge', posted: 'fdy-badge fdy-badge--success', reversed: 'fdy-badge fdy-badge--warning',
};
const GROUPS: Intl.NumberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/** -1250000 → "(1.250.000)", 1250000 → "1.250.000", 0 → "0". No symbol: the headers carry "(Rp)". */
export function formatAmount(n: number): string { const s: string = GROUPS.format(Math.abs(n)); return n < 0 ? `(${s})` : s; }
/** A cell for one side of a line: empty when that side is zero. */
export function formatSide(n: number): string { return n === 0 ? '' : formatAmount(n); }
/** "2026-12-03" → "03/12/2026", cut from the ISO text so every stack prints the same thing. */
export function formatDate(iso: string): string { return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`; }
/** "2026-12-03T09:00" → "03/12/2026 09:00". */
export function formatDateTime(iso: string): string { return `${formatDate(iso.slice(0, 10))} ${iso.slice(11, 16)}`; }
export function moves(j: Journal): boolean { return j.status !== 'draft'; }
function sum(values: readonly number[]): number { return values.reduce((s: number, v: number) => s + v, 0); }
function sideOn(j: Journal, code: string, side: 'debit' | 'credit'): number {
  return sum(j.lines.filter((l) => l.account === code).map((l) => l[side]));
}

/** The register's rows with the running balance; a draft row's balance is null (rendered "—"). */
export function registerRows(register: Register, account: Account): RegisterRow[] {
  const sign: number = account.normal === 'debit' ? 1 : -1;
  let balance: number = register.opening;
  return register.journals.map((j: Journal): RegisterRow => {
    const debit: number = sideOn(j, account.code, 'debit');
    const credit: number = sideOn(j, account.code, 'credit');
    if (!moves(j)) return { journal: j, debit, credit, balance: null };
    balance = balance + sign * (debit - credit);
    return { journal: j, debit, credit, balance };
  });
}
/** Opening and closing over the whole period; debit and credit over the moving rows given. */
export function totals(opening: number, allRows: readonly RegisterRow[], shownRows: readonly RegisterRow[]): Totals {
  const moving: RegisterRow[] = allRows.filter((r) => r.balance !== null);
  const shown: RegisterRow[] = shownRows.filter((r) => r.balance !== null);
  const last: number | null = moving.length === 0 ? null : moving[moving.length - 1].balance;
  return { opening, closing: last === null ? opening : last,
    debit: sum(shown.map((r) => r.debit)), credit: sum(shown.map((r) => r.credit)) };
}
export function filtering(query: string, statuses: readonly JournalStatus[]): boolean { return query.trim() !== '' || statuses.length > 0; }
export function matches(row: RegisterRow, query: string, statuses: readonly JournalStatus[]): boolean {
  const q: string = query.trim().toLowerCase();
  const j: Journal = row.journal;
  const text: boolean = q === '' || j.number.toLowerCase().includes(q) || j.description.toLowerCase().includes(q);
  return text && (statuses.length === 0 || statuses.includes(j.status));
}
/** "1.250.000" or "1250000" → 1250000; "" → 0; anything else → null. */
export function parseAmount(text: string): number | null {
  const t: string = text.replace(/[.\s]/g, '');
  if (t === '') return 0;
  return /^\d+$/.test(t) ? Number(t) : null;
}
/** What is wrong with a journal form, field by field; ok when nothing is. */
export function checkJournal(date: string, description: string, lines: readonly LineDraft[], periods: readonly Period[]): JournalCheck {
  const parsed: Array<{ debit: number | null; credit: number | null }> = lines.map((l) => ({ debit: parseAmount(l.debit), credit: parseAmount(l.credit) }));
  const lineErrors: Array<string | null> = lines.map((l: LineDraft, i: number): string | null => {
    const p: { debit: number | null; credit: number | null } = parsed[i];
    if (p.debit === null || p.credit === null) return 'Nominal hanya angka';
    if ((p.debit > 0) === (p.credit > 0)) return 'Isi debit atau kredit, salah satu saja';
    if (l.account === '') return 'Pilih akun';
    return null;
  });
  const debit: number = sum(parsed.map((p) => (p.debit === null ? 0 : p.debit)));
  const credit: number = sum(parsed.map((p) => (p.credit === null ? 0 : p.credit)));
  const period: Period | undefined = periods.find((x) => x.id === date.slice(0, 7));
  const check: Omit<JournalCheck, 'ok'> = {
    lineErrors,
    countError: lines.length < 2 ? 'Jurnal butuh minimal dua baris' : null,
    debit, credit,
    diffError: debit !== credit ? `Selisih Rp ${formatAmount(Math.abs(debit - credit))}, debit dan kredit harus sama` : null,
    dateError: period === undefined || !period.open ? 'Tanggal harus di periode yang masih terbuka' : null,
    descriptionError: description.trim() === '' ? 'Keterangan wajib diisi' : null,
  };
  const ok: boolean = check.lineErrors.every((e) => e === null) && check.countError === null
    && check.diffError === null && check.dateError === null && check.descriptionError === null;
  return { ...check, ok };
}
/** A checked form as the data module's JournalInput. Throws if the form did not pass checkJournal. */
export function toInput(number: string | null, date: string, description: string, lines: readonly LineDraft[]): JournalInput {
  return { number, date, description: description.trim(), lines: lines.map((l: LineDraft): Line => {
    const d: number | null = parseAmount(l.debit);
    const c: number | null = parseAmount(l.credit);
    if (d === null || c === null) throw new Error(`toInput: unparsed amount on ${l.account} ("${l.debit}", "${l.credit}")`);
    return { account: l.account, debit: d, credit: c, note: l.note.trim() };
  }) };
}
/** A journal's lines as form text, for Edit and Salin sebagai baru. */
export function draftsOf(j: Journal): LineDraft[] {
  return j.lines.map((l) => ({ account: l.account, debit: l.debit === 0 ? '' : String(l.debit), credit: l.credit === 0 ? '' : String(l.credit), note: l.note }));
}
/** The post confirmation's first detail: "Rp 1.800.000 di 2 akun". */
export function postSummary(lines: readonly Line[]): string {
  const accounts: string[] = lines.map((l) => l.account).filter((a: string, i: number, all: string[]) => all.indexOf(a) === i);
  return `Rp ${formatAmount(sum(lines.map((l) => l.debit)))} di ${accounts.length} akun`;
}
