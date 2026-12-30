/** O engenheiro do jogador: olha os números do carro e do céu e decide o que dizer. Não toca som nem desenha. Hot path: mutates in place for per-frame speed. */
import { sorteio } from './comum.ts';
import type { Corrida, Evento } from './corrida.ts';
import { planejar, type Plano } from './estrategia.ts';
import type { Fala } from './falas.ts';
import { ehLiso } from './pneus.ts';

/** Parte da volta em que ele chama, em que insiste e em que ainda dá para responder. */
const CHAMA = 0.5, INSISTE = 0.74, PRAZO = 0.93;
export class Engenheiro {
  /** O que ele sugere para esta volta, enquanto espera a resposta. */ sugestao: Plano | null = null; plano: Plano | null = null;
  private readonly acaso: () => number; private relogio = 0; private vezes = new Map<string, number>(); private calado = new Map<string, number>();
  private volta = 0; private insistiu = false; private ignorou = -9; private planoDito = 0; private posicao = 0; private chuva = 0; private atraso = 0; private largou = false;
  constructor(private readonly c: Corrida) { this.acaso = sorteio(c.opcoes.semente ^ 0x7a11); this.posicao = c.eu.posicao; this.chuva = c.ceu.chuva; }
  /** Uma das versões da mesma ideia, sem repetir a última. */
  private um(...l: readonly Fala[]): Fala { const k = l[0]!, n = this.vezes.get(k) ?? Math.floor(this.acaso() * l.length); this.vezes.set(k, n + 1); return l[n % l.length]!; }
  /** Deixa a mesma ideia de lado por um tempo. */
  private pode(ideia: string, seg: number): boolean { if ((this.calado.get(ideia) ?? -1) > this.c.tempo) return false; this.calado.set(ideia, this.c.tempo + seg); return true; }

  ouvir(e: Evento): Fala[] {
    const q = this.c.eu; if (e.tipo === 'largou') return [this.c.ceu.agua > 0.15 ? 'molhada' : this.c.ceu.cena === 'sol' ? 'firme' : 'fechado'];
    if (e.quem !== q.id) return [];
    if (e.tipo === 'batida' && e.valor > 7 && q.carro.dano < 0.35 && this.pode('batida', 25)) return [this.um('batida1', 'batida2')];
    if (e.tipo === 'limite') return e.valor === 1 ? ['limite1'] : e.valor === 2 ? ['limite2'] : [];
    if (e.tipo === 'punicao') return this.pode('punicao', 12) && this.c.fase === 'correndo' ? ['punicao'] : [];
    if (e.tipo === 'queimou') { this.pode('punicao', 12); return ['queimou']; }
    if (e.tipo === 'excesso') { this.pode('punicao', 12); return ['excesso']; }
    if (e.tipo === 'melhor' && q.volta > 1) return [this.um('melhor1', 'melhor2')];
    if (e.tipo === 'ultima') return [this.um('ultima1', 'ultima2')];
    if (e.tipo === 'parou') { this.sugestao = null; return []; }
    if (e.tipo === 'liberado') { this.planoDito = 0; return e.valor < 6 ? ['boa'] : e.valor > 9 ? ['lenta'] : []; }
    if (e.tipo === 'voltou') { this.posicao = q.posicao; return ['frios']; }
    if (e.tipo === 'chegou') return [e.valor === 1 ? 'vitoria' : e.valor <= 3 ? 'top3' : 'acabou'];
    return [];
  }
  /** O jogador pediu o box ou desistiu dele. */
  respondeu(pediu: boolean): Fala[] { const q = this.c.eu; this.sugestao = null; if (!pediu) { this.ignorou = q.volta; return ['fica']; } return [this.um('confirma1', 'confirma2'), ...(q.pedido?.composto ? [q.pedido.composto] : [])]; }

  passar(dt: number): Fala[] {
    const c = this.c, q = c.eu; if (c.fase !== 'correndo' || q.estado !== 'pista' || q.total !== null) return [];
    this.relogio += dt; if (this.relogio < 0.5) return []; this.relogio = 0;
    const feito = c.distancia(q) / c.pista.comprimento - q.volta, falas: Fala[] = [];
    if (q.volta !== this.volta) { this.volta = q.volta; if (this.sugestao && !q.pedido) { this.ignorou = q.volta; falas.push('fica'); } this.sugestao = null; this.insistiu = false; }
    if (c.naVia(q) || feito < 0) return falas;
    this.parada(feito, falas); if (!falas.length) this.tempo(falas); if (!falas.length) this.carro(feito, falas); if (!falas.length) this.disputa(feito, falas);
    return falas;
  }
  private parada(feito: number, falas: Fala[]): void {
    const c = this.c, q = c.eu; if (q.pedido || feito > PRAZO) return;
    const p = this.plano = planejar(c, q), agora = p.em === 0 && (q.volta !== this.ignorou || p.motivo === 'asa' || p.ganho === Infinity);
    if (this.sugestao) { if (p.em !== 0) { this.sugestao = null; return; } this.sugestao = p; if (feito > INSISTE && !this.insistiu) { this.insistiu = true; falas.push(p.motivo === 'asa' ? 'asa2' : 'repete'); } return; }
    if (agora && (feito > CHAMA || p.motivo === 'asa' || (p.motivo === 'chuva' && feito > 0.3))) { this.sugestao = p; falas.push(...(p.motivo === 'asa' ? ['asa1' as const] : [this.um('chama', 'chama2', 'chama3'), p.pedido.composto!])); return; }
    const volta = p.em === null ? 0 : q.volta + 1 + p.em;
    if (feito > 0.15 && p.em && volta !== this.planoDito && volta <= 9 && this.pode('plano', 45)) { this.planoDito = volta; falas.push(`plano${volta}` as Fala); }
  }
  private tempo(falas: Fala[]): void {
    const c = this.c, w = c.ceu, liso = ehLiso(c.eu.pneus.composto), T = c.tracado.tempoDeVolta * 1.1, falta = w.faltaParaChover(T * 2.4), antes = this.chuva; this.chuva = w.chuva;
    if (antes <= 0.05 && w.chuva > 0.05) falas.push(this.um('pinga1', 'pinga2'));
    else if (w.chuva > 0.6 && antes <= 0.6 && this.pode('aperta', 90)) falas.push('aperta');
    else if (antes > 0.05 && w.chuva <= 0.05) falas.push('parou');
    else if (liso && w.agua > 0.35 && this.pode('liso', 90)) falas.push('liso');
    else if (!liso && w.chuva < 0.05 && w.agua < 0.3 && this.pode('seca', 80)) falas.push(this.um('seca1', 'seca2'));
    else if (falta > 0 && falta < T * 1.15 && c.eu.volta < c.opcoes.voltas - 1 && this.pode('chuva1', 400)) { this.pode('chuva2', 400); falas.push(w.previsao(falta + T) > 0.5 ? 'choveForte' : 'choveInter'); }
    else if (falta > T * 1.5 && falta < T * 2.4 && c.eu.volta < c.opcoes.voltas - 2 && this.pode('chuva2', 400)) falas.push('chove2');
  }
  private carro(feito: number, falas: Fala[]): void {
    const c = this.c, q = c.eu, g = q.pneus.gasto, voltas = q.carro.litros / c.porVolta, faltam = c.opcoes.voltas - q.volta - feito, frente = Math.max(g[0], g[1]), tras = Math.max(g[2], g[3]);
    if (voltas < 0.35 && voltas < faltam - 0.05 && this.pode('critica', 60)) falas.push('critica');
    else if (!q.pedido && voltas < faltam && voltas < 1.15 && this.pode('gas1', 400)) falas.push('gas1');
    else if (!q.pedido && voltas < faltam && voltas > 1.8 && voltas < 2.1 && this.pode('gas2', 400)) falas.push('gas2');
    else if (c.opcoes.reabastece && q.paradas > 0 && faltam < 1.6 && voltas > faltam * 1.03 && this.pode('gasOk', 999)) falas.push('gasOk');
    else if (Math.max(frente, tras) > 0.85 && faltam > 0.5 && this.pode('pneuFim', 120)) falas.push(tras >= frente ? 'pneuTras' : 'pneuFrente');
    else if (Math.max(frente, tras) > 0.65 && faltam > 1 && this.pode('pneu', 200)) falas.push('pneu1');
  }
  private disputa(feito: number, falas: Fala[]): void {
    const c = this.c, q = c.eu, foi = this.posicao - q.posicao; if (c.carros.length < 2 || c.tempo < 12) return;
    if (!this.largou) { this.largou = true; this.posicao = q.posicao; if (foi > 0) falas.push('largou1'); else if (foi < -1) falas.push('largou2'); return; }
    // Só comenta a troca de posição que se firmou por dois segundos, longe dos boxes.
    if (foi !== 0) { this.atraso += 0.5; if (this.atraso < 2) return; this.atraso = 0; this.posicao = q.posicao; if (Math.abs(foi) > 2) return; if (foi > 0) { if (q.posicao === 1) falas.push(this.um('lidera1', 'lidera2')); else if (q.posicao === 3 && this.pode('podio', 90)) falas.push('podio'); else if (this.pode('passou', 14)) falas.push(this.um('passou1', 'passou2')); } else if (this.pode('perdeu', 25)) falas.push('perdeu'); return; }
    this.atraso = 0;
    let atras = Infinity, frente = Infinity, chega = 0, param = 0; const eu = c.distancia(q);
    for (const o of c.carros) { if (o === q || o.estado === 'fora') continue; if (o.estado === 'box' || c.naVia(o)) { if (o.posicao < q.posicao) param++; continue; } const d = c.pista.diferenca(o.s, q.s); if (d < 0 && -d < atras) atras = -d; if (d > 0 && d < frente && c.distancia(o) > eu) { frente = d; chega = q.carro.vx - o.carro.vx; } }
    if (param > 1 && this.pode('param', 200)) falas.push('param');
    else if (atras < 14 && this.pode('colado', 50)) falas.push(this.um('colado1', 'colado2'));
    else if (frente < 28 && chega > 0.6 && this.pode('ataque', 55)) falas.push(this.um('ataque1', 'ataque2'));
    else if (q.volta === Math.floor(c.opcoes.voltas / 2) && feito > 0.1 && feito < 0.4 && c.opcoes.voltas > 3 && this.pode('metade', 999)) falas.push('metade');
    else if (frente > 60 && atras > 60 && feito > 0.3 && q.carro.dano < 0.15 && c.ceu.agua < 0.1 && this.pode('ritmo', 150)) falas.push('ritmo');
  }
}
