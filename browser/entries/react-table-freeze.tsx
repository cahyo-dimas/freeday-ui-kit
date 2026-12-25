// React twin of vue-table-freeze.js.
import { useState } from 'react';
import type { JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyTable } from '../../adapters/react/components/FdyTable';
import type { FdyTableColumn } from '../../adapters/core/table-model';

type NoRow = { no: string };
type Row = { date: string; no: string; desc: string; debit: string; credit: string; status: string };

declare global { interface Window { setDate: (text: string) => void; gapError: string } }

const NO = 'JV-2026-0009-R';
function one(id: string, column: FdyTableColumn<NoRow>): void {
  createRoot(document.getElementById(id) as HTMLElement).render(
    <FdyTable<NoRow> columns={[column]} rows={[{ no: id === 'ref' ? 'JV' : NO }]} rowKey={(r) => r.no} pager={false} ariaLabel={id} />,
  );
}
one('ref', { key: 'no', label: 'No.' });
one('plain', { key: 'no', label: 'No.' });
one('nowrap', { key: 'no', label: 'No.', nowrap: true });

const COLUMNS: FdyTableColumn<Row>[] = [
  { key: 'date', label: 'Date', freeze: true, nowrap: true },
  { key: 'no', label: 'No.', freeze: true, nowrap: true, mono: true },
  { key: 'desc', label: 'Description' },
  { key: 'debit', label: 'Debit', align: 'right' },
  { key: 'credit', label: 'Credit', align: 'right' },
  { key: 'status', label: 'Status' },
];

function Frozen(): JSX.Element {
  const [date, setDate] = useState<string>('01/12/2026');
  window.setDate = setDate;
  const rows: Row[] = [
    { date, no: 'JV-2026-0004', desc: 'Cash sales, first week of the month', debit: '7.250.000', credit: '', status: 'Posted' },
    { date: '02/12/2026', no: 'JV-2026-0005', desc: 'Cash withdrawal for petty cash', debit: '5.000.000', credit: '', status: 'Posted' },
    { date: '03/12/2026', no: 'JV-2026-0006', desc: 'Office rent for December', debit: '', credit: '6.000.000', status: 'Posted' },
  ];
  return <FdyTable<Row> columns={COLUMNS} rows={rows} rowKey={(r) => r.no} pager={false} ariaLabel="Frozen table" />;
}
createRoot(document.getElementById('freeze') as HTMLElement).render(<Frozen />);

/* The gap must throw from render. The root's own handler records the message: a boundary would still log it. */
const GAP: FdyTableColumn<NoRow>[] = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B', freeze: true }];
createRoot(document.getElementById('gap') as HTMLElement, {
  onUncaughtError: (err: unknown): void => { window.gapError = err instanceof Error ? err.message : String(err); },
}).render(<FdyTable<NoRow> columns={GAP} rows={[{ no: '1' }]} rowKey={(r) => r.no} pager={false} ariaLabel="Gap table" />);
