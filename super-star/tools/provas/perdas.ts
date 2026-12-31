/** De onde vêm as perdas de bola, para calibrar passe e marcação. */
import { criarPartida, passo, segundoTempo } from '../../src/jogo/partida.ts';
import { CLUBES, escalar } from '../../src/jogo/clubes.ts';
const c: Record<string, number> = {}, mais = (k: string): void => { c[k] = (c[k] ?? 0) + 1; }; let tempoDono = 0, posses = 0, vel = 0, nvel = 0;
for (let k = 0; k < 5; k++) { const m = criarPartida({ semente: 50 + k, times: [escalar(CLUBES[k]!), escalar(CLUBES[k + 2]!)] }); let ant = -1, passe: { de: number; para: number; d: number; t: number; dm: number } | null = null;
  while (m.fase !== 'fim') { passo(m); if (m.fase === 'intervalo') segundoTempo(m); if (m.dono) { tempoDono++; vel += Math.hypot(m.dono.vx, m.dono.vz); nvel++; }
    for (const e of m.eventos) if (e.t === m.tempo) { if (e.nome === 'desarme') mais('desarme'); if (e.nome === 'passe') { const r = m.atletas[m.receptor], p = m.atletas[e.quem]!; passe = r ? { de: e.quem, para: r.id, d: Math.hypot(r.x - p.x, r.z - p.z), t: m.tempo, dm: Math.min(...m.atletas.filter((q) => q.time !== r.time).map((q) => Math.hypot(q.x - r.x, q.z - r.z))) } : null; } }
    const d = m.dono?.id ?? -1; if (d >= 0 && d !== ant) { posses++; if (passe) { const q = m.atletas[passe.para]!, bom = m.dono!.time === q.time, faixa = passe.d < 10 ? '<10' : passe.d < 18 ? '10-18' : passe.d < 26 ? '18-26' : '>26'; mais(`${faixa} ${bom ? 'certo' : Math.hypot(m.bola.x - q.x, m.bola.z - q.z) < 2.5 ? 'perde no receptor' : 'cortado no caminho'}`); passe = null; } ant = d; } } }
console.log(Object.entries(c).sort().map(([k, v]) => `${k}: ${(v / 5).toFixed(1)}`).join('\n')); console.log('segundos por posse', (tempoDono / 60 / posses).toFixed(2), 'velocidade conduzindo', (vel / nvel).toFixed(1));
