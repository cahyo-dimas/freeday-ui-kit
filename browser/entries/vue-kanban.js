// A Vue app on FdyKanban: it applies moves with applyBoardMove, refuses one by canMove and one by
// transitions, opens and adds, and carries one bad record (unknown column) and one duplicate key (a second 'c', last: a moved card is appended after it, so the duplicate must be a card the suite never moves).
import { createApp, h, ref } from 'vue';
import { FdyKanban, applyBoardMove } from '../../adapters/vue/index.js';

const columns = [{ key: 'antre', label: 'Antre' }, { key: 'kerja', label: 'Dikerjakan' }, { key: 'qc', label: 'QC', limit: 1, strict: true }, { key: 'selesai', label: 'Selesai' }];
const cards = ref([
  { id: 'a', title: 'Alpha', status: 'antre', estimated: true },
  { id: 'b', title: 'Bravo', status: 'antre', estimated: false },
  { id: 'c', title: 'Charlie', status: 'kerja', estimated: true },
  { id: 'x', title: 'Ghost', status: 'arsip', estimated: true },
  { id: 'c', title: 'Charlie again', status: 'selesai', estimated: true },
]);
const opts = { cardKey: (c) => c.id, columnOf: (c) => c.status, withColumn: (c, status) => ({ ...c, status }) };
window.kanban = { opened: [], added: [], canMoveCalls: 0, lanes: () => columns.map((c) => c.key + ':' + cards.value.filter((x) => x.status === c.key && !(x.title === 'Charlie again')).map((x) => x.id).join('')).join(' ') };

createApp({
  setup() {
    return () => h(FdyKanban, {
      'aria-label': 'Servis', id: 'vk', 'data-fdy-text-add': 'Tambah kartu', 'data-fdy-text-handle-group': 'Pindahkan {label}.', columns, cards: cards.value, cardKey: opts.cardKey, columnOf: opts.columnOf, label: (c) => c.title,
      transitions: { antre: ['kerja'], kerja: ['qc', 'antre'], qc: ['selesai', 'kerja'] },
      canMove: (c, to) => (window.kanban.canMoveCalls++, to === 'qc' && !c.estimated ? `${c.title} has not been estimated.` : null),
      addable: true,
      onMove: (m) => { cards.value = applyBoardMove(cards.value, m, opts); },
      onOpen: (d) => window.kanban.opened.push(d.key),
      onAdd: (d) => window.kanban.added.push(d),
    }, { card: ({ card }) => h('span', { class: 'fdy-board__meta', 'data-test': 'body-' + card.id }, card.estimated ? 'estimated' : 'not estimated') });
  },
}).mount('#app');
