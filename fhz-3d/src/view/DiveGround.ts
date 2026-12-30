import { Sprite, type Group, type Texture } from 'easy-game-maker';
import { DIVE, scaleAt } from '../sim/dive';
import levels from '../data/levels.json';

/** The ground from three heights. The closer pictures come in as they grow, over the same place. */
const FADE: readonly (readonly [from: number, to: number])[] = [[-1, 0], [0.15, 0.22], [0.32, 0.46]];

export class DiveGround {
  private readonly sprites: readonly Sprite[];

  constructor(into: Group, textures: readonly Texture[]) {
    this.sprites = textures.map((texture, i) => {
      const size = DIVE.world * 2 * levels[i]!;
      const s = new Sprite({ texture, x: 0, y: 0, width: size, height: size });
      into.add(s);
      return s;
    });
  }

  /** `x` and `y` are where the button is on the screen. */
  draw(x: number, y: number, alt: number, spin: number): void {
    const k = scaleAt(alt, 0);
    this.sprites.forEach((s, i) => {
      const [from, to] = FADE[i]!;
      s.x = x; s.y = y;
      s.rotation = spin;
      s.scaleX = s.scaleY = k;
      s.alpha = Math.min(1, Math.max(0, (k - from) / (to - from)));
      s.visible = s.alpha > 0;
    });
  }
}
