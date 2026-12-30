import { fly, launchSpeed, type Vec } from './sling';
import {
  BLAST, BODY_R, BOUNCE, FLOOR, FRUITS, GATE, GRAVITY, MIN_PULL, POINTS, REST, SEED_FAN, SEED_R, SEED_SPEED, TIME, WORLD_W, ZOMBIES,
  type FruitId, type ZombieId,
} from './tuning';

export interface Stage { readonly zombies: readonly ZombieId[]; readonly fruits: readonly FruitId[]; readonly startX: number; readonly gap: number }
export interface Fruit extends Vec {
  readonly id: FruitId; readonly state: 'sling' | 'flight' | 'burst';
  readonly vx: number; readonly vy: number;
  /** Seconds in the present state, and since the power. */
  readonly age: number; readonly powered: boolean; readonly powerAge: number;
}
export type ZombieState = 'walk' | 'flinch' | 'run' | 'struck' | 'dying' | 'attack';
export interface Zombie { readonly key: number; readonly id: ZombieId; readonly x: number; readonly hits: number; readonly state: ZombieState; readonly age: number }
export interface Seed extends Vec { readonly id: number; readonly vx: number; readonly vy: number; readonly age: number }

export type SimEvent =
  | { readonly type: 'launch' | 'power' | 'burst' | 'bounce' | 'blast'; readonly x: number; readonly y: number; readonly fruit: FruitId }
  | { readonly type: 'hit' | 'kill' | 'attack' | 'lastBlow'; readonly x: number; readonly zombie: number }
  | { readonly type: 'load' | 'won' | 'lost' };
export type Phase = 'play' | 'blow' | 'cleared' | 'won' | 'lost';
export interface World {
  readonly phase: Phase; readonly phaseAge: number;
  readonly fruit: Fruit | null; readonly queue: readonly FruitId[];
  readonly zombies: readonly Zombie[]; readonly seeds: readonly Seed[]; readonly nextSeed: number;
  readonly score: number; readonly events: readonly SimEvent[];
}
export interface Input { readonly release?: Vec; readonly tap?: boolean }

const loaded = (id: FruitId): Fruit => ({ id, state: 'sling', x: REST.x, y: REST.y, vx: 0, vy: 0, age: 0, powered: false, powerAge: 0 });

export function createWorld(stage: Stage): World {
  const [first, ...queue] = stage.fruits;
  return {
    phase: 'play', phaseAge: 0, fruit: first ? loaded(first) : null, queue, seeds: [], nextSeed: 1, score: 0, events: [],
    zombies: stage.zombies.map((id, key) => ({ key, id, x: stage.startX + key * stage.gap, hits: ZOMBIES[id].hits, state: 'walk', age: 0 })),
  };
}

export const starsOf = (left: number): number => 1 + Math.min(2, left);
export const fruitsLeft = (w: World): number => w.queue.length + (w.fruit?.state === 'sling' ? 1 : 0);

const standing = (z: Zombie): boolean => z.state !== 'dying' && z.state !== 'struck';
const middle = (z: Zombie): number => FLOOR - ZOMBIES[z.id].h / 2;
const reaches = (z: Zombie, p: Vec, r: number): boolean => standing(z) && Math.hypot(p.x - z.x, p.y - middle(z)) < r + BODY_R;
const say = (w: World, ...events: SimEvent[]): World => ({ ...w, events: [...w.events, ...events] });
const enter = (w: World, phase: Phase): World => ({ ...w, phase, phaseAge: 0 });

/** Takes one hit from a zombie. The last one standing is only struck: it falls after the last blow is shown. */
function hurt(w: World, key: number): World {
  const target = w.zombies.find((z) => z.key === key);
  if (!target || !standing(target)) return w;
  const hits = target.hits - 1;
  const last = hits <= 0 && w.zombies.filter(standing).length === 1;
  const state: ZombieState = hits > 0 ? 'flinch' : last ? 'struck' : 'dying';
  const next: World = { ...w, zombies: w.zombies.map((z) => (z === target ? { ...z, hits, state, age: 0 } : z)) };
  const at = { x: target.x, zombie: key };
  if (hits > 0) return say(next, { type: 'hit', ...at });
  if (last) return enter(say(next, { type: 'lastBlow', ...at }), 'blow');
  return say({ ...next, score: next.score + POINTS.kill }, { type: 'kill', ...at });
}

function fan(w: World, from: Vec, angle: number): World {
  const seeds = [-SEED_FAN, 0, SEED_FAN].map((turn, i): Seed => ({
    id: w.nextSeed + i, x: from.x, y: from.y, vx: Math.cos(angle + turn) * SEED_SPEED, vy: Math.sin(angle + turn) * SEED_SPEED, age: 0,
  }));
  return { ...w, seeds: [...w.seeds, ...seeds], nextSeed: w.nextSeed + seeds.length };
}

function power(w: World, f: Fruit): World {
  const t = FRUITS[f.id];
  const base = t.set ? { x: 0, y: 0 } : { x: f.vx, y: f.id === 'laranja' ? Math.min(f.vy, 0) : f.vy };
  const next = say({ ...w, fruit: { ...f, powered: true, powerAge: 0, vx: base.x + t.vx, vy: base.y + t.vy } }, { type: 'power', x: f.x, y: f.y, fruit: f.id });
  return f.id === 'melancia' ? fan(next, f, Math.atan2(f.vy, f.vx)) : next;
}

function burst(w: World, f: Fruit): World {
  return say({ ...w, fruit: { ...f, state: 'burst', age: 0 } }, { type: 'burst', x: f.x, y: f.y, fruit: f.id });
}

function blast(w: World, f: Fruit): World {
  const near = w.zombies.filter((z) => standing(z) && Math.abs(z.x - f.x) < BLAST);
  return near.reduce((next, z) => hurt(next, z.key), say(burst(w, f), { type: 'blast', x: f.x, y: f.y, fruit: f.id }));
}

/** What happens when a flying fruit touches the ground. */
function ground(w: World, f: Fruit): World {
  if (f.id === 'coco' && f.powered) return blast(w, f);
  if (f.id === 'mamao' && f.powered) return fan(burst(w, f), { x: f.x, y: f.y - 10 }, -0.42);
  const bounced = { ...f, vy: -f.vy * BOUNCE, vx: f.vx * 0.86 };
  const next = { ...w, fruit: bounced };
  return Math.abs(bounced.vy) > 90 ? say(next, { type: 'bounce', x: f.x, y: f.y, fruit: f.id }) : next;
}

function flight(w: World, f: Fruit, dt: number): World {
  const t = FRUITS[f.id];
  const floats = f.powered && t.float !== undefined && f.powerAge < t.float;
  const moved = fly({ ...f, age: f.age + dt, powerAge: f.powerAge + (f.powered ? dt : 0) }, dt, floats ? 0 : GRAVITY);
  const floor = FLOOR - t.r;
  const landed = moved.y >= floor;
  const now = landed ? { ...moved, y: floor } : moved;
  const target = w.zombies.find((z) => reaches(z, now, t.r * 0.8));
  if (target) return f.id === 'coco' && f.powered ? blast(w, now) : hurt(burst(w, now), target.key);
  if (landed) {
    const rolling = Math.abs(now.vy) < 60;
    const calm = { ...now, vx: rolling ? now.vx * (1 - 1.6 * dt) : now.vx };
    if (rolling && Math.abs(calm.vx) < 70) return burst(w, calm);
    return ground(w, calm);
  }
  if (now.age > TIME.flight || now.x > WORLD_W + 120 || now.x < -120) return burst(w, now);
  return { ...w, fruit: now };
}

function moveFruit(w: World, input: Input, dt: number): World {
  const f = w.fruit;
  if (!f) return w;
  if (f.state === 'sling') {
    if (!input.release || Math.hypot(input.release.x, input.release.y) < MIN_PULL || w.phase !== 'play') return { ...w, fruit: { ...f, age: f.age + dt } };
    const v = launchSpeed(input.release);
    const thrown: Fruit = { ...f, state: 'flight', age: 0, x: REST.x + input.release.x, y: REST.y + input.release.y, vx: v.x, vy: v.y };
    return say({ ...w, fruit: thrown }, { type: 'launch', x: thrown.x, y: thrown.y, fruit: f.id });
  }
  if (f.state === 'burst') {
    if (f.age + dt < TIME.burst) return { ...w, fruit: { ...f, age: f.age + dt } };
    const [next, ...queue] = w.queue;
    if (w.phase !== 'play' || !next) return { ...w, fruit: null };
    return say({ ...w, fruit: loaded(next), queue }, { type: 'load' });
  }
  if (input.tap && !f.powered) return flight(power(w, f), power(w, f).fruit!, dt);
  return flight(w, f, dt);
}

function moveSeeds(w: World, dt: number): World {
  let next: World = { ...w, seeds: [] };
  for (const seed of w.seeds) {
    const s = fly({ ...seed, age: seed.age + dt }, dt);
    const target = next.zombies.find((z) => reaches(z, s, SEED_R));
    if (target) next = hurt(next, target.key);
    else if (s.age < TIME.seed && s.y < FLOOR && s.x < WORLD_W + 60) next = { ...next, seeds: [...next.seeds, s] };
  }
  return next;
}

function walk(z: Zombie, dt: number): Zombie {
  const age = z.age + dt;
  const { speed } = ZOMBIES[z.id];
  if (z.state === 'flinch') return age < TIME.flinch ? { ...z, age } : { ...z, state: 'run', age: 0 };
  if (z.state !== 'walk' && z.state !== 'run') return { ...z, age };
  const x = z.x - speed * (z.state === 'run' ? 2 : 1) * dt;
  return x <= GATE ? { ...z, x: GATE, state: 'attack', age: 0 } : { ...z, x, age };
}

function moveZombies(w: World, dt: number): World {
  const zombies = w.zombies.map((z) => walk(z, dt));
  const arrived = zombies.find((z, i) => z.state === 'attack' && w.zombies[i]!.state !== 'attack');
  const next = { ...w, zombies };
  return arrived ? say(next, { type: 'attack', x: arrived.x, zombie: arrived.key }) : next;
}

function finish(w: World): World {
  const struck = w.zombies.find((z) => z.state === 'struck');
  if (w.phase === 'blow' && struck && w.phaseAge >= TIME.blow) {
    const zombies = w.zombies.map((z) => (z === struck ? { ...z, state: 'dying' as const, age: 0 } : z));
    return enter(say({ ...w, zombies, score: w.score + POINTS.kill }, { type: 'kill', x: struck.x, zombie: struck.key }), 'cleared');
  }
  if (w.phase === 'cleared' && w.phaseAge >= TIME.afterKill) {
    return enter(say({ ...w, score: w.score + fruitsLeft(w) * POINTS.fruit }, { type: 'won' }), 'won');
  }
  if (w.phase !== 'play') return w;
  const attack = w.zombies.find((z) => z.state === 'attack');
  if (attack && attack.age >= TIME.attack) return enter(say(w, { type: 'lost' }), 'lost');
  const empty = !w.fruit && !w.queue.length && !w.seeds.length;
  if (!empty) return { ...w, phaseAge: 0 };
  return w.phaseAge >= TIME.giveUp ? enter(say(w, { type: 'lost' }), 'lost') : w;
}

/** One moment of the game. Nothing moves while the last blow is on the screen. */
export function step(world: World, input: Input, dt: number): World {
  const w: World = { ...world, events: [], phaseAge: world.phaseAge + dt };
  if (w.phase === 'won' || w.phase === 'lost') return w;
  if (w.phase === 'blow') return finish(w);
  const moved = moveFruit(moveZombies(w, dt), input, dt);
  return finish(moveSeeds(moved, dt));
}
