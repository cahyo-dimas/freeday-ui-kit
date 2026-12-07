// Mount FdyMonthpicker twice: once plain and once bounded. No `locale` is passed to either, so the
// month names the harness reads can only have come from the page's <html lang>.
import { createApp, h, ref } from 'vue';
import FdyMonthpicker from '../../adapters/vue/components/FdyMonthpicker.vue';

const month = ref('2026-10');
const bound = ref('2026-10');
window.__month = month.value;
window.__bound = bound.value;

createApp({
  render: () => [
    h('div', { id: 'mp' }, [
      h(FdyMonthpicker, {
        modelValue: month.value,
        ariaLabelledby: 'lbl-month',
        'onUpdate:modelValue': (v) => { month.value = v; window.__month = v; },
      }),
    ]),
    h('div', { id: 'mp-bound' }, [
      h(FdyMonthpicker, {
        modelValue: bound.value,
        min: '2026-03',
        max: '2026-10',
        ariaLabelledby: 'lbl-month',
        'onUpdate:modelValue': (v) => { bound.value = v; window.__bound = v; },
      }),
    ]),
  ],
}).mount('#app');
