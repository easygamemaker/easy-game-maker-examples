// Hot path: mutates in place for per-frame speed.
import { eightWay, type Intent } from './pad';

type ButtonId = 'jump' | 'roll' | 'attack' | 'aiming' | 'swap' | 'focus' | 'use';
export interface TouchButton { readonly id: ButtonId; readonly label: string; readonly x: number; readonly y: number; readonly r: number }

/** Resting place of the stick, in the 1280 x 720 screen. */
export const STICK = { x: 160, y: 560, r: 92 } as const;
/** Fingers left of this line move the stick. */
const HALF = 560;
const DEAD = 18;
const DUCK = 40;

/** Buttons under the right thumb. The most used one is the largest. */
export const BUTTONS: readonly TouchButton[] = [
  { id: 'attack', label: 'Cortar', x: 1176, y: 584, r: 66 },
  { id: 'jump', label: 'Pular', x: 1046, y: 648, r: 52 },
  { id: 'roll', label: 'Rolar', x: 1042, y: 532, r: 46 },
  { id: 'aiming', label: 'Lançar', x: 926, y: 638, r: 46 },
  { id: 'focus', label: 'Foco', x: 1100, y: 424, r: 42 },
  { id: 'use', label: 'Usar', x: 1212, y: 452, r: 46 },
  { id: 'swap', label: 'Trocar', x: 924, y: 532, r: 38 },
];

/** Opens the pause. It is not a command of the fight, so it stays out of the list. */
export const PAUSE = { x: 1232, y: 42, r: 28 } as const;

interface Finger { readonly button: TouchButton | null; readonly fromX: number; readonly fromY: number; x: number; y: number }

/** Turns fingers on the screen into commands: a stick on the left and buttons on the right. */
export class TouchPad {
  private readonly fingers = new Map<number, Finger>();
  /** Buttons pressed since the last reading, so a very short tap still counts. */
  private readonly tapped = new Set<ButtonId>();
  private aim: number | null = null;

  down(id: number, x: number, y: number): void {
    const button = BUTTONS.find((b) => Math.hypot(b.x - x, b.y - y) <= b.r * 1.15) ?? null;
    if (!button && x > HALF) return;
    this.fingers.set(id, { button, fromX: x, fromY: y, x, y });
    if (button) this.tapped.add(button.id);
    if (button?.id === 'aiming') this.aim = null;
  }

  move(id: number, x: number, y: number): void {
    const f = this.fingers.get(id);
    if (!f) return;
    f.x = x;
    f.y = y;
    const [dx, dy] = [x - f.fromX, y - f.fromY];
    if (f.button?.id === 'aiming' && Math.hypot(dx, dy) > DEAD) this.aim = Math.atan2(dy, dx);
  }

  up(id: number): void {
    this.fingers.delete(id);
  }

  /** Between a menu and the game: the thumb on the stick stays, the buttons start again. */
  handOver(): void {
    for (const [id, f] of this.fingers) if (f.button) this.fingers.delete(id);
    this.tapped.clear();
  }

  clear(): void {
    this.fingers.clear();
    this.tapped.clear();
  }

  isHeld(id: ButtonId): boolean {
    return [...this.fingers.values()].some((f) => f.button?.id === id);
  }

  /** Place of the stick: its base and how far the thumb is from it. */
  get stick(): { x: number; y: number; dx: number; dy: number } {
    const f = [...this.fingers.values()].find((v) => !v.button);
    if (!f) return { x: STICK.x, y: STICK.y, dx: 0, dy: 0 };
    const [dx, dy] = [f.x - f.fromX, f.y - f.fromY];
    const over = Math.max(1, Math.hypot(dx, dy) / STICK.r);
    return { x: f.fromX, y: f.fromY, dx: dx / over, dy: dy / over };
  }

  read(): Intent {
    const { dx, dy } = this.stick;
    const on = (id: ButtonId): boolean => this.isHeld(id) || this.tapped.has(id);
    const intent: Intent = {
      moveX: Math.abs(dx) < DEAD ? 0 : dx > 0 ? 1 : -1,
      down: dy > DUCK && dy > Math.abs(dx) * 0.7,
      jump: on('jump'), roll: on('roll'), attack: on('attack'), use: on('use'),
      swap: on('swap'), focus: on('focus'), aiming: on('aiming'),
      aim: this.aim ?? (Math.hypot(dx, dy) > DEAD ? eightWay(Math.atan2(dy, dx)) : null),
    };
    this.tapped.clear();
    if (!intent.aiming) this.aim = null;
    return intent;
  }
}
