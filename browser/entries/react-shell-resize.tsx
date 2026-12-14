// A React app on a resizable FdyAppShell; mirrors vue-shell-resize.js (same window.shell probe) so
// one suite asserts both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyAppShell } from '../../adapters/react/index.js';

interface ShellProbe {
  reported: (number | 'default')[];
  width: () => number | 'default';
  setWidth: (v: number | undefined) => void;
  setResizable: (v: boolean) => void;
}
declare global { interface Window { shell: ShellProbe } }

let current: number | undefined;
window.shell = { reported: [], width: () => (current === undefined ? 'default' : current), setWidth: () => undefined, setResizable: () => undefined };

function App(): JSX.Element {
  const [stored, setStored] = useState<number | undefined>(undefined);
  const [resizable, setResizable] = useState<boolean>(true);
  current = stored;
  window.shell.setWidth = (v: number | undefined): void => setStored(v);
  window.shell.setResizable = (v: boolean): void => setResizable(v);
  return (
    <FdyAppShell
      title="Orders"
      data-fdy-text-resize-cancelled="Batal."
      resizable={resizable}
      sidebarWidth={stored}
      onSidebarWidthChange={(v: number | undefined): void => { window.shell.reported.push(v === undefined ? 'default' : v); setStored(v); }}
      brand={<a className="fdy-app__brand" href="#" id="brand">Acme</a>}
      nav={<nav className="fdy-nav"><a className="fdy-nav__item" href="#one" id="nav-one">One</a></nav>}
    >
      <p id="body">Page</p>
    </FdyAppShell>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
