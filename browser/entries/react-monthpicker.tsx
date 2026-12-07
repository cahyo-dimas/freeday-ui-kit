// React twin of vue-monthpicker.js.
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { FdyMonthpicker } from '../../adapters/react/components/FdyMonthpicker';

declare global {
  interface Window { __month: string; __bound: string }
}
window.__month = '2026-10';
window.__bound = '2026-10';

function App(): JSX.Element {
  const [month, setMonth] = useState<string>('2026-10');
  const [bound, setBound] = useState<string>('2026-10');
  return (
    <>
      <div id="mp">
        <FdyMonthpicker
          value={month}
          ariaLabelledby="lbl-month"
          onChange={(v: string): void => { setMonth(v); window.__month = v; }}
        />
      </div>
      <div id="mp-bound">
        <FdyMonthpicker
          value={bound}
          min="2026-03"
          max="2026-10"
          ariaLabelledby="lbl-month"
          onChange={(v: string): void => { setBound(v); window.__bound = v; }}
        />
      </div>
    </>
  );
}

createRoot(document.getElementById('app') as HTMLElement).render(<App />);
