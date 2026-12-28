// Hot path: mutates in place for per-frame speed.
import { Group, type RectShape } from 'easy-game-maker';
import type { Game } from '../game';
import { GUARD } from '../sim/tuning';
import { playerLit } from '../sim/vision';
import { actionFor } from '../sim/interact';
import type { World } from '../sim/world';
import { box } from '../view/terrain';
import { BossBar } from './BossBar';
import { Commands } from './Commands';
import { ItemSlots } from './ItemSlots';
import { label } from './label';
import { TouchButtons } from './TouchButtons';

const ACTIONS: Readonly<Record<string, string>> = {
  leave: 'Sair', drop: 'Soltar', stow: 'Guardar', hide: 'Esconder-se', carry: 'Carregar',
  door: 'Abrir', switch: 'Desligar', hook: 'Gancho',
};
const BATTERY = 136;

/** Status over the game. It is drawn after the lit layer, so it always reads. */
export class Hud extends Group {
  private readonly battery: RectShape = box(26, 26, BATTERY, 8, '#49e0cf');
  private readonly slots: ItemSlots;
  private readonly state = label('', 640, 34, 24, '#ff4f62', 'center');
  private readonly commands: Commands;
  private readonly boss: BossBar;
  private readonly touch: TouchButtons;
  private readonly light = label('', 1256, 34, 18, '#ffffff', 'right');

  constructor(private readonly game: Game) {
    super();
    this.commands = new Commands(game.app);
    this.boss = new BossBar(game.app);
    this.touch = new TouchButtons(game.app);
    this.slots = new ItemSlots(game.app, game.art, 22, 44);
    this.add(box(22, 22, BATTERY + 8, 16, '#05060b', 0.75), this.battery, this.slots, this.state, this.boss, this.commands, this.touch, this.light);
  }

  /** `asked` is whether the player wants to see the commands. */
  sync(w: World, dt: number, asked: boolean): void {
    const { device, touch } = this.game.controls;
    this.battery.width = BATTERY * w.battery;
    this.slots.sync(w, dt);
    this.state.text = w.alarm > 0 ? `DETECTADA  ${Math.ceil((w.alarm / GUARD.alarmTicks) * 10)}` : '';
    const lit = playerLit(w);
    this.light.text = w.hiddenIn >= 0 ? 'Escondida' : lit ? 'Na luz' : 'Na sombra';
    this.light.color = lit ? '#ffd27a' : '#8fb4ff';
    this.light.x = device === 'touch' ? 1180 : 1256;
    const action = w.status === 'play' ? actionFor(w) : null;
    const name = action ? ACTIONS[action.kind]! : '';
    this.commands.sync(device, this.game.controls.bindings, name, asked);
    this.boss.sync(w, dt);
    this.touch.visible = device === 'touch';
    if (this.touch.visible) this.touch.sync(touch, name);
  }
}
