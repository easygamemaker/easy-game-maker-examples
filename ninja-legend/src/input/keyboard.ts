import type { Action, KeyMap } from './bindings';
import type { Intent } from './pad';

/** Keys that also work, as long as the player does not choose them for something else. */
const SPARE: Readonly<Partial<Record<Action, readonly string[]>>> = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], down: ['ArrowDown'], roll: ['ShiftRight'], attack: ['KeyJ'], aiming: ['KeyK'],
};

/** What the keys and the buttons of the mouse ask for. `held` tells whether a code is down. */
export function readKeys(keys: KeyMap, held: (code: string) => boolean): Omit<Intent, 'aim'> {
  const chosen = new Set(Object.values(keys));
  const on = (a: Action): boolean => held(keys[a]) || (SPARE[a] ?? []).some((code) => !chosen.has(code) && held(code));
  const [left, right] = [on('left'), on('right')];
  return {
    moveX: right === left ? 0 : right ? 1 : -1,
    down: on('down'), jump: on('jump'), roll: on('roll'), focus: on('focus'),
    swap: on('swap'), use: on('use'), attack: on('attack'), aiming: on('aiming'),
  };
}
