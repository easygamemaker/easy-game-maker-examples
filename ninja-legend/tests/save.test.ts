import { describe, expect, test } from 'vitest';
import { EMPTY_SAVE, isOpen, parseSave, withOption, totals, withResult } from '../src/save';

const RESULT = { grade: 'B', style: 'blade', ticks: 900, scroll: false } as const;

describe('progress', () => {
  test('starts with only the first room open', () => {
    expect(isOpen(EMPTY_SAVE, ['a', 'b', 'c'], 0)).toBe(true);
    expect(isOpen(EMPTY_SAVE, ['a', 'b', 'c'], 1)).toBe(false);
  });

  test('winning a room opens the next one', () => {
    const save = withResult(EMPTY_SAVE, 'a', RESULT);
    expect(isOpen(save, ['a', 'b', 'c'], 1)).toBe(true);
    expect(isOpen(save, ['a', 'b', 'c'], 2)).toBe(false);
    expect(EMPTY_SAVE.best).toEqual({});
  });

  test('keeps the best grade, the best time and the scroll from different runs', () => {
    const first = withResult(EMPTY_SAVE, 'a', { ...RESULT, grade: 'A', scroll: true });
    const second = withResult(first, 'a', { ...RESULT, grade: 'C', ticks: 500 });
    expect(second.best['a']).toEqual({ grade: 'A', style: 'blade', ticks: 500, scroll: true });
  });

  test('options stay between their limits', () => {
    expect(withOption(EMPTY_SAVE, 'music', 14).options.music).toBe(10);
    expect(withOption(EMPTY_SAVE, 'effects', -1).options.effects).toBe(0);
  });
});

describe('parseSave', () => {
  test('reads back what was written', () => {
    const save = withOption(withResult(EMPTY_SAVE, 'a', RESULT), 'music', 3);
    expect(parseSave(JSON.stringify(save))).toEqual(save);
  });

  test.each([null, '', '{', '[]', '7', '{"options":{"music":"x"},"best":{"a":{"grade":"Z"}}}'])('falls back to an empty save for %s', (text) => {
    expect(parseSave(text)).toEqual(EMPTY_SAVE);
  });
});

test('the ending adds up what was done in every room', () => {
  const save = [['a', 'S', 60, true], ['b', 'A', 90, false], ['c', 'S', 30, true]].reduce((s, [id, grade, ticks, scroll]) =>
    withResult(s, id as string, { grade: grade as 'S', style: 'blade', ticks: ticks as number, scroll: scroll as boolean }), EMPTY_SAVE);
  expect(totals(save, ['a', 'b', 'c', 'd'])).toEqual({ rooms: 4, won: 3, top: 2, scrolls: 2, ticks: 180 });
  expect(totals(EMPTY_SAVE, ['a'])).toEqual({ rooms: 1, won: 0, top: 0, scrolls: 0, ticks: 0 });
});
