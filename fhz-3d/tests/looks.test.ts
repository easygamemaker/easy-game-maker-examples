import { describe, expect, it } from 'vitest';
import art from '../src/data/art.json';
import { FRUIT_LOOKS, STRIDE } from '../src/data/looks';
import { FRUITS, ZOMBIES } from '../src/sim/tuning';

type Frames = Record<string, Record<string, { end: number; loop: boolean; frames: number[][] }>>;
const films = art as unknown as Frames;

describe('the filmed characters', () => {
  it.each(Object.keys(FRUITS))('%s has every movement of a fruit', (id) => {
    expect(Object.keys(films[id]!).sort()).toEqual(['estouro', 'parada', 'poder']);
    expect(films[id]!.parada!.loop).toBe(true);
    expect(films[id]!.estouro!.loop).toBe(false);
  });
  it.each(Object.keys(ZOMBIES))('%s has every movement of a zombie', (id) => {
    expect(Object.keys(films[id]!).sort()).toEqual(['andar', 'morte']);
    expect(films[id]!.andar!.loop).toBe(true);
  });
  it('shows its drawings in the order of time', () => {
    for (const film of Object.values(films)) for (const { frames } of Object.values(film)) {
      const times = frames.map((f) => f[7]!);
      expect(times).toEqual([...times].sort((a, b) => a - b));
    }
  });
  it('never walks at a speed that makes the filmed step look slow or rushed', () => {
    for (const [id, z] of Object.entries(ZOMBIES)) {
      const rate = z.speed / STRIDE[id as keyof typeof STRIDE];
      expect(rate).toBeGreaterThan(0.5);
      expect(rate).toBeLessThan(1.2);
    }
  });
  it('teaches the power of every fruit', () => {
    for (const { tip } of Object.values(FRUIT_LOOKS)) expect(tip).toContain('toque durante o voo');
  });
});
