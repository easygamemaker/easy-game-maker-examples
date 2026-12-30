/** Prédios de fachada fotografada, juntos numa malha por fachada, com telhado, casa de máquinas e caixa d'água. */
import * as THREE from 'three';
import { caixa, juntar } from './malha.ts';
import { tex, type Nome } from './texturas.ts';

export interface Predio { readonly x: number; readonly y: number; readonly z: number; readonly giro: number; readonly largo: number; readonly fundo: number; readonly alto: number; readonly tipo: number; readonly tom: number }
/** Uma caixa sem tampa cuja fachada se repete a cada `modulo` metros, em janelas inteiras. */
function paredes(p: Predio, modulo: number, pos: number[], nor: number[], uv: number[], cor: number[]): void {
  const c = Math.cos(p.giro), s = Math.sin(p.giro), a = p.largo / 2, b = p.fundo / 2, v = Math.max(0.25, Math.round((p.alto / modulo) * 4) / 4);
  for (const [x0, z0, x1, z1, nx, nz] of [[-a, b, a, b, 0, 1], [a, b, a, -b, 1, 0], [a, -b, -a, -b, 0, -1], [-a, -b, -a, b, -1, 0]] as const) {
    const u = Math.max(0.25, Math.round((Math.hypot(x1 - x0, z1 - z0) / modulo) * 4) / 4), k = [[x0, 0, z0, 0, 0], [x1, 0, z1, u, 0], [x1, p.alto, z1, u, v], [x0, p.alto, z0, 0, v]] as const;
    for (const i of [0, 1, 2, 0, 2, 3]) { const [x, y, z, uu, vv] = k[i]!, t = p.tom * (0.72 + 0.28 * Math.min(1, y / 14)); pos.push(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c); nor.push(nx * c + nz * s, 0, -nx * s + nz * c); uv.push(uu + p.tipo * 0.25, vv); cor.push(t, t, t); }
  }
}
export interface Quarteirao { readonly paredes: readonly { g: THREE.BufferGeometry; m: THREE.MeshStandardMaterial }[]; readonly telhado: THREE.BufferGeometry; readonly luzes: readonly (readonly [number, number, number])[] }
export function levantar(lista: readonly Predio[], nome: 'noite' | 'mar', modulo: number, telha: readonly string[], acaso: () => number): Quarteirao {
  const lado: THREE.BufferGeometry[] = [], luzes: [number, number, number][] = [], noite = nome === 'noite';
  for (const p of lista) {
    const poe = (g: THREE.BufferGeometry): void => { lado.push(g.rotateY(p.giro).translate(p.x, p.y, p.z)); }, cor = telha[Math.floor(acaso() * telha.length)]!;
    poe(caixa(p.largo + 0.7, 0.9, p.fundo + 0.7, 0, p.alto + 0.45, 0, cor)); const w = p.largo * (0.2 + acaso() * 0.25), h = 2.4 + acaso() * 2.2; poe(caixa(w, h, p.fundo * 0.4, (acaso() - 0.5) * p.largo * 0.4, p.alto + 0.9 + h / 2, (acaso() - 0.5) * p.fundo * 0.3, cor));
    if (noite && p.alto > 58) { poe(caixa(0.35, 14, 0.35, 0, p.alto + 8, 0, '#2a2d33')); luzes.push([p.x, p.y + p.alto + 15.4, p.z]); }
  }
  const frente = [0, 1, 2, 3].flatMap((k) => {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], cor: number[] = []; for (const p of lista) if (p.tipo === k) paredes(p, modulo, pos, nor, uv, cor); if (!pos.length) return [];
    const g = new THREE.BufferGeometry(); for (const [n, d, t] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cor, 3]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(d, t));
    const mapa = tex(`fachada-${nome}-${k}` as Nome); return [{ g, m: new THREE.MeshStandardMaterial({ map: mapa, vertexColors: true, roughness: noite ? 0.45 : 0.8, ...(noite ? { emissiveMap: mapa, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.15 } : {}) }) }];
  });
  return { paredes: frente, telhado: juntar(lado), luzes };
}
