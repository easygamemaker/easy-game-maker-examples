import { hear } from './guard';
import { lineClear } from './tiles';
import { NOISE } from './tuning';
import type { World } from './world';

export type NoiseKind = Exclude<keyof typeof NOISE, 'stepEvery' | 'landSpeed'>;

/** A sound in the world. The view draws its circle while `age` grows. */
export interface Noise {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly kind: NoiseKind;
  age: number;
}

/** Walls muffle a sound to this share of its reach. */
const MUFFLED = 0.6;

export function makeNoise(w: World, kind: NoiseKind, x: number, y: number): void {
  const radius = NOISE[kind];
  w.noises.push({ x, y, radius, kind, age: 0 });
  for (const g of w.guards) {
    if (g.state === 'dead') continue;
    const distance = Math.hypot(g.body.x - x, g.body.y - y);
    if (distance > radius) continue;
    const clear = lineClear(w.tiles, x, y - 20, g.body.x, g.body.y - 50);
    if (clear || distance <= radius * MUFFLED) hear(w, g, kind === 'shout' ? w.player.body.x : x);
  }
}
