import { describe, expect, it } from 'vitest';
import { FACIL, MEDIO, REAL, girarVolante, type Ajudas, type Comando } from '../regras/carro.ts';
import { CIRCUITOS, type CircuitoId } from '../regras/circuitos.ts';
import { PASSO, angulo } from '../regras/comum.ts';
import { Corrida } from '../regras/corrida.ts';

/** Uma pessoa com teclas: só tudo ou nada, 0,15 s de reação, seguindo a linha e freando quando ela fica vermelha. */
function volta(circuito: CircuitoId, ajudas: Ajudas, cautela: number): { tempo: number | null; saidas: number; batidas: number } {
  const c = new Corrida({ circuito, voltas: 3, nivel: 0.3, semente: 3, ajudas, rivais: false, equipe: 'solaris', piloto: 0, reabastece: false, robo: false });
  const fila: { t: number; gas: number; freio: number }[] = []; let virar = 0, batidas = 0, n = 0, marcha: -1 | 0 | 1 = 0;
  while (c.eu.volta < 1 && c.tempo < 240 && c.fase !== 'fim') {
    const q = c.eu, k = q.carro, longe = 7 + k.vx * 0.42, m = c.pista.mundo(q.s + longe, c.tracado.lado(q.s + longe)), erro = angulo(Math.atan2(m.x - k.x, m.z - k.z) - k.rumo - k.giro * 0.17), preciso = Math.atan((3.35 * 2 * Math.sin(erro)) / longe) / k.batente;
    let vermelho = false; for (let d = 10; d < 180; d += 10) { const a = c.tracado.veloz(q.s + d) * cautela; if (Math.sqrt(a * a + 2 * 24 * d) < k.vx) vermelho = true; }
    fila.push({ t: Math.abs(preciso - virar) < 0.14 ? (Math.abs(virar) > 0.2 ? Math.sign(virar) * Number(n % 24 < 24 * Math.abs(virar)) : 0) : preciso > virar ? 1 : -1, gas: vermelho ? 0 : k.vx > c.tracado.veloz(q.s) * cautela ? 0 : 1, freio: vermelho ? 1 : 0 });
    const f = fila.length > 18 ? fila.shift()! : { t: 0, gas: 1, freio: 0 };
    // Sem ajuda, quem joga aprende a não pisar fundo com o volante virado.
    const duro = !ajudas.freio && Math.abs(virar) > 0.45; if (duro) { f.freio = 0; if (Math.abs(virar) > 0.8 && k.vx < 45 && k.vx > 12) f.gas = 0; }
    if (!ajudas.cambio && n % 30 === 0) marcha = k.rotacao > 0.95 ? 1 : k.rotacao < 0.62 && k.marcha > 1 ? -1 : 0; else marcha = 0;
    virar = girarVolante(virar, f.t, k.vx, PASSO);
    const cmd: Comando = { virar, acelerar: c.fase === 'luzes' ? 0 : f.gas, frear: f.freio, impulso: false, marcha };
    c.passar(cmd, PASSO); n++; batidas += c.eventos.filter((e) => e.tipo === 'batida').length;
  }
  return { tempo: c.eu.ultima, saidas: c.eu.saidas, batidas };
}
describe('dá para jogar no teclado', () => {
  for (const { id } of CIRCUITOS) {
    it(`${id}: no fácil, a volta sai limpa`, () => { const r = volta(id, FACIL, 0.9); if (import.meta.env.VITE_VER) console.log(id, 'facil', r); expect(r.tempo).not.toBeNull(); expect(r.batidas).toBe(0); expect(r.saidas).toBeLessThan(2); expect(r.tempo!).toBeLessThan(115); });
    it(`${id}: médio e realista terminam a volta com mais cuidado`, () => { for (const a of [MEDIO, REAL]) { const r = volta(id, a, a === REAL ? 0.74 : 0.8); if (import.meta.env.VITE_VER) console.log(id, a === REAL ? 'real' : 'medio', r); expect(r.tempo).not.toBeNull(); expect(r.batidas).toBeLessThan(a === REAL ? 8 : 3); } });
  }
});
