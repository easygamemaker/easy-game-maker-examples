// Hot path: mutates in place for per-frame speed.
import { createBody, fits, moveBody, type Body } from './body';
import type { Input } from './input';
import { isSolid, type Tiles } from './tiles';
import { BODY, PLAYER, TICK, TILE } from './tuning';

export type Pose = 'idle' | 'run' | 'crouch' | 'sneak' | 'jump' | 'fall' | 'wall' | 'roll' | 'slash' | 'hook' | 'hidden' | 'dead';

export interface Player {
  body: Body;
  face: -1 | 1;
  pose: Pose;
  /** Side of the wall being held, 0 for none. */
  wall: -1 | 0 | 1;
  coyote: number;
  buffer: number;
  wallLock: number;
  rollLeft: number;
  rollWait: number;
  invulnerable: boolean;
  slashLeft: number;
  slashWait: number;
  slashAim: number;
  /** The slash pushes the body once per time in the air. */
  airSlash: boolean;
  jumpHeld: boolean;
  rollHeld: boolean;
  carrying: number;
  /** Speed of the last landing in this tick, 0 when there was none. */
  landed: number;
}

export function createPlayer(x: number, y: number): Player {
  return {
    body: { ...createBody(x, y, PLAYER.w, PLAYER.h), ground: true },
    face: 1, pose: 'idle', wall: 0, coyote: 0, buffer: 0, wallLock: 0,
    rollLeft: 0, rollWait: 0, invulnerable: false,
    slashLeft: 0, slashWait: 0, slashAim: 0, airSlash: true,
    jumpHeld: false, rollHeld: false, carrying: -1, landed: 0,
  };
}

const approach = (v: number, to: number, by: number): number =>
  v < to ? Math.min(to, v + by) : Math.max(to, v - by);

function wallSide(b: Body, t: Tiles): -1 | 0 | 1 {
  const mid = Math.floor((b.y - b.h / 2) / TILE);
  const feet = Math.floor((b.y - 4) / TILE);
  for (const side of [-1, 1] as const) {
    const col = Math.floor((b.x + side * (b.w / 2 + 2)) / TILE);
    if (isSolid(t, col, mid) && isSolid(t, col, feet)) return side;
  }
  return 0;
}

function resize(p: Player, t: Tiles, low: boolean): void {
  if (low) p.body.h = PLAYER.crouchH;
  else if (p.body.h !== PLAYER.h && fits(p.body, t, PLAYER.h)) p.body.h = PLAYER.h;
}

function startRoll(p: Player, input: Input): void {
  const pressed = input.roll && !p.rollHeld;
  p.rollHeld = input.roll;
  if (p.rollWait > 0) p.rollWait--;
  if (!pressed || p.rollWait > 0 || !p.body.ground || p.carrying >= 0) return;
  if (input.moveX !== 0) p.face = input.moveX;
  p.rollLeft = PLAYER.rollTicks;
  p.rollWait = PLAYER.rollTicks + PLAYER.rollCooldown;
}

function horizontal(p: Player, input: Input, low: boolean): void {
  const b = p.body;
  if (p.rollLeft > 0) {
    b.vx = p.face * PLAYER.roll;
    return;
  }
  // Nothing brakes the lunge of a slash.
  if (p.slashLeft > 0 && Math.abs(b.vx) > PLAYER.run) return;
  if (p.wallLock > 0) {
    p.wallLock--;
    return;
  }
  const top = p.carrying >= 0 ? PLAYER.carry : low && b.ground ? PLAYER.crouch : PLAYER.run;
  const rate = (b.ground ? PLAYER.accel : PLAYER.airAccel) * TICK;
  // Speed above the top one (a slash, a hook) only decays slowly in the air.
  const fast = Math.abs(b.vx) > top && Math.sign(b.vx) === input.moveX && !b.ground;
  b.vx = approach(b.vx, input.moveX * top, fast ? rate * 0.25 : rate);
  if (input.moveX !== 0 && p.slashLeft === 0) p.face = input.moveX;
}

function jump(p: Player, input: Input): boolean {
  const b = p.body;
  const pressed = input.jump && !p.jumpHeld;
  const released = !input.jump && p.jumpHeld;
  p.jumpHeld = input.jump;
  p.buffer = pressed ? PLAYER.buffer : Math.max(0, p.buffer - 1);
  if (released && b.vy < 0 && p.slashLeft === 0) b.vy *= PLAYER.jumpCut;
  if (p.buffer === 0) return false;
  if (input.down && b.ground) {
    p.buffer = 0;
    return true;
  }
  if (p.coyote > 0) {
    b.vy = -PLAYER.jump;
    b.ground = false;
    p.coyote = 0;
    p.buffer = 0;
    p.rollLeft = 0;
  } else if (p.wall !== 0) {
    b.vy = -PLAYER.wallJumpY;
    // Pushing against the wall hops up along it; otherwise the jump leaves the wall for good.
    const climb = input.moveX === p.wall;
    b.vx = -p.wall * (climb ? PLAYER.climbX : PLAYER.wallJumpX);
    if (!climb) p.face = p.wall === 1 ? -1 : 1;
    p.wallLock = climb ? PLAYER.climbLock : PLAYER.wallLock;
    p.wall = 0;
    p.buffer = 0;
  }
  return false;
}

function choosePose(p: Player, input: Input): Pose {
  const b = p.body;
  if (p.slashLeft > 0) return 'slash';
  if (p.rollLeft > 0) return 'roll';
  if (b.ground) {
    const moving = Math.abs(b.vx) > 20;
    if (b.h === PLAYER.crouchH) return moving && input.moveX !== 0 ? 'sneak' : 'crouch';
    return moving ? 'run' : 'idle';
  }
  if (p.wall !== 0 && b.vy >= 0) return 'wall';
  return b.vy < 0 ? 'jump' : 'fall';
}

/** One tick of running, jumping, wall moves, crouching and rolling. */
export function stepPlayerMovement(p: Player, input: Input, t: Tiles): void {
  const b = p.body;
  startRoll(p, input);
  resize(p, t, input.down || p.rollLeft > 0);
  const low = b.h === PLAYER.crouchH;
  p.coyote = b.ground ? PLAYER.coyote : Math.max(0, p.coyote - 1);
  horizontal(p, input, low);
  const drop = jump(p, input);

  const slashing = p.slashLeft > 0;
  if (!slashing) b.vy = Math.min(BODY.maxFall, b.vy + BODY.gravity * TICK);
  if (p.wall !== 0 && b.vy > PLAYER.wallSlide) b.vy = PLAYER.wallSlide;

  const fallSpeed = b.vy;
  const wasGround = b.ground;
  moveBody(b, t, drop || (input.down && !wasGround));
  p.landed = b.ground && !wasGround ? fallSpeed : 0;
  if (b.ground) p.airSlash = true;

  const side = b.ground || p.wallLock > 0 ? 0 : wallSide(b, t);
  p.wall = side !== 0 && (input.moveX === side || p.wall === side) && input.moveX !== -side ? side : 0;
  if (p.wall !== 0) p.face = p.wall;
  if (p.rollLeft > 0) p.rollLeft--;
  p.invulnerable = p.rollLeft > 0;
  p.pose = choosePose(p, input);
}
