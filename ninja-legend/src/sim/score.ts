import type { Stats } from './world';

export type Grade = 'S' | 'A' | 'B' | 'C';

export interface RoomScore {
  readonly shadow: number;
  readonly blade: number;
  readonly style: 'shadow' | 'blade';
  readonly grade: Grade;
}

const COST = { alarm: 0.35, body: 0.15 } as const;
const SHARE = { kills: 0.7, time: 0.3 } as const;

export const gradeFor = (ratio: number): Grade =>
  ratio >= 0.9 ? 'S' : ratio >= 0.7 ? 'A' : ratio >= 0.45 ? 'B' : 'C';

/** Rates a room by both styles, 0 to 1, and keeps the better one. */
export function gradeOf(s: Stats, guards: number, par: number): RoomScore {
  const shadow = Math.max(0, 1 - s.alarms * COST.alarm - s.bodiesFound * COST.body);
  const kills = guards === 0 ? 1 : s.kills / guards;
  const blade = kills * SHARE.kills + Math.min(1, par / Math.max(1, s.tick)) * SHARE.time;
  const style = shadow >= blade ? 'shadow' : 'blade';
  return { shadow, blade, style, grade: gradeFor(Math.max(shadow, blade)) };
}
