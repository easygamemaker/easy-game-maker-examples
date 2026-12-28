// Hot path: mutates in place for per-frame speed.
import { Group, Light, Sprite, type App, type RectShape } from 'easy-game-maker';
import type { GuardKind } from '../sim/world';
import { bodyAt, cameraAt, killerAt, clipOf, drawingAt, END, inWhite, LANDS, paper, SHOT, splashOf, timeOf, type Cut, type Drop, type Rest, type Scene, type View } from './blowPlan';
import type { Falls } from './Falls';
import type { RoomView } from './RoomView';
import { VIEW } from './screen';
import { box } from './terrain';

type Tint = [number, number, number, number];
const INK: Tint = [0, 0, 0, 1];
const BLOOD: Tint = [0.62, 0.04, 0.1, 1];
const LIT: Tint = [1.12, 1.12, 1.12, 1];
const UNDER_LAMP: Tint = [0.82, 0.82, 0.82, 1];
/** Paper far beyond the screen, for any zoom. */
const PAPER = { w: 9000, h: 7000 } as const;
/** Distance between the bodies at the contact, so the blade touches and the silhouettes stay apart. */
const GAP: Readonly<Record<Cut, number>> = { side: 58, up: 46, down: 44 };
const BOSS_GAP = 22;
const NEAR = { guard: 3.6, boss: 3.9 } as const;
const HEIGHT = { chest: 52, reach: 70 } as const;
const FLOOR = 3;
const DROPS = { count: 34, slow: 0.55, fast: 1.3, drag: 3.2, gravity: 130, floor: 50 } as const;
const STROKE = { life: 0.3, long: 330, thick: 3.2 } as const;
/** Way the stroke of ink leans for each cut, for a blow to the right. */
const SLANT: Readonly<Record<Cut, number>> = { side: -0.14, up: -0.95, down: 0.95 };

export interface Blow {
  readonly kind: GuardKind;
  readonly index: number;
  readonly side: 1 | -1;
  /** How the player cut, or null when the blow came from far away. */
  readonly cut: Cut | null;
  readonly rest: Rest;
  /** A lamp of the room already shines where the victim falls. */
  readonly bright: boolean;
  /** 0 to 1, from the options. */
  readonly flashes: number;
  readonly tilt: number;
}

/** The end of a stage: silhouettes on paper, then the colours again while the camera leaves. */
export class LastBlow {
  private readonly group = new Group();
  private readonly page: RectShape;
  private readonly victim = new Sprite({ x: 0, y: 0, width: 1, height: 1 });
  private readonly killer = new Sprite({ x: 0, y: 0, width: 1, height: 1 });
  private readonly stroke: Sprite;
  private readonly drops: { readonly drop: Drop; readonly sprite: Sprite }[];
  private readonly lamp = new Light({ x: 0, y: 0, radius: 150, intensity: 0, color: '#ffd9a0', castShadows: false });
  private readonly scene: Scene;
  private readonly landing: number;
  private time = 0;
  private started = false;

  /** `onBack` runs when the colours return and `onLand` when the body reaches the floor. */
  constructor(private readonly app: App, private readonly falls: Falls, private readonly view: RoomView, private readonly blow: Blow, private readonly on: { readonly back: () => void; readonly land: () => void }) {
    const { kind, side, cut, rest } = blow;
    const { victim, killer } = view.bodies(blow.index);
    const gap = cut ? GAP[cut] + (kind === 'boss' ? BOSS_GAP : 0) : 0;
    const hand = Math.max(victim.y - HEIGHT.reach, Math.min(victim.y + HEIGHT.reach, killer.y));
    this.scene = {
      side, near: kind === 'boss' ? NEAR.boss : NEAR.guard, tilt: blow.tilt,
      victim: { from: victim, to: rest.victim, lands: LANDS[kind] },
      ...(cut ? { killer: { from: { x: victim.x - side * gap, y: hand }, to: rest.killer, lands: LANDS[cut] } } : {}),
    };
    this.landing = timeOf(LANDS[kind]);
    this.page = box(victim.x - PAPER.w / 2, victim.y - PAPER.h / 2, PAPER.w, PAPER.h, paper(blow.flashes));
    this.drops = splashOf(DROPS.count).map((drop) => ({ drop, sprite: this.ink() }));
    this.stroke = this.ink();
    this.killer.visible = cut !== null;
    this.group.add(this.page, ...this.drops.map((d) => d.sprite), this.victim, this.killer, this.stroke);
    app.lighting.add(this.lamp);
    view.lit.add(this.group);
  }

  static ready(falls: Falls, kind: GuardKind, cut: Cut | null): boolean {
    return falls.has(clipOf(kind)) && (cut === null || falls.has(clipOf(cut)));
  }

  private ink(): Sprite {
    const s = new Sprite({ texture: this.falls.dot, x: 0, y: 0, width: 1, height: 1 });
    s.anchorX = s.anchorY = 0.5;
    s.tint = [...INK];
    return s;
  }

  get white(): boolean {
    return inWhite(this.time);
  }

  get over(): boolean {
    return this.time >= END;
  }

  /** Runs after the room is drawn: covers it and takes the camera. */
  update(real: number): void {
    const before = this.time;
    // The first picture is the contact itself.
    if (this.started) this.time = Math.min(END, this.time + real);
    this.started = true;
    const t = this.time;
    if (inWhite(before) && !inWhite(t)) this.on.back();
    if (before < this.landing && t >= this.landing) this.on.land();
    this.app.lighting.enabled = !this.white;
    this.page.visible = this.white;
    this.view.cover(this.white ? 'all' : 'bodies', this.group, this.blow.index, this.blow.cut !== null);
    this.pose(t);
    this.splash(t);
    this.aim(t);
  }

  private pose(t: number): void {
    const { kind, side, cut } = this.blow;
    const show = (s: Sprite, clip: ReturnType<typeof clipOf>, face: number, at: { x: number; y: number }): void => {
      this.falls.pose(s, clip, drawingAt(t, this.falls.count(clip)), face);
      s.x = at.x;
      s.y = at.y + FLOOR;
      s.tint = this.white ? INK : this.blow.bright ? UNDER_LAMP : LIT;
    };
    const at = bodyAt(this.scene.victim, t);
    show(this.victim, clipOf(kind), -side, at);
    if (cut) show(this.killer, clipOf(cut), side, killerAt(t, this.scene)!);
    const leaving = Math.max(0, (t - SHOT.white - SHOT.close) / SHOT.out);
    Object.assign(this.lamp, { x: at.x, y: at.y - 60, intensity: this.white || kind === 'boss' || this.blow.bright ? 0 : 0.6 * (1 - leaving) });
  }

  private splash(t: number): void {
    const { side, cut } = this.blow;
    const { from } = this.scene.victim;
    const y = from.y - HEIGHT.chest;
    const tint = this.white ? INK : BLOOD;
    for (const { drop, sprite } of this.drops) {
      const q = Math.max(0, Math.min(t, SHOT.white) * DROPS.slow + Math.max(0, t - SHOT.white) * DROPS.fast - drop.late);
      const slowed = Math.exp(-DROPS.drag * q);
      const gone = (drop.speed * (1 - slowed)) / DROPS.drag;
      const [cos, sin] = [Math.cos(drop.angle), Math.sin(drop.angle)];
      const fallen = sin * gone + DROPS.gravity * q * q;
      const [vx, vy] = [cos * drop.speed * slowed, sin * drop.speed * slowed + 2 * DROPS.gravity * q];
      sprite.visible = q > 0 && fallen < DROPS.floor;
      sprite.x = from.x + side * (cos * gone - 4);
      sprite.y = y + fallen;
      sprite.width = drop.size * (1 + Math.min(5, Math.hypot(vx, vy) / 70));
      sprite.height = drop.size;
      sprite.rotation = Math.atan2(vy, vx * side);
      sprite.tint = tint;
    }
    const k = Math.min(1, t / STROKE.life);
    this.stroke.visible = k < 1;
    Object.assign(this.stroke, {
      x: from.x + side * 10, y: y + 2, width: STROKE.long * (1 - k * 0.35), height: STROKE.thick * (1 - k) ** 1.5,
      rotation: side * (cut ? SLANT[cut] : 0),
    });
  }

  /** Takes the room from where the normal camera left it. */
  private aim(t: number): void {
    const { lit } = this.view;
    const base: View = { zoom: lit.scaleX, x: (VIEW.w / 2 - lit.x) / lit.scaleX, y: (VIEW.h / 2 - lit.y) / lit.scaleX };
    const c = cameraAt(t, base, this.scene);
    const [cos, sin] = [Math.cos(c.roll) * c.zoom, Math.sin(c.roll) * c.zoom];
    lit.scaleX = lit.scaleY = c.zoom;
    lit.rotation = c.roll;
    lit.x = VIEW.w / 2 - (c.x * cos - c.y * sin);
    lit.y = VIEW.h / 2 - (c.x * sin + c.y * cos);
  }

  /** Gives the room back. */
  close(): void {
    this.view.cover('none', this.group, this.blow.index, false);
    this.view.lit.remove(this.group);
    this.view.lit.rotation = 0;
    if (this.blow.cut) this.view.rise();
    this.app.lighting.remove(this.lamp);
    this.app.lighting.enabled = true;
  }
}
