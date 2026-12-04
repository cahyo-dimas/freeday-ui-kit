// A Vue app on FdyPopover: a preferences panel whose language choice keeps it open, a "Done" button,
// and an app-side veto (window.pop.lock) that keeps the panel open while "saving". A second popover
// sits inside a data-fdy-ignore element (standing in for a drawer root) to prove it still binds.
import { createApp, h, ref } from 'vue';
import { FdyPopover } from '../../adapters/vue/index.js';

const open = ref(false);
const openInside = ref(false);
const lang = ref('en');
window.pop = { lock: false, reported: [], reportedInside: [], setOpen: (v) => { open.value = v; }, unmount: null };
const app = createApp({
  setup() {
    return () => h('div', null, [
      h(FdyPopover, {
        id: 'wp', title: 'Preferences', triggerLabel: 'Preferences', align: 'end', open: open.value,
        'onUpdate:open': (v) => { window.pop.reported.push(v); if (!(window.pop.lock && v === false)) open.value = v; },
      }, {
        trigger: () => h('span', { class: 'fdy-avatar fdy-avatar--sm', 'aria-hidden': 'true' }, 'CD'),
        default: () => [
          h('div', { class: 'fdy-popover__section' }, [
            h('button', { id: 'en', type: 'button', class: 'fdy-btn fdy-btn--ghost', 'aria-pressed': String(lang.value === 'en'), onClick: () => { lang.value = 'en'; } }, 'English'),
            h('button', { id: 'id', type: 'button', class: 'fdy-btn fdy-btn--ghost', 'aria-pressed': String(lang.value === 'id'), onClick: () => { lang.value = 'id'; } }, 'Indonesia'),
          ]),
          h('div', { class: 'fdy-popover__section' }, [h('button', { id: 'done', type: 'button', class: 'fdy-btn', 'data-fdy-popover-close': '' }, 'Done')]),
        ],
      }),
      h('button', { id: 'after', type: 'button' }, 'After'),
      h('div', { 'data-fdy-ignore': '' }, [
        h(FdyPopover, {
          id: 'wp-in', title: 'Inside', triggerLabel: 'Inside', open: openInside.value,
          'onUpdate:open': (v) => { window.pop.reportedInside.push(v); openInside.value = v; },
        }, { trigger: () => 'Inside', default: () => h('div', { class: 'fdy-popover__section' }, 'Body') }),
      ]),
    ]);
  },
});
app.mount('#app');
window.pop.unmount = () => app.unmount();
