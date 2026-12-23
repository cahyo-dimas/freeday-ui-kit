// React half of vue-modal-nested.js: a dismissible FdyModal holding a dialog-only FdyCfl and an
// FdyPopover. Escape in either inner widget belongs to that widget, so the modal must not report it.
// The app keeps the modal open on every close request; window.__closes counts them.
import { useRef, useState } from 'react';
import type { JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyModal } from '../../adapters/react/components/FdyModal';
import { FdyCfl, type FdyCflHandle } from '../../adapters/react/components/FdyCfl';
import { FdyPopover } from '../../adapters/react/index.js';

type Row = { code: string; name: string };
const ROWS: Row[] = [{ code: 'CC-1', name: 'Production' }, { code: 'CC-2', name: 'Logistics' }];

declare global { interface Window { __closes: number } }
window.__closes = 0;

function App(): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const [value, setValue] = useState<Row | Row[] | null>(null);
  const [popOpen, setPopOpen] = useState<boolean>(false);
  const picker = useRef<FdyCflHandle>(null);
  return (
    <>
      <button id="open" type="button" onClick={(): void => setOpen(true)}>Open</button>
      <FdyModal open={open} title="Journal" onClose={(): void => { window.__closes += 1; }}>
        <button id="pick" type="button" className="fdy-btn" onClick={(): void => picker.current?.open()}>Cost centre</button>
        <FdyCfl<Row>
          ref={picker} value={value} onChange={setValue} dialogOnly
          fetchPage={() => Promise.resolve({ rows: ROWS, hasMore: false })}
          columns={[{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }]}
          display={(row: Row) => row.code} rowKey={(row: Row) => row.code}
        />
        <FdyPopover id="wp" title="Preferences" triggerLabel="Preferences" open={popOpen} onOpenChange={setPopOpen} trigger="Preferences">
          <div className="fdy-popover__section"><button id="inner" type="button" className="fdy-btn">English</button></div>
        </FdyPopover>
      </FdyModal>
    </>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
