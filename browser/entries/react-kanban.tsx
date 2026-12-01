// A React app on FdyKanban: mirrors vue-kanban.js (same columns, cards, bad records, transitions,
// canMove and window.kanban contract) so one suite asserts both stacks.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FdyKanban, applyBoardMove } from '../../adapters/react/index.js';
import type { FdyBoardAddDetail } from '../../adapters/react/index';

interface Job { id: string; title: string; status: string; estimated: boolean; bad?: boolean }
interface KanbanProbe { opened: string[]; added: FdyBoardAddDetail[]; canMoveCalls: number; lanes: () => string; rename: (id: string, title: string) => void }
declare global { interface Window { kanban: KanbanProbe } }

const columns = [{ key: 'antre', label: 'Antre' }, { key: 'kerja', label: 'Dikerjakan' }, { key: 'qc', label: 'QC', limit: 1, strict: true }, { key: 'selesai', label: 'Selesai' }];
const shown = [...columns, { key: 'qc', label: 'QC again' }];
const initial: Job[] = [
  { id: 'a', title: 'Alpha', status: 'antre', estimated: true },
  { id: 'b', title: 'Bravo', status: 'antre', estimated: false },
  { id: 'c', title: 'Charlie', status: 'kerja', estimated: true },
  { id: 'x', title: 'Ghost', status: 'arsip', estimated: true },
  { id: 'c', title: 'Charlie again', status: 'selesai', estimated: true, bad: true },
  { id: 'g', title: 'Golf', status: 'arsip', estimated: true, bad: true },
  { id: 'g', title: 'Golf again', status: 'antre', estimated: true, bad: true },
];
const opts = { cardKey: (c: Job): string => c.id, columnOf: (c: Job): string => c.status, withColumn: (c: Job, status: string): Job => ({ ...c, status }) };
let current: Job[] = initial;
window.kanban = {
  opened: [], added: [], canMoveCalls: 0, rename: () => undefined,
  lanes: () => columns.map((c) => c.key + ':' + current.filter((x) => x.status === c.key && !x.bad).map((x) => x.id).join('')).join(' '),
};

function App() {
  const [cards, setCards] = useState<Job[]>(initial);
  current = cards;
  window.kanban.rename = (id, title) => setCards((prev) => prev.map((x) => (x.id === id && !x.bad ? { ...x, title } : x)));
  return (
    <FdyKanban<Job>
      aria-label="Servis" id="vk" data-fdy-text-add="Tambah kartu" data-fdy-text-handle-group="Pindahkan {label}." columns={shown} cards={cards}
      cardKey={opts.cardKey} columnOf={opts.columnOf} label={(c) => c.title}
      transitions={{ antre: ['kerja'], kerja: ['qc', 'antre'], qc: ['selesai', 'kerja'] }}
      canMove={(c, to) => {
        window.kanban.canMoveCalls++;
        if (c.id === 'c' && to === 'antre') throw new Error(`rule broke for ${c.title}`); // a broken rule must fail closed
        return to === 'qc' && !c.estimated ? `${c.title} has not been estimated.` : null;
      }}
      addable
      onMove={(m) => setCards((prev) => applyBoardMove(prev, m, opts))}
      onOpen={(d) => window.kanban.opened.push(d.key)}
      onAdd={(d) => window.kanban.added.push(d)}
      renderCard={(c) => <span className="fdy-board__meta" data-test={'body-' + c.id}>{c.estimated ? 'estimated' : 'not estimated'}</span>}
    />
  );
}

createRoot(document.getElementById('app')!).render(<App />);
