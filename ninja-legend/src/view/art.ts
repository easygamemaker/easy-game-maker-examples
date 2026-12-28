import { Sprite, Texture, type App } from 'easy-game-maker';
import sizes from '../data/art.json';
import type { Place } from '../data/stages';

export type ArtName = keyof typeof sizes;
interface Frame { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly ax: number; readonly ay: number; readonly air?: number }

/** Images are stored at twice the size they have on screen. */
const DENSITY = 2;
/** Height of the centre of a body in the air above its feet. */
const AIR_LIFT = 38;

export interface Art {
  readonly app: App;
  readonly backdrops: Readonly<Record<Place, Texture>>;
  readonly cover: Texture;
  readonly logo: Texture;
  texture(name: ArtName): Texture;
  /** A sprite with its feet at the bottom of the image. */
  sprite(name: ArtName, x: number, y: number): Sprite;
  /** Changes the picture of a sprite and keeps its feet in place. Returns how far to lift it. */
  pose(sprite: Sprite, name: ArtName, face: number): number;
}

export async function loadArt(app: App): Promise<Art> {
  const [rooftops, market, subway, tower, summit, atlas, cover, logo] = await Promise.all([
    app.assets.loadImageFromUrl('art/rooftops.webp'),
    app.assets.loadImageFromUrl('art/market.webp'),
    app.assets.loadImageFromUrl('art/subway.webp'),
    app.assets.loadImageFromUrl('art/tower.webp'),
    app.assets.loadImageFromUrl('art/summit.webp'),
    app.assets.loadImageFromUrl('art/atlas.webp'),
    app.assets.loadImageFromUrl('art/cover.webp'),
    app.assets.loadImageFromUrl('art/logo.webp'),
  ]);
  const frames = new Map((Object.entries(sizes) as [ArtName, Frame][]).map(([name, f]) =>
    [name, { ...f, texture: Texture.region(atlas, f.x, f.y, f.w * DENSITY, f.h * DENSITY) }] as const));
  const texture = (name: ArtName): Texture => frames.get(name)!.texture;
  const pose = (sprite: Sprite, name: ArtName, face: number): number => {
    const f = frames.get(name)!;
    sprite.texture = f.texture;
    sprite.width = f.w;
    sprite.height = f.h;
    sprite.anchorX = f.ax;
    sprite.anchorY = f.ay;
    sprite.scaleX = Math.abs(sprite.scaleX) * (face < 0 ? -1 : 1);
    return f.air ? AIR_LIFT : 0;
  };
  const sprite = (name: ArtName, x: number, y: number): Sprite => {
    const s = new Sprite({ texture: texture(name), x, y });
    pose(s, name, 1);
    return s;
  };
  return { app, backdrops: { rooftops, market, subway, tower, summit }, cover, logo, texture, sprite, pose };
}
