/** A bola de gomos, girando conforme rola, e o anel do jogador. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { BOLA } from '../jogo/bola.ts';

function gomos(): THREE.CanvasTexture {
  // Pinta cada ponto conforme o pentágono mais próximo de um icosaedro: doze gomos escuros.
  const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!, img = x.createImageData(W, H), f = (1 + Math.sqrt(5)) / 2, vs: THREE.Vector3[] = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) vs.push(new THREE.Vector3(0, a, b).normalize(), new THREE.Vector3(a, b, 0).normalize(), new THREE.Vector3(b, 0, a).normalize());
  const p = new THREE.Vector3(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = ((j + 0.5) / H) * Math.PI, l = ((i + 0.5) / W) * Math.PI * 2; p.set(Math.sin(t) * Math.cos(l), Math.cos(t), Math.sin(t) * Math.sin(l)); let d = -1; for (const v of vs) d = Math.max(d, v.dot(p)); const k = (j * W + i) * 4, preto = d > 0.945; img.data[k] = preto ? 24 : 244; img.data[k + 1] = preto ? 28 : 244; img.data[k + 2] = preto ? 34 : 240; img.data[k + 3] = 255; }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class BolaVista {
  readonly malha = new THREE.Mesh(new THREE.SphereGeometry(BOLA.r, 20, 14), new THREE.MeshStandardMaterial({ map: gomos(), roughness: 0.45 }));
  private readonly desvio = new THREE.Vector3(); private presa = false; private solto = true;
  constructor(sombra: boolean) { this.malha.castShadow = sombra; }
  get lugar(): THREE.Vector3 { return this.malha.position; }
  cortar(): void { this.solto = true; }
  /** `alvo` é o lugar da bola neste quadro. Ao entrar ou sair das mãos, a diferença some em um décimo de segundo. */
  passar(dt: number, alvo: THREE.Vector3, naMao: boolean, longe: boolean): void {
    const p = this.malha.position; if (this.solto) { this.desvio.set(0, 0, 0); this.solto = false; p.copy(alvo); this.presa = naMao; return; }
    if (naMao !== this.presa) { this.desvio.copy(p).sub(alvo).clampLength(0, 1.2); this.presa = naMao; } this.desvio.multiplyScalar(Math.exp(-dt * 16)); v.copy(alvo).add(this.desvio);
    const dx = v.x - p.x, dz = v.z - p.z, d = Math.hypot(dx, dz); if (d > 1e-4 && !naMao) this.malha.rotateOnWorldAxis(e.set(dz / d, 0, -dx / d), Math.min(d / BOLA.r, 0.9)); p.copy(v); this.malha.scale.setScalar(longe ? 1.35 : 1);
  }
}
/** Anel no chão e seta sobre a cabeça de quem está sendo controlado. */
export class Marca {
  readonly grupo = new THREE.Group(); private readonly seta: THREE.Mesh;
  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.92, depthWrite: false }), anel = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 36).rotateX(-Math.PI / 2), mat); anel.position.y = 0.02; anel.renderOrder = 2;
    this.seta = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.26, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); this.grupo.add(anel, this.seta);
  }
  passar(x: number, z: number, t: number, visivel: boolean, seta: boolean): void { this.grupo.visible = visivel; this.grupo.position.set(x, 0, z); this.seta.visible = seta; this.seta.position.y = 2.35 + Math.sin(t * 4) * 0.05; }
}
const v = new THREE.Vector3(), e = new THREE.Vector3();
