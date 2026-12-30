import { Group, RectShape } from 'easy-game-maker';
import { REST } from '../sim/tuning';
import type { Vec } from '../sim/sling';

/** Where the rubber is tied on each arm. */
const TIES = { back: { x: REST.x + 66, y: REST.y + 4 }, front: { x: REST.x - 66, y: REST.y - 6 } } as const;
const COLOURS = { back: ['#6d1f16', '#8f2c20'], front: ['#8e2a1d', '#d2503a'] } as const;
/** After the shot the rubber trembles and stops. */
const TREMBLE = { reach: 26, speed: 46, fade: 7 } as const;

/** One of the two rubber bands, thinner the more it is pulled. */
export class Band extends Group {
  private readonly parts: readonly RectShape[];
  private free = 9;

  constructor(private readonly side: 'back' | 'front') {
    super();
    this.parts = COLOURS[side].map((fill) => new RectShape({ x: 0, y: 0, width: 10, height: 10, fill }));
    for (const p of this.parts) this.add(p);
  }

  release(): void { this.free = 0; }

  /** `to` is where the fruit holds the band, or null when the slingshot is empty. */
  update(to: Vec | null, dt: number): void {
    this.free += dt;
    const from = TIES[this.side];
    const wave = Math.exp(-this.free * TREMBLE.fade) * Math.cos(this.free * TREMBLE.speed) * TREMBLE.reach;
    const end = to ?? { x: REST.x + wave, y: REST.y + 6 + wave * 0.3 };
    const length = Math.max(1, Math.hypot(end.x - from.x, end.y - from.y));
    const thick = Math.max(8, 17 - length * 0.04);
    this.parts.forEach((p, i) => {
      p.x = (from.x + end.x) / 2;
      p.y = (from.y + end.y) / 2 - i * 2;
      p.width = length + 6;
      p.height = i ? thick * 0.5 : thick;
      p.rotation = Math.atan2(end.y - from.y, end.x - from.x);
    });
  }
}
