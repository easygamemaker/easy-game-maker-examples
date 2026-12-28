// Hot path: mutates in place for per-frame speed.
import { createBody, moveBody, type Body } from './body';
import { duel, isAway, stepAway } from './boss';
import { makeNoise } from './noise';
import { cellAt, slopeY } from './tiles';
import { BODY, BULLET, GUARD, PLAYER, SIGHT, TICK, TILE } from './tuning';
import { eyeOf, seesBody, seesPlayer } from './vision';
import { emit, killPlayer, type GuardKind, type World } from './world';

export type GuardState = 'patrol' | 'suspicious' | 'alert' | 'dead';

export interface Guard {
  readonly kind: GuardKind;
  readonly body: Body;
  face: -1 | 1;
  state: GuardState;
  /** Patrol ends, in pixels. Equal when the guard stands still. */
  readonly from: number;
  readonly to: number;
  readonly homeFace: -1 | 1;
  /** Awareness, 0 to 1: over `SIGHT.suspicious` it gets suspicious and at 1 it raises the alarm. */
  seen: number;
  /** Where it is going to look. */
  target: number;
  wait: number;
  windup: number;
  recover: number;
  lost: number;
  /** Dead and already noticed, so it alarms only once. */
  found: boolean;
  /** Dead and out of sight: carried or put in a hiding spot. */
  stowed: boolean;
}

export function createGuard(
  kind: GuardKind, x: number, y: number, from: number, to: number, face: -1 | 1,
): Guard {
  return {
    kind, body: { ...createBody(x, y, GUARD.w, GUARD.h), ground: true },
    face, state: 'patrol', from: Math.min(from, to), to: Math.max(from, to), homeFace: face,
    seen: 0, target: x, wait: 0, windup: 0, recover: 0, lost: 0, found: false, stowed: false,
  };
}

export const sideOf = (from: number, to: number): -1 | 1 => (to >= from ? 1 : -1);

function investigate(w: World, g: Guard, x: number): void {
  if (g.state !== 'suspicious') {
    emit(w, 'suspicious', g.body.x, g.body.y - g.body.h);
    g.wait = GUARD.react;
    g.lost = 0;
  }
  g.state = 'suspicious';
  g.target = x;
}

/** A sound reached the guard. */
export function hear(w: World, g: Guard, x: number): void {
  if (g.state === 'alert' || g.state === 'dead' || isAway(w, g)) return;
  investigate(w, g, x);
  g.lost = 0;
}

export function raiseAlarm(w: World, g: Guard): void {
  g.state = 'alert';
  g.seen = 1;
  g.lost = 0;
  g.wait = 0;
  if (w.alarm === 0) w.stats.alarms++;
  w.alarm = GUARD.alarmTicks;
  emit(w, 'alert', g.body.x, g.body.y - g.body.h);
  makeNoise(w, 'shout', g.body.x, g.body.y);
}

export function killGuard(w: World, g: Guard, push: number): void {
  if (g.state === 'dead') return;
  w.stats.kills++;
  if (g.state !== 'alert') w.stats.silent++;
  g.state = 'dead';
  g.windup = 0;
  g.body.vx = push;
  g.body.vy = -GUARD.flingUp;
  g.body.ground = false;
  emit(w, 'kill', g.body.x, g.body.y - 40, push);
  makeNoise(w, 'body', g.body.x, g.body.y);
}

/** Whether there is floor one step ahead, so guards never walk off a ledge. */
export function floorAhead(w: World, g: Guard, dir: number): boolean {
  const x = g.body.x + dir * (g.body.w / 2 + 6);
  const col = Math.floor(x / TILE);
  const row = Math.floor((g.body.y + 4) / TILE);
  return [row - 1, row, row + 1].some(
    (r) => slopeY(w.tiles, x, r) !== null || (r === row && ['#', '='].includes(cellAt(w.tiles, col, r))),
  );
}

function openDoor(w: World, g: Guard): void {
  for (const d of w.tiles.doors) {
    if (d.open || Math.abs(d.x + d.w / 2 - g.body.x) > 40 || g.body.y <= d.y || g.body.y > d.y + d.h + 1) continue;
    d.open = true;
    emit(w, 'door', d.x, d.y + d.h / 2);
  }
}

/** Walks toward `x`. True once there, or when something is in the way. */
export function walkTo(w: World, g: Guard, x: number, speed: number): boolean {
  if (Math.abs(x - g.body.x) <= Math.max(4, speed * TICK)) return true;
  const dir = sideOf(g.body.x, x);
  g.face = dir;
  if (!floorAhead(w, g, dir)) return true;
  g.body.vx = dir * speed;
  if (g.body.touch === dir) {
    openDoor(w, g);
    return true;
  }
  return false;
}

function patrol(w: World, g: Guard): void {
  if (g.wait > 0) {
    g.wait--;
    return;
  }
  const goal = g.from === g.to ? g.from : g.face === 1 ? g.to : g.from;
  if (!walkTo(w, g, goal, GUARD.walk)) return;
  if (g.from === g.to) {
    g.face = g.homeFace;
    return;
  }
  g.wait = GUARD.waitTicks;
  g.face = g.face === 1 ? -1 : 1;
}

function search(w: World, g: Guard): void {
  if (Math.abs(g.target - g.body.x) > 10) g.face = sideOf(g.body.x, g.target);
  if (g.wait > 0) {
    g.wait--;
    return;
  }
  if (!walkTo(w, g, g.target, GUARD.investigate)) return;
  if (++g.lost < GUARD.lookTicks) return;
  g.lost = 0;
  g.seen = 0;
  g.state = 'patrol';
}

function fire(w: World, g: Guard): void {
  const [x, y] = eyeOf(g);
  const p = w.player.body;
  const angle = Math.atan2(p.y - p.h * 0.6 - y, p.x - x);
  w.bullets.push({
    x: x + Math.cos(angle) * 24, y: y + Math.sin(angle) * 24,
    vx: Math.cos(angle) * GUARD.bullet, vy: Math.sin(angle) * GUARD.bullet, mine: false,
  });
  emit(w, 'shot', x, y, angle);
  makeNoise(w, 'shot', x, y);
}

const inReach = (w: World, g: Guard, extra: number): boolean =>
  Math.abs(w.player.body.x - g.body.x) <= GUARD.reach + extra &&
  Math.abs(w.player.body.y - g.body.y) < GUARD.level;

function strike(w: World, g: Guard): void {
  g.recover = GUARD.recover;
  if (g.kind === 'shooter') return fire(w, g);
  emit(w, 'swing', g.body.x + g.face * 30, g.body.y - 40, g.face);
  const front = (w.player.body.x - g.body.x) * g.face > -10;
  if (w.hiddenIn < 0 && front && inReach(w, g, GUARD.tolerance)) killPlayer(w);
}

function fight(w: World, g: Guard, sees: boolean): void {
  if (g.kind === 'boss' && duel(w, g, sees)) return;
  if (g.windup > 0) {
    if (--g.windup === 0) strike(w, g);
    return;
  }
  if (g.recover > 0) {
    g.recover--;
    return;
  }
  if (sees) {
    g.target = w.player.body.x;
    g.lost = 0;
    g.face = sideOf(g.body.x, g.target);
    if (g.kind === 'shooter' || inReach(w, g, 0)) {
      g.windup = GUARD.windup[g.kind];
      return;
    }
  } else if (++g.lost > GUARD.loseTicks) {
    g.state = 'suspicious';
    g.seen = SIGHT.suspicious;
    g.lost = 0;
    return;
  }
  walkTo(w, g, g.target, g.kind === 'brute' ? GUARD.brute : GUARD.chase);
}

function notice(w: World, g: Guard, sees: boolean): void {
  if (sees) {
    const near = 1 - Math.min(1, Math.abs(w.player.body.x - g.body.x) / SIGHT.lit);
    g.seen += SIGHT.fillFar + (SIGHT.fillNear - SIGHT.fillFar) * near;
    if (g.seen >= 1) return raiseAlarm(w, g);
    if (g.seen >= SIGHT.suspicious) investigate(w, g, w.player.body.x);
  } else {
    g.seen = Math.max(0, g.seen - SIGHT.drain);
  }
  for (const other of w.guards) {
    if (other.state !== 'dead' || other.found || other.stowed || !seesBody(w, g, other)) continue;
    other.found = true;
    w.stats.bodiesFound++;
    investigate(w, g, other.body.x);
  }
}

export function stepGuards(w: World): void {
  for (const g of w.guards) {
    const b = g.body;
    if (g.stowed || stepAway(w, g)) continue;
    if (g.state === 'dead') b.vx *= b.ground ? 0.8 : 0.98;
    else {
      b.vx = 0;
      const sees = seesPlayer(w, g);
      if (g.state !== 'alert') notice(w, g, sees);
      if (g.state === 'alert') fight(w, g, sees);
      else if (g.state === 'suspicious') search(w, g);
      else patrol(w, g);
    }
    // A cut body hangs in the air, so the eye can follow it.
    const weight = g.state === 'dead' && b.vy < GUARD.flingUp ? GUARD.float : 1;
    b.vy = Math.min(BODY.maxFall, b.vy + BODY.gravity * weight * TICK);
    moveBody(b, w.tiles, false);
  }
}

/** Whether the shield of a guard stops a blow coming from (x, y). */
export const shielded = (g: Guard, x: number, y: number): boolean =>
  g.kind === 'shield' && (x - g.body.x) * g.face > 0 && y > g.body.y - g.body.h + 20;

export const touchesGuard = (g: Guard, x: number, y: number): boolean =>
  g.state !== 'dead' && !g.stowed &&
  Math.abs(x - g.body.x) <= g.body.w / 2 + BULLET.radius &&
  y <= g.body.y && y >= g.body.y - g.body.h - BULLET.radius;

export const nearPlayer = (w: World, x: number, y: number, reach: number = PLAYER.interact): boolean =>
  Math.abs(w.player.body.x - x) <= reach && Math.abs(w.player.body.y - y) <= 60;
