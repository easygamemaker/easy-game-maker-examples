import type { Device } from './device';

/** What a key can do. Moving has one key for each side. */
export const ACTIONS = ['left', 'right', 'jump', 'down', 'roll', 'attack', 'aiming', 'swap', 'focus', 'use'] as const;
export type Action = (typeof ACTIONS)[number];
/** On a pad the stick and the arrows always move. */
export const PAD_ACTIONS = ['jump', 'roll', 'attack', 'aiming', 'swap', 'focus', 'use'] as const;
export type PadAction = (typeof PAD_ACTIONS)[number];

export type KeyMap = Readonly<Record<Action, string>>;
export type PadMap = Readonly<Record<PadAction, number>>;
/** `Mouse0` to `Mouse2` are the buttons of the mouse and the others are codes of the keyboard. */
export interface Bindings { readonly keys: KeyMap; readonly pad: PadMap }

export const ACTION_NAMES: Readonly<Record<Action, string>> = {
  left: 'Andar para a esquerda', right: 'Andar para a direita', jump: 'Pular', down: 'Abaixar', roll: 'Rolar',
  attack: 'Cortar', aiming: 'Lançar', swap: 'Trocar item', focus: 'Foco', use: 'Usar',
};

export const DEFAULT_BINDINGS: Bindings = {
  keys: {
    left: 'KeyA', right: 'KeyD', jump: 'Space', down: 'KeyS', roll: 'ShiftLeft',
    attack: 'Mouse0', aiming: 'Mouse2', swap: 'KeyQ', focus: 'KeyF', use: 'KeyE',
  },
  pad: { jump: 0, roll: 1, attack: 2, use: 3, swap: 4, focus: 5, aiming: 6 },
};

const NAMES: Readonly<Record<string, string>> = {
  Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift direito', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
  Mouse0: 'Clique', Mouse1: 'Clique do meio', Mouse2: 'Clique direito', Comma: ',', Period: '.',
};
/** P pauses and H shows the commands. */
const TAKEN: ReadonlySet<string> = new Set(['KeyP', 'KeyH']);

export const keyName = (code: string): string => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
export const canBind = (code: string): boolean => !TAKEN.has(code) && (code in NAMES || /^(Key[A-Z]|(Digit|Numpad)\d)$/.test(code));

const BUTTONS: Readonly<Record<'xbox' | 'playstation', readonly string[]>> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '', '', 'L3', 'R3'],
  playstation: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '', '', 'L3', 'R3'],
};
export const buttonName = (index: number, device: Device): string => BUTTONS[device === 'playstation' ? 'playstation' : 'xbox'][index] ?? '';
export const canBindButton = (index: number): boolean => buttonName(index, 'xbox') !== '';

/** Gives `value` to one action. Whoever had it gets the old one, so nothing is left without a button. */
function trade<K extends string, V>(map: Readonly<Record<K, V>>, action: K, value: V): Readonly<Record<K, V>> {
  const other = (Object.keys(map) as K[]).find((k) => map[k] === value);
  return { ...map, ...(other ? { [other]: map[action] } : {}), [action]: value };
}

export const rebindKey = (b: Bindings, action: Action, code: string): Bindings =>
  canBind(code) ? { ...b, keys: trade(b.keys, action, code) } : b;
export const rebindPad = (b: Bindings, action: PadAction, index: number): Bindings =>
  canBindButton(index) ? { ...b, pad: trade(b.pad, action, index) } : b;

/** Tells two choices of buttons apart, to name what is drawn with them. */
export const bindingsTag = (b: Bindings): string => [...ACTIONS.map((a) => b.keys[a]), ...PAD_ACTIONS.map((a) => b.pad[a])].join('.');

const fields = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});

/** Reads stored bindings one by one, so a bad one never leaves an action without a button. */
export function parseBindings(raw: unknown): Bindings {
  const keys = fields(fields(raw)['keys']);
  const pad = fields(fields(raw)['pad']);
  const typed = ACTIONS.reduce((b, a) => (typeof keys[a] === 'string' ? rebindKey(b, a, keys[a]) : b), DEFAULT_BINDINGS);
  return PAD_ACTIONS.reduce((b, a) => (typeof pad[a] === 'number' ? rebindPad(b, a, pad[a]) : b), typed);
}
