// Hot path: mutates in place for per-frame speed.
import { Scene, Sprite, type DisplayObject, type RectShape, type SceneParams, type Text, type Texture } from 'easy-game-maker';
import { ROOMS } from '../data/stages';
import type { Game } from '../game';
import { totals } from '../save';
import { bake, label } from '../ui/label';
import { clock } from '../ui/Overlay';
import { applyFinish } from '../view/finish';
import { fitScreen, RES, VIEW } from '../view/screen';
import { box } from '../view/terrain';

/** Pictures of the end, what is told over each one and the way the camera drifts. */
const PAGES = [
  { picture: 'end-fall', lines: ['O Mestre caiu de joelhos onde vendeu o próprio clã.', 'Ela não disse nada. Guardou a lâmina e desceu.'], drift: -1 },
  { picture: 'end-lantern', lines: ['Na casa vazia, Akemi acendeu de novo', 'a lanterna que ele tinha mandado apagar.'], drift: 1 },
  { picture: 'end-dawn', lines: ['Uma por uma, as outras responderam na rua.', 'O clã nunca foi um nome. Era quem ficava acordado.'], drift: -1 },
] as const;
/** Seconds of each picture, of the change between two, and the least before one can skip. */
const TIME = { page: 9, fade: 0.9, skip: 0.5 } as const;

/** What happens after the duel: three pictures, and then the sum of the run. */
export class EndingScene extends Scene {
  private game!: Game;
  private picture!: Sprite;
  private shade!: Sprite;
  private readonly lines: Text[] = [0, 1].map((i) => label('', VIEW.w / 2, 604 + i * 38, 26, '#f6eedc', 'center'));
  private readonly hint = label('Continuar', 1240, 690, 16, '#aebbe0', 'right');
  private veil!: RectShape;
  private pictures: Texture[] = [];
  private page = 0;
  private age = 0;
  private time = 0;
  private closing = false;

  override onCreate(params?: SceneParams): void {
    this.game = (params as unknown as { game: Game }).game;
    const { app, controls, sounds } = this.game;
    app.lighting.reset();
    app.timeScale = 1;
    fitScreen(app, this.game.pace);
    this.scaleX = this.scaleY = RES;
    this.picture = new Sprite({ x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h });
    this.picture.visible = false;
    this.shade = new Sprite({ texture: bake(app, 'ending-shade', 4, 260, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 260);
      g.addColorStop(0, 'rgba(3, 4, 10, 0)');
      g.addColorStop(1, 'rgba(3, 4, 10, 0.92)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 260);
    }), x: 0, y: VIEW.h - 260, width: VIEW.w, height: 260 });
    this.shade.anchorX = this.shade.anchorY = 0;
    this.veil = box(0, 0, VIEW.w, VIEW.h, '#03040a');
    this.add(this.picture, this.shade, ...this.lines, this.hint, this.veil);
    sounds.prepareEnding();
    controls.handOver();
    this.load().catch((error: unknown) => {
      // The words are enough to tell the end.
      console.error('The pictures of the ending could not load', error);
    });
    this.show(0);
  }

  private async load(): Promise<void> {
    this.pictures = await Promise.all(PAGES.map((p) => this.game.app.assets.loadImageFromUrl(`art/${p.picture}.webp`)));
  }

  private show(page: number): void {
    this.page = page;
    this.age = 0;
    this.closing = false;
    const told = PAGES[page];
    this.lines.forEach((l, i) => { l.text = told?.lines[i] ?? ''; });
    if (!told) this.roll();
  }

  /** The last page: the name of the game, what the player did and who made it. */
  private roll(): void {
    const sum = totals(this.game.save.value, ROOMS.map((r) => r.id));
    const logo = new Sprite({ texture: this.game.art.logo, x: VIEW.w / 2, y: 190, width: 450, height: 300 });
    const rows = [
      ['Salas vencidas', `${sum.won} de ${sum.rooms}`], ['Notas S', String(sum.top)],
      ['Pergaminhos', `${sum.scrolls} de ${sum.rooms}`], ['Soma dos melhores tempos', clock(sum.ticks)],
    ] as const;
    const credits: DisplayObject[] = [
      box(0, 0, VIEW.w, VIEW.h, '#04050c', 0.72), logo,
      ...rows.flatMap(([name, value], i) => [label(name, 420, 396 + i * 40, 22, '#aebbe0'), label(value, 860, 396 + i * 40, 24, '#ffffff', 'right')]),
      label('Obrigado por jogar. Feito com Easy Game Maker.', VIEW.w / 2, 602, 20, '#ffd98a', 'center'),
    ];
    this.remove(this.veil);
    this.remove(this.hint);
    this.add(...credits, this.hint, this.veil);
    this.hint.text = 'Voltar ao menu';
  }

  private leave(): void {
    const { game } = this;
    game.app.scenes.restart('title', { game } as unknown as SceneParams).catch((error: unknown) => console.error('The menu could not open', error));
  }

  override onUpdate(dt: number): void {
    const { app, controls, sounds } = this.game;
    this.time += dt;
    this.age += dt;
    sounds.theme('music_ending');
    const keys = controls.menu(dt);
    const asked = keys.some((k) => k === 'ok' || k === 'back' || k === 'pause') || controls.takeClick() !== null;
    const last = this.page >= PAGES.length;
    if (!this.closing && ((asked && this.age > TIME.skip) || (!last && this.age > TIME.page))) {
      this.closing = true;
      this.age = 0;
    }
    if (this.closing && this.age >= TIME.fade) {
      if (last) {
        if (Number.isFinite(this.age)) this.leave();
        this.age = Number.NEGATIVE_INFINITY;
      } else this.show(this.page + 1);
    }
    const shown = Math.min(this.page, PAGES.length - 1);
    const texture = this.pictures[shown];
    this.picture.visible = texture !== undefined;
    if (texture) this.picture.texture = texture;
    // A slow push, so no picture is a still.
    const t = last ? 1 : Math.min(1, (this.closing ? TIME.page : Math.max(0, this.age)) / TIME.page);
    this.picture.scaleX = this.picture.scaleY = 1.04 + t * 0.06;
    this.picture.x = VIEW.w / 2 + PAGES[shown]!.drift * (t - 0.5) * 30;
    this.shade.visible = !last;
    const fade = Math.min(1, Math.max(0, this.age / TIME.fade));
    this.veil.alpha = this.closing || this.age < 0 ? (this.age < 0 ? 1 : fade) : 1 - fade;
    this.hint.alpha = 0.55 + Math.sin(this.time * 3) * 0.2;
    applyFinish(app, { chroma: 0, bloom: 0.7, focus: 0, rewind: 0, flash: 0, danger: 0 }, this.time);
  }

  override onDestroy(): void {
    this.game.app.shaders.clearSceneEffects();
  }
}
