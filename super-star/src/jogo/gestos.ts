/** Cada gesto do jogo: que captura usa, em que trecho, e onde o corpo e a chuteira estão no instante do contato. */
import tempos from './tempos.json';
import { limitar } from './campo.ts';

/** Comprimento da perna, em metros: a unidade das capturas. */
export const PERNA = 0.9;
interface Dados { dur: number; chave: number; maoD?: number[]; maoE?: number[]; peD?: number[]; peE?: number[]; caminho: number[][] }
const TEMPOS = tempos as unknown as Record<string, Dados>;

export type Tipo = 'bola' | 'marca' | 'queda' | 'defesa' | 'mao' | 'drible' | 'festa';
export interface Molde { clipe: string; tipo: Tipo; ini: number; fim: number; ritmo: number; /** O corpo segue o caminho da captura (1) ou a própria corrida (0). */ raiz: number }
const m = (clipe: string, tipo: Tipo, ini: number, fim: number, ritmo: number, raiz: number): Molde => ({ clipe, tipo, ini, fim, ritmo, raiz });
export const MOLDES = {
  passe: m('chuteColocado', 'bola', 0.49, 0.98, 1.25, 0),
  colocado: m('chuteColocado', 'bola', 0.38, 1.15, 1.2, 0.5),
  chute: m('chuteForte', 'bola', 0.76, 1.6, 1.25, 0.6),
  chuteCorrendo: m('chuteCorrendo', 'bola', 0.15, 0.98, 1.2, 0.5),
  lancamento: m('chuteForte', 'bola', 0.8, 1.45, 1.2, 0.3),
  penalti: m('penalti1', 'bola', 0.35, 1.9, 1.1, 1),
  cabeceio: m('cabeceio', 'bola', 0.15, 1.0, 1.3, 0),
  bote: m('bote', 'marca', 0.36, 1.05, 1.35, 0.4),
  carrinho: m('carrinho', 'marca', 0.12, 1.7, 1.1, 1),
  tesoura: m('carrinho', 'marca', 0.2, 1.7, 1.25, 1),
  atropelado: m('atropelado', 'queda', 0.55, 2.6, 1.1, 0.6),
  derrubado: m('derrubado', 'queda', 0.22, 2.2, 1.05, 1),
  mergulhoE: m('mergulhoE', 'defesa', 0.42, 2.8, 1.3, 1),
  mergulhoD: m('mergulhoD', 'defesa', 0.38, 2.8, 1.3, 1),
  mergulhoBaixo: m('mergulhoBaixo', 'defesa', 0.42, 2.9, 1.3, 1),
  defesaAlta: m('defesaAlta', 'defesa', 0.2, 1.4, 1.25, 1),
  defesaLado: m('defesaLado', 'defesa', 0.28, 1.2, 1.25, 1),
  agarra: m('agarra', 'defesa', 0.2, 1.4, 1.2, 1),
  encaixa: m('encaixa', 'defesa', 0.15, 1.35, 1.25, 1),
  arremessa: m('arremessa', 'mao', 0.25, 1.35, 1.1, 1),
  lateral: m('lateral', 'mao', 0.45, 1.6, 1.1, 0.35),
  roleta: m('conducaoCurta', 'drible', 0.2, 0.85, 1.25, 0),
  pedalada: m('conducaoCurta', 'drible', 0.1, 0.65, 1.3, 0),
  finta: m('conducaoCurta', 'drible', 0.6, 1.0, 1.3, 0),
  festa1: m('festa1', 'festa', 0, 3, 1, 1), festa2: m('festa2', 'festa', 0, 3.1, 1, 1), festa3: m('festa3', 'festa', 0, 2.1, 1, 1),
  cartao: m('cartao', 'festa', 0, 2.5, 1, 0),
} satisfies Record<string, Molde>;
export type NomeGesto = keyof typeof MOLDES;

export interface Gesto {
  nome: NomeGesto; t: number; dur: number; /** Segundo do contato. */ chave: number; espelha: boolean; feito: boolean;
  /** De onde o corpo saiu e onde precisa estar no contato. */
  de: { x: number; z: number } | null; vai: { x: number; z: number } | null;
  /** Ponto que a mão ou a chuteira toca, no mundo. */
  alvo: { x: number; y: number; z: number } | null;
  /** Quanto o corpo sobe além da captura no contato, em metros. */
  sobe: number; tocouBola: boolean;
}

export const criarGesto = (nome: NomeGesto, espelha = false): Gesto => {
  const k: Molde = MOLDES[nome];
  return { nome, t: 0, dur: (k.fim - k.ini) / k.ritmo, chave: Math.max(0, (TEMPOS[k.clipe]!.chave ?? 0) - k.ini) / k.ritmo, espelha, feito: false, de: null, vai: null, alvo: null, sobe: 0, tocouBola: false };
};
export const tipoDe = (g: Gesto | null): Tipo | null => (g ? MOLDES[g.nome].tipo : null);
export const tempoNaCaptura = (g: Gesto): number => MOLDES[g.nome].ini + g.t * MOLDES[g.nome].ritmo;

const lerCaminho = (c: number[][], t: number, k: 0 | 1): number => { const x = limitar(t / 0.1, 0, c.length - 1.001), i = Math.floor(x); return c[i]![k]! + ((c[i + 1] ?? c[i])![k]! - c[i]![k]!) * (x - i); };
/** Velocidade do corpo na captura, no corpo: x para a esquerda, z para a frente, em m/s. */
export function velCaptura(g: Gesto): { x: number; z: number } {
  const k: Molde = MOLDES[g.nome], c = TEMPOS[k.clipe]!.caminho, t = tempoNaCaptura(g), h = 0.08;
  const v = (e: 0 | 1): number => ((lerCaminho(c, t + h, e) - lerCaminho(c, t - h, e)) / (2 * h)) * PERNA * k.ritmo;
  return { x: v(0) * (g.espelha ? -1 : 1), z: v(1) };
}
/** Ponta do pé que bate na bola, em relação ao corpo, no contato. */
export function peNoContato(nome: NomeGesto, espelha: boolean): { x: number; z: number } { const p = TEMPOS[MOLDES[nome].clipe]!.peD ?? [0, 0.5]; return { x: p[0]! * PERNA * (espelha ? -1 : 1), z: Math.max(0.3, p[1]! * PERNA) + 0.1 }; }
/** Meio das mãos no contato: x para a esquerda, y altura, z para a frente. */
export function maosNoContato(nome: NomeGesto, espelha: boolean): { x: number; y: number; z: number } {
  const d = TEMPOS[MOLDES[nome].clipe]!, a = d.maoD!, b = d.maoE!, meio = (i: number): number => ((a[i]! + b[i]!) / 2) * PERNA;
  return { x: meio(0) * (espelha ? -1 : 1), y: meio(1), z: meio(2) };
}
/** Quanto a captura leva o corpo do começo do gesto até o contato, no corpo. */
export function viagemAteContato(nome: NomeGesto, espelha: boolean): { x: number; z: number } {
  const k: Molde = MOLDES[nome], d = TEMPOS[k.clipe]!; const v = (e: 0 | 1): number => (lerCaminho(d.caminho, d.chave, e) - lerCaminho(d.caminho, k.ini, e)) * PERNA;
  return { x: v(0) * (espelha ? -1 : 1), z: v(1) };
}
/** Leva um vetor do corpo para o mundo. */
export const aoMundo = (rumo: number, x: number, z: number): { x: number; z: number } => { const c = Math.cos(rumo), s = Math.sin(rumo); return { x: x * c + z * s, z: z * c - x * s }; };
