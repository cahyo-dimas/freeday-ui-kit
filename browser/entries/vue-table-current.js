// The real FdyTable.vue with `currentKey`. window.setCurrent(key) changes it, so the spec can watch the
// attribute move to another row and leave the first one.
import { createApp, h, ref } from 'vue';
import FdyTable from '../../adapters/vue/components/FdyTable.vue';

const COLUMNS = [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }];
const ROWS = [{ code: 'C-1', name: 'Row 1' }, { code: 'C-2', name: 'Row 2' }, { code: 'C-3', name: 'Row 3' }];
const current = ref('C-2');
window.setCurrent = (key) => { current.value = key; };

createApp({
  render: () => h(FdyTable, {
    columns: COLUMNS, rows: ROWS, rowKey: (r) => r.code, rowActivatable: true,
    currentKey: current.value, ariaLabel: 'Current row table',
  }),
}).mount('#app');
