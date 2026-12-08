// A React app on FdyMenu with a header and labelled groups (#149); mirrors vue-menu-header.js (same ids,
// same window.mh probe) so one suite asserts both stacks.
import { Component, useState, type JSX, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyMenu, type FdyMenuRow } from '../../adapters/react/index.js';

type BadCase = 'none' | 'dup' | 'sep' | 'nest' | 'blank';
interface HeaderProbe { reported: boolean[]; selected: string[]; errors: string[]; setBad: (v: BadCase) => void }
declare global { interface Window { mh: HeaderProbe } }
window.mh = { reported: [], selected: [], errors: [], setBad: (): void => {} };

/* Rows a typed app cannot write; the casts stand for a JS caller or rows from a server. */
const BAD: Record<BadCase, FdyMenuRow[]> = {
  none: [{ key: 'x', label: 'One' }],
  dup: [{ key: 'a', label: 'Top A' }, { group: 'Scope', items: [{ key: 'a', label: 'Group A' }] }],
  sep: [{ group: 'Scope', items: [{ key: 'a', label: 'A' }, { separator: true }] }] as unknown as FdyMenuRow[],
  nest: [{ group: 'Scope', items: [{ group: 'Inner', items: [{ key: 'a', label: 'A' }] }] }] as unknown as FdyMenuRow[],
  blank: [{ key: 'x', label: 'One' }, { group: '  ', items: [{ key: 'a', label: 'A' }] }],
};

/* Records what a render throws, so a rule test can read it instead of losing the whole app. */
class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(err: Error): void { window.mh.errors.push(err.message); }
  render(): ReactNode { return this.state.failed ? null : this.props.children; }
}

function App(): JSX.Element {
  const [open, setOpen] = useState<boolean>(false);
  const [openEmpty, setOpenEmpty] = useState<boolean>(false);
  const [scope, setScope] = useState<string>('all');
  const [bad, setBad] = useState<BadCase>('none');
  window.mh.setBad = setBad;
  const showEmptyHeader: boolean = false;
  const items: FdyMenuRow[] = [
    { separator: true },
    { group: 'Customer scope', items: [
      { key: 'all', label: 'All customers', kind: 'radio', checked: scope === 'all' },
      { key: 'mine', label: 'My customers', kind: 'radio', checked: scope === 'mine' },
    ] },
    { group: 'Warehouse', items: [
      { key: 'main', label: 'Main warehouse', kind: 'radio', checked: true },
      { key: 'north', label: 'North warehouse', kind: 'radio', checked: false },
    ] },
    { separator: true },
    { key: 'out', label: 'Sign out' },
  ];
  return (
    <div>
      <FdyMenu id="mh" open={open} items={items} trigger="Account"
               header={<><strong>Ani Wijaya</strong> <span className="fdy-badge">Admin</span><div className="fdy-text-muted">ani@example.com</div></>}
               onSelect={(key: string): void => { window.mh.selected.push(key); if (key === 'all' || key === 'mine') setScope(key); }}
               onOpenChange={(v: boolean): void => { window.mh.reported.push(v); setOpen(v); }} />
      <FdyMenu id="mh-empty" open={openEmpty} onOpenChange={setOpenEmpty} items={[{ key: 'e', label: 'Edit' }]} trigger="Empty"
               header={showEmptyHeader && <strong>Never shown</strong>} />
      <Catch>
        <FdyMenu id="mh-bad" open={false} onOpenChange={(): void => {}} trigger="Bad" items={BAD[bad]} />
      </Catch>
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
