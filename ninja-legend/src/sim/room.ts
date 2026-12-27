import { createBoss } from './boss';
import { createGuard } from './guard';
import { createPlayer } from './player';
import { isSolid, parseMap, type Mark, type Tiles } from './tiles';
import { DOOR, PLAYER, TILE } from './tuning';
import type { GuardKind, Hazard, Point, RoomDef, World } from './world';

const GUARDS: Readonly<Record<string, GuardKind>> = { g: 'lookout', b: 'brute', s: 'shooter', h: 'shield', m: 'boss' };

/** The guards of each room, each kind once. */
export function kindsIn(rooms: readonly RoomDef[]): GuardKind[] {
  const chars = new Set(rooms.flatMap((r) => r.map.flatMap((row) => [...row])));
  return Object.keys(GUARDS).filter((c) => chars.has(c)).map((c) => GUARDS[c]!);
}

function beamEnd(tiles: Tiles, mark: Mark): number {
  let row = mark.row;
  while (row < tiles.rows && !isSolid(tiles, mark.col, row)) row++;
  return row * TILE;
}

/** Builds the starting state of a room from its map. */
export function createWorld(room: RoomDef): World {
  const { tiles, marks } = parseMap(room.map);
  const points = (char: string, lift = 0): Point[] =>
    marks.filter((m) => m.char === char).map((m) => ({ x: m.x, y: m.y - lift }));
  const start = marks.find((m) => m.char === 'P');
  if (!start) throw new Error(`Room ${room.id} has no start (P)`);

  const doors = marks.filter((m) => m.char === 'D').map((m) => ({
    x: m.x - DOOR.w / 2, y: m.y - DOOR.tall * TILE, w: DOOR.w, h: DOOR.tall * TILE, open: false,
  }));
  tiles.doors.push(...doors);

  const guards = marks.filter((m) => m.char in GUARDS).map((m, i) => {
    const plan = room.guards?.[i] ?? {};
    const at = (col: number | undefined): number => (col === undefined ? m.x : (col + 0.5) * TILE);
    return createGuard(GUARDS[m.char]!, m.x, m.y, at(plan.from), at(plan.to), plan.face ?? 1);
  });
  const hazards = marks.filter((m) => m.char === 'Z' || m.char === 'F').map((m, i): Hazard => ({
    kind: m.char === 'Z' ? 'laser' : 'fan',
    x: m.x, y: m.y - TILE, bottom: beamEnd(tiles, m),
    ...{ on: 1, off: 0, phase: 0, ...room.hazards?.[i] },
    active: true,
  }));

  return {
    room, tiles, guards, hazards, boss: createBoss(guards),
    player: createPlayer(start.x, start.y),
    lamps: points('L', TILE - 14).map((p) => ({ ...p, broken: false })),
    spots: points('H'), hooks: points('O', TILE / 2), switches: points('S'),
    exit: points('E')[0] ?? null, scroll: points('c')[0] ?? null,
    bullets: [], thrown: [], noises: [], events: [],
    status: 'play', alarm: 0, hazardsOff: false, hiddenIn: -1, hookTo: -1, hookTicks: 0,
    battery: 1, focusing: false, focusSpent: false,
    item: 'dart', darts: PLAYER.darts, bombs: PLAYER.bombs, aim: 0,
    held: { attack: false, use: false, swap: false, aiming: false },
    stats: { tick: 0, kills: 0, silent: 0, alarms: 0, bodiesFound: 0, deflected: 0, scroll: false },
  };
}
