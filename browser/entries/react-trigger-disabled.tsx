// A React app on FdyMenu and FdyPopover with triggerDisabled (#149); mirrors vue-trigger-disabled.js
// (same ids, same window.td probe) so one suite asserts both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyMenu, FdyPopover } from '../../adapters/react/index.js';

type StartCase = 'none' | 'menu' | 'pop';
interface DisabledProbe {
  menuReported: boolean[]; popReported: boolean[]; startReported: boolean[];
  setLock: (v: boolean) => void; mount: (which: StartCase) => void;
}
declare global { interface Window { td: DisabledProbe } }
window.td = { menuReported: [], popReported: [], startReported: [], setLock: (): void => {}, mount: (): void => {} };

function App(): JSX.Element {
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [popOpen, setPopOpen] = useState<boolean>(false);
  const [lock, setLock] = useState<boolean>(false);
  const [start, setStart] = useState<StartCase>('none');
  window.td.setLock = setLock;
  window.td.mount = setStart;
  const report = (v: boolean): void => { window.td.startReported.push(v); };
  return (
    <div>
      <button id="td-before" type="button">Before</button>
      <FdyMenu id="td-menu" open={menuOpen} items={[{ key: 'e', label: 'Edit' }]} trigger="Company" triggerDisabled={lock}
               onOpenChange={(v: boolean): void => { window.td.menuReported.push(v); setMenuOpen(v); }} />
      <button id="td-mid" type="button">Middle</button>
      <FdyPopover id="td-pop" open={popOpen} title="Filters" trigger="Filters" triggerDisabled={lock}
                  onOpenChange={(v: boolean): void => { window.td.popReported.push(v); setPopOpen(v); }}>
        <div className="fdy-popover__section"><button id="td-pop-btn" type="button">Apply</button></div>
      </FdyPopover>
      <button id="td-after" type="button">After</button>
      {start === 'menu' && <FdyMenu id="td-start" open={true} items={[{ key: 's', label: 'Start item' }]} trigger="Start" triggerDisabled={true} onOpenChange={report} />}
      {start === 'pop' && (
        <FdyPopover id="td-start" open={true} title="Start" trigger="Start" triggerDisabled={true} onOpenChange={report}>
          <div className="fdy-popover__section"><button type="button">Inside</button></div>
        </FdyPopover>
      )}
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
