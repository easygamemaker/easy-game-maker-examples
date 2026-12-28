import { describe, expect, test } from 'vitest';
import { NO_INPUT, quantizeAim, type Input } from '../src/sim/input';
import { createWorld, stepWorld, type RoomDef, type World } from '../src/sim/world';
import { litAt, playerLit, seesPlayer } from '../src/sim/vision';
import { makeNoise } from '../src/sim/noise';
import { gradeOf } from '../src/sim/score';
import { PLAYER, TILE } from '../src/sim/tuning';

const room = (map: string[], extra: Partial<RoomDef> = {}): RoomDef => ({ id: 't', name: 't', par: 600, map, ...extra });
const make = (map: string[], extra: Partial<RoomDef> = {}): World => createWorld(room(map, extra));
const run = (w: World, ticks: number, input: (t: number) => Partial<Input> = () => ({})): World => {
  for (let t = 0; t < ticks; t++) stepWorld(w, { ...NO_INPUT, ...input(t) });
  return w;
};
const LEFT = quantizeAim(Math.PI);
const row = (s: string): string => s.padEnd(24, '.');
const FLOOR = '#'.repeat(24);
/** Five empty rows and a floor, with `line` standing on it. */
const flat = (line: string, ceiling = ''): string[] => [row(ceiling), row(''), row(''), row(''), row(line), FLOOR];

describe('light and sight', () => {
  test('a lamp lights under it, not beside it, and nothing once broken', () => {
    const w = make(flat('P', '.....L'));
    expect(litAt(w, 5.5 * TILE, 150)).toBeGreaterThan(0.3);
    expect(litAt(w, 12 * TILE, 150)).toBe(0);
    w.lamps[0]!.broken = true;
    expect(litAt(w, 5.5 * TILE, 150)).toBe(0);
  });

  test('a platform casts a shadow', () => {
    const w = make([row('.....L'), row(''), row('...#####'), row(''), row('.....P'), FLOOR]);
    expect(playerLit(w)).toBe(false);
  });

  test('a guard sees a lit player far away and a dark one only up close', () => {
    const lit = make(flat('P........s', 'L'), { guards: [{ face: -1 }] });
    expect(seesPlayer(lit, lit.guards[0]!)).toBe(true);
    const dark = make(flat('P........s'), { guards: [{ face: -1 }] });
    expect(seesPlayer(dark, dark.guards[0]!)).toBe(false);
    const near = make(flat('P.s'), { guards: [{ face: -1 }] });
    expect(seesPlayer(near, near.guards[0]!)).toBe(true);
  });

  test('a guard does not see behind, through walls, or someone hidden', () => {
    const behind = make(flat('P.s'), { guards: [{ face: 1 }] });
    expect(seesPlayer(behind, behind.guards[0]!)).toBe(false);
    const wall = make([row('L'), row('.#'), row('.#'), row('.#'), row('P#s'), FLOOR], { guards: [{ face: -1 }] });
    expect(seesPlayer(wall, wall.guards[0]!)).toBe(false);
    const hidden = make(flat('P.s'), { guards: [{ face: -1 }] });
    hidden.hiddenIn = 0;
    expect(seesPlayer(hidden, hidden.guards[0]!)).toBe(false);
  });

  test('the lantern of a lookout reveals who stands in the dark', () => {
    const w = make(flat('P.....g'), { guards: [{ face: -1 }] });
    expect(seesPlayer(w, w.guards[0]!)).toBe(true);
  });
});

describe('guards', () => {
  test('patrols between its limits and turns around', () => {
    const w = make(flat('.....g..........P'), { guards: [{ from: 3, to: 7 }] });
    const xs: number[] = [];
    run(w, 900, () => { xs.push(w.guards[0]!.body.x); return {}; });
    expect(Math.min(...xs)).toBeGreaterThan(3 * TILE - 5);
    expect(Math.max(...xs)).toBeLessThan(8 * TILE + 5);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(3 * TILE);
  });

  test('being seen goes through suspicion before the alarm', () => {
    const w = make(flat('P........s', 'L'), { guards: [{ face: -1 }] });
    const states: string[] = [];
    run(w, 60, () => { states.push(w.guards[0]!.state); return {}; });
    expect(states.indexOf('suspicious')).toBeGreaterThan(0);
    expect(states.indexOf('alert')).toBeGreaterThan(states.indexOf('suspicious') + 5);
    expect(w.stats.alarms).toBe(1);
    expect(w.alarm).toBeGreaterThan(0);
  });

  test('a noise calls a guard to the place, and it goes back afterwards', () => {
    const w = make(flat('P..............b'), { guards: [{ face: 1 }] });
    const g = w.guards[0]!;
    const home = g.body.x;
    makeNoise(w, 'bomb', 11 * TILE, 5 * TILE);
    expect(g.state).toBe('suspicious');
    let nearest = Infinity;
    run(w, 260, () => { nearest = Math.min(nearest, Math.abs(g.body.x - 11 * TILE)); return {}; });
    expect(nearest).toBeLessThan(30);
    run(w, 600);
    expect(g.state).toBe('patrol');
    expect(Math.abs(g.body.x - home)).toBeLessThan(10);
  });

  test('running is heard, sneaking is not', () => {
    const loud = run(make(flat('P......b'), { guards: [{ face: 1 }] }), 40, () => ({ moveX: 1 }));
    expect(loud.guards[0]!.state).not.toBe('patrol');
    const quiet = run(make(flat('P......b'), { guards: [{ face: 1 }] }), 40, () => ({ moveX: 1, down: true }));
    expect(quiet.guards[0]!.state).toBe('patrol');
  });

  test('a brute that caught the player kills, a roll at the right time avoids it', () => {
    const w = run(make(flat('P.b'), { guards: [{ face: -1 }] }), 120);
    expect(w.status).toBe('dead');
    const r = make(flat('.......P.b'), { guards: [{ face: -1 }] });
    let rolled = false;
    for (let t = 0; t < 200 && !rolled; t++) {
      const g = r.guards[0]!;
      rolled = g.windup > 0 && g.windup < 6;
      stepWorld(r, { ...NO_INPUT, roll: rolled, moveX: rolled ? 1 : 0 });
    }
    run(r, 10, () => ({ moveX: 1 }));
    expect(rolled).toBe(true);
    expect(r.status).toBe('play');
  });

  test('a body in sight raises suspicion once; a hidden one does not', () => {
    const setup = (hide: boolean): World => {
      const w = make(flat('P......s...s', '.......L'), { guards: [{ face: 1 }, { face: -1 }] });
      w.guards[0]!.state = 'dead';
      w.guards[0]!.stowed = hide;
      return run(w, 30);
    };
    expect(setup(false).stats.bodiesFound).toBe(1);
    expect(setup(true).stats.bodiesFound).toBe(0);
  });
});

describe('blade', () => {
  test('one slash kills from behind in silence', () => {
    const w = run(make(flat('P.b'), { guards: [{ face: 1 }] }), 10, (t) => ({ attack: t === 1 }));
    expect(w.guards[0]!.state).toBe('dead');
    expect(w.stats).toMatchObject({ kills: 1, silent: 1, alarms: 0 });
  });

  test('a slash throws the body forward and leaves it at running speed', () => {
    const w = run(make(flat('....P')), 2);
    const from = w.player.body.x;
    run(w, PLAYER.slashTicks + 1, (t) => ({ attack: t === 0 }));
    expect(w.player.body.x - from).toBeGreaterThan(80);
    expect(w.player.body.x - from).toBeLessThan(130);
    expect(Math.abs(w.player.body.vx)).toBeLessThanOrEqual(PLAYER.run);
    run(w, 20);
    expect(w.player.body.vx).toBe(0);
  });

  test('a slash straight up is still a short hop, not a second jump', () => {
    const w = run(make(flat('....P')), 2);
    let top = w.player.body.y;
    run(w, 60, (t) => { top = Math.min(top, w.player.body.y); return { attack: t === 0, aim: quantizeAim(-Math.PI / 2) }; });
    expect(5 * TILE - top).toBeLessThan(3 * TILE);
  });

  test('a cut body flies for over half a second before it lands', () => {
    const w = make(flat('P.b'), { guards: [{ face: 1 }] });
    let air = 0;
    let fell = 0;
    run(w, 90, (t) => {
      const g = w.guards[0]!;
      if (g.state === 'dead' && !g.body.ground) air++;
      if (g.state === 'dead' && g.body.ground) fell++;
      return { attack: t === 1 };
    });
    expect(air).toBeGreaterThanOrEqual(30);
    expect(fell).toBeGreaterThan(0);
  });

  test('a slash does not go through a wall', () => {
    const w = make([row(''), row('.#'), row('.#'), row('.#'), row('P#b'), FLOOR], { guards: [{ face: 1 }] });
    run(w, 10, (t) => ({ attack: t === 1 }));
    expect(w.guards[0]!.state).not.toBe('dead');
  });

  test('a shield stops the front, not the back nor the top', () => {
    const front = run(make(flat('P.h'), { guards: [{ face: -1 }] }), 10, (t) => ({ attack: t === 1 }));
    expect(front.guards[0]!.state).not.toBe('dead');
    const back = run(make(flat('P.h'), { guards: [{ face: 1 }] }), 10, (t) => ({ attack: t === 1 }));
    expect(back.guards[0]!.state).toBe('dead');
    const top = make(flat('P.h'), { guards: [{ face: -1 }] });
    Object.assign(top.player.body, { x: 2.3 * TILE, y: 3 * TILE - 5, ground: false });
    run(top, 8, (t) => ({ attack: t === 0, aim: quantizeAim(Math.PI / 2) }));
    expect(top.guards[0]!.state).toBe('dead');
  });

  test('a shooter fires, the bullet kills, and a slash sends it back', () => {
    const map = flat('P.......s', 'L');
    expect(run(make(map, { guards: [{ face: -1 }] }), 240).status).toBe('dead');
    const w = make(map, { guards: [{ face: -1 }] });
    for (let t = 0; t < 240 && w.guards[0]!.state !== 'dead'; t++) {
      const near = w.bullets.some((b) => !b.mine && Math.abs(b.x - w.player.body.x) < 90);
      stepWorld(w, { ...NO_INPUT, attack: near });
    }
    expect(w.status).toBe('play');
    expect(w.guards[0]!.state).toBe('dead');
    expect(w.stats.deflected).toBe(1);
  });

  test('kicking a door kills who is behind it; opening it does not', () => {
    const map = [row('...#'), row('...#'), row('...#'), row('...'), row('..PD.b'), FLOOR];
    const kick = run(make(map, { guards: [{ face: 1 }] }), 12, (t) => ({ attack: t === 1 }));
    expect(kick.tiles.doors[0]!.open).toBe(true);
    expect(kick.guards[0]!.state).toBe('dead');
    const open = run(make(map, { guards: [{ face: 1 }] }), 12, (t) => ({ use: t === 1 }));
    expect(open.tiles.doors[0]!.open).toBe(true);
    expect(open.guards[0]!.state).not.toBe('dead');
  });
});

describe('tools', () => {
  test('a dart breaks a lamp and is spent', () => {
    const w = make(flat('P', '....L'));
    const p = w.player.body;
    const lamp = w.lamps[0]!;
    const aim = quantizeAim(Math.atan2(lamp.y - (p.y - 46), lamp.x - p.x));
    run(w, 40, (t) => ({ aiming: t > 0 && t < 5, aim }));
    expect(lamp.broken).toBe(true);
    expect(w.darts).toBe(PLAYER.darts - 1);
  });

  test('a noisemaker draws the guard away', () => {
    const w = make(flat('P..........b'), { guards: [{ face: 1 }] });
    run(w, 90, (t) => ({ swap: t === 1, aiming: t > 2 && t < 6, aim: quantizeAim(-0.5) }));
    expect(w.bombs).toBe(PLAYER.bombs - 1);
    expect(w.guards[0]!.state).toBe('suspicious');
  });

  test('focus drains the battery and gives it back', () => {
    const w = run(make(flat('P')), 30, () => ({ focus: true }));
    expect(w.focusing).toBe(true);
    expect(w.battery).toBeCloseTo(0.5, 1);
    run(w, 60, () => ({ focus: true }));
    expect(w.focusing).toBe(false);
    run(w, 400);
    expect(w.battery).toBe(1);
  });

  test('hides and comes out', () => {
    const w = run(make(flat('PH')), 5, (t) => ({ use: t === 1 }));
    expect(w.hiddenIn).toBe(0);
    run(w, 5, (t) => ({ use: t === 1 }));
    expect(w.hiddenIn).toBe(-1);
  });

  test('carries a body to a hiding spot', () => {
    const w = make(flat('Pb..H'), { guards: [{ face: 1 }] });
    run(w, 40, (t) => ({ attack: t === 1 }));
    run(w, 60, () => ({ moveX: w.guards[0]!.body.x - w.player.body.x > 30 ? 1 : 0 }));
    run(w, 5, (t) => ({ use: t === 1 }));
    expect(w.player.carrying).toBe(0);
    run(w, 60, () => ({ moveX: Math.abs(w.player.body.x - 4.5 * TILE) < 20 ? 0 : w.player.body.x < 4.5 * TILE ? 1 : -1 }));
    run(w, 5, (t) => ({ use: t === 1 }));
    expect(w.player.carrying).toBe(-1);
    expect(w.guards[0]!.stowed).toBe(true);
  });

  test('a hook pulls up to its point', () => {
    const w = make([row(''), row('....O'), row(''), row(''), row(''), row('P'), FLOOR]);
    let top = Infinity;
    run(w, 60, (t) => { top = Math.min(top, w.player.body.y); return { use: t === 1 }; });
    expect(top).toBeLessThan(3.2 * TILE);
  });
});

describe('room', () => {
  test('a laser kills, a roll passes, and a switch turns it off', () => {
    const map = flat('.S.P', '......Z');
    expect(run(make(map), 60, () => ({ moveX: 1 })).status).toBe('dead');
    const roll = run(make(map), 60, (t) => ({ moveX: 1, roll: t === 4 }));
    expect(roll.status).toBe('play');
    const off = make(map);
    run(off, 40, () => ({ moveX: off.player.body.x > 2 * TILE ? -1 : 0 }));
    run(off, 5, (t) => ({ use: t === 1 }));
    expect(run(off, 80, () => ({ moveX: 1 })).status).toBe('play');
  });

  test('the exit ends the room, but not during an alarm', () => {
    const map = flat('P...E');
    expect(run(make(map), 60, () => ({ moveX: 1 })).status).toBe('won');
    const locked = make(map);
    locked.alarm = 600;
    expect(run(locked, 60, () => ({ moveX: 1 })).status).toBe('play');
  });

  test('the alarm ends when nobody is left to chase', () => {
    const w = make(flat('P..........b'));
    w.alarm = 600;
    w.guards[0]!.state = 'dead';
    run(w, 2);
    expect(w.alarm).toBe(0);
  });

  test('a scroll is collected on touch', () => {
    expect(run(make(flat('P..c')), 60, () => ({ moveX: 1 })).stats.scroll).toBe(true);
  });

  test('both styles reach the top grade', () => {
    const base = { tick: 500, kills: 0, silent: 0, alarms: 0, bodiesFound: 0, deflected: 0, scroll: false };
    expect(gradeOf(base, 4, 600)).toMatchObject({ grade: 'S', style: 'shadow' });
    expect(gradeOf({ ...base, kills: 4, alarms: 3 }, 4, 600)).toMatchObject({ grade: 'S', style: 'blade' });
    expect(gradeOf({ ...base, kills: 1, alarms: 3, tick: 3000 }, 4, 600).grade).toBe('C');
  });

  test('facing left the slash follows the aim', () => {
    const w = run(make(flat('..b.P'), { guards: [{ face: -1 }] }), 12, (t) => ({ attack: t === 1, aim: LEFT }));
    expect(w.guards[0]!.state).toBe('dead');
  });
});
