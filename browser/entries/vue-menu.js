// A Vue app on FdyMenu: a "Sort" menu (two radios, a separator, a checkbox, an action and a
// disabled action) with an app-side veto (window.menu.lock) that keeps it open while "saving", a
// menu that fills its items through the item slot, and one inside a data-fdy-ignore element
// (standing in for a drawer) to prove it still binds. A fourth menu holds a raw nested menu in its
// item slot to prove the outer wrapper ignores events that bubble up from it, and a fifth whose items
// turn into a duplicate key on demand (window.menu.setDup) to prove the wrapper throws.
import { createApp, h, ref } from 'vue';
import { FdyMenu } from '../../adapters/vue/index.js';

const open = ref(false);
const openSlot = ref(false);
const openInside = ref(false);
const openOuter = ref(false);
const sort = ref('new');
const showWh = ref(false);
const dup = ref(false);
window.menu = { lock: false, reported: [], selected: [], outerReported: [], errors: [], setDup: (v) => { dup.value = v; } };

const items = () => [
  { key: 'new', label: 'Newest', kind: 'radio', checked: sort.value === 'new' },
  { key: 'old', label: 'Oldest', kind: 'radio', checked: sort.value === 'old' },
  { separator: true },
  { key: 'wh', label: 'Show warehouse', kind: 'checkbox', checked: showWh.value },
  { key: 'export', label: 'Export' },
  { key: 'purge', label: 'Purge', danger: true, disabled: true },
];
const onSelect = (key) => {
  window.menu.selected.push(key);
  if (key === 'new' || key === 'old') sort.value = key;
  if (key === 'wh') showWh.value = !showWh.value;
};

const app = createApp({
  setup() {
    return () => h('div', null, [
      h(FdyMenu, {
        id: 'wm', items: items(), open: open.value, onSelect,
        'onUpdate:open': (v) => { window.menu.reported.push(v); if (!(window.menu.lock && v === false)) open.value = v; },
      }, { trigger: () => 'Sort' }),
      h(FdyMenu, {
        id: 'wm-slot', triggerLabel: 'Slot menu', items: [{ key: 'a', label: 'Alpha' }], open: openSlot.value,
        'onUpdate:open': (v) => { openSlot.value = v; },
      }, {
        trigger: () => 'Slot',
        item: ({ item }) => h('span', { class: 'custom-label' }, `${item.label}!`),
      }),
      h('button', { id: 'after', type: 'button' }, 'After'),
      h('div', { 'data-fdy-ignore': '' }, [
        h(FdyMenu, {
          id: 'wm-in', items: [{ key: 'in', label: 'Inside item' }], open: openInside.value,
          'onUpdate:open': (v) => { openInside.value = v; },
        }, { trigger: () => 'Inside' }),
      ]),
      h(FdyMenu, {
        id: 'wm-outer', items: [{ key: 'o', label: 'Outer' }], open: openOuter.value,
        'onUpdate:open': (v) => { window.menu.outerReported.push(v); openOuter.value = v; },
      }, {
        trigger: () => 'Outer',
        item: () => h('div', { id: 'raw-nested', class: 'fdy-menu-wrap', 'data-fdy-menu': '' }, [
          h('span', { id: 'raw-trigger', class: 'fdy-btn', role: 'button', tabindex: '0', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': 'raw-list' }, 'Raw'),
          h('ul', { id: 'raw-list', class: 'fdy-menu', role: 'menu', 'aria-labelledby': 'raw-trigger', hidden: true }, [
            h('li', { role: 'none' }, [h('span', { id: 'raw-item', class: 'fdy-menu__item', role: 'menuitem', tabindex: '-1', 'data-key': 'r' }, 'Raw item')]),
          ]),
        ]),
      }),
      h(FdyMenu, {
        id: 'wm-dup', items: dup.value ? [{ key: 'x', label: 'One' }, { key: 'x', label: 'Two' }] : [{ key: 'x', label: 'One' }],
        open: false, 'onUpdate:open': () => {},
      }, { trigger: () => 'Dup' }),
    ]);
  },
});
app.config.errorHandler = (err) => { window.menu.errors.push(String(err && err.message)); };
app.mount('#app');
