import { Sprite, type App, type Texture } from 'easy-game-maker';
import { bindingsTag, type Bindings } from '../input/bindings';
import type { Device } from '../input/device';
import { COMMANDS, keyFor, SYSTEM } from '../input/prompts';
import { capWidth, keycap, write } from './Commands';
import { bake, FONT, type Ctx } from './label';

export const CARD = { w: 700, h: 400 } as const;
const LINE = 52;
const NAMES: Readonly<Record<Device, string>> = { keyboard: 'Teclado e mouse', xbox: 'Controle Xbox', playstation: 'Controle PlayStation', touch: 'Toque na tela' };
/** What each command is for, in a few words. */
const LABELS: Readonly<Record<string, string>> = {
  move: 'Andar', jump: 'Pular e subir paredes', down: 'Abaixar e andar sem ruído', roll: 'Rolar', attack: 'Cortar e rebater balas',
  aiming: 'Segurar mira, soltar lança', swap: 'Trocar dardo e bomba', focus: 'Foco (câmera lenta)', use: 'Esconder, abrir, gancho',
};

function draw(ctx: Ctx, device: Device, bindings: Bindings): void {
  ctx.fillStyle = 'rgba(6, 8, 18, 0.86)';
  ctx.beginPath();
  ctx.roundRect(0, 0, CARD.w, CARD.h, 6);
  ctx.fill();
  ctx.fillStyle = '#d3203c';
  ctx.fillRect(0, 0, 5, CARD.h);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(NAMES[device], 32, 40);
  const rows = [
    ...COMMANDS.map((c) => ({ label: LABELS[c.id] ?? c.label, keys: keyFor(c.id, device, bindings) })),
    ...SYSTEM[device].map((s) => ({ label: s.label, keys: [s.key] })),
  ];
  const perColumn = Math.ceil(rows.length / 2);
  rows.forEach(({ label, keys }, i) => {
    const x = 32 + Math.floor(i / perColumn) * 344;
    const y = 96 + (i % perColumn) * LINE;
    const total = keys.reduce((sum, k) => sum + capWidth(k), (keys.length - 1) * 4);
    // Long names of keys go over the text, short ones beside it.
    const wide = total > 84;
    keys.reduce((at, k) => at + keycap(ctx, k, at, wide ? y - 11 : y, '#b7c0dc') + 4, x);
    write(ctx, label, wide ? x : x + 84, wide ? y + 14 : y, 16);
  });
}

/** Every command with the keys of the device in use, for the menus. */
export class ControlsCard extends Sprite {
  private readonly pictures = new Map<Device, Texture>();
  private drawn: Bindings | null = null;

  constructor(private readonly app: App, x: number, y: number) {
    super({ x, y, width: CARD.w, height: CARD.h });
    this.anchorX = this.anchorY = 0;
    this.visible = false;
  }

  show(device: Device, bindings: Bindings): void {
    this.visible = true;
    if (bindings !== this.drawn) this.pictures.clear();
    this.drawn = bindings;
    const made = this.pictures.get(device) ?? bake(this.app, `card-${device}-${bindingsTag(bindings)}`, CARD.w, CARD.h, (ctx) => draw(ctx, device, bindings));
    this.pictures.set(device, made);
    this.texture = made;
  }
}
