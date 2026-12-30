/** Peças de malha montadas em código, até chegarem os modelos definitivos. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Corte = readonly [z: number, y0: number, y1: number, meia0: number, meia1: number];
function pintar(g: THREE.BufferGeometry, cor: string): THREE.BufferGeometry {
  const c = new THREE.Color(cor), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g;
}
/** Corpo que liga cortes ao longo de Z; cada corte é um retângulo de cantos chanfrados. */
export function corpo(cortes: readonly Corte[], cor: string, x = 0): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (const [z, y0, y1, a, b] of cortes) {
    const h = y1 - y0, c = Math.min(h, a, b) * 0.35;
    for (const [px, py] of [[a - c, y0], [a, y0 + c], [b, y1 - c], [b - c, y1], [-b + c, y1], [-b, y1 - c], [-a, y0 + c], [-a + c, y0]] as const) pos.push(px + x, py, z);
  }
  for (let k = 0; k < cortes.length - 1; k++) for (let i = 0; i < 8; i++) { const p = k * 8 + i, q = k * 8 + ((i + 1) % 8); idx.push(p, q, q + 8, p, q + 8, p + 8); }
  const fim = (cortes.length - 1) * 8;
  for (let i = 1; i < 7; i++) { idx.push(0, i + 1, i); idx.push(fim, fim + i, fim + i + 1); }
  // Os cortes vêm da frente para trás ou de trás para a frente: acerta a face para fora.
  if (cortes[0]![0] > cortes.at(-1)![0]) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const r = g.toNonIndexed(); r.computeVertexNormals(); return pintar(r, cor);
}
export function caixa(l: number, a: number, p: number, x: number, y: number, z: number, cor: string, giro = 0): THREE.BufferGeometry {
  return pintar(new THREE.BoxGeometry(l, a, p).rotateX(giro).translate(x, y, z).toNonIndexed(), cor);
}
export function bola(r: number, x: number, y: number, z: number, cor: string): THREE.BufferGeometry { return pintar(new THREE.SphereGeometry(r, 14, 10).translate(x, y, z).toNonIndexed(), cor); }
export function barra(de: readonly [number, number, number], ate: readonly [number, number, number], r: number, cor: string): THREE.BufferGeometry {
  const a = new THREE.Vector3(...de), b = new THREE.Vector3(...ate), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return pintar(g.toNonIndexed(), cor);
}
export const juntar = (partes: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(partes)!;

/** Textura quadrada desenhada em código, que se repete. */
export function desenhar(lado: number, pintura: (c: CanvasRenderingContext2D, n: number) => void, repete: readonly [number, number] = [1, 1]): THREE.CanvasTexture {
  const t = document.createElement('canvas'); t.width = t.height = lado; pintura(t.getContext('2d')!, lado);
  const r = new THREE.CanvasTexture(t); r.colorSpace = THREE.SRGBColorSpace; r.wrapS = r.wrapT = THREE.RepeatWrapping; r.repeat.set(...repete); r.anisotropy = 8;
  return r;
}
export function granulado(c: CanvasRenderingContext2D, n: number, base: string, forca: number, quantos: number, acaso: () => number): void {
  c.fillStyle = base; c.fillRect(0, 0, n, n);
  for (let i = 0; i < quantos; i++) { const claro = acaso() > 0.5; c.fillStyle = `rgba(${claro ? '255,255,255' : '0,0,0'},${acaso() * forca})`; const t = 1 + acaso() * 2; c.fillRect(acaso() * n, acaso() * n, t, t); }
}
