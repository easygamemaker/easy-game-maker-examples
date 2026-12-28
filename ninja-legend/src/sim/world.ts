// Hot path: mutates in place for per-frame speed.
import { stepBullets, stepSlash } from './combat';
import { stepDuel, type Boss } from './boss';
import { stepGuards, type Guard } from './guard';
import { stepHazards } from './hazards';
import type { Input } from './input';
import { stepHook, stepInteract } from './interact';
import { stepThrows, stepTools } from './tools';
import { makeNoise, type Noise } from './noise';
import { createPlayer, stepPlayerMovement, type Player } from './player';
import type { Tiles } from './tiles';
import { NOISE, PLAYER } from './tuning';

export { createWorld } from './room';

export type GuardKind = 'lookout' | 'brute' | 'shooter' | 'shield' | 'boss';

/** One room. Letters of the map: P start, E exit, L lamp, H hiding spot, D door, O hook point,
 * S switch, Z laser, F fan, c scroll, g b s h for lookout, brute, shooter and shield, and m for the master. */
export interface RoomDef {
  readonly id: string;
  readonly name: string;
  /** Ticks a fast run takes, for the grade. */
  readonly par: number;
  readonly map: readonly string[];
  /** Per guard, in reading order of the map. `from` and `to` are patrol columns. */
  readonly guards?: readonly { readonly from?: number; readonly to?: number; readonly face?: -1 | 1 }[];
  /** Things that only decorate, by name of the picture, with the column of the centre and the row they stand on. */
  readonly decor?: readonly { readonly name: string; readonly col: number; readonly row: number }[];
  /** Strings of lanterns: first and last column, and row. */
  readonly strings?: readonly (readonly [number, number, number])[];
  /** Per laser or fan, in reading order. Without a period it is always on. */
  readonly hazards?: readonly { readonly on: number; readonly off: number; readonly phase?: number }[];
}

export interface Point { readonly x: number; readonly y: number }
export interface Lamp extends Point { broken: boolean }
export interface Bullet { x: number; y: number; vx: number; vy: number; mine: boolean }
export interface Thrown { x: number; y: number; vx: number; vy: number; kind: 'dart' | 'bomb' }
export interface Hazard extends Point {
  readonly kind: 'laser' | 'fan';
  readonly bottom: number;
  readonly on: number;
  readonly off: number;
  readonly phase: number;
  active: boolean;
}

export interface Stats {
  tick: number; kills: number; silent: number; alarms: number;
  bodiesFound: number; deflected: number; scroll: boolean;
}

export type EventKind =
  | 'noise' | 'slash' | 'kill' | 'blocked' | 'shot' | 'deflect' | 'glass' | 'door' | 'kick' | 'suspicious'
  | 'alert' | 'death' | 'pickup' | 'throw' | 'hook' | 'switch' | 'hide' | 'jump' | 'land' | 'swing' | 'bomb' | 'stick'
  | 'wound' | 'vanish' | 'appear' | 'draw' | 'parry';

/** What happened in the last tick, for sound and effects. The rules never read it. */
export interface GameEvent extends Point { readonly kind: EventKind; readonly size: number }

export interface World {
  readonly room: RoomDef;
  readonly tiles: Tiles;
  readonly player: Player;
  readonly guards: Guard[];
  /** The master, in the room of the duel. */
  readonly boss: Boss | null;
  readonly lamps: Lamp[];
  readonly spots: Point[];
  readonly hooks: Point[];
  readonly switches: Point[];
  readonly hazards: Hazard[];
  readonly exit: Point | null;
  scroll: Point | null;
  bullets: Bullet[];
  thrown: Thrown[];
  noises: Noise[];
  events: GameEvent[];
  status: 'play' | 'dead' | 'won';
  /** Ticks left of the alarm; the exit stays locked meanwhile. */
  alarm: number;
  hazardsOff: boolean;
  hiddenIn: number;
  hookTo: number;
  hookTicks: number;
  battery: number;
  focusing: boolean;
  focusSpent: boolean;
  item: 'dart' | 'bomb';
  darts: number;
  bombs: number;
  held: { attack: boolean; use: boolean; swap: boolean; aiming: boolean };
  aim: number;
  readonly stats: Stats;
}

export const emit = (w: World, kind: EventKind, x: number, y: number, size = 0): void => {
  w.events.push({ kind, x, y, size });
};

export function killPlayer(w: World): void {
  if (w.status !== 'play' || w.player.invulnerable) return;
  w.status = 'dead';
  w.player.pose = 'dead';
  emit(w, 'death', w.player.body.x, w.player.body.y - 30);
}

function stepFocus(w: World, input: Input): void {
  const wants = input.focus || input.aiming;
  if (!wants) w.focusSpent = false;
  w.focusing = wants && !w.focusSpent && w.battery > 0;
  if (!w.focusing) {
    w.battery = Math.min(1, w.battery + PLAYER.focusCharge);
    return;
  }
  w.battery = Math.max(0, w.battery - PLAYER.focusDrain);
  if (w.battery === 0) w.focusSpent = true;
}

function movementNoise(w: World, wasGround: boolean, wasRolling: boolean): void {
  const p = w.player;
  const { x, y, vy } = p.body;
  if (wasGround && !p.body.ground && vy < 0) emit(w, 'jump', x, y);
  if (p.landed > 0) emit(w, 'land', x, y, p.landed);
  if (p.landed > NOISE.landSpeed) makeNoise(w, 'land', x, y);
  if (!wasRolling && p.rollLeft > 0) makeNoise(w, 'roll', x, y);
  if (p.pose === 'run' && w.stats.tick % NOISE.stepEvery === 0) makeNoise(w, 'step', x, y);
}

function stepExit(w: World): void {
  const b = w.player.body;
  const touches = (at: Point): boolean =>
    Math.abs(b.x - at.x) < 26 && b.y > at.y - 60 && b.y - b.h < at.y;
  if (w.scroll && touches(w.scroll)) {
    emit(w, 'pickup', w.scroll.x, w.scroll.y - 20);
    w.scroll = null;
    w.stats.scroll = true;
  }
  if (w.exit && w.alarm === 0 && w.status === 'play' && touches(w.exit)) w.status = 'won';
}

function stepAlarm(w: World): void {
  if (w.guards.length > 0 && w.guards.every((g) => g.state === 'dead')) w.alarm = 0;
  else if (w.alarm > 0 && !w.guards.some((g) => g.state === 'alert')) w.alarm--;
}

/** Advances the room one tick of 1/60 s. The same room and inputs always give the same result. */
export function stepWorld(w: World, input: Input): void {
  w.events = [];
  if (w.status !== 'play') return;
  w.stats.tick++;
  w.aim = input.aim;
  stepFocus(w, input);
  stepInteract(w, input);
  if (w.hookTo >= 0) stepHook(w);
  else if (w.hiddenIn < 0) {
    const wasGround = w.player.body.ground;
    const wasRolling = w.player.rollLeft > 0;
    stepPlayerMovement(w.player, input, w.tiles);
    movementNoise(w, wasGround, wasRolling);
  }
  stepSlash(w, input);
  stepTools(w, input);
  stepThrows(w);
  stepGuards(w);
  stepBullets(w);
  stepHazards(w);
  stepAlarm(w);
  stepExit(w);
  stepDuel(w);
  w.noises = w.noises.filter((n) => ++n.age < 40);
  w.held = { attack: input.attack, use: input.use, swap: input.swap, aiming: input.aiming };
}
