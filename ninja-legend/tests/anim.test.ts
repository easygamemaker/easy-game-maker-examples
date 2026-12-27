import { describe, expect, test } from 'vitest';
import sizes from '../src/data/art.json';
import { guardFrame, playerFrame, type BossMotion, type GuardMotion, type PlayerMotion } from '../src/view/anim';

const still: PlayerMotion = {
  pose: 'idle', vy: 0, ground: true, moving: false, carrying: false, dist: 0,
  sinceSlash: 99, slashY: 0, sinceLand: 99, sinceThrow: 99, roll: 0, sinceDeath: 0,
};
const calm: GuardMotion = {
  kind: 'lookout', state: 'patrol', moving: false, ground: true, dist: 0, windup: 0, recover: 0, sinceAlert: 99, sinceDeath: 0,
};

test('a run shows its twelve drawings in order and starts again', () => {
  const seen = Array.from({ length: 13 }, (_, i) => playerFrame({ ...still, pose: 'run', dist: i * 12.5 + 1 }));
  expect(new Set(seen).size).toBe(12);
  expect(seen[12]).toBe(seen[0]);
});

test('a guard on patrol shows at least ten drawings per second', () => {
  for (const kind of ['lookout', 'brute', 'shooter', 'shield'] as const) {
    const seen = Array.from({ length: 60 }, (_, i) => guardFrame({ ...calm, kind, moving: true, dist: (i * 80) / 60 }));
    expect(seen.filter((n, i) => i > 0 && n !== seen[i - 1]).length).toBeGreaterThanOrEqual(10);
  }
});

test('running to the left also walks through the drawings', () => {
  expect(playerFrame({ ...still, pose: 'run', dist: -30 })).toBe('akemi-run-9');
});

test('a slash reaches full extension on its second tick and holds it', () => {
  const at = (sinceSlash: number) => playerFrame({ ...still, pose: 'slash', sinceSlash });
  expect([at(0), at(1), at(8), at(10), at(16), at(20)]).toEqual([
    'akemi-cut-back', 'akemi-cut-full', 'akemi-cut-full', 'akemi-cut-past', 'akemi-cut-kneel', 'akemi-idle',
  ]);
});

test('slashes up and down have their own drawings', () => {
  expect(playerFrame({ ...still, sinceSlash: 3, slashY: -1 })).toBe('akemi-cut-rise');
  expect(playerFrame({ ...still, sinceSlash: 3, slashY: 1, ground: false })).toBe('akemi-cut-dive');
  expect(playerFrame({ ...still, sinceSlash: 3, slashY: 1 })).toBe('akemi-cut-full');
});

test('a guard that dies is hit, flies, crashes and lies down', () => {
  const at = (sinceDeath: number, ground: boolean) => guardFrame({ ...calm, kind: 'brute', state: 'dead', sinceDeath, ground });
  expect([at(0, false), at(7, true), at(20, false), at(25, true), at(60, true)]).toEqual([
    'brute-hurt', 'brute-fling', 'brute-fling', 'brute-crash', 'brute-dead',
  ]);
});

test('every drawing the animations can ask for is in the atlas', () => {
  const poses = ['idle', 'run', 'crouch', 'sneak', 'jump', 'fall', 'wall', 'roll', 'slash', 'hook', 'hidden', 'dead'] as const;
  const times = [0, 3, 8, 12, 18, 30, 50, 99];
  const names = new Set<string>();
  for (const pose of poses) for (const t of times) for (const slashY of [-1, 0, 1]) {
    for (const vy of [-700, 0, 700]) for (const ground of [true, false]) {
      names.add(playerFrame({ ...still, pose, vy, ground, slashY, dist: t * 13, sinceSlash: t, sinceLand: t, sinceThrow: t, sinceDeath: t, roll: t / 99 }));
    }
  }
  for (const kind of ['lookout', 'brute', 'shooter', 'shield'] as const) for (const state of ['patrol', 'suspicious', 'alert', 'dead'] as const) {
    for (const t of times) for (const moving of [true, false]) for (const ground of [true, false]) for (const windup of [0, 5]) {
      names.add(guardFrame({ kind, state, moving, ground, dist: t * 11, windup, recover: t, sinceAlert: t, sinceDeath: t }));
      names.add(guardFrame({ kind, state, moving, ground, dist: t * 11, windup, recover: 0, sinceAlert: t, sinceDeath: t }));
    }
  }
  expect([...names].filter((n) => !(n in sizes))).toEqual([]);
});

describe('the master', () => {
  const boss: BossMotion = { lives: 3, move: 'dash', dash: 0, opening: 'dash', away: 0, returns: 'lost', sinceAway: 0 };
  const at = (b: Partial<BossMotion>, m: Partial<GuardMotion> = {}) => guardFrame({ ...calm, kind: 'boss', ...m, boss: { ...boss, ...b } });

  test('waits with his back turned, and never again after the first wound', () => {
    expect(at({})).toBe('boss-back');
    expect(at({ lives: 2 })).toBe('boss-idle');
  });

  test('each movement goes through all its drawings', () => {
    const run = (n: number, f: (i: number) => string) => new Set(Array.from({ length: n }, (_, i) => f(i))).size;
    expect(run(36, (i) => at({}, { state: 'alert', windup: 36 - i }))).toBe(4);
    expect(run(34, (i) => at({ move: 'throw' }, { state: 'alert', windup: 34 - i }))).toBe(8);
    expect(run(52, (i) => at({}, { state: 'alert', recover: 52 - i }))).toBe(8);
    expect(run(26, (i) => at({ opening: 'throw' }, { state: 'alert', recover: 26 - i }))).toBe(8);
    expect(run(90, (i) => at({ lives: 0 }, { state: 'dead', sinceDeath: i }))).toBe(19);
  });

  test('every drawing he can ask for is in the atlas', () => {
    const asked = [0, 5, 15, 30, 60, 100].flatMap((n) => [
      at({}, { state: 'dead', sinceDeath: n }), at({ away: 9, sinceAway: n }), at({ away: 9, returns: 'behind', sinceAway: n }), at({ dash: Math.max(1, 44 - n) }),
      at({ opening: 'stun' }, { recover: Math.max(1, 80 - n) }), at({}, { moving: true, dist: n }), at({}, { state: 'alert' }),
    ]);
    for (const name of [...asked, 'boss-hurt-white']) expect(sizes).toHaveProperty(name);
  });
});
