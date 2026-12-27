import { NO_INPUT, packInput, quantizeAim, type Input } from '../src/sim/input';
import { createWorld, stepWorld, type RoomDef, type World } from '../src/sim/world';

export type Policy = (w: World, t: number) => Partial<Input>;

/** Drives a room with a policy and records what it pressed. */
export function drive(room: RoomDef, policy: Policy, limit = 3000): { w: World; inputs: number[] } {
  const w = createWorld(room);
  const inputs: number[] = [];
  for (let t = 0; t < limit && w.status === 'play'; t++) {
    const input: Input = { ...NO_INPUT, ...policy(w, t) };
    inputs.push(packInput(input));
    stepWorld(w, input);
  }
  return { w, inputs };
}

type Step = (w: World) => Partial<Input> | null;

/** Runs steps in order. A step returns null when it is done. */
export function script(...steps: Step[]): Policy {
  let at = 0;
  return (w) => {
    while (at < steps.length) {
      const input = steps[at]!(w);
      if (input) return input;
      at++;
    }
    return {};
  };
}

const COL = 40;
const toward = (w: World, x: number): -1 | 0 | 1 =>
  Math.abs(x - w.player.body.x) < 6 ? 0 : x > w.player.body.x ? 1 : -1;

export const walk = (col: number, down = false): Step => (w) => {
  const moveX = toward(w, (col + 0.5) * COL);
  return moveX === 0 ? null : { moveX, down };
};

/** Jumps and steers to a column until standing on `row`. */
export const jumpTo = (col: number, row: number): Step => {
  let ticks = 0;
  return (w) => {
    ticks++;
    if (ticks > 4 && w.player.body.ground && w.player.body.y === row * COL) return null;
    // Fell short: tries again from where it stands.
    if (ticks > 45 && w.player.body.ground) ticks = 0;
    return { jump: ticks < 28, moveX: toward(w, (col + 0.5) * COL) };
  };
};

export const dropTo = (row: number): Step => {
  let ticks = 0;
  return (w) => {
    ticks++;
    if (w.player.body.ground && w.player.body.y >= row * COL) return null;
    return { down: ticks < 6, jump: ticks > 2 && ticks < 6 };
  };
};

/** Runs at the closest guard and cuts it, sending bullets back on the way. */
export const slayer: Policy = (w, t) => {
  const p = w.player.body;
  const chest = p.y - p.h * 0.55;
  const aimAt = (x: number, y: number): number => quantizeAim(Math.atan2(y - chest, x - p.x));
  const ready = w.player.slashWait === 0 && t % 2 === 0;
  const alive = w.guards.filter((g) => g.state !== 'dead');
  const next = [...alive].sort((a, b) => Math.abs(a.body.x - p.x) - Math.abs(b.body.x - p.x))[0];
  const bullet = w.bullets.find((b) => !b.mine && Math.hypot(b.x - p.x, b.y - chest) < 100);
  if (bullet) return { attack: ready, aim: next ? aimAt(next.body.x, next.body.y - 35) : 0 };
  if (!next) return { moveX: w.exit ? toward(w, w.exit.x) : 0 };
  const dx = next.body.x - p.x;
  const door = w.tiles.doors.find((d) => !d.open && Math.abs(d.x - p.x) < 80 && (d.x - p.x) * dx > 0);
  if (door) return { attack: ready, aim: aimAt(door.x, chest), moveX: toward(w, door.x) };
  if (Math.abs(dx) < 95) return { attack: ready, aim: aimAt(next.body.x, next.body.y - 35) };
  return { moveX: toward(w, next.body.x) };
};

/** Stands still, low, until something is true. */
export const until = (test: (w: World) => boolean): Step => (w) => (test(w) ? null : { down: true });

/** Goes up a wall on the right by jumping off it again and again, until standing on its top, at `col` and `row`. */
export const climb = (col: number, row: number): Step => {
  let ticks = 0;
  return (w) => {
    ticks++;
    const { body, wall } = w.player;
    if (body.ground && body.y <= row * COL) return null;
    if (body.y < row * COL) return { moveX: toward(w, (col + 0.5) * COL) };
    return { moveX: 1, jump: (body.ground || wall !== 0 || body.vy < -40) && ticks % 26 !== 0 };
  };
};

/** Presses `use` once. */
export const use = (): Step => {
  let ticks = 0;
  return () => (ticks++ > 2 ? null : { use: ticks === 1 });
};

/** Runs at one guard and cuts it down. */
export const cutDown = (i: number): Step => (w) => {
  const g = w.guards[i]!;
  if (g.state === 'dead') return null;
  const p = w.player.body;
  const chest = p.y - p.h * 0.55;
  if (Math.abs(g.body.x - p.x) > 90) return { moveX: toward(w, g.body.x) };
  return { attack: w.player.slashWait === 0 && w.stats.tick % 2 === 0, aim: quantizeAim(Math.atan2(g.body.y - 35 - chest, g.body.x - p.x)) };
};

const chestOf = (w: World): number => w.player.body.y - w.player.body.h * 0.55;

/** Holds an item and lets it go toward a point, in columns and rows. */
export const lob = (item: World['item'], dx: number, dy: number): Step => {
  let ticks = 0;
  return (w) => {
    if (ticks === 0 && w.item !== item) return { swap: w.stats.tick % 2 === 0, down: true };
    ticks++;
    return ticks > 6 ? null : { aiming: ticks < 5, aim: quantizeAim(Math.atan2(dy, dx)), down: true };
  };
};

/** Waits beside a beam or a fan that blinks and runs across while it is off. */
export const cross = (i: number, dir: -1 | 1, down = false): Step => (w) => {
  const h = w.hazards[i]!;
  const past = (w.player.body.x - h.x) * dir;
  if (past > 30) return null;
  if (past < -46) return { moveX: dir, down };
  const left = h.on + h.off - ((w.stats.tick + h.phase) % (h.on + h.off));
  const safe = w.hazardsOff || (!h.active && left > (down ? 44 : 24)) || past > -20;
  return safe ? { moveX: dir, down } : { down: true };
};

/** Rolls through a beam that is always on. */
export const rollPast = (i: number, dir: -1 | 1): Step => (w) => {
  const past = (w.player.body.x - w.hazards[i]!.x) * dir;
  if (past > 24 && w.player.rollLeft === 0) return null;
  if (past > -100 && w.player.rollWait > 1 && w.player.rollLeft === 0) return { moveX: 0 };
  return { moveX: dir, roll: past > -90 && past < 0 && w.player.rollWait === 0 && w.stats.tick % 2 === 0 };
};

/** Hunts one guard on this floor: sends bullets back, breaks doors, jumps walls and comes down on shields. */
export const hunt = (i: number): Step => (w) => {
  const g = w.guards[i]!;
  if (g.state === 'dead') return null;
  const p = w.player.body;
  const chest = chestOf(w);
  const aimAt = (x: number, y: number): number => quantizeAim(Math.atan2(y - chest, x - p.x));
  const attack = w.player.slashWait === 0 && w.stats.tick % 2 === 0;
  const bullet = w.bullets.find((b) => !b.mine && Math.hypot(b.x - p.x, b.y - chest) < 100);
  if (bullet) return { attack, aim: aimAt(g.body.x, g.body.y - 35) };
  const dx = g.body.x - p.x;
  const dir = dx > 0 ? 1 : -1;
  const door = w.tiles.doors.find((d) => !d.open && p.y > d.y && p.y <= d.y + d.h + 1 && Math.abs(d.x - p.x) < 80 && (d.x - p.x) * dx > 0);
  if (door) return { attack, aim: aimAt(door.x, chest), moveX: dir };
  if (g.kind === 'shield' && g.face === -dir) {
    const over = p.y < g.body.y - 54;
    if (over && Math.abs(dx) < 80) return { attack, aim: aimAt(g.body.x, g.body.y - 35), jump: true };
    return { moveX: dir, jump: Math.abs(dx) < 150 || !p.ground };
  }
  if (Math.abs(dx) < 90 && Math.abs(g.body.y - p.y) < 90) return { attack, aim: aimAt(g.body.x, g.body.y - 35) };
  return { moveX: dir, jump: p.touch === dir || (!p.ground && p.vy < 0) };
};

/** Column where a guard is, and the way it looks. */
export const col = (w: World, i: number): number => w.guards[i]!.body.x / COL - 0.5;
export const heading = (w: World, i: number): number => w.guards[i]!.face;
export interface Route { readonly shadow: () => Policy; readonly blade: () => Policy }
