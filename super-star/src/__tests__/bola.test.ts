import { describe, expect, it } from 'vitest';
import { BOLA, criarBola, lancar, mirar, passoBola, prever, PREVE, rapidez, rolar, rolarEm } from '../jogo/bola.ts';
import { CAMPO, DT, GOL } from '../jogo/campo.ts';

const andar = (b: ReturnType<typeof criarBola>, s: number): void => { for (let t = 0; t < s - 1e-9; t += DT) passoBola(b); };

describe('bola', () => {
  it('rola a distância pedida e chega na velocidade pedida', () => {
    const { v, t } = rolar(20, 5), b = criarBola(-10); b.vx = v; andar(b, t);
    expect(b.x).toBeCloseTo(10, 0); expect(b.vx).toBeCloseTo(5, 0);
  });
  it('anda a distância pedida no tempo pedido', () => { const b = criarBola(); b.vx = rolarEm(3, 0.5); andar(b, 0.5); expect(Math.abs(b.x - 3)).toBeLessThan(0.1); });
  it('para sozinha', () => { const b = criarBola(); b.vz = 8; andar(b, 8); expect(rapidez(b)).toBe(0); });
  it('quica perdendo altura', () => { const b = criarBola(); b.y = 3; let topo = 0, caiu = false; for (let i = 0; i < 120; i++) { if (passoBola(b) === 'chao') caiu = true; if (caiu) topo = Math.max(topo, b.y); } expect(topo).toBeGreaterThan(0.8); expect(topo).toBeLessThan(1.6); });
  it('o efeito entorta a bola no ar', () => { const b = criarBola(); Object.assign(b, { y: 1, vx: 25, vy: 5, giro: 30 }); andar(b, 0.8); expect(Math.abs(b.z)).toBeGreaterThan(0.8); });
  it('chute mirado passa pelo ponto, com e sem efeito', () => {
    for (const giro of [0, 25]) for (const y of [0.4, 2.1]) {
      const b = criarBola(30, 8), s = mirar(b, CAMPO.meioX, y, -3, 27, giro); Object.assign(b, s); b.y = Math.max(b.y, BOLA.r);
      while (b.x < CAMPO.meioX - 0.35) passoBola(b);
      expect(Math.abs(b.y - y)).toBeLessThan(0.35); expect(Math.abs(b.z + 3)).toBeLessThan(0.35);
    }
  });
  it('lançamento cai onde foi pedido', () => { const b = criarBola(), s = lancar(b, 30, 12, 0.7); Object.assign(b, s); for (let i = 0; i < 400 && passoBola(b) !== 'chao'; i++); expect(Math.hypot(b.x - 30, b.z - 12)).toBeLessThan(1); });
  it('a trave devolve a bola mesmo em chute forte', () => { const b = criarBola(45, GOL.meia + GOL.trave); Object.assign(b, { y: 1, vx: 34 }); let bateu = false; for (let i = 0; i < 40; i++) bateu = passoBola(b) === 'trave' || bateu; expect(bateu).toBe(true); expect(b.vx).toBeLessThan(0); });
  it('o travessão devolve a bola', () => { const b = criarBola(50, 0); Object.assign(b, { y: GOL.alto + GOL.trave, vx: 30, vy: 0.6 }); let bateu = false; for (let i = 0; i < 20; i++) bateu = passoBola(b) === 'trave' || bateu; expect(bateu).toBe(true); });
  it('a rede segura o gol', () => { const b = criarBola(45, 1); Object.assign(b, { y: 1, vx: 32 }); andar(b, 3); expect(b.x).toBeGreaterThan(CAMPO.meioX); expect(b.x).toBeLessThan(CAMPO.meioX + GOL.fundo); });
  it('por fora, a rede lateral não vira gol', () => { const b = criarBola(53, 8); Object.assign(b, { y: 0.5, vz: -15 }); andar(b, 1); expect(Math.abs(b.z)).toBeGreaterThan(GOL.meia); });
  it('a previsão bate com o que acontece', () => { const b = criarBola(); Object.assign(b, { vx: 14, vy: 6 }); const p = prever(b, new Float32Array(PREVE.n * 3)); andar(b, 1); expect(Math.abs(b.x - p[30 * 3]!)).toBeLessThan(0.4); });
});
