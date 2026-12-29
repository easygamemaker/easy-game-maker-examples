/**
 * Decide que movimento cada atleta mostra e onde a bola aparece na mão.
 * Hot path: mutates in place for per-frame speed.
 */
import { Quaternion, Vector3, type Object3D, type SkinnedMesh } from 'three';
import { O } from './comum.ts';
import { Cravada } from './cravada.ts';
import { Esqueleto, type Passada } from './esqueleto.ts';
import { copiar, criarPose, espelhar, misturar, type Clipe, type Movimentos, type Pose } from './movimentos.ts';
import { maoDo, noAr, quandoSolta, saltito, subida, tempoNaCaptura, type Gesto } from '../jogo/gestos.ts';
import { BOLA_R, GRAVIDADE, giroCurto, limitar, suave } from '../jogo/quadra.ts';

export interface Situacao {
  x: number; z: number; rumo: number;
  /** Velocidade no mundo, em metros por segundo. */
  vx: number; vz: number;
  gesto: Gesto | null; comBola: boolean; marcando: boolean;
  /** Bola a caminho deste atleta: ele estende as mãos. */
  receber: Vector3 | null;
  /** Quanto o aro cedeu com o peso, em metros. */
  desce: number;
}

const TRONCO = ['coluna2', 'coluna3', 'pescoco', 'cabeca', 'ombroE', 'bracoE', 'antebracoE', 'maoE', 'ombroD', 'bracoD', 'antebracoD', 'maoD'].map((n) => O[n]!);
const FRENTE = { livre: ['dribleAndar', 'trote', 'correr', 'disparar'], bola: ['dribleAndar', 'dribleCorrer', 'dribleDisparar'] } as const;
/** Segundos da passagem entre um movimento e outro. */
const PASSAGEM = 0.13, PASSAGEM_GESTO = 0.13, PASSAGEM_LEVANTAR = 0.36, PASSAGEM_GIRO = 0.24;

export class Animador {
  readonly esq: Esqueleto;
  private readonly crava: Cravada;
  /** Já estava com a bola no quadro anterior. */
  private tinha = false;
  /** Centro da bola, no mundo, quando ela está com este atleta. */
  readonly bola = new Vector3();
  private readonly pose = criarPose();
  private readonly a = criarPose();
  private readonly b = criarPose();
  private readonly antiga = criarPose();
  private readonly ultima = criarPose();
  private restante = 0;
  private total = 1;
  private fase = 0;
  private setor: 'frente' | 'lado' | 'recuo' = 'frente';
  private parado = true;
  private tronco = 0;
  /** Tamanho da passada em relação à captura. */
  private passada = 1;
  private readonly passo: Passada = { x: 0, z: 1, k: 1 };
  private readonly lado = new Quaternion();
  private relogio = Math.random() * 3;
  chaveAtual = '';
  private gestoAtual: Gesto | null = null;
  private sobe = 0;
  private quique: { de: Vector3; t: number; dur: number } | null = null;
  private maos = 0;
  private vem = 0;

  constructor(readonly corpo: Object3D, malha: SkinnedMesh, private readonly mov: Movimentos) { this.esq = new Esqueleto(corpo, malha); this.crava = new Cravada(this.esq); }

  passar(s: Situacao, dt: number): void {
    const g = s.gesto;
    if (g !== this.gestoAtual) { this.trocar(g?.nome === 'levantar' ? PASSAGEM_LEVANTAR : g?.nome === 'giro' ? PASSAGEM_GIRO : g ? PASSAGEM_GESTO : PASSAGEM + 0.05); this.gestoAtual = g; if (s.comBola && this.tinha) { this.quique = null; this.vem = 1; } }
    this.tinha = s.comBola;
    let drible: Clipe | null = null, faseDrible = 0;
    if (g && !g.andando) { this.mov.ler(g.nome, tempoNaCaptura(g), this.pose); this.sobe = subida(g) + saltito(g); }
    else {
      this.sobe *= Math.max(0, 1 - dt * 14);
      const r = this.andar(s, dt);
      if (g) { this.mov.ler(g.nome, tempoNaCaptura(g), this.a); misturar(this.pose, this.a, this.a, 0, TRONCO); }
      else if (s.comBola) { drible = r.clipe; faseDrible = r.fase; }
    }
    if (this.restante > 0) {
      this.restante = Math.max(0, this.restante - dt);
      const f = 1 - suave(this.restante / this.total), g = this.pose.g;
      // O giro do corpo escolhe um lado no começo da passagem e fica nele; senão, num rodopio, ele inverteria no meio.
      r0.fromArray(this.antiga.g, 0); r1.set(g[0]!, g[1]!, g[2]!, g[3]!);
      if (r1.dot(this.lado) < 0) r1.set(-r1.x, -r1.y, -r1.z, -r1.w);
      this.lado.copy(r1);
      misturar(this.pose, this.antiga, this.pose, f);
      const cos = limitar(r0.dot(r1), -1, 1), ang = Math.acos(cos), sen = Math.sin(ang);
      if (sen > 1e-3) { const a = Math.sin((1 - f) * ang) / sen, b = Math.sin(f * ang) / sen; r2.set(r0.x * a + r1.x * b, r0.y * a + r1.y * b, r0.z * a + r1.z * b, r0.w * a + r1.w * b).normalize().toArray(g, 0); }
    }
    const enterra = g?.tipo === 'enterrada' ? g : null;
    if (enterra) this.crava.posar(this.pose, enterra);
    copiar(this.pose, this.ultima);
    this.corpo.position.set(s.x, 0, s.z); this.corpo.rotation.y = s.rumo;
    this.esq.vestir(this.pose, this.sobe);
    const v = Math.hypot(s.vx, s.vz), anda = !this.parado && (!g || g.andando) && v > 0.1, voa = !!g && !g.andando && (noAr(g) || saltito(g) > 0);
    this.crava.peso = 0;
    if (anda) { this.passo.x = s.vx / v; this.passo.z = s.vz / v; }
    this.passo.k += ((anda ? this.passada : 1) - this.passo.k) * Math.min(1, dt * 14);
    this.esq.firmarPes(this.pose, dt, this.passo, voa);
    this.estender(s.receber, dt);
    // Por último: a bola segue a mão já no lugar final.
    p6.copy(this.bola);
    if (s.comBola) this.levarBola(s, drible, faseDrible, dt); else { this.quique = null; this.vem = 0; }
    // Gesto começado no meio do quique: a bola sobe até a mão em vez de aparecer nela.
    if (enterra) { this.crava.agarrar(enterra, this.bola, s.desce); if (s.comBola && this.crava.peso > 0) this.bola.copy(this.crava.bola); }
    if (this.vem > 0) { this.vem = Math.max(0, this.vem - dt / 0.2); this.bola.lerp(p6, this.vem * 0.85); }
  }

  /** Esferas da cabeça e dos antebraços, para a rede. */
  volumes(): Array<{ x: number; y: number; z: number; r: number }> {
    const o = this.esq.ossos, c = o[O['cabeca']!]!.getWorldPosition(p1);
    return [{ x: c.x, y: c.y + 0.1, z: c.z, r: 0.12 }, ...(['E', 'D'] as const).map((l) => { const m = o[O[`mao${l}`]!]!.getWorldPosition(p2); return { x: m.x, y: m.y, z: m.z, r: 0.05 }; })];
  }

  /** Congela a pose atual e passa dela para a próxima. */
  private trocar(segundos: number): void { copiar(this.ultima, this.antiga); this.lado.fromArray(this.antiga.g, 0); this.restante = this.total = segundos; }

  /** Pernas e tronco da locomoção. Escolhe a captura mais próxima da direção e corrige o resto no quadril e na passada. */
  private andar(s: Situacao, dt: number): { clipe: Clipe; fase: number } {
    const c = Math.cos(s.rumo), sen = Math.sin(s.rumo), perna = this.esq.perna, bola = s.comBola;
    const lat = (s.vx * c - s.vz * sen) / perna, fre = (s.vx * sen + s.vz * c) / perna, v = Math.hypot(lat, fre);
    this.relogio += dt;
    if (v < (this.parado ? 0.5 : 0.3)) {
      const nome = bola ? 'dribleParado' : s.marcando ? 'guarda' : 'parado', p = this.mov.clipe(nome);
      this.parado = true; this.escolher(nome);
      this.mov.ler(nome, this.relogio, this.pose);
      return { clipe: p, fase: (this.relogio / p.dur) % 1 };
    }
    this.parado = false;
    const vai = Math.atan2(lat, fre), abre = Math.abs(vai), folga = 0.16;
    // Setores com folga, para a direção no limite não ficar trocando de movimento.
    if (bola) this.setor = 'frente';
    else if (this.setor === 'frente' ? abre > 0.95 + folga : abre > 0.95) this.setor = (this.setor === 'recuo' ? abre > 2.35 - folga : abre > 2.35) ? 'recuo' : 'lado';
    else this.setor = 'frente';
    if (this.setor === 'lado') return this.ciclo('lado', vai > 0, v, vai, dt);
    if (this.setor === 'recuo') return this.ciclo('recuo', false, v, vai, dt);
    // Para a frente: mistura os dois movimentos de velocidade vizinha, com os passos em sincronia.
    const nomes = FRENTE[bola ? 'bola' : 'livre'], ks = nomes.map((n) => this.mov.clipe(n)), vs = ks.map((k) => k.vel![1]);
    let i = 0;
    while (i < vs.length - 2 && v > vs[i + 1]!) i++;
    const f = limitar((v - vs[i]!) / (vs[i + 1]! - vs[i]!), 0, 1);
    if (bola) this.tronco = f > 0.5 + (this.tronco > i ? -0.12 : 0.12) ? i + 1 : i;
    this.escolher(bola ? nomes[this.tronco]! : 'frente');
    const dur = ks[i]!.dur * (1 - f) + ks[i + 1]!.dur * f, propria = vs[i]! * (1 - f) + vs[i + 1]! * f;
    this.girarFase(dur, v / propria, dt);
    this.mov.ler(nomes[i]!, this.fase * ks[i]!.dur, this.a);
    this.mov.ler(nomes[i + 1]!, this.fase * ks[i + 1]!.dur, this.b);
    misturar(this.pose, this.a, this.b, f);
    this.torcer(limitar(vai, -1.05, 1.05));
    if (bola) {
      // Dois dribles diferentes não se misturam: o tronco segue só o movimento dominante.
      const dono = this.tronco > i ? this.b : this.a;
      misturar(this.pose, dono, dono, 0, TRONCO);
      return { clipe: ks[this.tronco]!, fase: this.fase };
    }
    // Andando sem bola, as pernas vêm do drible lento e os braços do trote.
    if (i === 0) { this.mov.ler('trote', this.fase * this.mov.clipe('trote').dur, this.a); misturar(this.pose, this.a, this.a, 0, TRONCO); }
    return { clipe: ks[i]!, fase: this.fase };
  }

  /** Um ciclo só, espelhado se preciso, com o quadril virado para a direção exata. */
  private ciclo(nome: 'lado' | 'recuo', vira: boolean, v: number, vai: number, dt: number): { clipe: Clipe; fase: number } {
    const k = this.mov.clipe(nome), propria = Math.hypot(...k.vel!), dele = Math.atan2(vira ? -k.vel![0] : k.vel![0], k.vel![1]);
    this.escolher(vira ? `${nome}-` : nome);
    this.girarFase(k.dur, v / propria, dt);
    this.mov.ler(nome, this.fase * k.dur, this.pose);
    if (vira) espelhar(this.pose);
    this.torcer(limitar(giroCurto(dele, vai), -0.8, 0.8));
    return { clipe: k, fase: this.fase };
  }

  /** Vira o quadril e as pernas para a direção do movimento; o tronco continua olhando para a frente. */
  private torcer(quer: number): void {
    const g = this.pose.g, h = this.pose.h;
    r0.set(g[0]!, g[1]!, g[2]!, g[3]!); r1.set(g[4]!, g[5]!, g[6]!, g[7]!).premultiply(r0);
    r0.premultiply(r2.setFromAxisAngle(CIMA, quer)); r1.premultiply(r2.setFromAxisAngle(CIMA, quer * 0.22)).premultiply(r3.copy(r0).invert());
    r0.toArray(g, 0); r1.toArray(g, 4);
    const x = h[0]!, z = h[2]!, c = Math.cos(quer), s = Math.sin(quer);
    h[0] = x * c + z * s; h[2] = z * c - x * s;
  }

  /** Divide a velocidade entre o ritmo das passadas e o tamanho delas. */
  private girarFase(dur: number, razao: number, dt: number): void {
    const ritmo = limitar(Math.sqrt(razao), 0.72, 1.45);
    this.passada = limitar(razao / ritmo, 0.3, 1.4);
    this.fase = (this.fase + (dt / dur) * ritmo) % 1;
  }
  private escolher(chave: string): void { if (chave !== this.chaveAtual) { if (this.chaveAtual) this.trocar(PASSAGEM); this.chaveAtual = chave; } }

  // --- Bola na mão ------------------------------------------------------------------------

  private levarBola(s: Situacao, drible: Clipe | null, fase: number, dt: number): void {
    if (!drible) {
      const g = s.gesto!, m = maoDo(g.nome);
      if (m !== 'DE' || g.tipo === 'drible') {
        this.esq.palma('D', BOLA_R, this.bola);
        // Na bandeja a bola passa da direita para a esquerda durante a passada.
        if (m === 'E') this.bola.lerp(this.esq.palma('E', BOLA_R, p1), g.tipo === 'toco' ? 1 : suave((g.t - 0.05) / 0.4));
        return;
      }
      // Duas mãos: a bola vai da palma direita para o meio das duas conforme elas se juntam.
      this.esq.palma('E', BOLA_R * 0.9, p1); this.esq.palma('D', BOLA_R * 0.9, p2);
      const juntas = suave(limitar((0.62 - p1.distanceTo(p2)) / 0.3, 0, 1)), falta = quandoSolta(g) - g.t;
      this.bola.copy(p2).lerp(p1, juntas * 0.5);
      this.encostar('E', juntas * limitar(falta / 0.12, 0, 1)); this.encostar('D', 1);
      return;
    }
    const solta = drible.solta ?? 0.5, livre = drible.livre ?? 0.28, desde = ((fase - solta + 1) % 1) * drible.dur;
    this.esq.palma('D', BOLA_R, p1);
    if (!this.quique && desde < dt * 1.6) this.quique = { de: p1.clone(), t: desde, dur: livre };
    const q = this.quique;
    if (!q) { this.bola.copy(p1); return; }
    q.t += dt;
    if (q.t >= q.dur) { this.quique = null; this.bola.copy(p1); return; }
    const u = q.t / q.dur, meio = q.dur * 0.48;
    this.bola.x = q.de.x + (p1.x - q.de.x) * u; this.bola.z = q.de.z + (p1.z - q.de.z) * u;
    // Desce empurrada pela mão, toca o chão e sobe perdendo velocidade.
    if (q.t < meio) { const v = (q.de.y - BOLA_R) / meio - (GRAVIDADE * meio) / 2; this.bola.y = q.de.y - v * q.t - (GRAVIDADE * q.t * q.t) / 2; }
    else { const t = q.t - meio, sobe = q.dur - meio, v = (p1.y - BOLA_R) / sobe + (GRAVIDADE * sobe) / 2; this.bola.y = BOLA_R + v * t - (GRAVIDADE * t * t) / 2; }
  }

  /** Leva a palma até a superfície da bola. */
  private encostar(lado: 'E' | 'D', peso: number): void {
    this.esq.palma(lado, 0, p3);
    p4.copy(p3).sub(this.bola);
    const d = p4.length();
    if (d < 1e-4 || peso <= 0) return;
    this.esq.ossos[O[`mao${lado}`]!]!.getWorldPosition(p5).addScaledVector(p4, (BOLA_R - d) / d);
    this.esq.alcancar(`braco${lado}`, `antebraco${lado}`, `mao${lado}`, p5, peso);
  }

  private estender(alvo: Vector3 | null, dt: number): void {
    this.maos = limitar(this.maos + (alvo ? dt / 0.16 : -dt / 0.14), 0, 1);
    if (alvo) this.pegando.copy(alvo);
    if (this.maos <= 0) return;
    for (const lado of ['E', 'D'] as const) {
      // Os braços vão até onde alcançam, na direção da bola, na altura do peito.
      this.esq.ossos[O[`braco${lado}`]!]!.getWorldPosition(p3);
      p4.copy(this.pegando).sub(p3);
      p4.setLength(Math.min(p4.length(), this.esq.perna * 0.52)).add(p3);
      this.esq.alcancar(`braco${lado}`, `antebraco${lado}`, `mao${lado}`, p4, suave(this.maos) * 0.85);
    }
  }
  private readonly pegando = new Vector3();
}

const CIMA = new Vector3(0, 1, 0), r0 = new Quaternion(), r1 = new Quaternion(), r2 = new Quaternion(), r3 = new Quaternion();
const p1 = new Vector3(), p2 = new Vector3(), p3 = new Vector3(), p4 = new Vector3(), p5 = new Vector3(), p6 = new Vector3();
export type { Pose };
