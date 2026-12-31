/** O contorno arredondado do estádio, e superfícies varridas ao longo dele. */
import * as THREE from 'three';
import { NUCLEO } from './sol.ts';

/** Um lugar do contorno: o centro da curva e a direção para fora. O ponto a `r` metros é `c + n * r`. */
export interface Ponto { cx: number; cz: number; nx: number; nz: number }
/** Um bloco de arquibancada, entre duas escadas. */
export interface Bloco { a: Ponto; b: Ponto; curva: boolean }
export const lugar = (p: Ponto, r: number): [number, number] => [p.cx + p.nx * r, p.cz + p.nz * r];
export const entre = (b: Bloco, f: number): Ponto => {
  if (!b.curva) return { cx: b.a.cx + (b.b.cx - b.a.cx) * f, cz: b.a.cz + (b.b.cz - b.a.cz) * f, nx: b.a.nx, nz: b.a.nz };
  const u = Math.atan2(b.a.nz, b.a.nx), d = Math.atan2(b.a.nx * b.b.nz - b.a.nz * b.b.nx, b.a.nx * b.b.nx + b.a.nz * b.b.nz); return { cx: b.a.cx, cz: b.a.cz, nx: Math.cos(u + d * f), nz: Math.sin(u + d * f) };
};
/** Comprimento do bloco no raio `r`. */
export const largura = (b: Bloco, r: number): number => (b.curva ? Math.acos(Math.min(1, b.a.nx * b.b.nx + b.a.nz * b.b.nz)) * r : Math.hypot(b.b.cx - b.a.cx, b.b.cz - b.a.cz));

export function blocos(): Bloco[] {
  const { x, z } = NUCLEO, l: Bloco[] = [], reta = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, n: number): void => { for (let i = 0; i < n; i++) { const p = (f: number): Ponto => ({ cx: x0 + (x1 - x0) * f, cz: z0 + (z1 - z0) * f, nx, nz }); l.push({ a: p(i / n), b: p((i + 1) / n), curva: false }); } };
  const canto = (cx: number, cz: number, g: number): void => { for (let i = 0; i < 2; i++) { const p = (k: number): Ponto => ({ cx, cz, nx: Math.cos(g + (k * Math.PI) / 4), nz: Math.sin(g + (k * Math.PI) / 4) }); l.push({ a: p(i), b: p(i + 1), curva: true }); } };
  reta(-x, -z, x, -z, 0, -1, 7); canto(x, -z, -Math.PI / 2); reta(x, -z, x, z, 1, 0, 4); canto(x, z, 0); reta(x, z, -x, z, 0, 1, 7); canto(-x, z, Math.PI / 2); reta(-x, z, -x, -z, -1, 0, 4); canto(-x, -z, Math.PI);
  return l;
}
/** Os blocos do lado da câmera de TV: ela filma de dentro deles. */
export const doLadoDaTv = (b: Bloco): boolean => entre(b, 0.5).nz > 0.5;

/** Varre um perfil `[raio, altura][]` ao longo dos blocos, com faces planas. O uv é (metros pelo contorno, posição no perfil). */
export function varrer(l: readonly Bloco[], perfil: readonly (readonly [number, number])[], passos = 6): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let s = 0;
  for (const b of l) {
    const n = b.curva ? passos : 1, comp = largura(b, perfil[0]![0]);
    for (let i = 0; i < n; i++) for (let k = 0; k + 1 < perfil.length; k++) { const o = pos.length / 3; for (const [f, j] of [[i / n, k], [(i + 1) / n, k], [(i + 1) / n, k + 1], [i / n, k + 1]] as const) { const [r, y] = perfil[j]!, [x, z] = lugar(entre(b, f), r); pos.push(x, y, z); uv.push(s + comp * f, j / (perfil.length - 1)); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    s += comp;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
