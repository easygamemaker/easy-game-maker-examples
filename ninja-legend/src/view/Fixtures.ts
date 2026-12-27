// Hot path: mutates in place for per-frame speed.
import { CircleShape, Group, Light, RectShape, type Sprite } from 'easy-game-maker';
import type { World } from '../sim/world';
import type { Art } from './art';
import { box } from './terrain';

interface DoorView { readonly closed: Group; readonly open: Sprite }
/** `blades` is only for fans. They turn while the fan is on. */
interface HazardView { readonly beam: Group; readonly light: Light; readonly blades: Group | null }
const BLADE_TURN = 0.55;

/** Doors, lasers, fans and switches: the parts of a room that change while it is played. */
export class Fixtures {
  readonly lit = new Group();
  /** Beams, always bright. */
  readonly bright = new Group();
  private readonly doors: DoorView[];
  private readonly hazards: HazardView[];
  private readonly lamps: RectShape[];

  constructor(art: Art, private readonly w: World) {
    this.doors = w.tiles.doors.map((d) => {
      const closed = new Group();
      closed.add(
        box(d.x - 4, d.y - 6, d.w + 8, 8, '#4a3326'), box(d.x - 1, d.y, d.w + 2, d.h, '#1a100b'),
        box(d.x + 1, d.y + 2, d.w - 2, d.h - 4, '#a8683a'), box(d.x + 2, d.y + 2, 2, d.h - 4, '#d9955a'),
        box(d.x - 1, d.y + d.h * 0.5, d.w + 2, 5, '#1a100b'),
      );
      const open = art.sprite('door', d.x + d.w / 2, d.y + d.h + 3);
      open.tint = [0.62, 0.6, 0.72, 1];
      this.lit.add(open, closed);
      return { closed, open };
    });
    this.hazards = w.hazards.map((h) => {
      if (h.kind === 'fan') return this.addFan(art, h.x, h.y, h.bottom);
      const height = h.bottom - h.y;
      const beam = new Group();
      beam.add(box(h.x - 6, h.y, 12, height, '#ff2a4d', 0.28), box(h.x - 3, h.y, 6, height, '#ff2a4d', 0.8), box(h.x - 1, h.y, 2, height, '#ffd0d8'));
      this.lit.add(box(h.x - 9, h.y - 4, 18, 10, '#39405c'), box(h.x - 9, h.bottom - 6, 18, 8, '#39405c'));
      this.bright.add(beam);
      const light = art.app.lighting.add(new Light({ x: h.x, y: h.bottom - 30, radius: 150, color: '#ff2a4d', intensity: 0.9, castShadows: false }));
      return { beam, light, blades: null };
    });
    this.lamps = w.switches.map((s) => {
      const lamp = box(s.x - 5, s.y - 60, 10, 8, '#ff3b4e');
      this.lit.add(box(s.x - 11, s.y - 66, 22, 32, '#59617e'), box(s.x - 9, s.y - 64, 18, 28, '#20263a'));
      this.bright.add(lamp);
      return lamp;
    });
  }

  /** A round fan that fills the duct, with a warning glow while it turns. */
  private addFan(art: Art, x: number, top: number, bottom: number): HazardView {
    const y = (top + bottom) / 2;
    const radius = (bottom - top) / 2 - 1;
    const blades = new Group();
    blades.x = x;
    blades.y = y;
    for (let i = 0; i < 3; i++) {
      const blade = new RectShape({ x: 0, y: 0, width: radius * 1.9, height: 7, fill: '#aebbd6' });
      blade.rotation = (i * Math.PI) / 3;
      blades.add(blade);
    }
    const beam = new Group();
    beam.add(new CircleShape({ x, y, radius, fill: '#ff2a4d38', stroke: '#ff5a72', strokeWidth: 2 }));
    this.lit.add(new CircleShape({ x, y, radius, fill: '#0a0e18', stroke: '#59617e', strokeWidth: 3 }));
    this.bright.add(blades, new CircleShape({ x, y, radius: 4, fill: '#39405c' }), beam);
    const light = art.app.lighting.add(new Light({ x, y, radius: 90, color: '#ff4a62', intensity: 0.8, castShadows: false }));
    return { beam, light, blades };
  }

  sync(): void {
    this.doors.forEach((v, i) => {
      const { open } = this.w.tiles.doors[i]!;
      v.closed.visible = !open;
      v.open.visible = open;
    });
    this.hazards.forEach((v, i) => {
      const { active } = this.w.hazards[i]!;
      v.beam.visible = v.light.visible = active;
      v.beam.alpha = 0.8 + Math.random() * 0.2;
      if (v.blades && active) v.blades.rotation += BLADE_TURN;
    });
    for (const lamp of this.lamps) lamp.fillColor = this.w.hazardsOff ? [0.3, 0.95, 0.7, 1] : [1, 0.23, 0.3, 1];
  }
}
