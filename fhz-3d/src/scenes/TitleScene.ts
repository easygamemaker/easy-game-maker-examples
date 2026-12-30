import { Group, Scene, Sprite, type SceneParams } from 'easy-game-maker';
import type { Game } from '../game';
import { VIEW } from '../sim/tuning';
import { RES } from '../view/screen';
import { Button } from '../view/Ui';

const LOGO = { x: 880, y: 205, h: 370 } as const;

/** The opening picture, the title and the way into the game. */
export class TitleScene extends Scene {
  private game!: Game;
  private cover!: Sprite;
  private logo!: Sprite;
  private buttons: Button[] = [];
  private time = 0;
  private readonly stops: (() => void)[] = [];

  override onCreate(params?: SceneParams): void {
    this.game = (params as unknown as { game: Game }).game;
    const { art, ui } = this.game;
    const stage = new Group();
    stage.scaleX = stage.scaleY = RES;
    this.add(stage);
    this.cover = new Sprite({ texture: art.cover, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h });
    stage.add(this.cover);
    this.logo = ui.add(stage, 'logo', LOGO.x, LOGO.y, LOGO.h);
    const sound = new Button(ui, stage, this.game.save.muted ? 'mudo' : 'som', 1220, 60, 74, () => {
      this.game.keep({ ...this.game.save, muted: !this.game.save.muted });
      ui.set(sound.sprite, this.game.save.muted ? 'mudo' : 'som', 74);
    });
    this.buttons = [new Button(ui, stage, 'jogar', 610, 590, 170, () => this.enter()), sound];
    this.stops.push(
      // On release: only then a phone lets a film start with sound.
      this.game.pointer('pointerup', (x, y) => { const b = this.buttons.find((one) => one.hit(x, y)); if (b) { this.game.sounds.play('ui_ok'); b.act(); } }),
      this.game.pointer('pointermove', (x, y) => { for (const b of this.buttons) b.hover(x, y); }),
    );
    this.game.sounds.music('musica_titulo');
  }

  /** The first time shows the opening film and goes straight to the first stage: the map only helps who already has something to choose. */
  private enter(): void {
    const { save } = this.game;
    if (!save.seen) this.game.go('movie', { film: 'abertura' });
    else if (save.stages.length) this.game.go('map');
    else this.game.enter(0);
  }

  override onDestroy(): void { for (const stop of this.stops) stop(); }

  override onUpdate(dt: number): void {
    this.time += dt;
    this.cover.scaleX = this.cover.scaleY = 1.03 + Math.sin(this.time * 0.35) * 0.02;
    // The title falls in, squashes once and then floats.
    const k = Math.min(1, this.time / 0.55);
    const squash = Math.exp(-Math.max(0, this.time - 0.55) * 6) * Math.sin(Math.max(0, this.time - 0.55) * 22) * 0.12;
    this.logo.y = LOGO.y - (1 - k * k) * 480 + Math.sin(this.time * 1.6) * 5;
    this.logo.scaleX = 1 + squash;
    this.logo.scaleY = 1 - squash;
    this.logo.rotation = Math.sin(this.time * 1.1) * 0.015;
    this.buttons.forEach((b, i) => b.update(dt, i === 0 ? Math.sin(this.time * 4) * 0.035 : 0));
  }
}
