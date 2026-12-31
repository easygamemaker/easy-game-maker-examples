import { describe, expect, it } from 'vitest';
import { criarBola, passoBola } from '../jogo/bola.ts';
import { CAMPO, giroCurto, GOL } from '../jogo/campo.ts';
import { preparar } from '../jogo/paradas.ts';
import { criarParada } from '../jogo/regras.ts';
import { jogar, nova } from './ajuda.ts';
const cobrar = (tipo: 'tiroMeta' | 'escanteio', x: number, z: number, metade2 = false) => { const m = nova({ humano: 0 }); if (metade2) m.sentido = [-1, 1]; const s = m.sentido[0]; m.parada = criarParada(tipo, 0, x * s, z); preparar(m); return { m, s, p: m.atletas[m.parada.cobrador]! }; };
describe('cobranças de quem joga', () => {
  it('no tiro de meta, segurar a direção do próprio gol não vira o goleiro de costas para o campo', () => {
    for (const metade2 of [false, true]) { const { m, s, p } = cobrar('tiroMeta', -47, 4, metade2); jogar(m, 3, { mx: -s, mz: 0 }); expect(p.goleiro).toBe(true); expect(Math.abs(giroCurto(p.rumo, Math.atan2(s, 0)))).toBeLessThan(0.3); expect(p.x * s).toBeLessThan(m.bola.x * s); }
  });
  it('nem o chute do tiro de meta sai para trás', () => { const { m, s } = cobrar('tiroMeta', -47, 4); jogar(m, 0.5); jogar(m, 1 / 60, { mx: -s, mz: 0.2, pedido: { acao: 'lancamento', forca: 0.7, mx: -s, mz: 0.2 } as never }); for (let i = 0; i < 150 && m.fase !== 'jogo'; i++) jogar(m, 1 / 60, { mx: -s, mz: 0.2 }); expect(m.bola.vx * s).toBeGreaterThan(3); expect(m.fase).toBe('jogo'); expect(m.bola.x * s).toBeGreaterThan(-47); });
  it('o goleiro ainda pode mirar para os dois lados', () => { const { m, s, p } = cobrar('tiroMeta', -47, 4); jogar(m, 2, { mx: s * 0.4, mz: 1 }); expect(Math.cos(p.rumo)).toBeGreaterThan(0.6); });
  it('no escanteio a mira fica dentro do campo', () => { const { m, p, s } = cobrar('escanteio', 52.4, 33.9); jogar(m, 3, { mx: s, mz: 1 }); expect(Math.abs(giroCurto(p.rumo, Math.atan2(-s * 0.35, -1)))).toBeLessThan(1.3); });
});
describe('bola na rede', () => {
  const chuta = (v: number) => { const b = Object.assign(criarBola(CAMPO.meioX - 1, 0.5), { y: 1.2, vx: v, vy: 1 }); let fundo = 0, volta = 0, avisos = 0; for (let i = 0; i < 120; i++) { if (passoBola(b) === 'rede') avisos++; fundo = Math.max(fundo, b.x - CAMPO.meioX - GOL.fundo); volta = Math.min(volta, b.vx); } return { b, fundo, volta, avisos }; };
  it('estufa mais quanto mais forte o chute, e devolve a bola devagar', () => { const forte = chuta(28), fraco = chuta(12); expect(forte.fundo).toBeGreaterThan(0.45); expect(forte.fundo).toBeLessThan(1.1); expect(fraco.fundo).toBeLessThan(forte.fundo * 0.7); expect(forte.volta).toBeGreaterThan(-2.6); expect(forte.volta).toBeLessThan(-0.5); expect(forte.b.x).toBeLessThan(CAMPO.meioX + GOL.fundo + 0.05); });
  it('avisa uma vez por batida, não a cada passo', () => { expect(chuta(28).avisos).toBeLessThanOrEqual(2); });
  it('rasteira para na barra de baixo', () => { const b = Object.assign(criarBola(CAMPO.meioX - 1, 0), { vx: 20 }); let f = 0; for (let i = 0; i < 90; i++) { passoBola(b); f = Math.max(f, b.x); } expect(f).toBeLessThan(CAMPO.meioX + GOL.fundo + 0.01); });
});
