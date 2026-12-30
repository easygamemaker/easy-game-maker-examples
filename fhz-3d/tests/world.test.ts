import { describe, expect, it } from 'vitest';
import { FLOOR, FRUITS, GATE, MAX_PULL, REST, ZOMBIES, type FruitId, type ZombieId } from '../src/sim/tuning';
import { launchSpeed, preview, pull } from '../src/sim/sling';
import { createWorld, starsOf, step, type SimEvent, type Stage, type World } from '../src/sim/world';

const DT = 1 / 60;
const stage = (zombies: ZombieId[], fruits: FruitId[], startX = 1500, gap = 340): Stage => ({ zombies, fruits, startX, gap });
const HARD = { x: -MAX_PULL, y: 40 };

interface Run { world: World; events: SimEvent[] }
/** Runs the world for some seconds, or until `until` says so. */
function run(world: World, seconds: number, until: (w: World, e: SimEvent[]) => boolean = () => false): Run {
  let w = world;
  const events: SimEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    w = step(w, {}, DT);
    events.push(...w.events);
    if (until(w, events)) break;
  }
  return { world: w, events };
}
const shoot = (w: World, by = HARD): World => step(w, { release: by }, DT);
const has = (events: readonly SimEvent[], type: SimEvent['type']): boolean => events.some((e) => e.type === type);
/** A flight that starts right on top of the first zombie. */
const pointBlank = (w: World): World => ({ ...w, fruit: { ...w.fruit!, state: 'flight', x: w.zombies.find((z) => z.state !== 'dying')!.x - 60, y: FLOOR - 100, vx: 300, vy: 0 } });

describe('slingshot', () => {
  it('keeps the pull inside its reach', () => {
    const p = pull(-900, 0);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(MAX_PULL);
  });
  it('does not let the fruit go high above the fork', () => expect(pull(0, -900).y).toBe(-MAX_PULL / 2));
  it('launches against the pull', () => {
    const v = launchSpeed({ x: -100, y: 50 });
    expect(v.x).toBeGreaterThan(0);
    expect(v.y).toBeLessThan(0);
  });
  it('shows the path that the fruit will follow', () => {
    const dots = preview({ x: -120, y: 60 }, 'laranja', 6);
    const { world } = run(shoot(createWorld(stage(['normal'], ['laranja'])), { x: -120, y: 60 }), dots[3]!.t - DT / 2);
    expect(world.fruit!.x).toBeCloseTo(dots[3]!.x, -1);
    expect(world.fruit!.y).toBeCloseTo(dots[3]!.y, -1);
  });
});

describe('fruits', () => {
  it('takes the fruits in the order of the stage', () => {
    const w = createWorld(stage(['normal'], ['maca', 'laranja']));
    expect(w.fruit!.id).toBe('maca');
    expect(w.queue).toEqual(['laranja']);
  });
  it('ignores a pull that is too short', () => expect(shoot(createWorld(stage(['normal'], ['maca'])), { x: -8, y: 0 }).fruit!.state).toBe('sling'));
  it('uses the power only once and only in the air', () => {
    const ready = createWorld(stage(['normal'], ['maca']));
    expect(step(ready, { tap: true }, DT).fruit!.powered).toBe(false);
    const first = step(shoot(ready), { tap: true }, DT);
    expect(has(first.events, 'power')).toBe(true);
    expect(has(step(first, { tap: true }, DT).events, 'power')).toBe(false);
  });
  it.each(Object.keys(FRUITS) as FruitId[])('gives %s a power that changes the flight', (id) => {
    const flying = run(shoot(createWorld(stage(['normal'], [id], 9000))), 0.3).world;
    const plain = run(flying, 0.4);
    const special = run(step(flying, { tap: true }, DT), 0.4);
    const moved = Math.hypot(special.world.fruit!.x - plain.world.fruit!.x, special.world.fruit!.y - plain.world.fruit!.y);
    expect(moved > 25 || special.world.seeds.length > 0).toBe(true);
  });
  it('spits three seeds from the watermelon', () => {
    const w = step(shoot(createWorld(stage(['normal'], ['melancia']))), { tap: true }, DT);
    expect(w.seeds).toHaveLength(3);
  });
  it('hurts everyone near the coconut bomb', () => {
    const w = createWorld(stage(['normal', 'velho', 'kid'], ['coco'], 1000, 120));
    const bomb: World = { ...w, fruit: { ...w.fruit!, state: 'flight', powered: true, x: 1060, y: FLOOR - 130, vx: 0, vy: 900 } };
    const { world } = run(bomb, 0.3);
    expect(world.zombies.filter((z) => z.state === 'dying').length).toBeGreaterThanOrEqual(2);
  });
  it('spreads the seeds of the papaya when it touches the ground', () => {
    const w = createWorld(stage(['normal'], ['mamao'], 9000));
    const falling: World = { ...w, fruit: { ...w.fruit!, state: 'flight', powered: true, x: 800, y: FLOOR - 120, vx: 100, vy: 700 } };
    expect(run(falling, 0.2).world.seeds.length).toBeGreaterThan(0);
  });
  it('bursts after it stops on the ground and brings the next one', () => {
    const { world, events } = run(shoot(createWorld(stage(['normal'], ['laranja', 'maca'], 9000))), 9, (w) => w.fruit?.id === 'maca');
    expect(has(events, 'burst')).toBe(true);
    expect(world.fruit!.state).toBe('sling');
    expect(world.fruit!.x).toBe(REST.x);
  });
});

describe('zombies', () => {
  it('walk to the slingshot', () => {
    const w = createWorld(stage(['normal'], ['maca']));
    expect(run(w, 1).world.zombies[0]!.x).toBeCloseTo(w.zombies[0]!.x - ZOMBIES.normal.speed, 0);
  });
  it('die with one hit when they are weak', () => {
    const { world, events } = run(pointBlank(createWorld(stage(['normal', 'velho'], ['maca', 'maca']))), 0.2);
    expect(world.zombies[0]!.state).toBe('dying');
    expect(world.fruit!.state).toBe('burst');
    expect(has(events, 'kill')).toBe(true);
  });
  it.each(['gordo', 'fortao'] as const)('%s resists the first hit and then runs', (id) => {
    const once = run(pointBlank(createWorld(stage([id, 'normal'], ['maca', 'maca']))), 1.2).world;
    expect(once.zombies[0]!.state).toBe('run');
    const before = once.zombies[0]!.x;
    expect(before - run(once, 1).world.zombies[0]!.x).toBeCloseTo(ZOMBIES[id].speed * 2, 0);
  });
});

describe('end of a stage', () => {
  it('plays the last blow before the last death', () => {
    const { world, events } = run(pointBlank(createWorld(stage(['normal'], ['maca']))), 0.3);
    expect(has(events, 'lastBlow')).toBe(true);
    expect(world.phase).toBe('blow');
    expect(world.zombies[0]!.state).toBe('struck');
    const end = run(world, 9, (w) => w.phase === 'won');
    expect(has(end.events, 'kill')).toBe(true);
    expect(end.world.phase).toBe('won');
  });
  it('wins even when the last fruit gives the last blow', () => {
    const { world } = run(pointBlank(createWorld(stage(['normal'], ['maca']))), 12, (w) => w.phase === 'won' || w.phase === 'lost');
    expect(world.phase).toBe('won');
  });
  it('waits for the seeds before it says that you lost', () => {
    const w = createWorld(stage(['normal'], ['maca'], 1500));
    const last: World = { ...w, fruit: null, queue: [], seeds: [{ id: 1, x: w.zombies[0]!.x - 300, y: FLOOR - 100, vx: 1200, vy: 0, age: 0 }] };
    expect(run(last, 9, (x) => x.phase === 'won' || x.phase === 'lost').world.phase).toBe('won');
  });
  it('is lost without fruits', () => {
    const { world } = run(shoot(createWorld(stage(['normal'], ['maca'], 9000))), 12, (w) => w.phase === 'lost');
    expect(world.phase).toBe('lost');
  });
  it('is lost when a zombie reaches the slingshot', () => {
    const { world, events } = run(createWorld(stage(['normal'], ['maca'], GATE + 20)), 6, (w) => w.phase === 'lost');
    expect(has(events, 'attack')).toBe(true);
    expect(world.phase).toBe('lost');
  });
  it('gives stars for the fruits that are left', () => {
    expect([starsOf(0), starsOf(1), starsOf(2), starsOf(5)]).toEqual([1, 2, 3, 3]);
  });
  it('never changes the world that it receives', () => {
    const w = shoot(createWorld(stage(['normal'], ['maca'])));
    const copy = structuredClone(w);
    step(w, { tap: true }, DT);
    expect(w).toEqual(copy);
  });
});
