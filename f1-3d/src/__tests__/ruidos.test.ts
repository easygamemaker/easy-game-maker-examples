import { describe, expect, it } from 'vitest';
import { novaParada, passarParada, type Pedido } from '../regras/box.ts';
import { FALAS, Fila, type Fala } from '../regras/falas.ts';
import { bombeia, falaDaParada, instante, ruidos } from '../regras/ruidos.ts';

const ouvir = (pedido: Pedido) => {
  const p = novaParada(pedido, 20, 0.3, 0), sons: Record<string, number> = {}, falas: Fala[] = []; let bomba = 0;
  for (let k = 0; k < 2400 && !p.livre; k++) { const a = instante(p); passarParada(p, 1 / 60); for (const r of ruidos(a, p)) sons[r.som] = (sons[r.som] ?? 0) + 1; const f = falaDaParada(a, p); if (f) falas.push(f); if (bombeia(p)) bomba += 1 / 60; }
  return { sons, falas, bomba };
};
describe('sons da parada', () => {
  it('troca e combustível: quatro pistolas soltam, quatro apertam, o carro sobe, desce e a mangueira engata e solta', () => {
    const r = ouvir({ composto: 'duro', litros: 40, asa: false }); expect(r.sons).toEqual({ macaco: 2, solta: 4, aperta: 4, desce: 1, engata: 2 }); expect(r.bomba).toBeCloseTo(40 / 12, 0); expect(r.falas).toEqual(['segura', 'vai']);
  });
  it('só pneus não faz som de mangueira', () => { const r = ouvir({ composto: 'macio', litros: 0, asa: false }); expect(r.sons.engata).toBeUndefined(); expect(r.bomba).toBe(0); });
  it('só combustível não usa pistola nem macaco', () => expect(ouvir({ composto: null, litros: 30, asa: false }).sons).toEqual({ engata: 2 }));
});
describe('fila do rádio', () => {
  const dura = (): number => 2;
  it('uma fala por vez, na ordem', () => { const f = new Fila(), r: string[] = []; f.dizer('chama'); f.dizer('duro'); for (let t = 0; t < 5; t += 0.1) { const x = f.passar(0.1, dura); if (x) r.push(`${x} ${t.toFixed(0)}`); } expect(r).toEqual(['chama 0', 'duro 2']); });
  it('a urgente corta e descarta o que esperava', () => { const f = new Fila(); f.dizer('chama'); f.dizer('duro'); f.passar(0.1, dura); f.dizer('vai'); expect(f.passar(0.1, dura)).toBe('vai'); for (let i = 0; i < 40; i++) expect(f.passar(0.1, dura)).toBeNull(); });
  it('respeita a espera pedida e limpa', () => { const f = new Fila(); f.dizer('boa', 1); expect(f.passar(0.5, dura)).toBeNull(); expect(f.passar(0.6, dura)).toBe('boa'); f.dizer('lenta'); f.limpar(); expect(f.passar(9, dura)).toBeNull(); });
  it('toda fala é curta o bastante para a legenda', () => { for (const t of Object.values(FALAS)) expect(t.length).toBeLessThan(60); });
});
