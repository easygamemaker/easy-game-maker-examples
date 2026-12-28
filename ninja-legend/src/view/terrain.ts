import { CircleShape, Group, RectShape, rectOccluder, type Occluder } from 'easy-game-maker';
import { TILE } from '../sim/tuning';
import type { World } from '../sim/world';
import type { Art } from './art';
import type { Look } from './looks';

export const box = (x: number, y: number, width: number, height: number, fill: string, alpha = 1): RectShape => {
  const r = new RectShape({ x, y, width, height, fill });
  r.anchorX = 0;
  r.anchorY = 0;
  r.alpha = alpha;
  return r;
};

interface Block { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/** Joins solid tiles into as few boxes as possible: runs along each row, then equal runs down. */
export function solidBlocks(w: World): Block[] {
  const { cols, rows, cells } = w.tiles;
  const open: { from: number; to: number; top: number; bottom: number }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (cells[row]![col] !== '#') continue;
      const from = col;
      while (col + 1 < cols && cells[row]![col + 1] === '#') col++;
      const above = open.find((b) => b.from === from && b.to === col && b.bottom === row);
      if (above) above.bottom++;
      else open.push({ from, to: col, top: row, bottom: row + 1 });
    }
  }
  return open.map((b) => ({ x: b.from * TILE, y: b.top * TILE, w: (b.to - b.from + 1) * TILE, h: (b.bottom - b.top) * TILE }));
}

export const occludersOf = (w: World): Occluder[] => [
  ...solidBlocks(w).flatMap((b) => rectOccluder(b.x, b.y, b.w, b.h)),
  ...w.tiles.doors.filter((d) => !d.open).flatMap((d) => rectOccluder(d.x, d.y, d.w, d.h)),
];

/** Everything in a room that does not move. */
export function buildTerrain(w: World, art: Art, look: Look): Group {
  const g = new Group();
  const { wall, edge, shelf } = look;
  for (const b of solidBlocks(w)) {
    if (b.w <= TILE && b.h > TILE) {
      const s = art.sprite(look.post, b.x + b.w / 2, b.y + b.h);
      s.width = b.w + 8;
      s.height = b.h + 6;
      if (b.x > 0 && b.x < (w.tiles.cols - 1) * TILE) g.add(s);
      continue;
    }
    g.add(box(b.x, b.y, b.w, b.h, look.floor), box(b.x, b.y, b.w, 5, '#7c86a8'), box(b.x, b.y + 5, b.w, 3, '#0b0d16'));
    // What the wall is made of, under its edge.
    const face = b.h - (edge ? 40 : 8);
    if (face > 0) {
      const across = Math.ceil(b.w / wall.w);
      const down = Math.ceil(Math.max(1, face / wall.h));
      for (let i = 0; i < across * down; i++) {
        const s = art.sprite(wall.name, b.x + ((i % across) * b.w) / across, b.y + b.h - face + (Math.floor(i / across) * face) / down);
        s.width = b.w / across + 1;
        s.height = face / down + 1;
        s.tint = [...wall.tint];
        g.add(s);
      }
    }
    // Tiled eave, or the edge of a floor.
    if (!edge) continue;
    const eaves = Math.ceil(b.w / edge.every);
    for (let i = 0; i < eaves; i++) {
      const s = art.sprite(edge.name, b.x + (i * b.w) / eaves, b.y + edge.h + 4);
      s.anchorX = 0;
      s.width = b.w / eaves + 2;
      s.height = edge.h;
      g.add(s);
    }
  }
  w.tiles.cells.forEach((line, row) => {
    for (const run of line.matchAll(/=+/g)) {
      const s = art.sprite(shelf.name, (run.index + run[0].length / 2) * TILE, row * TILE + shelf.drop);
      s.width = run[0].length * TILE + 12;
      s.height = shelf.h;
      g.add(s);
    }
    // The inside of a duct is dark, and a grate shows where it opens to the room.
    [...line].forEach((c, col) => {
      const inside = (c === '.' || c === 'v') && w.tiles.cells[row - 1]?.[col] === '#' && w.tiles.cells[row + 1]?.[col] === '#';
      if (inside) g.add(box(col * TILE, row * TILE, TILE + 1, TILE, '#05070e', 0.78));
      if (c === 'v') for (let i = 0; i < 4; i++) g.add(box(col * TILE + 3 + i * 10, row * TILE, 3, TILE, '#7c86a8'));
    });
  });
  for (const s of w.spots) g.add(art.sprite(look.hide, s.x, s.y + 4));
  for (const h of w.hooks) g.add(box(h.x - 2, h.y - 30, 4, 30, '#59617e'), new CircleShape({ x: h.x, y: h.y, radius: 9, fill: '#00000000', stroke: '#9fd8d2', strokeWidth: 3 }));
  if (w.exit) g.add(box(w.exit.x - 26, w.exit.y - 84, 52, 84, '#0c1a24'), box(w.exit.x - 26, w.exit.y - 84, 52, 4, '#49e0cf'), box(w.exit.x - 26, w.exit.y - 84, 4, 84, '#49e0cf'), box(w.exit.x + 22, w.exit.y - 84, 4, 84, '#49e0cf'));
  return g;
}
