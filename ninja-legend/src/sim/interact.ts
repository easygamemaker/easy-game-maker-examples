// Hot path: mutates in place for per-frame speed.
import { moveBody } from './body';
import { nearPlayer } from './guard';
import type { Input } from './input';
import { makeNoise } from './noise';
import { lineClear } from './tiles';
import { PLAYER } from './tuning';
import { emit, type Point, type World } from './world';

const HOOK_MAX_TICKS = 40;
/** How far below its point the hook lets go. */
const HOOK_HANG = 60;
const HOOK_HOP = 420;

/** What `use` would do right now, so the screen can show it. */
export type Action =
  | { readonly kind: 'leave' | 'drop' }
  | { readonly kind: 'stow' | 'hide' | 'carry' | 'door' | 'switch' | 'hook'; readonly index: number };

function nearestHook(w: World): number {
  const b = w.player.body;
  let best = -1;
  let distance: number = PLAYER.hookReach;
  w.hooks.forEach((h, i) => {
    const d = Math.hypot(h.x - b.x, h.y - (b.y - b.h));
    if (h.y > b.y - b.h - 20 || d >= distance || !lineClear(w.tiles, b.x, b.y - b.h + 4, h.x, h.y)) return;
    best = i;
    distance = d;
  });
  return best;
}

export function actionFor(w: World): Action | null {
  if (w.hiddenIn >= 0) return { kind: 'leave' };
  if (w.hookTo >= 0) return null;
  const spot = w.spots.findIndex((s) => nearPlayer(w, s.x, s.y));
  if (w.player.carrying >= 0) return spot >= 0 ? { kind: 'stow', index: spot } : { kind: 'drop' };
  const near = (points: readonly { x: number; y: number }[]): number => points.findIndex((p) => nearPlayer(w, p.x, p.y));
  const lever = w.hazardsOff ? -1 : near(w.switches);
  if (lever >= 0) return { kind: 'switch', index: lever };
  const body = w.guards.findIndex((g) => g.state === 'dead' && g.kind !== 'boss' && !g.stowed && g.body.ground && nearPlayer(w, g.body.x, g.body.y));
  if (body >= 0) return { kind: 'carry', index: body };
  if (spot >= 0) return { kind: 'hide', index: spot };
  const door = w.tiles.doors.findIndex((d) => !d.open && nearPlayer(w, d.x + d.w / 2, d.y + d.h));
  if (door >= 0) return { kind: 'door', index: door };
  const hook = nearestHook(w);
  return hook >= 0 ? { kind: 'hook', index: hook } : null;
}

/** Heights of the marker over what can be used. */
const MARK = { spot: 84, body: 44, door: 24, lever: 84, hook: 26 } as const;

/** Where to mark what `use` would do right now, or null when there is nothing to point at. */
export function actionPoint(w: World): Point | null {
  const action = actionFor(w);
  if (!action || !('index' in action)) return null;
  const over = (p: Point, lift: number): Point => ({ x: p.x, y: p.y - lift });
  switch (action.kind) {
    case 'hide':
    case 'stow': return over(w.spots[action.index]!, MARK.spot);
    case 'carry': return over(w.guards[action.index]!.body, MARK.body);
    case 'switch': return over(w.switches[action.index]!, MARK.lever);
    case 'hook': return over(w.hooks[action.index]!, MARK.hook);
    case 'door': {
      const d = w.tiles.doors[action.index]!;
      return over({ x: d.x + d.w / 2, y: d.y }, MARK.door);
    }
  }
}

function release(w: World, inSpot: boolean): void {
  const g = w.guards[w.player.carrying]!;
  const b = w.player.body;
  Object.assign(g.body, { x: b.x, y: b.y, vx: 0, vy: 0, ground: true });
  g.stowed = inSpot;
  w.player.carrying = -1;
}

function hide(w: World, index: number): void {
  const b = w.player.body;
  Object.assign(b, { x: w.spots[index]!.x, y: w.spots[index]!.y, vx: 0, vy: 0 });
  w.hiddenIn = index;
  w.player.pose = 'hidden';
}

function act(w: World, action: Action): void {
  const { x, y } = w.player.body;
  switch (action.kind) {
    case 'leave': w.hiddenIn = -1; emit(w, 'hide', x, y); break;
    case 'drop': release(w, false); break;
    case 'stow': release(w, true); emit(w, 'hide', x, y); break;
    case 'hide': hide(w, action.index); emit(w, 'hide', x, y); break;
    case 'carry':
      w.player.carrying = action.index;
      w.guards[action.index]!.stowed = true;
      break;
    case 'switch': w.hazardsOff = true; emit(w, 'switch', x, y); break;
    case 'door':
      w.tiles.doors[action.index]!.open = true;
      emit(w, 'door', x, y - 30);
      makeNoise(w, 'door', x, y);
      break;
    case 'hook':
      w.hookTo = action.index;
      w.hookTicks = 0;
      emit(w, 'hook', w.hooks[action.index]!.x, w.hooks[action.index]!.y);
      break;
  }
}

export function stepInteract(w: World, input: Input): void {
  if (!input.use || w.held.use) return;
  const action = actionFor(w);
  if (action) act(w, action);
}

/** Flies to the hook point, then hops off it with some of the speed. */
export function stepHook(w: World): void {
  const b = w.player.body;
  const to = w.hooks[w.hookTo]!;
  const dx = to.x - b.x;
  const dy = to.y + HOOK_HANG - b.y;
  const d = Math.hypot(dx, dy);
  const before = [b.x, b.y] as const;
  b.vx = (dx / Math.max(1, d)) * PLAYER.hookSpeed;
  b.vy = (dy / Math.max(1, d)) * PLAYER.hookSpeed;
  moveBody(b, w.tiles, true);
  w.player.pose = 'hook';
  const stuck = Math.hypot(b.x - before[0], b.y - before[1]) < 2;
  if (d > 20 && !stuck && ++w.hookTicks < HOOK_MAX_TICKS) return;
  w.hookTo = -1;
  b.ground = false;
  b.vx *= 0.35;
  b.vy = -HOOK_HOP;
  w.player.airSlash = true;
}
