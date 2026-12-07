# Freeday: `FdyKanban`, the typed board wrapper (Design Spec)

- **Status:** Approved 2026-12-01.
- **Kit version at writing:** 3.29.0. Target release: **3.30.0** (minor, additive).
- **Builds on:** `2026-11-27-kanban-board-design.md` (the 3.29 board; its §9 fixed this wrapper's
  outline) and `2026-11-27-sortable-groups-design.md`.
- **Scope:** a pure move helper (JS + C#); one enhancer addition (status transitions) and one
  sortable refinement (first refusal wins); `FdyKanban<T>` in Vue, React and Blazor; types; docs.
  Swimlanes and collapsible columns stay 3.31.

## 1. Owner decisions (2026-12-01)

1. **State: an event plus a pure helper.** The wrapper emits `move`; the app decides. The kit ships
   `applyBoardMove(cards, move, opts)` (C#: `FdyBoard.ApplyMove`) so the position arithmetic lives
   in one tested place, and an app can save to a server first, apply, or refuse.
2. **The wrapper renders the card frame, the app fills the body.** Title (as the open button), grip
   and ⋮ are always rendered by the wrapper; a slot fills the body below the title.
3. **Per-card rules in two forms.** `transitions` (data, every stack, enforced by the enhancer) and,
   in Vue and React, `canMove(card, toColumn)` returning a reason or `null`.

Architecture (controller's call, not a fork): like `FdyChart`, the wrapper renders markup reactively
and the 3.29 enhancers (`freeday-board.js`, `freeday-sortable.js`) do the behaviour. Re-implementing
the gesture code natively three times would re-open every defect 3.28–3.29 closed. So `FdyKanban` is
the second typed wrapper, after `FdyChart`, that needs `import '@cahyo-dimas/freeday'` (Vue/React)
or the enhancer scripts (Blazor).

## 2. `applyBoardMove`

```ts
applyBoardMove<T>(
  cards: readonly T[],
  move: FdyBoardMoveDetail,
  opts: { cardKey: (c: T) => string; columnOf: (c: T) => string; withColumn: (c: T, column: string) => T },
): T[]
```

- Returns a NEW array; the input is never mutated.
- The moved card is `withColumn(card, move.to.column)` when its column changes, else the same object.
- It is placed so that, filtering the result by `columnOf`, it sits at index `move.to.index` of its
  column; other columns' relative order is unchanged; within the destination, the other cards keep
  their relative order.
- Throws `TypeError` when `move.key` matches no card (names the key).
- File: `adapters/core/board-move.js` + `.d.ts`; exported from `@cahyo-dimas/freeday/vue` and `/react`.
- C#: `public static class FdyBoard { public static IReadOnlyList<T> ApplyMove<T>(IReadOnlyList<T>
  cards, FdyBoardMove move, Func<T,string> cardKey, Func<T,string> columnOf, Func<T,string,T>
  withColumn) }` with the same semantics; `ArgumentException` for an unknown key.

## 3. Enhancer changes (3.29 → 3.30)

### 3.1 First refusal wins (sortable)
`fdy-sort-check`'s `refuse(reason)` keeps the FIRST reason given in a check; later calls are ignored.
The detail gains a read-only `refused: boolean`. A single rule behaves exactly as in 3.29.

### 3.2 Board listener in the capture phase
The board's `fdy-sort-check` listener (transitions, then strict WIP) is registered with
`capture: true` on the board, so it runs before any bubble listener on the board or above it,
whatever order they were added in. Rule order is therefore fixed:
1. the app's `data-fdy-sort-refuse` (read by sortable before dispatch);
2. status transitions (§3.3);
3. strict WIP limit;
4. `canMove` (the wrapper's bubble listener skips a check already `refused`).

### 3.3 Status transitions: `data-transitions` on `.fdy-board`
- JSON object: column key → array of column keys it may move to, e.g.
  `{"antre":["dikerjakan"],"dikerjakan":["qc","antre"]}`.
- A column that is a key may only send cards to the listed columns. A column absent from the map is
  unrestricted. A reorder within a column is always allowed. Targets that are not columns are ignored.
- Read live (attribute observed); refusal string `transitionRefused`:
  `{label} cannot go from {from} to {to}.` (`{from}`/`{to}` are the columns' labels).
- Invalid JSON is reported once (`reportError`, a `TypeError` naming the board) and the board then
  refuses every cross-column move with `transitionRefused` until the attribute is valid: a broken
  workflow rule fails closed.
- Applies to pointer, keyboard lift, `move()` and the menu (all go through `fdy-sort-check`).

## 4. `FdyKanban<T>`

| | Vue | React | Blazor |
|---|---|---|---|
| columns | `columns: FdyKanbanColumn[]` | same | `Columns` |
| cards | `cards: readonly T[]` | same | `Cards` |
| key / column / title | `cardKey`, `columnOf`, `label` (functions) | same | `CardKey`, `ColumnOf`, `Label` (`Func<T,string>`) |
| card body | slot `card` (`{ card }`) | `renderCard(card)` | `CardTemplate` (`RenderFragment<T>`) |
| transitions | `transitions?: Record<string, string[]>` | same | `Transitions` (`IReadOnlyDictionary<string, IReadOnlyList<string>>?`) |
| per-card rule | `canMove?: (card, toColumn) => string \| null` | same | — (not bridgeable synchronously) |
| add card | `addable?: boolean` | same | `Addable` |
| events | `move`, `open`, `add` | `onMove`, `onOpen`, `onAdd` | `OnMove`, `OnOpen`, `OnAdd` |
| name | `aria-label` (required, falls through to root) | `'aria-label'` prop | `AriaLabel` |

`FdyKanbanColumn = { key: string; label: string; limit?: number; strict?: boolean }`
(C# record `FdyKanbanColumn(string Key, string Label, int? Limit, bool Strict)`).

Rendering (spec 3.29 §3): root `<div class="fdy-board" role="group" aria-label data-fdy-board="<unique>"
data-transitions?>`; per column a `.fdy-board__col` with a header (`data-column`, `data-label`,
`data-limit`, `data-limit-strict`), an empty `.fdy-board__count`, a cell `<ul>` (`fdy-board__cell
fdy-sortable`, `data-fdy-sortable=<group>`, `data-fdy-sort-whole`, `data-key`=column key,
`data-column`, `data-label`), and, when `addable`, an empty `.fdy-board__add[data-column]`. Cards:
`<li class="fdy-board__card" data-key data-label>` with `<button class="fdy-board__open">{label}</button>`,
the slot body, and `.fdy-board__actions` holding the grip (`.fdy-sortable__handle`) and ⋮
(`.fdy-board__menu`), each with an `aria-hidden` icon. Cards appear in `cards` order, filtered per
column. `data-fdy-text-*` attributes fall through to the root.

Behaviour:
- `move`: the wrapper cancels `fdy-board-move` in the same turn and emits its detail. The DOM changes
  only when the app replaces `cards`.
- `open` / `add`: re-emitted from `fdy-board-open` / `fdy-board-add`.
- `canMove`: a bubble `fdy-sort-check` listener on the root; skips when `e.detail.refused`; reads the
  destination column from the target cell's `data-column` (lane-proof for 3.31) and the card from
  `cardKey`; calls `refuse(reason)` when the function returns a string.
- A card whose `columnOf` names no column is not rendered; a duplicate `cardKey` renders only its
  first occurrence. Each is reported ONCE per key per instance (`reportError` in Vue/React;
  `ILogger.LogWarning` in Blazor). Not thrown: one bad record must not blank the whole board.
- Hydration: Vue/React `useFreeday(rootRef)` (re-hydrates cells a later render adds). Blazor:
  `FreedayComponentBase`, NOT render-once (`ShouldRender` stays true, cards keyed with `@key`), with
  `FreedayBlazor.initAll(Root)` after every render (idempotent) and `boardOn` on first render.
- Focus after a move follows the card by `data-key` (3.28 focus watch, 2 s). An app that saves to a
  server for longer than that before applying leaves focus on the old grip; documented.

## 5. Tests

- `test/board-move.test.mjs` (unit): append to an empty column; insert at the top of a non-empty
  column; move up and down within a column; `withColumn` called only on a column change; input not
  mutated; unknown key → `TypeError`. The same table in xUnit for `FdyBoard.ApplyMove`.
- `browser/board.mjs` (enhancer): transitions refuse by pointer, keyboard lift, `move()` and the menu
  (`aria-disabled` with the reason); reorder within a refused-out column still allowed; invalid JSON
  reported and fails closed; rule order (attribute → transitions → strict WIP → a later listener)
  and `refuse` first-wins with `refused` true.
- `browser/kanban.mjs` (wrappers): Vue and React entries each: a drag moves the card through
  `applyBoardMove`; `canMove` refusal shows its pill; `transitions` refusal; `open`/`add` events;
  slot body renders; focus follows the card; unknown column and duplicate key reported once and the
  rest of the board renders.
- bUnit: markup (columns, cards per column via `ColumnOf`, `CardTemplate`, `data-transitions` JSON,
  add regions), `[JSInvokable]` handlers raise `OnMove`/`OnOpen`/`OnAdd`, unknown column logged once.
- `npm run typecheck:react`.

## 6. Docs

- `COMPONENTS.md`: a `FdyKanban` section with `### Props — \`<FdyKanban>\`` (the docs test requires
  every exported wrapper's props), `applyBoardMove`, the rule order, and `data-transitions` under the
  board section.
- `docs/agent-onboarding.md`: add `FdyKanban` to the typed-wrapper list and to the enhancer-import
  exception beside `FdyChart`. **This changes the block apps copy into their CLAUDE.md**: the 3.30
  release notes must tell the consumer app to replace its block.
- `.d.ts`: `FdyKanbanProps`, `FdyKanbanColumn`, `applyBoardMove`.

## 7. Out of scope
Swimlanes and collapse (3.31). Persistence of order (the app's). A built-in card anatomy.
