// Hot path: mutates in place for per-frame speed.
import { Group, Light, LineShape, ParticleEmitter, RectShape, Sprite, Text, type DisplayObject, type Texture } from 'easy-game-maker';
import { ARC, type Lights } from './arc';
import type { Art, ArtName } from './art';
import { RES } from './screen';

/** Something that lives for a moment. `step` gets its age from 0 to 1. */
interface Moment { readonly on: Group; readonly node: DisplayObject; age: number; readonly life: number; readonly step: (t: number) => void }
interface Flash { readonly light: Light; age: number; readonly life: number; readonly power: number }

type Tint = [number, number, number, number];
const CYAN: Tint = [0.2, 1.9, 2.2, 1];
const MAGENTA: Tint = [2.4, 0.3, 1.7, 1];
const WHITE: Tint = [3, 3, 3, 1];
const BEAM_LENGTH = 1700;
const SLASH = { life: 0.27, follows: 0.6, reach: 130 } as const;
const FIRE = { life: 0.3 } as const;
/** How long who cuts and who is cut stay lit over the dark room. */
const SPOTLIGHT = 0.27;
const WARM: Tint = [1.35, 1.15, 1.05, 1];
const COOL: Tint = [1.15, 1.2, 1.3, 1];
const SPATTER = { life: 3.2, grow: 0.05, fade: 0.55 } as const;

const out = (t: number): number => 1 - (1 - t) ** 3;
const pick = (n: number): number => Math.floor(Math.random() * n);

/** Light, ink, dust and marks of the blows. Everything here is only for the eye. */
export class Fx {
  /** Behind the characters, darkened like the rest of the room. */
  readonly stains = new Group();
  /** Spray in the air behind the victim. The rain washes it away. */
  private readonly spatter = new Group();
  readonly lit = new Group();
  /** Over the darkness, always bright. */
  readonly bright = new Group();
  /** Push of the camera, in pixels. It fades by itself. */
  kickX = 0;
  kickY = 0;
  /** Zoom, colour split and white of the last blow. */
  punch = 0;
  chroma = 0;
  flash = 0;
  /** The room goes dark for the instant of a kill, so only the blow reads. */
  dark = 0;
  private moments: Moment[] = [];
  private flashes: Flash[] = [];
  private readonly ink: ParticleEmitter;
  private readonly sparks: ParticleEmitter;
  private swings = 0;

  constructor(private readonly art: Art, private readonly lights: Lights) {
    this.ink = new ParticleEmitter({ loop: false, emitRate: 0, maxParticles: 240, lifeMin: 0.3, lifeMax: 0.8, spread: 0.55, speedMin: 180, speedMax: 820, gravityY: 1500, startSize: 9, endSize: 3, sizeVariance: 5, startColor: [0.95, 0.07, 0.16, 1], endColor: [0.45, 0.02, 0.08, 0.6] });
    this.sparks = new ParticleEmitter({ loop: false, emitRate: 0, maxParticles: 160, lifeMin: 0.12, lifeMax: 0.42, spread: 0.9, speedMin: 240, speedMax: 900, gravityY: 500, startSize: 6, endSize: 1, startColor: [1, 0.97, 0.8, 1], endColor: [1, 0.55, 0.15, 0] });
    this.stains.add(this.spatter);
    this.lit.add(this.ink);
    this.bright.add(this.sparks);
  }

  private live(on: Group, node: DisplayObject, life: number, step: (t: number) => void): void {
    on.add(node);
    step(0);
    this.moments.push({ on, node, age: 0, life, step });
  }

  private light(x: number, y: number, color: string, radius: number, power: number, life: number): void {
    const light = this.art.app.lighting.add(new Light({ x, y, radius, color, intensity: power, castShadows: false }));
    this.flashes.push({ light, age: 0, life, power });
  }

  private burst(e: ParticleEmitter, x: number, y: number, angle: number, spread: number, count: number): void {
    e.x = 0;
    e.y = 0;
    Object.assign(e, { x, y });
    e.cfg.angle = angle;
    e.cfg.spread = spread;
    e.burst(count);
  }

  /**
   * The light of the blade: a long sickle from where the lunge began to past the hand. It follows the body
   * while it flies, then stays and breaks into thin strokes.
   */
  slash(x: number, y: number, angle: number, chest: () => { x: number; y: number }): void {
    const s = new Sprite({ texture: this.lights.blade[0]!, x, y, width: ARC.w, height: ARC.h });
    s.anchorX = ARC.chestX;
    s.anchorY = ARC.chestY;
    s.rotation = angle;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    // The hook of the sickle comes down in front of the body when cutting to either side.
    const side = (dx < -0.01 ? -1 : 1) * (this.swings++ % 2 ? -1 : 1);
    this.live(this.bright, s, SLASH.life, (t) => {
      s.texture = this.lights.blade[t < 0.1 ? 0 : t < 0.42 ? 1 : t < 0.68 ? 2 : 3]!;
      const at = chest();
      const gone = Math.min(SLASH.reach, Math.max(0, (at.x - x) * dx + (at.y - y) * dy));
      if (t < SLASH.follows) Object.assign(s, { x: x + dx * (gone + 26), y: y + dy * (gone + 26) });
      s.scaleX = 0.36 + (gone / SLASH.reach) * 0.16;
      s.scaleY = side * (0.5 + t * 0.06);
      s.alpha = t < 0.66 ? 1 : (1 - t) / 0.34;
    });
    this.light(x + dx * 40, y + dy * 40, '#7fe9ff', 170, 0.6, 0.18);
    this.kickX += dx * 4;
    this.kickY += dy * 4;
  }

  /** Fire along the blow. It flickers while the room stands still. */
  private fire(x: number, y: number, angle: number, size: number): void {
    const s = new Sprite({ texture: this.lights.fire[0]!, x, y, width: ARC.w, height: ARC.h });
    s.anchorX = s.anchorY = 0.5;
    s.rotation = angle;
    this.live(this.bright, s, FIRE.life, (t) => {
      s.texture = this.lights.fire[Math.min(3, Math.floor(t * 4))]!;
      const grown = out(Math.min(1, t * 5));
      s.scaleX = size * (0.25 + 0.3 * grown);
      s.scaleY = size * (0.3 + 0.34 * grown) * (1 - t * 0.4);
      s.alpha = t < 0.7 ? 1 : (1 - t) / 0.3;
    });
  }

  /** A line of light that crosses the whole screen through the blow: first behind it, then all of it, then ahead. */
  private beam(x: number, y: number, angle: number, life: number): void {
    const half = (tint: string, ahead: boolean): RectShape => {
      const r = new RectShape({ x, y, width: BEAM_LENGTH, height: 5, fill: tint });
      r.anchorX = ahead ? 0 : 1;
      r.anchorY = 0.5;
      r.rotation = angle;
      return r;
    };
    const parts = [half('#ff3fd0', false), half('#4ff4ff', false), half('#ff3fd0', true), half('#4ff4ff', true)] as const;
    const group = new Group();
    group.add(...parts);
    this.live(this.bright, group, life, (t) => {
      const cyan = Math.floor(t * 6) % 2 === 1;
      const [behind, ahead] = [t < 0.66, t > 0.3];
      parts[0].visible = behind && !cyan;
      parts[1].visible = behind && cyan;
      parts[2].visible = ahead && !cyan;
      parts[3].visible = ahead && cyan;
      for (const p of parts) p.scaleY = 0.35 + (1 - t) * 0.9;
    });
  }

  /** A copy of a character in one colour. */
  silhouette(from: Sprite, tint: Tint, life: number, alpha = 1, on: Group = this.bright, texture: Texture = from.texture!): void {
    const s = new Sprite({ texture, x: from.x, y: from.y, width: from.width, height: from.height });
    Object.assign(s, { anchorX: from.anchorX, anchorY: from.anchorY, scaleX: from.scaleX, scaleY: from.scaleY, rotation: from.rotation });
    s.tint = [...tint];
    this.live(on, s, life, (t) => { s.alpha = alpha * (1 - t * t); });
  }

  trail(from: Sprite, cold: boolean): void {
    this.silhouette(from, cold ? CYAN : MAGENTA, 0.24, 0.42);
  }

  private spray(x: number, y: number, angle: number, size: number): void {
    const s = this.art.sprite(`spray-${pick(6)}` as ArtName, x, y);
    s.anchorX = 0.1;
    s.anchorY = 0.5;
    s.rotation = angle;
    s.tint = [1.15, 1, 1, 1];
    const flip = Math.random() < 0.5 ? -1 : 1;
    this.live(this.spatter, s, SPATTER.life, (t) => {
      const grown = out(Math.min(1, t / SPATTER.grow));
      s.scaleX = size * (0.25 + 0.75 * grown);
      s.scaleY = size * flip * (0.4 + 0.6 * grown);
      s.alpha = t < SPATTER.fade ? 1 : (1 - t) / (1 - SPATTER.fade);
    });
  }

  /** Keeps a character in its own colours over the darkness for the instant of the blow. */
  private spotlight(from: Sprite, tint: Tint): void {
    this.silhouette(from, tint, SPOTLIGHT, 1);
  }

  /** The blow that ends a fight. `last` marks the final guard of the room. */
  kill(victim: Sprite, white: Texture, x: number, y: number, angle: number, last: boolean, killer?: Sprite): void {
    this.beam(x, y, angle, last ? 0.32 : 0.24);
    this.fire(x, y, angle, last ? 1.15 : 0.95);
    // Over the fire, so both bodies read during the stop.
    if (killer) this.spotlight(killer, COOL);
    this.spotlight(victim, WARM);
    this.silhouette(victim, WHITE, 0.07, 1, this.bright, white);
    this.spray(x, y, angle + (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 0.3);
    this.spray(x, y, angle + (Math.random() - 0.5) * 1.2, 0.45 + Math.random() * 0.2);
    this.burst(this.ink, x, y, angle, 0.5, 34);
    this.burst(this.sparks, x, y, angle, 0.35, 14);
    this.light(x, y, '#bfefff', 210, 0.7, 0.16);
    this.light(x, y, '#ff7a2e', 260, 1.1, 0.5);
    this.kickX += Math.cos(angle) * (last ? 22 : 15);
    this.kickY += Math.sin(angle) * (last ? 22 : 15);
    this.punch = last ? 0.12 : 0.06;
    this.chroma = last ? 0.5 : 0.35;
    this.flash = last ? 0.14 : 0.07;
    this.dark = 1;
  }

  /** Blood that falls from a body in the air, and the marks it leaves on what is behind. */
  drip(x: number, y: number, tick: number): void {
    this.burst(this.ink, x, y, Math.PI / 2, 1.2, 2);
    if (tick % 5 === 0) this.spray(x, y, Math.PI / 2 + (Math.random() - 0.5) * 2.2, 0.16 + Math.random() * 0.16);
  }

  /** A body that hits the floor. */
  thud(x: number, y: number, face: number): void {
    this.dust(x + 14, y, -1, 1.5);
    this.dust(x - 14, y, 1, 1.5);
    this.dust(x, y, face, 1.9);
    this.kickY += 5;
  }

  /** Steel on steel. */
  clash(x: number, y: number, angle: number, strong: boolean): void {
    this.burst(this.sparks, x, y, angle, strong ? 0.7 : 1.4, strong ? 34 : 20);
    this.light(x, y, '#fff0b8', strong ? 300 : 200, 1.8, 0.2);
    const star = new Group();
    for (let i = 0; i < 4; i++) {
      const ray = new RectShape({ x: 0, y: 0, width: i % 2 ? 60 : 130, height: 5, fill: '#fffbe0' });
      ray.anchorX = ray.anchorY = 0.5;
      ray.rotation = (i * Math.PI) / 4 + angle;
      star.add(ray);
    }
    Object.assign(star, { x, y });
    this.live(this.bright, star, 0.14, (t) => {
      star.scaleX = star.scaleY = 0.5 + out(t) * 0.8;
      star.alpha = 1 - t * t;
    });
    if (strong) this.beam(x, y, angle, 0.14);
    this.kickX += Math.cos(angle) * (strong ? 9 : -8);
    this.chroma = Math.max(this.chroma, strong ? 0.6 : 0.4);
  }

  shot(x: number, y: number, angle: number): void {
    const s = new Sprite({ texture: this.art.texture('spray-1'), x: x + Math.cos(angle) * 34, y: y + Math.sin(angle) * 34, width: 120, height: 46 });
    Object.assign(s, { anchorX: 0.02, anchorY: 0.5, rotation: angle });
    s.tint = [14, 18, 2.4, 1];
    this.live(this.bright, s, 0.08, (t) => { s.scaleX = 0.5 + t * 0.6; });
    this.burst(this.sparks, x, y, angle, 0.4, 8);
    this.light(x, y, '#ffd98a', 340, 2, 0.12);
    this.kickX += Math.cos(angle) * 5;
  }

  /** Dust on the floor. `face` is the way the body moves, and the dust goes the other way. */
  dust(x: number, y: number, face: number, size: number, life = 0.34): void {
    const s = this.art.sprite('kick-0', x, y + 3);
    s.tint = [1.35, 1.22, 1.05, 1];
    this.live(this.lit, s, life, (t) => {
      // Large clouds skip the first picture, which is a splash.
      this.art.pose(s, `kick-${Math.min(2, Math.floor(t * 3) + (size > 1.3 ? 1 : 0))}` as ArtName, -face);
      s.scaleX = -face * size * (0.6 + 0.5 * out(t));
      s.scaleY = size * (0.7 + 0.3 * t);
      s.x = x - face * out(t) * 26 * size;
      s.alpha = Math.min(0.9, 0.55 * size) * (1 - t);
    });
  }

  /** The noise bomb: three pops of light over the smoke. */
  crackle(x: number, y: number): void {
    this.smoke(x, y);
    this.fire(x, y - 6, -Math.PI / 2, 0.55);
    this.punch = Math.max(this.punch, 0.012);
    this.light(x, y - 10, '#ffb45c', 420, 2.2, 0.3);
  }

  /** A spark on a blade that is about to move: the warning of the master. */
  glint(x: number, y: number): void {
    for (const [dx, dy] of [[34, 0], [0, 22]] as const) {
      const l = new LineShape({ x, y, x2: x, y2: y, stroke: '#ffffff', strokeWidth: 3 });
      this.live(this.bright, l, 0.32, (t) => {
        const k = Math.sin(Math.min(1, t * 1.4) * Math.PI);
        Object.assign(l, { x: x - dx * k, y: y - dy * k, x2: x + dx * k, y2: y + dy * k });
        l.alpha = 1 - t;
      });
    }
    this.light(x, y, '#dff0ff', 120, 0.5, 0.3);
  }

  /** `light` is how much of a flash comes with it. */
  smoke(x: number, y: number, light = 1): void {
    const s = this.art.sprite('smoke-0', x, y);
    s.anchorY = 0.5;
    this.live(this.lit, s, 0.5, (t) => {
      this.art.pose(s, t < 0.4 ? 'smoke-0' : 'smoke-1', 1);
      s.anchorY = 0.5;
      s.scaleX = s.scaleY = 0.4 + out(t) * 1.1;
      s.alpha = 0.9 * (1 - t * t);
    });
    this.light(x, y, '#ffe6a8', 220, 1.3 * light, 0.25);
    if (light === 1) this.burst(this.sparks, x, y, -Math.PI / 2, 2, 22);
  }

  glass(x: number, y: number): void {
    this.burst(this.sparks, x, y, Math.PI / 2, 1.4, 30);
    this.light(x, y, '#ffffff', 420, 1.8, 0.16);
    this.chroma = Math.max(this.chroma, 0.25);
  }

  pool(x: number, y: number): void {
    const s = this.art.sprite(`puddle-${pick(2)}` as ArtName, x, y + 6);
    s.anchorX = 0.5;
    s.anchorY = 0.5;
    s.tint = [1.3, 1, 1.05, 1];
    this.stains.add(s);
    this.moments.push({ on: this.stains, node: s, age: 0, life: 1.6, step: (t) => {
      s.scaleX = 0.1 + 0.5 * out(t);
      s.scaleY = 0.12 + 0.12 * out(t);
    } });
  }

  word(text: string, x: number, y: number, color: string): void {
    const t = new Text({ text, x, y, fontSize: 20 * RES, fontWeight: '900', fontFamily: 'Trebuchet MS, Arial, sans-serif', color });
    t.anchorX = 0.5;
    t.scaleX = t.scaleY = 1 / RES;
    this.live(this.bright, t, 0.9, (k) => {
      t.y = y - out(k) * 34;
      t.alpha = k < 0.6 ? 1 : (1 - k) / 0.4;
    });
  }

  hurt(player: Sprite, white: Texture, x: number, y: number, away: number): void {
    const angle = away < 0 ? Math.PI : 0;
    this.kill(player, white, x, y, angle, true);
    this.flash = 0.18;
  }

  /** `real` ignores slow motion, so the light of a blow stays crisp; what falls uses the time of the game. */
  update(real: number, dt: number): void {
    this.moments = this.moments.filter((m) => {
      m.age += real;
      const t = Math.min(1, m.age / m.life);
      m.step(t);
      if (t < 1) return true;
      if (m.on !== this.stains) m.on.remove(m.node);
      return false;
    });
    this.flashes = this.flashes.filter((f) => {
      f.age += real;
      const left = 1 - f.age / f.life;
      f.light.intensity = Math.max(0, f.power * left);
      if (left > 0) return true;
      this.art.app.lighting.remove(f.light);
      return false;
    });
    const calm = Math.exp(-real * 14);
    this.kickX *= calm;
    this.kickY *= calm;
    this.punch *= Math.exp(-real * 9);
    this.chroma *= Math.exp(-real * 8);
    this.dark *= Math.exp(-real * 5);
    this.flash *= Math.exp(-real * 22);
    this.ink.update(dt);
    this.sparks.update(dt);
  }
}
