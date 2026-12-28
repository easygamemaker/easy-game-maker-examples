// Hot path: mutates in place for per-frame speed.
import { CircleShape, Group, Light, Sprite } from 'easy-game-maker';
import { NOISE } from '../sim/tuning';
import { flightOf, handOf, isAiming, type Flight } from '../sim/tools';
import { actionPoint } from '../sim/interact';
import type { World } from '../sim/world';
import type { Art } from './art';
import { bake } from '../ui/label';

const DOTS = 26;
/** One dot of the path every so many ticks. */
const EVERY = 3;
const SCALE = { dart: 0.4, bomb: 0.42, scroll: 0.62 } as const;
const COLOR = { lamp: [1.5, 0.95, 0.2, 1], wall: [0.75, 0.93, 1, 1] } as const;

/** Tools in the hand, their path, in flight and stuck in walls, plus the scroll and the marker of what can be used. */
export class Items {
  readonly lit = new Group();
  /** Always bright, over the darkness. */
  readonly bright = new Group();
  private readonly dots: Sprite[];
  private readonly target: CircleShape;
  private readonly reach: CircleShape;
  private readonly hand: Sprite;
  private readonly flying: Sprite[] = [];
  private readonly scroll: Sprite | null;
  private readonly scrollLight: Light | null;
  private readonly marker: Sprite;
  private time = 0;
  private shown = 0;

  constructor(private readonly art: Art, private readonly w: World) {
    const dot = bake(art.app, 'path-dot', 10, 10, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(5, 5, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    this.dots = Array.from({ length: DOTS }, () => new Sprite({ texture: dot, x: 0, y: 0, width: 10, height: 10 }));
    this.target = new CircleShape({ x: 0, y: 0, radius: 16, fill: '#00000000', stroke: '#ffffff', strokeWidth: 3 });
    this.reach = new CircleShape({ x: 0, y: 0, radius: NOISE.bomb, fill: '#ffd98a10', stroke: '#ffd98a70', strokeWidth: 2 });
    this.hand = art.sprite('item-dart', 0, 0);
    const chevron = bake(art.app, 'use-marker', 24, 18, (ctx) => {
      ctx.fillStyle = '#ffd98a';
      ctx.strokeStyle = '#241a08';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.lineTo(22, 2);
      ctx.lineTo(12, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    this.marker = new Sprite({ texture: chevron, x: 0, y: 0, width: 24, height: 18 });
    this.scroll = w.scroll ? art.sprite('item-scroll', w.scroll.x, w.scroll.y - 26) : null;
    this.scrollLight = w.scroll ? art.app.lighting.add(new Light({ x: w.scroll.x, y: w.scroll.y - 26, radius: 90, intensity: 0.8, color: '#ffd98a', castShadows: false })) : null;
    if (this.scroll) this.lit.add(this.scroll);
    this.bright.add(this.reach, ...this.dots, this.target, this.hand, this.marker);
  }

  /** A dart that missed stays where it hit, half in the wall. */
  stick(x: number, y: number, angle: number): void {
    const s = this.art.sprite('item-dart', x - Math.cos(angle) * 14, y - Math.sin(angle) * 14);
    s.scaleX = s.scaleY = SCALE.dart;
    s.rotation = angle;
    this.lit.add(s);
  }

  sync(alpha: number, real: number, handX: number, handY: number): void {
    this.time += real;
    this.syncAim(real, handX, handY);
    this.syncFlying(alpha);
    const { w, scroll, scrollLight } = this;
    if (scroll && scrollLight) {
      scroll.visible = scrollLight.visible = w.scroll !== null;
      if (w.scroll) scroll.y = w.scroll.y - 26 + Math.sin(this.time * 2.6) * 4;
      scroll.scaleX = scroll.scaleY = SCALE.scroll;
    }
    const at = w.status === 'play' ? actionPoint(w) : null;
    this.marker.visible = at !== null;
    if (at) Object.assign(this.marker, { x: at.x, y: at.y - 6 + Math.sin(this.time * 6) * 3 });
  }

  /** Hides what only makes sense while playing. */
  rest(): void {
    for (const s of [...this.dots, ...this.flying, this.target, this.reach, this.hand, this.marker]) s.visible = false;
  }

  private syncAim(real: number, handX: number, handY: number): void {
    const { w } = this;
    const aiming = isAiming(w);
    this.shown = aiming ? Math.min(1, this.shown + real * 9) : 0;
    this.hand.visible = this.target.visible = aiming;
    this.reach.visible = aiming && w.item === 'bomb';
    if (!aiming) {
      for (const d of this.dots) d.visible = false;
      return;
    }
    const angle = (w.aim / 256) * Math.PI * 2;
    const flight = flightOf(w, angle);
    const color = flight.hit === 'lamp' ? COLOR.lamp : COLOR.wall;
    // The path starts at the hand that is drawn, which moves smoothly between ticks.
    const [hx, hy] = handOf(w);
    this.path(flight, handX - hx, handY - hy, color);
    Object.assign(this.target, { x: flight.end.x, y: flight.end.y });
    this.target.strokeColor = [...color];
    this.target.scaleX = this.target.scaleY = 1 + Math.sin(this.time * 9) * 0.14;
    Object.assign(this.reach, { x: flight.end.x, y: flight.end.y, alpha: this.shown });
    this.reach.scaleX = this.reach.scaleY = 0.8 + 0.2 * this.shown;
    this.art.pose(this.hand, `item-${w.item}`, 1);
    Object.assign(this.hand, { x: handX + Math.cos(angle) * 16, y: handY + Math.sin(angle) * 10, scaleX: SCALE[w.item], scaleY: SCALE[w.item], rotation: w.item === 'dart' ? angle : 0 });
  }

  private path(flight: Flight, dx: number, dy: number, color: readonly number[]): void {
    const { points } = flight;
    const march = (this.time * 14) % EVERY;
    this.dots.forEach((d, i) => {
      const at = i * EVERY + march + 1;
      const from = points[Math.floor(at)];
      const to = points[Math.floor(at) + 1];
      d.visible = from !== undefined && to !== undefined;
      if (!from || !to) return;
      const k = at % 1;
      const near = Math.max(0, 1 - at / 12);
      d.x = from.x + (to.x - from.x) * k + dx * near;
      d.y = from.y + (to.y - from.y) * k + dy * near;
      d.scaleX = d.scaleY = 1.25 - (i / DOTS) * 0.55;
      d.alpha = this.shown * (0.95 - (i / DOTS) * 0.6);
      d.tint = [color[0]!, color[1]!, color[2]!, 1];
    });
  }

  private syncFlying(alpha: number): void {
    const { thrown } = this.w;
    while (this.flying.length < thrown.length) {
      const s = this.art.sprite('item-dart', 0, 0);
      this.flying.push(s);
      this.bright.add(s);
    }
    this.flying.forEach((s, i) => {
      const t = thrown[i];
      s.visible = t !== undefined;
      if (!t) return;
      this.art.pose(s, `item-${t.kind}`, 1);
      s.x = t.x + (t.vx * (alpha - 1)) / 60;
      s.y = t.y + (t.vy * (alpha - 1)) / 60;
      s.scaleX = s.scaleY = SCALE[t.kind] * 1.15;
      s.rotation = t.kind === 'dart' ? Math.atan2(t.vy, t.vx) : this.time * 13;
    });
  }
}
