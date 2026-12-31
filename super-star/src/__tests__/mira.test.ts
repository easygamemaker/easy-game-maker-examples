import { describe, expect, it } from 'vitest';
import { CAMPO, GOL } from '../jogo/campo.ts';
import { ajuste, batidaIdeal, caminho, direta } from '../jogo/mira.ts';
import { preparar } from '../jogo/paradas.ts';
import { passo, SEM_ENTRADA, type Entrada } from '../jogo/partida.ts';
import { criarParada } from '../jogo/regras.ts';
import type { Efeito, Partida } from '../jogo/tipos.ts';
import { jogar, nova } from './ajuda.ts';

const armar = (tipo: 'falta' | 'penalti', x = 30, z = 6, o: { semente?: number; time?: 0 | 1; metade2?: boolean } = {}): Partida => { const m = nova({ humano: 0, semente: o.semente ?? 3 }); if (o.metade2) m.sentido = [-1, 1]; const t = o.time ?? 0, s = m.sentido[t]; m.parada = tipo === 'penalti' ? criarParada('penalti', t, s * (CAMPO.meioX - CAMPO.marca), 0) : criarParada('falta', t, x * s, z); preparar(m); return m; };
const chutar = (forca: number): Partial<Entrada> => ({ pedido: { acao: 'chute', forca } });
/** Bate e devolve o que aconteceu. `toque` é quantos segundos antes do contato vem o segundo toque. */
function bater(m: Partida, forca: number, toque: number | null, e: Partial<Entrada> = {}): { gol: boolean; barrou: boolean; cruzaZ: number; cruzaY: number } {
  jogar(m, 0.5); jogar(m, 1 / 60, chutar(forca)); let barrou = false, cruzaZ = NaN, cruzaY = NaN;
  for (let i = 0; i < 260; i++) { const q = m.parada, agora = toque !== null && q?.bate != null && q.toque === null && q.bate <= toque + 1e-6, barra = m.barreira.length > 0 && !!m.tiro, bx = Math.abs(m.bola.x); passo(m, { ...SEM_ENTRADA, ...e, toque: agora }); if (barra && !m.tiro && m.eventos.some((v) => v.nome === 'toque' && m.tempo - v.t < 0.02)) barrou = true; if (Number.isNaN(cruzaZ) && bx < CAMPO.meioX && Math.abs(m.bola.x) >= CAMPO.meioX) { cruzaZ = m.bola.z; cruzaY = m.bola.y; } if (m.fase === 'gol') return { gol: true, barrou, cruzaZ, cruzaY }; if (m.fase !== 'cobranca' && !m.tiro) break; }
  return { gol: false, barrou, cruzaZ, cruzaY };
}
describe('mira da cobrança', () => {
  it('vale para pênalti e falta perto; de longe ou indireta, não', () => { const m = nova({ humano: 0 }); expect(direta(m, criarParada('penalti', 0, 41.5, 0))).toBe(true); expect(direta(m, criarParada('falta', 0, 30, 6))).toBe(true); expect(direta(m, criarParada('falta', 0, 5, 0))).toBe(false); expect(direta(m, criarParada('falta', 0, 40, 6, true))).toBe(false); });
  it('direita da tela é direita do gol nos dois sentidos de ataque', () => {
    for (const metade2 of [false, true]) { const m = armar('penalti', 0, 0, { metade2 }), s = m.sentido[0]; jogar(m, 0.5, { mz: s }); expect(m.parada!.mira!.z * s).toBeGreaterThan(1.5); jogar(m, 0.5, { mx: s }); expect(m.parada!.mira!.y).toBeGreaterThan(1.7); jogar(m, 9, { mz: -s }); expect(m.parada!.mira!.z * s).toBeCloseTo(-(GOL.meia + 1.1)); }
  });
  it('o drible troca o efeito da falta', () => { const m = armar('falta'), antes = m.parada!.mira!.efeito; jogar(m, 0.4); jogar(m, 1 / 60, { pedido: { acao: 'drible', forca: 0 } }); expect(m.parada!.mira!.efeito).not.toBe(antes); expect(m.fase).toBe('cobranca'); });
  it('todos os efeitos passam pela mira, e as curvas abrem para lados opostos', () => {
    const m = armar('falta', 28, 0), abre = (efeito: Efeito): number => { const pts = new Float32Array(3 * 100), a = { z: 2, y: 1.5, efeito }; caminho(m.bola, batidaIdeal(m, m.bola, 0, a, 0.5, false), pts); let meio = 0, fim = 0; for (let i = 1; i < 100; i++) { const x = pts[i * 3]!; if (x < 40) meio = pts[i * 3 + 2]! - (2 * (x - 28)) / 24.5; if (!fim && x >= CAMPO.meioX) { fim = 1; expect(pts[i * 3 + 2]).toBeCloseTo(2, 0); } } expect(fim).toBe(1); return meio; };
    // Atacando para +x, a direita da tela é +z: curva para a esquerda abre primeiro para a direita.
    expect(abre('esquerda')).toBeGreaterThan(0.4); expect(abre('direita')).toBeLessThan(-0.4); expect(Math.abs(abre('forte'))).toBeLessThan(0.1);
  });
  it('o segundo toque na hora certa apura a batida', () => { expect(ajuste(0.05)).toBeLessThan(ajuste(0.17)); expect(ajuste(0.17)).toBeLessThan(ajuste(null)); expect(ajuste(null)).toBeLessThan(ajuste(0.4)); });
});
describe('corrida e contato', () => {
  it('o cobrador espera atrás e à esquerda, corre e acerta a bola no tempo previsto', () => {
    for (const tipo of ['falta', 'penalti'] as const) for (const metade2 of [false, true]) {
      const m = armar(tipo, 30, 4, { metade2 }), q = m.parada!, p = m.atletas[q.cobrador]!, s = m.sentido[0]; expect((q.x - p.x) * s).toBeGreaterThan(0.8); expect((p.z - q.z) * s).toBeLessThan(-0.4);
      jogar(m, 0.5); jogar(m, 1 / 60, chutar(0.6)); const prev = q.bate!; let t = 0, maior = 0, ax = p.x, az = p.z; while (m.fase === 'cobranca' && t < 4) { passo(m, SEM_ENTRADA); t += 1 / 60; maior = Math.max(maior, Math.hypot(p.x - ax, p.z - az) * 60); ax = p.x; az = p.z; }
      expect(m.fase).toBe('jogo'); expect(Math.abs(t - prev)).toBeLessThan(0.06); expect(maior).toBeLessThan(8); expect(m.tiro).not.toBeNull();
    }
  });
  it('na falta ainda dá para passar', () => { const m = armar('falta', 25, 10); jogar(m, 0.5); jogar(m, 1 / 60, { mx: 0, mz: -1, pedido: { acao: 'passe', forca: 0.3 } }); jogar(m, 2); expect(m.numeros[0].passes).toBeGreaterThan(0); expect(m.barreira).toEqual([]); });
});
describe('barreira', () => {
  const contar = (efeito: Efeito, z: number, y: number, forca: number): { gols: number; barrou: number } => { let gols = 0, barrou = 0; for (let i = 0; i < 24; i++) { const m = armar('falta', 32, 5, { semente: 50 + i }); m.parada!.mira = { z, y, efeito }; const r = bater(m, forca, 0.05); if (r.gol) gols++; if (r.barrou) barrou++; } return { gols, barrou }; };
  it('segura o chute reto à meia altura, e deixa passar por cima e por baixo', () => { const reto = contar('forte', 1.6, 0.9, 0.7), cima = contar('esquerda', 3, 2, 0.35), baixo = contar('rasteira', 1.6, 0.2, 0.6); expect(reto.barrou).toBeGreaterThan(12); expect(cima.barrou).toBeLessThan(8); expect(baixo.barrou).toBeLessThan(8); });
});
describe('pênalti', () => {
  const serie = (z: number, y: number, forca: number, toque: number | null, n = 120): number => { let g = 0; for (let i = 0; i < n; i++) { const m = armar('penalti', 0, 0, { semente: 100 + i }); m.parada!.mira = { z, y, efeito: 'forte' }; if (bater(m, forca, toque).gol) g++; } return g / n; };
  it('canto com o tempo certo converte bem mais que o tempo errado, e no meio o goleiro pega', () => { const bom = serie(3.2, 1.2, 0.65, 0.05), sem = serie(3.2, 1.2, 0.65, null), ruim = serie(3.2, 1.2, 0.65, 0.5), fraco = serie(1.2, 0.6, 0.2, null); expect(bom).toBeGreaterThan(0.75); expect(bom).toBeLessThan(0.99); expect(sem).toBeGreaterThan(0.6); expect(ruim).toBeLessThan(bom - 0.1); expect(fraco).toBeLessThan(bom - 0.1); }, 20_000);
  it('mesmo sem alcançar, o goleiro salta para o lado que quem joga apontou', () => { for (let s = 1; s < 25; s++) for (const lado of [1, -1]) { const m = armar('penalti', 0, 0, { time: 1, semente: s }), gk = m.atletas[0]!; let foi = 0; for (let i = 0; i < 200; i++) { passo(m, { ...SEM_ENTRADA, mz: lado }); if (gk.gesto?.nome.startsWith('mergulho') && gk.gesto.t <= gk.gesto.chave) foi = gk.z; } if (foi) expect(Math.sign(foi)).toBe(lado); } });
  it('quem defende escolhe o lado do salto', () => { const defesas = (certo: boolean): number => { let d = 0; for (let i = 0; i < 40; i++) { const m = armar('penalti', 0, 0, { time: 1, semente: 300 + i }); for (let k = 0; k < 300 && m.fase !== 'gol'; k++) { const p = m.atletas[m.parada?.cobrador ?? -1]?.pedido, lado = p ? Math.sign(p.mz) : 0; passo(m, { ...SEM_ENTRADA, mz: certo ? lado : -lado }); } if (m.numeros[0].defesas) d++; } return d / 40; }; const c = defesas(true), e = defesas(false); expect(c).toBeGreaterThan(0.25); expect(e).toBeLessThan(0.1); });
});
