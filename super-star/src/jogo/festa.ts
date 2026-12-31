/** Depois do gol: quem marcou comemora e os companheiros correm para o abraço. Hot path: mutates in place for per-frame speed. */
import { DT } from './campo.ts';
import { distancia } from './corpo.ts';
import { criarGesto } from './gestos.ts';
import type { Atleta, Partida } from './tipos.ts';

const COMECA = 0.5, CORREM = 1.1, ABRACO = 1.7, AMIGOS = 5, LONGE = 9, FESTAS = ['festa1', 'festa2', 'festa3'] as const;
const doGol = (m: Partida): 0 | 1 => (m.parada!.time ? 0 : 1);
/** O autor do gol; no gol contra, o centroavante do time que ganhou o ponto. */
export function quemFesteja(m: Partida): Atleta | null { if (m.fase !== 'gol' || !m.parada) return null; const p = m.atletas[m.autor], time = doGol(m), q = p && p.time === time ? p : m.atletas.find((a) => a.time === time && a.papel === 9)!; return q.expulso ? null : q; }
export function passoFesta(m: Partida): void {
  const q = quemFesteja(m); if (!q) return; const agora = (s: number): boolean => m.faseT > s && m.faseT < s + DT * 1.5;
  if (agora(COMECA)) { q.pedido = null; q.gesto = criarGesto(FESTAS[Math.floor(m.sorte() * 3)]!); q.rumo = Math.atan2(m.sentido[q.time] * 6, Math.sign(q.z || 1) * 8); }
  if (m.faseT < CORREM) return;
  // Quem sofreu o gol sai de perto, a caminho do próprio campo.
  for (const p of m.atletas) if (p.time !== q.time && !p.goleiro && !p.expulso && !p.gesto) { const d = distancia(p, q) || 1; if (d < LONGE) { p.cmd.mx = ((p.x - q.x) / d) * 0.45 - m.sentido[q.time] * 0.35; p.cmd.mz = ((p.z - q.z) / d) * 0.45; p.cmd.corre = false; } }
  const perto = m.atletas.filter((p) => p.time === q.time && p !== q && !p.goleiro && !p.expulso).sort((a, b) => distancia(a, q) - distancia(b, q)).slice(0, AMIGOS);
  perto.forEach((p, i) => { const d = distancia(p, q), ate = ABRACO + i * 0.35; if (p.gesto) return; if (d > ate) { p.cmd.mx = (q.x - p.x) / d; p.cmd.mz = (q.z - p.z) / d; p.cmd.corre = d > ate + 5; } else { p.rumo = Math.atan2(q.x - p.x, q.z - p.z); p.gesto = criarGesto(FESTAS[p.id % 3]!); } });
}
