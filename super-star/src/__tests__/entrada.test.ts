import { describe, expect, it } from 'vitest';
import { BOTOES, CARGA, Comandos, type Aperto, type Botao } from '../entrada.ts';
const ap = (...l: Botao[]): Aperto => ({ x: 0, y: 0, corre: false, botoes: Object.fromEntries(BOTOES.map((b) => [b, l.includes(b)])) as Record<Botao, boolean> });
const nada = { x: 0, y: 0, corre: false };
describe('comandos', () => {
  it('segurar enche a força e soltar chuta', () => { const c = new Comandos(); for (let i = 0; i < 30; i++) c.ler(ap('b'), true, 1 / 60); expect(c.forca).toBeGreaterThan(0.4); c.ler(ap(), true, 1 / 60); const e = c.entregar(nada, Math.PI); expect(e.pedido).toMatchObject({ acao: 'chute' }); expect(e.pedido!.forca).toBeCloseTo(29 / 60 / CARGA, 1); expect(c.entregar(nada, 0).pedido).toBeNull(); });
  it('força cheia chuta sozinha, uma vez só', () => { const c = new Comandos(); let n = 0; for (let i = 0; i < 200; i++) { c.ler(ap('b'), true, 1 / 60); if (c.entregar(nada, 0).pedido) n++; } expect(n).toBe(1); });
  it('na defesa os botões viram troca, bote, carrinho e saída do goleiro', () => { const c = new Comandos(); c.ler(ap('a'), false, 0.02); expect(c.entregar(nada, 0).troca).toBe(true); c.ler(ap('b'), false, 0.02); expect(c.entregar(nada, 0).pedido!.acao).toBe('bote'); c.ler(ap('x'), false, 0.02); expect(c.entregar(nada, 0).pedido!.acao).toBe('carrinho'); c.ler(ap('y'), false, 0.02); expect(c.entregar(nada, 0).goleiro).toBe(true); });
  it('roubar a bola com o botão apertado não dispara um chute', () => { const c = new Comandos(); c.ler(ap('b'), false, 0.02); c.entregar(nada, 0); for (let i = 0; i < 20; i++) c.ler(ap('b'), true, 0.02); c.ler(ap(), true, 0.02); expect(c.entregar(nada, 0).pedido).toBeNull(); });
  it('perder a bola cancela a força', () => { const c = new Comandos(); c.ler(ap('b'), true, 0.02); c.ler(ap('b'), true, 0.02); c.ler(ap('b'), false, 0.02); expect(c.carga).toBeNull(); });
  it('a direção segue a câmera', () => { const c = new Comandos(), tv = c.entregar({ x: 1, y: 0, corre: false }, Math.PI); expect(tv.mx).toBeCloseTo(1); const sobe = c.entregar({ x: 0, y: 1, corre: false }, Math.PI); expect(sobe.mz).toBeCloseTo(-1); const atras = c.entregar({ x: 0, y: 1, corre: false }, Math.PI / 2); expect(atras.mx).toBeCloseTo(1); });
  it('drible, tesoura e simulação saem na hora', () => { for (const [b, atk, acao] of [['drible', true, 'drible'], ['tesoura', false, 'tesoura'], ['simula', true, 'simula']] as const) { const c = new Comandos(); c.ler(ap(b), atk, 0.02); expect(c.entregar(nada, 0).pedido!.acao).toBe(acao); } });
});
