/** Capim em volume dos dois lados da pista, só em volta do carro. As fileiras de trás passam para a frente. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { sorteio } from '../regras/comum.ts';
import type { Pista } from '../regras/pista.ts';

const FILEIRAS = 92, PASSO = 1, ATRAS = 12;
function touca(): THREE.BufferGeometry {
  const a = sorteio(3), p: number[] = [], n: number[] = [], c: number[] = [];
  for (let i = 0; i < 9; i++) { const t = a() * 6.28, r = a() * 0.34, x = Math.cos(t) * r, z = Math.sin(t) * r, g = a() * 6.28, w = 0.013 + a() * 0.01, h = 0.05 + a() * 0.08, tx = Math.cos(g) * w, tz = Math.sin(g) * w, ix = (a() - 0.5) * 0.12, iz = (a() - 0.5) * 0.12;
    p.push(x - tx, -0.02, z - tz, x + tx, -0.02, z + tz, x + ix, h, z + iz); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); const k = 0.8 + a() * 0.5; c.push(0.1 * k, 0.17 * k, 0.03, 0.1 * k, 0.17 * k, 0.03, 0.25 * k, 0.36 * k, 0.08); }
  const g = new THREE.BufferGeometry(); for (const [k, d] of [['position', p], ['normal', n], ['color', c]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(d, 3)); return g;
}
export class Capim {
  private readonly malha: THREE.InstancedMesh; private readonly o = new THREE.Object3D(); private ultima = -1e9; private readonly acaso = sorteio(17); private readonly porFila: number;
  constructor(private readonly grupo: THREE.Object3D, private readonly pista: Pista, denso: boolean, tom: string) {
    this.porFila = denso ? 60 : 26; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, color: tom, envMapIntensity: 0.6 });
    this.malha = new THREE.InstancedMesh(touca(), m, FILEIRAS * this.porFila); this.malha.frustumCulled = false; this.malha.receiveShadow = true; grupo.add(this.malha);
  }
  passar(s: number): void {
    const f = Math.floor(s / PASSO) - ATRAS, n = f - this.ultima; if (n === 0) return; const todas = Math.abs(n) >= FILEIRAS, p = this.pista, m = p.largura / 2;
    for (let k = todas ? 0 : n > 0 ? FILEIRAS - n : 0; k < (todas || n > 0 ? FILEIRAS : -n); k++) {
      const fila = f + k, linha = ((fila % FILEIRAS) + FILEIRAS) % FILEIRAS;
      for (let i = 0; i < this.porFila; i++) {
        const l = i % 2 ? 1 : -1, q = fila * PASSO + this.acaso(), d = p.diferenca(q, 0), fora = p.muroEm(d, l), u = this.acaso(), lado = l * (m + 1.45 + (fora - m - 1.7) * (i % 5 === 0 ? 1 - 0.12 * u : u ** 1.5)), w = p.mundo(q, lado), some = l === p.box.lado && p.box.dentro(d) ? 0 : 1;
        this.o.position.set(w.x, w.y - 0.03, w.z); this.o.rotation.y = u * 40; const e = (0.75 + this.acaso() * 0.7) * some * (i % 5 === 0 ? 1.5 : 1); this.o.scale.set(e * 1.2, e, e * 1.2); this.o.updateMatrix(); this.malha.setMatrixAt(linha * this.porFila + i, this.o.matrix);
      }
    }
    this.ultima = f; this.malha.instanceMatrix.needsUpdate = true;
  }
  soltar(): void { this.grupo.remove(this.malha); this.malha.geometry.dispose(); (this.malha.material as THREE.Material).dispose(); this.malha.dispose(); }
}
