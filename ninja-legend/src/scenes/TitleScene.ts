// Hot path: mutates in place for per-frame speed.
import { Scene, Sprite, type RectShape, type SceneParams, type Text } from 'easy-game-maker';
import { ROOMS, STAGES, stageOf } from '../data/stages';
import type { Game } from '../game';
import { isOpen, withoutProgress } from '../save';
import { kindsIn } from '../sim/room';
import { CARD, ControlsCard } from '../ui/ControlsCard';
import { bake, label } from '../ui/label';
import { Menu } from '../ui/Menu';
import type { MenuItem } from '../ui/choices';
import { BINDING_HELP, bindingItems, optionItems } from '../ui/pages';
import { Rain } from '../view/Rain';
import { fitScreen, RES, VIEW } from '../view/screen';
import { box } from '../view/terrain';
import { applyFinish } from '../view/finish';

const LEFT = 96;
/** Where the list goes: under the logo, or high when it is long. */
const TOP = { list: 414, long: 150 } as const;
const FADE = { in: 0.8, out: 0.45 } as const;
const IDS = ROOMS.map((r) => r.id);

/** First screen: the cover of the game with its menus. */
export class TitleScene extends Scene {
  private game!: Game;
  private cover!: Sprite;
  private logo!: Sprite;
  private menu!: Menu;
  private card!: ControlsCard;
  private heading!: Text;
  private detail!: Text;
  /** Opens the page of the commands again, for another device. */
  private reopen: { device: string; act: () => void } | null = null;
  private veil!: RectShape;
  private readonly rain = new Rain(VIEW.w, VIEW.h);
  private time = 0;
  /** Room to open and seconds since it was chosen. */
  private leaving: { room: number | null; age: number; gone: boolean } | null = null;

  override onCreate(params?: SceneParams): void {
    this.game = (params as unknown as { game: Game }).game;
    const { app, art } = this.game;
    app.lighting.reset();
    app.timeScale = 1;
    this.game.sounds.enter('rooftops');
    this.game.falls.prepare(kindsIn(STAGES[0]!.rooms));
    fitScreen(app, this.game.pace);
    this.scaleX = this.scaleY = RES;
    this.cover = new Sprite({ texture: art.cover, x: VIEW.w / 2, y: VIEW.h / 2, width: VIEW.w, height: VIEW.h });
    const shade = new Sprite({ texture: bake(app, 'title-shade', 320, 4, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 320, 0);
      g.addColorStop(0, 'rgba(4, 6, 16, 0.86)');
      g.addColorStop(1, 'rgba(4, 6, 16, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 320, 4);
    }), x: 0, y: 0, width: 860, height: VIEW.h });
    shade.anchorX = shade.anchorY = 0;
    this.logo = new Sprite({ texture: art.logo, x: LEFT - 30, y: 46, width: 420, height: 280 });
    this.logo.anchorX = this.logo.anchorY = 0;
    this.heading = label('', LEFT, 368, 20, '#e8495f');
    this.detail = label('', LEFT, 96, 20, '#c7d2f5');
    this.menu = new Menu(this.game, LEFT, TOP.list);
    this.card = new ControlsCard(app, VIEW.w - CARD.w - 50, 268);
    this.veil = box(0, 0, VIEW.w, VIEW.h, '#03040a');
    this.add(this.cover, shade, this.rain, this.logo, this.heading, this.detail, this.menu, this.card, this.veil);
    this.game.controls.handOver();
    this.main();
  }

  /** Room that comes next: the first one not won yet, or the last. */
  private next(): number {
    const at = ROOMS.findIndex((r) => !this.game.save.value.best[r.id]);
    return at < 0 ? ROOMS.length - 1 : at;
  }

  private page(heading: string, items: readonly MenuItem[], back: (() => void) | null, index = 0, long = false): void {
    this.reopen = null;
    this.heading.text = heading;
    this.heading.y = long ? 56 : 368;
    this.detail.text = '';
    this.logo.visible = !long;
    this.card.visible = false;
    this.menu.open(items, back, index, long ? TOP.long : TOP.list);
  }

  private main(index = 0): void {
    const started = Object.keys(this.game.save.value.best).length > 0;
    this.page('', [
      { label: started ? 'Continuar' : 'Jogar', act: () => this.leave(this.next()) },
      { label: 'Salas', act: () => this.stages(stageOf(this.next()).number - 1) },
      { label: 'Controles', act: () => this.controls() },
      { label: 'Opções', act: () => this.options() },
      ...(ROOMS.every((r) => this.game.save.value.best[r.id]) ? [{ label: 'Rever o final', act: () => this.leave(null) }] : []),
    ], null, index);
  }

  private options(index = 0): void {
    const back = (): void => this.main(3);
    const erase: MenuItem = { label: 'Apagar progresso', act: () => this.erase() };
    this.page('Opções', optionItems(this.game, back, Object.keys(this.game.save.value.best).length > 0 ? [erase] : []), back, index);
  }

  /** Asks before throwing the progress away. */
  private erase(): void {
    const { save } = this.game;
    const back = (): void => this.options();
    this.page('Apagar as salas vencidas, as notas e os pergaminhos?', [
      { label: 'Não, manter', act: back },
      { label: 'Sim, apagar tudo', act: () => { save.set(withoutProgress(save.value)); this.main(); } },
    ], back);
  }

  private stages(index = 0): void {
    const { value } = this.game.save;
    const back = (): void => this.main(1);
    this.page('Fases', [
      ...STAGES.map((stage, i): MenuItem => {
        const locked = !isOpen(value, IDS, ROOMS.indexOf(stage.rooms[0]!));
        const won = stage.rooms.filter((r) => value.best[r.id]).length;
        return { label: `${i + 1}. ${stage.name}`, locked, value: () => (locked ? 'Fechada' : `${won} de ${stage.rooms.length}`), act: () => this.rooms(i) };
      }),
      { label: 'Voltar', act: back },
    ], back, index);
  }

  private rooms(at: number): void {
    const { value } = this.game.save;
    const stage = STAGES[at]!;
    const back = (): void => this.stages(at);
    this.page(`Fase ${at + 1}: ${stage.name}`, [
      ...stage.rooms.map((room, n): MenuItem => {
        const i = ROOMS.indexOf(room);
        const best = value.best[room.id];
        const locked = !isOpen(value, IDS, i);
        return { label: `${n + 1}. ${room.name}`, locked, value: () => (locked ? 'Fechada' : best ? `${best.scroll ? '◆ ' : ''}Nota ${best.grade}` : ''), act: () => this.leave(i) };
      }),
      { label: 'Voltar', act: back },
    ], back);
  }

  private controls(): void {
    const back = (): void => this.main(2);
    const { controls } = this.game;
    this.page('Controles', [
      ...(controls.device === 'touch' ? [] : [{ label: 'Mudar comandos', act: () => this.bindings() }]),
      { label: 'Voltar', act: back },
    ], back);
    this.card.show(controls.device, controls.bindings);
    this.reopen = { device: controls.device, act: () => this.controls() };
  }

  private bindings(): void {
    const { controls } = this.game;
    const back = (): void => this.controls();
    this.page('Mudar comandos', bindingItems(this.game, back, (text) => { this.detail.text = text; }), back, 0, true);
    this.detail.text = BINDING_HELP;
    this.reopen = { device: controls.device, act: () => (controls.device === 'touch' ? back() : this.bindings()) };
  }

  /** Goes to a room, or to the ending. */
  private leave(room: number | null): void {
    this.leaving = { room, age: 0, gone: false };
  }

  override onUpdate(dt: number): void {
    const { app, controls, sounds } = this.game;
    this.time += dt;
    this.game.pace.watch();
    sounds.theme('music_title');
    this.rain.update(dt, 0);
    // The picture breathes, so the screen is never a still.
    const breath = 1.035 + Math.sin(this.time * 0.16) * 0.02;
    this.cover.scaleX = this.cover.scaleY = breath;
    this.cover.x = VIEW.w / 2 + Math.sin(this.time * 0.11) * 8;
    const enter = 1 - (1 - Math.min(1, this.time / 0.7)) ** 3;
    this.logo.alpha = enter;
    this.logo.x = LEFT - 30 - (1 - enter) * 60;
    this.veil.alpha = 1 - Math.min(1, this.time / FADE.in);
    applyFinish(app, { chroma: 0, bloom: 0.8, focus: 0, rewind: 0, flash: 0, danger: 0 }, this.time);
    const keys = controls.menu(dt);
    if (!this.leaving) {
      if (this.reopen && this.reopen.device !== controls.device) {
        controls.handOver();
        this.reopen.act();
      }
      this.menu.update(dt, keys);
      return;
    }
    this.leaving.age += dt;
    this.veil.alpha = Math.min(1, this.leaving.age / FADE.out);
    if (this.leaving.age < FADE.out || this.leaving.gone) return;
    this.leaving.gone = true;
    const { room } = this.leaving;
    app.scenes.restart(room === null ? 'ending' : 'play', { game: this.game, ...(room === null ? {} : { index: room }) } as unknown as SceneParams)
      .catch((error: unknown) => console.error('The room could not open', error));
  }
}
