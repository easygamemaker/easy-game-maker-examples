import { describe, expect, test } from 'vitest';
import { ACTIONS, canBind, DEFAULT_BINDINGS, keyName, PAD_ACTIONS, parseBindings, rebindKey, rebindPad } from '../src/input/bindings';
import { readKeys } from '../src/input/keyboard';
import { readPad } from '../src/input/pad';
import { keyFor } from '../src/input/prompts';
import { EMPTY_SAVE, parseSave, withoutProgress, withResult } from '../src/save';

const held = (...codes: string[]) => (code: string): boolean => codes.includes(code);

describe('keys', () => {
  test('the default ones work, and so do the arrows', () => {
    expect(readKeys(DEFAULT_BINDINGS.keys, held('KeyD', 'Space'))).toMatchObject({ moveX: 1, jump: true, attack: false });
    expect(readKeys(DEFAULT_BINDINGS.keys, held('ArrowLeft', 'Mouse0'))).toMatchObject({ moveX: -1, attack: true });
    expect(readKeys(DEFAULT_BINDINGS.keys, held('KeyJ', 'KeyK', 'ShiftRight'))).toMatchObject({ attack: true, aiming: true, roll: true });
  });

  test('a new key does the action and the old one stops', () => {
    const b = rebindKey(DEFAULT_BINDINGS, 'jump', 'KeyW');
    expect(readKeys(b.keys, held('KeyW')).jump).toBe(true);
    expect(readKeys(b.keys, held('Space')).jump).toBe(false);
    expect(DEFAULT_BINDINGS.keys.jump).toBe('Space');
  });

  test('taking the key of another action trades them, so no action is left without a key', () => {
    const b = rebindKey(DEFAULT_BINDINGS, 'use', 'KeyQ');
    expect(b.keys).toMatchObject({ use: 'KeyQ', swap: 'KeyE' });
    expect(new Set(ACTIONS.map((a) => b.keys[a])).size).toBe(ACTIONS.length);
  });

  test('a spare key, such as an arrow, stops being spare once it is chosen for something else', () => {
    const b = rebindKey(DEFAULT_BINDINGS, 'attack', 'ArrowUp');
    expect(readKeys(b.keys, held('ArrowUp'))).toMatchObject({ attack: true, jump: false });
  });

  test('keys that pause, that belong to the browser or that have no name are refused', () => {
    for (const code of ['Escape', 'KeyP', 'KeyH', 'F5', 'Tab', 'ControlLeft', 'MetaLeft', 'AltLeft', 'Mouse4']) expect(canBind(code)).toBe(false);
    for (const code of ['KeyZ', 'Digit1', 'Space', 'ShiftLeft', 'ArrowUp', 'Mouse1']) expect(canBind(code)).toBe(true);
    expect(rebindKey(DEFAULT_BINDINGS, 'jump', 'Escape')).toEqual(DEFAULT_BINDINGS);
  });

  test('have the names printed on them', () => {
    expect(['KeyZ', 'Digit1', 'Space', 'ArrowUp', 'Mouse0', 'Mouse2'].map(keyName)).toEqual(['Z', '1', 'Espaço', '↑', 'Clique', 'Clique direito']);
  });
});

describe('pad', () => {
  const pad = (i: number) => ({ buttons: Array.from({ length: 17 }, (_, k) => k === i), left: { x: 0, y: 0 }, right: { x: 0, y: 0 } });

  test('buttons change and trade places', () => {
    const b = rebindPad(DEFAULT_BINDINGS, 'jump', 2);
    expect(b.pad).toMatchObject({ jump: 2, attack: 0 });
    expect(readPad(pad(2), b.pad)).toMatchObject({ jump: true, attack: false });
    expect(new Set(PAD_ACTIONS.map((a) => b.pad[a])).size).toBe(PAD_ACTIONS.length);
  });

  test('the directions, pause and help stay where they are', () => {
    for (const i of [8, 9, 12, 13, 14, 15, 16, -1]) expect(rebindPad(DEFAULT_BINDINGS, 'jump', i)).toEqual(DEFAULT_BINDINGS);
  });
});

test('the screen shows the chosen key', () => {
  const b = rebindPad(rebindKey(rebindKey(DEFAULT_BINDINGS, 'jump', 'KeyW'), 'left', 'KeyZ'), 'roll', 7);
  expect(keyFor('jump', 'keyboard', b)).toEqual(['W']);
  expect(keyFor('move', 'keyboard', b)).toEqual(['Z', 'D']);
  expect(keyFor('roll', 'xbox', b)).toEqual(['RT']);
  expect(keyFor('roll', 'playstation', b)).toEqual(['R2']);
});

describe('what is kept', () => {
  test('the choices survive in the save', () => {
    const save = { ...EMPTY_SAVE, bindings: rebindKey(DEFAULT_BINDINGS, 'jump', 'KeyW') };
    expect(parseSave(JSON.stringify(save))).toEqual(save);
  });

  test('a save from before, or a broken one, gets the default keys', () => {
    expect(parseSave('{"options":{"music":3},"best":{}}').bindings).toEqual(DEFAULT_BINDINGS);
    for (const raw of [null, 7, {}, { keys: { jump: 'Escape' } }, { keys: { jump: 'KeyQ' } }, { pad: { jump: 9 } }, { pad: { jump: 'x' } }]) {
      const b = parseBindings(raw);
      expect(new Set(ACTIONS.map((a) => b.keys[a])).size).toBe(ACTIONS.length);
      expect(new Set(PAD_ACTIONS.map((a) => b.pad[a])).size).toBe(PAD_ACTIONS.length);
      expect(ACTIONS.every((a) => canBind(b.keys[a]))).toBe(true);
    }
  });

  test('erasing the progress keeps the options and the keys', () => {
    const played = withResult({ ...EMPTY_SAVE, bindings: rebindKey(DEFAULT_BINDINGS, 'jump', 'KeyW') }, 'a', { grade: 'S', style: 'blade', ticks: 9, scroll: true });
    expect(withoutProgress(played)).toEqual({ ...played, best: {} });
  });
});
