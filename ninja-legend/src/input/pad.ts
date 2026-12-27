import type { Input } from '../sim/input';
import { DEFAULT_BINDINGS, type PadMap } from './bindings';

interface Stick { readonly x: number; readonly y: number }
export interface PadState { readonly buttons: readonly boolean[]; readonly left: Stick; readonly right: Stick }

/** What a device asks for. `aim` is null when it does not point anywhere. */
export type Intent = Omit<Input, 'aim'> & { readonly aim: number | null };

/** The d-pad in the standard mapping. */
const ARROWS = { down: 13, left: 14, right: 15 } as const;
const TILT = { move: 0.35, down: 0.6, aim: 0.4 } as const;

const angleOf = (s: Stick): number | null => (Math.hypot(s.x, s.y) > TILT.aim ? Math.atan2(s.y, s.x) : null);

/** A thumb moves and aims at once, so its direction snaps to eight ways. */
export const eightWay = (angle: number): number => Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);

export function readPad(p: PadState, map: PadMap = DEFAULT_BINDINGS.pad): Intent {
  const on = (i: number): boolean => p.buttons[i] ?? false;
  const thumb = angleOf(p.left);
  const right = on(ARROWS.right) || p.left.x > TILT.move;
  const left = on(ARROWS.left) || p.left.x < -TILT.move;
  return {
    moveX: right === left ? 0 : right ? 1 : -1,
    down: on(ARROWS.down) || p.left.y > TILT.down,
    jump: on(map.jump), roll: on(map.roll), attack: on(map.attack), use: on(map.use),
    swap: on(map.swap), focus: on(map.focus), aiming: on(map.aiming),
    aim: angleOf(p.right) ?? (thumb === null ? null : eightWay(thumb)),
  };
}
