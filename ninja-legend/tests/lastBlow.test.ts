import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import falls from '../src/data/falls.json';
import { TILE } from '../src/sim/tuning';
import { NO_INPUT } from '../src/sim/input';
import { killGuard } from '../src/sim/guard';
import { createWorld, stepWorld, type RoomDef, type World } from '../src/sim/world';
import { apart, bodyAt, cameraAt, clipOf, drawingAt, END, foresee, inWhite, killerAt, paper, SHOT, splashOf, type Scene } from '../src/view/blowPlan';

const room = (map: string[]): RoomDef => ({ id: 'x', name: 'x', par: 100, map });
const FLAT = ['....................', '....................', '....................', '....................', '..P...g.............', '####################'];
const world = (map = FLAT): World => createWorld(room(map));
const scene = (more: Partial<Scene> = {}): Scene => ({ side: 1, victim: { from: { x: 500, y: 400 }, to: { x: 640, y: 400 } }, killer: { from: { x: 442, y: 400 }, to: { x: 520, y: 400 } }, near: 3.6, tilt: 1, ...more });
const base = { x: 600, y: 300, zoom: 1.4 };
const times = Array.from({ length: Math.round(END * 60) + 1 }, (_, i) => i / 60);

describe('what comes after the last blow', () => {
  it('tells where both bodies will rest without touching the room', () => {
    const w = world();
    killGuard(w, w.guards[0]!, 380);
    const before = JSON.stringify(w);
    const end = foresee(w, 0)!;
    expect(JSON.stringify(w)).toBe(before);
    expect(end.victim.x).toBeGreaterThan(w.guards[0]!.body.x + 40);
    for (let i = 0; i < end.ticks; i++) stepWorld(w, NO_INPUT);
    expect(w.guards[0]!.body.x).toBeCloseTo(end.victim.x, 6);
    expect(w.guards[0]!.body.ground).toBe(true);
    expect(w.player.body.x).toBeCloseTo(end.killer.x, 6);
  });

  it('leaves the game in the hands of the player while something can still kill her', () => {
    const w = world();
    killGuard(w, w.guards[0]!, 380);
    const p = w.player.body;
    w.bullets = [{ x: p.x + 200, y: p.y - 40, vx: -900, vy: 0, mine: false }];
    expect(foresee(w, 0)).toBeNull();
  });
});

describe('two bodies in the same place', () => {
  const at = (x: number, y = 200): { x: number; y: number } => ({ x, y });
  const w = world();
  const floor = w.guards[0]!.body.y;

  it('lays the victim beside the player, the way of the blow', () => {
    expect(apart(w.tiles, at(400, floor), at(396, floor), 1).x).toBeGreaterThanOrEqual(396 + 70);
    expect(apart(w.tiles, at(400, floor), at(404, floor), -1).x).toBeLessThanOrEqual(404 - 70);
  });

  it('leaves alone who is already far enough', () => {
    expect(apart(w.tiles, at(500, floor), at(396, floor), 1).x).toBe(500);
  });

  it('never lays a body in a wall or over a hole', () => {
    const edge = world(['....................', '....................', '....................', '....................', '..P...g.#...........', '#########...........']);
    const x = edge.guards[0]!.body.x;
    const y = edge.guards[0]!.body.y;
    expect(apart(edge.tiles, at(x, y), at(x, y), 1).x).toBeLessThan(8 * TILE);
    const hole = world(['....................', '....................', '....................', '....................', '..P...g.............', '########............']);
    expect(apart(hole.tiles, at(x, y), at(x, y), 1).x).toBeLessThan(8 * TILE);
  });

  it('keeps the silhouettes apart even when the player ends on top of the victim', () => {
    const s = scene({ victim: { from: { x: 500, y: 400 }, to: { x: 520, y: 400 } }, killer: { from: { x: 442, y: 400 }, to: { x: 530, y: 400 } } });
    for (const t of times.filter(inWhite)) expect(bodyAt(s.victim, t).x - killerAt(t, s)!.x).toBeGreaterThanOrEqual(58 - 1e-6);
    expect(killerAt(END, s)).toEqual({ x: 530, y: 400 });
  });
});

describe('the drawings', () => {
  it('has a movement for every guard and for every way of cutting', () => {
    for (const kind of ['lookout', 'brute', 'shooter', 'shield', 'boss'] as const) expect(falls.clips[clipOf(kind)].length).toBeGreaterThan(60);
    for (const cut of ['side', 'up', 'down'] as const) expect(falls.clips[clipOf(cut)].length).toBeGreaterThan(60);
  });

  it('goes through every movement in order, black in the white part and in colour after it', () => {
    for (const clip of Object.values(falls.clips)) {
      const shown = times.map((t) => drawingAt(t, clip.length));
      shown.forEach((n, i) => { if (i > 0) expect(n - shown[i - 1]!).toBeGreaterThanOrEqual(0); });
      expect(shown[0]).toBe(0);
      expect(shown.at(-1)).toBe(clip.length - 1);
      const colour = Math.floor(clip.length * falls.white);
      times.forEach((t, i) => expect(shown[i]! < colour).toBe(inWhite(t)));
    }
  });

  it('never holds a drawing long enough to look stuck', () => {
    for (const clip of Object.values(falls.clips)) {
      const shown = times.filter(inWhite).map((t) => drawingAt(t, clip.length));
      const longest = Math.max(...shown.map((n) => shown.filter((m) => m === n).length));
      expect(longest).toBeLessThanOrEqual(3);
    }
  });
});

describe('the bodies', () => {
  it('start at the contact and end where the room left them', () => {
    const s = scene();
    expect(bodyAt(s.victim, 0)).toEqual(s.victim.from);
    expect(bodyAt(s.victim, END)).toEqual(s.victim.to);
  });

  it('move a little in every picture, without jumps', () => {
    const s = scene({ victim: { from: { x: 500, y: 200 }, to: { x: 640, y: 400 } } });
    times.slice(1).forEach((t, i) => {
      const [a, b] = [bodyAt(s.victim, times[i]!), bodyAt(s.victim, t)];
      expect(b.x).toBeGreaterThanOrEqual(a.x);
      expect(b.y).toBeGreaterThanOrEqual(a.y);
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(9);
    });
  });
});

describe('the camera', () => {
  it('goes in once and comes out once, from the normal view and back to it', () => {
    const shots = times.map((t) => cameraAt(t, base, scene()));
    const zooms = shots.map((c) => c.zoom);
    expect(zooms[0]).toBeCloseTo(base.zoom, 5);
    expect(zooms.at(-1)).toBeCloseTo(base.zoom, 5);
    const turns = zooms.slice(2).filter((z, i) => (zooms[i + 1]! - zooms[i]!) * (z - zooms[i + 1]!) < 0).length;
    expect(turns).toBe(1);
    expect(Math.max(...zooms)).toBeGreaterThan(3.5);
    expect(shots.at(-1)).toMatchObject({ x: base.x, y: base.y, roll: 0 });
  });

  it('has no cut of its own when the colours come back', () => {
    const [a, b] = [cameraAt(SHOT.white - 1 / 60, base, scene()), cameraAt(SHOT.white + 1 / 60, base, scene())];
    expect(Math.abs(b.zoom / a.zoom - 1)).toBeLessThan(0.02);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(8);
  });

  it('keeps both bodies, from head to feet, on the screen during the white part', () => {
    for (const side of [1, -1] as const) for (const push of [0, 60, 140, 260]) {
      const s = scene({ side, victim: { from: { x: 500, y: 400 }, to: { x: 500 + side * push, y: 400 } }, killer: { from: { x: 500 - side * 58, y: 400 }, to: { x: 500 - side * 20, y: 400 } } });
      for (const t of times.filter((v) => v > 0.5 && inWhite(v))) {
        const c = cameraAt(t, base, s);
        const [v, k] = [bodyAt(s.victim, t).x, bodyAt(s.killer!, t).x];
        for (const x of [v + side * 40, k - side * 40]) expect(Math.abs(x - c.x) * c.zoom).toBeLessThan(640);
        for (const y of [400, 400 - 90]) expect(Math.abs(y - c.y) * c.zoom).toBeLessThan(360);
      }
    }
  });

  it('does not lean when the player turned the shaking off', () => {
    for (const t of times) expect(Math.abs(cameraAt(t, base, scene({ tilt: 0 })).roll)).toBe(0);
  });
});

describe('the paper and the ink', () => {
  it('gets darker with the flashes option, and never as dark as the bodies', () => {
    expect(paper(1)).toBe('#f6f5f1');
    const light = (c: string): number => parseInt(c.slice(1, 3), 16);
    expect(light(paper(0.5))).toBeLessThan(light(paper(1)));
    expect(light(paper(0))).toBeLessThan(light(paper(0.5)));
    expect(light(paper(0))).toBeGreaterThan(90);
  });

  it('is the same splash every time, thrown the way of the blow', () => {
    expect(splashOf(12)).toEqual(splashOf(12));
    const mean = splashOf(34).reduce((sum, d) => sum + Math.cos(d.angle), 0) / 34;
    expect(mean).toBeGreaterThan(0.2);
  });
});

describe('the sheets of phones', () => {
  it('are half of the big ones, with every drawing inside', async () => {
    for (const [name, drawings] of Object.entries(falls.clips)) {
      const [big, small] = await Promise.all(['', '-small'].map((end) => sharp(`public/art/last-${name}${end}.webp`).metadata()));
      expect([small!.width, small!.height], name).toEqual([big!.width! / 2, Math.ceil(big!.height! / 2)]);
      expect(Math.max(...drawings.map(([, y, , h]) => y! + h!)) / 2, name).toBeLessThanOrEqual(small!.height!);
    }
  });
});
