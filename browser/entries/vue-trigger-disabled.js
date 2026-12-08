// A Vue app on FdyMenu and FdyPopover with triggerDisabled (#149). One flag (window.td.setLock) disables
// both triggers, so a test can turn it on while either is open; window.td.mount renders a third
// wrapper (#td-start) that mounts open behind a trigger that is already disabled.
import { createApp, h, ref } from 'vue';
import { FdyMenu, FdyPopover } from '../../adapters/vue/index.js';

const menuOpen = ref(false);
const popOpen = ref(false);
const lock = ref(false);
const start = ref('none');
window.td = {
  menuReported: [], popReported: [], startReported: [],
  setLock: (v) => { lock.value = v; },
  mount: (which) => { start.value = which; },
};

const startWrapper = () => {
  const report = (v) => { window.td.startReported.push(v); };
  if (start.value === 'menu') {
    return h(FdyMenu, { id: 'td-start', items: [{ key: 's', label: 'Start item' }], open: true, triggerDisabled: true, 'onUpdate:open': report },
      { trigger: () => 'Start' });
  }
  if (start.value === 'pop') {
    return h(FdyPopover, { id: 'td-start', title: 'Start', open: true, triggerDisabled: true, 'onUpdate:open': report },
      { trigger: () => 'Start', default: () => h('div', { class: 'fdy-popover__section' }, h('button', { type: 'button' }, 'Inside')) });
  }
  return null;
};

createApp({
  setup() {
    return () => h('div', null, [
      h('button', { id: 'td-before', type: 'button' }, 'Before'),
      h(FdyMenu, {
        id: 'td-menu', items: [{ key: 'e', label: 'Edit' }], open: menuOpen.value, triggerDisabled: lock.value,
        'onUpdate:open': (v) => { window.td.menuReported.push(v); menuOpen.value = v; },
      }, { trigger: () => 'Company' }),
      h('button', { id: 'td-mid', type: 'button' }, 'Middle'),
      h(FdyPopover, {
        id: 'td-pop', title: 'Filters', open: popOpen.value, triggerDisabled: lock.value,
        'onUpdate:open': (v) => { window.td.popReported.push(v); popOpen.value = v; },
      }, { trigger: () => 'Filters', default: () => h('div', { class: 'fdy-popover__section' }, h('button', { id: 'td-pop-btn', type: 'button' }, 'Apply')) }),
      h('button', { id: 'td-after', type: 'button' }, 'After'),
      startWrapper(),
    ]);
  },
}).mount('#app');
