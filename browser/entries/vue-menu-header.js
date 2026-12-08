// A Vue app on FdyMenu with a header and labelled groups (#149): an account menu (#mh) whose header
// names the user above two radio groups and an action, a menu whose header slot renders nothing
// (#mh-empty, standing in for a `v-if` that is false), and one whose items turn invalid on demand
// (window.mh.setBad) to prove each group rule throws.
import { createApp, h, ref } from 'vue';
import { FdyMenu } from '../../adapters/vue/index.js';

const open = ref(false);
const openEmpty = ref(false);
const scope = ref('all');
const bad = ref('none');
const showEmptyHeader = ref(false);
window.mh = { reported: [], selected: [], errors: [], setBad: (v) => { bad.value = v; } };

const BAD = {
  none: [{ key: 'x', label: 'One' }],
  dup: [{ key: 'a', label: 'Top A' }, { group: 'Scope', items: [{ key: 'a', label: 'Group A' }] }],
  sep: [{ group: 'Scope', items: [{ key: 'a', label: 'A' }, { separator: true }] }],
  nest: [{ group: 'Scope', items: [{ group: 'Inner', items: [{ key: 'a', label: 'A' }] }] }],
  blank: [{ key: 'x', label: 'One' }, { group: '  ', items: [{ key: 'a', label: 'A' }] }],
};

const items = () => [
  { separator: true },
  { group: 'Customer scope', items: [
    { key: 'all', label: 'All customers', kind: 'radio', checked: scope.value === 'all' },
    { key: 'mine', label: 'My customers', kind: 'radio', checked: scope.value === 'mine' },
  ] },
  { group: 'Warehouse', items: [
    { key: 'main', label: 'Main warehouse', kind: 'radio', checked: true },
    { key: 'north', label: 'North warehouse', kind: 'radio', checked: false },
  ] },
  { separator: true },
  { key: 'out', label: 'Sign out' },
];

const app = createApp({
  setup() {
    return () => h('div', null, [
      h(FdyMenu, {
        id: 'mh', items: items(), open: open.value,
        onSelect: (key) => { window.mh.selected.push(key); if (key === 'all' || key === 'mine') scope.value = key; },
        'onUpdate:open': (v) => { window.mh.reported.push(v); open.value = v; },
      }, {
        trigger: () => 'Account',
        header: () => [h('strong', null, 'Ani Wijaya'), ' ', h('span', { class: 'fdy-badge' }, 'Admin'), h('div', { class: 'fdy-text-muted' }, 'ani@example.com')],
      }),
      h(FdyMenu, {
        id: 'mh-empty', items: [{ key: 'e', label: 'Edit' }], open: openEmpty.value,
        'onUpdate:open': (v) => { openEmpty.value = v; },
      }, { trigger: () => 'Empty', header: () => (showEmptyHeader.value ? h('strong', null, 'Never shown') : null) }),
      h(FdyMenu, { id: 'mh-bad', items: BAD[bad.value], open: false, 'onUpdate:open': () => {} }, { trigger: () => 'Bad' }),
    ]);
  },
});
app.config.errorHandler = (err) => { window.mh.errors.push(String(err && err.message)); };
app.mount('#app');
