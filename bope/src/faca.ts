import { ALTURA_PEITO, enxerga, type Caixa, type Inimigo, type Ponto } from './logica';

/** Regras da faca e da troca de arma, sem three.js: valores novos, nada muda o que recebeu. */

export type Arma = 'fuzil' | 'faca';

// --- Golpe --------------------------------------------------------------------------------

export const ALCANCE_FACA = 2;
export const CADENCIA_FACA = 0.52;
/** Segundos entre o clique e a lâmina passar pelo alvo. */
export const MOMENTO_DO_CORTE = 0.13;
/** Com a faca na mão anda-se mais rápido. */
export const PRESSA_FACA = 1.12;
const ABERTURA = Math.cos((38 * Math.PI) / 180);
/** Tão perto que o corpo ocupa a tela toda: basta estar à frente. */
const COLADO = 0.75;
const DESNIVEL = 1.5;

export interface Faca {
  /** Segundos desde o começo do golpe; Infinity em repouso. */
  readonly golpe: number;
  /** De que lado vem o corte: 1 é da direita para a esquerda. */
  readonly lado: 1 | -1;
}

export const novaFaca = (): Faca => ({ golpe: Infinity, lado: -1 });
export const podeGolpear = (f: Faca): boolean => f.golpe >= CADENCIA_FACA;
export const golpear = (f: Faca): Faca => (podeGolpear(f) ? { golpe: 0, lado: f.lado === 1 ? -1 : 1 } : f);

export function passarFaca(f: Faca, dt: number): { readonly faca: Faca; readonly cortou: boolean } {
  const golpe = f.golpe + dt;
  return { faca: { ...f, golpe }, cortou: f.golpe < MOMENTO_DO_CORTE && golpe >= MOMENTO_DO_CORTE };
}

/** Quem a lâmina alcança: o mais perto à frente, medido no plano, para olhar para baixo não errar o alvo. */
export function alvoDaFaca(olho: Ponto, frente: Ponto, inimigos: readonly Inimigo[], caixas: readonly Caixa[]): Inimigo | null {
  const reto = Math.max(1e-6, Math.hypot(frente.x, frente.z));
  const perto = inimigos.flatMap((i) => {
    const [dx, dz] = [i.pos.x - olho.x, i.pos.z - olho.z];
    const d = Math.hypot(dx, dz);
    const peito = { x: i.pos.x, y: i.pos.y + ALTURA_PEITO, z: i.pos.z };
    const reta = (dx * frente.x + dz * frente.z) / (Math.max(1e-6, d) * reto);
    const serve = i.estado !== 'morto' && d <= ALCANCE_FACA && reta >= (d < COLADO ? 0.3 : ABERTURA) && Math.abs(peito.y - olho.y) < DESNIVEL && enxerga(olho, peito, caixas);
    return serve ? [{ i, d }] : [];
  });
  return perto.sort((a, b) => a.d - b.d)[0]?.i ?? null;
}

// --- Troca --------------------------------------------------------------------------------

export const TEMPO_TROCA = 0.5;

export interface Mao {
  readonly arma: Arma;
  readonly para: Arma;
  /** Segundos que faltam da troca; zero fora dela. */
  readonly falta: number;
}

export const novaMao = (): Mao => ({ arma: 'fuzil', para: 'fuzil', falta: 0 });
export const podeUsar = (m: Mao): boolean => m.falta <= 0;
export const trocar = (m: Mao): Mao => (podeUsar(m) ? { ...m, para: m.arma === 'fuzil' ? 'faca' : 'fuzil', falta: TEMPO_TROCA } : m);

export function passarMao(m: Mao, dt: number): Mao {
  if (podeUsar(m)) return m;
  const falta = Math.max(0, m.falta - dt);
  return { ...m, falta, arma: falta <= TEMPO_TROCA / 2 ? m.para : m.arma };
}

/** O pedido de troca: vale até o golpe em curso acabar, e a roda só conta de novo depois de parar. */
export interface Pedido {
  readonly falta: number;
  readonly roda: number;
}
const RODA_PARADA = 0.2;
/** Um pouco mais que o golpe inteiro: quem pede no primeiro quadro também é atendido. */
const ESPERA = CADENCIA_FACA + 0.1;
export const novoPedido = (): Pedido => ({ falta: 0, roda: 0 });

/** `livre` é falso durante a própria troca, quando pedido nenhum fica guardado. */
export function ouvirTroca(p: Pedido, tecla: boolean, girou: boolean, livre: boolean, dt: number): Pedido {
  const quis = tecla || (girou && p.roda <= 0);
  const falta = quis ? ESPERA : Math.max(0, p.falta - dt);
  return { falta: livre ? falta : 0, roda: girou ? RODA_PARADA : Math.max(0, p.roda - dt) };
}

/** Quanto a arma está fora da tela durante a troca: 0 na mão, 1 toda embaixo. */
export const guardada = (m: Mao): number => (podeUsar(m) ? 0 : 1 - Math.abs(m.falta - TEMPO_TROCA / 2) / (TEMPO_TROCA / 2));
