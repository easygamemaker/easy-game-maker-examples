import { Sprite, Texture, type Group } from 'easy-game-maker';
import rects from '../data/ui.json';

export type Piece = keyof typeof rects;

/** The pieces of the interface: title, words, buttons and star. */
export class Ui {
  private readonly pieces: ReadonlyMap<Piece, Texture>;
  constructor(sheet: Texture) {
    this.pieces = new Map(Object.entries(rects).map(([name, r]) => { const [x, y, w, h] = r as [number, number, number, number]; return [name as Piece, Texture.region(sheet, x, y, w, h)]; }));
  }

  /** Changes the piece of a sprite and keeps its proportion. */
  set(sprite: Sprite, name: Piece, height: number): void {
    const texture = this.pieces.get(name)!;
    sprite.texture = texture;
    sprite.height = height;
    sprite.width = (height * texture.width) / texture.height;
  }

  add(into: Group, name: Piece, x: number, y: number, height: number): Sprite {
    const s = new Sprite({ x, y });
    this.set(s, name, height);
    into.add(s);
    return s;
  }
}

/** A round button: it grows under the pointer and answers a press inside its circle. */
export class Button {
  readonly sprite: Sprite;
  private grow = 0;
  private over = false;

  constructor(ui: Ui, into: Group, name: Piece, private x: number, private readonly y: number, private readonly size: number, readonly act: () => void) {
    this.sprite = ui.add(into, name, x, y, size);
  }

  /** Moves the button along its line. */
  slide(x: number): void { this.x = this.sprite.x = x; }
  set visible(on: boolean) { this.sprite.visible = on; }
  hit(x: number, y: number): boolean { return this.sprite.visible && Math.hypot(x - this.x, y - this.y) < this.size * 0.56; }
  hover(x: number, y: number): void { this.over = this.hit(x, y); }
  update(dt: number, pulse = 0): void {
    this.grow += ((this.over ? 0.12 : 0) - this.grow) * Math.min(1, dt * 14);
    this.sprite.scaleX = this.sprite.scaleY = 1 + this.grow + pulse;
  }
}
