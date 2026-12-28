// Hot path: mutates in place for per-frame speed.
import { cellAt, isSolid, slopeY, type Tiles } from './tiles';
import { BODY, TICK, TILE } from './tuning';

/** An upright box. `x` is the horizontal centre and `y` the feet. */
export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  ground: boolean;
  /** Side of the wall touched in this step: -1 left, 1 right, 0 none. */
  touch: -1 | 0 | 1;
}

export const createBody = (x: number, y: number, w: number, h: number): Body => ({
  x, y, vx: 0, vy: 0, w, h, ground: false, touch: 0,
});

const EPS = 0.001;

/** Slope surface under the centre of the body, searched around its feet. */
function slopeUnder(t: Tiles, x: number, feet: number): number | null {
  const row = Math.floor((feet - EPS) / TILE);
  return slopeY(t, x, row) ?? slopeY(t, x, row + 1);
}

function moveX(b: Body, t: Tiles): void {
  const dx = b.vx * TICK;
  b.touch = 0;
  if (dx === 0) return;
  const side = dx > 0 ? 1 : -1;
  const onSlope = b.ground && slopeUnder(t, b.x, b.y) !== null;
  const edge = b.x + dx + (side * b.w) / 2;
  const col = Math.floor((edge - (side > 0 ? EPS : 0)) / TILE);
  const top = Math.floor((b.y - b.h + EPS) / TILE);
  const bottom = Math.floor((b.y - EPS) / TILE);
  for (let row = top; row <= bottom; row++) {
    if (!isSolid(t, col, row)) continue;
    // The tile that continues a slope is a step up, not a wall.
    if (onSlope && row * TILE >= b.y - BODY.stepUp) continue;
    b.x = side > 0 ? col * TILE - b.w / 2 : (col + 1) * TILE + b.w / 2;
    b.vx = 0;
    b.touch = side;
    return;
  }
  for (const d of t.doors) {
    if (d.open || b.y <= d.y || b.y - b.h >= d.y + d.h) continue;
    const near = side > 0 ? d.x : d.x + d.w;
    const before = b.x + (side * b.w) / 2;
    if ((before - near) * side <= EPS && (edge - near) * side > 0) {
      b.x = near - (side * b.w) / 2;
      b.vx = 0;
      b.touch = side;
      return;
    }
  }
  b.x += dx;
}

function landing(b: Body, t: Tiles, next: number, drop: boolean): number | null {
  const left = Math.floor((b.x - b.w / 2 + EPS) / TILE);
  const right = Math.floor((b.x + b.w / 2 - EPS) / TILE);
  for (let row = Math.floor((b.y - EPS) / TILE) + 1; row * TILE <= next; row++) {
    for (let col = left; col <= right; col++) {
      const c = cellAt(t, col, row);
      if (c === '#' || (c === '=' && !drop)) return row * TILE;
    }
  }
  return null;
}

function moveY(b: Body, t: Tiles, drop: boolean): void {
  const wasGround = b.ground;
  const next = b.y + b.vy * TICK;
  b.ground = false;
  if (b.vy < 0) {
    const row = Math.floor((next - b.h) / TILE);
    const left = Math.floor((b.x - b.w / 2 + EPS) / TILE);
    const right = Math.floor((b.x + b.w / 2 - EPS) / TILE);
    for (let col = left; col <= right; col++) {
      if (!isSolid(t, col, row)) continue;
      b.y = (row + 1) * TILE + b.h;
      b.vy = 0;
      return;
    }
    b.y = next;
    return;
  }
  // A slope wins over the flat tiles beside it; while grounded the feet stick to it going down.
  const slope = slopeUnder(t, b.x, b.y);
  const reach = wasGround ? BODY.slopeSnap : 0;
  if (slope !== null && next + reach >= slope && b.y <= slope + BODY.slopeSnap) {
    b.y = slope;
    b.vy = 0;
    b.ground = true;
    return;
  }
  // Past the top of a slope the feet are still a little below the flat tile that continues it.
  const row = Math.floor((b.y - EPS) / TILE);
  if (wasGround && isSolid(t, Math.floor(b.x / TILE), row) && b.y - row * TILE <= BODY.stepUp) {
    b.y = row * TILE;
    b.vy = 0;
    b.ground = true;
    return;
  }
  const floor = landing(b, t, next + (wasGround ? BODY.stepUp : 0), drop);
  if (floor !== null && (floor <= next || slopeBeside(b, t))) {
    b.y = floor;
    b.vy = 0;
    b.ground = true;
    return;
  }
  b.y = next;
}

/** True when a neighbouring cell is a slope, so walking off its end should not count as a fall. */
function slopeBeside(b: Body, t: Tiles): boolean {
  return slopeUnder(t, b.x - b.w, b.y) !== null || slopeUnder(t, b.x + b.w, b.y) !== null;
}

/** Moves one tick by the velocity and resolves collisions. `drop` lets the body fall through one way platforms. */
export function moveBody(b: Body, t: Tiles, drop: boolean): void {
  moveX(b, t);
  moveY(b, t, drop);
}

/** Whether a box of height `h` standing at the feet of the body would touch a ceiling. */
export function fits(b: Body, t: Tiles, h: number): boolean {
  const top = Math.floor((b.y - h + EPS) / TILE);
  const bottom = Math.floor((b.y - EPS) / TILE);
  const left = Math.floor((b.x - b.w / 2 + EPS) / TILE);
  const right = Math.floor((b.x + b.w / 2 - EPS) / TILE);
  const onSlope = slopeUnder(t, b.x, b.y) !== null;
  for (let row = top; row <= bottom; row++) {
    if (onSlope && row === bottom) continue;
    for (let col = left; col <= right; col++) if (isSolid(t, col, row)) return false;
  }
  return true;
}
