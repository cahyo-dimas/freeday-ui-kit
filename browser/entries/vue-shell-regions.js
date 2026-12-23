// A Vue app on FdyAppShell with the #146 regions. The query string picks the shape: ?notitle drops
// the title, ?notopbar drops the topbar, ?banner adds a banner, ?flush makes <main> flush around an
// inner log. An app-owned toggle (data-fdy-app-toggle) sits in the page in every shape;
// window.shell.addToggle() mounts a second one after the shell, and window.shell.dropToggle()
// removes the first one while the nav is open. ?emptybanner and ?emptytitle give those slots only what
// a template with `v-if="false"` compiles to: a comment, whitespace, a fragment of a comment.
// ?bottomnav adds a bottom nav, ?emptybottomnav gives that slot only what v-if="false" compiles to.
import { Comment, Fragment, Text, createApp, h, ref } from 'vue';
import { FdyAppShell } from '../../adapters/vue/index.js';

const q = new URLSearchParams(location.search);
const nothing = () => [h(Comment, 'v-if'), h(Text, ' '), h(Fragment, null, [h(Comment, 'v-if')])];
const late = ref(false);
const own = ref(true);
window.shell = {
  addToggle: () => { late.value = true; },
  dropToggle: () => { own.value = false; },
};

createApp({
  setup() {
    return () => h(FdyAppShell, {
      title: q.has('notitle') || q.has('emptytitle') ? '' : 'Chat',
      showTopbar: !q.has('notopbar'),
      mainFlush: q.has('flush'),
    }, {
      brand: () => h('a', { class: 'fdy-app__brand', href: '#', id: 'brand' }, 'Acme'),
      nav: () => h('nav', { class: 'fdy-nav' }, [h('a', { class: 'fdy-nav__item', href: '#one', id: 'nav-one' }, 'One')]),
      ...(q.has('emptybanner') ? { banner: nothing } : {}),
      ...(q.has('emptytitle') ? { title: nothing } : {}),
      ...(q.has('banner')
        ? { banner: () => h('div', { class: 'fdy-alert', role: 'status', id: 'banner-body' }, 'Offline: changes are queued.') }
        : {}),
      ...(q.has('emptybottomnav') ? { bottomnav: nothing } : {}),
      ...(q.has('bottomnav')
        ? { bottomnav: () => h('nav', { class: 'fdy-bottomnav', 'aria-label': 'Main', id: 'bottom-nav' }, [
            h('a', { class: 'fdy-bottomnav__item', href: '#one', 'aria-current': 'page' }, [h('span', { class: 'fdy-bottomnav__label' }, 'One')]),
            h('a', { class: 'fdy-bottomnav__item', href: '#two' }, [h('span', { class: 'fdy-bottomnav__label' }, 'Two')]),
          ]) }
        : {}),
      default: () => [
        late.value ? h('button', { id: 'late', type: 'button', class: 'fdy-btn', 'data-fdy-app-toggle': '' }, 'Late') : null,
        own.value
          ? h('button', { id: 'app-toggle', type: 'button', class: 'fdy-btn fdy-btn--ghost', 'data-fdy-app-toggle': '', 'aria-label': 'Conversations' }, 'Menu')
          : null,
        q.has('flush')
          ? h('div', { id: 'log', style: 'flex:1;min-height:0;overflow:auto' },
            Array.from({ length: 80 }, (_, i) => h('p', null, `Message ${i + 1}`)))
          : h('div', { id: 'body', style: 'height:2400px' }, 'Tall page'),
      ],
    });
  },
}).mount('#app');
