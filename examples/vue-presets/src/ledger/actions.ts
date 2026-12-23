/* What a journal offers, by status (spec §7.3). The row menu and the detail show the same set, with the
 * same names: the detail's data-action and the row menu's item keys. */
import type { Journal } from './data';

export type DetailAction = 'edit' | 'post' | 'delete' | 'reverse' | 'copy' | 'open-reversal' | 'open-original';

export const ACTION_LABEL: Readonly<Record<DetailAction, string>> = {
  edit: 'Edit', post: 'Posting', delete: 'Hapus', reverse: 'Balik jurnal', copy: 'Salin sebagai baru',
  'open-reversal': 'Buka jurnal pembalik', 'open-original': 'Buka jurnal asal',
};
const ACTIONS: readonly DetailAction[] = ['edit', 'post', 'delete', 'reverse', 'copy', 'open-reversal', 'open-original'];

/** The actions of journal `j`, in display order. A reversal is never reversed: undoing one is a new
 *  journal, which "Salin sebagai baru" starts. */
export function actionsOf(j: Journal): DetailAction[] {
  if (j.status === 'draft') return ['edit', 'post', 'delete'];
  if (j.status === 'reversed') return ['open-reversal'];
  return j.reversalOf === null ? ['reverse', 'copy'] : ['copy', 'open-original'];
}
/** The action a menu item key names. Throws on a key that names none. */
export function actionNamed(key: string): DetailAction {
  const hit: DetailAction | undefined = ACTIONS.find((a: DetailAction): boolean => a === key);
  if (hit === undefined) throw new Error(`actionNamed: unknown action "${key}"`);
  return hit;
}
