// React twin of vue-table-hover.js.
import { createRoot } from 'react-dom/client';
import { FdyTable } from '../../adapters/react/components/FdyTable';
import type { FdyTableColumn } from '../../adapters/core/table-model';

type Row = { code: string; name: string };

const COLUMNS: FdyTableColumn<Row>[] = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
];
const ROWS: Row[] = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }];

function App(): JSX.Element {
  return (
    <>
      <div id="plain">
        <FdyTable<Row> columns={COLUMNS} rows={ROWS} rowKey={(r) => r.code} ariaLabel="Default table" />
      </div>
      <div id="all">
        <FdyTable<Row> columns={COLUMNS} rows={ROWS} rowKey={(r) => r.code} hoverAll ariaLabel="Hover-all table" />
      </div>
    </>
  );
}

createRoot(document.getElementById('app') as HTMLElement).render(<App />);
