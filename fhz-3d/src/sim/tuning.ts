/**
 * Numbers of the game, in pixels of a 1280x720 screen and seconds. They come from the 2013 game, which had a
 * screen of 568x320 and 50 pixels per metre: 1 metre there is 112.5 pixels here.
 */
export const VIEW = { w: 1280, h: 720 } as const;
export const WORLD_W = 2560;
export const FLOOR = 622;
export const GRAVITY = 1102;
/** Where a fruit rests between the arms of the slingshot. */
export const REST = { x: 382, y: 427 } as const;
/** A zombie that comes this far tears the slingshot down. */
export const GATE = 520;

export const MAX_PULL = 180;
export const MIN_PULL = 18;
/** Speed for each pixel of pull. */
export const LAUNCH = 7;
export const AIR_DRAG = 0.1;
export const BOUNCE = 0.4;

export type FruitId = 'melancia' | 'maca' | 'laranja' | 'abacaxi' | 'coco' | 'melao' | 'mamao';
export type ZombieId = 'normal' | 'velho' | 'gordo' | 'kid' | 'mulher' | 'fortao';
export interface FruitTuning {
  readonly r: number;
  /** The power sets (`set`) or adds a speed; `float` holds gravity for some seconds. */
  readonly vx: number; readonly vy: number; readonly set?: true; readonly float?: number;
}

export const FRUITS: Readonly<Record<FruitId, FruitTuning>> = {
  melancia: { r: 78, vx: 145, vy: -120 },
  maca: { r: 58, vx: 245, vy: 420 },
  laranja: { r: 58, vx: 185, vy: -620 },
  abacaxi: { r: 74, vx: 520, vy: -60, float: 0.55 },
  coco: { r: 74, vx: 95, vy: 700 },
  melao: { r: 74, vx: 112, vy: 560, set: true },
  mamao: { r: 70, vx: 120, vy: 380 },
};

export interface ZombieTuning { readonly hits: number; readonly speed: number; readonly h: number }
export const ZOMBIES: Readonly<Record<ZombieId, ZombieTuning>> = {
  normal: { hits: 1, speed: 55, h: 196 },
  velho: { hits: 1, speed: 36, h: 186 },
  gordo: { hits: 2, speed: 50, h: 200 },
  kid: { hits: 1, speed: 54, h: 172 },
  mulher: { hits: 1, speed: 54, h: 188 },
  fortao: { hits: 2, speed: 54, h: 204 },
};
/** How far from the middle of a zombie a fruit still hits it, beside its own radius. */
export const BODY_R = 56;
export const SEED_R = 12;
export const SEED_SPEED = 1500;
export const SEED_FAN = 0.45;
export const BLAST = 230;

/** Seconds that each moment lasts. */
export const TIME = { flinch: 0.6, burst: 1.5, flight: 7, seed: 2.5, blow: 2.2, afterKill: 4.4, attack: 1.4, giveUp: 0.8 } as const;
export const POINTS = { kill: 100, fruit: 50 } as const;
