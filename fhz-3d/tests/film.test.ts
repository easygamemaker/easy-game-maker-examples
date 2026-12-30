import { describe, expect, it } from 'vitest';
import art from '../src/data/art.json';
import { frameAt, type AnimData } from '../src/view/film';

const cell = (t: number) => [0, 0, 0, 1, 1, 0, 0, t] as const;
const anim = (loop: boolean): AnimData => ({ end: 0.4, loop, density: 1, frames: [cell(0), cell(0.1), cell(0.3)] });

describe('filmed movements', () => {
  it('shows each drawing for the time it has in the clip', () => {
    expect([0, 0.05, 0.1, 0.29, 0.3].map((t) => frameAt(anim(false), t))).toEqual([0, 0, 1, 1, 2]);
  });
  it('repeats a loop and holds the end of the others', () => {
    expect(frameAt(anim(true), 0.45)).toBe(0);
    expect(frameAt(anim(false), 9)).toBe(2);
  });
  it('never holds a drawing for long while a character moves', () => {
    for (const [name, a] of Object.entries({ ...art.normal, ...art.laranja })) {
      if (name === 'parada') continue;
      const holds = a.frames.slice(1).map((f, i) => (f[7] as number) - (a.frames[i]![7] as number));
      expect(Math.max(...holds), name).toBeLessThanOrEqual(0.34);
    }
  });
});
