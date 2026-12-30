/** A corrida: largada, voltas, contatos, boxes, punições e resultado. Hot path: mutates in place for per-frame speed. */
import { baterEntreCarros, baterNoMuro } from './batidas.ts';
import { LIMITE_DA_VIA, TANQUE, novaParada, passarParada, type Parada, type Pedido } from './box.ts';
import { AMBIENTE, FACIL, novoCarro, passarCarro, type Ajudas, type Ambiente, type Carro, type Comando } from './carro.ts';
import { circuito, type CircuitoId } from './circuitos.ts';
import { limitar, sorteio } from './comum.ts';
import { EQUIPES, donoDoCarro, idDoCarro, type EquipeId, type Piloto } from './equipes.ts';
import { RECUO_DA_VAGA, ajudar, automatico, pensar, somarAjuda } from './piloto.ts';
import { Pista } from './pista.ts';
import { pneuDaPista } from './estrategia.ts';
import { aderencia, desgastar, novosPneus, type Composto, type Pneus } from './pneus.ts';
import { Tempo, sortearCena, type Cena, type Clima } from './tempo.ts';
import { Tracado } from './tracado.ts';

export interface Opcoes {
  readonly circuito: CircuitoId; readonly voltas: number; readonly nivel: number; readonly semente: number; readonly ajudas: Ajudas;
  readonly rivais: boolean; readonly equipe: EquipeId; readonly piloto: 0 | 1; readonly reabastece: boolean;
  /** O computador dirige também o carro do jogador. */ readonly robo: boolean;
  readonly composto?: Composto; readonly litros?: number; /** Sem clima, a corrida é de sol. */ readonly clima?: Clima; readonly cena?: Cena;
  /** Contra o relógio: sem fim, sem gasto e sem punição; sair da pista anula a volta. */ readonly treino?: boolean;
}
export type TipoDeEvento = 'luz' | 'largou' | 'queimou' | 'volta' | 'melhor' | 'limite' | 'punicao' | 'batida' | 'toque' | 'excesso' | 'parou' | 'liberado' | 'voltou' | 'seco' | 'ultima' | 'chegou';
export interface Evento { readonly tipo: TipoDeEvento; readonly quem: number; readonly valor: number }
export interface Corredor {
  readonly id: number; readonly equipe: number; readonly piloto: Piloto; readonly carro: Carro; pneus: Pneus;
  s: number; lado: number; i: number; volta: number; marcos: number; posicao: number;
  estado: 'pista' | 'box' | 'fora'; pedido: Pedido | null; servido: boolean; guiando: boolean; parada: Parada | null; paradas: number; correu: boolean;
  punicao: number; saidas: number; foraDaPista: boolean; tempoDaVolta: number; ultima: number | null; melhor: number | null; total: number | null; /** Voltas feitas até a bandeirada. */ completou: number;
  vacuo: number; preso: number; sorte: number; /** Só no contra o relógio. */ anulada: boolean;
  /** Só do computador. */ fuga: number; humor: number; ladoInicial: number; voltaDaParada: number; mente: Comando;
}
export interface Resultado { readonly id: number; /** Nulo para quem abandonou. */ readonly total: number | null; readonly melhor: number | null; readonly paradas: number; readonly punicao: number; readonly volta: number }

const FOLGA = 1.0, MENTE = 4, LITROS_DA_CORRIDA = 96;
const parado = (): Comando => ({ virar: 0, acelerar: 0, frear: 0, impulso: false, marcha: 0 });

export class Corrida {
  readonly pista: Pista; readonly tracado: Tracado; readonly carros: Corredor[]; readonly eu: Corredor;
  readonly ceu: Tempo;
  fase: 'luzes' | 'correndo' | 'fim' = 'luzes'; luzes = 0; tempo = 0; eventos: Evento[] = [];
  /** Litros que uma volta gasta, em média. */ readonly porVolta: number; readonly passoDaMente = MENTE / 120;
  private espera = 0; private readonly apaga: number; private readonly gasto: number; private quadro = 0; private readonly acaso: () => number;
  private readonly amb: Ambiente = { ...AMBIENTE }; private bandeira = false; private agua = 0; private readonly soma = parado();

  constructor(readonly opcoes: Opcoes, pronta?: { pista: Pista; tracado: Tracado }) {
    this.pista = pronta?.pista ?? new Pista(circuito(opcoes.circuito)); this.tracado = pronta?.tracado ?? new Tracado(this.pista);
    this.acaso = sorteio(opcoes.semente); this.apaga = 5.4 + this.acaso() * 1.4;
    this.porVolta = LITROS_DA_CORRIDA / opcoes.voltas; this.gasto = this.porVolta / (this.tracado.tempoDeVolta * 1.08 * 0.66);
    this.ceu = new Tempo(opcoes.cena ?? (opcoes.clima ? sortearCena(opcoes.clima, opcoes.semente) : 'sol'), opcoes.semente, this.tracado.tempoDeVolta * 1.12 * opcoes.voltas);
    const meu = idDoCarro(opcoes.equipe, opcoes.piloto), ids = opcoes.rivais ? Array.from({ length: EQUIPES.length * 2 }, (_, i) => i) : [meu];
    const grid = [...ids].sort((a, b) => this.noGrid(b, meu) - this.noGrid(a, meu));
    this.carros = ids.map((id) => this.escalar(id, grid.indexOf(id)));
    this.eu = this.carros.find((c) => c.id === meu)!;
    this.ordenar();
  }
  /** O jogador larga em oitavo: há quem passar e quem segurar. */
  private noGrid(id: number, meu: number): number { const r = (x: number): number => donoDoCarro(x).piloto.ritmo; return id === meu ? 0.7751 : r(id); }
  private escalar(id: number, vaga: number): Corredor {
    const { piloto } = donoDoCarro(id), o = this.opcoes, meu = id === idDoCarro(o.equipe, o.piloto), lado = vaga % 2 ? -2.7 : 2.7;
    const q: Corredor = {
      id, equipe: Math.floor(id / 2), piloto, carro: novoCarro(), pneus: novosPneus(this.primeiro(meu && o.composto ? o.composto : this.acaso() < 0.5 ? 'macio' : 'medio', meu)),
      s: 0, lado, i: 0, volta: 0, marcos: 0, posicao: vaga + 1, estado: 'pista', pedido: null, servido: false, guiando: false, parada: null, paradas: 0, correu: false,
      punicao: 0, saidas: 0, foraDaPista: false, tempoDaVolta: 0, ultima: null, melhor: null, total: null, completou: 0, vacuo: 0, preso: 0, sorte: this.acaso(), anulada: false,
      fuga: 0, humor: 1, ladoInicial: lado, voltaDaParada: Math.max(1, Math.round(o.voltas * (0.3 + this.acaso() * 0.45))), mente: parado(),
    };
    q.carro.litros = !o.reabastece ? TANQUE : meu && o.litros ? limitar(o.litros, 5, TANQUE) : Math.max(this.porVolta * 1.4, LITROS_DA_CORRIDA * (0.44 + this.acaso() * 0.38));
    this.por(q, -8 - vaga * 8, lado, 0);
    return q;
  }
  /** Com a pista molhada na largada, todos saem de pneu de sulco. O jogador que escolheu mantém a escolha. */
  private primeiro(c: Composto, meu: boolean): Composto { return this.ceu.agua < 0.12 || (meu && this.opcoes.composto) ? c : pneuDaPista(this.ceu.agua); }
  /** Coloca um carro num ponto da pista. */
  por(q: Corredor, s: number, lado: number, v: number, desvio = 0): void {
    const m = this.pista.mundo(s, lado), c = q.carro;
    c.x = m.x; c.z = m.z; c.rumo = m.rumo + desvio; c.vx = v; c.vy = 0; c.giro = 0; q.preso = 0;
    const r = this.pista.projetar(c.x, c.z); q.s = r.s; q.i = r.i; q.lado = r.lado;
  }
  /** Distância corrida desde a largada. Quem corta o caminho não ganha volta. */
  distancia(q: Corredor): number { const L = this.pista.comprimento; return q.volta * L + (q.marcos === 0 && q.s > L / 2 ? q.s - L : q.s); }
  naVia(q: Corredor): boolean { const b = this.pista.box, d = this.pista.diferenca(q.s, 0); return d > b.muroIni && d < b.muroFim && q.lado * b.lado > Math.abs(b.muro); }
  pedirBox(p: Pedido): void { this.pedir(this.eu, p); }
  pedir(q: Corredor, p: Pedido): void { q.pedido = { ...p, litros: this.opcoes.reabastece ? Math.max(0, p.litros) : 0 }; q.servido = false; }
  cancelarBox(): void { if (!this.guiado(this.eu) && this.eu.estado === 'pista') this.eu.pedido = null; }
  /** Volta para o meio da pista, parado. */
  resgatar(q: Corredor): void { if (q.estado === 'pista' && this.fase === 'correndo' && !q.guiando && !this.naVia(q)) this.por(q, q.s, this.tracado.lado(q.s), 8); }
  /** O piloto automático dos boxes está com o volante? */
  guiado(q: Corredor): boolean {
    return q.guiando && q.estado === 'pista';
  }
  /** Só assume na boca da via, ou já dentro dela antes da vaga. Um pedido tardio espera a próxima volta. */
  private assumir(q: Corredor): void {
    const b = this.pista.box, d = this.pista.diferenca(q.s, 0);
    if (q.guiando) { if (!q.pedido || d < b.ini - 30 || d > b.fim) q.guiando = false; return; }
    if (!q.pedido || q.servido || (this.ehMeu(q) && !this.opcoes.ajudas.box)) return;
    q.guiando = (d > b.ini && d < b.ini + 70) || (this.naVia(q) && d < b.vaga(q.equipe) - 12);
  }
  private ehMeu(q: Corredor): boolean { return q === this.eu && !this.opcoes.robo; }
  private avisar(tipo: TipoDeEvento, quem: number, valor = 0): void { this.eventos.push({ tipo, quem, valor }); }
  private punir(q: Corredor, seg: number): void { if (this.opcoes.treino) { q.anulada = true; return; } q.punicao += seg; this.avisar('punicao', q.id, seg); }

  passar(meu: Comando, dt: number): void {
    this.eventos = [];
    if (this.fase === 'luzes') { this.largada(meu, dt); return; }
    this.tempo += dt; this.quadro++; this.ceu.passar(dt);
    for (const q of this.carros) this.mover(q, meu, dt);
    for (let a = 0; a < this.carros.length; a++) for (let b = a + 1; b < this.carros.length; b++) {
      const x = this.carros[a]!, y = this.carros[b]!;
      if (x.estado !== 'pista' || y.estado !== 'pista') continue;
      const f = baterEntreCarros(x.carro, y.carro);
      if (f > 1.2) { this.avisar('toque', x.id, f); this.avisar('toque', y.id, f); if (f > 9) { this.ferir(x, (f - 9) / 40); this.ferir(y, (f - 9) / 40); } }
    }
    if (this.quadro % 12 === 0) this.ordenar();
  }
  private largada(meu: Comando, dt: number): void {
    this.espera += dt;
    const n = Math.min(5, Math.floor(this.espera));
    if (n > this.luzes) { this.luzes = n; this.avisar('luz', -1, n); }
    if (!this.opcoes.ajudas.box && !this.opcoes.robo && meu.acelerar > 0.3 && this.espera > 1 && this.eu.punicao === 0) { this.avisar('queimou', this.eu.id); this.punir(this.eu, 5); }
    if (this.espera >= this.apaga) { this.fase = 'correndo'; this.luzes = 0; this.avisar('largou', -1); }
  }
  private ferir(q: Corredor, quanto: number): void { q.carro.dano = limitar(q.carro.dano + quanto * (this.ehMeu(q) && !this.opcoes.ajudas.freio ? 1 : 0.5), 0, 1); }

  private mover(q: Corredor, meu: Comando, dt: number): void {
    if (q.estado === 'fora') return;
    if (q.total === null) q.tempoDaVolta += dt;
    if (q.estado === 'box') { this.servir(q, dt); return; }
    this.assumir(q);
    const c = q.carro, p = this.pista, guiado = this.guiado(q), humano = this.ehMeu(q) && !guiado && q.total === null;
    if (!humano && (this.quadro + q.id) % MENTE === 0) { this.olharFrente(q); if (guiado) automatico(this, q, q.mente); else pensar(this, q, q.mente); }
    if (humano && (this.quadro + q.id) % MENTE === 0) { this.olharFrente(q); ajudar(this, q, q.mente); }
    const antes = q.lado, sAntes = q.s, equipe = EQUIPES[q.equipe]!.notas;
    this.piso(q); this.amb.potencia = 0.985 + 0.03 * equipe.velocidade; this.amb.aderencia *= 0.985 + 0.03 * equipe.curva;
    const ajuda = this.opcoes.ajudas.guia > 0 && Math.abs(c.vx) > 6 && !this.naVia(q) && !(q.pedido && p.box.dentro(p.diferenca(q.s, 0)));
    passarCarro(c, !humano ? q.mente : ajuda ? somarAjuda(meu, q.mente, this.opcoes.ajudas.guia, this.soma) : meu, this.amb, humano ? this.opcoes.ajudas : FACIL, dt, aderencia(q.pneus, 0, this.agua) * (1 - 0.12 * c.dano), aderencia(q.pneus, 1, this.agua));
    if (!this.opcoes.treino) c.litros = Math.max(0, c.litros - c.gastou * this.gasto * dt);
    if (this.opcoes.treino) q.pneus.calor = 0.6; else if (this.quadro % 6 === q.id % 6 && c.vx > 3) desgastar(q.pneus, c.vx * dt * 6, c.usoFrente, c.usoTras, c.gLado / 3, p.comprimento * this.opcoes.voltas * (0.93 + 0.14 * equipe.pneus), c.escorrega, this.agua, this.ceu.nuvem);
    const r = p.projetar(c.x, c.z, q.i); q.s = r.s; q.i = r.i; q.lado = r.lado;
    this.muros(q, antes); this.limites(q); this.contar(q, sAntes); this.boxes(q, guiado);
    // Sem combustível já na via, os mecânicos empurram até a vaga.
    if (c.litros <= 0 && q.guiando && !q.servido && q.estado === 'pista' && c.vx < 2.5 && p.diferenca(q.s, 0) < p.box.vaga(q.equipe) - 1) c.vx = 2.5;
    else if (c.litros <= 0 && c.vx < (this.naVia(q) ? 0.2 : 4) && q.estado === 'pista') { q.estado = 'fora'; this.avisar('seco', q.id); if (q === this.eu) this.fase = 'fim'; }
    // Carro do computador preso ou virado volta para a pista.
    if (!humano) { q.preso = c.vx < 2 && !guiado && this.tempo > 4 ? q.preso + dt : 0; if (q.preso > 2.5) this.por(q, q.s, this.tracado.lado(q.s), 10); }
  }
  private olharFrente(q: Corredor): void {
    q.vacuo = 0;
    for (const o of this.carros) { if (o === q || o.estado !== 'pista') continue; const f = this.pista.diferenca(o.s, q.s); if (f > 4 && f < 48 && Math.abs(o.lado - q.lado) < 2.2 && o.carro.vx > 30) q.vacuo = Math.max(q.vacuo, 1 - f / 48); }
    if (this.quadro % 480 < MENTE) q.humor = 1 - this.acaso() * 0.035 * q.piloto.erro - (this.acaso() < q.piloto.erro * 0.04 ? 0.05 : 0);
  }
  private piso(q: Corredor): void {
    const p = this.pista, fora = Math.abs(q.lado) - p.largura / 2, a = this.amb, d = p.diferenca(q.s, 0), b = p.box, i = q.i;
    a.vacuo = q.vacuo; a.ladeira = ((p.y[(i + 1) % p.n]! - p.y[(i + p.n - 1) % p.n]!) / (2 * p.passo)) * Math.cos(q.carro.rumo - p.rumo[i]!);
    const via = b.dentro(d) && q.lado * b.lado > 0 && Math.abs(q.lado) < Math.abs(b.desvio(d)) + 8;
    const w = this.agua = this.ceu.agua === 0 ? 0 : this.ceu.aguaEm(Math.abs(q.lado - this.tracado.lado(q.s)));
    if (fora < 0.2 || via) { a.aderencia = 1; a.arrasto = 0.012 + 0.012 * w; } else if (fora < 1.4) { a.aderencia = 0.95 - 0.25 * w; a.arrasto = 0.03; } else { a.aderencia = 0.52 - 0.14 * w; a.arrasto = 0.22; }
  }
  private muros(q: Corredor, antes: number): void {
    const p = this.pista, c = q.carro, d = p.diferenca(q.s, 0), b = p.box, e = p.rumo[q.i]!, ex = Math.cos(e), ez = -Math.sin(e);
    const lado = q.lado >= 0 ? 1 : -1, passou = Math.abs(q.lado) - (p.muroEm(d, lado) - FOLGA);
    let forca = 0;
    if (passou > 0) { forca = baterNoMuro(c, -lado * ex, -lado * ez, passou); q.lado -= lado * passou; }
    // Muro entre a pista e os boxes: cada um fica do lado em que já estava.
    if (d > b.muroIni && d < b.muroFim) {
      const m = Math.abs(b.muro), eu = q.lado * b.lado, veio = antes * b.lado, dentro = veio > m, perto = dentro ? m + FOLGA - eu : eu - (m - FOLGA);
      if (perto > 0) { const s = (dentro ? 1 : -1) * b.lado; forca = Math.max(forca, baterNoMuro(c, s * ex, s * ez, perto)); q.lado += s * perto; }
    }
    if (forca > 1.5) { this.avisar('batida', q.id, forca); if (forca > 5) this.ferir(q, (forca - 5) / 45); }
  }
  private limites(q: Corredor): void {
    const fora = Math.abs(q.lado) - this.pista.largura / 2, d = this.pista.diferenca(q.s, 0), b = this.pista.box;
    if (q !== this.eu || this.opcoes.robo || q.total !== null || (b.dentro(d) && q.lado * b.lado > 0)) return;
    if (fora < 0) q.foraDaPista = false;
    else if (fora > 1 && !q.foraDaPista) { q.foraDaPista = true; q.saidas++; this.avisar('limite', q.id, q.saidas); if (q.saidas >= 3 || this.opcoes.treino) this.punir(q, 5); }
  }
  private contar(q: Corredor, antes: number): void {
    const L = this.pista.comprimento;
    if (q.marcos < 3 && Math.abs(q.s - (L * (q.marcos + 1)) / 4) < L / 10) q.marcos++;
    if (!(antes > L * 0.75 && q.s < L * 0.25)) return;
    if (q.marcos < 3) { if (q.volta === 0 && !q.correu) { q.correu = true; q.tempoDaVolta = 0; q.anulada = false; } return; }
    q.marcos = 0; q.volta++;
    if (q.total !== null) return;
    q.ultima = q.tempoDaVolta; q.tempoDaVolta = 0;
    this.avisar('volta', q.id, q.ultima);
    const vale = !q.anulada; q.anulada = false;
    if (vale && (q.melhor === null || q.ultima < q.melhor)) { if (this.carros.every((o) => o.melhor === null || o.melhor > q.ultima!)) this.avisar('melhor', q.id, q.ultima); q.melhor = q.ultima; }
    if (this.opcoes.treino) return;
    if (q.volta === this.opcoes.voltas - 1) this.avisar('ultima', q.id);
    if (q.volta >= this.opcoes.voltas || this.bandeira) {
      this.bandeira = true; this.ordenar(); q.total = this.tempo + q.punicao; q.completou = q.volta; this.avisar('chegou', q.id, q.posicao);
      if (q === this.eu) this.fase = 'fim';
    }
  }
  private boxes(q: Corredor, guiado: boolean): void {
    const p = this.pista, b = p.box, d = p.diferenca(q.s, 0), c = q.carro, via = this.naVia(q);
    if (via && !guiado && d > b.limiteIni && d < b.limiteFim && c.vx > LIMITE_DA_VIA + 1.2 && this.ehMeu(q) && !q.foraDaPista) { q.foraDaPista = true; this.avisar('excesso', q.id, c.vx * 3.6); this.punir(q, 5); }
    const torto = Math.abs(d - b.vaga(q.equipe)), meio = Math.abs(q.lado - b.afastado);
    if (via && !q.servido && torto < (guiado ? (d > b.vaga(q.equipe) ? 4 : 0.7) : 4) && meio < 7 && c.vx < (guiado ? 1.2 : 0.6)) {
      q.pedido ??= { composto: q.pneus.composto, litros: 0, asa: c.dano > 0.1 };
      if (guiado) this.por(q, b.vaga(q.equipe), b.afastado + b.lado * RECUO_DA_VAGA, 0);
      c.vx = 0; c.vy = 0; c.giro = 0; q.estado = 'box'; q.parada = novaParada(q.pedido, c.litros, limitar(this.acaso() * 0.6 + (1 - EQUIPES[q.equipe]!.notas.boxes), 0, 1), guiado ? 0 : Math.max(0, torto - 0.6) * 0.5);
      this.avisar('parou', q.id);
    }
    if (q.servido && d >= b.fim - 4 && d < b.fim + 60) { q.servido = false; q.pedido = null; q.guiando = false; this.avisar('voltou', q.id); }
  }
  private servir(q: Corredor, dt: number): void {
    const p = q.parada!, antes = p.colocados; passarParada(p, dt); q.carro.litros += p.colocados - antes;
    if (!p.livre) return;
    // Não solta o carro na frente de quem passa pela via.
    if (this.carros.some((o) => { const f = this.pista.diferenca(q.s, o.s); return o !== q && o.estado === 'pista' && this.naVia(o) && f > -5 && f < 16 && o.carro.vx > 3; })) return;
    if (p.pedido.composto) q.pneus = { ...novosPneus(p.pedido.composto), calor: 0.45 };
    if (p.pedido.asa) q.carro.dano = 0;
    q.paradas++; q.servido = true; q.estado = 'pista'; q.parada = null; q.carro.marcha = 1; this.avisar('liberado', q.id, p.t);
  }
  private ordenar(): void {
    const ordem = [...this.carros].sort((a, b) => Number(a.estado === 'fora') - Number(b.estado === 'fora') || (a.total !== null || b.total !== null ? this.voltasFinais(b) - this.voltasFinais(a) || (a.total ?? Infinity) - (b.total ?? Infinity) : 0) || this.distancia(b) - this.distancia(a));
    ordem.forEach((q, i) => { q.posicao = i + 1; });
  }
  /** Depois da bandeirada, cada um só termina a volta em que está. */
  private voltasFinais(q: Corredor): number { return q.total !== null ? q.completou : this.bandeira ? Math.min(this.opcoes.voltas, q.volta + 1) : this.opcoes.voltas; }
  /** Ordem final. Quem ainda corria recebe o tempo projetado pelo próprio ritmo. */
  classificacao(): readonly Resultado[] {
    return this.carros.map((q) => {
      const voltas = this.voltasFinais(q), fim = voltas * this.pista.comprimento, feito = this.distancia(q), ritmo = Math.max(20, feito / Math.max(1, this.tempo));
      const total = q.estado === 'fora' ? null : q.total ?? this.tempo + Math.max(0, fim - feito) / ritmo + q.punicao;
      return { id: q.id, total, melhor: q.melhor, paradas: q.paradas, punicao: q.punicao, volta: q.estado === 'fora' ? q.volta : voltas };
    }).sort((a, b) => Number(a.total === null) - Number(b.total === null) || b.volta - a.volta || (a.total ?? Infinity) - (b.total ?? Infinity));
  }
}
