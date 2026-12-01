import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBoardMove } from '../adapters/core/board-move.js';

const opts = {
  cardKey: (c) => c.id,
  columnOf: (c) => c.col,
  withColumn: (c, col) => ({ ...c, col }),
};
const cards = Object.freeze([
  Object.freeze({ id: 'a', col: 'todo' }), Object.freeze({ id: 'b', col: 'todo' }),
  Object.freeze({ id: 'c', col: 'done' }), Object.freeze({ id: 'd', col: 'todo' }),
]);
const lanes = (list) => ['todo', 'done'].map((k) => k + ':' + list.filter((c) => c.col === k).map((c) => c.id).join('')).join(' ');
const mv = (key, fromCol, fromIdx, toCol, toIdx) => ({ key, from: { column: fromCol, lane: null, index: fromIdx }, to: { column: toCol, lane: null, index: toIdx }, order: [], fromOrder: [] });

test('appends to the end of another column', () => {
  assert.equal(lanes(applyBoardMove(cards, mv('a', 'todo', 0, 'done', 1), opts)), 'todo:bd done:ca');
});
test('inserts at the top of a non-empty column', () => {
  assert.equal(lanes(applyBoardMove(cards, mv('d', 'todo', 2, 'done', 0), opts)), 'todo:ab done:dc');
});
test('moves down and up within one column', () => {
  assert.equal(lanes(applyBoardMove(cards, mv('a', 'todo', 0, 'todo', 2), opts)), 'todo:bda done:c');
  assert.equal(lanes(applyBoardMove(cards, mv('d', 'todo', 2, 'todo', 0), opts)), 'todo:dab done:c');
});
test('into an empty column', () => {
  const two = [{ id: 'a', col: 'todo' }, { id: 'b', col: 'todo' }];
  assert.equal(lanes(applyBoardMove(two, mv('b', 'todo', 1, 'done', 0), opts)), 'todo:a done:b');
});
test('calls withColumn only when the column changes, and never mutates its input', () => {
  let calls = 0;
  const counted = { ...opts, withColumn: (c, col) => { calls++; return { ...c, col }; } };
  const same = applyBoardMove(cards, mv('a', 'todo', 0, 'todo', 1), counted);
  assert.equal(calls, 0);
  assert.equal(same.find((c) => c.id === 'a'), cards[0], 'the same object when only the order changes');
  applyBoardMove(cards, mv('a', 'todo', 0, 'done', 0), counted);
  assert.equal(calls, 1);
  assert.equal(lanes(cards), 'todo:abd done:c', 'input untouched');
});
test('an unknown key is a TypeError that names it', () => {
  assert.throws(() => applyBoardMove(cards, mv('zz', 'todo', 0, 'done', 0), opts), (e) => e instanceof TypeError && /"zz"/.test(e.message));
});
test('interleaved columns: the order within each column is kept, whatever the array order', () => {
  // todo and done alternate in the array, so a column index is never an array index.
  const mixed = [{ id: 'a', col: 'todo' }, { id: 'x', col: 'done' }, { id: 'b', col: 'todo' }, { id: 'y', col: 'done' }, { id: 'c', col: 'todo' }, { id: 'z', col: 'done' }];
  assert.equal(lanes(applyBoardMove(mixed, mv('c', 'todo', 2, 'done', 1), opts)), 'todo:ab done:xcyz');
  assert.equal(lanes(applyBoardMove(mixed, mv('a', 'todo', 0, 'todo', 1), opts)), 'todo:bac done:xyz');
  assert.equal(lanes(applyBoardMove(mixed, mv('z', 'done', 2, 'todo', 0), opts)), 'todo:zabc done:xy');
});
test('raw-HTML apps reach it by the package name: @cahyo-dimas/freeday/board-move', async () => {
  const pkg = await import('@cahyo-dimas/freeday/board-move');
  assert.equal(pkg.applyBoardMove, applyBoardMove, 'the same module as the adapters re-export');
});

// ---- swimlanes (3.31.0) ----
const L = (key, column, lane) => ({ key, column, lane });
const laneOpts = {
  cardKey: (c) => c.key, columnOf: (c) => c.column,
  withColumn: (c, column) => ({ ...c, column }), laneOf: (c) => c.lane, withLane: (c, lane) => ({ ...c, lane }),
};
const ids = (list) => list.map((c) => `${c.key}:${c.column}/${c.lane ?? '-'}`).join(' ');

test('lanes: to.index is relative to the destination cell (column and lane)', () => {
  const list = [L('a', 'antre', 'budi'), L('b', 'antre', 'sari'), L('c', 'antre', 'budi'), L('d', 'kerja', 'budi')];
  const out = applyBoardMove(list, { key: 'd', from: { lane: 'budi' }, to: { column: 'antre', lane: 'budi', index: 1 } }, laneOpts);
  assert.equal(ids(out), 'a:antre/budi b:antre/sari d:antre/budi c:antre/budi');
});
test('lanes: a lane change within one column calls withLane only', () => {
  let cols = 0;
  const o = { ...laneOpts, withColumn: (c, column) => { cols++; return { ...c, column }; } };
  const out = applyBoardMove([L('a', 'antre', 'budi'), L('b', 'antre', 'sari')],
    { key: 'a', from: { lane: 'budi' }, to: { column: 'antre', lane: 'sari', index: 1 } }, o);
  assert.equal(ids(out), 'b:antre/sari a:antre/sari');
  assert.equal(cols, 0);
});
test('lanes: unassigned is null both ways', () => {
  const out = applyBoardMove([L('a', 'antre', null), L('b', 'antre', 'budi')],
    { key: 'b', from: { lane: 'budi' }, to: { column: 'antre', lane: null, index: 0 } }, laneOpts);
  assert.equal(ids(out), 'b:antre/- a:antre/-');
});
test('lanes: a lane change without withLane throws TypeError naming the key and both lanes; nothing is mutated', () => {
  const list = [L('a', 'antre', 'budi')];
  const { withLane, ...noWith } = laneOpts;
  assert.throws(() => applyBoardMove(list, { key: 'a', from: { lane: 'budi' }, to: { column: 'antre', lane: 'sari', index: 0 } }, noWith),
    (e) => e instanceof TypeError && /"a"/.test(e.message) && /"budi"/.test(e.message) && /"sari"/.test(e.message));
  assert.equal(ids(list), 'a:antre/budi');
});
test('lanes: without laneOf the event lanes decide whether the lane changes', () => {
  const { laneOf, withLane, ...plain } = laneOpts;
  const list = [L('a', 'antre', 'budi')];
  assert.throws(() => applyBoardMove(list, { key: 'a', from: { lane: 'budi' }, to: { column: 'kerja', lane: 'sari', index: 0 } }, plain), TypeError);
  assert.equal(applyBoardMove(list, { key: 'a', from: { lane: 'budi' }, to: { column: 'kerja', lane: 'budi', index: 0 } }, plain).length, 1);
});
test('lanes: withLane without laneOf throws TypeError', () => {
  const { laneOf, ...noLaneOf } = laneOpts;
  assert.throws(() => applyBoardMove([L('a', 'antre', 'budi')], { key: 'a', to: { column: 'kerja', index: 0 } }, noLaneOf), TypeError);
});
test('lanes: withLane runs only on a lane change (spy)', () => {
  let calls = 0;
  const o = { ...laneOpts, withLane: (c, lane) => { calls++; return { ...c, lane }; } };
  const list = [L('a', 'antre', 'budi'), L('b', 'kerja', 'budi')];
  applyBoardMove(list, { key: 'a', from: { lane: 'budi' }, to: { column: 'kerja', lane: 'budi', index: 0 } }, o);
  assert.equal(calls, 0, 'column-only move');
  applyBoardMove(list, { key: 'a', from: { lane: 'budi' }, to: { column: 'antre', lane: 'sari', index: 0 } }, o);
  assert.equal(calls, 1, 'lane-only move');
});
test('lanes: a laneOf returning undefined means unassigned', () => {
  const o = { ...laneOpts, laneOf: (c) => c.lane };
  const list = [{ key: 'a', column: 'antre' }, L('b', 'antre', 'budi')];
  const out = applyBoardMove(list, { key: 'b', from: { lane: 'budi' }, to: { column: 'antre', lane: null, index: 0 } }, o);
  assert.equal(out.map((c) => c.key + ':' + (c.lane ?? '-')).join(' '), 'b:- a:-');
});
test('lanes: a 3.30 call (no lanes anywhere) is unchanged', () => {
  const { laneOf, withLane, ...plain } = laneOpts;
  const out = applyBoardMove([L('a', 'antre'), L('b', 'kerja')],
    { key: 'a', from: { column: 'antre', lane: null, index: 0 }, to: { column: 'kerja', lane: null, index: 1 } }, plain);
  assert.equal(ids(out), 'b:kerja/- a:kerja/-');
});
