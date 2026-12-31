/**
 * Lê uma captura (FBX do pacote ou BVH da CMU) e devolve, quadro a quadro, a rotação de cada osso
 * em relação a uma pose comum: braços em T com a palma para baixo, pernas retas, pés para +Z.
 * É essa pose comum que permite usar a mesma captura em qualquer atleta.
 */
import fs from 'node:fs';

globalThis.window ??= globalThis;
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class {};
globalThis.document ??= {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  createElement: () => ({ getContext: () => null }),
};
const T = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { BVHLoader } = await import('three/examples/jsm/loaders/BVHLoader.js');

import { OSSOS, alinhar } from '../../src/anim/comum.ts';
export { OSSOS };

const UE = {
  quadril: 'pelvis', coluna1: 'spine_02', coluna2: 'spine_04', coluna3: 'spine_05', pescoco: 'neck_01', cabeca: 'head',
  ombroE: 'clavicle_l', bracoE: 'upperarm_l', antebracoE: 'lowerarm_l', maoE: 'hand_l',
  ombroD: 'clavicle_r', bracoD: 'upperarm_r', antebracoD: 'lowerarm_r', maoD: 'hand_r',
  coxaE: 'thigh_l', canelaE: 'calf_l', peE: 'foot_l', dedosE: 'ball_l',
  coxaD: 'thigh_r', canelaD: 'calf_r', peD: 'foot_r', dedosD: 'ball_r',
  pontaE: 'middle_01_l', pontaD: 'middle_01_r', indicadorE: 'index_01_l', indicadorD: 'index_01_r', minimoE: 'pinky_01_l', minimoD: 'pinky_01_r',
};
const CMU = {
  quadril: 'Hips', coluna1: 'LowerBack', coluna2: 'Spine', coluna3: 'Spine1', pescoco: 'Neck1', cabeca: 'Head',
  ombroE: 'LeftShoulder', bracoE: 'LeftArm', antebracoE: 'LeftForeArm', maoE: 'LeftHand',
  ombroD: 'RightShoulder', bracoD: 'RightArm', antebracoD: 'RightForeArm', maoD: 'RightHand',
  coxaE: 'LeftUpLeg', canelaE: 'LeftLeg', peE: 'LeftFoot', dedosE: 'LeftToeBase',
  coxaD: 'RightUpLeg', canelaD: 'RightLeg', peD: 'RightFoot', dedosD: 'RightToeBase',
};

// No Mixamo os clipes vêm sem corpo: a pose de repouso sai do boneco que acompanha o pacote.
const MIXAMO = Object.fromEntries(Object.entries({
  ...CMU, coluna1: 'Spine', coluna2: 'Spine1', coluna3: 'Spine2', pescoco: 'Neck',
  pontaE: 'LeftHandMiddle1', pontaD: 'RightHandMiddle1', indicadorE: 'LeftHandIndex1', indicadorD: 'RightHandIndex1', minimoE: 'LeftHandPinky1', minimoD: 'RightHandPinky1',
}).map(([k, v]) => [k, `mixamorig${v}`]));
const BONECO = 'X Bot.fbx';

const MESHY = {
  ...CMU, coluna1: 'Spine02', coluna2: 'Spine01', coluna3: 'Spine', pescoco: 'neck',
};

import path from 'node:path';
const buffer = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

/** Só esqueleto e animação: as imagens do GLB não existem fora do navegador. */
async function lerGlb(arquivo) {
  const b = fs.readFileSync(arquivo), tam = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + tam)), bin = b.subarray(28 + tam);
  delete j.images; delete j.textures; delete j.samplers; delete j.extensionsUsed; delete j.extensionsRequired; delete j.materials;
  for (const m of j.meshes ?? []) for (const p of m.primitives) delete p.material;
  j.buffers = [{ byteLength: bin.length, uri: `data:application/octet-stream;base64,${bin.toString('base64')}` }];
  return new GLTFLoader().parseAsync(JSON.stringify(j), '');
}

export async function abrir(arquivo) {
  const bvh = arquivo.endsWith('.bvh'), glb = arquivo.endsWith('.glb');
  const avisar = console.warn; console.warn = () => {};
  let raiz, clipe;
  if (bvh) { const r = new BVHLoader().parse(fs.readFileSync(arquivo, 'utf8')); raiz = new T.Group(); raiz.add(r.skeleton.bones[0]); clipe = r.clip; }
  else if (glb) { const r = await lerGlb(arquivo); raiz = r.scene; clipe = r.animations[0]; }
  else { raiz = new FBXLoader().parse(buffer(arquivo), ''); clipe = raiz.animations[0]; }
  console.warn = avisar;
  let mixamo = false; raiz.traverse((n) => { mixamo ||= n.name === MIXAMO.quadril; });
  const nomes = bvh ? CMU : glb ? MESHY : mixamo ? MIXAMO : UE;
  const achar = (r) => {
    const o = {}; r.traverse((n) => { for (const k in nomes) if (nomes[k] === n.name) o[k] ??= n; });
    for (const k in nomes) if (!o[k]) throw new Error(`${arquivo}: falta o osso ${nomes[k]}`);
    return o;
  };
  const o = achar(raiz);
  // No GLB a pose de referência é a de ligação da malha, que não é o primeiro quadro.
  if (glb) raiz.traverse((n) => n.isSkinnedMesh && n.skeleton.pose());
  const mix = new T.AnimationMixer(raiz);
  if (!glb) mix.clipAction(clipe).play();
  if (!bvh && !glb) mix.setTime(0);
  raiz.updateMatrixWorld(true);
  const calado = console.warn; console.warn = () => {};
  const boneco = mixamo ? new FBXLoader().parse(buffer(path.join(path.dirname(arquivo), BONECO)), '') : null;
  console.warn = calado; boneco?.updateMatrixWorld(true);
  const R = boneco ? achar(boneco) : o;
  const posR = (k) => new T.Vector3().setFromMatrixPosition(R[k].matrixWorld), rotR = (k) => R[k].getWorldQuaternion(new T.Quaternion());
  const pos = (k) => new T.Vector3().setFromMatrixPosition(o[k].matrixWorld);
  const rot = (k) => o[k].getWorldQuaternion(new T.Quaternion());
  // No BVH a pose de referência é a de rotação zero, montada só com os deslocamentos.
  if (bvh) { raiz.traverse((n) => n.quaternion.identity()); raiz.updateMatrixWorld(true); }
  const p = Object.fromEntries(Object.keys(nomes).map((k) => [k, posR(k)]));
  let palma = null;
  if (!bvh && !glb) {
    palma = {};
    for (const [s, sinal] of [['E', 1], ['D', -1]]) {
      palma[s] = p['ponta' + s].clone().sub(p['mao' + s]).cross(p['minimo' + s].clone().sub(p['indicador' + s])).normalize().multiplyScalar(sinal);
    }
  }
  const giro = alinhar(p, palma);
  const ref = Object.fromEntries(OSSOS.map(([n], i) => [n, giro[i].clone().multiply(rotR(n)).invert()]));
  if (glb) mix.clipAction(clipe).play();
  const perna = p.coxaE.distanceTo(p.canelaE) + p.canelaE.distanceTo(p.peE);
  const altura = p.quadril.y - (p.peE.y + p.peD.y) / 2;
  const escala = 1 / perna, coxa = (p.quadril.y - (p.coxaE.y + p.coxaD.y) / 2) / perna;
  const ler = (t) => {
    mix.setTime(Math.min(Math.max(t, 0), clipe.duration - 1e-4));
    raiz.updateMatrixWorld(true);
    const D = OSSOS.map(([n]) => rot(n).multiply(ref[n]));
    // Metade da torção do punho vai para o antebraço; sem isso a malha torce como papel de bala.
    for (const [a, m] of [[8, 9], [12, 13]]) {
      const rel = D[a].clone().invert().multiply(D[m]);
      const tor = new T.Quaternion(rel.x, 0, 0, rel.w).normalize();
      D[a].multiply(new T.Quaternion().slerp(tor, 0.5));
    }
    // O quadril é medido na altura das coxas: cada esqueleto põe o osso dele num ponto diferente.
    const q = pos('quadril').multiplyScalar(escala).sub(new T.Vector3(0, coxa, 0).applyQuaternion(D[0]));
    return { D, quadril: q, pes: ['E', 'D'].map((s) => ({ calcanhar: pos('pe' + s).multiplyScalar(escala), dedos: pos('dedos' + s).multiplyScalar(escala) })), maos: ['E', 'D'].map((s) => pos('mao' + s).multiplyScalar(escala)) };
  };
  return { duracao: clipe.duration, perna, coxa, altura: altura / perna, ler, tornozelo: (p.peE.y) / perna };
}
export { T };
