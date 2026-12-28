import { Sprite, Texture, type App } from 'easy-game-maker';
import falls from '../data/falls.json';
import type { GuardKind } from '../sim/world';
import { bake } from '../ui/label';
import { firstDevice } from '../input/device';
import { clipOf, type ClipName } from './blowPlan';

/** Place of a drawing on its sheet, and then where it goes and its size in the room, from the feet of the body. */
type Drawing = readonly number[];
const DOT = 24;

/** The slow motion of the last blow. The sheets are large, so only what a room may need is loaded. */
export class Falls {
  private readonly clips = new Map<ClipName, readonly Texture[]>();
  private readonly asked = new Set<ClipName>();
  readonly dot: Texture;
  /** Phones get sheets of half the size, with a quarter of the memory. */
  private readonly small = firstDevice() === 'touch';

  constructor(private readonly app: App) {
    this.dot = bake(app, 'ink-dot', DOT, DOT, (c) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(DOT / 2, DOT / 2, DOT / 2 - 1, 0, Math.PI * 2);
      c.fill();
    });
  }

  /** Loads in the background what the guards of a room and the player need. */
  prepare(kinds: readonly GuardKind[]): void {
    const names = new Set([...kinds, 'side', 'up', 'down'] as const);
    for (const who of names) {
      const name = clipOf(who);
      if (this.asked.has(name)) continue;
      this.asked.add(name);
      this.load(name).catch((error: unknown) => {
        this.asked.delete(name);
        console.error(`The movement ${name} could not load`, error);
      });
    }
  }

  private async load(name: ClipName): Promise<void> {
    const sheet = await this.app.assets.loadImageFromUrl(`art/last-${name}${this.small ? '-small' : ''}.webp`);
    const k = this.small ? 0.5 : 1;
    this.clips.set(name, (falls.clips[name] as Drawing[]).map(([x, y, w, h]) => Texture.region(sheet, x! * k, y! * k, w! * k, h! * k)));
  }

  has(name: ClipName): boolean {
    return this.clips.has(name);
  }

  count(name: ClipName): number {
    return falls.clips[name].length;
  }

  /** Shows one drawing with its feet on the position of the sprite. */
  pose(s: Sprite, name: ClipName, index: number, face: number): void {
    const [, , , , left, top, width, height] = falls.clips[name][index] as Drawing as [number, number, number, number, number, number, number, number];
    s.texture = this.clips.get(name)![index]!;
    Object.assign(s, { width, height, anchorX: -left / width, anchorY: -top / height, scaleX: face });
  }
}
