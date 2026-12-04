// A React app on FdyKanban with swimlanes and collapsible columns: mirrors vue-kanban-lanes.js (same
// state, #vl controlled by `collapsed`, #vl2 unbound, #lock) so one suite asserts both stacks.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyKanban, applyBoardMove } from '../../adapters/react/index.js';
import type { FdyBoardMoveDetail } from '../../adapters/react/index';

interface Job { id: string; title: string; status: string; lane: string | null }
interface KanbanProbe { collapsed: () => string[]; grid: () => string; toggleLock: () => void; hold: boolean; ignoreCollapse: boolean; release: () => void }
declare global { interface Window { kanban: KanbanProbe } }

const columns = [{ key: 'antre', label: 'Antre' }, { key: 'kerja', label: 'Kerja', limit: 2, strict: true }, { key: 'selesai', label: 'Selesai' }];
const lanes = [{ key: 'budi', label: 'Budi' }, { key: 'sari', label: 'Sari' }, { key: 'sari', label: 'Sari lagi' }];
const initial: Job[] = [
  { id: 'u', title: 'Uniform', status: 'antre', lane: null },
  { id: 'a', title: 'Alpha', status: 'antre', lane: 'budi' },
  { id: 'b', title: 'Bravo', status: 'antre', lane: 'budi' },
  { id: 'c', title: 'Charlie', status: 'antre', lane: 'sari' },
  { id: 'x', title: 'Ghost', status: 'antre', lane: 'zed' },
];
const opts = {
  cardKey: (c: Job): string => c.id, columnOf: (c: Job): string => c.status, withColumn: (c: Job, status: string): Job => ({ ...c, status }),
  laneOf: (c: Job): string | null => c.lane, withLane: (c: Job, lane: string | null): Job => ({ ...c, lane }),
};
let current: Job[] = initial;
let currentCollapsed: string[] = [];
let held: FdyBoardMoveDetail | null = null;
window.kanban = {
  hold: false, ignoreCollapse: false, release: () => undefined,
  collapsed: () => currentCollapsed,
  grid: () => ['antre', 'kerja', 'selesai'].flatMap((col) => [null, 'budi', 'sari'].map((lane) => col + '/' + (lane ?? '-') + ':' + current.filter((x) => x.status === col && x.lane === lane).map((x) => x.id).join(''))).join(' '),
  toggleLock: () => undefined,
};

function App() {
  const [cards, setCards] = useState<Job[]>(initial);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [locked, setLocked] = useState<boolean>(false);
  current = cards;
  currentCollapsed = collapsed;
  window.kanban.toggleLock = () => setLocked((v) => !v);
  window.kanban.release = () => { if (held !== null) { const m = held; held = null; setCards((prev) => applyBoardMove(prev, m, opts)); } };
  return (
    <FdyKanban<Job>
      aria-label="Servis" id="vl" columns={columns} cards={cards} cardKey={opts.cardKey} columnOf={opts.columnOf} label={(c) => c.title}
      lanes={lanes} laneOf={opts.laneOf} laneLocked={locked} collapsible addable
      canMove={(card, _col, lane) => (lane === 'sari' && card.id === 'b' ? 'Bravo stays off Sari.' : null)}
      collapsed={collapsed} onCollapsedChange={(next) => { if (window.kanban.ignoreCollapse && next.includes('kerja')) return; setCollapsed(next); }}
      onMove={(m) => { if (window.kanban.hold) held = m; else setCards((prev) => applyBoardMove(prev, m, opts)); }}
    />
  );
}

document.getElementById('lock')!.addEventListener('click', () => window.kanban.toggleLock());
createRoot(document.getElementById('app')!).render(<App />);
createRoot(document.getElementById('app2')!).render(
  <FdyKanban<Job> aria-label="Lokal" id="vl2" columns={columns} cards={[]} cardKey={opts.cardKey} columnOf={opts.columnOf} label={(c) => c.title} collapsible />,
);
