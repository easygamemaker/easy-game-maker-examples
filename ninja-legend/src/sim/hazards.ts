// Hot path: mutates in place for per-frame speed.
import { HAZARD } from './tuning';
import { killPlayer, type World } from './world';

/** Lasers and fans: vertical lines that kill on touch while on. A roll goes through. */
export function stepHazards(w: World): void {
  const b = w.player.body;
  for (const h of w.hazards) {
    h.active = !w.hazardsOff && (w.stats.tick + h.phase) % (h.on + h.off) < h.on;
    const touches = Math.abs(b.x - h.x) < b.w / 2 + HAZARD.half && b.y > h.y && b.y - b.h < h.bottom;
    if (h.active && touches && w.hiddenIn < 0) killPlayer(w);
  }
}
