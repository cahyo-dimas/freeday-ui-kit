import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@cahyo-dimas/freeday/css';
import './identity.css';
import '@cahyo-dimas/freeday';
import { followDensity } from './layout';
import { Ledger } from './Ledger';

followDensity();
createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Ledger />
  </StrictMode>,
);
