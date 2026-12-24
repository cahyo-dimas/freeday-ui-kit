/* The kit's confirmation and toast (window.Freeday, registered by `import '@cahyo-dimas/freeday'` at app
 * entry), and how the screen reports a data call that failed. */
import type { FreedayConfirmOptions, FreedayGlobal } from '@cahyo-dimas/freeday';
import type { Line } from './data';
import { postSummary } from './ledger';

function kit(): FreedayGlobal {
  const found: FreedayGlobal | undefined = window.Freeday;
  if (found === undefined) throw new Error("ledger: window.Freeday is missing; import '@cahyo-dimas/freeday' once at app entry");
  return found;
}

/** A yes/no question in the kit's confirmation dialog: true on accept. */
export function ask(options: FreedayConfirmOptions): Promise<boolean> { return kit().confirm(options); }
/** A success toast naming what happened. */
export function succeed(message: string): void { kit().toast({ variant: 'success', message, closeLabel: 'Tutup' }); }
/** A data call failed. The sample module throws only on a programming error, so this is a defect: it is
 *  shown in a danger toast and thrown again, so it is never silent. Whatever was open stays open. */
export function fail(err: unknown): never {
  const error: Error = err instanceof Error ? err : new Error(String(err));
  kit().toast({ variant: 'danger', message: error.message, closeLabel: 'Tutup' });
  throw error;
}
/** The posting confirmation of spec §7.5, for a journal named `name` with `lines`. */
export function postQuestion(name: string, lines: readonly Line[]): FreedayConfirmOptions {
  return { title: `Posting ${name}?`, details: [postSummary(lines), 'Setelah diposting, jurnal tidak bisa diedit, hanya dibalik'],
    acceptText: `Posting ${name}`, rejectText: 'Batal' };
}
