import { describe, expect, it } from 'vitest';
import { FACIL } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';
import { Corrida } from '../regras/corrida.ts';
import { POSTOS, recuo, trabalhar } from '../regras/coreografia.ts';
import { RECUO_DA_VAGA } from '../regras/piloto.ts';

/** Distância de um ponto ao retângulo do carro (2 m por 5,4 m). */
const folga = (px: number, pz: number, c: { x: number; z: number; rumo: number }): number => { const dx = px - c.x, dz = pz - c.z, s = Math.sin(c.rumo), k = Math.cos(c.rumo), l = dx * k - dz * s, f = dx * s + dz * k; return Math.hypot(Math.max(0, Math.abs(l) - 1), Math.max(0, Math.abs(f - 0.2) - 2.7)); };
describe('saída do box', () => {
  it.each(['serra', 'litoral', 'cidade'] as const)('em %s o carro vai embora sem encostar na equipe', (circuito) => {
    const c = new Corrida({ circuito, voltas: 5, nivel: 0.5, semente: 7, ajudas: FACIL, rivais: false, equipe: 'solaris', piloto: 0, reabastece: true, robo: true }), g = c.pista.box.lado, nada = { virar: 0, acelerar: 1, frear: 0, impulso: false, marcha: 0 } as const;
    c.pedirBox({ composto: 'duro', litros: 10, asa: false }); c.eu.carro.litros = 20; for (let i = 0; i < 40000 && c.eu.estado !== 'box'; i++) c.passar(nada, PASSO); expect(c.eu.estado).toBe('box');
    const w = c.pista.mundo(c.pista.box.vaga(c.eu.equipe), c.pista.box.afastado + g * RECUO_DA_VAGA); for (let i = 0; i < 4000 && c.eu.estado === 'box'; i++) c.passar(nada, PASSO);
    let menor = 9, quem = ''; for (let t = 0; t < 1.7; t += PASSO) {
      c.passar(nada, PASSO); const s = { u: 7, garagem: g, troca: true, encaixe: 0, livre: true, parou: true, recua: Math.min(recuo(true, true), t * 2.4), afasta: Math.min(1, 0.15 + t / 0.75), t };
      for (const p of POSTOS) { const o = trabalhar(p, s); for (const m of [o.quadril, ...o.maos]) { const d = folga(w.x + m[0], w.z + m[2], c.eu.carro); if (d < menor) { menor = d; quem = `${p.papel} ${p.roda} em ${t.toFixed(2)} s`; } } }
    }
    expect(menor, quem).toBeGreaterThan(0.15); expect(folga(w.x, w.z, c.eu.carro)).toBeGreaterThan(3);
  });
});
