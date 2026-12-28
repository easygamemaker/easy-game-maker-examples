import { BECO, SETORES, VIGOR, type Setor, type Vigor } from './logica';

/** As fases do jogo: o mesmo morro em três horas do dia, cada uma mais dura que a anterior. */
export interface Turno {
  readonly nome: string;
  readonly hora: string;
  readonly resumo: string;
  readonly setores: readonly Setor[];
  readonly vigor: Vigor;
  /** Quem chega quando o chefão muda de etapa: a primeira lista na primeira mudança. */
  readonly reforcos: readonly (readonly Setor['chegadas'][number][])[];
}

const MEIO_DIA: readonly Setor[] = [
  {
    nome: 'Volte a subir a escadaria',
    gatilho: 100,
    chegadas: [
      { apos: 0, nasce: [0.9, -13.8], posto: [0.9, -13.8] },
      { apos: 0, nasce: [-0.9, -10.4], posto: [-0.9, -10.4] },
      { apos: 2, nasce: BECO.pracaE, posto: [-1.3, -14.4] },
      { apos: 4.5, nasce: BECO.pracaD, posto: [1.5, -11] },
      { apos: 8, nasce: BECO.pracaE, posto: [0.4, -14.2] },
    ],
  },
  {
    nome: 'Segure a pracinha',
    gatilho: -11.5,
    chegadas: [
      { apos: 0, nasce: BECO.pracaD, posto: [3.2, -25] },
      { apos: 0.5, nasce: BECO.pracaE, posto: [-3.4, -24.4] },
      { apos: 3, nasce: BECO.altoD, posto: [0.8, -26.4] },
      { apos: 4, nasce: BECO.altoE, posto: [-1, -25.6] },
      { apos: 8, nasce: BECO.pracaE, posto: [-3.4, -18] },
      { apos: 11, nasce: BECO.pracaD, posto: [3, -20.6] },
    ],
  },
  {
    nome: 'Suba. Eles também vêm por trás',
    gatilho: -26,
    chegadas: [
      { apos: 0, nasce: BECO.altoE, posto: [-0.9, -35] },
      { apos: 0.5, nasce: BECO.altoD, posto: [3, -41] },
      { apos: 4, nasce: BECO.altoE, posto: [-3, -39] },
      { apos: 7, nasce: BECO.pracaD, posto: [0.8, -34.9] },
      { apos: 9, nasce: BECO.altoD, posto: [1.2, -38.2] },
      { apos: 12, nasce: BECO.altoE, posto: [-1.6, -44] },
      { apos: 13, nasce: BECO.pracaE, posto: [-1, -36.6] },
    ],
  },
];

const NOITE: readonly Setor[] = [
  {
    nome: 'Suba no escuro',
    gatilho: 100,
    chegadas: [
      { apos: 0, nasce: [0.9, -13.8], posto: [0.9, -13.8] },
      { apos: 1, nasce: BECO.pracaE, posto: [-1.3, -14.4] },
      { apos: 3.5, nasce: BECO.pracaD, posto: [1.5, -11] },
      { apos: 7, nasce: BECO.pracaE, posto: [-0.9, -10.4] },
    ],
  },
  {
    nome: 'Atravesse a pracinha',
    gatilho: -11.5,
    chegadas: [
      { apos: 0, nasce: BECO.pracaD, posto: [3.2, -25] },
      { apos: 0.5, nasce: BECO.pracaE, posto: [-3.4, -24.4] },
      { apos: 3, nasce: BECO.altoD, posto: [0.8, -26.4] },
      { apos: 6, nasce: BECO.pracaE, posto: [-3.4, -18] },
      { apos: 9, nasce: BECO.pracaD, posto: [3, -20.6] },
    ],
  },
  {
    nome: 'Derrube o Alemão',
    gatilho: -26,
    chegadas: [
      { apos: 0, nasce: BECO.altoE, posto: [-0.9, -35] },
      { apos: 0.5, nasce: BECO.altoD, posto: [3, -41] },
      { apos: 3, nasce: BECO.altoD, posto: [0, -45], chefe: true },
    ],
  },
];

export const TURNOS: readonly Turno[] = [
  { nome: 'Amanhecer', hora: '05h47', resumo: 'Suba o morro, limpe a pracinha e chegue ao alto.', setores: SETORES, vigor: VIGOR, reforcos: [] },
  { nome: 'Meio-dia', hora: '12h10', resumo: 'Eles voltaram em maior número e agora cercam pelos becos.', setores: MEIO_DIA, vigor: { reacao: 0.9, folga: 0.85, pontaria: 1.05 }, reforcos: [] },
  {
    nome: 'Noite',
    hora: '22h35',
    resumo: 'O chefe do morro está no alto. Chamam ele de Alemão.',
    setores: NOITE,
    vigor: { reacao: 0.8, folga: 0.75, pontaria: 1.1 },
    reforcos: [
      [{ apos: 0, nasce: BECO.altoE, posto: [-3, -39] }, { apos: 0, nasce: BECO.altoD, posto: [1.2, -38.2] }],
      [{ apos: 0, nasce: BECO.altoE, posto: [-1.6, -44] }, { apos: 0, nasce: BECO.altoD, posto: [3, -41] }],
    ],
  },
];

/** Todos os alvos de uma fase, com o chefão e os reforços dele. */
export const alvosDe = (t: Turno): number => [...t.setores.map((s) => s.chegadas), ...t.reforcos].reduce((n, c) => n + c.length, 0);
