import { describe, expect, test } from 'vitest';
import { aimAngle, NO_INPUT, quantizeAim } from '../src/sim/input';
import { actionPoint } from '../src/sim/interact';
import { flightOf } from '../src/sim/tools';
import { createWorld, stepWorld, type GameEvent, type World } from '../src/sim/world';

const ROOM = { id: 't', name: 't', par: 1, map: [
  '####################', '#..................#', '#......L...........#', '#..................#', '#..................#', '#.P..H.............#', '####################',
] };

/** Throws at an angle and gives what happened until the item is gone. */
function thrown(w: World, angle: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let t = 0; t < 200; t++) {
    stepWorld(w, { ...NO_INPUT, aim: angle, aiming: t < 5 });
    events.push(...w.events);
    if (t > 6 && w.thrown.length === 0) break;
  }
  return events;
}

describe('flightOf', () => {
  test('shows where the bomb falls', () => {
    const w = createWorld(ROOM);
    w.item = 'bomb';
    const angle = quantizeAim(-1.2);
    const path = flightOf(w, aimAngle({ ...NO_INPUT, aim: angle }));
    const end = thrown(w, angle).find((e) => e.kind === 'bomb')!;
    expect(path.hit).toBe('wall');
    expect(path.end.x).toBeCloseTo(end.x, 3);
    expect(path.end.y).toBeCloseTo(end.y, 3);
    expect(path.points.length).toBeGreaterThan(5);
  });

  test('knows which lamp a dart breaks and changes nothing', () => {
    const w = createWorld(ROOM);
    const lamp = w.lamps[0]!;
    const angle = quantizeAim(Math.atan2(lamp.y - (w.player.body.y - 46), lamp.x - w.player.body.x));
    expect(flightOf(w, aimAngle({ ...NO_INPUT, aim: angle }))).toMatchObject({ hit: 'lamp', lamp: 0 });
    expect(lamp.broken).toBe(false);
    thrown(w, angle);
    expect(lamp.broken).toBe(true);
  });
});

test('a dart that misses stays in the wall', () => {
  const stuck = thrown(createWorld(ROOM), 0).filter((e) => e.kind === 'stick');
  expect(stuck).toHaveLength(1);
  expect(stuck[0]!.x).toBeGreaterThan(18.5 * 40);
});

test('the marker points at what can be used', () => {
  const w = createWorld(ROOM);
  expect(actionPoint(w)).toBeNull();
  w.player.body.x = w.spots[0]!.x;
  expect(actionPoint(w)).toEqual({ x: w.spots[0]!.x, y: w.spots[0]!.y - 84 });
});
