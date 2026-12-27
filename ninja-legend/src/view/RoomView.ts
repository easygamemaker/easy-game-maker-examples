// Hot path: mutates in place for per-frame speed.
import { CircleShape, Group, Light, LineShape, RectShape, Sprite, Text, type App, type DisplayObject, type Texture } from 'easy-game-maker';
import type { Guard } from '../sim/guard';
import type { Cut } from './blowPlan';
import { LAMP, LANTERN, PLAYER, TILE } from '../sim/tuning';
import { playerLit } from '../sim/vision';
import type { GameEvent, World } from '../sim/world';
import { guardFrame, hidesAt, playerFrame, RUN } from './anim';
import type { Lights } from './arc';
import type { Art, ArtName } from './art';
import { Fixtures } from './Fixtures';
import { Fx } from './Fx';
import { Items } from './Items';
import type { Look as PlaceLook } from './looks';
import { RES } from './screen';
import { box, buildTerrain, occludersOf } from './terrain';

interface Spot { x: number; y: number }
/** Counters a guard view keeps so its drawings follow what it is doing, in ticks and pixels. */
interface GuardView {
  readonly sprite: Sprite; readonly lantern: Light | null; readonly glow: Light | null; readonly icon: Text; readonly meter: RectShape;
  last: Spot; dist: number; sinceAlert: number; sinceAway: number; sinceDeath: number; name: ArtName; pooled: boolean; aside: number; airborne: boolean; fell: number;
}
/** What a character looked like at one moment, for the rewind. */
interface Look { readonly name: ArtName; readonly x: number; readonly y: number; readonly face: number; readonly alpha: number }

const REWIND_FRAMES = 420;
const DEATH_FLIGHT = { ticks: 26, reach: 74, height: 34 } as const;
const FAR = 9999;
/** Drawings of the run where a foot takes the weight. */
const STEPS: ReadonlySet<string> = new Set(['akemi-run-3', `akemi-run-${3 + RUN.frames / 2}`]);
/** The blades of the master, which are not bullets. */
const STEEL = [0.86, 0.93, 1, 1] as const;
const INK = [0.02, 0.02, 0.04, 1] as [number, number, number, number];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Farthest the player may be from who she cuts to be in the same picture. */
const CLOSE = 170;
/** Ticks added to those of a landing, to get up slower. */
const RISE = 5;

/** Draws a room. The lit world is one group and what must always read is another, both under the camera. */
export class RoomView {
  readonly lit = new Group();
  readonly marks = new Group();
  readonly focus = new Group();
  private readonly backdrop: Sprite[] = [];
  private readonly player: Sprite;
  private readonly glow = new Light({ radius: 110, intensity: 0.64, color: '#e6e9ff', castShadows: false });
  private readonly guards: GuardView[];
  private readonly lamps: { light: Light; sprite: Sprite }[];
  private readonly rings: { shape: CircleShape; age: number; size: number; power: number }[] = [];
  private readonly shots: LineShape[] = [];
  readonly fx: Fx;
  private readonly fixtures: Fixtures;
  private readonly items: Items;
  /** Called when a foot touches the floor. */
  onStep: () => void = () => undefined;
  private last: Spot;
  private doorsOpen = 0;
  private dist = 0;
  /** The swing in course cut someone, so it shows its longest pose at once. */
  private hit = false;
  private sinceLand = FAR;
  private sinceThrow = FAR;
  private sinceDeath = 0;
  private lastDeflect = -1;
  private away = 1;
  private frame: ArtName = 'akemi-idle';
  private readonly tape: Look[][] = [];
  /** The last kill: who fell, which way, and how the player cut, if she was close. */
  private blow: { readonly index: number; readonly side: 1 | -1; readonly cut: Cut | null } | null = null;
  private readonly covered = new Map<DisplayObject, boolean>();

  constructor(private readonly app: App, private readonly art: Art, private readonly w: World, lights: Lights, far: Texture, private readonly look: PlaceLook) {
    // First of all: it takes every light away, and the strings of lanterns bring theirs.
    const L = app.lighting;
    L.reset();
    for (let i = 0; i < look.far.times; i++) {
      const s = new Sprite({ texture: far, x: i * look.far.w, y: look.far.y, width: look.far.w, height: look.far.h });
      s.anchorX = 0;
      s.anchorY = 0;
      s.tint = [...look.far.tint];
      this.backdrop.push(s);
      this.lit.add(s);
    }
    this.decorate();
    this.lit.add(buildTerrain(w, art, look));
    this.fx = new Fx(art, lights);
    this.lit.add(this.fx.stains);
    L.layer = this.lit;
    L.haze = 0.32;
    L.bleed = 14;
    L.setOccluders(occludersOf(w));
    this.fixtures = new Fixtures(art, w);
    this.lit.add(this.fixtures.lit);
    this.marks.add(this.fixtures.bright);
    this.lamps = w.lamps.map((lamp) => {
      const sprite = art.sprite('lamp', lamp.x, lamp.y + 8);
      sprite.height = 46;
      const light = L.add(new Light({
        x: lamp.x, y: lamp.y, radius: LAMP.range, direction: Math.PI / 2, spread: LAMP.halfAngle * 2,
        color: look.lamp[0], intensity: look.lamp[1], softness: 0.25,
      }));
      this.lit.add(sprite);
      return { light, sprite };
    });
    this.guards = w.guards.map((g) => this.addGuard(g));
    this.player = art.sprite('akemi-idle', 0, 0);
    this.lit.add(this.player);
    L.add(this.glow);
    this.items = new Items(art, w);
    this.lit.add(this.items.lit, this.fx.lit);
    this.marks.add(this.items.bright, this.fx.bright);
    this.last = { x: w.player.body.x, y: w.player.body.y };
  }

  private decorate(): void {
    const { decor = [], strings = [] } = this.w.room;
    for (const d of decor) this.lit.add(this.art.sprite(d.name as ArtName, d.col * TILE, d.row * TILE));
    for (const [from, to, row] of strings) {
      for (let c = from; c <= to; c += 1.3) {
        const x = c * TILE;
        const y = row * TILE + Math.sin(((c - from) / (to - from)) * Math.PI) * 26;
        this.lit.add(this.art.sprite('lantern', x, y));
        this.app.lighting.add(new Light({ x, y: y - 20, radius: 110, intensity: 0.26, color: '#ff6a4c', castShadows: false }));
      }
    }
  }

  private addGuard(g: Guard): GuardView {
    const sprite = this.art.sprite(`${g.kind}-idle` as ArtName, g.body.x, g.body.y);
    const lantern = g.kind === 'lookout'
      ? this.app.lighting.add(new Light({ radius: LANTERN.range, spread: LANTERN.halfAngle * 2, color: '#f6efb4', intensity: 1.5 }))
      : null;
    // The master wears black at night: he carries a little light, as the player does.
    const glow = g.kind === 'boss' ? this.app.lighting.add(new Light({ radius: 140, intensity: 0.62, color: '#ffd9d2', castShadows: false })) : null;
    if (glow) sprite.tint = [1.35, 1.3, 1.38, 1];
    const icon = new Text({ text: '', fontSize: 34 * RES, fontWeight: '900', fontFamily: 'Arial Black, Arial', color: '#ffd23f' });
    icon.anchorX = 0.5;
    icon.scaleX = icon.scaleY = 1 / RES;
    const meter = box(0, 0, 0, 4, '#ffd23f');
    this.lit.add(sprite);
    this.marks.add(icon, meter);
    return { sprite, lantern, glow, icon, meter, last: { x: g.body.x, y: g.body.y }, dist: 0, sinceAlert: FAR, sinceAway: 0, sinceDeath: 0, name: `${g.kind}-idle` as ArtName, pooled: g.kind === 'boss', aside: 0, airborne: false, fell: 1 };
  }

  /** Keeps the positions before a tick, so drawing can move smoothly between ticks in slow motion. */
  beforeTick(): void {
    this.last = { x: this.w.player.body.x, y: this.w.player.body.y };
    this.guards.forEach((v, i) => { v.last = { x: this.w.guards[i]!.body.x, y: this.w.guards[i]!.body.y }; });
  }

  /** Counts what the drawings need. Runs after each tick of the room. */
  afterTick(): void {
    const { player: p } = this.w;
    const moved = p.body.x - this.last.x;
    this.dist += moved * p.face;
    this.sinceLand = p.landed > 260 ? 0 : this.sinceLand + 1;
    this.sinceThrow++;
    this.addRings();
    if (p.landed > 260) this.fx.dust(p.body.x, p.body.y, moved >= 0 ? 1 : -1, p.landed > 620 ? 1.25 : 0.8);
    const fast = this.w.focusing || p.pose === 'roll' || p.pose === 'hook' || p.pose === 'slash';
    if (fast && Math.hypot(moved, p.body.y - this.last.y) > 2.5 && this.w.stats.tick % (p.pose === 'slash' ? 2 : 3) === 0) this.fx.trail(this.player, this.w.focusing);
    if (p.pose === 'roll' && p.rollLeft % 7 === 0) this.fx.dust(p.body.x, p.body.y, p.face, 0.8);
    if (p.pose === 'wall' && this.w.stats.tick % 8 === 0) this.fx.dust(p.body.x + p.wall * 14, p.body.y - 10, -p.wall, 0.45);
    this.guards.forEach((v, i) => {
      const g = this.w.guards[i]!;
      v.dist += Math.abs(g.body.x - v.last.x);
      // The dead keep the count of their last moment, which tells a silent cut from a fight.
      if (g.state !== 'dead') v.sinceAlert = g.state === 'alert' ? v.sinceAlert + 1 : -1;
      if (g.kind === 'boss') this.followBoss(v, g);
      if (g.state !== 'dead') return;
      v.sinceDeath++;
      if (g.body.ground && v.airborne) this.fx.thud(g.body.x, g.body.y, v.fell);
      v.airborne = !g.body.ground;
      if (v.airborne) this.fx.drip(v.last.x, g.body.y - 34, v.sinceDeath);
      if (v.pooled || v.sinceDeath < 40 || !g.body.ground) return;
      v.pooled = true;
      this.fx.pool(g.body.x, g.body.y);
    });
  }

  /** The smoke that takes the master away and the shadows his lunge leaves. */
  private followBoss(v: GuardView, g: Guard): void {
    const boss = this.w.boss!;
    v.sinceAway = boss.away > 0 ? v.sinceAway + 1 : 0;
    if (v.sinceAway === hidesAt(boss.returns)) this.fx.smoke(g.body.x, g.body.y - 40, 0.25);
    if (boss.dash > 0 && boss.dash % 3 === 0) this.fx.trail(v.sprite, false);
  }

  /** Shows a body at the moment of the blow, so its silhouette matches what is drawn next. */
  private struck(s: Sprite, name: ArtName, face: number, at: Spot): void {
    const lift = this.art.pose(s, name, face);
    s.x = at.x;
    s.y = at.y + 3 - lift;
  }

  /** Way the last blow went: along the blade, or the way the body was pushed. */
  private blowAngle(push: number): number {
    const p = this.w.player;
    return p.slashLeft > 0 ? p.slashAim : push < 0 ? Math.PI : 0;
  }

  onEvent(e: GameEvent): void {
    const p = this.w.player;
    const { fx } = this;
    switch (e.kind) {
      case 'slash': this.hit = false; fx.slash(e.x, e.y, e.size, () => ({ x: this.player.x, y: this.player.y - p.body.h * 0.55 })); break;
      case 'kill': {
        // The body already moved in this tick, so the closest one that has just fallen is the one.
        const i = this.w.guards.reduce((best, g, k) => {
          if (g.state !== 'dead' || this.guards[k]!.sinceDeath > 1) return best;
          const near = best < 0 || Math.abs(g.body.x - e.x) < Math.abs(this.w.guards[best]!.body.x - e.x);
          return near ? k : best;
        }, -1);
        const v = this.guards[i];
        if (!v) break;
        const angle = this.blowAngle(e.size);
        this.hit = p.slashLeft > 0;
        this.blow = { index: i, side: Math.abs(Math.cos(angle)) < 0.1 ? p.face : Math.cos(angle) < 0 ? -1 : 1, cut: this.hit ? this.cutOf(this.w.guards[i]!) : null };
        if (this.hit) this.struck(this.player, 'akemi-cut-full', p.face, p.body);
        v.fell = Math.cos(angle) < 0 ? 1 : -1;
        this.struck(v.sprite, `${this.w.guards[i]!.kind}-hurt` as ArtName, v.fell, this.w.guards[i]!.body);
        fx.kill(v.sprite, this.art.texture(`${this.w.guards[i]!.kind}-hurt-white` as ArtName), e.x, e.y, angle, this.w.guards.every((g) => g.state === 'dead'), p.slashLeft > 0 ? this.player : undefined);
        fx.word(v.sinceAlert >= 0 ? 'Corte' : 'Silencioso', e.x, e.y - 60, v.sinceAlert >= 0 ? '#ff8296' : '#9ff5ea');
        break;
      }
      case 'wound': {
        const v = this.guards.find((_, k) => this.w.guards[k]!.kind === 'boss')!;
        this.hit = true;
        this.struck(this.player, 'akemi-cut-full', p.face, p.body);
        fx.kill(v.sprite, this.art.texture('boss-hurt-white'), e.x, e.y, this.blowAngle(e.size), false, this.player);
        fx.word('Ferido', e.x, e.y - 60, '#ff8296');
        break;
      }
      case 'parry': fx.clash(e.x, e.y, p.slashAim, true); fx.word('Aberto', e.x, e.y - 60, '#fff0b8'); break;
      case 'draw': fx.glint(e.x + e.size * 26, e.y + 6); break;
      case 'appear': {
        fx.smoke(e.x, e.y, 0.25);
        // He was somewhere else a tick ago, and must not slide from there.
        this.guards.forEach((v, k) => { if (this.w.guards[k]!.kind === 'boss') v.last = { ...this.w.guards[k]!.body }; });
        break;
      }
      case 'deflect':
        fx.clash(e.x, e.y, p.slashAim, true);
        // One cut may send several blades back.
        if (this.lastDeflect !== this.w.stats.tick) fx.word('Rebatida', e.x, e.y - 50, '#fff0b8');
        this.lastDeflect = this.w.stats.tick;
        break;
      case 'blocked': fx.clash(e.x, e.y, p.face > 0 ? Math.PI : 0, false); break;
      case 'shot': fx.shot(e.x, e.y, e.size); break;
      case 'glass': fx.glass(e.x, e.y); break;
      case 'kick': fx.clash(e.x, e.y, e.size > 0 ? 0 : Math.PI, false); fx.dust(e.x, e.y + 40, -e.size, 1.4); break;
      case 'bomb': fx.crackle(e.x, e.y); break;
      case 'stick': this.items.stick(e.x, e.y, e.size); fx.clash(e.x, e.y, e.size + Math.PI, false); break;
      case 'throw': this.sinceThrow = 0; break;
      case 'jump': fx.dust(e.x, e.y, p.face, 0.7); break;
      case 'pickup': fx.word('Pergaminho', e.x, e.y - 30, '#ffd98a'); break;
      case 'death': {
        const killer = this.w.guards.find((g) => g.state === 'alert');
        this.away = killer ? (killer.body.x > p.body.x ? -1 : 1) : -p.face;
        this.struck(this.player, 'akemi-hurt', -this.away, p.body);
        fx.hurt(this.player, this.art.texture('akemi-hurt-white'), e.x, e.y - 8, this.away);
        break;
      }
      default: break;
    }
  }

  private cutOf(g: Guard): Cut | null {
    const { body, slashAim } = this.w.player;
    if (Math.hypot(g.body.x - body.x, g.body.y - body.y) > CLOSE) return null;
    const up = Math.sin(slashAim);
    return up < -0.6 ? 'up' : up > 0.6 && !body.ground ? 'down' : 'side';
  }

  get lastKill(): typeof this.blow {
    return this.blow;
  }

  bodies(index: number): { victim: Spot; killer: Spot } {
    const [g, p] = [this.w.guards[index]!.body, this.w.player.body];
    return { victim: { x: g.x, y: g.y }, killer: { x: p.x, y: p.y } };
  }

  /** Hides the whole room but `keep`, or only the bodies that `keep` draws in its own way. Runs after `sync`. */
  cover(what: 'all' | 'bodies' | 'none', keep: Group, victim: number, killer: boolean): void {
    this.marks.visible = what === 'none';
    if (what === 'all') {
      for (const child of this.lit.children) {
        if (child === keep) continue;
        if (!this.covered.has(child)) this.covered.set(child, child.visible);
        child.visible = false;
      }
      return;
    }
    for (const [child, visible] of this.covered) child.visible = visible;
    this.covered.clear();
    this.guards.forEach((v, i) => { v.sprite.visible = !this.w.guards[i]!.stowed && (what === 'none' || i !== victim); });
    this.player.visible = what === 'none' || !killer;
  }

  /** The body that fell in slow motion reaches the floor. The master only kneels, so he raises no dust. */
  landed(index: number, at: Spot): void {
    const v = this.guards[index]!;
    if (this.w.guards[index]!.kind === 'boss') return;
    this.fx.thud(at.x, at.y, v.fell);
    this.fx.pool(at.x, at.y);
  }

  /** The player gets up from her knees after the last blow. */
  rise(): void {
    this.sinceLand = -RISE;
  }

  /** Leaves the blood of a body for `landed`, and draws it at rest `aside` of where the room has it. */
  holdBlood(index: number, aside: number): void {
    Object.assign(this.guards[index]!, { pooled: true, aside });
  }

  private addRings(): void {
    for (const n of this.w.noises) {
      if (n.age !== 1) continue;
      const shape = new CircleShape({ x: n.x, y: n.y - 10, radius: 100, fill: '#00000000', stroke: '#bfeaff', strokeWidth: 2 });
      this.marks.add(shape);
      this.rings.push({ shape, age: 0, size: n.radius, power: n.kind === 'step' ? 0.16 : 0.5 });
    }
  }

  private syncRings(): void {
    for (const r of this.rings) {
      r.age += 1 / 30;
      const t = Math.min(1, r.age);
      r.shape.scaleX = r.shape.scaleY = (r.size / 100) * (1 - (1 - t) ** 3);
      r.shape.alpha = r.power * (1 - t);
      if (t >= 1) this.marks.remove(r.shape);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) if (this.rings[i]!.age >= 1) this.rings.splice(i, 1);
  }

  private syncPlayer(alpha: number): void {
    const p = this.w.player;
    const s = this.player;
    const before = this.frame;
    this.frame = playerFrame({
      pose: p.pose, vy: p.body.vy, ground: p.body.ground, moving: Math.abs(p.body.vx) > 60, carrying: p.carrying >= 0,
      dist: this.dist, sinceSlash: p.slashWait > 0 ? Math.max(this.hit ? 1 : 0, PLAYER.slashCooldown - p.slashWait) : FAR, slashY: Math.sin(p.slashAim),
      sinceLand: this.sinceLand, sinceThrow: this.sinceThrow, roll: 1 - p.rollLeft / PLAYER.rollTicks, sinceDeath: this.sinceDeath,
    });
    if (before !== this.frame && STEPS.has(this.frame)) this.onStep();
    const lift = this.art.pose(s, this.frame, p.pose === 'dead' ? -this.away : p.face);
    s.x = mix(this.last.x, p.body.x, alpha);
    s.y = mix(this.last.y, p.body.y, alpha) + 3 - lift;
    if (p.pose === 'dead') {
      const t = Math.min(1, this.sinceDeath / DEATH_FLIGHT.ticks);
      s.x += this.away * t * DEATH_FLIGHT.reach;
      s.y -= Math.sin(t * Math.PI) * DEATH_FLIGHT.height;
    }
    const hidden = this.w.hiddenIn >= 0;
    s.alpha = hidden ? 0.25 : 1;
    s.tint = playerLit(this.w) ? [1, 1, 1, 1] : [1.25, 1.18, 1.25, 1];
    this.glow.x = s.x;
    this.glow.y = s.y - 34;
    this.glow.visible = !hidden;
  }

  private syncGuard(v: GuardView, g: Guard, alpha: number): void {
    const s = v.sprite;
    const moving = Math.abs(g.body.vx) > 10;
    const dead = g.state === 'dead';
    v.name = guardFrame({
      kind: g.kind, state: g.state, moving, ground: g.body.ground, dist: v.dist, windup: g.windup, recover: g.recover,
      sinceAlert: v.sinceAlert < 0 ? FAR : v.sinceAlert, sinceDeath: v.sinceDeath,
      ...(g.kind === 'boss' && this.w.boss ? { boss: { ...this.w.boss, sinceAway: v.sinceAway } } : {}),
    });
    const gone = g.kind === 'boss' && v.sinceAway >= hidesAt(this.w.boss!.returns);
    const lift = this.art.pose(s, v.name, dead ? v.fell : g.face);
    s.visible = !g.stowed && !gone;
    s.x = mix(v.last.x, g.body.x, alpha) + v.aside;
    s.y = mix(v.last.y, g.body.y, alpha) + (dead && g.kind !== 'boss' ? 7 : 3) - lift;
    if (this.w.player.carrying >= 0 && this.w.guards[this.w.player.carrying] === g) this.shoulder(v, g);
    else s.rotation = 0;
    if (v.lantern) {
      v.lantern.visible = g.state !== 'dead';
      v.lantern.x = s.x + g.face * 30;
      v.lantern.y = s.y - 46;
      v.lantern.direction = g.face > 0 ? 0 : Math.PI;
      v.lantern.color = g.state === 'alert' ? '#ff8a70' : '#f6efb4';
    }
    if (v.glow) Object.assign(v.glow, { x: s.x, y: s.y - 48, visible: s.visible });
    v.icon.text = g.state === 'alert' ? (v.sinceAlert < 45 ? '!!!' : g.kind !== 'boss' || g.windup > 0 ? '!' : '') : g.state === 'suspicious' ? '?' : '';
    v.icon.color = g.state === 'alert' ? '#ff3b4e' : '#ffd23f';
    v.icon.visible = v.icon.text !== '' && !gone && v.sinceAway === 0;
    v.icon.x = s.x;
    v.icon.y = s.y - 108;
    const filling = !gone && g.state !== 'dead' && g.state !== 'alert' && g.seen > 0.02;
    v.meter.visible = filling;
    v.meter.width = 44 * g.seen;
    v.meter.x = s.x - 22;
    v.meter.y = s.y - 92;
  }

  /** A body carried over the shoulder of the player. */
  private shoulder(v: GuardView, g: Guard): void {
    v.aside = 0;
    const face = this.w.player.face;
    this.art.pose(v.sprite, `${g.kind}-hurt` as ArtName, face);
    Object.assign(v.sprite, { visible: true, x: this.player.x - face * 8, y: this.player.y - 58, rotation: -face * 1.45 });
  }

  private syncShots(alpha: number): void {
    const lines = [
      ...this.w.bullets.map((b) => ({ ...b, len: 0.03, color: this.w.boss && !b.mine ? STEEL : ([1, b.mine ? 1 : 0.75, b.mine ? 0.9 : 0.4, 1] as const) })),
      // The streak behind a dart. The item itself is drawn by `Items`.
      ...this.w.thrown.filter((b) => b.kind === 'dart').map((b) => ({ ...b, len: 0.05, color: [0.8, 0.95, 1, 0.55] as const })),
    ];
    while (this.shots.length < lines.length) {
      const l = new LineShape({ x: 0, y: 0, x2: 0, y2: 0, stroke: '#ffffff', strokeWidth: 4 });
      this.shots.push(l);
      this.marks.add(l);
    }
    this.shots.forEach((l, i) => {
      const b = lines[i];
      l.visible = b !== undefined;
      if (!b) return;
      l.x2 = b.x + (b.vx * (alpha - 1)) / 60;
      l.y2 = b.y + (b.vy * (alpha - 1)) / 60;
      l.x = l.x2 - b.vx * b.len;
      l.y = l.y2 - b.vy * b.len;
      l.strokeColor = [...b.color];
    });
  }

  /** Advances the fall of the player, in ticks, while the room stands still. */
  fall(ticks: number): void {
    this.sinceDeath += ticks;
  }

  private record(): void {
    const look = (s: Sprite, name: ArtName): Look => ({ name, x: s.x, y: s.y, face: Math.sign(s.scaleX), alpha: s.visible ? s.alpha : 0 });
    this.tape.push([look(this.player, this.frame), ...this.guards.map((v) => look(v.sprite, v.name))]);
    if (this.tape.length > REWIND_FRAMES) this.tape.shift();
  }

  /** Shows the room as it was. `t` goes from 0, now, to 1, the oldest moment kept. */
  rewind(t: number): void {
    const looks = this.tape[Math.round((this.tape.length - 1) * (1 - t))];
    if (!looks) return;
    [this.player, ...this.guards.map((v) => v.sprite)].forEach((s, i) => {
      const { name, x, y, face, alpha } = looks[i]!;
      this.art.pose(s, name, face);
      Object.assign(s, { x, y, alpha, visible: alpha > 0 });
    });
    this.guards.forEach((v) => {
      v.icon.visible = v.meter.visible = false;
      if (v.glow) Object.assign(v.glow, { x: v.sprite.x, y: v.sprite.y - 48, visible: v.sprite.visible });
      if (!v.lantern) return;
      v.lantern.visible = true;
      Object.assign(v.lantern, { x: v.sprite.x + Math.sign(v.sprite.scaleX) * 30, y: v.sprite.y - 46, direction: v.sprite.scaleX > 0 ? 0 : Math.PI });
    });
    Object.assign(this.glow, { x: this.player.x, y: this.player.y - 34 });
    this.items.rest();
    this.fx.stains.alpha = 1 - t;
  }

  sync(alpha: number, real: number, dt: number): void {
    const { w, app } = this;
    this.syncPlayer(alpha);
    this.guards.forEach((v, i) => this.syncGuard(v, w.guards[i]!, alpha));
    this.lamps.forEach((l, i) => {
      l.light.visible = !w.lamps[i]!.broken;
      if (w.lamps[i]!.broken) l.sprite.tint = INK;
    });
    this.fixtures.sync();
    this.syncRings();
    this.syncShots(alpha);
    this.items.sync(alpha, real, this.player.x, this.player.y - 49);
    this.fx.update(real, dt);
    this.record();
    const open = w.tiles.doors.filter((d) => d.open).length;
    if (open !== this.doorsOpen) {
      this.doorsOpen = open;
      app.lighting.setOccluders(occludersOf(w));
    }
    if (this.fx.dark > 0.02) app.lighting.setAmbient('#33406e', 0.6 - 0.42 * this.fx.dark);
    else if (w.focusing) app.lighting.setAmbient('#2f9fb0', 0.42);
    else if (w.alarm > 0) app.lighting.setAmbient('#8a4a68', 0.62);
    else app.lighting.setAmbient(...this.look.ambient);
  }

  /** Moves the background slower than the world and copies the camera to the unlit marks. */
  follow(scrollX: number, scrollY: number): void {
    this.backdrop.forEach((s, i) => {
      s.x = scrollX * 0.75 + i * this.look.far.w - 60;
      s.y = scrollY + this.look.far.y;
    });
    const { x, y, scaleX, scaleY } = this.lit;
    Object.assign(this.marks, { x, y, scaleX, scaleY });
  }

  get playerSprite(): Sprite {
    return this.player;
  }
}
