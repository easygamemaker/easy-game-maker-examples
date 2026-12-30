import { Group, RectShape, Scene, Sprite, type SceneParams } from 'easy-game-maker';
import { FRUIT_LOOKS } from '../data/looks';
import { castOf, STAGES } from '../data/stages';
import type { Game } from '../game';
import { VIEW } from '../sim/tuning';
import { RES } from '../view/screen';
import { label } from '../view/words';

/** Time to read the tip, in seconds. */
const LEAST = 1.8;

/** The way into a stage: teaches the newest fruit while the characters load. */
export class LoadingScene extends Scene {
  private game!: Game;
  private index = 0;
  private time = 0;
  private ready = false;
  private left = false;
  private face: Sprite | null = null;
  private readonly stage = new Group();

  override onCreate(params?: SceneParams): void {
    const { game, index } = params as unknown as { game: Game; index: number };
    this.game = game;
    this.index = index;
    this.stage.scaleX = this.stage.scaleY = RES;
    this.add(this.stage);
    const before = new Set(STAGES.slice(0, index).flatMap((s) => s.stage.fruits));
    const { fruits } = castOf(STAGES[index]!.stage);
    const star = fruits.find((f) => !before.has(f)) ?? fruits[index % fruits.length]!;
    this.stage.add(new Sprite({ texture: game.art.cover, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h }));
    const veil = new RectShape({ x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h, fill: '#1a0a04' });
    veil.alpha = 0.78;
    this.stage.add(veil);
    label(this.stage, VIEW.w / 2, 110, 56, STAGES[index]!.name);
    label(this.stage, VIEW.w / 2, 610, 32, FRUIT_LOOKS[star].tip);
    game.cast.prepare(index).then(() => {
      if (this.left) return;
      const texture = game.cast.face(star);
      this.face = new Sprite({ texture, x: VIEW.w / 2, y: 350, height: 340, width: (340 * texture.width) / texture.height });
      this.stage.add(this.face);
      this.ready = true;
      this.time = 0;
    }).catch((error: unknown) => { console.error('The stage could not load', error); game.go('map'); });
  }

  override onDestroy(): void { this.left = true; }

  override onUpdate(dt: number): void {
    this.time += dt;
    if (!this.face) return;
    const hop = Math.abs(Math.sin(this.time * 4.4));
    const press = Math.max(0, 0.25 - hop) * 0.5;
    this.face.y = 365 - hop * 50;
    this.face.scaleX = Math.min(1, this.time * 5) * (1 + press);
    this.face.scaleY = Math.min(1, this.time * 5) * (1 - press);
    if (this.ready && this.time > LEAST) { this.ready = false; this.game.go('play', { index: this.index }); }
  }
}
