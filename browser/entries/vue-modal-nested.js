// A dismissible FdyModal holding a dialog-only FdyCfl and an FdyPopover. Escape in either inner
// widget belongs to that widget (WAI-ARIA APG), so the modal must not report it. The app keeps the
// modal open on every close request; window.__closes counts them.
import { createApp, h, ref } from 'vue';
import FdyModal from '../../adapters/vue/components/FdyModal.vue';
import FdyCfl from '../../adapters/vue/components/FdyCfl.vue';
import FdyPopover from '../../adapters/vue/components/FdyPopover.vue';

const ROWS = [{ code: 'CC-1', name: 'Production' }, { code: 'CC-2', name: 'Logistics' }];
const open = ref(false);
const value = ref(null);
const picker = ref(null);
const popOpen = ref(false);
window.__closes = 0;

createApp({
  render: () => h('div', [
    h('button', { id: 'open', type: 'button', onClick: () => { open.value = true; } }, 'Open'),
    h(FdyModal, {
      open: open.value,
      title: 'Journal',
      onClose: () => { window.__closes += 1; },
    }, {
      default: () => [
        h('button', { id: 'pick', type: 'button', class: 'fdy-btn', onClick: () => picker.value?.open() }, 'Cost centre'),
        h(FdyCfl, {
          ref: picker,
          modelValue: value.value,
          dialogOnly: true,
          fetchPage: () => Promise.resolve({ rows: ROWS, hasMore: false }),
          columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }],
          display: (row) => row.code,
          rowKey: (row) => row.code,
          'onUpdate:modelValue': (v) => { value.value = v; },
        }),
        h(FdyPopover, {
          id: 'wp',
          title: 'Preferences',
          triggerLabel: 'Preferences',
          open: popOpen.value,
          'onUpdate:open': (v) => { popOpen.value = v; },
        }, {
          trigger: () => 'Preferences',
          default: () => h('div', { class: 'fdy-popover__section' }, [
            h('button', { id: 'inner', type: 'button', class: 'fdy-btn' }, 'English'),
          ]),
        }),
      ],
    }),
  ]),
}).mount('#app');
