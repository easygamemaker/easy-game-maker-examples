import { Group, RectShape, Sprite, type Texture } from 'easy-game-maker';
import { DIVE, placeOf, scaleAt, type Dive, type Shot } from '../sim/dive';
import type { Film } from './film';

export interface Point { readonly x: number; readonly y: number; readonly k: number }
/** From a place in the air to the screen. */
export type Project = (x: number, y: number, z: number) => Point;

const DROPS = 12;
const CLOUDS = 9;
/** Rings and zombies are always seen over the clouds. */
const OVER = 100;
const MOTES = 26;
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** Nothing appears at once far away and nothing slams into the lens. */
const veil = (k: number, near: number): number => clamp((k - 0.13) / 0.05) * (1 - clamp((k - near) / 0.9));

/**
 * Everything between the plane and the ground: clouds, air, rings and zombies.
 * Hot path: mutates in place for per-frame speed
 */
export class DiveSky {
  private readonly clouds: { sprite: Sprite; x: number; y: number; z: number }[];
  private readonly motes: { shape: RectShape; x: number; y: number; z: number }[];
  private readonly rings = new Map<number, Sprite[]>();
  private readonly zombies = new Map<number, Sprite>();
  private readonly below = new Group();
  private readonly above = new Group();

  constructor(behind: Group, front: Group, private readonly ball: Texture, cloud: Texture, private readonly films: ReadonlyMap<Shot['id'], Film>) {
    behind.add(this.below);
    front.add(this.above);
    this.clouds = Array.from({ length: CLOUDS }, (_, i) => {
      const size = 620 + ((i * 263) % 420);
      const sprite = new Sprite({ texture: cloud, x: 0, y: 0, width: size, height: size });
      sprite.rotation = i * 2.1;
      this.below.add(sprite);
      const angle = i * 2.4;
      const far = 620 + ((i * 397) % 900);
      return { sprite, x: Math.cos(angle) * far, y: Math.sin(angle) * far, z: 1300 + (i * (DIVE.top - 1000)) / CLOUDS };
    });
    this.motes = Array.from({ length: MOTES }, (_, i) => {
      const shape = new RectShape({ x: 0, y: 0, width: 26, height: 2.5, fill: '#ffffff' });
      this.above.add(shape);
      return { shape, x: Math.cos(i * 2.4) * (140 + ((i * 97) % 520)), y: Math.sin(i * 2.4) * (140 + ((i * 97) % 520)), z: -((i * 61) % 1100) };
    });
  }

  draw(d: Dive, at: Project, dt: number): void {
    this.drawClouds(d, at);
    this.drawMotes(d, at, dt);
    this.drawRings(d, at);
    this.drawZombies(d, at);
  }

  private drawClouds(d: Dive, at: Project): void {
    for (const c of this.clouds) {
      const p = at(c.x, c.y, c.z);
      c.sprite.visible = p.k > 0;
      c.sprite.x = p.x; c.sprite.y = p.y;
      c.sprite.scaleX = c.sprite.scaleY = p.k * 1.3;
      c.sprite.alpha = 0.8 * clamp((p.k - 0.13) / 0.08) * (1 - clamp((p.k - 0.75) / 0.9));
      c.sprite.zIndex = p.k;
      // A cloud over the orange would hide what comes.
      if (p.k > 1) c.sprite.alpha *= 0.4;
    }
    this.below.visible = d.alt > 0;
  }

  /** Short white lines that rush up past the orange. */
  private drawMotes(d: Dive, at: Project, dt: number): void {
    const speed = d.phase === 'fall' ? 1500 : 260;
    for (const m of this.motes) {
      m.z += speed * dt;
      if (m.z > DIVE.camera * 0.7) m.z -= DIVE.camera * 0.7 + 1100;
      const p = at(d.x + m.x, d.y + m.y, d.alt + m.z);
      const o = at(d.x, d.y, d.alt);
      m.shape.x = p.x; m.shape.y = p.y;
      m.shape.rotation = Math.atan2(p.y - o.y, p.x - o.x);
      m.shape.scaleX = p.k * (d.phase === 'fall' ? 1.6 : 0.6);
      m.shape.scaleY = p.k;
      m.shape.alpha = 0.5 * clamp((p.k - 0.35) / 0.4) * (1 - clamp((p.k - 1.6) / 1.2));
    }
  }

  private drawRings(d: Dive, at: Project): void {
    for (const [key, drops] of this.rings) if (!d.rings.some((r) => r.key === key)) { for (const s of drops) this.below.remove(s); this.rings.delete(key); }
    for (const r of d.rings) {
      if (r.z < d.alt - 2600) continue;
      const drops = this.rings.get(r.key) ?? this.newRing(r.key);
      const turn = d.time * 0.9;
      drops.forEach((s, i) => {
        const a = turn + (i / DROPS) * Math.PI * 2;
        const p = at(r.x + Math.cos(a) * DIVE.ring, r.y + Math.sin(a) * DIVE.ring, r.z);
        s.x = p.x; s.y = p.y;
        s.scaleX = s.scaleY = p.k * (1 + Math.sin(d.time * 6 + i * 2) * 0.12);
        s.alpha = clamp((p.k - 0.18) / 0.06);
        s.zIndex = OVER + p.k;
      });
    }
  }

  private newRing(key: number): Sprite[] {
    const drops = Array.from({ length: DROPS }, () => { const s = new Sprite({ texture: this.ball, x: 0, y: 0, width: 44, height: 44 }); this.below.add(s); return s; });
    this.rings.set(key, drops);
    return drops;
  }

  private drawZombies(d: Dive, at: Project): void {
    for (const [key, sprite] of this.zombies) if (!d.zombies.some((z) => z.key === key)) { sprite.parent?.remove(sprite); this.zombies.delete(key); }
    for (const z of d.zombies) {
      let sprite = this.zombies.get(z.key);
      if (!sprite) { sprite = new Sprite({ x: 0, y: 0 }); this.below.add(sprite); this.zombies.set(z.key, sprite); }
      const place = placeOf(z);
      const p = at(place.x, place.y, z.z);
      this.films.get(z.id)!.show(sprite, 'voo', d.time + z.key * 0.7);
      sprite.x = p.x; sprite.y = p.y;
      sprite.rotation = Math.sin(z.key * 1.7) * 0.5 + (z.passed ? (z.z - d.alt) * 0.002 : 0);
      sprite.scaleX = sprite.scaleY = p.k;
      sprite.alpha = veil(p.k, 1.15);
      sprite.zIndex = OVER + p.k + 0.002;
      if (z.passed && sprite.parent === this.below) { this.below.remove(sprite); this.above.add(sprite); }
    }
  }

  clear(): void {
    for (const drops of this.rings.values()) for (const s of drops) this.below.remove(s);
    for (const s of this.zombies.values()) s.parent?.remove(s);
    this.rings.clear();
    this.zombies.clear();
  }
}
