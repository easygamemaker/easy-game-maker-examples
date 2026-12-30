import { Group, RectShape, Scene, Sprite, type SceneParams } from 'easy-game-maker';
import type { Game } from '../game';
import { VIEW } from '../sim/tuning';
import { RES } from '../view/screen';
import { label } from '../view/words';

/** The first seconds do not answer, so the end is not skipped by a late touch. */
const LEAST = 1.5;
const PARTY = 'art/fim-festa.webp';

/** The end of the game: the party, thanks and credits. */
export class EndingScene extends Scene {
  private game!: Game;
  private time = 0;
  private picture: Sprite | null = null;
  private left = false;
  private stop: (() => void) | null = null;
  private readonly stage = new Group();

  override onCreate(params?: SceneParams): void {
    this.game = (params as unknown as { game: Game }).game;
    const { app, art, sounds, save } = this.game;
    this.stage.scaleX = this.stage.scaleY = RES;
    this.add(this.stage);
    sounds.music('musica_titulo');
    this.stop = this.game.pointer('pointerup', () => { if (this.time > LEAST) { sounds.play('ui_ok'); this.game.go('title'); } });
    // The picture of the victory, already loaded, stands in until the party arrives.
    const picture = new Sprite({ texture: art.won, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h });
    this.picture = picture;
    this.stage.add(picture);
    app.assets.loadImageFromUrl(PARTY).then((texture) => { if (this.left) app.renderer.releaseTexture(PARTY); else picture.texture = texture; }).catch((error: unknown) => console.error('The last picture could not load', error));
    const band = (y: number, height: number): void => { const r = new RectShape({ x: VIEW.w / 2, y, width: VIEW.w, height, fill: '#1a0a04' }); r.alpha = 0.62; this.stage.add(r); };
    band(82, 164);
    band(648, 144);
    const stars = save.stages.reduce((n, s) => n + (s?.stars ?? 0), 0);
    label(this.stage, VIEW.w / 2, 60, 58, 'Você salvou o mundo!');
    label(this.stage, VIEW.w / 2, 126, 30, `${stars} estrelas`);
    label(this.stage, VIEW.w / 2, 610, 26, 'Arte original do jogo de 2013: Gabriel Diaz');
    label(this.stage, VIEW.w / 2, 652, 24, 'Feito com Easy Game Maker');
    label(this.stage, VIEW.w / 2, 694, 24, 'Toque para voltar ao começo');
  }

  override onDestroy(): void { this.left = true; this.stop?.(); this.game.app.renderer.releaseTexture(PARTY); }
  override onUpdate(dt: number): void {
    this.time += dt;
    if (this.picture) this.picture.scaleX = this.picture.scaleY = 1.03 + Math.sin(this.time * 0.3) * 0.02;
  }
}
