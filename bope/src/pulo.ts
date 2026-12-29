import { RAIO_JOGADOR, chao, type Caixa } from './logica';

/**
 * A altura dos pés do jogador. O motor só resolve as paredes: quem decide se ele está de pé, no ar
 * ou em cima de uma mureta é esta conta, que funciona igual em qualquer ritmo de quadros.
 */

export const GRAVIDADE = 18;
const IMPULSO = 6.4;
export const ALTURA_DO_PULO = IMPULSO ** 2 / (2 * GRAVIDADE);
/** Um pedido feito pouco antes de tocar o chão ainda vale. */
const MEMORIA = 0.12;
/** Desnível que os pés acompanham sem cair: a rampa da escada, correndo, em um quadro lento. */
const DEGRAU_SEGUIDO = 0.3;
/** Quanto do pé pode passar da borda de um abrigo sem cair. */
const BORDA = 0.24;
const FOLGA = 0.02;
/** Altura do corpo: o que começa acima disso passa por cima da cabeça. */
const CORPO = 1.8;

export interface Altura {
  readonly y: number;
  readonly vel: number;
  readonly noAr: boolean;
  /** Segundos em que o último pedido de pulo ainda vale. */
  readonly pedido: number;
  /** Velocidade da queda no quadro em que tocou o chão; zero nos outros. */
  readonly impacto: number;
}

export const noChao = (z: number): Altura => ({ y: chao(z), vel: 0, noAr: false, pedido: 0, impacto: 0 });
export const pedirPulo = (a: Altura): Altura => ({ ...a, pedido: MEMORIA });

/** O que segura quem está com os pés em `pes`: o chão do morro ou o topo de um abrigo que já ficou abaixo deles. */
export function apoio(x: number, z: number, pes: number, caixas: readonly Caixa[]): number {
  return caixas.reduce((alto, { min, max }) => {
    const dentro = x > min.x - BORDA && x < max.x + BORDA && z > min.z - BORDA && z < max.z + BORDA;
    return dentro && max.y <= pes + FOLGA ? Math.max(alto, max.y) : alto;
  }, chao(z));
}

/**
 * Tira o corpo de dentro de um abrigo que ainda está mais alto que os pés, sempre para o lado. A esfera do
 * motor, perto do topo, empurra para cima; como a altura é daqui, quem pulasse cedo demais afundaria no muro.
 */
export function barrar(x: number, z: number, pes: number, caixas: readonly Caixa[]): { readonly x: number; readonly z: number } {
  return caixas.reduce((p, { min, max }) => {
    if (max.y <= pes + FOLGA || min.y > pes + CORPO) return p;
    const saidas = [
      { x: min.x - RAIO_JOGADOR, z: p.z, falta: p.x - min.x + RAIO_JOGADOR },
      { x: max.x + RAIO_JOGADOR, z: p.z, falta: max.x + RAIO_JOGADOR - p.x },
      { x: p.x, z: min.z - RAIO_JOGADOR, falta: p.z - min.z + RAIO_JOGADOR },
      { x: p.x, z: max.z + RAIO_JOGADOR, falta: max.z + RAIO_JOGADOR - p.z },
    ];
    if (saidas.some((s) => s.falta <= 0)) return p;
    const curta = saidas.reduce((a, b) => (b.falta < a.falta ? b : a));
    return { x: curta.x, z: curta.z };
  }, { x, z });
}

export function passarAltura(a: Altura, x: number, z: number, caixas: readonly Caixa[], dt: number): Altura {
  const base = apoio(x, z, a.y, caixas);
  const pula = !a.noAr && a.pedido > 0;
  const pedido = pula ? 0 : Math.max(0, a.pedido - dt);
  if (!a.noAr && !pula && base >= a.y - DEGRAU_SEGUIDO) return { y: base, vel: 0, noAr: false, pedido, impacto: 0 };
  const antes = pula ? IMPULSO : a.vel;
  const vel = antes - GRAVIDADE * dt;
  const y = a.y + ((antes + vel) / 2) * dt;
  if (y <= base) return { y: base, vel: 0, noAr: false, pedido, impacto: Math.max(0, -vel) };
  return { y, vel, noAr: true, pedido, impacto: 0 };
}
