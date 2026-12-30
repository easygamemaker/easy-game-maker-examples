/** O que um circuito empresta a quem monta a paisagem em volta dele. */
import type * as THREE from 'three';
import type { Pista } from '../regras/pista.ts';
export interface Lugar {
  readonly pista: Pista; readonly grupo: THREE.Object3D; readonly acaso: () => number; readonly leve: boolean; readonly sombra: boolean;
  /** Altura do chão e distância até o meio da pista mais próxima. */ readonly altura: (x: number, z: number) => { y: number; perto: number };
  readonly por: (g: THREE.BufferGeometry, m: THREE.Material, projeta?: boolean, recebe?: boolean) => THREE.Mesh;
}
/** Verdadeiro nos lugares da reta onde ficam boxes e arquibancadas. */
export const naReta = (l: Lugar, x: number, z: number): boolean => { const p = l.pista, d = p.projetar(x, z); return Math.abs(p.diferenca(d.s, 0)) < 480; };
