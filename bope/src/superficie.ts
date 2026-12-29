import * as THREE from 'three';
import { chao, raioCaixa, type Caixa, type Ponto } from './logica';

export function normalNa(p: Ponto, caixas: readonly Caixa[]): THREE.Vector3 {
  // A face mais próxima do ponto, entre as caixas que ele toca.
  let melhor = { falta: 0.02, n: new THREE.Vector3(0, 1, 0) };
  for (const c of caixas) {
    if (raioCaixa(p, { x: 0, y: 1, z: 0 }, { min: { x: c.min.x - 0.02, y: c.min.y - 0.02, z: c.min.z - 0.02 }, max: { x: c.max.x + 0.02, y: c.max.y + 0.02, z: c.max.z + 0.02 } }) > 0) continue;
    for (const e of ['x', 'y', 'z'] as const)
      for (const lado of ['min', 'max'] as const) {
        const falta = Math.abs(p[e] - c[lado][e]);
        if (falta < melhor.falta) melhor = { falta, n: new THREE.Vector3().setComponent('xyz'.indexOf(e), lado === 'min' ? -1 : 1) };
      }
  }
  return melhor.n;
}

/** Onde a reta encontra o piso do morro, que não é uma caixa. */
export function raioPiso(o: Ponto, d: Ponto, limite: number): number {
  for (let t = 0.5; t < limite; t += 0.5) if (o.y + d.y * t < chao(o.z + d.z * t)) return t - 0.25;
  return Infinity;
}
