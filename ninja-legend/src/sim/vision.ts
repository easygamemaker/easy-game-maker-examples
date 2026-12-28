import type { Guard } from './guard';
import { lineClear } from './tiles';
import { ALERT_SIGHT, LAMP, LANTERN, SIGHT } from './tuning';
import type { World } from './world';

const HALF_TURN = Math.PI / 2;

/** Light of the lamps at a point, from 0 (dark) to 1 (at the lamp). */
export function litAt(w: World, x: number, y: number): number {
  let level = 0;
  for (const lamp of w.lamps) {
    if (lamp.broken) continue;
    const dx = x - lamp.x;
    const dy = y - lamp.y;
    const d = Math.hypot(dx, dy);
    if (d > LAMP.range || Math.abs(Math.atan2(dy, dx) - HALF_TURN) > LAMP.halfAngle) continue;
    if (lineClear(w.tiles, lamp.x, lamp.y, x, y)) level = Math.max(level, 1 - d / LAMP.range);
  }
  return level;
}

/** Head, middle and feet of the player. */
const bodyPoints = (w: World): [number, number][] => {
  const { x, y, h } = w.player.body;
  return [[x, y - h + 6], [x, y - h / 2], [x, y - 8]];
};

/** Whether the lamps make the player visible from afar. */
export const playerLit = (w: World): boolean =>
  bodyPoints(w).some(([x, y]) => litAt(w, x, y) >= SIGHT.litLevel);

export const eyeOf = (g: Guard): [number, number] => [g.body.x + g.face * 6, g.body.y - g.body.h + 12];

function inCone(g: Guard, dx: number, dy: number, halfAngle: number): boolean {
  return dx * g.face > 0 && Math.abs(Math.atan2(dy, Math.abs(dx))) <= halfAngle;
}

/** Whether a guard sees a spot, given how lit it is. */
function sees(w: World, g: Guard, x: number, y: number, lit: boolean): boolean {
  const [ex, ey] = eyeOf(g);
  const dx = x - ex;
  const dy = y - ey;
  const d = Math.hypot(dx, dy);
  const alert = g.state === 'alert';
  if (alert && d < ALERT_SIGHT.sense) return lineClear(w.tiles, ex, ey, x, y);
  if (!inCone(g, dx, dy, alert ? ALERT_SIGHT.halfAngle : SIGHT.halfAngle)) return false;
  const lantern = g.kind === 'lookout' && d <= LANTERN.range && inCone(g, dx, dy, LANTERN.halfAngle);
  const reach = lit ? SIGHT.lit : lantern ? LANTERN.range : alert ? ALERT_SIGHT.dark : SIGHT.dark;
  return d <= reach && lineClear(w.tiles, ex, ey, x, y);
}

export function seesPlayer(w: World, g: Guard): boolean {
  if (w.hiddenIn >= 0) return false;
  return bodyPoints(w).some(([x, y]) => sees(w, g, x, y, litAt(w, x, y) >= SIGHT.litLevel));
}

export function seesBody(w: World, g: Guard, body: Guard): boolean {
  const y = body.body.y - 14;
  return sees(w, g, body.body.x, y, litAt(w, body.body.x, y) >= SIGHT.litLevel);
}
