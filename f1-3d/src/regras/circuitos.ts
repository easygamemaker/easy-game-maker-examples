/** Traçados originais. Cada item é uma curva: a quina das duas retas e o raio, em metros. A chegada fica em (0, 0), na reta que corre para +Z. */
export type CircuitoId = 'serra' | 'litoral' | 'cidade';
export interface Circuito {
  readonly id: CircuitoId; readonly nome: string; readonly hora: string;
  readonly largura: number;
  /** Metros entre a borda do asfalto e o muro. */
  readonly fuga: number;
  /** Lado de dentro, onde ficam os boxes: 1 é a esquerda de quem corre. */
  readonly ladoBox: 1 | -1;
  /** Altura do sobe e desce, em metros. */
  readonly relevo: number;
  readonly curvas: readonly (readonly [number, number, number])[];
}

export const CIRCUITOS: readonly Circuito[] = [
  {
    id: 'serra', nome: 'Serra', hora: 'Fim de tarde', largura: 13, fuga: 15, ladoBox: 1, relevo: 13,
    curvas: [[0, 520, 34], [175, 590, 60], [225, 400, 26], [400, 330, 95], [520, 500, 62], [780, 520, 90], [840, 240, 24], [610, 200, 44], [560, 10, 85], [790, -100, 22], [730, -350, 120], [440, -270, 58], [380, -480, 34], [190, -430, 26], [150, -660, 60], [0, -625, 36]],
  },
  {
    id: 'litoral', nome: 'Litoral', hora: 'Meio-dia', largura: 13, fuga: 13, ladoBox: -1, relevo: 5,
    curvas: [[0, 560, 70], [-190, 620, 34], [-260, 430, 110], [-480, 580, 70], [-720, 540, 60], [-700, 300, 20], [-430, 260, 40], [-420, 50, 100], [-660, 0, 40], [-760, -240, 95], [-590, -400, 28], [-410, -240, 60], [-250, -330, 44], [-250, -610, 65], [0, -640, 45]],
  },
  {
    id: 'cidade', nome: 'Cidade', hora: 'Noite', largura: 13, fuga: 6, ladoBox: 1, relevo: 2,
    curvas: [[0, 505, 24], [190, 505, 24], [205, 325, 26], [430, 330, 30], [440, 525, 28], [690, 530, 36], [690, 200, 26], [480, 150, 26], [470, -80, 60], [710, -140, 24], [700, -400, 22], [420, -390, 70], [320, -570, 34], [0, -565, 24]],
  },
];
export const circuito = (id: CircuitoId): Circuito => CIRCUITOS.find((c) => c.id === id)!;
