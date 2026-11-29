// A Vue board: columns and cards are state; the app cancels fdy-board-move and moves the card in
// its own array by column, which is all a real board needs from the kit's event.
import { createApp, h, ref } from 'vue';
import { useFreeday } from '../../adapters/vue/index.js';

const COLUMNS = [{ key: 'antre', label: 'Antre' }, { key: 'selesai', label: 'Selesai' }];
const cards = ref([{ id: 'a', title: 'Alpha', column: 'antre' }, { id: 'b', title: 'Bravo', column: 'antre' }]);
window.vueLanes = () => COLUMNS.map((c) => c.key + ':' + cards.value.filter((x) => x.column === c.key).map((x) => x.id).join('')).join(' ');
window.opened = [];

createApp({
  setup() {
    const root = ref(null);
    useFreeday(root);
    const onMove = (e) => {
      e.preventDefault();
      const d = e.detail;
      const moved = { ...cards.value.find((x) => x.id === d.key), column: d.to.column };
      const rest = cards.value.filter((x) => x.id !== d.key);
      const inTarget = rest.filter((x) => x.column === d.to.column);
      const before = inTarget[d.to.index];
      const at = before ? rest.indexOf(before) : rest.length;
      cards.value = [...rest.slice(0, at), moved, ...rest.slice(at)];
    };
    return () => h('div', { ref: root, class: 'fdy-board', id: 'vboard', 'data-fdy-board': 'vb', onFdyBoardMove: onMove, onFdyBoardOpen: (e) => window.opened.push(e.detail.key) },
      COLUMNS.map((col) => h('div', { key: col.key, class: 'fdy-board__col' }, [
        h('header', { class: 'fdy-board__head', 'data-column': col.key, 'data-label': col.label }, [h('span', { class: 'fdy-board__title' }, col.label), h('span', { class: 'fdy-board__count' })]),
        h('ul', { class: 'fdy-board__cell fdy-sortable', id: 'v' + col.key, 'data-fdy-sortable': 'vb', 'data-fdy-sort-whole': '', 'data-key': col.key, 'data-column': col.key, 'data-label': col.label },
          cards.value.filter((c) => c.column === col.key).map((c) => h('li', { key: c.id, class: 'fdy-board__card', 'data-key': c.id, 'data-label': c.title }, [
            h('button', { class: 'fdy-board__open', type: 'button', id: 'vo' + c.id }, c.title),
            h('span', { class: 'fdy-board__actions' }, [
              h('button', { class: 'fdy-sortable__handle', type: 'button', id: 'vh' + c.id }, '≡'),
              h('button', { class: 'fdy-board__menu', type: 'button', id: 'vu' + c.id }, '⋮'),
            ]),
          ]))),
      ])));
  },
}).mount('#app');
