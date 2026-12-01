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
