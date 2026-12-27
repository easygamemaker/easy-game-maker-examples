// Hot path: mutates in place for per-frame speed.
import { Group, LineShape } from 'easy-game-maker';

const DROPS = 110;
const SLANT = -0.1;

interface Drop { readonly line: LineShape; x: number; y: number; readonly speed: number; readonly length: number }

/** Rain in front of the whole screen. Closer drops are longer and faster and move more with the camera. */
export class Rain extends Group {
  private readonly drops: Drop[] = [];
  private lastScroll = 0;

  constructor(private readonly w: number, private readonly h: number) {
    super();
    for (let i = 0; i < DROPS; i++) {
      const depth = (i % 10) / 10;
      const line = new LineShape({ x: 0, y: 0, x2: 0, y2: 0, stroke: '#a9c4ff', strokeWidth: 1 + depth });
      line.alpha = 0.1 + depth * 0.2;
      this.add(line);
      this.drops.push({ line, x: Math.random() * w, y: Math.random() * h, speed: 900 + depth * 700, length: 14 + depth * 30 });
    }
  }

  update(dt: number, scrollX: number): void {
    const moved = scrollX - this.lastScroll;
    this.lastScroll = scrollX;
    for (const d of this.drops) {
      d.y += d.speed * dt;
      d.x += d.speed * SLANT * dt - moved * (d.speed / 1200);
      if (d.y - d.length > this.h) d.y = -Math.random() * 80;
      d.x = ((d.x % this.w) + this.w) % this.w;
      d.line.x = d.x;
      d.line.y = d.y;
      d.line.x2 = d.x - d.length * SLANT;
      d.line.y2 = d.y - d.length;
    }
  }
}
