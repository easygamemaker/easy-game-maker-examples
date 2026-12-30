import { describe, expect, it } from 'vitest';
import { createDive, DIVE, scaleAt, starsOfDive, stepDive, type Dive, type DiveInput } from '../src/sim/dive';

const DT = 1 / 60;
const run = (from: Dive, seconds: number, input: (d: Dive) => DiveInput = () => ({})): Dive => {
  let d = from;
  for (let t = 0; t < seconds && d.phase !== 'won' && d.phase !== 'lost'; t += DT) d = stepDive(d, input(d), DT);
  return d;
};
const quiet = (d: Dive): Dive => ({ ...d, nextShot: 1e9, rings: [] });
const unit = (x: number, y: number): { x: number; y: number } => { const n = Math.max(1, Math.hypot(x, y)); return { x: x / n, y: y / n }; };

/** What a player learns: go through the rings, then to the button, and step aside of who comes up. */
function robot(d: Dive): DiveInput {
  const ring = d.rings.find((r) => r.z < d.alt);
  const goal = d.phase === 'fall' && ring ? ring : { x: 0, y: 0 };
  let [x, y] = [(goal.x - d.x) / 90 - d.vx / 300, (goal.y - d.y) / 90 - d.vy / 300];
  for (const z of d.zombies) {
    const far = d.alt - z.z;
    if (z.passed || far < 0 || far > 520) continue;
    const [dx, dy] = [d.x - z.tx, d.y - z.ty];
    const near = Math.hypot(dx, dy);
    if (near < 190) { x += (dx || 1) / Math.max(20, near) * 3; y += dy / Math.max(20, near) * 3; }
  }
  // Steering is on the screen, which turns with the world.
  const [c, s] = [Math.cos(d.spin), Math.sin(d.spin)];
  return { steer: unit(x * c - y * s, x * s + y * c), tap: d.phase === 'fall' && d.alt < DIVE.openFrom - 20 };
}

describe('the fall', () => {
  it('goes down and never up', () => {
    const d = run(quiet(createDive(1)), 1);
    expect(d.alt).toBeCloseTo(DIVE.top - DIVE.fall, 0);
  });
  it('drifts to where the player steers, on the screen as it is turned', () => {
    const start = { ...quiet(createDive(1)), spin: Math.PI / 2, x: 0, y: 0 };
    const d = run(start, 1, () => ({ steer: { x: 1, y: 0 } }));
    expect(Math.abs(d.x)).toBeLessThan(40);
    expect(d.y).toBeLessThan(-100);
  });
  it('gives points for a ring only to who goes through it', () => {
    const base = quiet(createDive(1));
    const ring = { key: 1, x: base.x, y: base.y, z: base.alt - 50 };
    const through = run({ ...base, rings: [ring] }, 1);
    const beside = run({ ...base, rings: [{ ...ring, x: base.x + DIVE.ring + 80 }] }, 1);
    expect([through.score, through.taken]).toEqual([DIVE.ringPoints, 1]);
    expect([beside.score, beside.taken]).toEqual([0, 0]);
    expect(beside.rings).toEqual([]);
  });
  it('gives a heart back with a ring, but never more than three', () => {
    const base = quiet(createDive(1));
    const rings = [{ key: 1, x: base.x, y: base.y, z: base.alt - 50 }];
    expect(run({ ...base, rings, hearts: 1 }, 1).hearts).toBe(2);
    expect(run({ ...base, rings, hearts: 3 }, 1).hearts).toBe(3);
  });
  it('does not open the leaf high in the sky', () => {
    expect(stepDive(quiet(createDive(1)), { tap: true }, DT).phase).toBe('fall');
  });
  it('is lost by who never opens the leaf, even over the button', () => {
    const d = run({ ...quiet(createDive(1)), x: 0, y: 0 }, 120);
    expect([d.phase, d.why]).toEqual(['lost', 'crash']);
  });
});

describe('the zombies of the cannon', () => {
  const met = (offset: number, more: Partial<Dive> = {}): Dive => {
    const d = { ...quiet(createDive(1)), ...more };
    const [x, y] = [d.x + offset, d.y];
    return run({ ...d, zombies: [{ key: 9, id: 'kid', z: d.alt - 100, tx: x, ty: y, bx: x, by: y, z0: d.alt - 100, z1: d.alt, passed: false }] }, 0.8);
  };
  it('take a heart when they reach the orange', () => {
    const d = met(0);
    expect(d.hearts).toBe(2);
    expect(d.taken).toBe(0);
  });
  it('pass by who stepped aside', () => { expect(met(DIVE.reach + 30).hearts).toBe(3); });
  it('do not hit twice in a row', () => { expect(met(0, { safe: 1.5 }).hearts).toBe(3); });
  it('end the fall with the last heart', () => {
    const d = met(0, { hearts: 1 });
    expect([d.phase, d.why]).toEqual(['lost', 'zombies']);
  });
  it('come from the factory and aim at the orange', () => {
    const d = run({ ...createDive(3), rings: [] }, 6);
    expect(d.zombies.length).toBeGreaterThan(0);
  });
});

describe('the landing', () => {
  const gliding = (x: number): Dive => ({ ...quiet(createDive(1)), phase: 'glide', alt: 30, x, y: 0, vx: 0, vy: 0, wind: 0 });
  it('on the button saves the world', () => { expect(run(gliding(0), 5).phase).toBe('won'); });
  it('beside the button fails', () => {
    const d = run(gliding(DIVE.button + 60), 5);
    expect([d.phase, d.why]).toEqual(['lost', 'missed']);
  });
  it('falls slower under the leaf', () => {
    const d = run({ ...quiet(createDive(1)), alt: DIVE.openFrom - 10 }, 1, (now) => ({ tap: now.phase === 'fall' }));
    expect(d.phase).toBe('glide');
    expect(DIVE.openFrom - d.alt).toBeLessThan(DIVE.fall);
  });
});

describe('the camera', () => {
  it('shows the ground bigger and bigger, at natural size on landing', () => {
    expect(scaleAt(DIVE.top, 0)).toBeLessThan(0.15);
    expect(scaleAt(0, 0)).toBe(1);
  });
  it('never shows the end of the forest', () => {
    const away = run(quiet(createDive(2)), 20, (d) => { const n = Math.hypot(d.x, d.y); return { steer: { x: (d.x * Math.cos(d.spin) - d.y * Math.sin(d.spin)) / n, y: (d.x * Math.sin(d.spin) + d.y * Math.cos(d.spin)) / n } }; });
    expect(Math.hypot(away.x, away.y) + 700 / scaleAt(away.alt, 0)).toBeLessThan(DIVE.world);
  });
  it('does not show what is already behind it', () => { expect(scaleAt(0, DIVE.camera + 1)).toBe(0); });
});

describe('the whole stage', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  it.each(seeds)('can be won, day %i', (seed) => {
    const d = run(createDive(seed), 180, robot);
    expect(d.phase).toBe('won');
    expect(d.taken).toBeGreaterThan(3);
  });
  it.each(seeds)('is lost by who does nothing, day %i', (seed) => { expect(run(createDive(seed), 180).phase).toBe('lost'); });
  it('gives more stars to who keeps more hearts', () => { expect([1, 2, 3].map((hearts) => starsOfDive({ ...createDive(1), hearts }))).toEqual([1, 2, 3]); });
});
