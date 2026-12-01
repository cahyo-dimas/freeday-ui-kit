<script setup lang="ts" generic="T">
import { computed, ref, useId } from 'vue';
import { useFreeday } from '../useFreeday.js';
import type { FdyBoardMoveDetail, FdyBoardOpenDetail, FdyBoardAddDetail } from '../index';

// A Vue wrapper over the kit's board (freeday-board.js on freeday-sortable.js), like FdyChart over
// its renderer: the gestures, menu, counts and limits are the enhancers', reviewed once. This
// renders the board markup from props and cancels every move, so the DOM changes only when the
// app replaces `cards` (applyBoardMove does the arithmetic). Needs `import '@cahyo-dimas/freeday'`
// once at app entry. Give it an aria-label (it falls through to the root).

/** One board column. `limit` caps the cards; `strict` refuses a drop that would pass it. */
export interface FdyKanbanColumn { key: string; label: string; limit?: number; strict?: boolean }

const props = defineProps<{
  columns: ReadonlyArray<FdyKanbanColumn>;
  cards: ReadonlyArray<T>;
  cardKey: (card: T) => string;
  columnOf: (card: T) => string;
  label: (card: T) => string;
  transitions?: Readonly<Record<string, ReadonlyArray<string>>>;
  canMove?: (card: T, toColumn: string) => string | null;
  addable?: boolean;
}>();

const emit = defineEmits<{
  move: [detail: FdyBoardMoveDetail];
  open: [detail: FdyBoardOpenDetail];
  add: [detail: FdyBoardAddDetail];
}>();

defineSlots<{ card?: (scope: { card: T }) => unknown }>();

const root = ref<HTMLElement | null>(null);
useFreeday(root);
const group = 'fdy-kanban-' + useId();
const transitionsJson = computed(() => (props.transitions ? JSON.stringify(props.transitions) : undefined));

/* Reported once per key per instance: a computed re-runs on every change, and one bad record must
   not blank the board, so it is neither thrown nor repeated. */
const reported = new Set<string>();
function reportOnce(id: string, err: unknown): void {
  if (reported.has(id)) return;
  reported.add(id);
  if (typeof window.reportError === 'function') window.reportError(err);
  else setTimeout(() => { throw err; }, 0);
}
function report(id: string, message: string): void { reportOnce(id, new TypeError('FdyKanban: ' + message)); }

const layout = computed(() => {
  /* A repeated column key is reported and only its first occurrence is rendered (Blazor throws). */
  const byColumn = new Map<string, T[]>();
  const columns: FdyKanbanColumn[] = [];
  for (const col of props.columns) {
    if (byColumn.has(col.key)) { report('column:' + col.key, `two columns share the key "${col.key}"; only the first is shown.`); continue; }
    byColumn.set(col.key, []);
    columns.push(col);
  }
  const byKey = new Map<string, T>();
  /* A key counts as seen before its column is checked, as in Blazor and applyBoardMove: the first
     record wins even when its column is unknown (then neither record is shown). */
  const seen = new Set<string>();
  for (const card of props.cards) {
    const key = props.cardKey(card);
    if (seen.has(key)) { report('dup:' + key, `two cards share the key "${key}"; only the first is shown.`); continue; }
    seen.add(key);
    const column = byColumn.get(props.columnOf(card));
    if (column === undefined) { report('col:' + key, `card "${key}" is in column "${props.columnOf(card)}", which is not in columns; it is not shown.`); continue; }
    byKey.set(key, card);
    column.push(card);
  }
  return { columns, byColumn, byKey };
});

function onMove(e: Event): void {
  e.preventDefault();
  emit('move', (e as CustomEvent<FdyBoardMoveDetail>).detail);
}
function onOpen(e: Event): void { emit('open', (e as CustomEvent<FdyBoardOpenDetail>).detail); }
function onAdd(e: Event): void { emit('add', (e as CustomEvent<FdyBoardAddDetail>).detail); }
function onCheck(e: Event): void {
  if (!props.canMove) return;
  const detail = (e as CustomEvent<{ key: string; refused: boolean; refuse: (reason: string) => void }>).detail;
  if (detail.refused) return;
  const toColumn = (e.target as HTMLElement).getAttribute('data-column');
  const card = layout.value.byKey.get(detail.key);
  if (toColumn === null || card === undefined) return;
  /* A rule that throws fails closed: the move is refused with the kit's own `refused` text, and the
     error is reported once per instance (a listener's exception would otherwise be swallowed by
     dispatchEvent and the move allowed). */
  let reason: string | null;
  try { reason = props.canMove(card, toColumn); }
  catch (err) { reportOnce('canMove', err); detail.refuse(''); return; }
  if (reason !== null) detail.refuse(reason);
}
</script>

<template>
  <div ref="root" class="fdy-board" role="group" :data-fdy-board="group" :data-transitions="transitionsJson"
       @fdy-board-move="onMove" @fdy-board-open="onOpen" @fdy-board-add="onAdd" @fdy-sort-check="onCheck">
    <div v-for="col in layout.columns" :key="col.key" class="fdy-board__col">
      <header class="fdy-board__head" :data-column="col.key" :data-label="col.label"
              :data-limit="col.limit" :data-limit-strict="col.strict ? '' : undefined">
        <span class="fdy-board__title">{{ col.label }}</span>
        <span class="fdy-board__count"></span>
      </header>
      <ul class="fdy-board__cell fdy-sortable" :data-fdy-sortable="group" data-fdy-sort-whole
          :data-key="col.key" :data-column="col.key" :data-label="col.label">
        <li v-for="card in layout.byColumn.get(col.key)" :key="cardKey(card)" class="fdy-board__card"
            :data-key="cardKey(card)" :data-label="label(card)">
          <button class="fdy-board__open" type="button">{{ label(card) }}</button>
          <slot name="card" :card="card" />
          <span class="fdy-board__actions">
            <button class="fdy-sortable__handle" type="button">
              <svg class="fdy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg>
            </button>
            <button class="fdy-board__menu" type="button">
              <svg class="fdy-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg>
            </button>
          </span>
        </li>
      </ul>
      <div v-if="addable" class="fdy-board__add" :data-column="col.key"></div>
    </div>
  </div>
</template>
