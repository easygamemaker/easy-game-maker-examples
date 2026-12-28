import * as THREE from 'three';
import type { Botijao } from './logica';
import type { Fase } from './niveis';

/** O botijão de gás de cozinha: corpo bojudo, alça com vazado, pé e registro. */
const PERFIL: readonly (readonly [number, number])[] = [
  [0.0, 0.03], [0.1, 0.03], [0.15, 0.06], [0.178, 0.11], [0.182, 0.17], [0.182, 0.27], [0.176, 0.325], [0.15, 0.37], [0.1, 0.4], [0.04, 0.412], [0, 0.412],
];

export interface Botijoes {
  readonly grupo: THREE.Group;
  mostrar(lista: readonly Botijao[]): void;
  fase(f: Fase): void;
}

export function criarBotijoes(lista: readonly Botijao[]): Botijoes {
  const grupo = new THREE.Group();
  const pintura = new THREE.MeshStandardMaterial({ color: '#2f6ea3', roughness: 0.42, metalness: 0.35 });
  const ferro = new THREE.MeshStandardMaterial({ color: '#a08a5a', roughness: 0.4, metalness: 0.9 });
  const corpo = new THREE.LatheGeometry(PERFIL.map(([x, y]) => new THREE.Vector2(x, y)), 32);
  const pe = new THREE.CylinderGeometry(0.125, 0.135, 0.07, 28, 1, true);
  const alca = new THREE.CylinderGeometry(0.105, 0.115, 0.11, 24, 1, true, 0.5, 5.3);
  const registro = new THREE.CylinderGeometry(0.022, 0.03, 0.07, 12);
  pintura.side = THREE.DoubleSide;
  const pecas = lista.map((b, n) => {
    const g = new THREE.Group();
    const por = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number): void => {
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    };
    por(corpo, pintura, 0);
    por(pe, pintura, 0.035);
    por(alca, pintura, 0.455);
    por(registro, ferro, 0.44);
    g.position.set(b.pos.x, b.pos.y, b.pos.z);
    g.rotation.y = n * 2.1;
    grupo.add(g);
    return g;
  });
  return {
    grupo,
    mostrar(agora): void {
      agora.forEach((b, n) => {
        const g = pecas[n];
        if (g) g.visible = b.inteiro;
      });
    },
    fase(f): void {
      const liso = f.acabamento === 'liso';
      pintura.roughness = liso ? 0.9 : 0.42;
      pintura.metalness = liso ? 0 : 0.35;
    },
  };
}
