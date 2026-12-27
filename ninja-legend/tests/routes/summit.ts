import type { Input } from '../../src/sim/input';
import { quantizeAim } from '../../src/sim/input';
import type { World } from '../../src/sim/world';
import { jumpTo, script, walk, type Policy, type Route } from '../pilot';

const master = (w: World) => w.guards[0]!;
const chest = (w: World): number => w.player.body.y - w.player.body.h * 0.55;
const aimAt = (w: World, x: number, y: number): number => quantizeAim(Math.atan2(y - chest(w), x - w.player.body.x));
const cut = (w: World): Partial<Input> => ({ attack: w.player.slashWait === 0 && w.stats.tick % 2 === 0, aim: aimAt(w, master(w).body.x, master(w).body.y - 40) });
const side = (from: number, to: number): -1 | 1 => (to > from ? 1 : -1);

/** Goes up for the scroll, and then hides until his back is turned, three times. */
const shadow = (): Policy => {
  const start = script(walk(12), jumpTo(16, 8), jumpTo(22, 5), walk(22));
  return (w, t) => {
    if (!w.stats.scroll) return start(w, t);
    const g = master(w);
    if (g.state === 'dead') return {};
    const p = w.player.body;
    const gap = Math.abs(g.body.x - p.x);
    const away = w.boss!.away > 0;
    const turned = !away && side(p.x, g.body.x) === g.face;
    if (w.hiddenIn >= 0) return turned && gap > 50 && gap < 330 ? { use: t % 2 === 0 } : {};
    if (turned && gap < 420) return gap < 80 ? cut(w) : { moveX: side(p.x, g.body.x), down: gap < 260 };
    const spot = [...w.spots].sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]!;
    const off = spot.x - p.x;
    return Math.abs(off) > 8 ? { moveX: side(0, off) } : { use: p.ground && t % 2 === 0 };
  };
};

/** Fights him face to face: stops each lunge, sends the blades back and cuts him when he is open. */
const blade = (): Policy => (w) => {
  const g = master(w);
  if (g.state === 'dead') return {};
  const p = w.player.body;
  const gap = Math.abs(g.body.x - p.x);
  const dir = side(p.x, g.body.x);
  const near = w.bullets.find((b) => !b.mine && Math.hypot(b.x - p.x, b.y - chest(w)) < 95);
  if (near) return cut(w);
  if (w.boss!.away > 0) return {};
  if (w.boss!.dash > 0) return gap < 125 ? cut(w) : {};
  if (g.recover > 0 || g.state !== 'alert') return gap < 85 ? cut(w) : { moveX: dir };
  return gap > 300 ? { moveX: dir } : {};
};

export const SUMMIT: Readonly<Record<string, Route>> = { 'summit-1': { shadow, blade } };
