import { describe, expect, it } from 'vitest';
import { FINAL, STAGES } from '../src/data/stages';
import { createWorld, starsOf } from '../src/sim/world';
import { EMPTY, nextStage, parse, resultWord, unlocked, withResult } from '../src/save';

describe('the opening film', () => {
  it('is shown once', () => {
    expect(EMPTY.seen).toBe(false);
    expect(parse(JSON.stringify({ ...EMPTY, seen: true })).seen).toBe(true);
  });
  it('is shown to who has a save from before it existed', () => {
    const old = parse('{"muted":true,"stages":[{"stars":2,"score":100}]}');
    expect(old).toEqual({ muted: true, seen: false, stages: [{ stars: 2, score: 100 }] });
  });
});

describe('the last stage', () => {
  const won = (n: number) => ({ muted: false, seen: true, stages: Array.from({ length: n }, () => ({ stars: 1, score: 1 })) });
  it('opens after every other stage is won', () => {
    expect(unlocked(won(FINAL - 1), FINAL)).toBe(false);
    expect(unlocked(won(FINAL), FINAL)).toBe(true);
  });
  it('is the next one after the last place', () => { expect(nextStage(won(FINAL))).toBe(FINAL); });
  it('sends back to the start who won it all', () => { expect(nextStage(won(FINAL + 1))).toBe(0); });
});

describe('progress', () => {
  it('keeps the best result of each stage', () => {
    const once = withResult(EMPTY, 0, 2, 300);
    expect(withResult(once, 0, 1, 500).stages[0]).toEqual({ stars: 2, score: 500 });
    expect(EMPTY.stages).toEqual([]);
  });
  it('opens a stage only after the one before is won', () => {
    expect(unlocked(EMPTY, 0)).toBe(true);
    expect(unlocked(EMPTY, 1)).toBe(false);
    expect(unlocked(withResult(EMPTY, 0, 1, 100), 1)).toBe(true);
  });
  it('starts at the first stage without a result', () => {
    expect(nextStage(EMPTY)).toBe(0);
    expect(nextStage(withResult(EMPTY, 0, 3, 1))).toBe(1);
  });
  it('goes back to the first stage when all are won', () => {
    const all = STAGES.reduce((s, _, i) => withResult(s, i, 3, 1), EMPTY);
    expect(nextStage(all)).toBe(FINAL);
  });
  it('survives broken data', () => {
    for (const bad of [null, '', '{', '[]', '{"stages":[{"stars":"9"}]}', '{"muted":3}']) expect(parse(bad)).toEqual(EMPTY);
    const good = withResult(EMPTY, 0, 2, 300);
    expect(parse(JSON.stringify(good))).toEqual(good);
  });
  it('has a word for each number of stars', () => {
    expect([1, 2, 3].map(resultWord)).toEqual(['muitobem', 'arrasou', 'perfeito']);
  });
});

describe('stages', () => {
  it('can all be won with stars to spare', () => {
    for (const { stage } of STAGES) {
      const spare = stage.fruits.length - stage.zombies.length;
      expect(starsOf(spare)).toBeGreaterThan(1);
      expect(createWorld(stage).phase).toBe('play');
    }
  });
});
