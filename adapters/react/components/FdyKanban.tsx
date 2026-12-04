import { useEffect, useId, useMemo, useRef, useState, Fragment, type JSX, type ReactNode } from 'react';
import { useFreeday } from '../useFreeday.js';
import type { FdyBoardMoveDetail, FdyBoardOpenDetail, FdyBoardAddDetail, FdyBoardCollapseDetail } from '../index';

// A React wrapper over the kit's board (freeday-board.js on freeday-sortable.js), like FdyChart
// over its renderer. Every move is cancelled: the DOM changes only when the app replaces `cards`
// (applyBoardMove does the arithmetic). Needs `import '@cahyo-dimas/freeday'` once at app entry.
//
// With `lanes` the board has swimlane rows (spec 2026-12-01-board-lanes-collapse-design.md): a card's
// lane comes from `laneOf` (null or no `laneOf` = the unassigned lane). With `collapsible` each
// header gets the kit's collapse button; the toggle is cancelled like a move and reported through
// `onCollapsedChange`. `collapsed` is controlled when given, local state otherwise.

export interface FdyKanbanColumn { key: string; label: string; limit?: number; strict?: boolean }

/** One swimlane row. `key` is what `laneOf` returns. */
export interface FdyKanbanLane { key: string; label: string }

export interface FdyKanbanProps<T> {
  columns: ReadonlyArray<FdyKanbanColumn>;
  cards: ReadonlyArray<T>;
  cardKey: (card: T) => string;
  columnOf: (card: T) => string;
  label: (card: T) => string;
  renderCard?: (card: T) => ReactNode;
  transitions?: Readonly<Record<string, ReadonlyArray<string>>>;
  canMove?: (card: T, toColumn: string, toLane: string | null) => string | null;
  addable?: boolean;
  lanes?: ReadonlyArray<FdyKanbanLane>;
  laneOf?: (card: T) => string | null;
  laneLocked?: boolean;
  showUnassigned?: boolean;
  collapsible?: boolean;
  collapsed?: ReadonlyArray<string>;
  onCollapsedChange?: (next: string[]) => void;
  onMove?: (detail: FdyBoardMoveDetail) => void;
  onOpen?: (detail: FdyBoardOpenDetail) => void;
  onAdd?: (detail: FdyBoardAddDetail) => void;
  'aria-label': string;
  id?: string;
  /** Text overrides for the board and its lists (e.g. `data-fdy-text-add`, `data-fdy-text-handle-group`); they land on the board root. */
  [text: `data-fdy-text-${string}`]: string | undefined;
}

function reportOnce(seen: Set<string>, id: string, err: unknown): void {
  if (seen.has(id)) return;
  seen.add(id);
  if (typeof window.reportError === 'function') window.reportError(err);
  else setTimeout(() => { throw err; }, 0);
}

/** The cell's `data-key`: the column and the lane (null = unassigned). */
function cellKey(column: string, lane: string | null): string { return JSON.stringify([column, lane]); }

export function FdyKanban<T>(props: FdyKanbanProps<T>): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);
  useFreeday(root);
  const group = 'fdy-kanban-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reported = useRef(new Set<string>());
  const latest = useRef(props);
  latest.current = props;
  const [localCollapsed, setLocalCollapsed] = useState<string[]>([]);
  const collapsed: ReadonlyArray<string> = props.collapsed ?? localCollapsed;
  const collapsedNow = useRef(collapsed);
  collapsedNow.current = collapsed;
  const isCollapsed = (column: string): boolean => collapsed.includes(column);
  const mark = (column: string): '' | undefined => (isCollapsed(column) ? '' : undefined);

  const layout = useMemo(() => {
    const byColumn = new Map<string, T[]>();
    const byKey = new Map<string, T>();
    const byCell = new Map<string, T[]>();
    const lanes: FdyKanbanLane[] = [];
    const laneKeys = new Set<string>();
    let anyUnassigned = false;
    const bad: Array<{ id: string; message: string }> = [];
    /* A repeated column key is reported and only its first occurrence is rendered (Blazor throws). */
    const columns: FdyKanbanColumn[] = [];
    for (const col of props.columns) {
      if (byColumn.has(col.key)) { bad.push({ id: 'column:' + col.key, message: `two columns share the key "${col.key}"; only the first is shown.` }); continue; }
      byColumn.set(col.key, []);
      columns.push(col);
    }
    /* Lanes: a repeated key is reported and only its first occurrence is rendered (Blazor throws). */
    for (const lane of props.lanes ?? []) {
      if (laneKeys.has(lane.key)) { bad.push({ id: 'lanekey:' + lane.key, message: `two lanes share the key "${lane.key}"; only the first is shown.` }); continue; }
      laneKeys.add(lane.key);
      lanes.push(lane);
    }
    /* A key counts as seen before its column is checked, as in Blazor and applyBoardMove: the first
       record wins even when its column is unknown (then neither record is shown). */
    const seen = new Set<string>();
    for (const card of props.cards) {
      const key = props.cardKey(card);
      if (seen.has(key)) { bad.push({ id: 'dup:' + key, message: `two cards share the key "${key}"; only the first is shown.` }); continue; }
      seen.add(key);
      const column = byColumn.get(props.columnOf(card));
      if (column === undefined) { bad.push({ id: 'col:' + key, message: `card "${key}" is in column "${props.columnOf(card)}", which is not in columns; it is not shown.` }); continue; }
      const lane = props.laneOf ? props.laneOf(card) : null;
      if (props.lanes && lane !== null && !laneKeys.has(lane)) { bad.push({ id: 'lane:' + key, message: `card "${key}" is in lane "${lane}", which is not in lanes; it is not shown.` }); continue; }
      byKey.set(key, card);
      column.push(card);
      if (lane === null) anyUnassigned = true;
      const id = cellKey(props.columnOf(card), lane);
      const cell = byCell.get(id);
      if (cell === undefined) byCell.set(id, [card]); else cell.push(card);
    }
    const rows: Array<{ key: string | null; label: string }> = [
      ...(props.showUnassigned === true || anyUnassigned ? [{ key: null, label: '' }] : []),
      ...lanes,
    ];
    return { columns, byColumn, byKey, rows, byCell, bad };
  }, [props.columns, props.cards, props.cardKey, props.columnOf, props.lanes, props.laneOf, props.showUnassigned]);
  const byKey = useRef(layout.byKey);
  byKey.current = layout.byKey;
  /* Reported from an effect, once per key per instance, so the memo stays pure. */
  useEffect(() => { for (const b of layout.bad) reportOnce(reported.current, b.id, new TypeError('FdyKanban: ' + b.message)); }, [layout]);
  const texts = Object.fromEntries(Object.entries(props).filter(([k]) => k.startsWith('data-fdy-text-')));

  /* Custom DOM events: React has no synthetic handlers for them, so they are native listeners that
     read the latest props through a ref. */
  useEffect(() => {
    const el = root.current;
    if (el === null) return undefined;
    const onMove = (e: Event): void => { e.preventDefault(); latest.current.onMove?.((e as CustomEvent<FdyBoardMoveDetail>).detail); };
    const onCollapse = (e: Event): void => {
      e.preventDefault();
      const { column, collapsed: asked } = (e as CustomEvent<FdyBoardCollapseDetail>).detail;
      const rest = collapsedNow.current.filter((k) => k !== column);
      const next = asked ? [...rest, column] : rest;
      /* Uncontrolled: two toggles before a re-render compute from the fresh list. A controlled parent may
         refuse, so its list is only read back from props at render. */
      if (latest.current.collapsed === undefined) { collapsedNow.current = next; setLocalCollapsed(next); }
      latest.current.onCollapsedChange?.(next);
    };
    const onOpen = (e: Event): void => { latest.current.onOpen?.((e as CustomEvent<FdyBoardOpenDetail>).detail); };
    const onAdd = (e: Event): void => { latest.current.onAdd?.((e as CustomEvent<FdyBoardAddDetail>).detail); };
    const onCheck = (e: Event): void => {
      const canMove = latest.current.canMove;
      if (!canMove) return;
      const detail = (e as CustomEvent<{ key: string; refused: boolean; refuse: (reason: string) => void }>).detail;
      if (detail.refused) return;
      const toColumn = (e.target as HTMLElement).getAttribute('data-column');
      const card = byKey.current.get(detail.key);
      if (toColumn === null || card === undefined) return;
      /* A rule that throws fails closed: the move is refused with the kit's own `refused` text, and
         the error is reported once per instance (a listener's exception would otherwise be
         swallowed by dispatchEvent and the move allowed). */
      let reason: string | null;
      try { reason = canMove(card, toColumn, (e.target as HTMLElement).getAttribute('data-lane')); }
      catch (err) { reportOnce(reported.current, 'canMove', err); detail.refuse(''); return; }
      if (reason !== null) detail.refuse(reason);
    };
    el.addEventListener('fdy-board-move', onMove);
    el.addEventListener('fdy-board-collapse', onCollapse);
    el.addEventListener('fdy-board-open', onOpen);
    el.addEventListener('fdy-board-add', onAdd);
    el.addEventListener('fdy-sort-check', onCheck);
    return () => {
      el.removeEventListener('fdy-board-move', onMove);
      el.removeEventListener('fdy-board-collapse', onCollapse);
      el.removeEventListener('fdy-board-open', onOpen);
      el.removeEventListener('fdy-board-add', onAdd);
      el.removeEventListener('fdy-sort-check', onCheck);
    };
  }, []);

  const header = (col: FdyKanbanColumn): JSX.Element => (
    <header className="fdy-board__head" data-column={col.key} data-label={col.label}
            data-limit={col.limit} data-limit-strict={col.strict ? '' : undefined} data-collapsed={mark(col.key)}>
      <span className="fdy-board__title">{col.label}</span>
      <span className="fdy-board__count" />
      {props.collapsible ? <span className="fdy-board__collapse" /> : null}
    </header>
  );
  const cell = (col: FdyKanbanColumn, cards: ReadonlyArray<T>, lane: string | null | undefined): JSX.Element => (
    <ul className="fdy-board__cell fdy-sortable" data-fdy-sortable={group} data-fdy-sort-whole=""
        data-key={lane === undefined ? col.key : cellKey(col.key, lane)} data-column={col.key}
        data-label={lane === undefined ? col.label : undefined} data-lane={lane ?? undefined} data-collapsed={mark(col.key)}>
      {cards.map((card) => (
        <li key={props.cardKey(card)} className="fdy-board__card" data-key={props.cardKey(card)} data-label={props.label(card)}>
          <button className="fdy-board__open" type="button">{props.label(card)}</button>
          {props.renderCard ? props.renderCard(card) : null}
          <span className="fdy-board__actions">
            <button className="fdy-sortable__handle" type="button">
              <svg className="fdy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg>
            </button>
            <button className="fdy-board__menu" type="button">
              <svg className="fdy-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg>
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
  const add = (col: FdyKanbanColumn, lane: string | null | undefined): JSX.Element | null => (
    props.addable ? <div className="fdy-board__add" data-column={col.key} data-lane={lane ?? undefined} data-collapsed={mark(col.key)} /> : null
  );

  return (
    <div ref={root} {...texts} id={props.id} className={props.lanes ? 'fdy-board fdy-board--lanes' : 'fdy-board'} role="group" aria-label={props['aria-label']} data-fdy-board={group}
         data-transitions={props.transitions ? JSON.stringify(props.transitions) : undefined}
         data-lane-locked={props.lanes && props.laneLocked ? '' : undefined}>
      {props.lanes ? (
        <>
          <div className="fdy-board__lane-picker" />
          <div className="fdy-board__heads">
            <span className="fdy-board__corner" />
            {layout.columns.map((col) => <Fragment key={col.key}>{header(col)}</Fragment>)}
          </div>
          {layout.rows.map((row) => (
            <div key={row.key ?? '\u0000unassigned'} className={row.key === null ? 'fdy-board__lane fdy-board__lane--unassigned' : 'fdy-board__lane'}
                 data-lane={row.key ?? undefined} data-label={row.key === null ? undefined : row.label}>
              <div className="fdy-board__lane-head">
                <span className="fdy-board__title">{row.key === null ? '' : row.label}</span>
                <span className="fdy-board__lane-count" />
              </div>
              {layout.columns.map((col) => (
                <div key={col.key} className="fdy-board__slot" data-column={col.key} data-collapsed={mark(col.key)}>
                  {cell(col, layout.byCell.get(cellKey(col.key, row.key)) ?? [], row.key)}
                  {add(col, row.key)}
                </div>
              ))}
            </div>
          ))}
        </>
      ) : layout.columns.map((col) => (
        <div key={col.key} className="fdy-board__col">
          {header(col)}
          {cell(col, layout.byColumn.get(col.key) ?? [], undefined)}
          {add(col, undefined)}
        </div>
      ))}
    </div>
  );
}
