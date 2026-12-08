// A Vue app on FdyChart with format="count" (#151). The wrapper div carries the id the spec reads.
import { createApp, h } from 'vue';
import { FdyChart } from '../../adapters/vue/index.js';

createApp({
  setup() {
    return () => h('div', { id: 'cc' }, h(FdyChart, { type: 'line', labels: ['Jan', 'Feb', 'Mar'], values: [0, 1, 0], format: 'count', 'aria-label': 'Documents per month' }));
  },
}).mount('#app');
