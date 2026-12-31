/** Disputa de pênaltis: uma cobrança por vez, sempre no mesmo gol. Hot path: mutates in place for per-frame speed. */
import { CAMPO, outro, type Time } from './campo.ts';
import { preparar } from './paradas.ts';
import { avisar } from './posse.ts';
import { criarParada } from './regras.ts';
import type { Partida } from './tipos.ts';

const CINCO = 5, ESPERA = { gol: 2.6, perdeu: 1.9 }, LIMITE = 2.4;
export const convertidos = (f: readonly boolean[]): number => f.filter(Boolean).length;
/** Quem já ganhou: a diferença não pode mais ser tirada nas cobranças que faltam. */
export function decidida([a, b]: readonly [readonly boolean[], readonly boolean[]]): Time | null {
  const x = convertidos(a), y = convertidos(b), total = Math.max(CINCO, a.length, b.length), faltaA = total - a.length, faltaB = total - b.length;
  return x > y + faltaB ? 0 : y > x + faltaA ? 1 : null;
}
export function comecarDisputa(m: Partida): void {
  m.disputa = { feitos: [[], []], vez: m.sorte() < 0.5 ? 0 : 1, valeu: false, vencedor: null }; armar(m);
}
function armar(m: Partida): void {
  const d = m.disputa!; d.valeu = false; m.sentido = d.vez === 0 ? [1, -1] : [-1, 1]; m.tiro = null; m.vantagem = null; m.ultimoPasse = null;
  m.parada = criarParada('penalti', d.vez, CAMPO.meioX - CAMPO.marca, 0); preparar(m);
}
/** Depois da batida ninguém pega o rebote: ou entrou, ou não valeu. */
export function passoDisputa(m: Partida): void {
  const d = m.disputa!;
  if (d.valeu) {
    if (m.faseT < (d.feitos[d.vez].at(-1) ? ESPERA.gol : ESPERA.perdeu)) return;
    if (d.vencedor !== null) { m.fase = 'fim'; m.faseT = 0; m.parada = null; avisar(m, 'fim', d.vencedor); return; }
    d.vez = outro(d.vez); armar(m); return;
  }
  if (m.fase === 'cobranca') return;
  if (m.fase === 'jogo') for (const p of m.atletas) if (!p.goleiro) p.livre = 1;
  const entrou = m.fase === 'gol', acabou = entrou || m.fase === 'parando' || m.naMao !== null || m.faseT > LIMITE || m.eventos.some((e) => e.nome === 'defesa' && m.tempo - e.t < 0.02);
  if (!acabou) return;
  d.feitos[d.vez].push(entrou); d.valeu = true; d.vencedor = decidida(d.feitos); if (!entrou) { m.fase = 'parando'; m.faseT = 0; m.parada = null; }
}
