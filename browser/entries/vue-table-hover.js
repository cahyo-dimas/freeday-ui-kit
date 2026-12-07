// Mount the real FdyTable.vue twice: once with the 4.0.0 default (row activation off, so no row
// answers the pointer) and once with `hoverAll`, which must reach the table as `.fdy-table--hover-all`.
import { createApp, h } from 'vue';
import FdyTable from '../../adapters/vue/components/FdyTable.vue';

const COLUMNS = [
  { key: 'code', label: 'Code' },
  { key: 'name', label: 'Name' },
];
const ROWS = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }];

createApp({
  render: () => [
    h('div', { id: 'plain' }, [
      h(FdyTable, { columns: COLUMNS, rows: ROWS, rowKey: (r) => r.code, ariaLabel: 'Default table' }),
    ]),
    h('div', { id: 'all' }, [
      h(FdyTable, { columns: COLUMNS, rows: ROWS, rowKey: (r) => r.code, hoverAll: true, ariaLabel: 'Hover-all table' }),
    ]),
  ],
}).mount('#app');
