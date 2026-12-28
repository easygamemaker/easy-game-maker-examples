// Hot path: mutates in place for per-frame speed.
import { CircleShape, Group, Sprite, type App } from 'easy-game-maker';
import { BUTTONS, PAUSE, STICK, type TouchPad } from '../input/touch';
import { RES, VIEW } from '../view/screen';
import { bake, FONT, label, widthOf, type Ctx } from './label';

const INK = '#0b102473';
const EDGE = '#c9d6ff8c';
/** The controls are all in the lower part of the screen. */
const TOP = 370;
const USE = BUTTONS.find((b) => b.id === 'use')!;

function write(ctx: Ctx, text: string, x: number, y: number, size: number): void {
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillText(text, x, y + 1);
}

/** Buttons and names that never change, in one picture. */
function panel(ctx: Ctx): void {
  ctx.translate(0, -TOP);
  ctx.lineWidth = 3;
  for (const b of BUTTONS) {
    ctx.fillStyle = INK;
    ctx.strokeStyle = b.id === 'attack' ? '#ff5a6e' : EDGE;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (b !== USE) write(ctx, b.label, b.x, b.y, b.id === 'attack' ? 26 : 21);
  }
  write(ctx, 'Andar', STICK.x, STICK.y - STICK.r - 16, 20);
  write(ctx, 'Abaixar', STICK.x, STICK.y + STICK.r + 18, 20);
}

function pauseButton(ctx: Ctx): void {
  const { r } = PAUSE;
  ctx.fillStyle = INK;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(r, r, r - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(r - 9, r - 10, 6, 20);
  ctx.fillRect(r + 3, r - 10, 6, 20);
}

/** The stick and the buttons drawn under the thumbs. */
export class TouchButtons extends Group {
  private readonly base = new CircleShape({ x: STICK.x, y: STICK.y, radius: STICK.r, fill: INK, stroke: EDGE, strokeWidth: 3 });
  private readonly thumb = new CircleShape({ x: STICK.x, y: STICK.y, radius: 38, fill: '#c9d6ff' });
  private readonly pressed = BUTTONS.map((b) => ({ id: b.id, disc: new CircleShape({ x: b.x, y: b.y, radius: b.r, fill: '#c9d6ff' }) }));
  private readonly use = label('', USE.x, USE.y + 1, 21, '#ffffff', 'center');

  constructor(app: App) {
    super();
    const buttons = new Sprite({ texture: bake(app, 'touch-panel', VIEW.w, VIEW.h - TOP, panel), x: 0, y: TOP, width: VIEW.w, height: VIEW.h - TOP });
    buttons.anchorX = buttons.anchorY = 0;
    this.thumb.alpha = 0.6;
    const pause = new Sprite({ texture: bake(app, 'touch-pause', PAUSE.r * 2, PAUSE.r * 2, pauseButton), x: PAUSE.x, y: PAUSE.y, width: PAUSE.r * 2, height: PAUSE.r * 2 });
    this.add(buttons, pause, this.base, this.thumb, ...this.pressed.map((p) => p.disc), this.use);
  }

  /** `action` is what the use button would do now, or empty when there is nothing near. */
  sync(pad: TouchPad, action: string): void {
    const { x, y, dx, dy } = pad.stick;
    Object.assign(this.base, { x, y });
    Object.assign(this.thumb, { x: x + dx, y: y + dy });
    for (const { id, disc } of this.pressed) {
      const held = pad.isHeld(id);
      disc.visible = held || (id === 'use' && action !== '');
      disc.alpha = held ? 0.5 : 0.25;
    }
    this.use.text = action || USE.label;
    this.use.alpha = action ? 1 : 0.35;
    this.use.scaleX = this.use.scaleY = Math.min(1, (USE.r * 2 - 12) / widthOf(this.use.text, 21)) / RES;
  }
}
