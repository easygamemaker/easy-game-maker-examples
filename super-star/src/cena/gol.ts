/** Traves, tirantes e a rede desenhada. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { CAMPO, GOL } from '../jogo/campo.ts';
import { Rede } from './rede.ts';

const QUADRO = 0.12;
function texturaDaRede(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.fillStyle = 'rgba(255,255,255,.03)'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Gol {
  readonly grupo = new THREE.Group(); private readonly rede = new Rede(); private readonly partes: { g: THREE.BufferGeometry; pontos: Int32Array }[] = []; private readonly b = { x: 0, y: 0, z: 0 };
  constructor(readonly lado: 1 | -1, sombra: boolean) {
    const { meia, alto, fundo, trave } = GOL, branco = new THREE.MeshStandardMaterial({ color: '#f7f8f5', roughness: 0.35 }), preto = new THREE.MeshLambertMaterial({ color: '#0e1013' }), m = meia + trave;
    const barra = (l: number, x: number, y: number, z: number, eixo: 'x' | 'y' | 'z', r: number = trave, mat: THREE.Material = branco): void => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), mat); b.position.set(x, y, z); if (eixo === 'z') b.rotation.x = Math.PI / 2; if (eixo === 'x') b.rotation.z = Math.PI / 2; b.castShadow = sombra; this.grupo.add(b); };
    barra(alto + trave, 0, (alto + trave) / 2, m, 'y'); barra(alto + trave, 0, (alto + trave) / 2, -m, 'y'); barra(2 * m + trave, 0, alto + trave, 0, 'z');
    barra(2 * m, fundo, 0.04, 0, 'z', 0.04); for (const s of [1, -1]) { barra(fundo, fundo / 2, 0.04, s * m, 'x', 0.04); barra(2.9, fundo + 1.35, 1.45, s * (m + 0.25), 'y', 0.055, preto); }
    const cordas = new THREE.BufferGeometry().setFromPoints([1, -1].flatMap((s) => [new THREE.Vector3(fundo + 0.16, alto - 0.03, s * m * 1.012), new THREE.Vector3(fundo + 1.35, 2.75, s * (m + 0.25))])); this.grupo.add(new THREE.LineSegments(cordas, new THREE.LineBasicMaterial({ color: '#d8dad6' })));
    const mat = new THREE.MeshLambertMaterial({ map: texturaDaRede(), transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false, color: '#f6f3e6', emissive: '#f6f3e6', emissiveIntensity: 0.22 });
    this.rede.panos.forEach(({ nx, ny, pontos, uv }, k) => {
      const g = new THREE.BufferGeometry(), n = pontos.length, idx: number[] = [], normal = new Float32Array(n * 3), dir = [[1, 0.25, 0], [0, 1, 0], [0, 0.25, 1], [0, 0.25, -1]][k]!; for (let i = 0; i < n; i++) normal.set(dir, i * 3);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv.map((v) => v / QUADRO), 2)); g.setIndex(idx); this.partes.push({ g, pontos });
      const r = new THREE.Mesh(g, mat); r.renderOrder = 3; r.frustumCulled = false; this.grupo.add(r);
    });
    this.copiar(); this.grupo.position.x = lado * CAMPO.meioX; if (lado < 0) this.grupo.rotation.y = Math.PI;
  }
  private local(x: number, y: number, z: number): { x: number; y: number; z: number } { this.b.x = (x - this.lado * CAMPO.meioX) * this.lado; this.b.y = y; this.b.z = z * this.lado; return this.b; }
  /** O tranco da batida: lugar e velocidade da bola no mundo. */
  bater(x: number, y: number, z: number, vx: number, vy: number, vz: number): void { this.rede.sacudir(this.local(x, y, z), vx * this.lado, vy, vz * this.lado); }
  passar(dt: number, bola: Readonly<THREE.Vector3>): void { if (this.rede.passar(dt, this.local(bola.x, bola.y, bola.z))) this.copiar(); }
  private copiar(): void { const { pos } = this.rede; for (const { g, pontos } of this.partes) { const a = g.getAttribute('position') as THREE.BufferAttribute, d = a.array as Float32Array; for (let i = 0; i < pontos.length; i++) { const k = pontos[i]! * 3; d[i * 3] = pos[k]!; d[i * 3 + 1] = pos[k + 1]!; d[i * 3 + 2] = pos[k + 2]!; } a.needsUpdate = true; } }
}
