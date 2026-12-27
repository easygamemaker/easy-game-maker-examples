import { describe, expect, test } from 'vitest';
import { BOSS } from '../src/sim/tuning';
import { NO_INPUT, quantizeAim, type Input } from '../src/sim/input';
import { createWorld, stepWorld, type RoomDef, type World } from '../src/sim/world';

const line = (inside: string): string => `#${inside.padEnd(40, '.')}#`;
const arena = (floor: string): RoomDef => ({
  id: 'duel', name: 'Duel', par: 900,
  map: ['#'.repeat(42), ...Array.from({ length: 7 }, () => line('')), line(floor), '#'.repeat(42)],
  guards: [{ face: 1, from: 6, to: 34 }],
});
const FAR = arena('..P..............m');
const press = (w: World, over: Partial<Input> = {}, ticks = 1): void => { for (let i = 0; i < ticks; i++) stepWorld(w, { ...NO_INPUT, ...over }); };
/** Puts the player beside the master, on the side he looks at or behind him. */
function beside(w: World, where: 'front' | 'back', gap = 60): void {
  const g = w.guards[0]!;
  w.player.body.x = g.body.x + (where === 'front' ? g.face : -g.face) * gap;
  w.player.slashWait = 0;
  w.held.attack = false;
}
const cut = (w: World): void => {
  const dx = w.guards[0]!.body.x - w.player.body.x;
  press(w, { attack: true, aim: quantizeAim(dx > 0 ? 0 : Math.PI) });
};
const alarmed = (w: World): void => { Object.assign(w.guards[0]!, { state: 'alert', seen: 1, wait: 0, lost: 0 }); w.alarm = 600; };
/** Runs until the master does something, and says when. */
const wait = (w: World, test: () => boolean, input: () => Partial<Input> = () => ({}), limit = 900): boolean => {
  for (let i = 0; i < limit && !test(); i++) press(w, input());
  return test();
};

describe('the master', () => {
  test('does not see who comes from behind, and a cut there takes one of his three lives', () => {
    const w = createWorld(FAR);
    beside(w, 'back');
    cut(w);
    expect(w.boss).toMatchObject({ lives: BOSS.lives - 1 });
    expect(w.guards[0]!.state).not.toBe('dead');
    expect(w.stats).toMatchObject({ alarms: 0, kills: 0 });
    expect(w.events.map((e) => e.kind)).toContain('wound');
  });

  test('vanishes after a wound, cannot be cut meanwhile, and comes back far away without knowing where the player is', () => {
    const w = createWorld(FAR);
    beside(w, 'back');
    cut(w);
    expect(w.boss!.away).toBeGreaterThan(0);
    press(w, {}, 25);
    cut(w);
    expect(w.boss!.lives).toBe(BOSS.lives - 1);
    expect(wait(w, () => w.boss!.away === 0)).toBe(true);
    const g = w.guards[0]!;
    expect(Math.abs(g.body.x - w.player.body.x)).toBeGreaterThan(300);
    expect(g.state).toBe('patrol');
  });

  test('wounded in an open fight he comes back far away and hunting', () => {
    const w = createWorld(FAR);
    alarmed(w);
    beside(w, 'front');
    w.guards[0]!.recover = 40;
    cut(w);
    expect(w.boss!.lives).toBe(BOSS.lives - 1);
    expect(w.alarm).toBeGreaterThan(0);
    expect(wait(w, () => w.boss!.away === 0)).toBe(true);
    expect(w.guards[0]!.state).toBe('alert');
    expect(Math.abs(w.guards[0]!.body.x - w.player.body.x)).toBeGreaterThan(300);
    expect(wait(w, () => w.guards[0]!.windup > 0 && w.boss!.move === 'throw')).toBe(true);
  });

  test('stops a cut from the front even before the fight, and the fight begins', () => {
    const w = createWorld(FAR);
    beside(w, 'front');
    cut(w);
    expect(w.boss!.lives).toBe(BOSS.lives);
    expect(w.guards[0]!.state).toBe('alert');
    expect(w.stats.alarms).toBe(1);
  });

  test('comes back with room to be seen when the player has the back to a wall', () => {
    for (const [x, face] of [[53, 1], [41.5 * 40 - 13, -1]] as const) {
      const w = createWorld(FAR);
      alarmed(w);
      Object.assign(w.player.body, { x });
      w.player.face = face;
      Object.assign(w.boss!, { lives: 1, away: 1, returns: 'behind' });
      press(w);
      expect(w.boss!.away).toBe(0);
      expect(Math.abs(w.guards[0]!.body.x - w.player.body.x)).toBeGreaterThan(100);
    }
  });

  test('throws his blades at who stands on a platform, where a lunge does not reach', () => {
    const w = createWorld({ ...FAR, map: FAR.map.map((row, i) => (i === 5 ? line('...............=====') : row)) });
    alarmed(w);
    Object.assign(w.player.body, { x: 17 * 40, y: 5 * 40, vy: 0 });
    press(w, {}, 2);
    Object.assign(w.guards[0]!.body, { x: 24 * 40 });
    expect(w.player.body.ground).toBe(true);
    expect(wait(w, () => w.guards[0]!.windup > 0)).toBe(true);
    expect(w.boss!.move).toBe('throw');
  });

  test('from up close, a cut at the end of his wind up stops him, and an early one is blocked', () => {
    for (const [windup, kind] of [[BOSS.answer, 'parry'], [BOSS.answer + 8, 'blocked']] as const) {
      const w = createWorld(FAR);
      alarmed(w);
      beside(w, 'front');
      w.guards[0]!.windup = windup;
      cut(w);
      expect(w.events.map((e) => e.kind)).toContain(kind);
      expect(w.guards[0]!.recover > 0).toBe(kind === 'parry');
    }
  });

  test('a parry is told once, not also as a blocked cut', () => {
    const w = createWorld(FAR);
    alarmed(w);
    beside(w, 'front');
    w.boss!.dash = 20;
    cut(w);
    const kinds = w.events.map((e) => e.kind);
    expect(kinds).toContain('parry');
    expect(kinds).not.toContain('blocked');
  });

  test('blocks a cut while he fights', () => {
    const w = createWorld(FAR);
    alarmed(w);
    beside(w, 'front');
    cut(w);
    expect(w.boss!.lives).toBe(BOSS.lives);
    expect(w.events.map((e) => e.kind)).toContain('blocked');
  });

  test('warns before he lunges, and the lunge kills who stands there', () => {
    const w = createWorld(FAR);
    alarmed(w);
    beside(w, 'front', 200);
    expect(wait(w, () => w.guards[0]!.windup > 0)).toBe(true);
    expect(w.guards[0]!.windup).toBeGreaterThan(24);
    expect(w.status).toBe('play');
    expect(wait(w, () => w.status === 'dead')).toBe(true);
  });

  test('a roll goes through the lunge, and he is open right after it', () => {
    const w = createWorld(FAR);
    alarmed(w);
    beside(w, 'front', 200);
    wait(w, () => w.boss!.dash > 0);
    const side = w.guards[0]!.body.x > w.player.body.x ? 1 : -1;
    press(w, { roll: true, moveX: side });
    expect(wait(w, () => w.boss!.dash === 0)).toBe(true);
    expect(w.status).toBe('play');
    expect(w.guards[0]!.recover).toBeGreaterThan(20);
    beside(w, 'front');
    cut(w);
    expect(w.boss!.lives).toBe(BOSS.lives - 1);
  });

  test('a cut at the right moment stops the lunge and leaves him open', () => {
    const w = createWorld(FAR);
    alarmed(w);
    beside(w, 'front', 200);
    wait(w, () => w.boss!.dash > 0);
    wait(w, () => Math.abs(w.guards[0]!.body.x - w.player.body.x) < 100);
    cut(w);
    expect(w.status).toBe('play');
    expect(w.boss!.dash).toBe(0);
    expect(w.guards[0]!.recover).toBeGreaterThan(20);
    expect(w.boss!.lives).toBe(BOSS.lives);
  });

  test('throws blades from the second life on, and one sent back leaves him open', () => {
    const w = createWorld(FAR);
    w.boss!.lives = 2;
    alarmed(w);
    beside(w, 'front', 320);
    expect(wait(w, () => w.bullets.length > 0)).toBe(true);
    expect(w.bullets.length).toBe(BOSS.blades);
    w.bullets = [{ x: w.guards[0]!.body.x - w.guards[0]!.face * -40, y: w.guards[0]!.body.y - 40, vx: -w.guards[0]!.face * 600, vy: 0, mine: true }];
    w.guards[0]!.recover = 0;
    press(w, {}, 3);
    expect(w.boss!.lives).toBe(2);
    expect(w.guards[0]!.recover).toBeGreaterThan(40);
  });

  test('on his last life he vanishes and comes back behind the player', () => {
    const w = createWorld(FAR);
    w.boss!.lives = 1;
    alarmed(w);
    beside(w, 'front', 200);
    w.player.face = 1;
    expect(wait(w, () => w.boss!.away > 0)).toBe(true);
    expect(wait(w, () => w.boss!.away === 0)).toBe(true);
    expect((w.guards[0]!.body.x - w.player.body.x) * w.player.face).toBeLessThan(0);
    expect(w.guards[0]!.windup).toBeGreaterThan(24);
  });

  test('the third wound ends the duel, which is won a moment later', () => {
    const w = createWorld(FAR);
    w.boss!.lives = 1;
    beside(w, 'back');
    cut(w);
    expect(w.guards[0]!.state).toBe('dead');
    expect(w.stats.kills).toBe(1);
    expect(w.status).toBe('play');
    expect(wait(w, () => w.status === 'won', undefined, 200)).toBe(true);
  });

  test('a closed door or a hiding spot does not freeze him: he loses the player and walks again', () => {
    const w = createWorld(arena('..P..H...........m'));
    alarmed(w);
    w.player.body.x = w.spots[0]!.x;
    press(w, { use: true });
    expect(w.hiddenIn).toBe(0);
    expect(wait(w, () => w.guards[0]!.state === 'patrol', undefined, 1500)).toBe(true);
    expect(w.status).toBe('play');
  });

  test('other rooms have no master', () => {
    expect(createWorld({ ...FAR, map: FAR.map.map((l) => l.replace('m', 'b')) }).boss).toBeNull();
  });
});
