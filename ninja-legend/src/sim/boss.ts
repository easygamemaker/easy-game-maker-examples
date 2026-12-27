// Hot path: mutates in place for per-frame speed.
import { floorAhead, killGuard, raiseAlarm, sideOf, walkTo, type Guard } from './guard';
import { blocksAt } from './tiles';
import { BOSS, GUARD, TILE } from './tuning';
import { eyeOf } from './vision';
import { emit, killPlayer, type World } from './world';

type Move = 'dash' | 'throw' | 'ambush';
/** Why he can be cut. */
export type Opening = keyof typeof BOSS.open;

/** What the master has besides what every guard has. He is one of the guards, so he sees, hears and searches like them. */
export interface Boss {
  lives: number;
  /** Ticks until he shows up again, 0 while he is there. */
  away: number;
  /** How he comes back: behind the player, far away to go on fighting, or far away without knowing where the player is. */
  returns: 'behind' | 'far' | 'lost';
  /** Ticks left of the lunge. */
  dash: number;
  /** Where the lunge ends. */
  goal: number;
  move: Move;
  opening: Opening;
  /** Attacks made so far, which decide the next one. */
  turn: number;
  /** Ticks since he fell. */
  fallen: number;
}

export function createBoss(guards: readonly Guard[]): Boss | null {
  const master = guards.find((g) => g.kind === 'boss');
  if (!master) return null;
  // He waits for her where he stands, looking at the city.
  master.wait = BOSS.still;
  return { lives: BOSS.lives, away: 0, returns: 'lost', dash: 0, goal: 0, move: 'dash', opening: 'dash', turn: 0, fallen: 0 };
}

export const isAway = (w: World, g: Guard): boolean => g.kind === 'boss' && w.boss !== null && w.boss.away > 0;

/** Which attack comes next. Each life lost adds one to the list. */
const NEXT: Readonly<Record<number, readonly Move[]>> = { 3: ['dash'], 2: ['throw', 'dash'], 1: ['ambush', 'throw', 'ambush', 'dash'] };

function vanish(w: World, g: Guard, boss: Boss, ticks: number, returns: Boss['returns']): void {
  boss.away = ticks;
  boss.returns = returns;
  boss.dash = 0;
  g.windup = g.recover = 0;
  g.body.vx = 0;
  emit(w, 'vanish', g.body.x, g.body.y - 34);
}

/** A place with floor and without walls, as close to `x` as it can be. */
function standing(w: World, g: Guard, x: number): number {
  const last = (w.tiles.cols - 1.5) * TILE;
  const inside = Math.max(1.5 * TILE, Math.min(last, x));
  return [0, 1, -1, 2, -2, 3, -3].map((n) => inside + n * TILE)
    .find((at) => at >= 1.5 * TILE && at <= last && !blocksAt(w.tiles, at, g.body.y - 10) && !blocksAt(w.tiles, at, g.body.y - 50) && blocksAt(w.tiles, at, g.body.y + 4)) ?? g.body.x;
}

/** Behind the player, or ahead when there is no room behind: never so close that nobody could answer. */
function ambushSpot(w: World, g: Guard): number {
  const { body, face } = w.player;
  const [behind, ahead] = [-face, face].map((side) => standing(w, g, body.x + side * BOSS.behind));
  return Math.abs(behind! - body.x) >= BOSS.room ? behind! : ahead!;
}

function comeBack(w: World, g: Guard, boss: Boss): void {
  const p = w.player.body;
  if (boss.returns === 'behind') {
    g.body.x = ambushSpot(w, g);
    g.face = sideOf(g.body.x, p.x);
    ready(w, g, boss, 'dash', BOSS.windup.ambush);
  } else {
    // The far end of his round. Who was not seen finds him turned to the wall, with time to hide.
    const left = Math.abs(p.x - g.from) > Math.abs(p.x - g.to);
    g.body.x = left ? g.from : g.to;
    g.lost = 0;
    if (boss.returns === 'far') {
      g.face = left ? 1 : -1;
      g.target = p.x;
      g.wait = BOSS.rest;
    } else {
      g.face = left ? -1 : 1;
      g.state = 'patrol';
      g.seen = 0;
      g.wait = GUARD.waitTicks;
    }
  }
  g.body.vy = 0;
  emit(w, 'appear', g.body.x, g.body.y - 34);
}

/** Counts the time he is gone. True while nobody can see him. */
export function stepAway(w: World, g: Guard): boolean {
  const { boss } = w;
  if (g.kind !== 'boss' || !boss || boss.away === 0) return false;
  if (--boss.away > 0) return true;
  comeBack(w, g, boss);
  return false;
}

function ready(w: World, g: Guard, boss: Boss, move: Move, ticks: number): void {
  boss.move = move;
  g.windup = ticks;
  emit(w, 'draw', g.body.x, g.body.y - 40, g.face);
}

function throwBlades(w: World, g: Guard): void {
  const [x, y] = eyeOf(g);
  const p = w.player.body;
  const middle = Math.atan2(p.y - p.h * 0.55 - y, p.x - x);
  for (let i = 0; i < BOSS.blades; i++) {
    const angle = middle + (i - (BOSS.blades - 1) / 2) * BOSS.spread;
    w.bullets.push({ x: x + Math.cos(angle) * 26, y: y + Math.sin(angle) * 26, vx: Math.cos(angle) * BOSS.blade, vy: Math.sin(angle) * BOSS.blade, mine: false });
  }
  emit(w, 'throw', x, y, middle);
}

function release(w: World, g: Guard, boss: Boss): void {
  if (boss.move === 'throw') {
    throwBlades(w, g);
    open(g, boss, 'throw');
    return;
  }
  boss.dash = BOSS.dashTicks;
  boss.goal = w.player.body.x + g.face * BOSS.past;
  emit(w, 'swing', g.body.x, g.body.y - 40, g.face);
}

function lunge(w: World, g: Guard, boss: Boss): void {
  const p = w.player.body;
  boss.dash--;
  g.body.vx = g.face * BOSS.dash;
  if (w.hiddenIn < 0 && Math.abs(p.x - g.body.x) < BOSS.touch && Math.abs(p.y - g.body.y) < GUARD.level) killPlayer(w);
  const done = (g.body.x - boss.goal) * g.face >= 0 || g.body.touch === g.face || !floorAhead(w, g, g.face);
  if (!done && boss.dash > 0) return;
  open(g, boss, 'dash');
}

/** One tick of the fight. False when he does not know where the player is, and then he searches like any guard. */
export function duel(w: World, g: Guard, sees: boolean): boolean {
  const { boss } = w;
  if (!boss) return false;
  if (boss.dash > 0) {
    lunge(w, g, boss);
    return true;
  }
  if (g.windup > 0) {
    if (--g.windup === 0) release(w, g, boss);
    return true;
  }
  if (g.recover > 0) {
    if (--g.recover === 0) g.wait = BOSS.rest;
    return true;
  }
  if (!sees) return false;
  g.target = w.player.body.x;
  g.lost = 0;
  g.face = sideOf(g.body.x, g.target);
  if (g.wait > 0) {
    g.wait--;
    return true;
  }
  const list = NEXT[boss.lives] ?? ['dash'];
  // A lunge does not reach who stands above or below him, and the blades do.
  const apart = w.player.body.ground && Math.abs(w.player.body.y - g.body.y) >= GUARD.level;
  const move = apart ? 'throw' : list[boss.turn % list.length]!;
  if (move !== 'ambush' && Math.abs(g.target - g.body.x) > BOSS.near) {
    walkTo(w, g, g.target, BOSS.walk);
    return true;
  }
  boss.turn++;
  if (move === 'ambush') vanish(w, g, boss, BOSS.blink, 'behind');
  else ready(w, g, boss, move, BOSS.windup[move]);
  return true;
}

/** Leaves him open for a while. */
function open(g: Guard, boss: Boss, why: Opening): void {
  boss.opening = why;
  boss.dash = 0;
  g.windup = 0;
  g.recover = BOSS.open[why];
  g.body.vx = 0;
}

/** One of his own blades came back. */
export function stunBoss(w: World, g: Guard): void {
  if (!w.boss) return;
  open(g, w.boss, 'stun');
  emit(w, 'parry', g.body.x, g.body.y - 44);
}

/** A cut reached him: what came of it. */
export function strikeBoss(w: World, g: Guard, push: number): 'hit' | 'blocked' | 'parry' {
  const { boss } = w;
  if (!boss) return 'hit';
  // Up close there is no time between the start of the attack and its end, so the last moment before it also counts.
  if (boss.dash > 0 || (g.windup > 0 && g.windup <= BOSS.answer)) {
    open(g, boss, 'parry');
    emit(w, 'parry', g.body.x, g.body.y - 44);
    return 'parry';
  }
  if (g.recover === 0) {
    if (g.state === 'alert') return 'blocked';
    // Only who comes from behind takes him by surprise.
    if (sideOf(g.body.x, w.player.body.x) === g.face) {
      raiseAlarm(w, g);
      return 'blocked';
    }
  }
  boss.lives--;
  if (boss.lives === 0) {
    killGuard(w, g, push);
    // He falls to his knees where he is, instead of flying away.
    g.body.vx = g.body.vy = 0;
    w.bullets = [];
    return 'hit';
  }
  boss.turn = 0;
  emit(w, 'wound', g.body.x, g.body.y - 40, push);
  const fought = g.state === 'alert';
  vanish(w, g, boss, BOSS.vanish, fought ? 'far' : 'lost');
  if (!fought) w.alarm = 0;
  w.bullets = [];
  return 'hit';
}

/** The duel has no door to leave by: it is won when the master stays on the floor. */
export function stepDuel(w: World): void {
  const { boss } = w;
  if (!boss || w.status !== 'play' || !w.guards.every((g) => g.state === 'dead')) return;
  if (++boss.fallen >= BOSS.fallTicks) w.status = 'won';
}
