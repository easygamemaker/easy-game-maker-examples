import { describe, expect, test } from 'vitest';
import { padBrand, type Device } from '../src/input/device';
import { COMMANDS, keyFor } from '../src/input/prompts';
import { readPad, type PadState } from '../src/input/pad';
import { BUTTONS, STICK, TouchPad } from '../src/input/touch';

const pad = (over: Partial<PadState> = {}): PadState => ({ buttons: [], left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, ...over });
const held = (...indices: number[]): boolean[] => Array.from({ length: 17 }, (_, i) => indices.includes(i));

describe('device', () => {
  test('tells a PlayStation pad from the others by its id', () => {
    expect(padBrand('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation');
    expect(padBrand('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('xbox');
    expect(padBrand('')).toBe('xbox');
  });
});

describe('prompts', () => {
  test('every command has a key on every device', () => {
    const devices: Device[] = ['keyboard', 'xbox', 'playstation', 'touch'];
    for (const device of devices) for (const c of COMMANDS) expect(keyFor(c.id, device)).not.toHaveLength(0);
  });

  test('the same command shows the key of the device in use', () => {
    expect(keyFor('jump', 'keyboard')).toEqual(['Espaço']);
    expect(keyFor('jump', 'xbox')).toEqual(['A']);
    expect(keyFor('jump', 'playstation')).toEqual(['✕']);
  });
});

describe('gamepad', () => {
  test('the stick moves, ducks and ignores small tilts', () => {
    expect(readPad(pad({ left: { x: 0.8, y: 0 } })).moveX).toBe(1);
    expect(readPad(pad({ left: { x: -0.2, y: 0 } })).moveX).toBe(0);
    expect(readPad(pad({ left: { x: 0, y: 0.9 } })).down).toBe(true);
  });

  test('the d-pad moves too and buttons act', () => {
    const i = readPad(pad({ buttons: held(0, 2, 14) }));
    expect(i).toMatchObject({ moveX: -1, jump: true, attack: true, roll: false });
  });

  test('the left stick aims in eight directions', () => {
    expect(readPad(pad({ left: { x: 1, y: 0.2 } })).aim).toBeCloseTo(0);
    expect(readPad(pad({ left: { x: 0.7, y: -0.6 } })).aim).toBeCloseTo(-Math.PI / 4);
  });

  test('the right stick aims before the left one', () => {
    expect(readPad(pad({ left: { x: 1, y: 0 }, right: { x: 0, y: -1 } })).aim).toBeCloseTo(-Math.PI / 2);
    expect(readPad(pad({ left: { x: 0, y: -1 } })).aim).toBeCloseTo(-Math.PI / 2);
    expect(readPad(pad()).aim).toBeNull();
  });
});

describe('touch', () => {
  const cut = BUTTONS.find((b) => b.id === 'attack')!;
  const toss = BUTTONS.find((b) => b.id === 'aiming')!;

  test('keeps the thumb on the stick, and no button, when a room starts again', () => {
    const t = new TouchPad();
    t.down(1, 200, 560);
    t.move(1, 280, 560);
    t.down(2, BUTTONS[0]!.x, BUTTONS[0]!.y);
    t.handOver();
    expect(t.read()).toMatchObject({ moveX: 1, attack: false });
  });

  test('a finger on the left works as a stick from where it lands', () => {
    const t = new TouchPad();
    t.down(1, STICK.x, STICK.y);
    t.move(1, STICK.x + 60, STICK.y);
    expect(t.read()).toMatchObject({ moveX: 1, down: false });
    t.move(1, STICK.x + 5, STICK.y + 60);
    expect(t.read()).toMatchObject({ moveX: 0, down: true });
    t.up(1);
    expect(t.read()).toMatchObject({ moveX: 0, down: false });
  });

  test('two fingers run and cut at the same time', () => {
    const t = new TouchPad();
    t.down(1, STICK.x, STICK.y);
    t.move(1, STICK.x + 60, STICK.y);
    t.down(2, cut.x, cut.y);
    expect(t.read()).toMatchObject({ moveX: 1, attack: true });
  });

  test('a tap shorter than one reading is not lost', () => {
    const t = new TouchPad();
    t.down(2, cut.x, cut.y);
    t.up(2);
    expect(t.read().attack).toBe(true);
    expect(t.read().attack).toBe(false);
  });

  test('dragging the throw button aims and the aim survives the release', () => {
    const t = new TouchPad();
    t.down(3, toss.x, toss.y);
    t.move(3, toss.x, toss.y - 70);
    expect(t.read()).toMatchObject({ aiming: true });
    t.up(3);
    const last = t.read();
    expect(last.aiming).toBe(false);
    expect(last.aim).toBeCloseTo(-Math.PI / 2);
  });

  test('buttons do not overlap and stay inside the screen', () => {
    for (const a of BUTTONS) {
      expect(a.x + a.r).toBeLessThanOrEqual(1280);
      expect(a.y + a.r).toBeLessThanOrEqual(720);
      for (const b of BUTTONS) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r);
    }
  });
});
