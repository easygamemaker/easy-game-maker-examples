// Hot path: mutates in place for per-frame speed.
import { Group, Sprite, type Text } from 'easy-game-maker';
import type { Game } from '../game';
import type { NavKey } from '../input/nav';
import { RES } from '../view/screen';
import { bake, label, type Ctx } from './label';
import { nextIndex, type MenuItem } from './choices';

const LOOK = { idle: '#aebbe0', chosen: '#ffffff', locked: '#59648a' } as const;
/** Lowest place of an item. */
const FLOOR = 690;
const STROKE = { w: 460, h: 48 } as const;

/** A crimson brush stroke that thins out to the right, under the chosen item. */
function stroke(ctx: Ctx): void {
  const { w, h } = STROKE;
  ctx.fillStyle = '#c3142f';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.3);
  ctx.lineTo(w * 0.62, h * 0.08);
  ctx.lineTo(w, h * 0.3);
  ctx.lineTo(w * 0.7, h * 0.9);
  ctx.lineTo(8, h * 0.96);
  ctx.closePath();
  ctx.fill();
  // Dry bristles at the end of the stroke.
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 15; i++) {
    const y = h * (0.1 + (i / 15) * 0.85);
    const from = w * (0.5 + ((i * 37) % 23) / 60);
    ctx.fillRect(from, y, w - from, 0.8 + ((i * 13) % 5) * 0.45);
  }
}

interface Row { readonly name: Text; readonly value: Text; y: number }

/** A list of choices for keyboard, mouse, pad and touch. */
export class Menu extends Group {
  private items: readonly MenuItem[] = [];
  private rows: Row[] = [];
  private index = 0;
  private step = 50;
  private onBack: (() => void) | null = null;
  private readonly mark: Sprite;
  private since = 1;

  constructor(private readonly game: Game, private readonly left: number, private top: number, private readonly widest = 50, private readonly size = 28) {
    super();
    this.mark = new Sprite({ texture: bake(game.app, 'menu-stroke', STROKE.w, STROKE.h, stroke), x: left - 26, y: top, width: STROKE.w, height: STROKE.h });
    this.mark.anchorX = 0;
    this.mark.anchorY = 0.5;
  }

  /** `top` is where the first item goes. A long list comes closer together to fit the screen. */
  open(items: readonly MenuItem[], onBack: (() => void) | null = null, index = 0, top = this.top): void {
    this.top = top;
    this.step = Math.min(this.widest, (FLOOR - top) / Math.max(1, items.length - 1));
    for (const child of [...this.children]) this.remove(child);
    this.items = items;
    this.onBack = onBack;
    this.index = items[index]?.locked ? nextIndex(items, index, 1) : index;
    this.rows = items.map((item, i) => {
      const y = this.top + i * this.step;
      return { name: label(item.label, this.left, y, this.size, LOOK.idle), value: label('', this.left + STROKE.w - 60, y, this.size * 0.8, LOOK.idle, 'right'), y };
    });
    this.add(this.mark, ...this.rows.flatMap((r) => [r.name, r.value]));
    this.since = 0;
    this.mark.y = this.rows[this.index]?.y ?? this.top;
    this.paint();
  }

  /** Leaves this list as the escape key would. */
  back(): void {
    if (!this.onBack) return;
    this.game.sounds.play('ui_move', 0.6);
    this.onBack();
  }

  update(dt: number, keys: readonly NavKey[]): void {
    this.since += dt;
    this.point();
    const { items } = this;
    for (const key of keys) {
      if (key === 'up' || key === 'down') this.choose(nextIndex(items, this.index, key === 'up' ? -1 : 1));
      else if (key === 'left' || key === 'right') this.change(key === 'left' ? -1 : 1);
      else if (key === 'ok') this.act();
      else if (key === 'back') this.back();
      // The list may have just been replaced by another one.
      if (items !== this.items) break;
    }
    this.paint();
  }

  private at(spot: { x: number; y: number } | null): number {
    if (!spot || spot.x < this.left - 40 || spot.x > this.left + STROKE.w) return -1;
    const i = Math.round((spot.y - this.top) / this.step);
    return this.items[i] && !this.items[i].locked ? i : -1;
  }

  private point(): void {
    const { controls } = this.game;
    const over = this.at(controls.takeHover());
    if (over >= 0) this.choose(over);
    const click = controls.takeClick();
    const hit = this.at(click);
    if (hit < 0 || !click) return;
    this.choose(hit);
    // On an option, the left half of the value lowers it and the rest raises it.
    if (this.items[hit]!.change) this.change(click.x < this.left + STROKE.w - 130 && click.x > this.left + 150 ? -1 : 1);
    else this.act();
  }

  private choose(index: number): void {
    if (index === this.index) return;
    this.index = index;
    this.since = 0;
    this.game.sounds.play('ui_move', 0.5);
  }

  private change(by: -1 | 1): void {
    const item = this.items[this.index];
    if (!item?.change) return;
    item.change(by);
    this.game.sounds.play('ui_move', 0.6);
  }

  private act(): void {
    const item = this.items[this.index];
    if (!item?.act || item.locked) return;
    this.game.sounds.play('ui_ok', 0.7);
    item.act();
  }

  private paint(): void {
    const t = 1 - (1 - Math.min(1, this.since / 0.14)) ** 3;
    const row = this.rows[this.index];
    if (row) this.mark.y += (row.y - this.mark.y) * Math.max(0.35, t);
    this.mark.scaleX = 0.45 + 0.55 * t;
    this.rows.forEach((r, i) => {
      const item = this.items[i]!;
      const chosen = i === this.index;
      r.name.color = r.value.color = item.locked ? LOOK.locked : chosen ? LOOK.chosen : LOOK.idle;
      r.name.x = this.left + (chosen ? 10 * t : 0);
      const value = item.value?.() ?? '';
      r.value.text = item.change ? `‹ ${value} ›` : value;
      r.name.scaleX = r.name.scaleY = (chosen ? 1.06 : 1) / RES;
    });
  }
}
