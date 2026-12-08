// A React app on FdyMenu; mirrors vue-menu.js (same ids, same window.menu probe) so one suite asserts both stacks.
import { Component, useState, type JSX, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { FdyMenu, type FdyMenuEntry, type FdyMenuItem } from '../../adapters/react/index.js';

interface MenuProbe { lock: boolean; reported: boolean[]; selected: string[]; outerReported: boolean[]; flush: boolean; errors: string[]; setDup: (v: boolean) => void }
declare global { interface Window { menu: MenuProbe } }
window.menu = { lock: false, reported: [], selected: [], outerReported: [], flush: false, errors: [], setDup: (): void => {} };

/* Records what a render throws, so the duplicate-key test can read it instead of losing the whole app. */
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(err: Error): void { window.menu.errors.push(err.message); }
  render(): ReactNode { return this.state.failed ? null : this.props.children; }
}

function App(): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const [openSlot, setOpenSlot] = useState<boolean>(false);
  const [openInside, setOpenInside] = useState<boolean>(false);
  const [openOuter, setOpenOuter] = useState<boolean>(false);
  const [sort, setSort] = useState<string>('new');
  const [dup, setDup] = useState<boolean>(false);
  window.menu.setDup = setDup;
  const [showWh, setShowWh] = useState<boolean>(false);
  const items: FdyMenuItem[] = [
    { key: 'new', label: 'Newest', kind: 'radio', checked: sort === 'new' },
    { key: 'old', label: 'Oldest', kind: 'radio', checked: sort === 'old' },
    { separator: true },
    { key: 'wh', label: 'Show warehouse', kind: 'checkbox', checked: showWh },
    { key: 'export', label: 'Export' },
    { key: 'purge', label: 'Purge', danger: true, disabled: true },
  ];
  const onSelect = (key: string): void => {
    window.menu.selected.push(key);
    if (key === 'new' || key === 'old') setSort(key);
    if (key === 'wh') setShowWh((v: boolean): boolean => !v);
  };
  return (
    <div>
      <FdyMenu id="wm" open={open} items={items} trigger="Sort" onSelect={onSelect}
               onOpenChange={(v: boolean): void => { window.menu.reported.push(v); if (window.menu.lock && !v) return; if (window.menu.flush) flushSync((): void => setOpen(v)); else setOpen(v); }} />
      <FdyMenu id="wm-slot" triggerLabel="Slot menu" open={openSlot} onOpenChange={setOpenSlot} items={[{ key: 'a', label: 'Alpha' }]} trigger="Slot"
               renderItem={(item: FdyMenuEntry): JSX.Element => <span className="custom-label">{`${item.label}!`}</span>} />
      <button id="after" type="button">After</button>
      <div data-fdy-ignore="">
        <FdyMenu id="wm-in" open={openInside} onOpenChange={setOpenInside} items={[{ key: 'in', label: 'Inside item' }]} trigger="Inside" />
      </div>
      <FdyMenu id="wm-outer" open={openOuter} items={[{ key: 'o', label: 'Outer' }]} trigger="Outer"
               onOpenChange={(v: boolean): void => { window.menu.outerReported.push(v); setOpenOuter(v); }}
               renderItem={(): JSX.Element => (
                 <div id="raw-nested" className="fdy-menu-wrap" data-fdy-menu="">
                   <span id="raw-trigger" className="fdy-btn" role="button" tabIndex={0} aria-haspopup="menu" aria-expanded="false" aria-controls="raw-list">Raw</span>
                   <ul id="raw-list" className="fdy-menu" role="menu" aria-labelledby="raw-trigger" hidden>
                     <li role="none"><span id="raw-item" className="fdy-menu__item" role="menuitem" tabIndex={-1} data-key="r">Raw item</span></li>
                   </ul>
                 </div>
               )} />
      <Catch>
        <FdyMenu id="wm-dup" open={false} onOpenChange={(): void => {}} trigger="Dup"
                 items={dup ? [{ key: 'x', label: 'One' }, { key: 'x', label: 'Two' }] : [{ key: 'x', label: 'One' }]} />
      </Catch>
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
