// A React app on FdyAppShell with the #146 regions; mirrors vue-shell-regions.js (same ids, query
// switches and window.shell probe) so one suite asserts both stacks.
import { useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyAppShell } from '../../adapters/react/index.js';

interface ShellProbe { addToggle: () => void; dropToggle: () => void }
declare global { interface Window { shell: ShellProbe } }

const q = new URLSearchParams(location.search);
window.shell = { addToggle: () => undefined, dropToggle: () => undefined };

function App(): JSX.Element {
  const [late, setLate] = useState<boolean>(false);
  const [own, setOwn] = useState<boolean>(true);
  window.shell.addToggle = (): void => setLate(true);
  window.shell.dropToggle = (): void => setOwn(false);
  return (
    <FdyAppShell
      title={q.has('emptytitle') ? [] : q.has('notitle') ? undefined : 'Chat'}
      showTopbar={!q.has('notopbar')}
      mainFlush={q.has('flush')}
      banner={q.has('emptybanner') ? [] : q.has('banner') ? <div className="fdy-alert" role="status" id="banner-body">Offline: changes are queued.</div> : undefined}
      bottomnav={q.has('emptybottomnav') ? [] : q.has('bottomnav') ? (
        <nav className="fdy-bottomnav" aria-label="Main" id="bottom-nav">
          <a className="fdy-bottomnav__item" href="#one" aria-current="page"><span className="fdy-bottomnav__label">One</span></a>
          <a className="fdy-bottomnav__item" href="#two"><span className="fdy-bottomnav__label">Two</span></a>
        </nav>
      ) : undefined}
      brand={<a className="fdy-app__brand" href="#" id="brand">Acme</a>}
      nav={<nav className="fdy-nav"><a className="fdy-nav__item" href="#one" id="nav-one">One</a></nav>}
    >
      {late ? <button id="late" type="button" className="fdy-btn" data-fdy-app-toggle="">Late</button> : null}
      {own ? <button id="app-toggle" type="button" className="fdy-btn fdy-btn--ghost" data-fdy-app-toggle="" aria-label="Conversations">Menu</button> : null}
      {q.has('flush')
        ? <div id="log" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{Array.from({ length: 80 }, (_, i) => <p key={i}>Message {i + 1}</p>)}</div>
        : <div id="body" style={{ height: 2400 }}>Tall page</div>}
    </FdyAppShell>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
