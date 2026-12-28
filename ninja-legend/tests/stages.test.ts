import { describe, expect, test } from 'vitest';
import { ROOMS, STAGES, stageOf } from '../src/data/stages';
import { kindsIn } from '../src/sim/room';
import { createWorld } from '../src/sim/world';

describe('stages', () => {
  test('there are four with four rooms each and the duel, and no room is there twice', () => {
    expect(STAGES.map((s) => s.rooms.length)).toEqual([4, 4, 4, 4, 1]);
    expect(new Set(ROOMS.map((r) => r.id)).size).toBe(17);
  });

  test('a room knows its stage and its place in it', () => {
    expect(stageOf(0)).toMatchObject({ stage: { place: 'rooftops' }, number: 1, first: 0 });
    expect(stageOf(5)).toMatchObject({ stage: { place: 'market' }, number: 2, first: 4 });
    expect(stageOf(15)).toMatchObject({ stage: { place: 'tower' }, number: 4, first: 12 });
    expect(stageOf(16)).toMatchObject({ stage: { place: 'summit' }, number: 5, first: 16 });
  });
});

test('the guards of a group of rooms are known before it opens, each kind once', () => {
  expect(kindsIn([])).toEqual([]);
  expect(kindsIn(STAGES[0]!.rooms)).toEqual(['lookout', 'brute']);
  for (const room of ROOMS) expect(new Set(kindsIn([room]))).toEqual(new Set(createWorld(room).guards.map((g) => g.kind)));
});

describe.each(ROOMS.map((room) => [room.id, room] as const))('%s', (_, room) => {
  test('is a closed box where nobody starts inside a wall', () => {
    expect(new Set(room.map.map((line) => line.length)).size).toBe(1);
    expect(room.map.at(-1)).toMatch(/^#+$/);
    const w = createWorld(room);
    // The duel ends with the master, not at a door.
    expect(w.exit === null).toBe(w.boss !== null);
    expect(w.scroll).not.toBeNull();
    const cell = (x: number, y: number): string => w.tiles.cells[Math.floor(y / 40)]![Math.floor(x / 40)]!;
    for (const b of [w.player.body, ...w.guards.map((g) => g.body), ...w.spots, ...(w.exit ? [w.exit] : [])]) {
      expect(cell(b.x, b.y - 10)).toBe('.');
      expect(cell(b.x, b.y - 50)).toBe('.');
      expect(['#', '=']).toContain(cell(b.x, b.y + 5));
    }
  });

  test('says something about every guard and every hazard it has', () => {
    const w = createWorld(room);
    expect(room.guards?.length ?? 0).toBe(w.guards.length);
    expect(room.hazards?.length ?? 0).toBe(w.hazards.length);
  });
});
