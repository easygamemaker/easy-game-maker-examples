// Hot path: mutates in place for per-frame speed.
import type { App, KeyEvent2D } from 'easy-game-maker';
import { NO_INPUT, quantizeAim, type Input } from '../sim/input';
import { RES } from '../view/screen';
import { canBind, canBindButton, DEFAULT_BINDINGS, type Bindings } from './bindings';
import { firstDevice, padBrand, type Device } from './device';
import { readKeys } from './keyboard';
import { readPad, type Intent, type PadState } from './pad';
import { Mute, Nav, type NavKey, type NavState } from './nav';
import { TouchPad } from './touch';

const PRESSES = ['down', 'jump', 'attack', 'roll', 'focus', 'aiming', 'swap', 'use'] as const;
const PAD = { ok: 0, back: 1, help: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;
const TILT = 0.6;
/** Who waits for a button. `done` gets it, or null: `refused` when that one cannot be used and the wait goes on. */
interface Listener { readonly device: Device; readonly done: (answer: string | number | null, refused: boolean) => void; ready: boolean }
interface Spot { readonly x: number; readonly y: number }
const isBusy = (p: PadState): boolean => p.buttons.some(Boolean) || Math.hypot(p.left.x, p.left.y) > 0.4 || Math.hypot(p.right.x, p.right.y) > 0.4;

/** Reads keyboard with mouse, gamepad and touch, and knows which one the player is using. */
export class Controls {
  readonly touch = new TouchPad();
  private _device: Device = firstDevice();
  /** The keys and buttons the player chose. */
  bindings: Bindings = DEFAULT_BINDINGS;
  /** Buttons of the mouse that are down, as `Mouse0`. */
  private readonly mouse = new Set<string>();
  private listener: Listener | null = null;
  private readonly nav = new Nav();
  private readonly mute = new Mute<(typeof PRESSES)[number]>();
  /** Keys pressed since the last frame, so a very short press still counts in a menu. */
  private readonly struck = new Set<string>();
  /** The same for the game: presses since the last tick, with `Mouse0` and `Mouse2` for the buttons. */
  private readonly fresh = new Set<string>();
  private clicked: Spot | null = null;
  private hovered: Spot | null = null;
  /** Where the mouse aims, in units of the stage. It only aims after it was used: before that its place means nothing. */
  private pointed: Spot | null = null;
  private _away = false;

  constructor(private readonly app: App) {
    const { canvas } = app;
    const mouse = (): void => { this._device = 'keyboard'; };
    const spot = (e: MouseEvent): Spot => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * (canvas.width / RES), y: ((e.clientY - r.top) / r.height) * (canvas.height / RES) };
    };
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Without this the browser repeats every touch as a mouse click.
    for (const kind of ['touchstart', 'touchend'] as const) canvas.addEventListener(kind, (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('mousemove', (e) => {
      mouse();
      this.pointed = this.hovered = spot(e);
    });
    canvas.addEventListener('mousedown', (e) => {
      mouse();
      this.pointed = spot(e);
      this.fresh.add(`Mouse${e.button}`);
      this.struck.add(`Mouse${e.button}`);
      this.mouse.add(`Mouse${e.button}`);
      if (e.button === 0) this.clicked = spot(e);
      // The middle button would start the scroll of the browser.
      if (e.button === 1) e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => {
      this.mouse.delete(`Mouse${e.button}`);
    });
    app.input.on('keydown', ({ code, repeat }: KeyEvent2D) => {
      mouse();
      if (repeat) return;
      this.struck.add(code);
      this.fresh.add(code);
    });
    const away = (): void => {
      this.mouse.clear();
      this.touch.clear();
      this._away = true;
      // The click that brings the player back is not the answer to the question.
      const { listener } = this;
      this.listener = null;
      listener?.done(null, false);
    };
    window.addEventListener('blur', away);
    // A hidden tab gets no frames, so leaving is noted here and read when the player is back.
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
    this.listenToTouch(canvas, spot);
  }

  private listenToTouch(canvas: HTMLCanvasElement, spot: (e: PointerEvent) => Spot): void {
    const on = (kind: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', act: (e: PointerEvent) => void): void =>
      canvas.addEventListener(kind, (e) => { if (e.pointerType === 'touch') act(e); });
    on('pointerdown', (e) => {
      this._device = 'touch';
      const { x, y } = spot(e);
      this.clicked = { x, y };
      this.touch.down(e.pointerId, x, y);
    });
    on('pointermove', (e) => {
      const { x, y } = spot(e);
      this.touch.move(e.pointerId, x, y);
    });
    on('pointerup', (e) => this.touch.up(e.pointerId));
    on('pointercancel', (e) => this.touch.up(e.pointerId));
  }

  /** Whether the player left the window since the last `takeAway`. */
  get away(): boolean {
    return this._away;
  }

  takeAway(): boolean {
    const { _away } = this;
    this._away = false;
    return _away;
  }

  get device(): Device {
    return this._device;
  }

  /** First pad that answers, with its brand. */
  private pad(): PadState | null {
    const g = this.app.gamepad;
    if (!g.isConnected) return null;
    const pads = navigator.getGamepads();
    const slot = pads.findIndex((p) => p !== null && g.isConnectedAt(p.index));
    const found = pads[slot];
    if (!found) return null;
    const state = { buttons: found.buttons.map((_, i) => g.isButtonDown(i, slot)), left: g.leftStick(slot), right: g.rightStick(slot) };
    if (isBusy(state)) this._device = padBrand(found.id);
    return state;
  }

  private keyboard(chestX: number, chestY: number): Intent {
    const { pointed } = this;
    return {
      ...readKeys(this.bindings.keys, (code) => this.mouse.has(code) || this.fresh.has(code) || this.app.input.isKeyDown(code)),
      aim: pointed ? Math.atan2(pointed.y - chestY, pointed.x - chestX) : null,
    };
  }

  /** `chestX` and `chestY` are where the player is on the screen: the mouse aims from there. `face` is the aim of who does not aim. */
  read(chestX: number, chestY: number, face: -1 | 1): Input {
    const pad = this.pad();
    const sources: Partial<Record<Device, Intent>> = { keyboard: this.keyboard(chestX, chestY), touch: this.touch.read() };
    const played = pad ? readPad(pad, this.bindings.pad) : null;
    this.fresh.clear();
    const all = [sources.keyboard!, sources.touch!, ...(played ? [played] : [])];
    const main = this._device === 'keyboard' ? sources.keyboard! : this._device === 'touch' ? sources.touch! : played;
    const presses = Object.fromEntries(PRESSES.map((k) => [k, this.mute.filter(k, all.some((i) => i[k]))])) as Pick<Input, (typeof PRESSES)[number]>;
    return {
      ...NO_INPUT, ...presses,
      moveX: all.find((i) => i.moveX !== 0)?.moveX ?? 0,
      aim: quantizeAim(main?.aim ?? (face > 0 ? 0 : Math.PI)),
    };
  }

  /** Waits for the next key or button instead of moving in the menu. Escape, a tap and pressing on the other device give up. */
  listen(done: Listener['done']): void {
    this.handOver();
    this.listener = { device: this._device, done, ready: false };
  }

  get listening(): boolean {
    return this.listener !== null;
  }

  /** Looks for the answer of who is choosing a button. */
  private hear(pad: PadState | null): void {
    const listener = this.listener!;
    const [key] = this.struck;
    const { clicked } = this;
    this.struck.clear();
    this.clicked = null;
    const buttons = pad?.buttons ?? [];
    // The press that opened the question has to be let go first.
    if (!buttons.some(Boolean)) listener.ready = true;
    const button = listener.ready ? buttons.findIndex((on) => on) : -1;
    const answer = listener.device === 'keyboard' ? key : button >= 0 ? button : undefined;
    const [menu, help] = [buttons[PAD.start], buttons[PAD.help]];
    const givenUp = key === 'Escape' || (listener.ready && (menu || help)) || (this._device === 'touch' && clicked !== null) || (listener.device !== 'keyboard' && key !== undefined);
    if (answer === undefined && !givenUp) return;
    if (!givenUp && !(typeof answer === 'string' ? canBind(answer) : canBindButton(answer!))) {
      listener.ready = false;
      listener.done(null, true);
      return;
    }
    this.listener = null;
    listener.done(givenUp ? null : answer!, false);
    // The chosen button must not also move the menu.
    this.handOver();
  }

  /** What the player asked of the menus in this frame, from any device. */
  menu(dt: number): NavKey[] {
    const pad = this.pad();
    if (this.listener) {
      this.hear(pad);
      return [];
    }
    const button = (i: number): boolean => pad?.buttons[i] ?? false;
    const { x, y } = pad?.left ?? { x: 0, y: 0 };
    const keys = (down: (code: string) => boolean): NavState => ({
      up: down('ArrowUp') || down('KeyW'), down: down('ArrowDown') || down('KeyS'),
      left: down('ArrowLeft') || down('KeyA'), right: down('ArrowRight') || down('KeyD'),
      ok: down('Enter') || down('NumpadEnter') || down('Space'), back: down('Escape'),
      pause: down('Escape') || down('KeyP'), help: down('KeyH'),
    });
    const struck = keys((k) => this.struck.has(k));
    const held = keys((k) => this.app.input.isKeyDown(k) || this.struck.has(k));
    const state: NavState = {
      up: held.up || button(PAD.up) || y < -TILT,
      down: held.down || button(PAD.down) || y > TILT,
      left: held.left || button(PAD.left) || x < -TILT,
      right: held.right || button(PAD.right) || x > TILT,
      ok: held.ok || button(PAD.ok),
      back: held.back || button(PAD.back),
      pause: held.pause || button(PAD.start),
      help: held.help || button(PAD.help),
    };
    this.struck.clear();
    return this.nav.step(state, dt, struck);
  }

  /** Place of the last click or tap that nobody took yet, in stage units. */
  takeClick(): Spot | null {
    const { clicked } = this;
    this.clicked = null;
    return clicked;
  }

  /** New place of the mouse, or null when it did not move. */
  takeHover(): Spot | null {
    const { hovered } = this;
    this.hovered = null;
    return hovered;
  }

  /** Between a menu and the game: what is still pressed does not leak into the other side. */
  handOver(): void {
    this.listener = null;
    this.nav.reset();
    this.mute.all(PRESSES);
    this.struck.clear();
    this.fresh.clear();
    this.clicked = this.hovered = null;
    this.touch.handOver();
  }
}
