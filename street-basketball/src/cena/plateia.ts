/** Torcida: gente fotografada, em cartões que viram para a câmera. */
import * as THREE from 'three';
import { sorteio } from '../jogo/quadra.ts';

export interface Lugar { x: number; y: number; z: number }

/** Gente fotografada em duas poses: assistindo e comemorando. */
export class Plateia {
  readonly malha: THREE.Mesh;
  private readonly u = { uFesta: { value: 0 }, uTempo: { value: 0 } };
  private alvo = 0;
  constructor(lugares: readonly Lugar[], luz: readonly [number, number, number] = [1, 0.97, 0.92]) {
    const acaso = sorteio(5), pos: number[] = [], largo: number[] = [], uv: number[] = [], jeito: number[] = [], cor: number[] = [], idx: number[] = [];
    lugares.forEach((l, i) => {
      const quem = Math.floor(acaso() * 8), tam = 0.94 + acaso() * 0.1, w = 0.56 * tam, h = 2.24 * tam, vira = acaso() < 0.5, tom = 0.75 + acaso() * 0.3, f = acaso();
      for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { pos.push(l.x, l.y + b * h, l.z); largo.push(a * w); uv.push((quem + (vira ? 1 - (a + 1) / 2 : (a + 1) / 2)) / 8, b); jeito.push(f, b); cor.push(tom * luz[0], tom * luz[1], tom * luz[2]); }
      idx.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('largo', new THREE.Float32BufferAttribute(largo, 1)); g.setAttribute('jeito', new THREE.Float32BufferAttribute(jeito, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx);
    const t = new THREE.TextureLoader().load('./tex/plateia.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (p) => {
      Object.assign(p.uniforms, this.u);
      p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 jeito; attribute float largo; uniform float uFesta; uniform float uTempo;')
        // A folha tem as duas poses empilhadas: em cima assistindo, embaixo comemorando.
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nfloat festa = step(jeito.x * 0.85 + 0.08, uFesta); vMapUv = vec2(uv.x, uv.y * 0.5 + (festa > 0.5 ? 0.0 : 0.5));')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += festa * abs(sin(uTempo * (6.0 + jeito.x * 3.0) + jeito.x * 40.0)) * 0.16; // Cada pessoa vira de frente para a câmera, sem inclinar.\nvec2 dir = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0])); transformed.xz += dir * (largo + jeito.y * sin(uTempo * (0.8 + jeito.x) + jeito.x * 50.0) * 0.025);');
    };
    this.malha = new THREE.Mesh(g, m);
  }
  vibrar(forca: number): void { this.alvo = Math.max(this.alvo, forca); }
  passar(dt: number): void { this.u.uTempo.value += dt; this.alvo = Math.max(0, this.alvo - dt * 0.38); this.u.uFesta.value += (Math.min(1, this.alvo) - this.u.uFesta.value) * Math.min(1, dt * 7); }
}
