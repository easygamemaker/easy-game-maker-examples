/** Um jogador mediano simulado, com os mesmos botões do teclado. sh tools/provas/maos.sh [partidas] */
import { BOTOES, Comandos, type Botao } from '../../src/entrada.ts';
import { CLUBES, escalar } from '../../src/jogo/clubes.ts';
import { criarPartida, passo, segundoTempo } from '../../src/jogo/partida.ts';
const N = Number(process.argv[2] ?? 6), nomes = ['Fácil', 'Normal', 'Difícil', 'Craque'];
const so = process.argv[3], DETALHE = process.argv[4] === 'ver';
for (let nivel = 0; nivel < 4; nivel++) { if (so !== undefined && +so !== nivel) continue;
  let gols = 0, sofre = 0, chutes = 0, passes = 0, certos = 0, posse = 0, total = 0; const esperas: number[] = [], esperaChute: number[] = [];
  for (let k = 0; k < N; k++) {
    const m = criarPartida({ semente: 100 + k * 7, duracao: 180, humano: 0, dificuldade: nivel, times: [escalar(CLUBES[k % 8]!), escalar(CLUBES[(k + 3) % 8]!)] }), c = new Comandos();
    let botao: Botao | null = null, solta = 0, pediu: { t: number; chute: boolean } | null = null, meu = -1, x = 0, y = 0, pensa = 0;
    for (let i = 0; i < 60 * 900 && m.fase !== 'fim'; i++) {
      if (m.fase === 'intervalo') segundoTempo(m); const s = m.sentido[0], eu = m.atletas[m.humano.sel]!, b = m.bola, com = m.dono ?? m.naMao, ataca = m.fase === 'cobranca' ? m.parada?.time === 0 : com ? com.time === 0 : m.receptor >= 0 ? m.atletas[m.receptor]!.time === 0 : m.ultimo?.time !== 1;
      if (m.fase === 'jogo') { total++; if (ataca) posse++; }
      // Reage a cada 0,25 s, como uma pessoa.
      if (!botao && (pensa -= 1 / 60) <= 0) { pensa = 0.25; const gol = Math.hypot(s * 52.5 - eu.x, eu.z), perto = Math.min(...m.atletas.filter((q) => q.time === 1 && !q.expulso).map((q) => Math.hypot(q.x - eu.x, q.z - eu.z)));
        const fechada = (de: { x: number; z: number }, q: { x: number; z: number }): boolean => { const dx = q.x - de.x, dz = q.z - de.z, d = Math.hypot(dx, dz) || 1; return m.atletas.some((o) => { if (o.time === 0 || o.expulso) return false; const a = ((o.x - de.x) * dx + (o.z - de.z) * dz) / d, l = Math.abs((o.x - de.x) * dz - (o.z - de.z) * dx) / d; return a > 0 && a < d && l < 0.9 + a * 0.08; }); };
        const mira = (px: number, pz: number): void => { const d = Math.hypot(px - eu.x, pz - eu.z) || 1; x = Math.round((px - eu.x) / d * 1.3); y = -Math.round((pz - eu.z) / d * 1.3); };
        if (ataca && (m.dono === eu || (m.fase === 'cobranca' && m.faseT > 0.8) || m.naMao === eu)) {
          if (m.dono === eu && gol < 25) { mira(s * 52.5, eu.z > 0 ? -3 : 3); botao = 'b'; solta = m.tempo + 0.42; }
          else if (perto < (gol < 40 ? 1.2 : 2.4) || m.dono !== eu) { const l = m.atletas.filter((q) => q.time === 0 && q !== eu && !q.expulso && !q.goleiro).map((q) => ({ q, v: (q.x - eu.x) * s * 0.6 - Math.abs(Math.hypot(q.x - eu.x, q.z - eu.z) - 13) + 2 * Math.min(4, ...m.atletas.filter((o) => o.time === 1).map((o) => Math.hypot(o.x - q.x, o.z - q.z))) - (fechada(eu, q) ? 30 : 0) })).sort((p, q) => q.v - p.v)[0]!; mira(l.q.x, l.q.z); botao = m.fase === 'jogo' && (l.q.x - eu.x) * s > 5 && l.q.x * s > 5 && k % 2 ? 'y' : 'a'; solta = m.tempo + 0.12; }
          else { // Vai para o gol pelo lado mais aberto dos três caminhos.
            const c = [0, 0.8, -0.8].map((g) => { const r = Math.atan2(-eu.z * 0.5, s * 52.5 - eu.x) + g, dx = Math.cos(r), dz = Math.sin(r); return { px: eu.x + dx * 9, pz: eu.z + dz * 9, v: Math.abs(g) * 2 + (fechada(eu, { x: eu.x + dx * 8, z: eu.z + dz * 8 }) ? 5 : 0) + (Math.abs(eu.z + dz * 6) > 32 ? 9 : 0) }; }).sort((a, b) => a.v - b.v)[0]!; mira(c.px, c.pz); } }
        else if (!ataca) { mira(b.x + b.vx * 0.3 - s * 0.6, b.z + b.vz * 0.3); if (m.dono?.time === 1 && Math.hypot(m.dono.x - eu.x, m.dono.z - eu.z) < 1.5) { botao = 'b'; solta = m.tempo + 0.05; } else if (Math.hypot(b.x - eu.x, b.z - eu.z) > 16) { botao = 'a'; solta = m.tempo + 0.05; } } else mira(b.x, b.z); }
      const botoes = Object.fromEntries(BOTOES.map((n) => [n, n === botao && m.tempo < solta])) as Record<Botao, boolean>; if (botao && m.tempo >= solta) { if (ataca && m.dono === eu) { pediu = { t: m.tempo, chute: botao === 'b' }; meu = eu.id; } botao = null; }
      c.ler({ x, y, corre: m.fase === 'jogo', botoes }, ataca, 1 / 60); passo(m, c.entregar({ x, y, corre: m.fase === 'jogo' }, Math.PI));
      if (DETALHE && k === 0) for (const e of m.eventos) if (e.t === m.tempo) console.log(m.tempo.toFixed(2), e.nome, e.time, 'bola', b.x.toFixed(0), b.z.toFixed(0), 'v', Math.hypot(b.vx, b.vz).toFixed(0), 'ult', m.ultimo?.id, 'rec', m.receptor, m.receptor >= 0 ? `${m.atletas[m.receptor]!.x.toFixed(0)},${m.atletas[m.receptor]!.z.toFixed(0)}` : '', 'sel', m.humano.sel, `${eu.x.toFixed(0)},${eu.z.toFixed(0)}`, 'dir', x, y, 's', s);
      for (const e of m.eventos) if (e.t === m.tempo && pediu && (e.nome === 'passe' || e.nome === 'chute') && m.ultimo?.id === meu) { (pediu.chute ? esperaChute : esperas).push(m.tempo - pediu.t); pediu = null; } if (pediu && m.tempo - pediu.t > 1.2) pediu = null;
    }
    gols += m.placar[0]; sofre += m.placar[1]; const n = m.numeros[0]; chutes += n.chutes; passes += n.passes; certos += n.certos;
  }
  const med = (l: number[], q: number): string => (l.sort((a, b) => a - b)[Math.floor(l.length * q)] ?? NaN).toFixed(2);
  console.log(nomes[nivel], 'gols', (gols / N).toFixed(1), 'x', (sofre / N).toFixed(1), '| chutes', (chutes / N).toFixed(1), '| passes', (passes / N).toFixed(0), `${((certos / passes) * 100).toFixed(0)}% certos | posse ${((posse / total) * 100).toFixed(0)}% | soltar→pé na bola: passe`, med(esperas, 0.5), med(esperas, 0.9), 'chute', med(esperaChute, 0.5), med(esperaChute, 0.9));
}
