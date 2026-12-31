/** Cem chutes por dificuldade e distância contra o goleiro, sem zagueiros. */
import { passo, SEM_ENTRADA, DIFICULDADES } from '../../src/jogo/partida.ts';
import { sozinho } from '../../src/__tests__/ajuda.ts';
for (let d = 0; d < 4; d++) { const linha: string[] = [];
  for (const dist of [10, 16, 22, 28]) { let gol = 0, def = 0, fora = 0, segura = 0, pior = 0; const gestos: Record<string, number> = {};
    for (let k = 0; k < 100; k++) { const { m } = sozinho({ 9: [52.5 - dist, ((k * 7) % 17) - 8], 11: [51.3, 0] }); m.dif = [DIFICULDADES[d]!, DIFICULDADES[d]!]; for (let i = 0; i < k * 3; i++) m.sorte();
      for (let i = 0; i < 20; i++) passo(m); const e0 = m.eventos.length; void e0; passo(m, { ...SEM_ENTRADA, mx: 1, mz: k % 3 === 0 ? 0 : k % 2 ? 0.6 : -0.6, pedido: { acao: 'chute', forca: 0.25 + ((k * 13) % 60) / 100 } }); let fim = '', nome = '';
      for (let i = 0; i < 170 && !fim; i++) { passo(m); const g = m.atletas[11]!.gesto; if (g && !g.feito) nome = g.nome; if (m.eventos.some((e) => e.nome === 'gol')) fim = 'gol'; else if (m.eventos.some((e) => e.nome === 'defesa')) { fim = 'def'; if (m.naMao) segura++; const p = m.atletas[11]!; if (p.gesto?.alvo) pior = Math.max(pior, Math.hypot(p.gesto.alvo.x - p.x, p.gesto.alvo.z - p.z)); } }
      if (fim === 'gol') gol++; else if (fim === 'def') { def++; gestos[nome] = (gestos[nome] ?? 0) + 1; } else fora++; }
    linha.push(`${dist}m: gol ${gol} defesa ${def} (segura ${segura}) fora ${fora} ${dist === 16 ? JSON.stringify(gestos) : ''}`); void pior; }
  console.log(DIFICULDADES[d]!.nome, '|', linha.join(' | ')); }
