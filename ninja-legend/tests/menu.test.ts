import { describe, expect, test } from 'vitest';
import { Mute, NAV_KEYS, Nav, type NavKey, type NavState } from '../src/input/nav';
import { nextIndex } from '../src/ui/choices';

const REST: NavState = { up: false, down: false, left: false, right: false, ok: false, back: false, pause: false, help: false };

describe('Nav', () => {
  test('a press counts once while it is held', () => {
    const nav = new Nav();
    nav.step(REST, 0.016);
    expect(nav.step({ ...REST, ok: true }, 0.016)).toEqual(['ok']);
    expect(nav.step({ ...REST, ok: true }, 2)).toEqual([]);
  });

  test('a held direction repeats after a pause', () => {
    const nav = new Nav();
    nav.step(REST, 0.016);
    const down = { ...REST, down: true };
    expect(nav.step(down, 0.016)).toEqual(['down']);
    expect(nav.step(down, 0.2)).toEqual([]);
    expect(nav.step(down, 0.25)).toEqual(['down']);
    expect(nav.step(down, 0.05)).toEqual([]);
    expect(nav.step(down, 0.1)).toEqual(['down']);
  });

  test('what was already held when a menu opens does nothing until it is let go', () => {
    const nav = new Nav();
    expect(nav.step({ ...REST, ok: true }, 0.016)).toEqual([]);
    nav.step(REST, 0.016);
    expect(nav.step({ ...REST, ok: true }, 0.016)).toEqual(['ok']);
    nav.reset();
    expect(nav.step({ ...REST, ok: true }, 0.016)).toEqual([]);
  });
});

test('a button that closed a menu does not act in the game until it is released', () => {
  const mute = new Mute<'attack' | 'jump'>();
  mute.all(['attack', 'jump']);
  expect(mute.filter('attack', true)).toBe(false);
  expect(mute.filter('jump', false)).toBe(false);
  expect(mute.filter('jump', true)).toBe(true);
  expect(mute.filter('attack', true)).toBe(false);
  expect(mute.filter('attack', false)).toBe(false);
  expect(mute.filter('attack', true)).toBe(true);
});

describe('nextIndex', () => {
  const items = [{}, { locked: true }, {}, {}];
  test('skips locked items', () => expect(nextIndex(items, 0, 1)).toBe(2));
  test('goes around both ends', () => {
    expect(nextIndex(items, 3, 1)).toBe(0);
    expect(nextIndex(items, 0, -1)).toBe(3);
  });
  test('stays when everything else is locked', () => expect(nextIndex([{}, { locked: true }], 0, 1)).toBe(0));
});

test('a new press counts even right after a menu opened', () => {
  const nav = new Nav();
  const none = Object.fromEntries(NAV_KEYS.map((k) => [k, false])) as Record<NavKey, boolean>;
  nav.reset();
  expect(nav.step({ ...none, ok: true }, 1 / 60)).toEqual([]);
  nav.reset();
  expect(nav.step({ ...none, ok: true }, 1 / 60, { ...none, ok: true })).toEqual(['ok']);
  expect(nav.step({ ...none, ok: true }, 1 / 60)).toEqual([]);
});
