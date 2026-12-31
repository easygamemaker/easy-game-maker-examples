/**
 * Veste um atleta (malha com esqueleto do Meshy) com as poses comuns, e acerta pés e mãos.
 * Hot path: mutates in place for per-frame speed.
 */
import { Bone, Matrix4, Quaternion, SkinnedMesh, Vector3, type Object3D } from 'three';
import { NOSSOS, O, OSSOS, alinhar, type Palmas, type Pontos } from './comum.ts';
import type { Pose } from './movimentos.ts';

const MESHY: Record<string, string> = {
  quadril: 'Hips', coluna1: 'Spine02', coluna2: 'Spine01', coluna3: 'Spine', pescoco: 'neck', cabeca: 'Head',
  ombroE: 'LeftShoulder', bracoE: 'LeftArm', antebracoE: 'LeftForeArm', maoE: 'LeftHand',
  ombroD: 'RightShoulder', bracoD: 'RightArm', antebracoD: 'RightForeArm', maoD: 'RightHand',
  coxaE: 'LeftUpLeg', canelaE: 'LeftLeg', peE: 'LeftFoot', dedosE: 'LeftToeBase',
  coxaD: 'RightUpLeg', canelaD: 'RightLeg', peD: 'RightFoot', dedosD: 'RightToeBase',
};

const q1 = new Quaternion(), q2 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), eixo = new Vector3();

/** Direção da palma de cada mão no repouso: o eixo mais fino da nuvem de pontos da mão. */
function palmas(malha: SkinnedMesh, p: Pontos, indice: Record<string, number>): Palmas {
  const pos = malha.geometry.getAttribute('position'), si = malha.geometry.getAttribute('skinIndex'), sw = malha.geometry.getAttribute('skinWeight');
  const sai: Palmas = {};
  for (const s of ['E', 'D'] as const) {
    const alvo = indice['mao' + s]!, mao = p['mao' + s]!, dir = p['ponta' + s]!.clone().sub(mao).normalize();
    // Base perpendicular ao comprimento da mão; nela procura a direção de menor espalhamento.
    const u = Math.abs(dir.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    u.addScaledVector(dir, -u.dot(dir)).normalize();
    const w = dir.clone().cross(u);
    let n = 0, mu = 0, mw = 0, uu = 0, ww = 0, uw = 0;
    const pt = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      let peso = 0;
      for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === alvo) peso += sw.getComponent(i, k);
      if (peso < 0.6) continue;
      pt.fromBufferAttribute(pos, i).applyMatrix4(malha.bindMatrix).sub(mao);
      const a = pt.dot(u), b = pt.dot(w);
      n++; mu += a; mw += b; uu += a * a; ww += b * b; uw += a * b;
    }
    if (n < 12) continue;
    mu /= n; mw /= n;
    const cu = uu / n - mu * mu, cw = ww / n - mw * mw, c = uw / n - mu * mw;
    const ang = 0.5 * Math.atan2(2 * c, cu - cw) + Math.PI / 2;
    const face = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang));
    // De braços soltos, a palma olha para o corpo.
    if (face.x * mao.x > 0) face.negate();
    sai[s] = face;
  }
  return sai;
}

/** `x`,`z`: onde o pé está preso; `dx`,`dz`: onde ele é desenhado; `passo`: segundos que faltam do passo de ajuste. */
export interface Trava { ativa: number; x: number; z: number; dx: number; dz: number; ox: number; oz: number; preso: boolean; passo: number }
/** Direção do movimento no mundo e tamanho da passada em relação à captura. */
export interface Passada { x: number; z: number; k: number }

export class Esqueleto {
  readonly ossos: Bone[] = [];
  /** Comprimento da perna do atleta, em metros: converte as medidas das capturas. */
  readonly perna: number;
  /** Altura do tornozelo no repouso. */
  readonly tornozelo: number;
  /** Do meio das coxas ao osso do quadril, em metros. */
  private readonly bacia: number;
  private readonly antes: Quaternion[] = [];
  private readonly depois: Quaternion[] = [];
  private readonly paiQuadril: Object3D;
  readonly travas: Trava[] = [0, 1].map(() => ({ ativa: 0, x: 0, z: 0, dx: 0, dz: 0, ox: 0, oz: 0, preso: false, passo: 0 }));

  constructor(readonly raiz: Object3D, malha: SkinnedMesh) {
    const nomes = malha.skeleton.bones.map((b) => b.name);
    const p: Pontos = {}, giro: Quaternion[] = [], indice: Record<string, number> = {};
    const m = new Matrix4();
    const repouso = (nome: string): { pos: Vector3; q: Quaternion; i: number } => {
      const i = nomes.indexOf(nome);
      if (i < 0) throw new Error(`O atleta não tem o osso ${nome}`);
      const pos = new Vector3(), q = new Quaternion();
      m.copy(malha.skeleton.boneInverses[i]!).invert().decompose(pos, q, new Vector3());
      return { pos, q, i };
    };
    OSSOS.forEach(([n], k) => {
      const r = repouso(MESHY[n]!);
      p[n] = r.pos; giro[k] = r.q; indice[n] = r.i; this.ossos[k] = malha.skeleton.bones[r.i]!;
    });
    for (const [s, n] of [['E', 'LeftHand_End'], ['D', 'RightHand_End']] as const) {
      p['ponta' + s] = nomes.includes(n) ? repouso(n).pos : p['mao' + s]!.clone().multiplyScalar(2).sub(p['antebraco' + s]!);
    }
    const A = alinhar(p, palmas(malha, p, indice));
    // local = (A R)pai⁻¹ · delta · (A R)osso; as duas pontas são fixas e ficam prontas aqui.
    const cheio = giro.map((r, k) => A[k]!.clone().multiply(r));
    OSSOS.forEach(([, pai], k) => {
      this.antes[k] = pai < 0 ? new Quaternion() : cheio[pai]!.clone().invert();
      this.depois[k] = cheio[k]!;
    });
    const coxa = p['coxaE']!, canela = p['canelaE']!, pe = p['peE']!;
    this.perna = coxa.distanceTo(canela) + canela.distanceTo(pe);
    this.tornozelo = (pe.y + p['peD']!.y) / 2;
    this.bacia = p['quadril']!.y - (coxa.y + p['coxaD']!.y) / 2;
    this.paiQuadril = this.ossos[0]!.parent!;
  }

  /** Aplica a pose. `sobe` é a altura extra do salto, em metros. */
  vestir(p: Pose, sobe = 0): void {
    for (let k = 0; k < NOSSOS; k++) {
      const o = k * 4, b = this.ossos[k]!;
      q1.set(p.g[o]!, p.g[o + 1]!, p.g[o + 2]!, p.g[o + 3]!);
      b.quaternion.copy(this.antes[k]!).multiply(q1).multiply(this.depois[k]!);
    }
    const q = this.ossos[0]!;
    q.position.set(0, this.bacia, 0).applyQuaternion(q1.set(p.g[0]!, p.g[1]!, p.g[2]!, p.g[3]!));
    q.position.x += p.h[0]! * this.perna; q.position.y += p.h[1]! * this.perna + this.tornozelo + sobe; q.position.z += p.h[2]! * this.perna;
    this.paiQuadril.updateWorldMatrix(true, false);
    // O pai do quadril pode ter escala ou giro próprios; a pose vem no espaço do atleta.
    m4.copy(this.paiQuadril.matrixWorld).invert().multiply(this.raiz.matrixWorld);
    q.position.applyMatrix4(m4);
    q.quaternion.premultiply(q2.setFromRotationMatrix(m4));
    this.raiz.updateMatrixWorld(true);
  }

  /**
   * Prende no lugar o pé que está apoiado, e impede que qualquer pé atravesse o chão.
   * É o que garante o pé sem escorregar quando a velocidade do jogo difere da captura.
   */
  firmarPes(p: Pose, dt: number, passada: Passada, voa = false, chao = 0): void {
    const base = this.ossos[0]!.getWorldPosition(v2), bx = base.x, bz = base.z;
    for (let s = 0; s < 2; s++) {
      const pe = this.ossos[s ? O['peD']! : O['peE']!]!, t = this.travas[s]!, outro = this.travas[1 - s]!;
      pe.getWorldPosition(v1);
      let cx = v1.x, cz = v1.z;
      const min = chao + this.tornozelo * 0.94;
      let y = voa ? v1.y : Math.max(v1.y, min);
      { const d = ((cx - bx) * passada.x + (cz - bz) * passada.z) * (passada.k - 1); cx += passada.x * d; cz += passada.z * d; }
      const apoiado = !voa && p.apoio[s]! > 0.5;
      if (t.passo > 0 && !voa) {
        // Passo de ajuste: o pé sai do chão, vai até o lugar novo e volta a apoiar.
        t.passo = Math.max(0, t.passo - dt);
        const u = 1 - t.passo / PASSO, k = u * u * (3 - 2 * u);
        t.dx = cx + (t.x - cx) * (1 - k); t.dz = cz + (t.z - cz) * (1 - k); y = Math.max(y, min + 0.28 * this.perna * u * (1 - u));
        if (t.passo <= 0) { t.preso = apoiado; t.x = t.dx; t.z = t.dz; t.ativa = 0; }
      } else {
        if (t.passo > 0) { t.passo = 0; t.ox = t.dx - cx; t.oz = t.dz - cz; t.ativa = 1; }
        // Ao prender, parte de onde o pé está desenhado, não de onde a captura o põe.
        if (apoiado && !t.preso) { t.preso = true; t.x = cx + t.ox * t.ativa; t.z = cz + t.oz * t.ativa; }
        else if (!apoiado) {
          // Ao soltar, a diferença some aos poucos, acompanhando o corpo.
          if (t.preso) { t.preso = false; t.ox = t.x - cx; t.oz = t.z - cz; t.ativa = 1; }
          t.ativa = Math.max(0, t.ativa - dt / 0.12);
        }
        if (t.preso) {
          this.ossos[s ? O['coxaD']! : O['coxaE']!]!.getWorldPosition(v2);
          const longe = Math.hypot(t.x - cx, t.z - cz) / this.perna, estica = Math.hypot(t.x - v2.x, y - v2.y, t.z - v2.z) > this.perna * 0.998;
          if ((longe > FOLGA && outro.passo <= 0) || longe > FOLGA * 1.7 || estica) { t.preso = false; t.passo = PASSO; }
          t.dx = t.x; t.dz = t.z;
        } else { t.dx = cx + t.ox * t.ativa; t.dz = cz + t.oz * t.ativa; }
      }
      if (t.dx === v1.x && t.dz === v1.z && y === v1.y) continue;
      this.alcancar(s ? 'coxaD' : 'coxaE', s ? 'canelaD' : 'canelaE', s ? 'peD' : 'peE', v2.set(t.dx, y, t.dz), 1);
    }
  }

  /**
   * Deitado no gramado: ergue o corpo até o tronco encostar por fora e tira mãos e cotovelos de dentro do chão.
   * A captura foi feita com um corpo de outra espessura, então o ajuste depende de cada atleta.
   */
  deitar(chao = 0): void {
    let falta = 0;
    for (const [n, r] of TRONCO) { this.ossos[O[n]!]!.getWorldPosition(v1); falta = Math.max(falta, chao + r * this.perna - v1.y); }
    if (falta > 0) { const q = this.ossos[0]!; q.getWorldPosition(v1); v1.y += falta; q.parent!.worldToLocal(v1); q.position.copy(v1); q.updateWorldMatrix(false, true); }
    for (const s of ['E', 'D'] as const) {
      const alto = chao + 0.075 * this.perna, cot = this.ossos[O['antebraco' + s]!]!, mao = this.ossos[O['mao' + s]!]!, ombro = this.ossos[O['braco' + s]!]!;
      // Primeiro o cotovelo, girando o braço no ombro; depois a mão, girando o antebraço no cotovelo.
      for (const [a, b] of [[ombro, cot], [cot, mao]] as const) {
        a.getWorldPosition(v1); b.getWorldPosition(v3); let piso = alto;
        // O polegar aponta para a frente da mão e é o primeiro a entrar na grama.
        if (b === mao) { mao.getWorldQuaternion(qc).multiply(q2.copy(this.depois[O['mao' + s]!]!).invert()); piso = Math.max(alto, chao + 0.01 - v6.set(s === 'E' ? 0.1 : -0.1, -0.03, 0.11).applyQuaternion(qc).y * this.perna); }
        if (v3.y >= piso) continue;
        const l = v1.distanceTo(v3), dy = Math.max(-l, Math.min(l, piso - v1.y)), plano = Math.sqrt(Math.max(0, l * l - dy * dy)), h = Math.hypot(v3.x - v1.x, v3.z - v1.z) || 1;
        v6.copy(v3).sub(v1).normalize(); v7.set((v3.x - v1.x) / h * plano, dy, (v3.z - v1.z) / h * plano).normalize(); aplicarMundo(a, q1.setFromUnitVectors(v6, v7));
      }
      // Os dedos ficam por cima da grama: a mão gira no punho até a ponta sair do chão.
      mao.getWorldPosition(v1); mao.getWorldQuaternion(qc).multiply(q2.copy(this.depois[O['mao' + s]!]!).invert());
      v6.set(s === 'E' ? 1 : -1, 0, 0).applyQuaternion(qc); const l = 0.2 * this.perna, min = (chao + 0.055 * this.perna - v1.y) / l;
      if (v6.y < min) { const y = Math.min(0.99, min), h = Math.hypot(v6.x, v6.z) || 1, k = Math.sqrt(1 - y * y) / h; aplicarMundo(mao, q1.setFromUnitVectors(v6, v7.set(v6.x * k, y, v6.z * k))); }
    }
  }

  /** Deitado, nenhum tornozelo ou ponta de pé fica dentro do gramado. */
  erguerPes(chao = 0): void {
    for (const s of ['E', 'D'] as const) {
      const pe = this.ossos[O['pe' + s]!]!, dedos = this.ossos[O['dedos' + s]!]!; pe.getWorldPosition(v2); dedos.getWorldPosition(v1);
      const falta = Math.max(chao + 0.055 * this.perna - v2.y, chao + 0.03 * this.perna - v1.y); if (falta <= 0) continue;
      v2.y += falta; this.alcancar('coxa' + s, 'canela' + s, 'pe' + s, qv.copy(v2), 1);
    }
  }

  /** Leva a ponta de um membro de dois ossos até `alvo` (mundo), mantendo o giro da ponta. */
  alcancar(a: string, b: string, c: string, alvo: Vector3, peso: number): void {
    const A = this.ossos[O[a]!]!, B = this.ossos[O[b]!]!, C = this.ossos[O[c]!]!;
    A.getWorldPosition(v1); B.getWorldPosition(v3); C.getWorldPosition(v4);
    const fim = v5.copy(v4).lerp(alvo, peso);
    const giroC = C.getWorldQuaternion(qc);
    const lab = v1.distanceTo(v3), lbc = v3.distanceTo(v4);
    const lat = Math.min(Math.max(v1.distanceTo(fim), Math.abs(lab - lbc) + 1e-3), (lab + lbc) * 0.9995);
    // Dobra do joelho ou do cotovelo pelo teorema dos cossenos.
    const ba = v6.copy(v1).sub(v3).normalize(), bc = v7.copy(v4).sub(v3).normalize();
    const agora = Math.acos(Math.min(1, Math.max(-1, ba.dot(bc))));
    const quer = Math.acos(Math.min(1, Math.max(-1, (lab * lab + lbc * lbc - lat * lat) / (2 * lab * lbc))));
    eixo.copy(ba).cross(bc);
    if (eixo.lengthSq() > 1e-8) { girarMundo(B, eixo.normalize(), quer - agora); C.getWorldPosition(v4); }
    q1.setFromUnitVectors(v6.copy(v4).sub(v1).normalize(), v7.copy(fim).sub(v1).normalize());
    aplicarMundo(A, q1);
    // A ponta mantém o giro que tinha antes do ajuste.
    C.parent!.getWorldQuaternion(q2).invert();
    C.quaternion.copy(q2.multiply(giroC));
    C.updateWorldMatrix(false, true);
  }

  /** Aponta os dedos e a palma para direções do mundo. */
  virarMao(lado: 'E' | 'D', dedos: Vector3, palma: Vector3, peso: number): void {
    const k = O['mao' + lado]!, mao = this.ossos[k]!;
    // No espaço comum a mão aponta para ±X e a palma olha para -Y.
    v5.copy(dedos).multiplyScalar(lado === 'E' ? 1 : -1); v6.copy(palma).addScaledVector(dedos, -palma.dot(dedos)).normalize().negate(); v7.copy(v5).cross(v6);
    qc.setFromRotationMatrix(m4.makeBasis(v5, v6, v7)).multiply(this.depois[k]!);
    mao.getWorldQuaternion(q1).slerp(qc, peso);
    mao.quaternion.copy(mao.parent!.getWorldQuaternion(q2).invert().multiply(q1));
    mao.updateWorldMatrix(false, true);
  }

  /** Centro da palma no mundo; `folga` afasta para fora da mão (raio da bola). */
  palma(lado: 'E' | 'D', folga: number, sai: Vector3): Vector3 {
    const k = O['mao' + lado]!, mao = this.ossos[k]!;
    // No espaço comum, a mão aponta para ±X e a palma olha para -Y.
    mao.getWorldQuaternion(q1).multiply(q2.copy(this.depois[k]!).invert());
    v1.set((lado === 'E' ? 1 : -1) * this.perna * 0.105, -folga, 0).applyQuaternion(q1);
    return mao.getWorldPosition(sai).add(v1);
  }
}

/** Meia espessura do corpo em cada osso do tronco, em comprimentos de perna. */
const TRONCO: ReadonlyArray<readonly [string, number]> = [['quadril', 0.13], ['coluna2', 0.13], ['coluna3', 0.14], ['cabeca', 0.1], ['bracoE', 0.08], ['bracoD', 0.08], ['coxaE', 0.1], ['coxaD', 0.1]];
/** Quanto o pé apoiado pode ficar para trás antes de soltar, em comprimentos de perna. */
const FOLGA = 0.17;
/** Segundos de um passo de ajuste. */
const PASSO = 0.17;
const qv = new Vector3(), m4 = new Matrix4(), v5 = new Vector3(), v6 = new Vector3(), v7 = new Vector3(), qc = new Quaternion(), qp = new Quaternion();

function aplicarMundo(o: Object3D, giro: Quaternion): void {
  o.parent!.getWorldQuaternion(qp);
  o.quaternion.premultiply(qp).premultiply(giro).premultiply(qp.invert());
  o.updateWorldMatrix(false, true);
}
function girarMundo(o: Object3D, e: Vector3, a: number): void { aplicarMundo(o, q2.setFromAxisAngle(e, a)); }
