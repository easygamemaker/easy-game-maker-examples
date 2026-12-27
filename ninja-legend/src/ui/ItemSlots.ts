// Hot path: mutates in place for per-frame speed.
import { Group, Sprite, type App, type Text } from 'easy-game-maker';
import type { World } from '../sim/world';
import type { Art } from '../view/art';
import { bake, label, type Ctx } from './label';

const SIZE = 74;
const GAP = 12;
const FULL = 1;
const REST = 0.8;

const frame = (edge: string, width: number) => (ctx: Ctx): void => {
  ctx.fillStyle = '#26305ce0';
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.roundRect(2, 2, SIZE - 4, SIZE - 4, 12);
  ctx.fill();
  ctx.stroke();
};

interface Slot { readonly kind: 'dart' | 'bomb'; readonly back: Sprite; readonly edge: Sprite; readonly icon: Sprite; readonly count: Text; before: number; pop: number; scale: number }

/** The two tools as pictures, with how many are left. The one in hand is larger and has a golden edge. */
export class ItemSlots extends Group {
  private readonly slots: readonly Slot[];

  constructor(app: App, art: Art, x: number, y: number) {
    super();
    const quiet = bake(app, 'slot-quiet', SIZE, SIZE, frame('#6f7db0', 2));
    const gold = bake(app, 'slot-gold', SIZE, SIZE, frame('#ffcf6b', 3.5));
    this.slots = (['dart', 'bomb'] as const).map((kind, i) => {
      const at = { x: x + SIZE / 2 + i * (SIZE + GAP), y: y + SIZE / 2, width: SIZE, height: SIZE };
      const icon = art.sprite(`item-${kind}`, at.x, at.y);
      icon.rotation = kind === 'dart' ? -0.7 : 0;
      const slot = { kind, back: new Sprite({ ...at, texture: quiet }), edge: new Sprite({ ...at, texture: gold }), icon, count: label('', at.x + SIZE / 2 - 6, at.y + SIZE / 2 - 11, 22, '#ffffff', 'right'), before: -1, pop: 0, scale: REST };
      this.add(slot.back, slot.edge, slot.icon, slot.count);
      return slot;
    });
  }

  sync(w: World, dt: number): void {
    for (const s of this.slots) {
      const left = s.kind === 'dart' ? w.darts : w.bombs;
      const chosen = w.item === s.kind;
      if (s.before !== left && s.before >= 0) s.pop = 1;
      s.before = left;
      s.pop = Math.max(0, s.pop - dt * 5);
      s.scale += ((chosen ? FULL : REST) - s.scale) * Math.min(1, dt * 18);
      const size = s.scale * (1 + s.pop * 0.25);
      s.edge.visible = chosen;
      s.back.visible = !chosen;
      for (const part of [s.back, s.edge]) part.scaleX = part.scaleY = size;
      s.icon.scaleX = s.icon.scaleY = size * (s.kind === 'dart' ? 0.62 : 0.9);
      s.icon.alpha = left === 0 ? 0.25 : chosen ? 1 : 0.7;
      s.count.text = String(left);
      s.count.color = left === 0 ? '#ff5a6e' : '#ffffff';
    }
  }
}
