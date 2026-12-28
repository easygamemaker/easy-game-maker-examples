import { buttonName, DEFAULT_BINDINGS, keyName, type Bindings } from './bindings';
import type { Device } from './device';

export type CommandId = 'move' | 'jump' | 'down' | 'roll' | 'attack' | 'aiming' | 'swap' | 'focus' | 'use';

/** Every command the player should know, in the order they matter. */
export const COMMANDS: readonly { readonly id: CommandId; readonly label: string }[] = [
  { id: 'move', label: 'Andar' },
  { id: 'jump', label: 'Pular' },
  { id: 'down', label: 'Abaixar' },
  { id: 'roll', label: 'Rolar' },
  { id: 'attack', label: 'Cortar' },
  { id: 'aiming', label: 'Lançar' },
  { id: 'swap', label: 'Trocar' },
  { id: 'focus', label: 'Foco' },
  { id: 'use', label: 'Usar' },
];

/** On touch each button carries its own name. */
const TOUCH: Readonly<Record<CommandId, string>> = {
  move: 'Direcional', jump: 'Pular', down: 'Direcional ↓', roll: 'Rolar', attack: 'Cortar',
  aiming: 'Lançar', swap: 'Trocar', focus: 'Foco', use: 'Usar',
};

/** The names of the keys or buttons of a command, as the player chose them. */
export function keyFor(id: CommandId, device: Device, b: Bindings = DEFAULT_BINDINGS): readonly string[] {
  if (device === 'touch') return [TOUCH[id]];
  if (device === 'keyboard') return id === 'move' ? [keyName(b.keys.left), keyName(b.keys.right)] : [keyName(b.keys[id])];
  if (id === 'move') return ['L'];
  return id === 'down' ? ['L ↓'] : [buttonName(b.pad[id], device)];
}

/** Commands outside the fight, shown on the card of the menus. */
export const SYSTEM: Readonly<Record<Device, readonly { readonly label: string; readonly key: string }[]>> = {
  keyboard: [{ label: 'Pausar', key: 'Esc' }, { label: 'Ver comandos jogando', key: 'H' }],
  xbox: [{ label: 'Pausar', key: 'Menu' }, { label: 'Ver comandos jogando', key: 'View' }],
  playstation: [{ label: 'Pausar', key: 'Options' }, { label: 'Ver comandos jogando', key: 'Create' }],
  touch: [{ label: 'Pausar', key: 'II' }],
};
