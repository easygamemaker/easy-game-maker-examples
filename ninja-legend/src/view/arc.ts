import type { App, Texture } from 'easy-game-maker';

const [W, H] = [720, 260];
type Ctx = OffscreenCanvasRenderingContext2D;
type Point = readonly [number, number];

/** Outer and inner edges of the sickle: a long thin tail behind the body that hooks down in front of it. */
const OUTER: readonly Point[] = [[10, 212], [170, 150], [380, 26], [560, 30], [664, 40], [712, 120], [610, 226]];
const INNER: readonly Point[] = [[610, 226], [660, 140], [630, 96], [556, 92], [420, 84], [220, 176], [10, 212]];

/** A point of a chain of two cubic curves, `t` from 0 to 1. */
function along(p: readonly Point[], t: number): Point {
  const second = t > 0.5;
  const k = second ? t * 2 - 1 : t * 2;
  const [a, b, c, d] = p.slice(second ? 3 : 0, second ? 7 : 4) as [Point, Point, Point, Point];
  const m = 1 - k;
  const mix = (i: 0 | 1): number => m ** 3 * a[i] + 3 * m * m * k * b[i] + 3 * m * k * k * c[i] + k ** 3 * d[i];
  return [mix(0), mix(1)];
}

/** The sickle between two moments of the swing. `thin` narrows it towards its outer edge. */
function sickle(ctx: Ctx, from: number, to: number, thin: number): void {
  const steps = 60;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) ctx.lineTo(...along(OUTER, from + ((to - from) * i) / steps));
  for (let i = steps; i >= 0; i--) {
    const t = from + ((to - from) * i) / steps;
    const [ox, oy] = along(OUTER, t);
    const [ix, iy] = along(INNER, 1 - t);
    ctx.lineTo(ox + (ix - ox) * thin, oy + (iy - oy) * thin);
  }
  ctx.closePath();
  ctx.fill();
}

/** Thin strokes that follow the swing, which is what stays of the light at the end. */
function streaks(ctx: Ctx, count: number, from: number, alpha: number): void {
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const depth = 0.1 + (i / count) * 1.25;
    const start = from + (((i * 37) % 11) / 11) * 0.3;
    const end = Math.min(1, start + 0.28 + (((i * 53) % 7) / 7) * 0.4);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#7df4ff' : '#22cfff';
    ctx.lineWidth = 4.5 - (i % 4);
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const t = start + ((end - start) * k) / 24;
      const [ox, oy] = along(OUTER, t);
      const [ix, iy] = along(INNER, 1 - t);
      ctx.lineTo(ox + (ix - ox) * depth, oy + (iy - oy) * depth);
    }
    ctx.stroke();
  }
}

const STAGES: readonly ((ctx: Ctx) => void)[] = [
  (ctx) => body(ctx, 0, 0.6, 1),
  (ctx) => { body(ctx, 0, 1, 1); streaks(ctx, 5, 0.1, 0.8); },
  (ctx) => { body(ctx, 0.42, 1, 0.55); streaks(ctx, 11, 0.02, 0.9); },
  (ctx) => streaks(ctx, 13, 0.25, 0.75),
];

function body(ctx: Ctx, from: number, to: number, thick: number): void {
  ctx.shadowColor = '#19c8ff';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#25d4ff';
  sickle(ctx, from, to, thick);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#b4f7ff';
  sickle(ctx, from, to, thick * 0.7);
  ctx.fillStyle = '#ffffff';
  sickle(ctx, from, to, thick * 0.4);
}

/** A torn star of fire along the blow. `size` is how far its long points reach, 0 to 1. */
function flame(ctx: Ctx, seed: number, size: number): void {
  const [cx, cy] = [W / 2, H / 2];
  const points = 26;
  const star = (color: string, scale: number): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const noise = 0.55 + (((i * 7 + seed * 5) * 13) % 17) / 17;
      const reach = i % 2 ? 0.32 : noise;
      // Long ahead of the blow, short behind it and to the sides.
      const rx = (Math.cos(a) > 0 ? 330 : 190) * reach * size * scale;
      const ry = 118 * Math.min(1, reach) * scale * (0.7 + size * 0.3);
      ctx.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.shadowColor = '#ff4a12';
  ctx.shadowBlur = 24;
  star('#ff4d16', 1);
  ctx.shadowBlur = 0;
  star('#ff9a1f', 0.76);
  star('#ffe066', 0.52);
  star('#ffffff', 0.28);
}

const FLAMES: readonly ((ctx: Ctx) => void)[] = [
  (ctx) => flame(ctx, 1, 0.75), (ctx) => flame(ctx, 4, 1), (ctx) => flame(ctx, 9, 0.85), (ctx) => { ctx.globalAlpha = 0.8; flame(ctx, 6, 0.55); },
];

export interface Lights { readonly blade: readonly Texture[]; readonly fire: readonly Texture[] }

/** Pictures of the light of a slash and of the fire of a hit, drawn once when the game starts. */
export function createLights(app: App): Lights {
  const paint = (name: string) => (draw: (ctx: Ctx) => void, i: number): Texture => {
    const canvas = new OffscreenCanvas(W, H);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas is not available');
    draw(ctx);
    return app.renderer.uploadTexture(`${name}-${i}`, canvas.transferToImageBitmap());
  };
  return { blade: STAGES.map(paint('blade')), fire: FLAMES.map(paint('fire')) };
}

/** Size of those pictures, and where the chest of who cuts is in the ones of the blade. */
export const ARC = { w: W, h: H, chestX: 0.72, chestY: 0.62 } as const;
