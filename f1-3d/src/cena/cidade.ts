/** Cidade à noite: quarteirões acesos dos dois lados, refletores em torre, tela de proteção e ruas de concreto. */
import * as THREE from 'three';
import { barra, caixa, desenhar, juntar } from './malha.ts';
import { levantar, type Predio } from './predios.ts';
import { naReta, type Lugar } from './lugar.ts';
import { tex, variar } from './texturas.ts';

/** Metros entre as torres de luz; o asfalto usa o mesmo número para clarear debaixo delas. */
export const VAO = 48;
export const concreto = (tom: string): THREE.MeshStandardMaterial => variar(new THREE.MeshStandardMaterial({ map: tex('asfalto'), roughness: 0.9, color: tom }), 'concreto', `
  float larga = ruido(vMundo.xz * 0.05) * 0.6 + ruido(vMundo.xz * 0.4) * 0.4; vec2 q = abs(fract(vMundo.xz / 5.0) - 0.5); float junta = smoothstep(0.488, 0.497, max(q.x, q.y));
  diffuseColor.rgb *= (0.75 + 0.45 * larga) * (1.0 - 0.45 * junta) * (1.0 - 0.45 * uAgua);`, `roughnessFactor = mix(roughnessFactor, 0.25, min(1.0, uAgua * 1.4) * 0.8);`);

function quarteiroes(l: Lugar): void {
  const p = l.pista, lista: Predio[] = [], cabe = (x: number, z: number, r: number, folga: number): boolean => { const h = l.altura(x, z); return h.perto > p.muro + folga + r && !lista.some((o) => Math.hypot(o.x - x, o.z - z) < (Math.hypot(o.largo, o.fundo) / 2 + r) * 0.8); };
  const ergue = (x: number, z: number, giro: number, largo: number, fundo: number, alto: number): void => { lista.push({ x, y: l.altura(x, z).y - 0.6, z, giro, largo, fundo, alto, tipo: Math.floor(l.acaso() * 4), tom: 0.8 + l.acaso() * 0.35 }); };
  // Primeira fila, de frente para a rua.
  for (let s = 0; s < p.comprimento; s += 9) for (const lado of [1, -1]) {
    const largo = 18 + l.acaso() * 16, fundo = 16 + l.acaso() * 10, w = p.mundo(s, lado * (p.muro + 7 + fundo / 2 + l.acaso() * 3)), r = Math.max(largo, fundo) / 2;
    if (cabe(w.x, w.z, r * 0.9, 4) && !(naReta(l, w.x, w.z) && l.altura(w.x, w.z).perto < p.muro + 62)) ergue(w.x, w.z, w.rumo + Math.PI / 2, largo, fundo, 14 + l.acaso() ** 1.8 * 46);
  }
  // Torres mais altas atrás, que fecham o horizonte.
  const x0 = Math.min(...p.x) - 520, x1 = Math.max(...p.x) + 520, z0 = Math.min(...p.z) - 520, z1 = Math.max(...p.z) + 520;
  for (let t = 0; t < (l.leve ? 700 : 2200) && lista.length < (l.leve ? 220 : 520); t++) { const x = x0 + l.acaso() * (x1 - x0), z = z0 + l.acaso() * (z1 - z0), w = 18 + l.acaso() * 18, d = 18 + l.acaso() * 16; if (cabe(x, z, Math.max(w, d) / 2, 32)) ergue(x, z, Math.round(l.acaso() * 3) * 0.12, w, d, 26 + l.acaso() ** 2.2 * 105); }
  const q = levantar(lista, 'noite', 30, ['#1b1e24', '#23262c', '#2a2b2e'], l.acaso); for (const f of q.paredes) l.por(f.g, f.m, false, false); l.por(q.telhado, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), false, false);
  if (q.luzes.length) l.por(juntar(q.luzes.map(([x, y, z]) => caixa(0.8, 0.8, 0.8, x, y, z, '#ffffff'))), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.2, 0.12) }), false, false);
}
function torres(l: Lugar): void {
  const p = l.pista, ferro: THREE.BufferGeometry[] = [], luz: THREE.BufferGeometry[] = [], brilho: number[] = [];
  for (let k = 0; k < Math.floor(p.comprimento / VAO); k++) {
    const s = (k + 0.5) * VAO, lado = k % 2 ? 1 : -1, d = Math.abs(p.diferenca(s, 0)); if (d < 480 && lado === p.box.lado) continue; const w = p.mundo(s, lado * (p.muro + (d < 260 ? 3.4 : 1.8))), y = w.y + 13, fx = Math.cos(w.rumo) * -lado, fz = -Math.sin(w.rumo) * -lado, tx = Math.sin(w.rumo), tz = Math.cos(w.rumo);
    ferro.push(barra([w.x, w.y - 0.3, w.z], [w.x, y, w.z], 0.17, '#4a4f57'), barra([w.x - tx * 2.1, y, w.z - tz * 2.1], [w.x + tx * 2.1, y, w.z + tz * 2.1], 0.1, '#4a4f57'));
    for (const i of [-1.5, -0.5, 0.5, 1.5]) for (const a of [0, 0.85]) luz.push(new THREE.BoxGeometry(0.8, 0.62, 0.18).rotateX(0.75).rotateY(Math.atan2(fx, fz)).translate(w.x + tx * i + fx * 0.3, y + 0.3 + a, w.z + tz * i + fz * 0.3).toNonIndexed());
    brilho.push(w.x + fx * 0.8, y + 0.7, w.z + fz * 0.8);
  }
  l.por(juntar(ferro), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), false, false); l.por(juntar(luz), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 5, 4.6) }), false, false);
  // Halo de cada torre, que a névoa da noite segura no ar.
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(brilho, 3)); const halo = desenhar(64, (c, n) => { const r = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,246,226,.9)'); r.addColorStop(0.18, 'rgba(255,240,214,.28)'); r.addColorStop(1, 'rgba(255,236,206,0)'); c.fillStyle = r; c.fillRect(0, 0, n, n); });
  const o = new THREE.Points(g, new THREE.PointsMaterial({ map: halo, size: 17, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, fog: false })); l.grupo.add(o);
}
/** Tela de arame sobre o muro, com postes que se curvam para dentro. */
function telas(l: Lugar): void {
  const p = l.pista, malha = desenhar(128, (c, n) => { c.clearRect(0, 0, n, n); c.strokeStyle = 'rgba(150,158,168,.75)'; c.lineWidth = 1.6; for (let i = 0; i <= n; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, n); c.moveTo(0, i); c.lineTo(n, i); c.stroke(); } });
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], postes: THREE.BufferGeometry[] = [];
  for (const lado of [1, -1] as const) {
    let anterior = -1; for (let s = 0; s <= p.comprimento; s += 4) {
      if (lado === p.box.lado && Math.abs(p.diferenca(s, 0)) < 500) { anterior = -1; continue; }
      const a = p.mundo(s, lado * (p.muro + 0.15)), b = p.mundo(s, lado * (p.muro - 0.45)), i = pos.length / 3; pos.push(a.x, a.y + 1, a.z, a.x, a.y + 3.4, a.z, b.x, b.y + 4.1, b.z); uv.push(s / 1.6, 0, s / 1.6, 1.5, s / 1.6, 2.1); if (anterior >= 0) for (const k of [0, 1]) ix.push(anterior + k, anterior + k + 1, i + k, i + k, anterior + k + 1, i + k + 1); anterior = i;
      if (s % 8 === 0) postes.push(barra([a.x, a.y, a.z], [a.x, a.y + 3.4, a.z], 0.05, '#7c838c'), barra([a.x, a.y + 3.4, a.z], [b.x, b.y + 4.1, b.z], 0.05, '#7c838c'));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  l.por(g, new THREE.MeshBasicMaterial({ map: malha, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#9aa2ac' }), false, false); l.por(juntar(postes), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), false, false);
}
export function cidade(l: Lugar): void { quarteiroes(l); torres(l); telas(l); }
