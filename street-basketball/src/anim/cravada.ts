/**
 * O que a captura não traz da enterrada: braço armado, bola por cima do ferro, mão agarrada no aro e corpo balançando.
 * Hot path: mutates in place for per-frame speed.
 */
import { Quaternion, Vector3 } from 'three';
import { O } from './comum.ts';
import type { Esqueleto } from './esqueleto.ts';
import type { Pose } from './movimentos.ts';
import { balanco, caindo, maoDo, quandoSolta, refeito, tempoDe, tempoNoJogo, type Gesto } from '../jogo/gestos.ts';
import { ARO_R, ARO_Y, BOLA_R, limitar, suave } from '../jogo/quadra.ts';

type Lado = 'E' | 'D';
/** Segundos do golpe: do braço armado até a bola passar pelo aro. */
const GOLPE = 0.13;

export class Cravada {
  /** Centro da bola enquanto ela está na mão. */
  readonly bola = new Vector3();
  /** Quanto a bola já segue o golpe em vez da captura, de 0 a 1. */
  peso = 0;
  constructor(private readonly esq: Esqueleto) {}

  /** Arco do corpo no ar, golpe do tronco e pernas no balanço. Antes de vestir a pose. */
  posar(p: Pose, g: Gesto): void {
    const tau = g.t - quandoSolta(g), sai = tempoNoJogo(g, tempoDe(g.nome).ar![0]!), duas = maoDo(g.nome) === 'DE', cai = suave(caindo(g));
    const some = g.pendura ? 1 - cai : 1 - suave(tau / 0.3), arma = suave((g.t - sai) / 0.24) * some, golpe = suave((tau + GOLPE) / GOLPE) * some, preso = g.pendura ? suave(tau / 0.22) * some : 0;
    if (arma <= 0) return;
    const arco = arma * (1 - golpe), bate = golpe * (1 - preso), ang = balanco(g), k = duas ? 1 : 0.55;
    for (const c of ['coluna1', 'coluna2', 'coluna3']) inclinar(p, c, -0.13 * arco + 0.12 * bate - 0.04 * preso);
    inclinar(p, 'cabeca', 0.1 * arco + 0.18 * bate + 0.2 * preso);
    // Ar: calcanhares para trás; golpe: as pernas vêm para a frente; pendurado: joelhos dobram com o balanço.
    const chuta = 0.3 + 0.9 * Math.max(0, ang);
    inclinar(p, 'coxaE', (0.3 * arco - 0.55 * bate) * k - chuta * preso); inclinar(p, 'coxaD', (0.36 * arco - 0.4 * bate) * k - chuta * 0.72 * preso);
    inclinar(p, 'canelaE', (0.95 * arco + 0.5 * bate) * k + 0.55 * preso); inclinar(p, 'canelaD', (1.1 * arco + 0.45 * bate) * k + 0.75 * preso);
    if (preso > 0) { q1.setFromAxisAngle(X, -ang * preso); q2.fromArray(p.g, 0).premultiply(q1).toArray(p.g, 0); }
  }

  /** Mãos na bola, depois no aro. `desce`: quanto a ponta do aro cedeu, em metros. `solta`: a bola saiu da captura em `daCaptura`. */
  agarrar(g: Gesto, daCaptura: Vector3, desce: number): void {
    const tau = g.t - quandoSolta(g), duas = maoDo(g.nome) === 'DE', lados: readonly Lado[] = duas ? ['E', 'D'] : ['D'];
    this.peso = suave((tau + 0.4) / 0.2);
    if (this.peso <= 0 || !g.aro) return;
    frente.set(Math.sin(g.rumo), 0, Math.cos(g.rumo)); esquerda.set(frente.z, 0, -frente.x); centro.set(g.aro.x, ARO_Y, g.aro.z);
    const solto = tau - (g.pendura?.solta ?? Infinity), larga = g.pendura ? suave(solto / 0.2) : 0;
    const cai = g.pendura ? suave(refeito(g)) : suave((tau - 0.03) / 0.2), braco = this.braco();
    if (cai >= 1) return;
    if (g.pendura && tau > 0) this.esticar(lados, desce, braco, suave(tau / 0.16) * (1 - larga));
    // Bola: do alto, atrás da cabeça, por cima da borda e para dentro.
    ombro.set(0, 0, 0); for (const l of lados) ombro.add(this.esq.ossos[O[`braco${l}`]!]!.getWorldPosition(v1)); ombro.divideScalar(lados.length);
    const u = limitar((tau + GOLPE) / GOLPE, 0, 1) ** 1.35;
    armado.copy(ombro).addScaledVector(CIMA, braco * (duas ? 0.86 : 0.74)).addScaledVector(frente, -braco * (duas ? 0.34 : 0.72)).addScaledVector(esquerda, duas ? 0 : -braco * 0.12);
    armado.lerp(v1.copy(daCaptura), 1 - this.peso);
    alto.copy(centro).addScaledVector(frente, -0.2).addScaledVector(CIMA, 0.4); fim.copy(centro).addScaledVector(CIMA, 0.07);
    this.bola.copy(armado).multiplyScalar((1 - u) ** 2).addScaledVector(alto, 2 * u * (1 - u)).addScaledVector(fim, u * u);
    const pega = suave(tau / 0.08);
    for (const l of lados) {
      const s = l === 'E' ? 1 : -1;
      // Uma mão empurra por trás e por cima; duas apertam a bola pelos lados.
      if (duas) normal.copy(esquerda).multiplyScalar(s * 0.9).addScaledVector(frente, -0.3 * (1 - u)).addScaledVector(CIMA, 0.1 + 0.55 * u);
      else normal.copy(frente).multiplyScalar(-0.85 + 0.35 * u).addScaledVector(CIMA, -0.25 + 1.1 * u);
      normal.normalize(); palma.copy(normal).negate();
      dedos.copy(CIMA).multiplyScalar(1 - u * 0.9).addScaledVector(frente, 0.25 + u); dedos.addScaledVector(palma, -dedos.dot(palma)).normalize();
      pulso.copy(this.bola).addScaledVector(normal, BOLA_R + 0.015).addScaledVector(dedos, -this.esq.perna * 0.105);
      if (pega > 0) { this.naBorda(s, duas, desce, v2); pulso.lerp(v2, pega); dedos.lerp(v3.copy(CIMA).multiplyScalar(0.45).addScaledVector(frente, 0.89), pega).normalize(); palma.lerp(v3.copy(frente).multiplyScalar(0.45).addScaledVector(CIMA, -0.89), pega).normalize(); }
      if (larga > 0) {
        // Ao soltar, os braços descem abertos à frente do corpo, sem voltar a passar pelo aro.
        this.esq.ossos[O[`braco${l}`]!]!.getWorldPosition(v2).addScaledVector(frente, braco * 0.42).addScaledVector(esquerda, s * braco * 0.42).addScaledVector(CIMA, -braco * 0.5);
        pulso.lerp(v2, larga); dedos.lerp(v3.copy(frente).multiplyScalar(0.9).addScaledVector(CIMA, 0.1), larga).normalize(); palma.lerp(v3.copy(CIMA).negate(), larga).normalize();
      }
      const w = this.peso * (1 - cai);
      this.esq.alcancar(`braco${l}`, `antebraco${l}`, `mao${l}`, pulso, w);
      this.esq.virarMao(l, dedos, palma, w);
    }
  }

  private braco(): number { const o = this.esq.ossos; return o[O['bracoD']!]!.getWorldPosition(v1).distanceTo(o[O['antebracoD']!]!.getWorldPosition(v2)) + v2.distanceTo(o[O['maoD']!]!.getWorldPosition(v3)); }
  /** Punho de quem segura a borda da frente: um pouco abaixo e para fora, com os dedos por cima do ferro. */
  private naBorda(s: number, duas: boolean, desce: number, sai: Vector3): Vector3 {
    const a = duas ? s * 0.6 : -0.08;
    return sai.copy(centro).addScaledVector(frente, -Math.cos(a) * ARO_R - 0.055).addScaledVector(esquerda, Math.sin(a) * ARO_R).addScaledVector(CIMA, -0.05 - desce);
  }
  /** Desloca o corpo para o braço ficar esticado, nem curto nem comprido demais. */
  private esticar(lados: readonly Lado[], desce: number, braco: number, f: number): void {
    let maior = 0; soma.set(0, 0, 0);
    for (const l of lados) {
      this.esq.ossos[O[`braco${l}`]!]!.getWorldPosition(v1); this.naBorda(l === 'E' ? 1 : -1, lados.length > 1, desce, v2).sub(v1);
      const d = v2.length(), falta = d > braco * 0.985 ? d - braco * 0.985 : d < braco * 0.93 ? d - braco * 0.93 : 0;
      if (Math.abs(falta) > maior) { maior = Math.abs(falta); soma.copy(v2).multiplyScalar(falta / d); }
    }
    if (maior > 0) { this.esq.raiz.position.addScaledVector(soma, f); this.esq.raiz.updateMatrixWorld(true); }
  }
}

const X = new Vector3(1, 0, 0), CIMA = new Vector3(0, 1, 0), q1 = new Quaternion(), q2 = new Quaternion();
const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), frente = new Vector3(), esquerda = new Vector3(), centro = new Vector3(), ombro = new Vector3(), armado = new Vector3(), alto = new Vector3(), fim = new Vector3(), normal = new Vector3(), palma = new Vector3(), dedos = new Vector3(), pulso = new Vector3(), soma = new Vector3();

/** Dobra um osso em volta do eixo lateral do corpo; positivo leva a ponta de baixo para trás. */
function inclinar(p: Pose, osso: string, ang: number): void {
  if (!ang) return;
  const o = O[osso]! * 4;
  q2.fromArray(p.g, o).premultiply(q1.setFromAxisAngle(X, ang)).toArray(p.g, o);
}
