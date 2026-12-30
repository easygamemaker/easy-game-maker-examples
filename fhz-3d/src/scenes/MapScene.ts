import { Group, RectShape, Scene, Sprite, Texture, type SceneParams } from 'easy-game-maker';
import { FOCUS } from '../data/looks';
import { FINAL, PER_PLACE, PLACES } from '../data/stages';
import type { Game } from '../game';
import { unlocked } from '../save';
import { VIEW } from '../sim/tuning';
import { RES } from '../view/screen';
import { Button } from '../view/Ui';
import { label } from '../view/words';

const CARD = { w: 388, h: 228, x: 224, y: 202, right: 416, down: 246 } as const;
/** The door to the last stage, under all the places. */
const LAST = { x: VIEW.w / 2, y: 638, w: 1220, h: 112 } as const;

const PICTURES = ['fabrica', ...PLACES.map((p) => p.id)].map((id) => `art/mapa-${id}.webp`);

/** Every place, with its stages and the stars won in them. */
export class MapScene extends Scene {
  private game!: Game;
  private buttons: Button[] = [];
  private left = false;
  private readonly stops: (() => void)[] = [];
  private readonly stage = new Group();

  override onCreate(params?: SceneParams): void {
    this.game = (params as unknown as { game: Game }).game;
    const { ui, art } = this.game;
    this.stage.scaleX = this.stage.scaleY = RES;
    this.add(this.stage);
    this.stage.add(new Sprite({ texture: art.cover, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h }));
    this.box(VIEW.w / 2, VIEW.h / 2, VIEW.w, VIEW.h, '#1a0a04', 0.8);
    label(this.stage, VIEW.w / 2, 42, 42, 'Escolha o lugar');
    this.buttons.push(new Button(ui, this.stage, 'casa', 58, 42, 66, () => this.game.go('title')));
    this.stops.push(
      // On release: only then a phone lets a film start with sound.
      this.game.pointer('pointerup', (x, y) => { const b = this.buttons.find((one) => one.hit(x, y)); if (b) { this.game.sounds.play('ui_ok'); b.act(); } }),
      this.game.pointer('pointermove', (x, y) => { for (const b of this.buttons) b.hover(x, y); }),
    );
    this.game.sounds.music('musica_titulo');
    this.load().catch((error: unknown) => console.error('The map could not load', error));
  }

  private async load(): Promise<void> {
    const [last, ...pictures] = await Promise.all(PICTURES.map((url) => this.game.app.assets.loadImageFromUrl(url)));
    if (this.left) { this.free(); return; }
    PLACES.forEach((p, i) => this.card(p, i, pictures[i]!));
    this.last(last!);
  }

  private free(): void { for (const url of PICTURES) this.game.app.renderer.releaseTexture(url); }

  override onDestroy(): void { this.left = true; for (const stop of this.stops) stop(); this.free(); }
  override onUpdate(dt: number): void { for (const b of this.buttons) b.update(dt); }

  private box(x: number, y: number, width: number, height: number, fill: string, alpha = 1): void {
    const r = new RectShape({ x, y, width, height, fill });
    r.alpha = alpha;
    this.stage.add(r);
  }

  private card({ id, name }: (typeof PLACES)[number], i: number, texture: Texture): void {
    const { ui, save } = this.game;
    const x = CARD.x + (i % 3) * CARD.right;
    const y = CARD.y + Math.floor(i / 3) * CARD.down;
    const first = i * PER_PLACE;
    const open = unlocked(save, first);
    const height = Math.round(texture.height * 0.86);
    const width = Math.round((height * CARD.w) / CARD.h);
    const left = Math.round(Math.min(texture.width - width, Math.max(0, FOCUS[id] * texture.width - width / 2)));
    this.box(x, y, CARD.w + 10, CARD.h + 10, open ? '#ff9a1f' : '#4a4038');
    const view = new Sprite({ texture: Texture.region(texture, left, 0, width, height), x, y, width: CARD.w, height: CARD.h });
    if (!open) view.tint = [0.35, 0.36, 0.45, 1];
    this.stage.add(view);
    this.box(x, y - CARD.h / 2 + 21, CARD.w, 42, '#2a1208', 0.7);
    label(this.stage, x, y - CARD.h / 2 + 22, 25, name);
    if (!open) { ui.add(this.stage, 'cadeado', x, y + 18, 88); return; }
    for (let k = 0; k < PER_PLACE; k++) this.door(first + k, k + 1, x + (k - 1) * 118, y + 18);
  }

  /** The fall to the factory, open when every other stage is won. */
  private last(texture: Texture): void {
    const { ui, save } = this.game;
    const open = unlocked(save, FINAL);
    const { x, y, w, h } = LAST;
    this.box(x, y, w + 10, h + 10, open ? '#ff3b1f' : '#4a4038');
    const height = Math.round((texture.width * h) / w);
    const view = new Sprite({ texture: Texture.region(texture, 0, Math.round((texture.height - height) * 0.5), texture.width, height), x, y, width: w, height: h });
    view.tint = open ? [0.8, 0.8, 0.8, 1] : [0.3, 0.31, 0.4, 1];
    this.stage.add(view);
    label(this.stage, x, y - 16, 38, 'Fase final: a fábrica');
    label(this.stage, x, y + 28, 22, open ? 'Aperte o botão do antídoto e salve o mundo' : 'Vença todas as fases para abrir');
    if (!open) { ui.add(this.stage, 'cadeado', x + w / 2 - 70, y, 74); return; }
    this.buttons.push(new Button(ui, this.stage, 'jogar', x + w / 2 - 70, y, 92, () => this.game.enter(FINAL)));
    const stars = save.stages[FINAL]?.stars ?? 0;
    for (let s = 0; s < stars; s++) ui.add(this.stage, 'estrela', x - w / 2 + 50 + s * 42, y, 40);
  }

  /** One stage: its number and its stars, or a padlock. */
  private door(index: number, number: number, x: number, y: number): void {
    const { ui, save } = this.game;
    const open = unlocked(save, index);
    const button = new Button(ui, this.stage, 'vazio', x, y, 86, () => this.game.enter(index));
    if (open) { this.buttons.push(button); label(this.stage, x, y + 2, 44, String(number)); }
    else { button.sprite.tint = [0.4, 0.4, 0.45, 1]; ui.add(this.stage, 'cadeado', x, y, 46); }
    const stars = save.stages[index]?.stars ?? 0;
    for (let s = 0; s < 3; s++) {
      const star = ui.add(this.stage, 'estrela', x + (s - 1) * 28, y + 58 + Math.abs(s - 1) * -4, 27);
      if (s >= stars) { star.tint = [0.15, 0.14, 0.2, 1]; star.alpha = 0.7; }
    }
  }
}
