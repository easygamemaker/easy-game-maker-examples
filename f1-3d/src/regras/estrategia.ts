/** Quando parar e com que pneu. Serve ao engenheiro do jogador e aos adversários: a mesma conta para todos. */
import { TANQUE, type Pedido } from './box.ts';
import type { Corrida, Corredor } from './corrida.ts';
import { COMPOSTOS, aderencia, ehLiso, fatorAgua, pior, seFerve, type Composto } from './pneus.ts';

/** Segundos que uma parada custa, com entrada e saída da via. */
export const CUSTO_DA_PARADA = 24;
const TODOS = Object.keys(COMPOSTOS) as Composto[];
export type Motivo = 'combustivel' | 'chuva' | 'seca' | 'pneu' | 'asa' | 'regra';
export interface Plano {
  /** Voltas a esperar: 0 é no fim desta. Nulo quando o melhor é não parar. */ readonly em: number | null;
  readonly pedido: Pedido; readonly motivo: Motivo;
  /** Segundos que a parada economiza em relação a seguir até o fim com o pneu de agora. */ readonly ganho: number;
}
/** O mesmo pneu, com o desgaste de um eixo inteiro igual a `g`. */
const comGasto = (c: Composto, g: number, agua: number): number => aderencia({ composto: c, gasto: [g, g, g, g], calor: 0.8 }, 0, agua);
const porVolta = (c: Composto, voltas: number, agua: number): number => (seFerve(c, agua) * (1 - 0.45 * agua) * 0.85) / (voltas * COMPOSTOS[c].vida);
/** Melhor composto para a água de agora, sem contar desgaste. */
export const pneuDaPista = (agua: number): Composto => TODOS.reduce((a, b) => (fatorAgua(b, agua) * COMPOSTOS[b].aderencia > fatorAgua(a, agua) * COMPOSTOS[a].aderencia ? b : a), 'medio' as Composto);

/** Tempo somado de um trecho de voltas com um pneu que começa em `gasto`. `agua` tem um valor por volta. */
function trecho(c: Composto, gasto: number, aguas: readonly number[], voltas: number, volta: number): number {
  let t = 0, g = gasto;
  for (const a of aguas) { const r = porVolta(c, voltas, a); t += volta / Math.sqrt(comGasto(c, Math.min(1, g + r / 2), a)); g += r; }
  return t;
}
/** O pneu mais rápido para as voltas que vêm depois da parada. */
export function melhorPneu(aguas: readonly number[], voltas: number, volta: number): { composto: Composto; tempo: number } {
  let r: { composto: Composto; tempo: number } | null = null;
  for (const c of TODOS) { const tempo = trecho(c, 0, aguas, voltas, volta); if (!r || tempo < r.tempo) r = { composto: c, tempo }; }
  return r!;
}
/** `olho` é a previsão de cada equipe: 1 acerta a água, os outros valores erram para mais ou para menos. */
export function planejar(c: Corrida, q: Corredor, olho = 1): Plano {
  const o = c.opcoes, T = c.tracado.tempoDeVolta * 1.1, L = c.pista.comprimento, feito = Math.max(0, c.distancia(q) / L - q.volta), resta = 1 - feito, depois = o.voltas - q.volta - 1;
  const aguas = Array.from({ length: Math.max(0, depois) + 1 }, (_, i) => Math.min(1, c.ceu.previsao(i === 0 ? resta * T * 0.5 : (resta + i - 0.5) * T) * olho));
  const gasto = pior(q.pneus), meu = q.pneus.composto, quebrou = q.carro.dano > 0.35;
  const litros = q.carro.litros - c.porVolta * resta, precisa = Math.max(0, depois) * c.porVolta, falta = o.reabastece && litros < precisa * 1.02;
  const ultima = falta ? Math.max(0, Math.floor(litros / c.porVolta - 0.12)) : depois - 1;
  const sem = trecho(meu, gasto, aguas, o.voltas, T);
  let em: number | null = null, melhor = falta || quebrou ? Infinity : sem, composto: Composto = meu;
  for (let k = 0; k <= Math.min(ultima, depois - 1); k++) {
    const novo = melhorPneu(aguas.slice(k + 1), o.voltas, T), t = trecho(meu, gasto, aguas.slice(0, k + 1), o.voltas, T) + novo.tempo + CUSTO_DA_PARADA;
    if (t < melhor - 0.05) { melhor = t; em = k; composto = novo.composto; }
    if (quebrou) break;
  }
  if (em === null && aguas.length > 1) composto = melhorPneu(aguas.slice(1), o.voltas, T).composto;
  const voltasApos = Math.max(0, depois - (em ?? 0));
  const litrosPedidos = o.reabastece ? Math.min(TANQUE, Math.max(0, voltasApos * c.porVolta * 1.12 - Math.max(0, litros - (em ?? 0) * c.porVolta))) : 0;
  const motivo: Motivo = quebrou ? 'asa' : ehLiso(meu) !== ehLiso(composto) || (!ehLiso(meu) && composto !== meu) ? (ehLiso(composto) || (meu === 'chuva' && composto === 'inter') ? 'seca' : 'chuva') : falta && em === ultima ? 'combustivel' : 'pneu';
  return { em, pedido: { composto, litros: Math.ceil(litrosPedidos), asa: q.carro.dano > 0.1 }, motivo, ganho: em === null ? 0 : falta || quebrou ? Infinity : sem - melhor };
}
