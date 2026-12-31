/** Quem veste cada camisa: distribui os 19 corpos pelos times, sempre do mesmo jeito, e disfarça os que se repetem. */
import { criarSorte } from '../jogo/campo.ts';
import type { Origem } from './nomes.ts';
import { semear } from './plantel.ts';
import type { Ficha } from './times.ts';

export const GOLEIROS = ['tavinho', 'viktor'] as const;
export const JUIZ = 'juiz';
export const DE_LINHA = ['dario', 'gael', 'kofi', 'moussa', 'amadou', 'ito', 'minho', 'erik', 'rory', 'jonas', 'luca', 'nico', 'karim', 'omid', 'diego', 'wayra'] as const;
export type DeLinha = (typeof DE_LINHA)[number];
export type Corpo = DeLinha | (typeof GOLEIROS)[number] | typeof JUIZ;
/** `tom` clareia ou escurece a pele; `cabelo` é a cor da tinta, ou nulo para o cabelo do próprio corpo. */
export interface Aparencia { corpo: Corpo; tom: number; cabelo: string | null }

type Pesos = Partial<Record<DeLinha, number>>;
const AFRICA: Pesos = { kofi: 3, moussa: 3, amadou: 3, dario: 3 }, LESTE: Pesos = { ito: 3, minho: 3 }, CENTRO: Pesos = { jonas: 3, nico: 3, luca: 2, erik: 2, rory: 1 }, NORTE: Pesos = { erik: 3, jonas: 3, rory: 2, nico: 2, moussa: 1, amadou: 1 };
const ARABIA: Pesos = { karim: 3, omid: 3, gael: 2, luca: 1, moussa: 1, dario: 1 }, ANDES: Pesos = { wayra: 3, dario: 3, diego: 2, kofi: 2, moussa: 2, gael: 1 };
const PESOS: Readonly<Record<Origem, Pesos>> = {
  br: { dario: 3, gael: 3, diego: 3, moussa: 2, kofi: 2, luca: 2, karim: 2, amadou: 1.5, nico: 1.5, jonas: 1, wayra: 1 }, pt: { luca: 3, gael: 3, karim: 2, nico: 2, dario: 2, diego: 2, moussa: 1.5, kofi: 1, jonas: 1, omid: 1 },
  es: { gael: 3, diego: 3, luca: 3, karim: 2, nico: 2, omid: 1, jonas: 1, dario: 1, wayra: 1 }, it: { luca: 3, gael: 3, nico: 2, jonas: 2, omid: 1.5, karim: 1, dario: 1 }, gr: { luca: 3, nico: 3, omid: 2, gael: 2, karim: 1, jonas: 1 },
  en: { rory: 3, jonas: 3, erik: 2, dario: 2, kofi: 2, moussa: 2, luca: 1, nico: 1, amadou: 1 }, de: { jonas: 3, erik: 3, nico: 2, rory: 1.5, luca: 1.5, omid: 1.5, kofi: 1, moussa: 1 }, nl: { erik: 3, jonas: 3, kofi: 2, moussa: 2, nico: 2, dario: 2, amadou: 1, rory: 1 },
  fr: { kofi: 3, moussa: 3, amadou: 3, karim: 3, dario: 2, luca: 2, jonas: 1.5, gael: 1, nico: 1 }, no: NORTE, cz: CENTRO, hr: { ...CENTRO, omid: 1 }, ua: CENTRO,
  tr: { omid: 3, karim: 3, luca: 3, nico: 2, gael: 2 }, ar: ARABIA, ir: { omid: 3, karim: 2, luca: 2, nico: 1, gael: 1 }, uz: { minho: 3, omid: 3, ito: 2, karim: 1, luca: 1, wayra: 1 },
  jp: LESTE, kr: LESTE, oa: AFRICA, gh: AFRICA, cd: AFRICA, za: { ...AFRICA, jonas: 1 },
};
/** Países em que a língua dos nomes diz pouco sobre a aparência dos atletas. */
const DO_TIME: Readonly<Record<string, Pesos>> = { 'nacoes-equ': ANDES, 'nacoes-col': ANDES, 'nacoes-pan': ANDES, 'nacoes-mex': { diego: 3, wayra: 3, gael: 3, omid: 1, luca: 1 }, 'nacoes-pag': { diego: 3, wayra: 3, gael: 3, luca: 2 }, 'nacoes-hai': AFRICA, 'nacoes-cur': AFRICA, 'nacoes-cab': AFRICA };
const DO_NORTE: readonly Origem[] = ['en', 'de', 'nl', 'no', 'cz', 'hr', 'ua', 'it', 'gr'], ORIENTE: readonly Origem[] = ['jp', 'kr', 'uz'];
/** Cada repetição do mesmo corpo ganha outro tom de pele e outra cor de cabelo. */
const DISFARCES: readonly Omit<Aparencia, 'corpo'>[] = [{ tom: 1, cabelo: null }, { tom: 0.86, cabelo: '#2b1a10' }, { tom: 1.1, cabelo: '#0c0a0a' }, { tom: 0.93, cabelo: '#5a3a1e' }, { tom: 1.04, cabelo: '#8a6a3a' }];
/** Cabeça raspada não se pinta: a tinta viraria touca. */
const RASPADOS: readonly DeLinha[] = ['kofi', 'jonas'];
/** No leste da Ásia o cabelo fica entre o preto e o castanho-escuro. */
const ESCUROS = ['#120d0c', '#0c0a0a', '#2b1a10', '#1c1210'];
const PENA = 2.1, ACASO = 1.3, ESTRANGEIRO = 0.4;

/** Os onze titulares de um time, na ordem dos papéis. O mesmo time sai sempre igual, seja qual for o adversário. */
export function aparencias(t: Pick<Ficha, 'id' | 'origem' | 'outra'>): Aparencia[] {
  const r = criarSorte(semear(`${t.id}/corpos`)), leste = ORIENTE.includes(t.origem), casa = DO_TIME[t.id] ?? PESOS[t.origem], fora = DO_TIME[t.id] ? {} : PESOS[t.outra], usos = new Map<DeLinha, number>(), lista: Aparencia[] = [];
  const peso = (c: DeLinha): number => Math.max(casa[c] ?? 0, t.outra === t.origem ? 0 : (fora[c] ?? 0) * ESTRANGEIRO);
  lista.push({ corpo: DO_NORTE.includes(t.origem) || leste ? 'viktor' : 'tavinho', tom: 1, cabelo: leste ? ESCUROS[0]! : null });
  for (let i = 1; i < 11; i++) {
    let melhor: DeLinha = 'gael', nota = -Infinity;
    for (const c of DE_LINHA) { const p = peso(c), n = p + r() * ACASO - PENA * (usos.get(c) ?? 0); if (p > 0 && n > nota) { nota = n; melhor = c; } }
    const vez = usos.get(melhor) ?? 0; usos.set(melhor, vez + 1); const d = DISFARCES[vez % DISFARCES.length]!; lista.push({ corpo: melhor, tom: d.tom, cabelo: RASPADOS.includes(melhor) ? null : vez && leste ? ESCUROS[vez % ESCUROS.length]! : d.cabelo });
  }
  return lista;
}
/** Os 23 da partida: mandante, visitante e árbitro. Os dois goleiros nunca são a mesma pessoa. */
export function daPartida(a: Parameters<typeof aparencias>[0], b: Parameters<typeof aparencias>[0]): Aparencia[] {
  const x = aparencias(a), y = aparencias(b); if (x[0]!.corpo === y[0]!.corpo) y[0] = { corpo: y[0]!.corpo, tom: 0.9, cabelo: y[0]!.corpo === 'viktor' ? '#1a110b' : '#5a3a1e' };
  return [...x, ...y, { corpo: JUIZ, tom: 1, cabelo: null }];
}
