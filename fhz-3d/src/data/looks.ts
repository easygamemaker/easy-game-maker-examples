import type { FruitId, ZombieId } from '../sim/tuning';
import type { PlaceId } from './stages';

export interface FruitLook {
  /** How much the drawing turns with the path after the power: some powers are filmed already pointing where they go. */
  readonly turn: number;
  /** How big the puddle ends: some fruits were filmed with far more juice than they could hold. */
  readonly puddle: number;
  readonly tip: string;
}
export const FRUIT_LOOKS: Readonly<Record<FruitId, FruitLook>> = {
  laranja: { turn: 0.55, puddle: 1, tip: 'Laranja: toque durante o voo e ela pula no ar' },
  maca: { turn: 0, puddle: 0.62, tip: 'Maçã: toque durante o voo e ela mergulha para a frente' },
  melancia: { turn: 0.35, puddle: 0.62, tip: 'Melancia: toque durante o voo e ela cospe três sementes' },
  coco: { turn: 0, puddle: 0.8, tip: 'Coco: toque durante o voo e ele cai como uma bomba' },
  abacaxi: { turn: 0.9, puddle: 0.8, tip: 'Abacaxi: toque durante o voo e ele avança como uma broca' },
  melao: { turn: 0, puddle: 0.62, tip: 'Melão: toque durante o voo e ele freia e cai reto' },
  mamao: { turn: 0, puddle: 1, tip: 'Mamão: toque durante o voo e ele espalha sementes no chão' },
};

/** How far each zombie goes with one second of its filmed walk, so the foot on the ground does not slide. */
export const STRIDE: Readonly<Record<ZombieId, number>> = { normal: 55, velho: 38, gordo: 95, kid: 54, mulher: 76, fortao: 88 };

/** Middle of the best part of each place picture, from 0 to 1. */
export const FOCUS: Readonly<Record<PlaceId, number>> = { italia: 0.6, rio: 0.74, franca: 0.3, novayork: 0.48, favela: 0.6, saofrancisco: 0.68 };
