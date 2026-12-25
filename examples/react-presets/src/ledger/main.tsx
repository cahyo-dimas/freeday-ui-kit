import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@cahyo-dimas/freeday/css';
import './fonts.css';
import './identity.css';
import './screen.css';
import '@cahyo-dimas/freeday';
import { followDensity } from './layout';
/* With the extension: on a case-insensitive disk './Ledger' would find the rules module ledger.ts first. */
import { Ledger } from './Ledger.tsx';

followDensity();
createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Ledger />
  </StrictMode>,
);
