import { TILE } from './tuning';

/** Tile map of one room: `#` solid, `=` one way platform, `/` and `\` 45 degree slopes, `v` duct grate (blocks sight only). */
export interface Tiles {
  readonly cols: number;
  readonly rows: number;
  readonly cells: readonly string[];
  /** Rectangles that open and close at run time (doors). They block movement and sight while closed. */
  readonly doors: DoorBox[];
}

export interface DoorBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  open: boolean;
}

/** A letter of the map that is not terrain: the spot where something stands. */
export interface Mark {
  readonly char: string;
  /** Centre of the tile. */
  readonly x: number;
  /** Bottom of the tile (where feet go). */
  readonly y: number;
  readonly col: number;
  readonly row: number;
}

const TERRAIN = new Set(['#', '=', '/', '\\', 'v']);

export function parseMap(rows: readonly string[]): { tiles: Tiles; marks: Mark[] } {
  const cols = Math.max(...rows.map((r) => r.length));
  const marks: Mark[] = [];
  const cells = rows.map((line, row) =>
    [...line.padEnd(cols, '.')]
      .map((char, col) => {
        if (char === '.' || TERRAIN.has(char)) return char;
        marks.push({ char, x: (col + 0.5) * TILE, y: (row + 1) * TILE, col, row });
        return '.';
      })
      .join(''),
  );
  return { tiles: { cols, rows: rows.length, cells, doors: [] }, marks };
}

/** Outside the map counts as solid on the sides and below, and as open sky above. */
export function cellAt(t: Tiles, col: number, row: number): string {
  if (row < 0) return '.';
  if (col < 0 || col >= t.cols || row >= t.rows) return '#';
  return t.cells[row]![col]!;
}

export const isSolid = (t: Tiles, col: number, row: number): boolean => cellAt(t, col, row) === '#';

/** Height of the slope surface at `x`, or null when that cell is not a slope. */
export function slopeY(t: Tiles, x: number, row: number): number | null {
  const col = Math.floor(x / TILE);
  const c = cellAt(t, col, row);
  if (c !== '/' && c !== '\\') return null;
  const frac = x / TILE - col;
  return (row + 1) * TILE - (c === '/' ? frac : 1 - frac) * TILE;
}

/** Whether a point is inside something that blocks sight, light and projectiles. */
export function blocksAt(t: Tiles, x: number, y: number, grates = true): boolean {
  const col = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  const c = cellAt(t, col, row);
  if (c === '#' || (grates && c === 'v')) return true;
  const s = slopeY(t, x, row);
  if (s !== null && y > s) return true;
  return t.doors.some((d) => !d.open && x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h);
}

const RAY_STEP = 7;

/** Distance from (x, y) along a unit direction until something blocks, at most `max`. */
export function rayLength(t: Tiles, x: number, y: number, dx: number, dy: number, max: number): number {
  for (let d = RAY_STEP; d < max; d += RAY_STEP) {
    if (blocksAt(t, x + dx * d, y + dy * d)) return d - RAY_STEP;
  }
  return max;
}

export function lineClear(t: Tiles, ax: number, ay: number, bx: number, by: number): boolean {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < RAY_STEP) return true;
  return rayLength(t, ax, ay, (bx - ax) / len, (by - ay) / len, len) >= len;
}
