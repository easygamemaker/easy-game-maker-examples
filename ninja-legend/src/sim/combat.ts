// Hot path: mutates in place for per-frame speed.
import { isAway, strikeBoss, stunBoss } from './boss';
import { killGuard, shielded, touchesGuard } from './guard';
import { aimAngle, type Input } from './input';
import { makeNoise } from './noise';
import { blocksAt, lineClear } from './tiles';
import { breakLamp } from './tools';
import { BULLET, DOOR, GUARD, PLAYER, TICK } from './tuning';
import { emit, killPlayer, type World } from './world';

const chest = (w: World): [number, number] => [w.player.body.x, w.player.body.y - w.player.body.h * 0.55];

function inArc(w: World, x: number, y: number, pad = 0): boolean {
  const [cx, cy] = chest(w);
  const d = Math.hypot(x - cx, y - cy);
  if (d > PLAYER.slashReach + pad) return false;
  if (d < 24) return true;
  const off = Math.atan2(y - cy, x - cx) - w.player.slashAim;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= PLAYER.slashHalfAngle;
}

function startSlash(w: World, input: Input): void {
  const p = w.player;
  const angle = aimAngle(input);
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  p.slashAim = angle;
  p.slashLeft = PLAYER.slashTicks;
  p.slashWait = PLAYER.slashCooldown;
  p.rollLeft = 0;
  p.invulnerable = false;
  p.pose = 'slash';
  if (Math.abs(dx) > 0.1) p.face = dx > 0 ? 1 : -1;
  if (p.airSlash) {
    p.body.vx = dx * PLAYER.lunge;
    p.body.vy = dy * PLAYER.slashImpulse;
    p.airSlash = false;
  }
  w.hiddenIn = -1;
  const [x, y] = chest(w);
  emit(w, 'slash', x, y, angle);
  makeNoise(w, 'slash', p.body.x, p.body.y);
}

function hitGuards(w: World): void {
  const p = w.player;
  const [cx, cy] = chest(w);
  for (const g of w.guards) {
    const [x, y] = [g.body.x, g.body.y - g.body.h / 2];
    if (g.state === 'dead' || isAway(w, g) || !inArc(w, x, y, g.body.w / 2) || !lineClear(w.tiles, cx, cy, x, y)) continue;
    const answer = g.kind === 'boss' ? strikeBoss(w, g, Math.cos(p.slashAim) * GUARD.fling) : shielded(g, p.body.x, p.body.y) ? 'blocked' : 'hit';
    if (answer !== 'hit') {
      p.body.vx = -p.face * PLAYER.slashImpulse;
      p.slashLeft = 0;
      if (answer === 'blocked') emit(w, 'blocked', x, y);
      return;
    }
    if (g.kind !== 'boss') killGuard(w, g, Math.cos(p.slashAim) * GUARD.fling);
  }
}

function hitThings(w: World): void {
  for (const lamp of w.lamps) if (!lamp.broken && inArc(w, lamp.x, lamp.y)) breakLamp(w, lamp);
  for (const b of w.bullets) {
    if (b.mine || !inArc(w, b.x, b.y, 12)) continue;
    const speed = Math.hypot(b.vx, b.vy) * BULLET.deflect;
    b.vx = Math.cos(w.player.slashAim) * speed;
    b.vy = Math.sin(w.player.slashAim) * speed;
    b.mine = true;
    w.stats.deflected++;
    emit(w, 'deflect', b.x, b.y);
  }
  for (const d of w.tiles.doors) {
    const x = d.x + d.w / 2;
    if (d.open || !inArc(w, x, d.y + d.h / 2, 10)) continue;
    d.open = true;
    const side = x > w.player.body.x ? 1 : -1;
    emit(w, 'kick', x, d.y + d.h / 2, side);
    makeNoise(w, 'kick', x, d.y + d.h);
    for (const g of w.guards) {
      const past = (g.body.x - x) * side;
      if (past > 0 && past < DOOR.kickDepth && g.body.y > d.y && g.body.y <= d.y + d.h + 1) killGuard(w, g, side * 420);
    }
  }
}

export function stepSlash(w: World, input: Input): void {
  const p = w.player;
  if (p.slashWait > 0) p.slashWait--;
  const pressed = input.attack && !w.held.attack;
  if (pressed && p.slashWait === 0 && p.carrying < 0 && w.hookTo < 0) startSlash(w, input);
  if (p.slashLeft === 0) return;
  p.slashLeft--;
  // The lunge ends at running speed.
  if (p.slashLeft === 0) p.body.vx = Math.max(-PLAYER.run, Math.min(PLAYER.run, p.body.vx));
  hitThings(w);
  hitGuards(w);
}

function hitsPlayer(w: World, x: number, y: number): boolean {
  const b = w.player.body;
  return w.hiddenIn < 0 && Math.abs(x - b.x) <= b.w / 2 + BULLET.radius && y <= b.y && y >= b.y - b.h;
}

export function stepBullets(w: World): void {
  w.bullets = w.bullets.filter((b) => {
    // Two half steps, so a fast bullet does not jump over a thin door.
    for (let i = 0; i < 2; i++) {
      b.x += (b.vx * TICK) / 2;
      b.y += (b.vy * TICK) / 2;
      if (b.y < -200 || blocksAt(w.tiles, b.x, b.y)) return false;
      if (!b.mine && hitsPlayer(w, b.x, b.y) && !w.player.invulnerable) {
        killPlayer(w);
        return false;
      }
      const hit = b.mine ? w.guards.find((g) => !isAway(w, g) && touchesGuard(g, b.x, b.y)) : undefined;
      if (!hit) continue;
      if (hit.kind === 'boss') stunBoss(w, hit);
      else if (shielded(hit, b.x - b.vx, b.y)) emit(w, 'blocked', b.x, b.y);
      else killGuard(w, hit, Math.sign(b.vx) * 200);
      return false;
    }
    return true;
  });
}
