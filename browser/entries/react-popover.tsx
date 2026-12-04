// A React app on FdyPopover: mirrors vue-popover.js (same ids, window.pop contract, and a second
// popover inside a data-fdy-ignore element) so one suite asserts both stacks.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyCombo, FdyPopover } from '../../adapters/react/index.js';

interface PopProbe {
  lock: boolean; reported: boolean[]; reportedInside: boolean[]; reportedCombo: boolean[]; setOpen: (v: boolean) => void; unmount: () => void;
}
declare global { interface Window { pop: PopProbe } }

window.pop = { lock: false, reported: [], reportedInside: [], reportedCombo: [], setOpen: () => undefined, unmount: () => undefined };

function App() {
  const [open, setOpen] = useState<boolean>(false);
  const [openInside, setOpenInside] = useState<boolean>(false);
  const [openCombo, setOpenCombo] = useState<boolean>(false);
  const [comboValue, setComboValue] = useState<string>('button');
  const [lang, setLang] = useState<string>('en');
  window.pop.setOpen = setOpen;
  return (
    <div>
      <FdyPopover
        id="wp" title="Preferences" triggerLabel="Preferences" align="end" open={open}
        onOpenChange={(v) => { window.pop.reported.push(v); if (!(window.pop.lock && !v)) setOpen(v); }}
        trigger={<span className="fdy-avatar fdy-avatar--sm" aria-hidden="true">CD</span>}
      >
        <div className="fdy-popover__section">
          <button id="en" type="button" className="fdy-btn fdy-btn--ghost" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
          <button id="id" type="button" className="fdy-btn fdy-btn--ghost" aria-pressed={lang === 'id'} onClick={() => setLang('id')}>Indonesia</button>
        </div>
        <div className="fdy-popover__section"><button id="done" type="button" className="fdy-btn" data-fdy-popover-close="">Done</button></div>
      </FdyPopover>
      <FdyPopover
        id="wp-combo" title="Pick" triggerLabel="Pick" open={openCombo} trigger="Pick"
        onOpenChange={(v) => { window.pop.reportedCombo.push(v); setOpenCombo(v); }}
      >
        <div className="fdy-popover__section">
          <span id="combo-lbl" className="fdy-label">Component</span>
          <FdyCombo
            value={comboValue} ariaLabelledby="combo-lbl" onChange={(v: string) => setComboValue(v)}
            options={[{ value: 'button', label: 'Button' }, { value: 'badge', label: 'Badge' }, { value: 'alert', label: 'Alert' }]}
          />
        </div>
      </FdyPopover>
      <button id="after" type="button">After</button>
      <div data-fdy-ignore="">
        <FdyPopover
          id="wp-in" title="Inside" triggerLabel="Inside" open={openInside} trigger="Inside"
          onOpenChange={(v) => { window.pop.reportedInside.push(v); setOpenInside(v); }}
        >
          <div className="fdy-popover__section">Body</div>
        </FdyPopover>
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById('app')!);
root.render(<App />);
window.pop.unmount = () => root.unmount();
