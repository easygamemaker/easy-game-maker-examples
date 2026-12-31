import { CLUBES, escalar } from '../jogo/clubes.ts';
import { criarPartida, passo, SEM_ENTRADA, type Entrada, type Opcoes } from '../jogo/partida.ts';
import type { Atleta, Partida } from '../jogo/tipos.ts';
export const nova = (o: Partial<Opcoes> = {}): Partida => criarPartida({ semente: 3, times: [escalar(CLUBES[0]!), escalar(CLUBES[1]!)], ...o });
/** Campo quase vazio: só ficam os atletas pedidos; os outros vão para longe e não jogam. */
export function sozinho(ficam: Record<number, [number, number]>, sel = 9): { m: Partida; p: Atleta } {
  const m = nova({ humano: 0 }); m.fase = 'jogo'; m.parada = null; m.eventos = [];
  // Dois adversários no fundo, para o companheiro não ficar impedido.
  const todos: typeof ficam = Object.keys(ficam).length > 1 && !(11 in ficam && 12 in ficam) ? { 12: [52, 32], 13: [52, -32], ...ficam } : ficam;
  for (const p of m.atletas) { const l = todos[p.id]; p.gesto = null; p.pedido = null; if (l) { p.x = l[0]; p.z = l[1]; p.vx = p.vz = 0; p.livre = 0; p.rumo = Math.PI / 2; } else { p.expulso = true; p.x = p.goleiro ? p.x : -60; } }
  const p = m.atletas[sel]!; m.humano.sel = sel; m.dono = p; m.ultimo = p; Object.assign(m.bola, { x: p.x + 0.45, z: p.z, y: 0.11, vx: 0, vy: 0, vz: 0, giro: 0 }); return { m, p };
}
export const jogar = (m: Partida, s: number, e: Partial<Entrada> = {}, cada?: (t: number) => void): void => { const x = { ...SEM_ENTRADA, ...e }; for (let t = 0; t < s - 1e-9; t += 1 / 60) { passo(m, x); cada?.(t); } };
