/** Traduz botões do jogador em comandos do atleta, conforme a direção da câmera. */
import type { Comando } from './partida.ts';

export interface Entrada { x: number; y: number; arremessar: boolean; passar: boolean; roubar: boolean; arrancar: boolean }

/** `olhar` é o rumo da câmera no chão: para cima no comando é para a frente da câmera. */
export function comandar(e: Readonly<Entrada>, olhar: number): Comando {
  const s = Math.sin(olhar), c = Math.cos(olhar), m = Math.hypot(e.x, e.y), k = m > 1 ? 1 / m : m < 0.12 ? 0 : 1;
  return { mx: (e.y * s - e.x * c) * k, mz: (e.y * c + e.x * s) * k, arrancar: e.arrancar, arremessar: e.arremessar, passar: e.passar, roubar: e.roubar };
}
