import { createTableExecutor, type OptionValues, type Table, type TableGame } from '@perabel-hub/game-core';
import { atGoal, distance, pawnMoves, wallFits, type Pawn, type Wall } from './board.js';

export const options = {
  size: { values: [7, 9, 11], default: 9 },
  /** Walls shared out between all players. */
  walls: { values: [12, 16, 20, 24], default: 20 },
} as const;

export interface QuoridorView {
  size: number;
  pawns: Pawn[];
  walls: Wall[];
  left: number[];
  moves: number[];
  /** Every wall that may still be placed, as `h3-4` or `v0-7`. */
  spots: string[];
  distances: number[];
  last?: { seat: number; from?: number; wall?: Wall };
}
type T = Table<QuoridorView, object, object, OptionValues<typeof options>>;

function turn(t: T, seat: number) {
  const v = t.view;
  v.moves = pawnMoves(v.size, v.walls, v.pawns, seat);
  v.spots = [];
  if (v.left[seat]) for (let y = 0; y < v.size - 1; y++) for (let x = 0; x < v.size - 1; x++) for (const dir of ['h', 'v'] as const)
    if (wallFits(v.size, v.walls, v.pawns, { x, y, dir, seat })) v.spots.push(`${dir}${x}-${y}`);
  v.distances = v.pawns.map(pawn => distance(v.size, v.walls, pawn));
  t.ask('play', seat);
}

export const quoridor: TableGame<QuoridorView, object, object, typeof options> = {
  gameType: 'quoridor',
  counts: [2, 4],
  options,
  setup(t) {
    const size = Number(t.options.size), mid = (size - 1) / 2, end = size - 1;
    const bottom: Pawn = { cell: end * size + mid, goal: 'top' }, top: Pawn = { cell: mid, goal: 'bottom' };
    const left: Pawn = { cell: mid * size, goal: 'right' }, right: Pawn = { cell: mid * size + end, goal: 'left' };
    t.state.view = {
      size, walls: [], moves: [], spots: [], distances: [],
      pawns: t.count === 2 ? [bottom, top] : [bottom, left, top, right],
      left: t.seats.map(() => Number(t.options.walls) / t.count),
    };
    turn(t, 0);
  },
  act(t, seat, action) {
    const v = t.view;
    if (action.type === 'move') {
      const to = action.to as number, from = v.pawns[seat].cell;
      if (!v.moves.includes(to)) throw new Error('이동할 수 없는 칸이에요.');
      v.pawns[seat].cell = to;
      v.last = { seat, from };
      t.event('move', { seat, from, to });
      if (atGoal(v.size, v.pawns[seat])) {
        v.moves = [];
        v.spots = [];
        return t.finish([seat], '가장 먼저 반대편에 도착했어요.');
      }
    } else if (action.type === 'wall') {
      const { x, y, dir } = action as unknown as Wall;
      // The name of a spot would also match text such as "3", which is no coordinate.
      if (!Number.isInteger(x) || !Number.isInteger(y) || typeof dir !== 'string' || !v.spots.includes(`${dir}${x}-${y}`)) throw new Error('이곳에는 벽을 놓을 수 없어요.');
      const wall: Wall = { x, y, dir, seat };
      v.walls.push(wall);
      v.left[seat]--;
      v.last = { seat, wall };
      t.event('wall', { seat, x, y, dir });
    } else throw new Error('잘못된 요청이에요.');
    const waiting = t.seats.map((_, i) => (seat + 1 + i) % t.count);
    // A pawn enclosed by others and walls loses its turn.
    const next = waiting.find(i => v.left[i] > 0 || pawnMoves(v.size, v.walls, v.pawns, i).length) ?? waiting[0];
    turn(t, next);
  },
  auto(t, seat) {
    const v = t.view;
    if (!v.moves.length) {
      const [, dir, x, y] = /^(.)(\d+)-(\d+)$/.exec(v.spots[0])!;
      return { type: 'wall', dir, x: Number(x), y: Number(y) };
    }
    const steps = (cell: number) => distance(v.size, v.walls, { ...v.pawns[seat], cell });
    return { type: 'move', to: v.moves.reduce((a, b) => steps(b) < steps(a) ? b : a) };
  },
};
export const execute = createTableExecutor(quoridor);
