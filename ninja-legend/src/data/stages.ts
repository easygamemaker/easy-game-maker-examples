import type { RoomDef } from '../sim/world';
import { MARKET } from './rooms/market';
import { ROOFTOPS } from './rooms/rooftops';
import { SUBWAY } from './rooms/subway';
import { SUMMIT } from './rooms/summit';
import { TOWER } from './rooms/tower';

/** Where a stage happens. The look and the music follow it. */
export type Place = 'rooftops' | 'market' | 'subway' | 'tower' | 'summit';
export interface Stage { readonly place: Place; readonly name: string; readonly rooms: readonly RoomDef[] }

export const STAGES: readonly Stage[] = [
  { place: 'rooftops', name: 'Telhados na chuva', rooms: ROOFTOPS },
  { place: 'market', name: 'Feira noturna', rooms: MARKET },
  { place: 'subway', name: 'Estação de metrô', rooms: SUBWAY },
  { place: 'tower', name: 'Torre corporativa', rooms: TOWER },
  { place: 'summit', name: 'Cobertura', rooms: SUMMIT },
];

/** Every room in the order it is played. */
export const ROOMS: readonly RoomDef[] = STAGES.flatMap((s) => s.rooms);

/** The stage of a room: its number, from 1, and the index of its first room. */
export function stageOf(index: number): { stage: Stage; number: number; first: number } {
  let first = 0;
  for (const [i, stage] of STAGES.entries()) {
    if (index < first + stage.rooms.length) return { stage, number: i + 1, first };
    first += stage.rooms.length;
  }
  throw new Error(`There is no room ${index}`);
}
