// A dismissible FdyModal whose app answers every close request by keeping open=true, the way a form
// that asks "discard the change?" does while the answer is no. window.__closes counts the requests.
import { createApp, h, ref } from 'vue';
import FdyModal from '../../adapters/vue/components/FdyModal.vue';

const open = ref(false);
window.__closes = 0;
window.__show = () => { open.value = true; };
window.__appOpen = () => open.value;

createApp({
  render: () => h('div', [
    h(FdyModal, {
      open: open.value,
      title: 'Unsaved',
      onClose: () => { window.__closes += 1; },
    }, { default: () => h('p', 'Some typed text') }),
  ]),
}).mount('#app');
