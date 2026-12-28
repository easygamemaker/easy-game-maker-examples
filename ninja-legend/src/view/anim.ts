import type { Boss } from '../sim/boss';
import { BOSS } from '../sim/tuning';
import type { GuardKind } from '../sim/world';
import type { Pose } from '../sim/player';
import type { ArtName } from './art';

/** Everything that decides which drawing of the player shows. Counters are in ticks and distances in pixels. */
export interface PlayerMotion {
  readonly pose: Pose;
  readonly vy: number;
  readonly ground: boolean;
  readonly moving: boolean;
  readonly carrying: boolean;
  /** Distance run since the start, which drives the legs. */
  readonly dist: number;
  readonly sinceSlash: number;
  /** Vertical part of the aim of the last slash, -1 up and 1 down. */
  readonly slashY: number;
  readonly sinceLand: number;
  readonly sinceThrow: number;
  /** 0 to 1 along the roll. */
  readonly roll: number;
  readonly sinceDeath: number;
}

/** What the master is doing, and the ticks since he vanished. */
export type BossMotion = Pick<Boss, 'lives' | 'move' | 'dash' | 'opening' | 'away' | 'returns'> & { readonly sinceAway: number };

export interface GuardMotion {
  readonly boss?: BossMotion;
  readonly kind: GuardKind;
  readonly state: 'patrol' | 'suspicious' | 'alert' | 'dead';
  readonly moving: boolean;
  readonly ground: boolean;
  readonly dist: number;
  readonly windup: number;
  readonly recover: number;
  readonly sinceAlert: number;
  readonly sinceDeath: number;
}

/** Drawings of each cycle and the pixels the ground passes meanwhile, measured on the planted foot by tools/build-art.mjs. */
export const RUN = { frames: 12, stride: 150 } as const;
export const SNEAK = { frames: 16, stride: 40 } as const;
const WALK = { frames: 16, stride: { lookout: 59, brute: 77, shooter: 69, shield: 60, boss: 52 } } as const;
/** The swing holds its longest pose, which is the one the eye keeps. */
const SWING = { back: 1, full: 9, past: 15, end: 20 } as const;
const RECOVER = { strike: 22 } as const;

const cycle = (dist: number, stride: number, frames: number): number =>
  Math.floor((((dist % stride) + stride) % stride) / stride * frames) % frames;

const frame = (name: string): ArtName => name as ArtName;

function swing(m: PlayerMotion): ArtName | null {
  if (m.sinceSlash >= SWING.end) return null;
  if (m.slashY < -0.6) return m.sinceSlash < SWING.past ? 'akemi-cut-rise' : null;
  if (m.slashY > 0.6 && !m.ground) return m.sinceSlash < SWING.past ? 'akemi-cut-dive' : null;
  if (m.sinceSlash < SWING.back) return 'akemi-cut-back';
  if (m.sinceSlash < SWING.full) return 'akemi-cut-full';
  if (m.sinceSlash < SWING.past) return 'akemi-cut-past';
  return m.ground && !m.moving ? 'akemi-cut-kneel' : null;
}

export function playerFrame(m: PlayerMotion): ArtName {
  if (m.pose === 'dead') return m.sinceDeath < 6 ? 'akemi-hurt' : m.sinceDeath < 26 ? 'akemi-fling' : m.sinceDeath < 32 ? 'akemi-crash' : 'akemi-down';
  if (m.pose === 'hook') return 'akemi-hang';
  const cut = swing(m);
  if (cut) return cut;
  if (m.pose === 'roll') return frame(`akemi-roll-${Math.min(3, Math.floor(m.roll * 4))}`);
  if (m.sinceThrow < 12) return 'akemi-throw';
  switch (m.pose) {
    case 'run': return frame(`akemi-run-${cycle(m.dist, RUN.stride, RUN.frames)}`);
    case 'sneak': return frame(`akemi-sneak-${cycle(m.dist, SNEAK.stride, SNEAK.frames)}`);
    case 'crouch': case 'hidden': return 'akemi-crouch';
    case 'wall': return 'akemi-wall';
    case 'jump': return m.vy < -420 ? 'akemi-leap' : 'akemi-tuck';
    case 'fall': return m.vy < 160 ? 'akemi-float' : 'akemi-fall';
    default: return m.sinceLand < 7 ? 'akemi-land' : 'akemi-idle';
  }
}

/** Drawings of each movement of the master and the ticks each one stays. */
const ACT = { coil: [4, 9], cut: [9, 3], kneel: [8, 4], aim: [8, 3.4], throw: [8, 3], sign: [8, 2], fall: [19, 4.6], stagger: [7, 5] } as const;
/** Ticks a wound shows before he makes his sign, and until the smoke hides him. */
const WOUND = 12;
export const hidesAt = (returns: Boss['returns']): number => ACT.sign[0] * ACT.sign[1] + (returns === 'behind' ? 0 : WOUND);

function act(name: string, [frames, ticks]: readonly [number, number], since: number): ArtName {
  return frame(`boss-${name}-${Math.max(0, Math.min(frames - 1, Math.floor(since / ticks)))}`);
}

function bossFrame(m: GuardMotion, b: BossMotion): ArtName {
  if (m.state === 'dead') return act('fall', ACT.fall, m.sinceDeath);
  if (b.away > 0) {
    const wound = b.returns === 'behind' ? 0 : WOUND;
    return b.sinceAway < wound ? act('fall', ACT.stagger, b.sinceAway) : act('sign', ACT.sign, b.sinceAway - wound);
  }
  if (b.dash > 0) return act('cut', ACT.cut, BOSS.dashTicks - b.dash);
  if (m.windup > 0) return b.move === 'throw' ? act('aim', ACT.aim, BOSS.windup.throw - m.windup) : act('coil', ACT.coil, BOSS.windup.dash - m.windup);
  if (m.recover > 0) {
    const since = BOSS.open[b.opening] - m.recover;
    if (b.opening === 'throw') return act('throw', ACT.throw, since);
    return b.opening === 'dash' ? act('kneel', ACT.kneel, since) : act('fall', ACT.stagger, since);
  }
  if (m.moving) return frame(`boss-walk-${cycle(m.dist, WALK.stride.boss, WALK.frames)}`);
  if (m.state === 'alert') return 'boss-guard';
  return m.state === 'patrol' && b.lives === BOSS.lives ? 'boss-back' : 'boss-idle';
}

export function guardFrame(m: GuardMotion): ArtName {
  if (m.boss) return bossFrame(m, m.boss);
  const k = m.kind;
  if (m.state === 'dead') {
    if (m.sinceDeath < 5) return frame(`${k}-hurt`);
    if (!m.ground || m.sinceDeath < 9) return frame(`${k}-fling`);
    // The lookout has no picture of the crash, so it goes straight to the floor.
    return frame(m.sinceDeath < 34 && k !== 'lookout' ? `${k}-crash` : `${k}-dead`);
  }
  if (m.windup > 0) return frame(`${k}-windup`);
  if (m.recover > RECOVER.strike) return frame(`${k}-strike`);
  if (m.recover > 0) return frame(`${k}-recover`);
  if (m.state === 'alert' && m.sinceAlert < 24) return frame(`${k}-shout`);
  if (m.moving) return frame(`${k}-walk-${cycle(m.dist, WALK.stride[k], WALK.frames)}`);
  return frame(m.state === 'suspicious' ? `${k}-peer` : `${k}-idle`);
}
