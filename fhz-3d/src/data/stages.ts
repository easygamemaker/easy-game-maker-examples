import type { FruitId, ZombieId } from '../sim/tuning';
import type { Stage } from '../sim/world';

export type PlaceId = 'italia' | 'rio' | 'franca' | 'novayork' | 'favela' | 'saofrancisco';
export interface StageCard { readonly name: string; readonly place: PlaceId; readonly stage: Stage }

export const PLACES: readonly { readonly id: PlaceId; readonly name: string }[] = [
  { id: 'italia', name: 'Itália' }, { id: 'rio', name: 'Rio de Janeiro' }, { id: 'franca', name: 'França' }, { id: 'novayork', name: 'Nova York' },
  { id: 'favela', name: 'Favela do Rio' }, { id: 'saofrancisco', name: 'São Francisco' },
];
export const PER_PLACE = 3;

type Row = readonly [zombies: string, fruits: string, startX: number, gap: number];
/** In playing order. Each place brings new zombies and new fruits; a stage never mixes more than three kinds of each. */
const ROWS: Readonly<Record<PlaceId, readonly Row[]>> = {
  italia: [
    ['normal normal', 'laranja laranja laranja laranja', 1420, 420],
    ['normal velho normal', 'laranja maca laranja maca laranja', 1360, 330],
    ['normal mulher velho normal', 'maca laranja maca laranja maca laranja', 1250, 260],
  ],
  rio: [
    ['kid normal kid', 'melancia laranja melancia laranja melancia', 1300, 300],
    ['kid mulher kid normal', 'melancia maca laranja melancia maca laranja', 1240, 270],
    ['kid mulher velho kid', 'coco melancia coco melancia coco laranja', 1200, 230],
  ],
  franca: [
    ['gordo velho normal', 'abacaxi coco abacaxi coco abacaxi coco', 1240, 320],
    ['gordo mulher gordo', 'abacaxi coco maca abacaxi coco maca abacaxi', 1240, 340],
    ['gordo kid velho gordo', 'melao abacaxi coco melao abacaxi coco melao abacaxi', 1180, 270],
  ],
  novayork: [
    ['fortao normal normal', 'mamao laranja melao mamao laranja melao', 1240, 330],
    ['fortao gordo mulher', 'mamao coco abacaxi mamao coco abacaxi mamao', 1220, 320],
    ['fortao kid gordo fortao', 'mamao melancia coco mamao melancia coco mamao melancia coco', 1160, 290],
  ],
  favela: [
    ['kid mulher kid fortao', 'laranja melao mamao laranja melao mamao laranja melao', 1200, 260],
    ['mulher gordo kid mulher', 'abacaxi melancia maca abacaxi melancia maca abacaxi melancia', 1190, 250],
    ['kid fortao kid gordo', 'coco mamao melao coco mamao melao coco mamao melao', 1160, 260],
  ],
  saofrancisco: [
    ['velho fortao velho mulher', 'maca abacaxi mamao maca abacaxi mamao maca abacaxi', 1190, 250],
    ['gordo normal fortao normal', 'melancia coco melao melancia coco melao melancia coco melao', 1160, 250],
    ['fortao gordo mulher fortao', 'laranja abacaxi coco laranja abacaxi coco laranja abacaxi coco laranja', 1150, 250],
  ],
};

const list = <T extends string>(words: string): readonly T[] => words.split(' ') as T[];
export const STAGES: readonly StageCard[] = PLACES.flatMap(({ id, name }) => ROWS[id].map(([zombies, fruits, startX, gap], i) => ({
  name: `${name} ${i + 1}`, place: id, stage: { zombies: list<ZombieId>(zombies), fruits: list<FruitId>(fruits), startX, gap },
})));

/** Number of the last stage, the fall to the factory: it is not played with the slingshot. */
export const FINAL = STAGES.length;

/** Everyone that a stage puts on the screen, once each. */
export function castOf(stage: Stage): { readonly fruits: readonly FruitId[]; readonly zombies: readonly ZombieId[] } {
  return { fruits: [...new Set(stage.fruits)], zombies: [...new Set(stage.zombies)] };
}
