import falls from '../data/falls.json';
import { NO_INPUT } from '../sim/input';
import { blocksAt, type Tiles } from '../sim/tiles';
import { stepWorld, type GuardKind, type Point, type World } from '../sim/world';

/**
 * The last blow of a stage, as numbers: the screen turns to paper, both bodies to ink, the camera goes in and
 * then out in one move. Nothing here draws or changes the room.
 */

/** Seconds of each part: silhouettes, colours still close, and the way out. */
export const SHOT = { white: 1.3, close: 0.35, out: 1 } as const;
export const END = SHOT.white + SHOT.close + SHOT.out;
/** Part of the way out after which the bodies rest. */
const REST = 0.62;
/** Seconds the camera takes to get close. */
const APPROACH = 0.75;
const PUSH = 0.1;
/** Radians the camera leans, first one way and then the other. */
const LEAN = { first: 0.055, last: 0.02 } as const;
/** Height of the point the camera looks at, over the feet. */
const EYE = 44;
/** Room around the bodies, in room units, and what of the screen they may fill. */
const AROUND = { x: 120, y: 120, w: 1180, h: 620 } as const;
/** Least distance between the silhouettes at the end of the white part, and between the bodies at rest. */
const APART = 84;
/** Points of a body lying on the floor that need floor under them and air around, from its middle. */
const LYING = [-34, 0, 34] as const;
/** Ticks the room may need until both bodies rest. */
const PATIENCE = 150;
const STILL = 2;

export type ClipName = keyof typeof falls.clips;
export type Cut = 'side' | 'up' | 'down';
const CLIP: Readonly<Record<GuardKind | Cut, ClipName>> = {
  lookout: 'lookout-fall', brute: 'brute-fall', shooter: 'shooter-fall', shield: 'shield-fall', boss: 'boss-fall',
  side: 'akemi-finish', up: 'akemi-rise', down: 'akemi-dive',
};
/** Share of each fall at which the body reaches the floor. */
export const LANDS: Readonly<Record<GuardKind | Cut, number>> = { lookout: 0.9, brute: 0.8, shooter: 0.8, shield: 0.82, boss: 0.66, side: 0.5, up: 0.52, down: 0.6 };
export const clipOf = (who: GuardKind | Cut): ClipName => CLIP[who];

/** `lands` is the share of the movement at which the feet, or the back, touch the floor. */
export interface Path { readonly from: Point; readonly to: Point; readonly lands?: number }
export interface Scene {
  /** Way the victim is thrown. */
  readonly side: 1 | -1;
  readonly victim: Path;
  /** Missing when the blow came from far away, as a bullet sent back does. */
  readonly killer?: Path;
  /** Closest the camera may get. */
  readonly near: number;
  /** 0 to 1: how much the camera leans. */
  readonly tilt: number;
}
export interface View extends Point { readonly zoom: number }

const clamp = (k: number): number => Math.min(1, Math.max(0, k));
const mix = (a: number, b: number, k: number): number => a * (1 - k) + b * k;
const soft = (v: number): number => { const k = clamp(v); return k * k * k * (k * (k * 6 - 15) + 10); };

export const inWhite = (t: number): boolean => t < SHOT.white;

/** Progress of the bodies after the white part, faster at the end, as time goes back to normal. */
function after(t: number): number {
  const k = clamp((t - SHOT.white) / (SHOT.close + SHOT.out * REST));
  return mix(k, k * k, 0.35);
}

/** Drawing of a movement of `count` drawings to show. The first ones, stored black, are those of the white part. */
export function drawingAt(t: number, count: number): number {
  const black = Math.floor(count * falls.white);
  if (inWhite(t)) return Math.min(black - 1, Math.floor((t / SHOT.white) * black));
  return Math.min(count - 1, black + Math.floor(after(t) * (count - black)));
}

const progress = (t: number): number => (inWhite(t) ? (t / SHOT.white) * falls.white : mix(falls.white, 1, after(t)));

/** Seconds at which a movement reaches a share of itself. */
export function timeOf(share: number): number {
  let t = 0;
  while (t < END && progress(t) < share) t += 1 / 120;
  return t;
}

export function bodyAt({ from, to, lands = 0.9 }: Path, t: number): Point {
  const u = progress(t);
  return { x: mix(from.x, to.x, 1 - (1 - u) ** 3), y: mix(from.y, to.y, Math.min(1, u / lands) ** 2) };
}

/** The player, always behind who falls. */
function behind(t: number, { side, victim, killer }: Scene): Point | null {
  if (!killer) return null;
  const at = bodyAt(killer, t);
  const contact = Math.abs(victim.from.x - killer.from.x);
  const limit = bodyAt(victim, t).x - side * mix(contact, Math.max(contact, APART), clamp(t / SHOT.white));
  return { x: side > 0 ? Math.min(at.x, limit) : Math.max(at.x, limit), y: at.y };
}

/** Where the player is drawn. The colours show her where the room put her, which may be past who falls. */
export function killerAt(t: number, scene: Scene): Point | null {
  return inWhite(t) || !scene.killer ? behind(t, scene) : bodyAt(scene.killer, t);
}

/** Closest view that still holds both bodies when they are farthest from each other. */
function closest(scene: Scene): number {
  const { near } = scene;
  const [v, k] = [bodyAt(scene.victim, SHOT.white), behind(SHOT.white, scene)];
  if (!k) return near;
  const fits = Math.min(AROUND.w / (Math.abs(v.x - k.x) + AROUND.x), AROUND.h / (Math.abs(v.y - k.y) + AROUND.y));
  return Math.min(near, fits * Math.exp(-PUSH));
}

/** Where the camera is. `base` is the normal view of the room at that moment. */
export function cameraAt(t: number, base: View, scene: Scene): View & { readonly roll: number } {
  const { side, tilt } = scene;
  const near = closest(scene);
  const inside = 1 - (1 - clamp(t / APPROACH)) ** 4;
  const back = t >= END ? 1 : soft((t - SHOT.white - SHOT.close / 2) / (SHOT.out + SHOT.close / 2));
  const shown = clamp(t / (SHOT.white + SHOT.close));
  const zoom = Math.exp(mix(mix(Math.log(base.zoom), Math.log(near), inside) + PUSH * shown, Math.log(base.zoom), back));
  const v = bodyAt(scene.victim, t);
  // The camera does not follow the cut of the player at the return of the colours.
  const k = behind(t, scene) ?? v;
  const alone = soft((t - SHOT.white * 0.8) / (SHOT.close + SHOT.out * 0.4));
  const x = mix((v.x + k.x) / 2, v.x - side * 34, alone);
  const y = mix((v.y + k.y) / 2, v.y, alone) - EYE;
  const lean = side * tilt * (mix(-LEAN.first * inside, LEAN.last, soft(shown)));
  return { zoom, x: mix(mix(base.x, x, inside), base.x, back), y: mix(mix(base.y, y, inside), base.y, back), roll: mix(lean, 0, back) + 0 };
}

/** Colour of the paper for a level of flashes from 0 to 1. The bodies stay readable on the darkest one. */
export function paper(flashes: number): string {
  const f = clamp(flashes);
  return `#${[[112, 246], [116, 245], [126, 241]].map(([dark, light]) => Math.round(mix(dark!, light!, f)).toString(16).padStart(2, '0')).join('')}`;
}

export interface Drop { readonly angle: number; readonly speed: number; readonly size: number; readonly late: number }
/** Drops of the blow, thrown towards positive x and mostly upwards. */
export function splashOf(count: number): Drop[] {
  let seed = 7;
  const random = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: count }, () => ({
    angle: (random() - 0.72) * 2.3, speed: 60 + random() ** 2 * 330, size: 0.7 + random() ** 3 * 2.4, late: random() * 0.08,
  }));
}

export interface Rest { readonly victim: Point; readonly killer: Point; readonly ticks: number }

const still = (b: { readonly vx: number; readonly ground: boolean }): boolean => b.ground && Math.abs(b.vx) < STILL;

/**
 * Where both bodies stop if nobody touches the controls, found on a copy of the room. Null when the player would
 * not live through it: then the game must stay in her hands.
 */
export function foresee(world: World, victim: number): Rest | null {
  const w = structuredClone(world);
  const [g, p] = [w.guards[victim]!.body, w.player];
  const floor = g.y;
  let ticks = 0;
  while (ticks < PATIENCE && w.status === 'play' && !(still(g) && still(p.body) && p.slashLeft === 0)) {
    stepWorld(w, NO_INPUT);
    ticks++;
  }
  if (w.status === 'dead') return null;
  // Going through the exit stops the room, maybe with the body still in the air.
  return { victim: { x: g.x, y: g.ground ? g.y : floor }, killer: { x: p.body.x, y: p.body.y }, ticks };
}

/** Moves a body that would rest on top of the player to her side, as far as there is floor to lie on. */
export function apart(tiles: Tiles, victim: Point, killer: Point, side: 1 | -1): Point {
  const fits = (x: number): boolean => LYING.every((d) => blocksAt(tiles, x + d, victim.y + 6) && !blocksAt(tiles, x + d, victim.y - 20));
  const wanted = killer.x + side * APART;
  if (Math.abs(victim.y - killer.y) > EYE || side * (victim.x - wanted) >= 0) return victim;
  let { x } = victim;
  while (side * (wanted - x) > 0 && fits(x + side * STILL)) x += side * STILL;
  return { x, y: victim.y };
}
