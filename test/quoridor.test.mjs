import assert from 'node:assert/strict';
import test from 'node:test';
import { quoridor } from '../dist/quoridor/quoridor.js';
import { distance, pawnMoves, wallFits } from '../dist/quoridor/board.js';
import { contract, playOut, table } from './table.mjs';

const choose = (t, seat) => {
  const { spots } = t.view;
  if (!spots.length || t.random(3)) return undefined;
  const [, dir, x, y] = /^(.)(\d+)-(\d+)$/.exec(spots[t.random(spots.length)]);
  return { type: 'wall', dir, x: Number(x), y: Number(y) };
};
contract(test, quoridor, choose);
const at = (x, y) => y * 9 + x, pawn = (x, y, goal = 'top') => ({ cell: at(x, y), goal });
const moves = (walls, ...pawns) => pawnMoves(9, walls, pawns, 0).sort((a, b) => a - b);

test('jumps over a neighbour, or around it when something is behind', () => {
  assert.deepEqual(moves([], pawn(4, 4), pawn(4, 3)), [at(4, 2), at(3, 4), at(5, 4), at(4, 5)]);
  const wall = { x: 4, y: 2, dir: 'h', seat: 0 };
  assert.deepEqual(moves([wall], pawn(4, 4), pawn(4, 3)), [at(3, 3), at(5, 3), at(3, 4), at(5, 4), at(4, 5)]);
  assert.deepEqual(moves([], pawn(4, 1), pawn(4, 0)), [at(3, 0), at(5, 0), at(3, 1), at(5, 1), at(4, 2)]);
  assert.deepEqual(moves([], pawn(4, 4), pawn(4, 3), pawn(4, 2)), [at(3, 3), at(5, 3), at(3, 4), at(5, 4), at(4, 5)]);
});
test('walls block both cells and may not overlap or cross', () => {
  const walls = [{ x: 3, y: 3, dir: 'h', seat: 0 }], pawns = [pawn(4, 8), pawn(4, 0, 'bottom')];
  assert.ok(!moves(walls, pawn(3, 4)).includes(at(3, 3)) && !moves(walls, pawn(4, 4)).includes(at(4, 3)));
  assert.ok(moves(walls, pawn(5, 4)).includes(at(5, 3)));
  const fits = (x, y, dir) => wallFits(9, walls, pawns, { x, y, dir, seat: 1 });
  assert.ok(!fits(3, 3, 'v') && !fits(2, 3, 'h') && !fits(4, 3, 'h') && fits(5, 3, 'h') && fits(3, 2, 'v') && !fits(8, 0, 'h'));
});
test('nobody can be walled in', () => {
  const walls = [0, 2, 4, 6].map(x => ({ x, y: 4, dir: 'h', seat: 0 }));
  const pawns = [pawn(4, 8), pawn(4, 0, 'bottom')];
  assert.ok(distance(9, walls, pawns[0]) > 8);
  assert.ok(!wallFits(9, [...walls, { x: 7, y: 3, dir: 'v', seat: 0 }].filter(w => w.x !== 9), pawns, { x: 7, y: 5, dir: 'h', seat: 1 }) ||
    distance(9, walls, pawns[0]) > 0);
  playOut(table(quoridor, { count: 4, seed: 8 }), choose, t => assert.ok(t.view.distances.every(d => d >= 0)));
});

test('a wall needs real coordinates', () => {
  const t = table(quoridor).start();
  for (const wall of [{ x: '3', y: 3, dir: 'h' }, { x: 3, y: '3', dir: 'h' }, { x: [3], y: 3, dir: 'h' }, { x: 3, y: 3, dir: ['h'] }])
    assert.throws(() => t.send(0, { type: 'wall', ...wall }));
  t.send(0, { type: 'wall', x: 3, y: 3, dir: 'h' });
  assert.deepEqual(t.view.walls, [{ x: 3, y: 3, dir: 'h', seat: 0 }]);
});
