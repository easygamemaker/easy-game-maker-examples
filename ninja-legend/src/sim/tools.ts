// Hot path: mutates in place for per-frame speed.
import { aimAngle, type Input } from './input';
import { makeNoise } from './noise';
import { blocksAt } from './tiles';
import { PLAYER, TICK } from './tuning';
import { emit, type Lamp, type Point, type Thrown, type World } from './world';

/** Fall of the noisemaker, in px/s². */
export const BOMB_GRAVITY = 1400;
const HIT = 22;

export function breakLamp(w: World, lamp: Lamp): void {
  lamp.broken = true;
  emit(w, 'glass', lamp.x, lamp.y);
  makeNoise(w, 'glass', lamp.x, lamp.y + 40);
}

/** Where thrown items leave the hand. */
export const handOf = (w: World): [number, number] => [w.player.body.x, w.player.body.y - 46];

function launch(w: World, angle: number): Thrown {
  const speed = w.item === 'dart' ? PLAYER.throwSpeed : PLAYER.bombSpeed;
  const [x, y] = handOf(w);
  return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, kind: w.item };
}

/** Whether the player holds an item ready to throw. */
export const isAiming = (w: World): boolean =>
  w.held.aiming && (w.item === 'dart' ? w.darts : w.bombs) > 0 && w.player.slashLeft === 0 && w.hiddenIn < 0 && w.player.carrying < 0 && w.status === 'play';

/** Aiming holds the item and letting go throws it. A slash cancels the throw. */
export function stepTools(w: World, input: Input): void {
  if (input.swap && !w.held.swap) w.item = w.item === 'dart' ? 'bomb' : 'dart';
  const released = w.held.aiming && !input.aiming;
  const left = w.item === 'dart' ? w.darts : w.bombs;
  if (!released || left === 0 || w.player.slashLeft > 0 || w.hiddenIn >= 0 || w.player.carrying >= 0) return;
  const angle = aimAngle(input);
  const item = launch(w, angle);
  const { x, y } = item;
  w.thrown.push(item);
  if (w.item === 'dart') w.darts--;
  else w.bombs--;
  emit(w, 'throw', x, y, angle);
}

/** Moves an item one tick. Returns what it met, if anything. */
function advance(w: World, t: Thrown): { hit: 'lamp' | 'wall' | 'none' | null; lamp: number } {
  if (t.kind === 'bomb') t.vy += BOMB_GRAVITY * TICK;
  t.x += t.vx * TICK;
  t.y += t.vy * TICK;
  const lamp = w.lamps.findIndex((l) => !l.broken && Math.hypot(l.x - t.x, l.y - t.y) < HIT);
  if (lamp >= 0) return { hit: 'lamp', lamp };
  if (t.y < -400) return { hit: 'none', lamp };
  return { hit: blocksAt(w.tiles, t.x, t.y) ? 'wall' : null, lamp };
}

export interface Flight { readonly points: readonly Point[]; readonly end: Point; readonly hit: 'lamp' | 'wall' | 'none'; readonly lamp: number }
const FLIGHT_TICKS = 180;

/** Where the chosen item would go if it left the hand now. Changes nothing. */
export function flightOf(w: World, angle: number): Flight {
  const t = launch(w, angle);
  const points: Point[] = [];
  for (let i = 0; i < FLIGHT_TICKS; i++) {
    const { hit, lamp } = advance(w, t);
    if (hit) return { points, end: { x: t.x, y: t.y }, hit, lamp };
    points.push({ x: t.x, y: t.y });
  }
  return { points, end: { x: t.x, y: t.y }, hit: 'none', lamp: -1 };
}

export function stepThrows(w: World): void {
  w.thrown = w.thrown.filter((t) => {
    const { hit, lamp } = advance(w, t);
    if (hit === 'lamp') breakLamp(w, w.lamps[lamp]!);
    if (hit !== 'wall') return hit === null;
    if (t.kind === 'bomb') {
      emit(w, 'bomb', t.x, t.y);
      makeNoise(w, 'bomb', t.x - t.vx * TICK, t.y - t.vy * TICK);
    } else emit(w, 'stick', t.x, t.y, Math.atan2(t.vy, t.vx));
    return false;
  });
}
