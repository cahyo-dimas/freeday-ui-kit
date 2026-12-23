/* The account choose-from-list (spec §9.2): its rows, columns and field text, for the account filter and
 * for every journal line. The sample has eight accounts, so one page holds them all. */
import { ACCOUNTS } from './data';
import type { Account } from './data';

/** An account as the picker reads it. A type alias, not an interface: the picker's row type needs the
 *  index signature that an object type alias carries and an interface does not. */
export type AccountRow = { code: string; name: string };
export interface AccountPage { rows: AccountRow[]; hasMore: boolean }
export interface AccountColumn { key: 'code' | 'name'; label: string }

export const ACCOUNT_COLUMNS: readonly AccountColumn[] = [{ key: 'code', label: 'Kode' }, { key: 'name', label: 'Nama' }];

/** The picker row of account `code`. Throws on a code the chart of accounts does not have. */
export function accountRow(code: string): AccountRow {
  const a: Account | undefined = ACCOUNTS.find((x: Account): boolean => x.code === code);
  if (a === undefined) throw new Error(`accountRow: unknown account "${code}"`);
  return { code: a.code, name: a.name };
}
/** "1-1100 Kas": what the field and the register heading show. */
export function accountText(row: AccountRow): string { return `${row.code} ${row.name}`; }
export function accountKey(row: AccountRow): string { return row.code; }

/** The accounts whose code or name holds `query`. Page 0 is every match; there is never a page 1. */
export async function fetchAccounts(query: string, page: number): Promise<AccountPage> {
  if (page !== 0) throw new Error(`fetchAccounts("${query}", ${page}): every account is on page 0`);
  const q: string = query.trim().toLowerCase();
  const rows: AccountRow[] = ACCOUNTS
    .filter((a: Account): boolean => q === '' || a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
    .map((a: Account): AccountRow => ({ code: a.code, name: a.name }));
  return { rows, hasMore: false };
}
