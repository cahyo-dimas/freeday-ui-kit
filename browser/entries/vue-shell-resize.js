// A Vue app on a resizable FdyAppShell bound with v-model:sidebarWidth. window.shell.reported
// collects every reported width ('default' for undefined), setWidth() stores a width the way an app
// restores a saved one, and setResizable() switches the handle.
import { createApp, h, ref } from 'vue';
import { FdyAppShell } from '../../adapters/vue/index.js';

const stored = ref(undefined);
const resizable = ref(true);
window.shell = {
  reported: [],
  width: () => (stored.value === undefined ? 'default' : stored.value),
  setWidth: (v) => { stored.value = v; },
  setResizable: (v) => { resizable.value = v; },
};

createApp({
  setup() {
    return () => h(FdyAppShell, {
      title: 'Orders',
      'data-fdy-text-resize-cancelled': 'Batal.',
      resizable: resizable.value,
      sidebarWidth: stored.value,
      'onUpdate:sidebarWidth': (v) => { window.shell.reported.push(v === undefined ? 'default' : v); stored.value = v; },
    }, {
      brand: () => h('a', { class: 'fdy-app__brand', href: '#', id: 'brand' }, 'Acme'),
      nav: () => h('nav', { class: 'fdy-nav' }, [h('a', { class: 'fdy-nav__item', href: '#one', id: 'nav-one' }, 'One')]),
      default: () => h('p', { id: 'body' }, 'Page'),
    });
  },
}).mount('#app');
