import { Group, Sprite } from 'easy-game-maker';
import type { Game } from '../game';
import type { NavKey } from '../input/nav';
import type { RoomResult } from '../save';
import { VIEW } from '../view/screen';
import { box } from '../view/terrain';
import { ControlsCard } from './ControlsCard';
import { bake, FONT, label, type Ctx } from './label';
import { Menu } from './Menu';
import { BINDING_HELP, bindingItems, optionItems } from './pages';

const LEFT = 96;
export interface PauseActs { readonly resume: () => void; readonly again: () => void; readonly leave: () => void }
export interface ResultActs { readonly next: (() => void) | null; readonly nextLabel: string; readonly again: () => void; readonly leave: () => void }
export interface ResultLines { readonly result: RoomResult; readonly kills: string; readonly alarms: number }

export const clock = (ticks: number): string => {
  const seconds = ticks / 60;
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
};

/** The grade as a seal of the clan: a red disc with the letter cut in ivory. */
function seal(ctx: Ctx, grade: string): void {
  ctx.translate(130, 130);
  ctx.rotate(-0.1);
  ctx.fillStyle = '#c3142f';
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = 112 + Math.sin(i * 7.3) * 3 + Math.sin(i * 2.1) * 3;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.fill();
  ctx.strokeStyle = '#f6eedc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 97, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f6eedc';
  ctx.textAlign = 'center';
  ctx.font = `900 150px Georgia, ${FONT}`;
  ctx.fillText(grade, 0, 10);
}

/** The pause and the result of a room, over the game. */
export class Overlay extends Group {
  private readonly heading = label('', LEFT - 4, 150, 60, '#ffffff');
  private readonly detail = label('', LEFT, 214, 22, '#c7d2f5');
  private readonly menu: Menu;
  private readonly card: ControlsCard;
  private readonly stamp = new Sprite({ x: 960, y: 300, width: 260, height: 260 });
  private readonly lines = [0, 1, 2, 3].map((i) => ({ name: label('', 800, 480 + i * 38, 20, '#aebbe0'), value: label('', 1120, 480 + i * 38, 22, '#ffffff', 'right') }));
  private age = 0;
  /** Opens the page of the commands again, for another device. */
  private reopen: { device: string; act: () => void } | null = null;

  constructor(private readonly game: Game) {
    super();
    this.menu = new Menu(game, LEFT, 300);
    this.card = new ControlsCard(game.app, 530, 200);
    this.add(box(0, 0, VIEW.w, VIEW.h, '#04050c', 0.74), this.heading, this.detail, this.menu, this.card, this.stamp, ...this.lines.flatMap((l) => [l.name, l.value]));
    this.visible = false;
  }

  private show(heading: string, detail: string, result: boolean): void {
    this.visible = true;
    this.reopen = null;
    this.heading.y = 150;
    this.detail.y = 214;
    this.heading.text = heading;
    this.detail.text = detail;
    this.card.visible = false;
    this.stamp.visible = result;
    for (const l of this.lines) l.name.visible = l.value.visible = result;
  }

  pause(room: string, acts: PauseActs, index = 0): void {
    this.show('Pausa', room, false);
    this.menu.open([
      { label: 'Continuar', act: acts.resume },
      { label: 'Recomeçar a sala', act: acts.again },
      { label: 'Controles', act: () => this.controls(room, acts) },
      { label: 'Opções', act: () => {
        const back = (): void => this.pause(room, acts, 3);
        this.show('Opções', '', false);
        this.menu.open(optionItems(this.game, back), back, 0, 300);
      } },
      { label: 'Sair para o menu', act: acts.leave },
    ], acts.resume, index, 300);
  }

  private controls(room: string, acts: PauseActs): void {
    const { controls } = this.game;
    const back = (): void => this.pause(room, acts, 2);
    this.show('Controles', '', false);
    this.menu.open([
      ...(controls.device === 'touch' ? [] : [{ label: 'Mudar comandos', act: () => this.bindings(room, acts) }]),
      { label: 'Voltar', act: back },
    ], back, 0, 300);
    this.card.show(controls.device, controls.bindings);
    this.reopen = { device: controls.device, act: () => this.controls(room, acts) };
  }

  private bindings(room: string, acts: PauseActs): void {
    const { device } = this.game.controls;
    const back = (): void => this.controls(room, acts);
    this.show('Mudar comandos', BINDING_HELP, false);
    this.heading.y = 56;
    this.detail.y = 104;
    this.menu.open(bindingItems(this.game, back, (text) => { this.detail.text = text; }), back, 0, 160);
    this.reopen = { device, act: () => (this.game.controls.device === 'touch' ? back() : this.bindings(room, acts)) };
  }

  result(title: string, room: string, { result, kills, alarms }: ResultLines, acts: ResultActs): void {
    this.show(title, room, true);
    this.age = 0;
    this.stamp.texture = bake(this.game.app, `seal-${result.grade}`, 260, 260, (ctx) => seal(ctx, result.grade));
    const rows = [
      ['Estilo', result.style === 'shadow' ? 'Sombra' : 'Lâmina'], ['Tempo', clock(result.ticks)],
      ['Guardas e alarmes', `${kills} e ${alarms}`], ['Pergaminho', result.scroll ? 'Encontrado' : 'Não encontrado'],
    ] as const;
    this.lines.forEach((l, i) => { [l.name.text, l.value.text] = rows[i]!; });
    this.menu.open([
      ...(acts.next ? [{ label: acts.nextLabel, act: acts.next }] : []),
      { label: 'Jogar de novo', act: acts.again },
      { label: 'Sair para o menu', act: acts.leave },
    ], null, 0, 300);
  }

  close(): void {
    this.visible = false;
  }

  update(dt: number, keys: readonly NavKey[]): void {
    this.age += dt;
    // The seal falls on the paper.
    const t = Math.min(1, this.age / 0.22);
    this.stamp.scaleX = this.stamp.scaleY = 1 + (1 - t) ** 2 * 1.4;
    this.stamp.alpha = t;
    const { controls } = this.game;
    if (this.reopen && this.reopen.device !== controls.device) {
      controls.handOver();
      this.reopen.act();
    }
    const closing = keys.includes('pause') && !keys.includes('back');
    if (closing && !this.stamp.visible) this.menu.back();
    else this.menu.update(dt, keys);
  }
}
