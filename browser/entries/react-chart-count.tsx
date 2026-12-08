// A React app on FdyChart with format="count" (#151); mirrors vue-chart-count.js.
import { createRoot } from 'react-dom/client';
import { FdyChart } from '../../adapters/react/index.js';

createRoot(document.getElementById('app')!).render(
  <div id="cc"><FdyChart type="line" labels={['Jan', 'Feb', 'Mar']} values={[0, 1, 0]} format="count" aria-label="Documents per month" /></div>,
);
