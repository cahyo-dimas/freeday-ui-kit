// React twin of vue-table-current.js.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyTable } from '../../adapters/react/components/FdyTable';
import type { FdyTableColumn } from '../../adapters/core/table-model';

type Row = { code: string; name: string };
const COLUMNS: FdyTableColumn<Row>[] = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }];
const ROWS: Row[] = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }, { code: 'C-3', name: 'Row 3' }];

declare global { interface Window { setCurrent: (key: string) => void } }

function App(): JSX.Element {
  const [current, setCurrent] = useState<string>('C-2');
  window.setCurrent = setCurrent;
  return <FdyTable<Row> columns={COLUMNS} rows={ROWS} rowKey={(r) => r.code} rowActivatable currentKey={current} ariaLabel="Current row table" />;
}

createRoot(document.getElementById('app') as HTMLElement).render(<App />);
