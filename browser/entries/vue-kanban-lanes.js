// A Vue app on FdyKanban with swimlanes and collapsible columns: card u has no lane, a and b are in
// budi, c in sari, x in an unknown lane ('zed'), and the lane list repeats 'sari'. #vl binds
// v-model:collapsed; #vl2 (no lanes, no binding) proves the local fallback. #lock flips laneLocked.
import { createApp, h, ref } from 'vue';
import { FdyKanban, applyBoardMove } from '../../adapters/vue/index.js';

const columns = [{ key: 'antre', label: 'Antre' }, { key: 'kerja', label: 'Kerja', limit: 2, strict: true }, { key: 'selesai', label: 'Selesai' }];
const lanes = [{ key: 'budi', label: 'Budi' }, { key: 'sari', label: 'Sari' }, { key: 'sari', label: 'Sari lagi' }];
const cards = ref([
  { id: 'u', title: 'Uniform', status: 'antre', lane: null },
  { id: 'a', title: 'Alpha', status: 'antre', lane: 'budi' },
  { id: 'b', title: 'Bravo', status: 'antre', lane: 'budi' },
  { id: 'c', title: 'Charlie', status: 'antre', lane: 'sari' },
  { id: 'x', title: 'Ghost', status: 'antre', lane: 'zed' },
]);
const collapsed = ref([]);
const locked = ref(false);
const opts = {
  cardKey: (c) => c.id, columnOf: (c) => c.status, withColumn: (c, status) => ({ ...c, status }),
  laneOf: (c) => c.lane, withLane: (c, lane) => ({ ...c, lane }),
};
let held = null;
window.kanban = {
  hold: false, ignoreCollapse: false,
  release: () => { if (held !== null) { cards.value = applyBoardMove(cards.value, held, opts); held = null; } },
  collapsed: () => collapsed.value,
  grid: () => ['antre', 'kerja', 'selesai'].flatMap((col) => [null, 'budi', 'sari'].map((lane) => col + '/' + (lane ?? '-') + ':' + cards.value.filter((x) => x.status === col && x.lane === lane).map((x) => x.id).join(''))).join(' '),
  toggleLock: () => { locked.value = !locked.value; },
};
document.getElementById('lock').addEventListener('click', () => window.kanban.toggleLock());

createApp({
  setup() {
    return () => h(FdyKanban, {
      'aria-label': 'Servis', id: 'vl', columns, cards: cards.value, cardKey: opts.cardKey, columnOf: opts.columnOf, label: (c) => c.title,
      lanes, laneOf: opts.laneOf, laneLocked: locked.value, collapsible: true, addable: true,
      canMove: (card, col, lane) => (lane === 'sari' && card.id === 'b' ? 'Bravo stays off Sari.' : null),
      collapsed: collapsed.value, 'onUpdate:collapsed': (next) => { if (window.kanban.ignoreCollapse && next.includes('kerja')) return; collapsed.value = next; },
      onMove: (m) => { if (window.kanban.hold) held = m; else cards.value = applyBoardMove(cards.value, m, opts); },
    });
  },
}).mount('#app');

createApp({
  setup() {
    return () => h(FdyKanban, {
      'aria-label': 'Lokal', id: 'vl2', columns, cards: [], cardKey: opts.cardKey, columnOf: opts.columnOf, label: (c) => c.title, collapsible: true,
    });
  },
}).mount('#app2');
