import { Text, type App, type Texture } from 'easy-game-maker';
import { RES } from '../view/screen';

export const FONT = 'Trebuchet MS, Arial, sans-serif';
export type Ctx = OffscreenCanvasRenderingContext2D;

/** Text drawn at the resolution of the canvas, so it stays sharp. The engine cuts the accents of capital letters. */
export function label(text: string, x: number, y: number, fontSize: number, color: string, align: CanvasTextAlign = 'left'): Text {
  const t = new Text({ text, x, y, fontSize: fontSize * RES, color, align, fontWeight: '700', fontFamily: FONT });
  t.anchorX = align === 'left' ? 0 : align === 'right' ? 1 : 0.5;
  t.scaleX = t.scaleY = 1 / RES;
  return t;
}

const ruler = new OffscreenCanvas(1, 1).getContext('2d');

export function widthOf(text: string, fontSize: number): number {
  if (!ruler) return text.length * fontSize * 0.6;
  ruler.font = `700 ${fontSize}px ${FONT}`;
  return ruler.measureText(text).width;
}

/** One picture of `w` by `h` units with everything `draw` puts in it. */
export function bake(app: App, name: string, w: number, h: number, draw: (ctx: Ctx) => void): Texture {
  const canvas = new OffscreenCanvas(Math.ceil(w * RES), Math.ceil(h * RES));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.scale(RES, RES);
  ctx.textBaseline = 'middle';
  draw(ctx);
  return app.renderer.uploadTexture(name, canvas.transferToImageBitmap());
}
