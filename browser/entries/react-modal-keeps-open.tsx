// A dismissible FdyModal whose app answers every close request by keeping open=true, the way a form
// that asks "discard the change?" does while the answer is no. window.__closes counts the requests.
import { useState } from 'react';
import type { JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyModal } from '../../adapters/react/components/FdyModal';

declare global { interface Window { __closes: number; __show: () => void; __appOpen: () => boolean } }
window.__closes = 0;
let current: boolean = false;
window.__appOpen = (): boolean => current;

function App(): JSX.Element {
  const [open, setOpen] = useState(false);
  current = open;
  window.__show = () => setOpen(true);
  return (
    <FdyModal open={open} title="Unsaved" onClose={() => { window.__closes += 1; }}>
      <p>Some typed text</p>
    </FdyModal>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
