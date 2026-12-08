// A React app on a raw [data-fdy-number] group with a controlled input (#153); mirrors vue-number.js. Every
// onChange call is recorded on window.changes so the spec can prove React's value tracker still dedupes.
import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useFreeday } from '../../adapters/react/useFreeday.js';

declare global { interface Window { changes: string[]; } }
window.changes = [];

function App() {
  const root = useRef<HTMLDivElement>(null);
  const [amount, setAmount] = useState<number>(0);
  useFreeday(root);
  return (
    <div ref={root}>
      <div className="fdy-input-group" id="grp" data-fdy-number="">
        <button type="button" className="fdy-input-group__btn" data-fdy-number-step="-1" tabIndex={-1} aria-label="Kurangi">−</button>
        <input
          id="num" className="fdy-input" type="number" min="0" max="10" step="1" aria-label="Jumlah"
          value={amount}
          onChange={(e) => { window.changes.push(e.target.value); setAmount(Number(e.target.value)); }}
        />
        <button type="button" className="fdy-input-group__btn" data-fdy-number-step="1" tabIndex={-1} aria-label="Tambah">+</button>
      </div>
      <button id="set3" type="button" onClick={() => setAmount(3)}>Set 3</button>
      <button id="set0" type="button" onClick={() => setAmount(0)}>Set 0</button>
      <button id="set10" type="button" onClick={() => setAmount(10)}>Set 10</button>
    </div>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
