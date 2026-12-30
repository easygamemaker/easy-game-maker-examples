import { Sprite, Texture, type App } from 'easy-game-maker';

/** One drawing: page, place on the page, offset from the anchor on the stage and the second when it appears. */
type Cell = readonly [page: number, x: number, y: number, w: number, h: number, ox: number, oy: number, t: number];
export interface AnimData { readonly end: number; readonly loop: boolean; readonly density: number; readonly frames: readonly Cell[] }
export type FilmData = Readonly<Record<string, AnimData>>;

/** Index of the drawing that shows at a second of an animation. */
export function frameAt(anim: AnimData, seconds: number): number {
  const t = anim.loop ? ((seconds % anim.end) + anim.end) % anim.end : seconds;
  let i = anim.frames.length - 1;
  while (i > 0 && anim.frames[i]![7] > t) i--;
  return i;
}

/** The filmed movements of one character. */
export class Film {
  private constructor(private readonly data: FilmData, private readonly cells: ReadonlyMap<string, readonly Texture[]>, private readonly urls: readonly string[]) {}

  static async load(app: App, id: string, data: FilmData): Promise<Film> {
    const pages = 1 + Math.max(...Object.values(data).flatMap((a) => a.frames.map((f) => f[0])));
    const urls = Array.from({ length: pages }, (_, n) => `art/${id}-${n}.webp`);
    const sheets = await Promise.all(urls.map((url) => app.assets.loadImageFromUrl(url)));
    return new Film(data, new Map(Object.entries(data).map(([name, a]) => [name, a.frames.map(([p, x, y, w, h]) => Texture.region(sheets[p]!, x, y, w, h))])), urls);
  }

  /** Gives the memory back. The film cannot be shown after this. */
  release(app: App): void { for (const url of this.urls) app.renderer.releaseTexture(url); }

  /** How far under the anchor the middle of the last drawing of `name` is. */
  rest(name: string): number {
    const { density, frames } = this.data[name]!;
    const [, , , , h, , oy] = frames.at(-1)!;
    return oy + h / density / 2;
  }

  end(name: string): number { return this.data[name]!.end; }

  /** Shows the drawing of a second of `name`, with the anchor of the character at the place of the sprite. */
  show(sprite: Sprite, name: string, seconds: number): void {
    const anim = this.data[name]!;
    const i = frameAt(anim, seconds);
    const [, , , w, h, ox, oy] = anim.frames[i]!;
    sprite.texture = this.cells.get(name)![i]!;
    sprite.width = w / anim.density;
    sprite.height = h / anim.density;
    sprite.anchorX = -ox / sprite.width;
    sprite.anchorY = -oy / sprite.height;
  }
}
