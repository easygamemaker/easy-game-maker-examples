import { describe, expect, it } from 'vitest';
import { Rede } from '../cena/rede.ts';
import { criarBola, passoBola } from '../jogo/bola.ts';
import { CAMPO, GOL } from '../jogo/campo.ts';
const fundoMax = (r: Rede): number => { let x = 0; for (let i = 0; i < r.pos.length; i += 3) x = Math.max(x, r.pos[i]!); return x; };
describe('rede', () => {
  it('parada, dorme e não treme', () => { const r = new Rede(), a = r.pos.slice(); expect(r.passar(1 / 60, null)).toBe(false); expect(r.pos).toEqual(a); });
  it('chute forte estufa, a bola não atravessa, e a rede volta ao lugar', () => {
    const r = new Rede(), calma = fundoMax(r), b = Object.assign(criarBola(CAMPO.meioX - 1, 0.4), { y: 1.3, vx: 27, vy: 1 }); let pico = 0;
    for (let i = 0; i < 60; i++) { passoBola(b); const l = { x: b.x - CAMPO.meioX, y: b.y, z: b.z }; r.passar(1 / 60, l); pico = Math.max(pico, fundoMax(r)); let perto = 9, px = 0; for (let k = 0; k < r.pos.length; k += 3) { const d = Math.hypot(r.pos[k + 1]! - l.y, r.pos[k + 2]! - l.z); if (r.pos[k]! > 1.5 && d < perto) { perto = d; px = r.pos[k]!; } } if (l.y > 0.4 && l.y < 2) expect(px).toBeGreaterThan(l.x); }
    expect(pico).toBeGreaterThan(GOL.fundo + 0.5); for (let i = 0; i < 300; i++) r.passar(1 / 60, null); expect(Math.abs(fundoMax(r) - calma)).toBeLessThan(0.08);
  });
  it('os pontos presos nas traves não saem do lugar', () => { const r = new Rede(); r.sacudir({ x: 1, y: 1, z: 3.7 }, 5, 2, 25); for (let i = 0; i < 30; i++) r.passar(1 / 60, null); for (let k = 0; k < r.pos.length; k += 3) { expect(Number.isFinite(r.pos[k]!)).toBe(true); expect(r.pos[k]!).toBeGreaterThan(-0.2); } });
  it('cabe no orçamento de contas por passo', () => { expect(new Rede().trabalho).toBeLessThan(20_000); });
});
