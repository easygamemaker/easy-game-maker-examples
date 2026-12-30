import { describe, expect, it } from 'vitest';
import { FACIL } from '../regras/carro.ts';
import { PASSO } from '../regras/comum.ts';
import { Corrida, type Opcoes } from '../regras/corrida.ts';
import { Engenheiro } from '../regras/engenheiro.ts';
import { FALAS, Fila, prioridade, type Fala } from '../regras/falas.ts';

const nova = (o: Partial<Opcoes> = {}): Corrida => new Corrida({ circuito: 'serra', voltas: 5, nivel: 0.5, semente: 7, ajudas: FACIL, rivais: true, equipe: 'solaris', piloto: 0, reabastece: true, robo: true, composto: 'macio', ...o });
/** Corrida inteira com o rádio ligado. `aceita` responde à chamada na hora. */
function ouvir(o: Partial<Opcoes>, aceita: boolean): { ditas: { f: Fala; t: number; v: number }[]; c: Corrida } {
  const c = nova(o), e = new Engenheiro(c), fila = new Fila(), ditas: { f: Fala; t: number; v: number }[] = []; let k = 0; const pedir = c.pedir.bind(c); c.pedir = (q, p) => { if (q !== c.eu) pedir(q, p); };
  while (c.fase !== 'fim' && c.tempo < 900) {
    c.passar(c.eu.mente, PASSO); for (const ev of c.eventos) e.ouvir(ev).forEach((f) => fila.dizer(f));
    if (++k % 4) continue; e.passar(PASSO * 4).forEach((f) => fila.dizer(f));
    if (aceita && e.sugestao && !c.eu.pedido) { pedir(c.eu, e.sugestao.pedido); fila.limpar(); e.respondeu(true).forEach((f) => fila.dizer(f)); }
    const f = fila.passar(PASSO * 4, () => 2); if (f) ditas.push({ f, t: c.tempo, v: c.eu.volta });
  }
  return { ditas, c };
}
const ver = (n: string, d: { f: Fala; t: number; v: number }[]): void => { if (import.meta.env.VITE_VER) console.log(n, d.map((x) => `${x.t.toFixed(0)}s v${x.v + 1} ${FALAS[x.f]}`).join('\n  ')); };
describe('corrida seca com quem obedece', () => {
  const { ditas, c } = ouvir({}, true); ver('seca', ditas); const nomes = ditas.map((d) => d.f);
  it('avisa antes, chama uma vez e não deixa faltar combustível', () => { expect(nomes.some((n) => n.startsWith('plano'))).toBe(true); expect(nomes.some((n) => n.startsWith('confirma'))).toBe(true); expect(nomes).not.toContain('repete'); expect(c.eu.total).not.toBeNull(); expect(c.eu.paradas).toBe(1); });
  it('não fala de chuva', () => expect(nomes.filter((n) => /chove|pinga|seca|liso|aperta/.test(n))).toEqual([]));
  it('não cansa: no máximo uma fala a cada dez segundos, em média', () => { expect(ditas.length).toBeGreaterThan(8); expect(ditas.length).toBeLessThan(c.tempo / 10); });
  it('termina com o resultado', () => expect(['vitoria', 'top3', 'acabou']).toContain(nomes.at(-1)));
});
describe('corrida em que chove', () => {
  it('avisa da chuva antes de ela cair e chama com o pneu certo', () => { const { ditas, c } = ouvir({ cena: 'chega', semente: 3 }, true); ver('chega', ditas); const n = ditas.map((d) => d.f), aviso = n.findIndex((x) => x.startsWith('chove')), pinga = n.findIndex((x) => x.startsWith('pinga')); expect(aviso).toBeGreaterThanOrEqual(0); expect(pinga).toBeGreaterThan(aviso); expect(n.some((x) => x === 'inter' || x === 'chuva')).toBe(true); expect(['inter', 'chuva']).toContain(c.eu.pneus.composto); });
  it('quem ignora ouve de novo uma vez, e depois a decisão é respeitada', () => { const { ditas } = ouvir({ cena: 'chega', semente: 3, rivais: false }, false); ver('ignora', ditas); const n = ditas.map((d) => d.f); expect(n).toContain('repete'); expect(n).toContain('fica'); expect(n).toContain('liso'); });
});
describe('situações soltas', () => {
  const e = (tipo: 'batida' | 'limite' | 'punicao' | 'excesso' | 'queimou' | 'liberado' | 'chegou' | 'melhor' | 'ultima' | 'voltou' | 'parou', valor = 0, quem?: number) => { const c = nova(); c.fase = 'correndo'; c.eu.volta = 2; return new Engenheiro(c).ouvir({ tipo, quem: quem ?? c.eu.id, valor }); };
  it('cada evento tem a sua fala, e o dos outros não interessa', () => {
    expect(e('limite', 1)).toEqual(['limite1']); expect(e('limite', 2)).toEqual(['limite2']); expect(e('limite', 3)).toEqual([]); expect(e('punicao', 5)).toEqual(['punicao']); expect(e('excesso', 90)).toEqual(['excesso']); expect(e('queimou')).toEqual(['queimou']);
    expect(e('liberado', 4)).toEqual(['boa']); expect(e('liberado', 12)).toEqual(['lenta']); expect(e('liberado', 7)).toEqual([]); expect(e('chegou', 1)).toEqual(['vitoria']); expect(e('chegou', 3)).toEqual(['top3']); expect(e('chegou', 9)).toEqual(['acabou']); expect(e('batida', 12)).toHaveLength(1); expect(e('batida', 3)).toEqual([]); expect(e('batida', 12, 99)).toEqual([]); expect(e('voltou')).toEqual(['frios']); expect(e('parou')).toEqual([]);
  });
  it('asa quebrada chama na hora', () => { const c = nova({ rivais: false }); while (c.tempo < 10) c.passar(c.eu.mente, PASSO); c.eu.carro.dano = 0.6; const g = new Engenheiro(c); expect(g.passar(1)).toEqual(['asa1']); expect(g.sugestao!.pedido.asa).toBe(true); expect(g.respondeu(false)).toEqual(['fica']); });
});
describe('prioridade no rádio', () => {
  const dura = (): number => 2, roda = (f: Fila, seg: number): Fala[] => { const r: Fala[] = []; for (let t = 0; t < seg; t += 0.1) { const x = f.passar(0.1, dura); if (x) r.push(x); } return r; };
  it('perigo corta a conversa e passa na frente', () => { const f = new Fila(); f.dizer('ritmo'); f.passar(9, dura); f.dizer('plano3'); f.dizer('asa1'); expect(f.passar(0.1, dura)).toBe('asa1'); });
  it('conversa espera o silêncio, e a que ficou velha some', () => { const f = new Fila(); roda(f, 10); f.dizer('passou1'); f.dizer('plano3'); expect(roda(f, 9)).toEqual(['plano3']); expect(roda(f, 20)).toEqual([]); });
  it('essencial deixa só o que importa; desligado, nada', () => { const f = new Fila(); f.modo = 'essencial'; f.dizer('ritmo'); f.dizer('chama'); expect(roda(f, 20)).toEqual(['chama']); f.modo = 'desligado'; f.dizer('chama'); expect(roda(f, 20)).toEqual([]); });
  it('toda fala tem prioridade e cabe na legenda', () => { for (const k of Object.keys(FALAS) as Fala[]) { expect([0, 1, 2, 3, 5]).toContain(prioridade(k)); expect(FALAS[k].length).toBeLessThan(60); } });
});
