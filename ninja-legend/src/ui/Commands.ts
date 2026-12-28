import { Group, Sprite, type App, type Texture } from 'easy-game-maker';
import { bindingsTag, type Bindings } from '../input/bindings';
import type { Device } from '../input/device';
import { COMMANDS, keyFor } from '../input/prompts';
import { VIEW } from '../view/screen';
import { bake, FONT, widthOf, type Ctx } from './label';

const SIZE = 16;
const PAD = 9;
const HEIGHT = 26;
const STRIP = 45;
const MARGIN = 20;
const MAX_GAP = 40;
export const LOOK = { quiet: '#b7c0dc', bright: '#ffd98a', ink: '#12162a', text: '#dfe6ff', back: 'rgba(5, 6, 11, 0.72)' } as const;

export const capWidth = (text: string): number => Math.max(HEIGHT, widthOf(text, SIZE) + PAD * 2);

/** A key as it looks on the keyboard or on the pad, centred on `y`. Returns its width. */
export function keycap(ctx: Ctx, text: string, x: number, y: number, fill: string): number {
  const width = capWidth(text);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y - HEIGHT / 2, width, HEIGHT, 6);
  ctx.fill();
  ctx.fillStyle = LOOK.ink;
  ctx.textAlign = 'center';
  ctx.font = `700 ${/[✕○□△]/.test(text) ? SIZE * 1.4 : SIZE}px ${FONT}`;
  ctx.fillText(text, x + width / 2, y + 1);
  return width;
}

export function write(ctx: Ctx, text: string, x: number, y: number, size: number): void {
  ctx.fillStyle = LOOK.text;
  ctx.textAlign = 'left';
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillText(text, x, y + 1);
}

function strip(ctx: Ctx, device: Device, bindings: Bindings): void {
  ctx.fillStyle = LOOK.back;
  ctx.fillRect(0, 0, VIEW.w, STRIP);
  const items = COMMANDS.map((c) => {
    const keys = keyFor(c.id, device, bindings);
    return { keys, name: c.label, width: keys.reduce((sum, k) => sum + capWidth(k) + 4, 4) + widthOf(c.label, SIZE) };
  });
  const total = items.reduce((sum, i) => sum + i.width, 0);
  const gap = Math.min(MAX_GAP, (VIEW.w - MARGIN * 2 - total) / (items.length - 1));
  const middle = STRIP / 2;
  items.reduce((x, item) => {
    const after = item.keys.reduce((at, k) => at + keycap(ctx, k, at, middle, LOOK.quiet) + 4, x);
    write(ctx, item.name, after + 4, middle, SIZE);
    return x + item.width + gap;
  }, (VIEW.w - total - gap * (items.length - 1)) / 2);
}

/**
 * Every command of the game at the foot of the screen, with the keys of the device in use, and over it
 * what `use` does right here. It only shows when the player asks for it. Each is one picture, drawn once: dozens of texts would cost a draw call each.
 */
export class Commands extends Group {
  private readonly pictures = new Map<string, Texture>();
  private drawn: Bindings | null = null;
  private readonly bar = new Sprite({ x: 0, y: VIEW.h - STRIP, width: VIEW.w, height: STRIP });
  private readonly hint = new Sprite({ x: VIEW.w / 2, y: 606, width: 260, height: 46 });

  constructor(private readonly app: App) {
    super();
    this.bar.anchorX = this.bar.anchorY = this.hint.anchorY = 0;
    this.hint.anchorX = 0.5;
    this.add(this.bar, this.hint);
  }

  private picture(name: string, w: number, h: number, draw: (ctx: Ctx) => void): Texture {
    const known = this.pictures.get(name);
    if (known) return known;
    const made = bake(this.app, `commands-${name}-${bindingsTag(this.drawn!)}`, w, h, draw);
    this.pictures.set(name, made);
    return made;
  }

  sync(device: Device, bindings: Bindings, action: string, asked: boolean): void {
    // On touch the buttons carry their own names.
    this.visible = asked && device !== 'touch';
    if (!this.visible) return;
    if (bindings !== this.drawn) this.pictures.clear();
    this.drawn = bindings;
    this.bar.texture = this.picture(device, VIEW.w, STRIP, (ctx) => strip(ctx, device, bindings));
    this.hint.visible = action !== '';
    if (!action) return;
    const key = keyFor('use', device, bindings)[0]!;
    this.hint.texture = this.picture(`${device}-${action}`, 260, 46, (ctx) => {
      const width = capWidth(key) + 12 + widthOf(action, 20);
      ctx.fillStyle = LOOK.back;
      ctx.beginPath();
      ctx.roundRect(130 - width / 2 - 18, 0, width + 36, 46, 10);
      ctx.fill();
      const cap = keycap(ctx, key, 130 - width / 2, 23, LOOK.bright);
      write(ctx, action, 130 - width / 2 + cap + 12, 23, 20);
    });
  }
}
