// The real FdyTable.vue with the `nowrap` and `freeze` column options. Three one-column tables in narrow
// boxes (a one-line reference, the number left to wrap, the number with `nowrap`), one wide table with two
// frozen leading columns in a 360px box, and a table whose frozen column follows a plain one, which must
// throw. window.setDate(text) rewrites the first column, so the spec can watch the offset follow its width.
import { createApp, h, ref } from 'vue';
import FdyTable from '../../adapters/vue/components/FdyTable.vue';

const NO = 'JV-2026-0009-R';
const one = (id, column) => createApp({
  render: () => h(FdyTable, { columns: [column], rows: [{ no: id === 'ref' ? 'JV' : NO }], rowKey: (r) => r.no, pager: false, ariaLabel: id }),
}).mount('#' + id);
one('ref', { key: 'no', label: 'No.' });
one('plain', { key: 'no', label: 'No.' });
one('nowrap', { key: 'no', label: 'No.', nowrap: true });

const COLUMNS = [
  { key: 'date', label: 'Date', freeze: true, nowrap: true },
  { key: 'no', label: 'No.', freeze: true, nowrap: true, mono: true },
  { key: 'desc', label: 'Description' },
  { key: 'debit', label: 'Debit', align: 'right' },
  { key: 'credit', label: 'Credit', align: 'right' },
  { key: 'status', label: 'Status' },
];
const date = ref('01/12/2026');
window.setDate = (text) => { date.value = text; };
const rows = () => [
  { date: date.value, no: 'JV-2026-0004', desc: 'Cash sales, first week of the month', debit: '7.250.000', credit: '', status: 'Posted' },
  { date: '02/12/2026', no: 'JV-2026-0005', desc: 'Cash withdrawal for petty cash', debit: '5.000.000', credit: '', status: 'Posted' },
  { date: '03/12/2026', no: 'JV-2026-0006', desc: 'Office rent for December', debit: '', credit: '6.000.000', status: 'Posted' },
];
createApp({
  render: () => h(FdyTable, { columns: COLUMNS, rows: rows(), rowKey: (r) => r.no, pager: false, ariaLabel: 'Frozen table' }),
}).mount('#freeze');

const gap = createApp({
  render: () => h(FdyTable, {
    columns: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B', freeze: true }],
    rows: [{ a: '1', b: '2' }], rowKey: (r) => r.a, pager: false, ariaLabel: 'Gap table',
  }),
});
gap.config.errorHandler = (err) => { window.gapError = err instanceof Error ? err.message : String(err); };
gap.mount('#gap');
