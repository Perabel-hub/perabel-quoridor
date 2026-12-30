/** Cells are y * size + x. A wall is named by the crossing at its middle: (size - 1)² crossings, across or down. */
export interface Wall { x: number; y: number; dir: 'h' | 'v'; seat: number }
export interface Pawn { cell: number; goal: 'top' | 'bottom' | 'left' | 'right' }
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

export function blocked(walls: Wall[], x: number, y: number, dx: number, dy: number) {
  if (dy) {
    const row = dy > 0 ? y : y - 1;
    return walls.some(w => w.dir === 'h' && w.y === row && (w.x === x || w.x === x - 1));
  }
  const col = dx > 0 ? x : x - 1;
  return walls.some(w => w.dir === 'v' && w.x === col && (w.y === y || w.y === y - 1));
}

export function atGoal(size: number, { cell, goal }: Pawn) {
  const x = cell % size, y = Math.floor(cell / size);
  return goal === 'top' ? y === 0 : goal === 'bottom' ? y === size - 1 : goal === 'left' ? x === 0 : x === size - 1;
}

/** Steps to the goal side, ignoring pawns, or -1 when walled in. */
export function distance(size: number, walls: Wall[], pawn: Pawn) {
  const seen = new Set([pawn.cell]);
  let edge = [pawn.cell];
  for (let steps = 0; edge.length; steps++) {
    const next: number[] = [];
    for (const cell of edge) {
      if (atGoal(size, { ...pawn, cell })) return steps;
      const x = cell % size, y = Math.floor(cell / size);
      for (const [dx, dy] of STEPS) {
        const nx = x + dx, ny = y + dy, to = ny * size + nx;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size || seen.has(to) || blocked(walls, x, y, dx, dy)) continue;
        seen.add(to);
        next.push(to);
      }
    }
    edge = next;
  }
  return -1;
}

export function pawnMoves(size: number, walls: Wall[], pawns: Pawn[], seat: number): number[] {
  const occupied = new Set(pawns.map(p => p.cell)), out = new Set<number>();
  const x = pawns[seat].cell % size, y = Math.floor(pawns[seat].cell / size);
  const inside = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < size && cy < size;
  const open = (cx: number, cy: number, dx: number, dy: number) =>
    inside(cx + dx, cy + dy) && !blocked(walls, cx, cy, dx, dy);
  for (const [dx, dy] of STEPS) {
    if (!open(x, y, dx, dy)) continue;
    const nx = x + dx, ny = y + dy;
    if (!occupied.has(ny * size + nx)) { out.add(ny * size + nx); continue; }
    // Jump straight over a neighbour, or step around it when a wall, the edge or a third pawn is behind.
    if (open(nx, ny, dx, dy) && !occupied.has((ny + dy) * size + nx + dx)) out.add((ny + dy) * size + nx + dx);
    else for (const [sx, sy] of dx ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]])
      if (open(nx, ny, sx, sy) && !occupied.has((ny + sy) * size + nx + sx)) out.add((ny + sy) * size + nx + sx);
  }
  return [...out];
}

export function wallFits(size: number, walls: Wall[], pawns: Pawn[], wall: Wall) {
  const { x, y, dir } = wall;
  if (x < 0 || y < 0 || x >= size - 1 || y >= size - 1) return false;
  for (const w of walls) {
    if (w.x === x && w.y === y) return false;
    if (w.dir === dir && (dir === 'h' ? w.y === y && Math.abs(w.x - x) === 1 : w.x === x && Math.abs(w.y - y) === 1)) return false;
  }
  return pawns.every(pawn => distance(size, [...walls, wall], pawn) >= 0);
}
