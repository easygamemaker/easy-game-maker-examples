/** A torcida: uma figura plana por lugar, com oito pessoas em duas poses, e a roupa nas cores do clube. */
import * as THREE from 'three';
import { criarSorte } from '../jogo/campo.ts';
import { entre, largura, lugar, type Bloco } from './caminho.ts';

const TIPOS = 8;
/** Janela de cada pessoa na folha, em metros: a perna some atrás da fila da frente e não é desenhada. */
const LARG = 1.12, ALT = 2.24, CORTE = 0.62;
/** Uma fila: raio, altura do piso. */
export interface Fila { r: number; y: number }
export class Torcida {
  readonly u = { uTempo: { value: 0 }, uFesta: { value: 0 }, /** Brilho da arquibancada: à noite a luz fica no campo. */ uLuz: { value: 1 } };
  private partes: { im: THREE.InstancedMesh; visita: boolean }[] = []; readonly mat: THREE.MeshLambertMaterial; private readonly quadro: THREE.PlaneGeometry;
  constructor(folha: THREE.Texture) {
    this.quadro = new THREE.PlaneGeometry(LARG, ALT - CORTE).translate(0, (ALT + CORTE) / 2 - 0.42, 0); const uv = this.quadro.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setY(i, CORTE / ALT + uv.getY(i) * (1 - CORTE / ALT));
    const n = this.quadro.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.55, 0.835);
    this.mat = new THREE.MeshLambertMaterial({ map: folha, alphaTest: 0.42 });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTempo; uniform float uFesta; varying float vPele;').replace('#include <uv_vertex>', `#include <uv_vertex>
  vec2 quem = instanceMatrix[3].xz; float sorte = fract(sin(dot(quem, vec2(12.9898, 78.233))) * 43758.5453), outra = fract(sorte * 57.31);
  // Quem comemora troca de pose; uns poucos vibram o jogo inteiro.
  float vibra = step(0.12 + outra * 0.8, uFesta) + step(0.965, outra); vMapUv = vec2((vMapUv.x + floor(sorte * ${TIPOS}.0)) / ${TIPOS}.0, vMapUv.y * 0.5 + (vibra > 0.5 ? 0.0 : 0.5)); vPele = outra;`).replace('#include <begin_vertex>', `#include <begin_vertex>
  float ritmo = uTempo * (1.6 + 5.5 * uFesta) + outra * 6.28; transformed.y += abs(sin(ritmo)) * (0.012 + 0.30 * uFesta * step(0.18, sorte)); transformed.x += sin(uTempo * (0.7 + outra) + sorte * 20.0) * 0.028 * step(0.5, uv.y);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPele; uniform float uLuz;').replace('#include <color_fragment>', `
  float forte = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), viva = (forte - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(forte, 0.001), roupa = (1.0 - smoothstep(0.14, 0.32, viva)) * smoothstep(0.12, 0.26, forte);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + 0.35 * vPele), diffuseColor.rgb * vColor.rgb * 1.5, roupa) * uLuz;`);
    };
  }
  esvaziar(): void { this.partes = []; }
  /** Enche um bloco, deixando as escadas livres. */
  encher(b: Bloco, filas: readonly Fila[], cheio: number, visita: boolean, sorte: () => number): THREE.InstancedMesh {
    const m: THREE.Matrix4[] = [], q = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Vector3();
    for (const f of filas) { const larg = largura(b, f.r), n = Math.floor((larg - 1.5) / 0.43); for (let i = 0; i < n; i++) { if (sorte() > cheio) continue; const o = entre(b, (0.75 + (i + 0.5 + (sorte() - 0.5) * 0.2) * ((larg - 1.5) / n)) / larg), [x, z] = lugar(o, f.r + (sorte() - 0.5) * 0.12), a = 0.94 + sorte() * 0.12; q.setFromAxisAngle(CIMA, Math.atan2(-o.nx, -o.nz)); m.push(new THREE.Matrix4().compose(p.set(x, f.y - 0.06 + sorte() * 0.08 + (sorte() < 0.12 ? 0.22 : 0), z), q, e.set(a * (sorte() < 0.5 ? -1 : 1), a, 1))); } }
    const im = new THREE.InstancedMesh(this.quadro, this.mat, m.length); m.forEach((x, i) => im.setMatrixAt(i, x)); im.computeBoundingSphere(); this.partes.push({ im, visita }); return im;
  }
  /** Veste o estádio com as cores do mandante; o visitante fica no seu canto. */
  vestir(casa: readonly string[], fora: readonly string[]): void {
    const r = criarSorte(11), cor = new THREE.Color();
    for (const { im, visita } of this.partes) { const l = visita ? fora : casa; for (let i = 0; i < im.count; i++) { const s = r(); if (s < 0.5) cor.set(l[0]!).multiplyScalar(0.5 + r() * 0.55); else if (s < 0.6) cor.set(l[1]!).multiplyScalar(0.45 + r() * 0.5); else if (s < 0.76) cor.setHSL(0.6 + r() * 0.1, 0.16, 0.11 + r() * 0.16); else if (s < 0.93) cor.setHSL(0.6, 0.04, 0.3 + r() * 0.4); else cor.setHSL(r(), 0.45, 0.2 + r() * 0.2); im.setColorAt(i, cor); } im.instanceColor!.needsUpdate = true; }
  }
}
const CIMA = new THREE.Vector3(0, 1, 0);
