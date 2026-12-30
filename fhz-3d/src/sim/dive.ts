import type { ZombieId } from './tuning';

/** The last stage: the orange falls from the plane to the button. Heights and distances are in units of the screen at the height of the orange. */
export const DIVE = {
  /** Height of the jump and speeds of the fall, without and with the leaf. */
  top: 4200, fall: 150, glide: 50,
  /** From this height the leaf can open, and under `openTo` it is too late. */
  openFrom: 850, openTo: 200,
  /** How far over the orange the camera is. */
  camera: 600,
  ring: 150, reach: 92, button: 170, hearts: 3,
  steer: 460, steerGlide: 260, answer: 3.4,
  ringPoints: 100, heartPoints: 200,
  rise: 330, riseGlide: 210, sight: 1500,
  safe: 1.6, wind: 55,
  /** Half of the ground that was drawn. Nobody flies so far that its end shows. */
  world: 7000,
} as const;

type Phase = 'fall' | 'glide' | 'won' | 'lost';
export type Why = 'zombies' | 'crash' | 'missed';
export type DiveZombie = Extract<ZombieId, 'normal' | 'kid' | 'gordo'>;
export interface Ring { readonly key: number; readonly x: number; readonly y: number; readonly z: number }
/** Someone shot from the cannon: from `b` at height `z0` to `t` at height `z1`, where the orange should be. */
export interface Shot { readonly key: number; readonly id: DiveZombie; readonly z: number; readonly bx: number; readonly by: number; readonly z0: number; readonly tx: number; readonly ty: number; readonly z1: number; readonly passed: boolean }
export interface DiveEvent { readonly type: 'ring' | 'heart' | 'hit' | 'shot' | 'open' | 'won' | 'lost' }
export interface Dive {
  readonly phase: Phase; readonly why: Why | null; readonly time: number; readonly alt: number;
  readonly x: number; readonly y: number; readonly vx: number; readonly vy: number; readonly spin: number; readonly wind: number; readonly windAngle: number;
  readonly hearts: number; readonly safe: number; readonly score: number; readonly taken: number;
  readonly rings: readonly Ring[]; readonly zombies: readonly Shot[]; readonly nextShot: number; readonly nextKey: number;
  readonly random: number; readonly events: readonly DiveEvent[];
}
export interface DiveInput { /** Direction on the screen, up to length 1. */ readonly steer?: { readonly x: number; readonly y: number }; readonly tap?: boolean }

const KINDS: readonly DiveZombie[] = ['normal', 'kid', 'gordo'];
/** From the middle of the screen to a corner. */
const SCREEN = 710;
const RINGS = { first: 3650, last: 1050, wave: 380 } as const;

/** A number from 0 to 1 and the seed of the next one. */
function roll(seed: number): readonly [value: number, next: number] {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return [(next >>> 8) / 2 ** 24, next];
}

export const starsOfDive = (d: Dive): number => Math.max(1, Math.min(3, d.hearts));

/** How big something at height `z` looks from the camera over the orange, or 0 when it is behind the camera. */
export function scaleAt(alt: number, z: number): number {
  const far = alt - z + DIVE.camera;
  return far > 0 ? DIVE.camera / far : 0;
}

/** How far from the button the orange can be at a height, so the screen never shows the end of the forest. */
export const roomAt = (alt: number): number => DIVE.world - SCREEN / scaleAt(alt, 0);

/** Where a zombie is over the ground at its height. After the meeting point it goes straight up. */
export function placeOf(s: Shot): { readonly x: number; readonly y: number } {
  const part = Math.min(1, Math.max(0, s.z1 > s.z0 ? (s.z - s.z0) / (s.z1 - s.z0) : 1));
  return { x: s.bx + (s.tx - s.bx) * part, y: s.by + (s.ty - s.by) * part };
}

/** A new fall. The same seed gives the same rings, wind and zombies. */
export function createDive(seed: number): Dive {
  const [a, r1] = roll(seed * 7919 + 17);
  const [b, r2] = roll(r1);
  const [c, r3] = roll(r2);
  const angle = a * Math.PI * 2;
  const far = 900 + b * 400;
  const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
  const count = 6;
  const rings = Array.from({ length: count }, (_, i): Ring => {
    const part = (i + 1) / (count + 1);
    const side = Math.sin(i * 1.9 + c * 6) * RINGS.wave;
    return { key: i + 1, x: x * (1 - part) - Math.sin(angle) * side, y: y * (1 - part) + Math.cos(angle) * side, z: RINGS.first - (i * (RINGS.first - RINGS.last)) / (count - 1) };
  });
  return {
    phase: 'fall', why: null, time: 0, alt: DIVE.top, x, y, vx: 0, vy: 0, spin: 0, wind: DIVE.wind, windAngle: c * Math.PI * 2, hearts: DIVE.hearts, safe: 0,
    score: 0, taken: 0, rings, zombies: [], nextShot: 3, nextKey: count + 1, random: r3, events: [],
  };
}

const say = (d: Dive, type: DiveEvent['type']): Dive => ({ ...d, events: [...d.events, { type }] });
const lose = (d: Dive, why: Why): Dive => say({ ...d, phase: 'lost', why }, 'lost');

function move(d: Dive, { steer }: DiveInput, dt: number): Dive {
  const gliding = d.phase === 'glide';
  const speed = gliding ? DIVE.steerGlide : DIVE.steer;
  const [c, s] = [Math.cos(d.spin), Math.sin(d.spin)];
  const [sx, sy] = [steer?.x ?? 0, steer?.y ?? 0];
  const wind = gliding ? d.wind : 0;
  const want = { x: (sx * c + sy * s) * speed + Math.cos(d.windAngle) * wind, y: (sy * c - sx * s) * speed + Math.sin(d.windAngle) * wind };
  const k = Math.min(1, DIVE.answer * dt);
  const [vx, vy] = [d.vx + (want.x - d.vx) * k, d.vy + (want.y - d.vy) * k];
  const [x, y] = [d.x + vx * dt, d.y + vy * dt];
  const pull = Math.min(1, roomAt(d.alt) / Math.max(1, Math.hypot(x, y)));
  return {
    ...d, vx, vy, x: x * pull, y: y * pull, time: d.time + dt, safe: Math.max(0, d.safe - dt),
    alt: d.alt - (gliding ? DIVE.glide : DIVE.fall) * dt, spin: d.spin + (Math.sin(d.time * 0.4) * 0.11 + sx * 0.1) * dt,
  };
}

function takeRings(d: Dive): Dive {
  const met = d.rings.filter((r) => r.z >= d.alt);
  if (!met.length) return d;
  const inside = met.filter((r) => Math.hypot(r.x - d.x, r.y - d.y) < DIVE.ring).length;
  const next = { ...d, rings: d.rings.filter((r) => r.z < d.alt) };
  if (!inside) return next;
  const healed = d.hearts < DIVE.hearts;
  const taken = say({ ...next, taken: d.taken + inside, score: d.score + inside * DIVE.ringPoints, hearts: Math.min(DIVE.hearts, d.hearts + inside) }, 'ring');
  return healed ? say(taken, 'heart') : taken;
}

/** The cannon aims at where the orange will be if it goes on like this. Closer to the ground it shoots more often. */
function shoot(d: Dive): Dive {
  if (d.time < d.nextShot || d.alt < 140) return d;
  const [a, r1] = roll(d.random);
  const [b, r2] = roll(r1);
  const [c, random] = roll(r2);
  const [down, up] = d.phase === 'glide' ? [DIVE.glide, DIVE.riseGlide] : [DIVE.fall, DIVE.rise];
  const z = Math.max(0, d.alt - DIVE.sight);
  const seconds = (d.alt - z) / (down + up);
  const spread = 110;
  const shot: Shot = {
    key: d.nextKey, id: KINDS[Math.floor(c * KINDS.length)]!, z, z0: z, z1: d.alt - down * seconds, bx: d.x * 0.45, by: d.y * 0.45, passed: false,
    tx: d.x + d.vx * seconds * 0.6 + (a - 0.5) * 2 * spread, ty: d.y + d.vy * seconds * 0.6 + (b - 0.5) * 2 * spread,
  };
  const pause = (d.phase === 'glide' ? 2.7 : 1.5 + (1.3 * d.alt) / DIVE.top) + a * 0.6;
  return say({ ...d, random, nextKey: d.nextKey + 1, nextShot: d.time + pause, zombies: [...d.zombies, shot] }, 'shot');
}

function rise(d: Dive, dt: number): Dive {
  const up = (d.phase === 'glide' ? DIVE.riseGlide : DIVE.rise) * dt;
  let hit = false;
  const zombies = d.zombies.map((s): Shot => {
    const next = { ...s, z: s.z + up };
    if (s.passed || next.z < d.alt) return next;
    const at = placeOf(next);
    if (Math.hypot(at.x - d.x, at.y - d.y) < DIVE.reach) hit = true;
    return { ...next, passed: true };
  }).filter((s) => s.z < d.alt + DIVE.camera);
  const next = { ...d, zombies };
  if (!hit || d.safe > 0) return next;
  const hurt = say({ ...next, hearts: d.hearts - 1, safe: DIVE.safe }, 'hit');
  return hurt.hearts > 0 ? hurt : lose(hurt, 'zombies');
}

function land(d: Dive): Dive {
  if (d.phase === 'fall' && d.alt < DIVE.openTo) return lose(d, 'crash');
  if (d.phase !== 'glide' || d.alt > 0) return d;
  const down = { ...d, alt: 0 };
  if (Math.hypot(d.x, d.y) > DIVE.button) return lose(down, 'missed');
  return say({ ...down, phase: 'won', score: d.score + d.hearts * DIVE.heartPoints }, 'won');
}

/** One moment of the fall. */
export function stepDive(dive: Dive, input: DiveInput, dt: number): Dive {
  const d: Dive = { ...dive, events: [] };
  if (d.phase === 'won' || d.phase === 'lost') return d;
  const open = input.tap && d.phase === 'fall' && d.alt <= DIVE.openFrom;
  const ready = open ? say({ ...d, phase: 'glide' }, 'open') : d;
  const met = rise(shoot(takeRings(move(ready, input, dt))), dt);
  return met.phase === 'lost' ? met : land(met);
}
