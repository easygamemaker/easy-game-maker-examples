import { AIR_DRAG, FLOOR, FRUITS, GRAVITY, LAUNCH, MAX_PULL, REST, type FruitId } from './tuning';

export interface Vec { readonly x: number; readonly y: number }

/** How far the fruit follows the finger: a circle, and never high above the fork. */
export function pull(dx: number, dy: number): Vec {
  const far = Math.hypot(dx, dy);
  const k = far > MAX_PULL ? MAX_PULL / far : 1;
  return { x: dx * k, y: Math.max(-MAX_PULL / 2, dy * k) };
}

export const launchSpeed = (p: Vec): Vec => ({ x: -p.x * LAUNCH, y: -p.y * LAUNCH });

export interface Flying { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }
/** One step of a free flight. */
export function fly<T extends Flying>(b: T, dt: number, gravity: number = GRAVITY): T {
  const drag = 1 / (1 + AIR_DRAG * dt);
  const vx = b.vx * drag;
  const vy = (b.vy + gravity * dt) * drag;
  return { ...b, vx, vy, x: b.x + vx * dt, y: b.y + vy * dt };
}

const STEP = 1 / 60;
const EVERY = 5;
/** Dots of the first part of the flight, to help the aim. */
export function preview(p: Vec, id: FruitId, dots: number): readonly (Vec & { readonly t: number })[] {
  const v = launchSpeed(p);
  let b: Flying = { x: REST.x + p.x, y: REST.y + p.y, vx: v.x, vy: v.y };
  const out: (Vec & { t: number })[] = [];
  for (let i = 1; out.length < dots; i++) {
    b = fly(b, STEP);
    if (b.y > FLOOR - FRUITS[id].r) break;
    if (i % EVERY === 0) out.push({ x: b.x, y: b.y, t: i * STEP });
  }
  return out;
}
