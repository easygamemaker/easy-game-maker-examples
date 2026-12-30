/** Transforma as metas da coreografia num corpo de 24 ossos: coluna, braços e pernas por cinemática inversa, e pés que dão passos. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import type { Ordem } from '../regras/coreografia.ts';
import { angulo, limitar, suave } from '../regras/comum.ts';

/** Ordem dos ossos no arquivo do mecânico. */
export const OSSOS = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftDedos', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'RightDedos', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'] as const;
const N = OSSOS.length, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const v = (): THREE.Vector3 => new THREE.Vector3(), q = (): THREE.Quaternion => new THREE.Quaternion();
const a1 = v(), a2 = v(), a3 = v(), b1 = v(), b2 = v(), b3 = v(), d = v(), alvo = v(), polo = v(), junta = v(), q1 = q(), q2 = q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), um = new THREE.Vector3(1, 1, 1);

/** Rotação que leva (direção, polo) de repouso para (direção, polo) novos. */
function alinhar(r: THREE.Quaternion, d0: THREE.Vector3, p0: THREE.Vector3, d1: THREE.Vector3, p1: THREE.Vector3): void {
  a1.copy(d0).normalize(); a3.crossVectors(a1, p0).normalize(); a2.crossVectors(a3, a1); m1.makeBasis(a1, a2, a3);
  b1.copy(d1).normalize(); b3.crossVectors(b1, p1); if (b3.lengthSq() < 1e-8) b3.crossVectors(b1, X); b3.normalize(); b2.crossVectors(b3, b1); m2.makeBasis(b1, b2, b3);
  r.setFromRotationMatrix(m2.multiply(m1.transpose()));
}
interface Pe { x: number; z: number; rumo: number; deX: number; deZ: number; deRumo: number; t: number; dura: number }
export class Corpo {
  private readonly pos = OSSOS.map(v); private readonly rot = OSSOS.map(q); private readonly quadril = v(); private readonly maos = [v(), v()] as const; private readonly olha = v(); private rumo = 0; private curva = 0; private pega = 0; private pronto = false; private vx = 0; private vz = 0;
  private readonly pes: readonly [Pe, Pe] = [0, 1].map(() => ({ x: 0, z: 0, rumo: 0, deX: 0, deZ: 0, deRumo: 0, t: 1, dura: 0.25 })) as unknown as [Pe, Pe];
  constructor(private readonly repouso: readonly THREE.Vector3[]) {}
  /** `ritmo` é a rapidez com que o corpo persegue a meta, por segundo. */
  passar(dt: number, o: Ordem, ritmo = 16): void {
    const k = this.pronto ? 1 - Math.exp(-dt * ritmo) : 1, km = this.pronto ? 1 - Math.exp(-dt * ritmo * 3) : 1, ax = this.quadril.x, az = this.quadril.z;
    this.quadril.lerp(alvo.set(...o.quadril), k); this.rumo = this.pronto ? this.rumo + angulo(o.rumo - this.rumo) * k : o.rumo; this.curva += (o.curva - this.curva) * k; this.pega += (o.pega - this.pega) * k; this.olha.lerp(alvo.set(...o.olha), this.pronto ? k * 0.6 : 1);
    this.maos[0].lerp(alvo.set(...o.maos[0]), km); this.maos[1].lerp(alvo.set(...o.maos[1]), km);
    if (dt > 0 && this.pronto) { const s = 1 - Math.exp(-dt * 12); this.vx += ((this.quadril.x - ax) / dt - this.vx) * s; this.vz += ((this.quadril.z - az) / dt - this.vz) * s; }
    this.pisar(dt); this.pronto = true; this.montar();
  }
  /** Um pé só sai do chão quando ficou longe de onde deveria estar, e o outro espera. */
  private pisar(dt: number): void {
    const baixo = limitar((0.97 - this.quadril.y) / 0.5, 0, 1), sn = Math.sin(this.rumo), cs = Math.cos(this.rumo), anda = Math.hypot(this.vx, this.vz), equilibra = Math.sin(this.curva) * 0.2; let pior = -1, longe = 0.1 + Math.min(0.14, anda * 0.05);
    for (const i of [0, 1] as const) {
      const p = this.pes[i], lado = (i ? -1 : 1) * (0.12 + baixo * 0.07), frente = equilibra + baixo * (i ? -0.24 : 0.2), tx = this.quadril.x + cs * lado + sn * frente, tz = this.quadril.z - sn * lado + cs * frente;
      if (!this.pronto) { p.x = p.deX = tx; p.z = p.deZ = tz; p.rumo = p.deRumo = this.rumo; p.t = 1; continue; }
      if (p.t < 1) { p.t = Math.min(1, p.t + dt / p.dura); const f = this.vx * p.dura * (1 - p.t) * 0.9, g = this.vz * p.dura * (1 - p.t) * 0.9; p.x += (tx + f + this.vx * 0.05 - p.x) * Math.min(1, dt * 22); p.z += (tz + g + this.vz * 0.05 - p.z) * Math.min(1, dt * 22); p.rumo = p.deRumo + angulo(this.rumo - p.deRumo) * suave(0, 1, p.t); continue; }
      const falta = Math.hypot(tx - p.x, tz - p.z) + Math.abs(angulo(this.rumo - p.rumo)) * 0.22; if (falta > longe) { longe = falta; pior = i; }
    }
    if (pior >= 0) { const outro = this.pes[pior ? 0 : 1]; if (outro.t >= (anda > 1.6 ? 0.75 : 1)) { const p = this.pes[pior as 0 | 1]; p.deX = p.x; p.deZ = p.z; p.deRumo = p.rumo; p.t = 0; p.dura = limitar(0.27 - anda * 0.03, 0.15, 0.27); } }
  }
  private filho(i: number, pai: number): void { this.pos[i]!.copy(this.repouso[i]!).sub(this.repouso[pai]!).applyQuaternion(this.rot[pai]!).add(this.pos[pai]!); }
  private montar(): void {
    const { pos, rot, repouso: r } = this, c = this.curva, yaw = q2.setFromAxisAngle(Y, this.rumo).clone(), passo = Math.max(...this.pes.map((p) => (p.t < 1 ? Math.sin(p.t * Math.PI) : 0)));
    pos[0]!.copy(this.quadril); pos[0]!.y -= 0.018 * (1 - passo); [0.55, 0.85, 1.1, 1.25].forEach((k, i) => { rot[i]!.copy(yaw).multiply(q1.setFromAxisAngle(X, c * k)); if (i) this.filho(i, i - 1); });
    // Pescoço e cabeça: seguem o olhar dentro do que um pescoço permite.
    this.filho(4, 3); d.copy(this.olha).sub(pos[4]!); const gira = limitar(angulo(Math.atan2(d.x, d.z) - this.rumo), -1.1, 1.1), inclina = limitar(-Math.atan2(d.y - 0.1, Math.hypot(d.x, d.z)), c * 1.25 - 0.95, c * 1.25 + 0.45);
    rot[4]!.copy(yaw).multiply(q1.setFromAxisAngle(Y, gira * 0.45)).multiply(q1.setFromAxisAngle(X, (c * 1.25 + inclina) / 2)); this.filho(5, 4); rot[5]!.copy(yaw).multiply(q1.setFromAxisAngle(Y, gira)).multiply(q1.setFromAxisAngle(X, inclina));
    for (const i of [0, 1] as const) { this.braco(6 + i * 5, i, yaw); this.perna(16 + i * 4, i, yaw); }
    void r;
  }
  private braco(b: number, i: 0 | 1, yaw: THREE.Quaternion): void {
    const { pos, rot, repouso: r } = this, lado = i ? -1 : 1, mao = this.maos[i], l1 = r[b + 2]!.distanceTo(r[b + 1]!), l2 = r[b + 3]!.distanceTo(r[b + 2]!);
    this.filho(b, 3); rot[b]!.copy(rot[3]!); this.filho(b + 1, b);
    // A clavícula acompanha quando a mão vai longe.
    const estica = limitar((pos[b + 1]!.distanceTo(mao) - 0.42) / 0.25, 0, 1) * 0.42; if (estica > 0) { d.copy(pos[b + 1]!).sub(pos[b]!).normalize(); alvo.copy(mao).sub(pos[b]!).normalize(); q1.setFromUnitVectors(d, d.clone().lerp(alvo, estica).normalize()); rot[b]!.premultiply(q1); this.filho(b + 1, b); }
    const o = pos[b + 1]!; alvo.copy(mao).sub(o); alvo.setLength(Math.max(0.12, alvo.length() - 0.075)); const dist = Math.min(alvo.length(), (l1 + l2) * 0.995); alvo.normalize();
    // O cotovelo aponta para fora, para baixo e um pouco para trás.
    polo.set(lado * 0.75, -0.75, -0.45).applyQuaternion(yaw); polo.addScaledVector(alvo, -polo.dot(alvo)).normalize(); const cos = limitar((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1), sen = Math.sqrt(1 - cos * cos);
    junta.copy(o).addScaledVector(alvo, l1 * cos).addScaledVector(polo, l1 * sen); alvo.multiplyScalar(dist).add(o);
    d.copy(r[b + 2]!).sub(r[b + 1]!); alinhar(rot[b + 1]!, d, b3.set(0, 0, -1).clone(), a3.copy(junta).sub(o).clone(), polo); pos[b + 2]!.copy(junta);
    d.copy(r[b + 3]!).sub(r[b + 2]!); alinhar(rot[b + 2]!, d, b3.set(0, 0, -1).clone(), a3.copy(alvo).sub(junta).clone(), polo); pos[b + 3]!.copy(alvo); rot[b + 3]!.copy(rot[b + 2]!); this.filho(b + 4, b + 3);
    rot[b + 4]!.copy(rot[b + 3]!).multiply(q1.setFromAxisAngle(Z, -lado * this.pega * 1.25));
  }
  private perna(b: number, i: 0 | 1, yaw: THREE.Quaternion): void {
    const { pos, rot, repouso: r } = this, p = this.pes[i], lado = i ? -1 : 1, l1 = r[b + 1]!.distanceTo(r[b]!), l2 = r[b + 2]!.distanceTo(r[b + 1]!), baixo = limitar((0.9 - this.quadril.y) / 0.42, 0, 1), arco = p.t < 1 ? Math.sin(p.t * Math.PI) : 0;
    this.filho(b, 0); const o = pos[b]!; let ponta = arco * 0.35 + (i ? baixo * 0.75 : 0); alvo.set(p.x, r[b + 2]!.y + arco * (0.07 + Math.min(0.1, Math.hypot(this.vx, this.vz) * 0.03)) + Math.sin(ponta) * 0.13, p.z);
    // Perna curta demais para o passo: o calcanhar sobe em vez de o corpo esticar.
    const max = (l1 + l2) * 0.992, falta = o.distanceTo(alvo) - max; if (falta > 0) { ponta = Math.min(1, ponta + falta * 4); alvo.sub(o).setLength(max).add(o); }
    d.copy(alvo).sub(o); const dist = Math.max(0.12, d.length()); d.normalize(); polo.set(lado * (0.12 + 0.3 * baixo), 0, 1).applyQuaternion(yaw); polo.addScaledVector(d, -polo.dot(d)).normalize(); const cos = limitar((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1), sen = Math.sqrt(1 - cos * cos);
    junta.copy(o).addScaledVector(d, l1 * cos).addScaledVector(polo, l1 * sen); const joelho = junta.clone(), fim = alvo.clone();
    alinhar(rot[b]!, d.copy(r[b + 1]!).sub(r[b]!), Z, joelho.clone().sub(o), polo); pos[b + 1]!.copy(joelho); alinhar(rot[b + 1]!, d.copy(r[b + 2]!).sub(r[b + 1]!), Z, fim.clone().sub(joelho), polo); pos[b + 2]!.copy(fim);
    rot[b + 2]!.setFromAxisAngle(Y, p.rumo + lado * 0.14).multiply(q1.setFromAxisAngle(X, ponta)); this.filho(b + 3, b + 2); rot[b + 3]!.setFromAxisAngle(Y, p.rumo + lado * 0.14).multiply(q1.setFromAxisAngle(X, ponta * 0.15));
  }
  /** Grava as 24 matrizes (3 linhas de 4) a partir de `em`. `base` leva do carro para o mundo. */
  gravar(saida: Float32Array, em: number, base: THREE.Matrix4): void {
    for (let i = 0; i < N; i++) {
      m1.compose(this.pos[i]!, this.rot[i]!, um); const r = this.repouso[i]!; m2.makeTranslation(-r.x, -r.y, -r.z); const e = m1.multiply(m2).premultiply(base).elements, k = em + i * 12;
      for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) saida[k + l * 4 + c] = e[c * 4 + l]!;
    }
  }
  /** Onde estão os ossos, para os testes. */
  onde(nome: (typeof OSSOS)[number]): THREE.Vector3 { return this.pos[OSSOS.indexOf(nome)]!; }
}
