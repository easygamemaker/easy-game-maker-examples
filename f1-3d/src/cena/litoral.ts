/** Litoral: mar com ondas e espuma, areia, coqueiros, prédios de praia, barcos e guarda-sóis. */
import * as THREE from 'three';
import { suave } from '../regras/comum.ts';
import type { Arvore } from './arvores.ts';
import { barra, caixa, corpo, juntar } from './malha.ts';
import { levantar, type Predio } from './predios.ts';
import { naReta, type Lugar } from './lugar.ts';
import { tex, variar } from './texturas.ts';

export const MAR = -6;
/** Areia seca com restos de grama nas dunas; perto da água ela escurece e a espuma vai e vem. */
export const areia = (beira = false): THREE.MeshStandardMaterial => variar(new THREE.MeshStandardMaterial({ map: tex('grama'), normalMap: tex('grama-relevo'), normalScale: new THREE.Vector2(0.45, 0.45), roughness: 1, envMapIntensity: 0.6 }), `areia-${beira}`, `
  float larga = ruido(vMundo.xz * 0.018) * 0.6 + ruido(vMundo.xz * 0.09) * 0.4, fina = ruido(vMundo.xz * 1.7), alto = vMundo.y - (${MAR.toFixed(1)});
  float mato = smoothstep(0.46, 0.62, larga + 0.12 * ruido(vMundo.xz * 0.6)) * smoothstep(3.0, 6.0, alto);
  // Ao lado do asfalto a grama é cuidada; perto do muro a areia toma conta.
  ${beira ? 'mato = 1.0 - smoothstep(4.5, 6.5, abs(vMapUv.x) * 3.0 - 6.5 + 4.0 * larga - 1.5 + fina);' : ''}
  vec3 graos = mix(vec3(0.62, 0.5, 0.33), vec3(0.78, 0.67, 0.48), larga) * (0.9 + 0.16 * fina);
  float longe = smoothstep(40.0, 220.0, distance(vMundo, cameraPosition)); vec3 verde = mix(diffuseColor.rgb * vec3(1.15, 1.05, 0.8), vec3(0.15, 0.2, 0.055), longe);
  diffuseColor.rgb = mix(graos, verde, mato);
  float onda = 0.55 + 0.4 * sin(uHora * 0.55 + ruido(vMundo.xz * 0.03) * 7.0) + 0.25 * ruido(vMundo.xz * 0.35);
  diffuseColor.rgb *= mix(0.52, 1.0, smoothstep(0.5, 1.5, alto - 0.35 * larga)) * (1.0 - 0.28 * uAgua);
  float espuma = smoothstep(0.0, 0.08, onda - alto) * smoothstep(0.75, 0.15, onda - alto + 0.5 * ruido(vMundo.xz * 1.3 + uHora * 0.2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.95), clamp(espuma, 0.0, 1.0) * 0.9);`, `
  roughnessFactor = mix(0.35, 1.0, smoothstep(0.4, 1.6, vMundo.y - (${MAR.toFixed(1)})));`);
const agua = (): THREE.MeshStandardMaterial => variar(new THREE.MeshStandardMaterial({ map: tex('grama'), vertexColors: true, roughness: 0.16, metalness: 0, envMapIntensity: 1.1 }), 'mar', `
  float d = distance(vMundo, cameraPosition), raso = vColor.r, manchas = ruido(vMundo.xz * 0.006) * 0.6 + ruido(vMundo.xz * 0.021) * 0.4;
  diffuseColor.rgb = mix(vec3(0.008, 0.075, 0.135), vec3(0.035, 0.36, 0.38), clamp(raso + (manchas - 0.5) * 0.3, 0.0, 1.0)) * (1.0 - 0.35 * uNuvem);
  // Carneirinhos ao longe e as linhas de arrebentação no raso.
  float crista = ruido(vMundo.xz * vec2(0.05, 0.19) + vec2(uHora * 0.12, uHora * 0.3)) * ruido(vMundo.xz * vec2(0.31, 0.7) - uHora * 0.25); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.9, 0.92), smoothstep(0.5, 0.66, crista + raso * 0.12) * (0.45 + 0.35 * uChuva));
  float linha = sin(raso * 34.0 + uHora * 0.8 + ruido(vMundo.xz * 0.04) * 5.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 0.96), smoothstep(0.82, 0.98, linha) * smoothstep(0.55, 0.85, raso) * step(0.3, ruido(vMundo.xz * 0.12 + uHora * 0.05)) * 0.85);`, `
  roughnessFactor = mix(0.13, 0.3, smoothstep(80.0, 900.0, distance(vMundo, cameraPosition)) + 0.3 * uNuvem);`, `
  { vec2 p = vMundo.xz, a = vec2(uHora * 0.5, uHora * 0.8); float e = 0.35, f = 1.0 / (1.0 + distance(vMundo, cameraPosition) * 0.008);
    #define ALT(q) (ruido((q) * 0.11 + a * 0.12) * 2.2 + ruido((q) * vec2(0.42, 0.55) - a * 0.35) * 0.7 + ruido((q) * 1.6 + a) * 0.16)
    float h = ALT(p); vec3 n = normalize(vec3((h - ALT(p + vec2(e, 0.0))) * f, e * 1.6, (h - ALT(p + vec2(0.0, e))) * f)); normal = normalize((viewMatrix * vec4(n, 0.0)).xyz); }`);

function mar(l: Lugar): void {
  const p = l.pista, m = 720, x0 = Math.min(...p.x) - m, x1 = Math.max(...p.x) + m, z0 = Math.min(...p.z) - m, z1 = Math.max(...p.z) + m, nx = Math.ceil((x1 - x0) / 36), nz = Math.ceil((z1 - z0) / 36), F = 3200;
  // Malha fina perto da costa, para o tom do raso, e uma moldura larga até o horizonte.
  const xs = [-F, ...Array.from({ length: nx + 1 }, (_, i) => x0 + ((x1 - x0) * i) / nx), F], zs = [-F, ...Array.from({ length: nz + 1 }, (_, i) => z0 + ((z1 - z0) * i) / nz), F], pos: number[] = [], cor: number[] = [], uv: number[] = [], ix: number[] = [], w = xs.length;
  zs.forEach((z, j) => xs.forEach((x, i) => { const dentro = i > 0 && i < w - 1 && j > 0 && j < zs.length - 1, r = dentro ? suave(-9, 0.4, l.altura(x, z).y - MAR) : 0; pos.push(x, MAR, z); cor.push(r, r, r); uv.push(0, 0); if (i && j) { const q = j * w + i; ix.push(q - w - 1, q - 1, q - w, q - w, q - 1, q); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); l.por(g, agua(), false, false);
}
function barcos(l: Lugar): void {
  const casco = corpo([[-4.6, 0.1, 1.2, 1.1, 1.5], [0, -0.2, 1.1, 1.3, 1.75], [3.4, 0, 1.25, 0.7, 1.1], [5.4, 0.7, 1.45, 0.06, 0.12]], '#f4f3ef'), pano = (pts: readonly (readonly [number, number, number])[]): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(() => [0.95, 0.94, 0.9]), 3)); return g; };
  const g = juntar([casco, caixa(1.7, 0.7, 3, 0, 1.5, -0.6, '#d9dcdd'), barra([0, 1.2, 0.8], [0, 14, 0.8], 0.08, '#8f969c'), barra([0, 2.3, 0.8], [0.5, 2.2, -4], 0.07, '#8f969c'), pano([[0, 2.5, 0.6], [0, 13.6, 0.7], [0.5, 2.4, -3.9]]), pano([[0, 13, 1], [0, 1.7, 5.2], [0.35, 2.1, 1.1]])]);
  const p = l.pista, o = new THREE.Object3D(), n = l.leve ? 18 : 46, im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), n); let k = 0;
  for (let t = 0; t < 900 && k < n; t++) { const q = Math.floor(l.acaso() * p.n), a = l.acaso() * 6.283, d = 130 + l.acaso() * 420, x = p.x[q]! + Math.cos(a) * d, z = p.z[q]! + Math.sin(a) * d; if (l.altura(x, z).y > MAR - 2.6) continue; o.position.set(x, MAR - 0.25, z); o.rotation.set(0, l.acaso() * 6.283, (l.acaso() - 0.5) * 0.16); o.scale.setScalar(0.8 + l.acaso() * 0.9); o.updateMatrix(); im.setMatrixAt(k++, o.matrix); }
  im.count = k; im.computeBoundingSphere(); l.grupo.add(im);
}
function praia(l: Lugar): void {
  const cone = new THREE.ConeGeometry(1.5, 0.55, 8, 1, true).translate(0, 2.35, 0).toNonIndexed(); cone.deleteAttribute('uv'); const c = new Float32Array(cone.getAttribute('position').count * 3); for (let i = 0; i < c.length / 3; i++) c.fill(Math.floor(i / 3) % 2 ? 1 : 0.55, i * 3, i * 3 + 3); cone.setAttribute('color', new THREE.BufferAttribute(c, 3)); cone.computeVertexNormals();
  const g = juntar([cone, barra([0, -0.3, 0], [0, 2.5, 0], 0.04, '#f0f0ec'), caixa(0.8, 0.12, 2, 1.1, 0.3, 0.3, '#e9e7df'), caixa(0.8, 0.12, 2, -1.1, 0.3, 0.3, '#e9e7df')]), p = l.pista, o = new THREE.Object3D(), n = l.leve ? 90 : 320, cores = ['#d8412f', '#f0b323', '#2a86c8', '#ffffff', '#1f9a83', '#e8703a'].map((x) => new THREE.Color(x)), im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), n); let k = 0;
  for (let t = 0; t < 9000 && k < n; t++) { const q = Math.floor(l.acaso() * p.n), a = l.acaso() * 6.283, d = 40 + l.acaso() * 170, x = p.x[q]! + Math.cos(a) * d, z = p.z[q]! + Math.sin(a) * d, h = l.altura(x, z).y - MAR; if (h < 1.7 || h > 3.4) continue; o.position.set(x, h + MAR, z); o.rotation.y = l.acaso() * 6.283; o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k++, cores[Math.floor(l.acaso() * cores.length)]!); }
  im.count = k; im.computeBoundingSphere(); l.grupo.add(im);
}
function vila(l: Lugar): void {
  const p = l.pista, lista: Predio[] = [];
  for (let s = 0; s < p.comprimento; s += 21) for (const lado of [1, -1]) {
    if (l.acaso() < 0.42) continue; const largo = 15 + l.acaso() * 14, fundo = 13 + l.acaso() * 6, w = p.mundo(s + l.acaso() * 8, lado * (p.muro + 16 + fundo / 2 + l.acaso() * 26)), h = l.altura(w.x, w.z);
    // A cidadezinha se junta em alguns trechos; no resto fica a praia aberta.
    if (Math.sin(s * 0.0046 + lado * 1.3) < 0.1 || h.y < MAR + 4 || h.perto < p.muro + 11 + Math.hypot(largo, fundo) / 2 || naReta(l, w.x, w.z) || lista.some((o) => Math.hypot(o.x - w.x, o.z - w.z) < (o.largo + largo) * 0.56)) continue;
    lista.push({ x: w.x, y: h.y - 1.2, z: w.z, giro: w.rumo + Math.PI / 2, largo, fundo, alto: 8 + Math.floor(l.acaso() ** 1.4 * 5) * 3.4, tipo: Math.floor(l.acaso() * 4), tom: 0.86 + l.acaso() * 0.14 });
  }
  if (!lista.length) return; const q = levantar(lista, 'mar', 14, ['#b5623f', '#c4764c', '#d8d3c6', '#e4e0d6'], l.acaso); for (const f of q.paredes) l.por(f.g, f.m, true); l.por(q.telhado, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true);
}
/** Fileiras junto do muro e touceiras pela areia. */
export function coqueiros(l: Lugar): Arvore[] {
  const p = l.pista, r: Arvore[] = [], tenta = (x: number, z: number, folga: number): void => { const h = l.altura(x, z); if (h.perto < p.muro + folga || h.y < MAR + 1.6 || (naReta(l, x, z) && h.perto < p.muro + 48)) return; r.push({ x, y: h.y - 0.1, z, giro: l.acaso() * 6.3, escala: 0.75 + l.acaso() * 0.5, cor: new THREE.Color().setHSL(0.2 + l.acaso() * 0.06, 0.25, 0.86 + l.acaso() * 0.12).multiplyScalar(1.15) }); };
  for (let s = 0; s < p.comprimento; s += 13) for (const lado of [1, -1]) if (l.acaso() < 0.72) { const w = p.mundo(s + l.acaso() * 4, lado * (p.muro + 5.5 + l.acaso() * 5)); tenta(w.x, w.z, 4); }
  for (let k = 0; k < 330; k++) { const q = Math.floor(l.acaso() * p.n), a = l.acaso() * 6.283, d = 30 + l.acaso() * 150, x = p.x[q]! + Math.cos(a) * d, z = p.z[q]! + Math.sin(a) * d; for (let i = 0; i < 1 + l.acaso() * 3; i++) tenta(x + l.acaso() * 9, z + l.acaso() * 9, 7); }
  return r;
}
export function litoral(l: Lugar): void { mar(l); barcos(l); praia(l); vila(l); }
