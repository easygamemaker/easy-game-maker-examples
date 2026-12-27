/** One tick of player intent. Plain values only, so a run can be recorded and replayed. */
export interface Input {
  readonly moveX: -1 | 0 | 1;
  readonly down: boolean;
  readonly jump: boolean;
  readonly attack: boolean;
  readonly roll: boolean;
  readonly focus: boolean;
  readonly aiming: boolean;
  readonly swap: boolean;
  readonly use: boolean;
  /** Aim direction in 256ths of a turn, 0 = right, growing clockwise (screen y grows down). */
  readonly aim: number;
}

export const NO_INPUT: Input = {
  moveX: 0, down: false, jump: false, attack: false, roll: false,
  focus: false, aiming: false, swap: false, use: false, aim: 0,
};

const FLAGS = ['down', 'jump', 'attack', 'roll', 'focus', 'aiming', 'swap', 'use'] as const;
const TURN = 256;

export const quantizeAim = (radians: number): number =>
  ((Math.round((radians / (Math.PI * 2)) * TURN) % TURN) + TURN) % TURN;

export const aimAngle = (input: Input): number => (input.aim / TURN) * Math.PI * 2;

/** 8 flags, 2 bits of direction and 8 bits of aim in one integer. */
export function packInput(i: Input): number {
  const flags = FLAGS.reduce((acc, name, bit) => (i[name] ? acc | (1 << bit) : acc), 0);
  return flags | ((i.moveX + 1) << 8) | (i.aim << 10);
}

export function unpackInput(n: number): Input {
  const flag = (bit: number): boolean => (n & (1 << bit)) !== 0;
  return {
    down: flag(0), jump: flag(1), attack: flag(2), roll: flag(3),
    focus: flag(4), aiming: flag(5), swap: flag(6), use: flag(7),
    moveX: (((n >> 8) & 3) - 1) as Input['moveX'],
    aim: (n >> 10) & 255,
  };
}
