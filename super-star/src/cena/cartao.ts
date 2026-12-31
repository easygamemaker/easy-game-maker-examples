/** O cartão na mão levantada do árbitro. */
import * as THREE from 'three';
import type { Gesto } from '../jogo/gestos.ts';
const COR = { amarelo: '#ffd21f', vermelho: '#e02020' } as const;
export class Cartao {
  readonly malha = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.125, 0.004), new THREE.MeshStandardMaterial({ roughness: 0.6 }));
  constructor() { this.malha.visible = false; }
  cor(c: keyof typeof COR): void { this.malha.material.color.set(COR[c]); this.malha.material.emissive.set(COR[c]).multiplyScalar(0.25); }
  passar(g: Gesto | null, mao: readonly [THREE.Object3D, THREE.Object3D], rumo: number): void {
    const v = this.malha.visible = g?.nome === 'cartao' && g.t > 0.35 && g.t < g.dur - 0.25; if (!v) return;
    mao[0].getWorldPosition(p); mao[1].getWorldPosition(q); const m = this.malha.position.copy(p.y > q.y ? p : q); m.y += 0.13; this.malha.rotation.set(0, rumo, 0);
  }
}
const p = new THREE.Vector3(), q = new THREE.Vector3();
