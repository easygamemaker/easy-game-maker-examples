import { describe, expect, test } from 'vitest';
import { parseMap } from '../src/sim/tiles';
import { createBody, moveBody } from '../src/sim/body';
import { createPlayer, stepPlayerMovement } from '../src/sim/player';
import { NO_INPUT, type Input } from '../src/sim/input';
import { PLAYER, TILE } from '../src/sim/tuning';

const run = (map: string[], x: number, y: number, inputs: (t: number) => Partial<Input>, ticks: number) => {
  const tiles = parseMap(map).tiles;
  const p = createPlayer(x, y);
  const trace: { x: number; y: number; vy: number; ground: boolean }[] = [];
  for (let t = 0; t < ticks; t++) {
    stepPlayerMovement(p, { ...NO_INPUT, ...inputs(t) }, tiles);
    trace.push({ x: p.body.x, y: p.body.y, vy: p.body.vy, ground: p.body.ground });
  }
  return { p, trace };
};

const FLAT = ['............', '............', '............', '............', '............', '############'];
const FLOOR = 5 * TILE;

describe('body collision', () => {
  test('falls and rests exactly on the floor', () => {
    const { p } = run(FLAT, 100, 60, () => ({}), 60);
    expect(p.body.ground).toBe(true);
    expect(p.body.y).toBe(FLOOR);
  });

  test('stops at a wall without entering it', () => {
    const { p } = run(['.....#', '.....#', '.....#', '######'], 60, 3 * TILE, () => ({ moveX: 1 }), 90);
    expect(p.body.x + PLAYER.w / 2).toBeLessThanOrEqual(5 * TILE);
    expect(p.body.x + PLAYER.w / 2).toBeGreaterThan(5 * TILE - 1);
  });

  test('walks up and down a slope without leaving the ground', () => {
    const map = ['..........', '..........', '..........', '.../##\\...', '../####\\..', '##########'];
    const { trace } = run(map, 50, 5 * TILE, (t) => ({ moveX: 1 }), 75);
    expect(trace.slice(2).every((s) => s.ground)).toBe(true);
    expect(Math.min(...trace.map((s) => s.y))).toBe(3 * TILE);
    expect(trace.at(-1)!.y).toBe(5 * TILE);
  });

  test('a one way platform holds from above, lets a jump through and drops on down plus jump', () => {
    const map = ['......', '......', '......', '======', '......', '......', '######'];
    const up = run(map, 100, 6 * TILE, (t) => ({ jump: t > 1 && t < 30 }), 70);
    expect(up.p.body.y).toBe(3 * TILE);
    const down = run(map, 100, 3 * TILE, (t) => ({ down: t > 4, jump: t > 5 && t < 9 }), 70);
    expect(down.p.body.y).toBe(6 * TILE);
  });

  test('moveBody never tunnels at the highest speed used', () => {
    const tiles = parseMap(['....', '....', '....', '####']).tiles;
    const b = createBody(60, 60, 20, 20);
    b.vy = 900;
    for (let i = 0; i < 30; i++) moveBody(b, tiles, false);
    expect(b.y).toBe(3 * TILE);
  });
});

describe('player movement', () => {
  test('a held jump rises about 3.6 tiles and a tapped jump much less', () => {
    const top = (hold: number) => FLOOR - Math.min(...run(FLAT, 100, FLOOR, (t) => ({ jump: t >= 2 && t < 2 + hold }), 60).trace.map((s) => s.y));
    expect(top(40)).toBeGreaterThan(3.3 * TILE);
    expect(top(40)).toBeLessThan(3.8 * TILE);
    expect(top(3)).toBeLessThan(2 * TILE);
  });

  test('coyote time allows a jump just after leaving a ledge', () => {
    const map = ['..........', '..........', '..........', '###.......', '###.......', '##########'];
    let left = -1;
    const tiles = parseMap(map).tiles;
    const p = createPlayer(90, 3 * TILE);
    for (let t = 0; t < 40; t++) {
      const jump = left >= 0 && t >= left + 3;
      stepPlayerMovement(p, { ...NO_INPUT, moveX: 1, jump }, tiles);
      if (left < 0 && !p.body.ground && t > 2) left = t;
      if (jump) break;
    }
    expect(p.body.vy).toBeLessThan(-600);
  });

  test('holding jump does not bounce again on landing', () => {
    const { trace } = run(FLAT, 100, FLOOR, (t) => ({ jump: t >= 2 }), 140);
    expect(trace.slice(70).every((s) => s.ground)).toBe(true);
  });

  test('slides slowly on a wall and jumps away from it', () => {
    const map = Array.from({ length: 14 }, () => '#......#').concat('########');
    const slide = run(map, 60, 100, () => ({ moveX: -1 }), 50);
    expect(slide.p.body.vy).toBeLessThanOrEqual(PLAYER.wallSlide);
    expect(slide.p.pose).toBe('wall');
    const jump = run(map, 60, 100, (t) => ({ moveX: t < 40 ? -1 : 0, jump: t >= 40 }), 44);
    expect(jump.p.body.vx).toBeGreaterThan(200);
    expect(jump.p.body.vy).toBeLessThan(-400);
  });

  test('a lone wall can be climbed by jumping while pushing against it', () => {
    const map = ['..........', '..........', '..........', '..........', ...Array.from({ length: 4 }, () => '.....#####'), '##########'];
    let rest = 0;
    let holding = false;
    const tiles = parseMap(map).tiles;
    const p = createPlayer(5 * TILE - 13, 8 * TILE);
    for (let t = 0; t < 80 && !(p.body.ground && p.body.y <= 4 * TILE); t++) {
      if (holding && p.body.vy >= -40) { holding = false; rest = 3; }
      else if (!holding && rest-- <= 0 && (p.body.ground || p.wall !== 0)) holding = true;
      stepPlayerMovement(p, { ...NO_INPUT, moveX: 1, jump: holding }, tiles);
    }
    expect(p.body.ground).toBe(true);
    expect(p.body.y).toBe(4 * TILE);
  });

  test('a shaft can be climbed by jumping between its walls', () => {
    const map = Array.from({ length: 14 }, () => '#...#').concat('#####');
    const tiles = parseMap(map).tiles;
    const p = createPlayer(100, 14 * TILE);
    let best = p.body.y;
    let held = 0;
    let dir: -1 | 0 | 1 = 1;
    for (let t = 0; t < 400; t++) {
      const touching = p.wall !== 0 || p.body.ground;
      if (p.wall !== 0) dir = p.wall;
      const jump = touching ? held === 0 : p.body.vy < 0;
      held = jump ? held + 1 : 0;
      stepPlayerMovement(p, { ...NO_INPUT, moveX: dir, jump }, tiles);
      best = Math.min(best, p.body.y);
    }
    expect(best).toBeLessThan(6 * TILE);
  });

  test('crouch fits a one tile duct and cannot stand up inside it', () => {
    const map = ['..........', '...#######', '..........', '##########'];
    const { p } = run(map, 60, 3 * TILE, (t) => ({ moveX: 1, down: t < 60 }), 90);
    expect(p.body.x).toBeGreaterThan(4 * TILE);
    expect(p.body.h).toBe(PLAYER.crouchH);
    expect(p.pose).toBe('sneak');
  });

  test('roll is faster than running, makes the player invulnerable and has a cooldown', () => {
    const { p } = run(FLAT, 60, FLOOR, (t) => ({ moveX: 1, roll: t === 2 }), 6);
    expect(p.body.vx).toBe(PLAYER.roll);
    expect(p.invulnerable).toBe(true);
    const later = run(FLAT, 60, FLOOR, (t) => ({ roll: t === 2 || t === 26 }), 28);
    expect(later.p.rollLeft).toBe(0);
  });
});
