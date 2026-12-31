/**
 * Decide que movimento cada atleta mostra: corrida, gesto, chuteira na bola e mãos na bola.
 * Hot path: mutates in place for per-frame speed.
 */
import { Quaternion, Vector3, type Object3D, type SkinnedMesh } from 'three';
import { BOLA } from '../jogo/bola.ts';
import { giroCurto, limitar, suave } from '../jogo/campo.ts';
import { MOLDES, tempoNaCaptura, type Gesto } from '../jogo/gestos.ts';
import { O } from './comum.ts';
import { Esqueleto, type Passada } from './esqueleto.ts';
import { copiar, criarPose, espelhar, misturar, type Movimentos } from './movimentos.ts';

export interface Situacao {
  x: number; z: number; rumo: number; vx: number; vz: number;
  gesto: Gesto | null; marcando: boolean; goleiro: boolean;
  /** Tem a bola nas mãos. */
  segura: boolean;
  /** Bola no pé: segundos até o próximo toque e desde o último. */
  toque: { falta: number; desde: number } | null;
  bola: Readonly<Vector3>;
}
/** `cheio` prende os pés no gramado; os distantes dispensam a conta. */
export type Zelo = 'cheio' | 'leve';

const FRENTE = ['trote', 'correr', 'disparar'] as const;
/** Segundos da passagem entre um movimento e outro. */
const PASSAGEM = 0.14, ENTRA = 0.1, SAI = 0.22, LEVANTA = 0.34;
const NO_CHAO = new Set(['mergulhoE', 'mergulhoD', 'mergulhoBaixo', 'carrinho', 'atropelado', 'derrubado', 'defesaBaixa']);
const TIPOS_DEITADOS = (g: Gesto): boolean => NO_CHAO.has(MOLDES[g.nome].clipe);
type Setor = 'frente' | 'esquerda' | 'direita' | 'recuo';

export class Animador {
  readonly esq: Esqueleto;
  /** Centro da bola no mundo quando ela está presa nas mãos deste atleta. */
  readonly presa = new Vector3();
  chaveAtual = '';
  private readonly pose = criarPose(); private readonly a = criarPose(); private readonly b = criarPose();
  private readonly antiga = criarPose(); private readonly ultima = criarPose();
  private restante = 0; private total = 1; private fase = 0; private passada = 1; private maos = 0;
  private setor: Setor = 'frente'; private parado = true; private gestoAtual: Gesto | null = null;
  private relogio: number;
  private readonly passo: Passada = { x: 0, z: 1, k: 1 };
  private readonly lado = new Quaternion();

  /** Fração da passada em que cada pé está mais à frente: é quando ele pode tocar na bola. */
  private readonly passos: readonly [number, number];
  constructor(readonly corpo: Object3D, malha: SkinnedMesh, private readonly mov: Movimentos, semente = 0) { this.esq = new Esqueleto(corpo, malha); this.relogio = semente * 0.37; this.fase = (semente * 0.31) % 1;
    const c = mov.clipe('correr'), melhor = [-9, -9], onde: [number, number] = [0, 0.5];
    for (let i = 0; i < 40; i++) { mov.ler('correr', (i / 40) * c.dur, this.a); this.esq.vestir(this.a); (['dedosE', 'dedosD'] as const).forEach((n, k) => { const z = corpo.worldToLocal(this.esq.ossos[O[n]!]!.getWorldPosition(p1)).z; if (z > melhor[k]!) { melhor[k] = z; onde[k] = i / 40; } }); }
    this.passos = onde;
  }

  /** Esquece de onde vinha: usado nos cortes de cena. */
  cortar(): void { this.restante = 0; this.chaveAtual = ''; this.gestoAtual = null; for (const t of this.esq.travas) Object.assign(t, { ativa: 0, preso: false, passo: 0 }); this.cortado = true; }
  private cortado = true;

  passar(s: Situacao, dt: number, zelo: Zelo): void {
    const g = s.gesto;
    if (g !== this.gestoAtual) { const antes = this.gestoAtual; if (!this.cortado) this.trocar(g ? ENTRA : antes && TIPOS_DEITADOS(antes) ? LEVANTA : SAI); this.gestoAtual = g; this.chaveAtual = ''; }
    let sobe = 0, voa = false, gira = 0;
    if (g) {
      const t = tempoNaCaptura(g), c = this.mov.clipe(MOLDES[g.nome].clipe); this.mov.ler(c.nome, t, this.pose); if (g.espelha) espelhar(this.pose);
      const u = (g.t - g.chave) / 0.3; sobe = u < 1 && u > -1 ? g.sobe * (1 - u * u) : 0; voa = (!!c.ar && t > c.ar[0] && t < c.ar[2]) || sobe > 0.03;
      if (g.nome === 'roleta') gira = Math.PI * 2 * suave(g.t / g.dur) * (g.espelha ? -1 : 1);
    } else { this.falta = s.toque?.falta ?? 0; this.andar(s, dt); }
    if (this.restante > 0) this.mesclar(dt);
    this.cortado = false; copiar(this.pose, this.ultima);
    this.corpo.position.set(s.x, 0, s.z); this.corpo.rotation.y = s.rumo + gira;
    this.esq.vestir(this.pose, sobe);
    const v = Math.hypot(s.vx, s.vz), anda = !this.parado && !g && v > 0.1, deita = !!g && TIPOS_DEITADOS(g);
    if (anda) { this.passo.x = s.vx / v; this.passo.z = s.vz / v; }
    this.passo.k += ((anda ? this.passada : 1) - this.passo.k) * Math.min(1, dt * 14);
    if (zelo === 'cheio') this.esq.firmarPes(this.pose, dt, this.passo, voa || deita || gira !== 0);
    if (deita || (this.restante > 0 && this.total === LEVANTA)) { this.esq.deitar(); this.esq.erguerPes(); }
    if (zelo === 'cheio') { if (g?.alvo && MOLDES[g.nome].tipo === 'bola' && g.nome !== 'cabeceio') this.baterNaBola(g, s.bola); else if (!g && s.toque) this.tocarNaBola(s, s.toque); }
    this.usarMaos(s, g, dt);
  }

  /** Congela a pose atual e passa dela para a próxima. */
  private trocar(segundos: number): void { copiar(this.ultima, this.antiga); this.lado.fromArray(this.antiga.g, 0); this.restante = this.total = segundos; }
  private mesclar(dt: number): void {
    this.restante = Math.max(0, this.restante - dt);
    const f = 1 - suave(this.restante / this.total), g = this.pose.g;
    // O giro do corpo escolhe um lado no começo e fica nele; senão, num rodopio, inverteria no meio.
    r0.fromArray(this.antiga.g, 0); r1.set(g[0]!, g[1]!, g[2]!, g[3]!); if (r1.dot(this.lado) < 0) r1.set(-r1.x, -r1.y, -r1.z, -r1.w); this.lado.copy(r1);
    misturar(this.pose, this.antiga, this.pose, f);
    const ang = Math.acos(limitar(r0.dot(r1), -1, 1)), sen = Math.sin(ang);
    if (sen > 1e-3) { const a = Math.sin((1 - f) * ang) / sen, b = Math.sin(f * ang) / sen; r2.set(r0.x * a + r1.x * b, r0.y * a + r1.y * b, r0.z * a + r1.z * b, r0.w * a + r1.w * b).normalize().toArray(g, 0); }
  }

  /** Escolhe a captura mais próxima da direção e corrige o resto no quadril e na passada. */
  private andar(s: Situacao, dt: number): void {
    const c = Math.cos(s.rumo), sen = Math.sin(s.rumo), perna = this.esq.perna, lat = (s.vx * c - s.vz * sen) / perna, fre = (s.vx * sen + s.vz * c) / perna, v = Math.hypot(lat, fre);
    this.relogio += dt;
    if (v < (this.parado ? 0.5 : 0.3)) { const nome = s.goleiro && !s.segura ? 'goleiroParado' : s.marcando ? 'guarda' : 'parado'; this.parado = true; this.escolher(nome); this.mov.ler(nome, this.relogio, this.pose); return; }
    this.parado = false;
    const vai = Math.atan2(lat, fre), abre = Math.abs(vai), folga = 0.16, limite = this.setor === 'frente' ? 0.95 + folga : 0.95;
    this.setor = abre <= limite ? 'frente' : abre > (this.setor === 'recuo' ? 2.3 - folga : 2.3) ? 'recuo' : vai > 0 ? 'esquerda' : 'direita';
    if (this.setor !== 'frente') { this.ciclo(this.setor === 'recuo' ? 'trotaTras' : this.setor === 'esquerda' ? 'trotaE' : 'trotaD', v, vai, dt); return; }
    // Para a frente: mistura os dois movimentos de velocidade vizinha, com os passos em sincronia.
    const ks = FRENTE.map((n) => this.mov.clipe(n)), vs = ks.map((k) => k.vel![1]), i = v > vs[1]! ? 1 : 0, f = limitar((v - vs[i]!) / (vs[i + 1]! - vs[i]!), 0, 1);
    this.escolher('frente'); this.girarFase(ks[i]!.dur * (1 - f) + ks[i + 1]!.dur * f, v / (vs[i]! * (1 - f) + vs[i + 1]! * f), dt);
    this.mov.ler(FRENTE[i]!, this.fase * ks[i]!.dur, this.a); this.mov.ler(FRENTE[i + 1]!, this.fase * ks[i + 1]!.dur, this.b); misturar(this.pose, this.a, this.b, f);
    this.torcer(limitar(vai, -1.05, 1.05));
    // Devagar, a pose do trote se mistura com a de quem está em pé.
    if (v < 1.6) { this.mov.ler(s.marcando ? 'guarda' : 'parado', this.relogio, this.a); misturar(this.pose, this.a, this.pose, suave(0.35 + v / 2.4)); }
  }
  private ciclo(nome: 'trotaTras' | 'trotaE' | 'trotaD', v: number, vai: number, dt: number): void {
    const k = this.mov.clipe(nome), propria = Math.hypot(...k.vel!), dele = Math.atan2(k.vel![0], k.vel![1]);
    this.escolher(nome); this.girarFase(k.dur, v / propria, dt); this.mov.ler(nome, this.fase * k.dur, this.pose); this.torcer(limitar(giroCurto(dele, vai), -0.8, 0.8));
  }
  /** Vira o quadril e as pernas para a direção do movimento; o tronco continua olhando para a frente. */
  private torcer(quer: number): void {
    const g = this.pose.g, h = this.pose.h; r0.set(g[0]!, g[1]!, g[2]!, g[3]!); r1.set(g[4]!, g[5]!, g[6]!, g[7]!).premultiply(r0);
    r0.premultiply(r2.setFromAxisAngle(CIMA, quer)); r1.premultiply(r2.setFromAxisAngle(CIMA, quer * 0.22)).premultiply(r3.copy(r0).invert()); r0.toArray(g, 0); r1.toArray(g, 4);
    const x = h[0]!, z = h[2]!, c = Math.cos(quer), s = Math.sin(quer); h[0] = x * c + z * s; h[2] = z * c - x * s;
  }
  /** Divide a velocidade entre o ritmo das passadas e o tamanho delas. */
  private girarFase(dur: number, razao: number, dt: number): void {
    let ritmo = limitar(Math.sqrt(razao), 0.72, 1.45);
    // Conduzindo, a passada se ajusta para um dos pés chegar à frente bem no instante do toque.
    if (this.falta > 0.03) { const anda = (this.falta / dur) * ritmo; let erro = 1; for (const f of this.passos) { const e = ((((f - this.fase - anda) % 1) + 1.5) % 1) - 0.5; if (Math.abs(e) < Math.abs(erro)) erro = e; } ritmo *= limitar(1 + erro / anda, 0.68, 1.4); }
    this.passada = limitar(razao / ritmo, 0.3, 1.4); this.fase = (this.fase + (dt / dur) * ritmo) % 1; }
  private falta = 0;
  private escolher(chave: string): void { if (chave === this.chaveAtual) return; if (this.chaveAtual) this.trocar(PASSAGEM); this.chaveAtual = chave; }

  // --- Pé e bola --------------------------------------------------------------------------

  /** Leva a ponta do pé `lado` até encostar na bola, com `peso` de 0 a 1 e no máximo `teto` metros de correção. */
  private pisar(lado: 'E' | 'D', bola: Readonly<Vector3>, peso: number, teto: number): void {
    if (peso <= 0) return;
    const o = this.esq.ossos, pe = o[O['pe' + lado]!]!, ponta = o[O['dedos' + lado]!]!;
    pe.getWorldPosition(p1); ponta.getWorldPosition(p2); p3.copy(p2).sub(p1).setY(0).normalize(); p2.addScaledVector(p3, 0.07);
    p4.copy(bola).sub(p2).setY(0); const d = p4.length(); if (d > 1e-4) p4.multiplyScalar(Math.max(0, d - BOLA.r) / d); p4.y = (bola.y + 0.01 - p2.y) * 0.8;
    p4.clampLength(0, teto).multiplyScalar(peso).add(p1); p4.y = Math.max(p4.y, this.esq.tornozelo * 0.94);
    this.esq.alcancar('coxa' + lado, 'canela' + lado, 'pe' + lado, p4, 1);
  }
  private baterNaBola(g: Gesto, bola: Readonly<Vector3>): void { const falta = g.chave - g.t; this.pisar(g.espelha ? 'E' : 'D', falta < 0 ? p5.copy(g.alvo as Vector3) : bola, falta > 0 ? suave(1 - falta / 0.14) : suave(1 + falta / 0.1), 0.42); }
  /** Condução: no instante do toque, o pé que está mais perto encosta na bola. */
  private tocarNaBola(s: Situacao, t: { falta: number; desde: number }): void {
    const peso = Math.max(suave(1 - Math.max(0, t.falta) / 0.11), suave(1 - t.desde / 0.09)); if (peso <= 0.01) { this.peDaBola = null; return; }
    if (!this.peDaBola) { const o = this.esq.ossos; o[O['dedosE']!]!.getWorldPosition(p1); o[O['dedosD']!]!.getWorldPosition(p2); this.peDaBola = p1.distanceToSquared(s.bola) < p2.distanceToSquared(s.bola) ? 'E' : 'D'; }
    this.pisar(this.peDaBola, s.bola, peso * (this.parado ? 0.7 : 1), 0.38);
  }
  private peDaBola: 'E' | 'D' | null = null;

  // --- Mãos -------------------------------------------------------------------------------

  private usarMaos(s: Situacao, g: Gesto | null, dt: number): void {
    const tipo = g ? MOLDES[g.nome].tipo : null, defende = tipo === 'defesa' && !!g!.alvo && !g!.feito, caiu = tipo === 'defesa' && s.segura;
    const quer = defende ? suave(1 - (g!.chave - g!.t) / 0.2) : s.segura ? 1 : 0; this.maos += limitar(quer - this.maos, -dt / 0.16, dt / 0.07);
    if (s.segura) {
      // No meio da defesa a bola acompanha as mãos da captura; de pé, as mãos vão até a bola.
      if (caiu) { this.esq.palma('E', BOLA.r, p1); this.esq.palma('D', BOLA.r, p2); this.presa.copy(p1).lerp(p2, 0.5); this.presa.y = Math.max(this.presa.y, BOLA.r); } else this.presa.copy(s.bola);
      this.abracar(this.presa, caiu ? 1 : this.maos);
    } else if (this.maos > 0.01 && g?.alvo) this.abracar(p5.copy(g.alvo as Vector3), this.maos);
  }
  /** As duas palmas encostam nos lados da bola. */
  private abracar(centro: Readonly<Vector3>, peso: number): void {
    const c = Math.cos(this.corpo.rotation.y), sn = Math.sin(this.corpo.rotation.y);
    for (const l of ['E', 'D'] as const) {
      const k = l === 'E' ? 1 : -1; p6.set(c * k, 0, -sn * k); this.esq.palma(l, 0, p3); const mao = this.esq.ossos[O['mao' + l]!]!; mao.getWorldPosition(p4);
      p2.copy(centro).addScaledVector(p6, BOLA.r).add(p4).sub(p3); this.esq.ossos[O['braco' + l]!]!.getWorldPosition(p3); p2.sub(p3).clampLength(0, this.esq.perna * 0.66).add(p3);
      this.esq.alcancar('braco' + l, 'antebraco' + l, 'mao' + l, p2, peso);
    }
  }
}

const CIMA = new Vector3(0, 1, 0), r0 = new Quaternion(), r1 = new Quaternion(), r2 = new Quaternion(), r3 = new Quaternion();
const p1 = new Vector3(), p2 = new Vector3(), p3 = new Vector3(), p4 = new Vector3(), p5 = new Vector3(), p6 = new Vector3();
